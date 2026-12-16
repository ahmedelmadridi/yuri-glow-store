'use server';

import { requireAdmin } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import {
  OFFERS_CONFIG_KEY,
  calculateBundlePricingSummary,
  enrichAndFilterProducts,
  evaluateBundlePriceSyncDiff,
  fetchOffersConfig,
  getBundleComponentIds,
  isBundleProductId,
  type BundlePriceSyncDiff,
  type OffersConfig,
} from '@/lib/offersConfig';
import { upsertProduct } from '@/app/actions/product';
import { revalidateStore } from '@/app/actions/revalidate';
import type { Product } from '@/data/products';

function deriveCategoryEn(category: string): string {
  if (category.includes('شعر')) return 'Haircare';
  if (category.includes('مكياج')) return 'Makeup';
  return 'Skincare';
}

async function resolveValidatedComponents(
  componentIds: number[],
  config: OffersConfig,
  excludeProductId?: number
): Promise<{
  cleanIds: number[];
  summary: ReturnType<typeof calculateBundlePricingSummary>;
}> {
  const cleanIds = componentIds
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0 && id !== excludeProductId);

  if (cleanIds.length === 0) {
    throw new Error('يرجى اختيار منتج واحد على الأقل ضمن مكونات الباندل.');
  }

  for (const cid of cleanIds) {
    if (isBundleProductId(config, cid)) {
      throw new Error(`المنتج #${cid} هو باندل بالفعل ولا يمكن إضافته داخل باندل آخر.`);
    }
  }

  const uniqueIds = Array.from(new Set(cleanIds));
  const { data: compRows, error } = await supabaseAdmin
    .from('products')
    .select('id, price, cost_price, stock_quantity')
    .in('id', uniqueIds);

  if (error) {
    throw new Error(error.message);
  }

  const byId = new Map((compRows || []).map((row) => [row.id, row]));
  for (const uid of uniqueIds) {
    if (!byId.has(uid)) {
      throw new Error(`المنتج المكون #${uid} غير موجود في قاعدة البيانات.`);
    }
  }

  const orderedComponents = cleanIds.map((cid) => byId.get(cid)!);
  return {
    cleanIds,
    summary: calculateBundlePricingSummary(orderedComponents),
  };
}

async function saveOffersConfig(config: OffersConfig): Promise<void> {
  const { data: existing } = await supabaseAdmin
    .from('store_settings')
    .select('id')
    .eq('key', OFFERS_CONFIG_KEY)
    .maybeSingle();

  const value = JSON.stringify(config);
  const res = existing
    ? await supabaseAdmin.from('store_settings').update({ value }).eq('id', existing.id)
    : await supabaseAdmin.from('store_settings').insert({ key: OFFERS_CONFIG_KEY, value });

  if (res.error) {
    throw new Error(res.error.message);
  }
}

