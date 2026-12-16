import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { revalidatePath } from 'next/cache';
import {
  defaultOffersConfig,
  fetchOffersConfig,
  getBundleComponentIds,
  type OffersConfig,
} from '@/lib/offersConfig';

export async function loadOffersConfigAdmin(): Promise<OffersConfig> {
  try {
    return await fetchOffersConfig(supabaseAdmin);
  } catch {
    return { ...defaultOffersConfig, hidden_product_ids: [], bundles: {} };
  }
}

export function expandBundleStockItems(
  items: StockItemInput[],
  config: OffersConfig
): StockItemInput[] {
  const expanded: StockItemInput[] = [];
  for (const item of aggregateStockItems(items)) {
    const componentIds = getBundleComponentIds(config, item.productId);
    if (componentIds.length > 0) {
      for (const cid of componentIds) {
        expanded.push({ productId: cid, quantity: item.quantity });
      }
    } else {
      expanded.push(item);
    }
  }
  return aggregateStockItems(expanded);
}

export interface StockItemInput {
  productId: number;
  quantity: number;
}

export interface StockProductRow {
  id: number;
  name: string;
  name_en: string | null;
  price: number;
  stock_quantity: number | null;
}

export interface InsufficientStockItem {
  productId: number;
  name: string;
  name_en: string | null;
  requested: number;
  available: number;
}

export interface StockAdjustmentResult {
  success: boolean;
  error?: string;
  deductedItems: StockItemInput[];
  insufficientItems?: InsufficientStockItem[];
}

const MAX_CAS_RETRIES = 5;

/**
 * Aggregates duplicate product entries and returns items sorted by productId
 * so concurrent stock adjustments acquire row updates in a deterministic order.
 */
export function aggregateStockItems(items: StockItemInput[]): StockItemInput[] {
  const totals = new Map<number, number>();

  for (const item of items) {
    const productId = Number(item.productId);
    const quantity = Number(item.quantity);
    if (!Number.isInteger(productId) || productId <= 0) continue;
    if (!Number.isInteger(quantity) || quantity <= 0) continue;
    totals.set(productId, (totals.get(productId) || 0) + quantity);
  }

  return Array.from(totals.entries())
    .map(([productId, quantity]) => ({ productId, quantity }))
    .sort((a, b) => a.productId - b.productId);
}

type SingleAdjustmentResult =
  | { ok: true; skipped?: boolean; product?: StockProductRow; newStock?: number }
  | {
      ok: false;
      reason: 'not_found' | 'insufficient' | 'conflict' | 'db_error';
      product?: StockProductRow;
      available?: number;
      requested?: number;
      message?: string;
    };

/**
 * Atomically adjusts a single product's `stock_quantity` by `delta` using
 * optimistic concurrency control (compare-and-swap on `stock_quantity`).
 */
async function adjustSingleProductStock(
  productId: number,
  delta: number,
  options: { allowMissing?: boolean } = {}
): Promise<SingleAdjustmentResult> {
  for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt++) {
    const { data: product, error: fetchError } = await supabaseAdmin
      .from('products')
      .select('id, name, name_en, price, stock_quantity')
      .eq('id', productId)
      .maybeSingle();

    if (fetchError) {
      return { ok: false, reason: 'db_error', message: fetchError.message };
    }

    if (!product) {
      if (options.allowMissing) {
        return { ok: true, skipped: true };
      }
      return { ok: false, reason: 'not_found' };
    }

    // Products with null stock_quantity are treated as untracked
    if (product.stock_quantity === null || product.stock_quantity === undefined) {
      return { ok: true, skipped: true, product };
    }

    const currentStock = Number(product.stock_quantity);
    if (delta < 0 && currentStock < -delta) {
      return {
        ok: false,
        reason: 'insufficient',
        product,
        available: currentStock,
        requested: -delta,
      };
    }

    const nextStock = Math.max(0, currentStock + delta);

    let query = supabaseAdmin
      .from('products')
      .update({ stock_quantity: nextStock })
      .eq('id', productId)
      .eq('stock_quantity', currentStock);

    if (delta < 0) {
      query = query.gte('stock_quantity', -delta);
    }

    const { data: updated, error: updateError } = await query
      .select('id, stock_quantity')
      .maybeSingle();

    if (updateError) {
      return { ok: false, reason: 'db_error', message: updateError.message };
    }

    if (updated) {
      return {
        ok: true,
        product,
        newStock: updated.stock_quantity ?? nextStock,
      };
    }
    // Another request modified stock_quantity concurrently; re-read and retry
  }

  return { ok: false, reason: 'conflict' };
}

export function formatInsufficientStockMessage(
  items: InsufficientStockItem[],
  locale: 'ar' | 'en' = 'ar'
): string {
  if (items.length === 0) {
    return locale === 'en'
      ? 'Some items in your cart are no longer available in the requested quantity.'
      : 'بعض المنتجات في سلتك لم تعد متوفرة بالكمية المطلوبة.';
  }

  const first = items[0];
  const displayName = locale === 'en' ? (first.name_en || first.name) : first.name;

  if (first.available <= 0) {
    return locale === 'en'
      ? `Product "${displayName}" is currently out of stock. Please remove it from your cart to continue.`
      : `المنتج "${displayName}" نفد من المخزون حالياً. يرجى إزالته من السلة للمتابعة.`;
  }

  return locale === 'en'
    ? `Requested quantity (${first.requested}) for "${displayName}" is unavailable. Only ${first.available} left in stock.`
    : `الكمية المطلوبة من "${displayName}" (${first.requested}) غير متوفرة حالياً. المتبقي في المخزون: ${first.available} فقط.`;
}

