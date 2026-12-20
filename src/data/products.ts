import { cache } from 'react';
import { supabase } from '@/lib/supabase';
import { filterAndRankProducts } from '@/lib/productSearch';
import {
  computeBundleEffectiveStock,
  enrichAndFilterProducts,
  fetchOffersConfig,
  getBundleComponentIds,
  getEffectiveBundleFreeShipping,
  isBundleProductId,
  isProductHidden,
  isProductVisibleOnStorefront,
  type ProductEnrichmentOptions,
} from '@/lib/offersConfig';
import productTranslations from './productTranslations.json';

export interface Product {
  id: number;
  name: string;
  name_en?: string | null;
  category: string;
  category_en?: string | null;
  price: number;
  original_price?: number | null;
  discount_percentage?: number | null;
  cost_price?: number;
  stock_quantity?: number;
  description: string;
  description_en?: string | null;
  image: string;
  gallery_images?: string[] | null;
  stock?: number;
  ingredients?: string | null;
  ingredients_en?: string | null;
  features?: string | null;
  features_en?: string | null;
  usage_instructions?: string | null;
  usage_instructions_en?: string | null;
  created_at?: string;
  is_bundle?: boolean;
  bundle_component_ids?: number[];
  bundle_discount_percent?: number;
  bundle_free_shipping?: boolean;
  is_hidden?: boolean;
}

export function getLocalizedProduct<T extends { id: number; name: string; category?: string; [key: string]: any }>(
  product: T,
  locale: 'ar' | 'en' = 'ar'
): T {
  if (locale === 'ar') return product;

  const translation = (productTranslations as Record<string, any>)[product.id] || {};

  return {
    ...product,
    name: (product as any).name_en || translation.name_en || product.name,
    category: (product as any).category_en || translation.category_en || (product.category === 'العناية بالبشرة' ? 'Skincare' : product.category === 'العناية بالشعر' ? 'Haircare' : product.category === 'مكياج' ? 'Makeup' : product.category),
    ...(product.description !== undefined ? { description: (product as any).description_en || translation.description_en || product.description } : {}),
    ...(product.features !== undefined ? { features: (product as any).features_en || translation.features_en || product.features } : {}),
    ...(product.ingredients !== undefined ? { ingredients: (product as any).ingredients_en || translation.ingredients_en || product.ingredients } : {}),
    ...(product.usage_instructions !== undefined ? { usage_instructions: (product as any).usage_instructions_en || translation.usage_instructions_en || product.usage_instructions } : {}),
  };
}

export async function getProducts(
  searchQuery?: string,
  options: ProductEnrichmentOptions = {}
): Promise<Product[]> {
  const [{ data, error }, offersConfig] = await Promise.all([
    supabase.from('products').select('*').order('id', { ascending: true }),
    fetchOffersConfig(supabase),
  ]);

  if (error) {
    console.error('Error fetching products:', error);
    return [];
  }

  const products = enrichAndFilterProducts(data || [], offersConfig, options);
  if (searchQuery && searchQuery.trim()) {
    return filterAndRankProducts(products, searchQuery);
  }

  return products;
}

export const getProductById = cache(
  async (id: number, includeHidden: boolean = false): Promise<Product | null> => {
    const [{ data, error }, offersConfig] = await Promise.all([
      supabase.from('products').select('*').eq('id', id).single(),
      fetchOffersConfig(supabase),
    ]);

    if (error || !data) {
      if (error) console.error('Error fetching product:', error);
      return null;
    }

    if (!includeHidden && !isProductVisibleOnStorefront(offersConfig, id)) {
      return null;
    }

    const componentIds = getBundleComponentIds(offersConfig, id);
    const isBundle = componentIds.length > 0;
    const isHidden = isProductHidden(offersConfig, id);

    let effectiveStock = data.stock_quantity;
    if (isBundle) {
      const { data: compRows } = await supabase
        .from('products')
        .select('id, stock_quantity')
        .in('id', componentIds);

      const lookup = new Map<number, number | null | undefined>();
      for (const row of compRows || []) {
        lookup.set(row.id, row.stock_quantity);
      }
      effectiveStock = computeBundleEffectiveStock(componentIds, lookup);
    }

    return {
      ...data,
      stock_quantity: effectiveStock,
      is_bundle: isBundle,
      ...(isBundle
        ? {
            bundle_component_ids: componentIds,
            bundle_free_shipping: getEffectiveBundleFreeShipping(offersConfig, id),
          }
        : {}),
      is_hidden: isHidden,
    };
  }
);

export async function getBundleComponents(componentIds: number[]): Promise<Product[]> {
  if (!componentIds || componentIds.length === 0) return [];
  const uniqueIds = Array.from(new Set(componentIds));
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .in('id', uniqueIds);

  if (error || !data) return [];
  const byId = new Map(data.map((p) => [p.id, p]));
  return uniqueIds.map((id) => byId.get(id)).filter(Boolean) as Product[];
}

export async function getRelatedProducts(
  category: string,
  currentProductId: number,
  limit: number = 4
): Promise<Product[]> {
  const [{ data, error }, offersConfig] = await Promise.all([
    supabase.from('products').select('*').order('id', { ascending: true }),
    fetchOffersConfig(supabase),
  ]);

  if (error || !data) {
    if (error) console.error('Error fetching related products:', error);
    return [];
  }

  const currentIsBundle = isBundleProductId(offersConfig, currentProductId);
  const visible = enrichAndFilterProducts(data, offersConfig, {
    includeHidden: false,
    onlyBundles: currentIsBundle,
    includeBundles: currentIsBundle,
  });

  const sameCategory = visible.filter(
    (p) => p.id !== currentProductId && p.category === category
  );
  if (sameCategory.length >= limit || !currentIsBundle) {
    return sameCategory.slice(0, limit);
  }

  const others = visible.filter(
    (p) => p.id !== currentProductId && p.category !== category
  );
  return [...sameCategory, ...others].slice(0, limit);
}