export async function getAdminOffersData(): Promise<{
  success: boolean;
  config?: OffersConfig;
  products?: Product[];
  error?: string;
}> {
  await requireAdmin();
  try {
    const [{ data, error }, config] = await Promise.all([
      supabaseAdmin.from('products').select('*').order('id', { ascending: true }),
      fetchOffersConfig(supabaseAdmin),
    ]);

    if (error) {
      throw new Error(error.message);
    }

    const products = enrichAndFilterProducts(data || [], config, {
      includeHidden: true,
      includeBundles: true,
    }) as Product[];

    return { success: true, config, products };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function toggleBundlesSectionEnabled(
  enabled: boolean
): Promise<{ success: boolean; config?: OffersConfig; error?: string }> {
  await requireAdmin();
  try {
    const config = await fetchOffersConfig(supabaseAdmin);
    const nextConfig: OffersConfig = {
      ...config,
      bundles_section_enabled: Boolean(enabled),
    };
    await saveOffersConfig(nextConfig);
    await revalidateStore();
    return { success: true, config: nextConfig };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function toggleProductVisibility(
  productId: number,
  visible: boolean
): Promise<{ success: boolean; config?: OffersConfig; error?: string }> {
  await requireAdmin();
  try {
    const config = await fetchOffersConfig(supabaseAdmin);
    const hiddenSet = new Set(config.hidden_product_ids);
    if (visible) {
      hiddenSet.delete(productId);
    } else {
      hiddenSet.add(productId);
    }

    const nextConfig: OffersConfig = {
      ...config,
      hidden_product_ids: Array.from(hiddenSet).sort((a, b) => a - b),
    };
    await saveOffersConfig(nextConfig);
    await revalidateStore();
    return { success: true, config: nextConfig };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function setBulkProductsVisibility(
  productIds: number[],
  visible: boolean
): Promise<{ success: boolean; config?: OffersConfig; error?: string }> {
  await requireAdmin();
  try {
    const config = await fetchOffersConfig(supabaseAdmin);
    const hiddenSet = new Set(config.hidden_product_ids);

    for (const id of productIds) {
      if (visible) {
        hiddenSet.delete(id);
      } else {
        hiddenSet.add(id);
      }
    }

    const nextConfig: OffersConfig = {
      ...config,
      hidden_product_ids: Array.from(hiddenSet).sort((a, b) => a - b),
    };
    await saveOffersConfig(nextConfig);
    await revalidateStore();
    return { success: true, config: nextConfig };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export interface CreateBundleOfferInput {
  name: string;
  name_en?: string | null;
  category: string;
  price: number;
  original_price?: number | null;
  cost_price?: number;
  description: string;
  description_en?: string | null;
  features?: string | null;
  features_en?: string | null;
  ingredients?: string | null;
  ingredients_en?: string | null;
  usage_instructions?: string | null;
  usage_instructions_en?: string | null;
  image: string;
  gallery_images?: string[] | null;
  componentIds: number[];
  startHidden?: boolean;
}

export async function createBundleOffer(
  input: CreateBundleOfferInput
): Promise<{
  success: boolean;
  bundle?: Product;
  config?: OffersConfig;
  error?: string;
}> {
  await requireAdmin();
  try {
    const name = input.name?.trim();
    const category = input.category?.trim();
    const description = input.description?.trim();
    const image = input.image?.trim();
    const price = Math.round(Number(input.price));

    if (!name || !category || !description || !image) {
      throw new Error('يرجى إدخال اسم الباندل والتصنيف والوصف والصورة.');
    }
    if (!Number.isFinite(price) || price <= 0) {
      throw new Error('يرجى إدخال سعر بيع صحيح أكبر من صفر.');
    }

    const config = await fetchOffersConfig(supabaseAdmin);
    const { cleanIds, summary } = await resolveValidatedComponents(input.componentIds, config);

    const originalPriceRaw = input.original_price != null ? Math.round(Number(input.original_price)) : summary.originalPrice;
    const originalPrice = originalPriceRaw > price ? originalPriceRaw : summary.originalPrice > price ? summary.originalPrice : null;
    const costPrice =
      input.cost_price != null && Number.isFinite(Number(input.cost_price))
        ? Math.max(0, Math.round(Number(input.cost_price)))
        : summary.totalCost;

    const upsertRes = await upsertProduct({
      name,
      name_en: input.name_en?.trim() || null,
      category,
      category_en: deriveCategoryEn(category),
      price,
      original_price: originalPrice,
      cost_price: costPrice,
      stock_quantity: summary.effectiveStock,
      description,
      description_en: input.description_en?.trim() || null,
      features: input.features?.trim() || null,
      features_en: input.features_en?.trim() || null,
      ingredients: input.ingredients?.trim() || null,
      ingredients_en: input.ingredients_en?.trim() || null,
      usage_instructions: input.usage_instructions?.trim() || null,
      usage_instructions_en: input.usage_instructions_en?.trim() || null,
      image,
      gallery_images: input.gallery_images && input.gallery_images.length > 0 ? input.gallery_images : null,
    });

    if (!upsertRes.success || !upsertRes.data?.[0]) {
      throw new Error(upsertRes.error || 'تعذر حفظ الباندل في قاعدة البيانات.');
    }

    const savedProduct = upsertRes.data[0] as Product;
    const shouldHide = input.startHidden !== false;
    const hiddenSet = new Set(config.hidden_product_ids);
    if (shouldHide) {
      hiddenSet.add(savedProduct.id);
    } else {
      hiddenSet.delete(savedProduct.id);
    }

    const nextConfig: OffersConfig = {
      ...config,
      hidden_product_ids: Array.from(hiddenSet).sort((a, b) => a - b),
      bundles: {
        ...config.bundles,
        [String(savedProduct.id)]: { componentIds: cleanIds },
      },
    };

    try {
      await saveOffersConfig(nextConfig);
    } catch (cfgErr) {
      await supabaseAdmin.from('products').delete().eq('id', savedProduct.id);
      throw cfgErr;
    }

    await revalidateStore();

    const bundle: Product = {
      ...savedProduct,
      stock_quantity: summary.effectiveStock,
      is_bundle: true,
      bundle_component_ids: cleanIds,
      is_hidden: shouldHide,
    };

    return { success: true, bundle, config: nextConfig };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export interface BundlePricingSyncOptions {
  syncPricesAndCost: boolean;
  price?: number;
  original_price?: number | null;
  cost_price?: number;
}

export async function updateBundleComponents(
  bundleProductId: number,
  componentIds: number[],
  syncPricing?: BundlePricingSyncOptions
): Promise<{
  success: boolean;
  config?: OffersConfig;
  bundle?: Product;
  error?: string;
}> {
  await requireAdmin();
  try {
    const config = await fetchOffersConfig(supabaseAdmin);
    const { cleanIds, summary } = await resolveValidatedComponents(
      componentIds,
      config,
      bundleProductId
    );

    const productUpdate: Record<string, any> = {
      stock_quantity: summary.effectiveStock,
    };

    if (syncPricing?.syncPricesAndCost) {
      const nextPrice =
        syncPricing.price != null ? Math.round(Number(syncPricing.price)) : summary.discountedPrice;
      if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
        throw new Error('يرجى إدخال سعر بيع صحيح أكبر من صفر.');
      }
      const rawOrig =
        syncPricing.original_price != null
          ? Math.round(Number(syncPricing.original_price))
          : summary.originalPrice;
      productUpdate.price = nextPrice;
      productUpdate.original_price = rawOrig > nextPrice ? rawOrig : null;
      productUpdate.cost_price =
        syncPricing.cost_price != null && Number.isFinite(Number(syncPricing.cost_price))
          ? Math.max(0, Math.round(Number(syncPricing.cost_price)))
          : summary.totalCost;
    }

    const { data: updatedRows, error: updateErr } = await supabaseAdmin
      .from('products')
      .update(productUpdate)
      .eq('id', bundleProductId)
      .select();

    if (updateErr) {
      throw new Error(updateErr.message);
    }
    if (!updatedRows || updatedRows.length === 0) {
      throw new Error('لم يتم العثور على الباندل لتحديثه.');
    }

    const nextConfig: OffersConfig = {
      ...config,
      bundles: {
        ...config.bundles,
        [String(bundleProductId)]: { componentIds: cleanIds },
      },
    };
    await saveOffersConfig(nextConfig);
    await revalidateStore();

    const updatedRow = updatedRows[0] as Product;
    const bundle: Product = {
      ...updatedRow,
      stock_quantity: summary.effectiveStock,
      is_bundle: true,
      bundle_component_ids: cleanIds,
      is_hidden: nextConfig.hidden_product_ids.includes(bundleProductId),
    };

    return { success: true, config: nextConfig, bundle };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function syncBundlePricesFromComponents(
  targetBundleIds?: number[]
): Promise<{
  success: boolean;
  updatedCount?: number;
  skippedCount?: number;
  syncedDiffs?: BundlePriceSyncDiff[];
  bundles?: Product[];
  config?: OffersConfig;
  error?: string;
}> {
  await requireAdmin();
  try {
    const [{ data: rawRows, error }, config] = await Promise.all([
      supabaseAdmin.from('products').select('*').order('id', { ascending: true }),
      fetchOffersConfig(supabaseAdmin),
    ]);

    if (error || !rawRows) {
      throw new Error(error?.message || 'تعذر قراءة المنتجات للمزامنة.');
    }

    const rowMap = new Map(rawRows.map((row) => [row.id, row]));
    const allBundleIds = Object.keys(config.bundles).map(Number);
    const idsToProcess =
      targetBundleIds && targetBundleIds.length > 0
        ? Array.from(
            new Set(
              targetBundleIds
                .map(Number)
                .filter((id) => Number.isInteger(id) && isBundleProductId(config, id))
            )
          )
        : allBundleIds;

    const syncedDiffs: BundlePriceSyncDiff[] = [];
    let skippedCount = 0;
    let dbChanged = false;

    for (const bundleId of idsToProcess) {
      const bundleRow = rowMap.get(bundleId);
      if (!bundleRow) {
        skippedCount += 1;
        continue;
      }

      const compIds = getBundleComponentIds(config, bundleId);
      const diff = evaluateBundlePriceSyncDiff(bundleRow, compIds, rowMap);
      if (diff.missingComponents || diff.nextPrice <= 0) {
        skippedCount += 1;
        continue;
      }

      const stockChanged = Number(bundleRow.stock_quantity ?? 0) !== diff.effectiveStock;
      if (!diff.hasPriceOrCostChange && !stockChanged) {
        continue;
      }

      const updatePayload = {
        price: diff.nextPrice,
        original_price: diff.nextOriginalPrice,
        cost_price: diff.nextCostPrice,
        stock_quantity: diff.effectiveStock,
      };

      const { error: updateErr } = await supabaseAdmin
        .from('products')
        .update(updatePayload)
        .eq('id', bundleId);

      if (updateErr) {
        throw new Error(`فشل تحديث الباندل #${bundleId}: ${updateErr.message}`);
      }

      Object.assign(bundleRow, updatePayload);
      dbChanged = true;
      if (diff.hasPriceOrCostChange) {
        syncedDiffs.push(diff);
      }
    }

    if (dbChanged) {
      await revalidateStore();
    }

    const bundles = enrichAndFilterProducts(rawRows, config, {
      includeHidden: true,
      onlyBundles: true,
    }) as Product[];

    return {
      success: true,
      updatedCount: syncedDiffs.length,
      skippedCount,
      syncedDiffs,
      bundles,
      config,
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