/**
 * Checks stock availability for a list of items without mutating the database.
 */
export async function checkStockAvailability(
  items: StockItemInput[],
  productMap: Map<number, StockProductRow>,
  locale: 'ar' | 'en' = 'ar',
  config?: OffersConfig
): Promise<{ available: boolean; error?: string; insufficientItems: InsufficientStockItem[] }> {
  const effectiveConfig = config || (await loadOffersConfigAdmin());
  const aggregated = expandBundleStockItems(items, effectiveConfig);
  const insufficientItems: InsufficientStockItem[] = [];

  for (const item of aggregated) {
    const product = productMap.get(item.productId);
    if (!product) {
      return {
        available: false,
        error:
          locale === 'en'
            ? 'One of the products in your cart is no longer available.'
            : 'أحد المنتجات في سلتك لم يعد متوفراً.',
        insufficientItems: [
          {
            productId: item.productId,
            name: `#${item.productId}`,
            name_en: `#${item.productId}`,
            requested: item.quantity,
            available: 0,
          },
        ],
      };
    }

    if (
      product.stock_quantity !== null &&
      product.stock_quantity !== undefined &&
      product.stock_quantity < item.quantity
    ) {
      insufficientItems.push({
        productId: item.productId,
        name: product.name,
        name_en: product.name_en,
        requested: item.quantity,
        available: Math.max(0, Number(product.stock_quantity)),
      });
    }
  }

  if (insufficientItems.length > 0) {
    return {
      available: false,
      error: formatInsufficientStockMessage(insufficientItems, locale),
      insufficientItems,
    };
  }

  return { available: true, insufficientItems: [] };
}

/**
 * Atomically deducts stock for all items. Rolls back any previously deducted items
 * if any subsequent item fails due to insufficient stock or concurrent conflict.
 */
export async function deductStockForItems(
  items: StockItemInput[],
  locale: 'ar' | 'en' = 'ar'
): Promise<StockAdjustmentResult> {
  const config = await loadOffersConfigAdmin();
  const aggregated = expandBundleStockItems(items, config);
  if (aggregated.length === 0) {
    return {
      success: false,
      error: locale === 'en' ? 'Your cart is empty.' : 'سلة المشتريات فارغة.',
      deductedItems: [],
    };
  }

  const deductedItems: StockItemInput[] = [];

  for (const item of aggregated) {
    const result = await adjustSingleProductStock(item.productId, -item.quantity);

    if (!result.ok) {
      // Roll back items that were already deducted in this batch
      if (deductedItems.length > 0) {
        await restoreStockForItems(deductedItems);
      }

      if (result.reason === 'insufficient' && result.product) {
        const insufficient: InsufficientStockItem[] = [
          {
            productId: item.productId,
            name: result.product.name,
            name_en: result.product.name_en,
            requested: item.quantity,
            available: Math.max(0, result.available ?? 0),
          },
        ];
        return {
          success: false,
          error: formatInsufficientStockMessage(insufficient, locale),
          deductedItems: [],
          insufficientItems: insufficient,
        };
      }

      if (result.reason === 'not_found') {
        return {
          success: false,
          error:
            locale === 'en'
              ? 'One of the selected products is no longer available.'
              : 'أحد المنتجات المحددة لم يعد متوفراً.',
          deductedItems: [],
        };
      }

      return {
        success: false,
        error:
          locale === 'en'
            ? 'Could not update inventory due to high demand. Please try again.'
            : 'تعذر تحديث المخزون بسبب ضغط الطلبات، يرجى المحاولة مرة أخرى.',
        deductedItems: [],
      };
    }

    if (!result.skipped) {
      deductedItems.push(item);
    }
  }

  return { success: true, deductedItems };
}

/**
 * Atomically restores stock for cancelled orders or failed order rollbacks.
 */
export async function restoreStockForItems(
  items: StockItemInput[]
): Promise<{ success: boolean; error?: string }> {
  const config = await loadOffersConfigAdmin();
  const aggregated = expandBundleStockItems(items, config);
  if (aggregated.length === 0) {
    return { success: true };
  }

  for (const item of aggregated) {
    const result = await adjustSingleProductStock(item.productId, item.quantity, {
      allowMissing: true,
    });

    if (!result.ok) {
      return {
        success: false,
        error: result.message || 'تعذر إرجاع الكمية للمخزون',
      };
    }
  }

  return { success: true };
}

/**
 * Revalidates storefront and admin routes that display product stock quantities.
 */
export function revalidateInventoryPaths(productSlugs: string[] = []): void {
  try {
    revalidatePath('/', 'layout');
    revalidatePath('/');
    revalidatePath('/ar');
    revalidatePath('/en');
    revalidatePath('/products');
    revalidatePath('/ar/products');
    revalidatePath('/en/products');
    revalidatePath('/bundles');
    revalidatePath('/ar/bundles');
    revalidatePath('/en/bundles');
    revalidatePath('/(store)/[locale]/products/[slug]', 'page');
    revalidatePath('/wishlist');
    revalidatePath('/ar/wishlist');
    revalidatePath('/en/wishlist');
    revalidatePath('/sitemap.xml');
    revalidatePath('/api/feed/csv');
    revalidatePath('/admin');
    revalidatePath('/admin/products');
    revalidatePath('/admin/bundles');
    revalidatePath('/admin/orders', 'layout');

    for (const slug of productSlugs) {
      revalidatePath(`/products/${slug}`);
      revalidatePath(`/ar/products/${slug}`);
      revalidatePath(`/en/products/${slug}`);
    }
  } catch (err) {
    console.warn('Revalidate inventory paths warning:', err);
  }
}
