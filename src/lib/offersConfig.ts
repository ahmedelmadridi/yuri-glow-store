import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase as defaultSupabase } from '@/lib/supabase';

export const OFFERS_CONFIG_KEY = 'offers_config';

export interface BundleOfferMeta {
  componentIds: number[];
}

export interface OffersConfig {
  bundles_section_enabled: boolean;
  hidden_product_ids: number[];
  bundles: Record<string, BundleOfferMeta>;
}

export const defaultOffersConfig: OffersConfig = {
  bundles_section_enabled: false,
  hidden_product_ids: [],
  bundles: {},
};

/**
 * Parses raw JSON from `store_settings` into a normalized `OffersConfig`.
 */
export function parseOffersConfig(raw?: string | null): OffersConfig {
  if (!raw || typeof raw !== 'string') {
    return {
      bundles_section_enabled: defaultOffersConfig.bundles_section_enabled,
      hidden_product_ids: [],
      bundles: {},
    };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<OffersConfig>;
    const hiddenIds = Array.isArray(parsed.hidden_product_ids)
      ? Array.from(
          new Set(
            parsed.hidden_product_ids
              .map(Number)
              .filter((id) => Number.isInteger(id) && id > 0)
          )
        )
      : [];

    const bundles: Record<string, BundleOfferMeta> = {};
    if (parsed.bundles && typeof parsed.bundles === 'object') {
      for (const [key, meta] of Object.entries(parsed.bundles)) {
        const bundleId = Number(key);
        if (!Number.isInteger(bundleId) || bundleId <= 0) continue;
        const componentIds = Array.isArray(meta?.componentIds)
          ? meta.componentIds
              .map(Number)
              .filter((id) => Number.isInteger(id) && id > 0 && id !== bundleId)
          : [];
        if (componentIds.length > 0) {
          bundles[String(bundleId)] = { componentIds };
        }
      }
    }

    return {
      bundles_section_enabled: Boolean(parsed.bundles_section_enabled),
      hidden_product_ids: hiddenIds,
      bundles,
    };
  } catch {
    return {
      bundles_section_enabled: defaultOffersConfig.bundles_section_enabled,
      hidden_product_ids: [],
      bundles: {},
    };
  }
}

/**
 * Fetches `offers_config` from `store_settings` using the provided Supabase client.
 */
export async function fetchOffersConfig(
  client: SupabaseClient = defaultSupabase
): Promise<OffersConfig> {
  try {
    const { data, error } = await client
      .from('store_settings')
      .select('value')
      .eq('key', OFFERS_CONFIG_KEY)
      .maybeSingle();

    if (error || !data?.value) {
      return parseOffersConfig(null);
    }

    return parseOffersConfig(data.value);
  } catch {
    return parseOffersConfig(null);
  }
}

export function isBundleProductId(config: OffersConfig, productId: number): boolean {
  return Boolean(config.bundles[String(productId)]?.componentIds?.length);
}

export function getBundleComponentIds(config: OffersConfig, productId: number): number[] {
  return config.bundles[String(productId)]?.componentIds || [];
}

export interface ExpandedOrderComponent {
  productId: number;
  name: string;
  quantity: number;
}

/**
 * Aggregates repeated component IDs and multiplies by ordered bundle quantity for packing lists.
 */
export function expandOrderedBundleComponents(
  componentIds: number[],
  orderQuantity: number,
  productNameLookup: Map<number, string>
): ExpandedOrderComponent[] {
  if (componentIds.length === 0 || orderQuantity <= 0) return [];
  const counts = new Map<number, number>();
  const order: number[] = [];

  for (const cid of componentIds) {
    if (!counts.has(cid)) order.push(cid);
    counts.set(cid, (counts.get(cid) || 0) + 1);
  }

  return order.map((cid) => ({
    productId: cid,
    name: productNameLookup.get(cid) || `#${cid}`,
    quantity: (counts.get(cid) || 1) * orderQuantity,
  }));
}

export function isProductHidden(config: OffersConfig, productId: number): boolean {
  return config.hidden_product_ids.includes(productId);
}

export function isProductVisibleOnStorefront(
  config: OffersConfig,
  productId: number
): boolean {
  if (isProductHidden(config, productId)) {
    return false;
  }
  if (isBundleProductId(config, productId) && !config.bundles_section_enabled) {
    return false;
  }
  return true;
}

/**
 * Computes effective available stock for a bundle based on its component SKUs.
 */
export function computeBundleEffectiveStock(
  componentIds: number[],
  stockLookup: Map<number, number | null | undefined>
): number {
  if (componentIds.length === 0) return 0;

  const counts = new Map<number, number>();
  for (const cid of componentIds) {
    counts.set(cid, (counts.get(cid) || 0) + 1);
  }

  let minUnits = Infinity;
  for (const [cid, requiredQty] of counts.entries()) {
    if (!stockLookup.has(cid)) {
      return 0;
    }
    const rawStock = stockLookup.get(cid);
    if (rawStock === null || rawStock === undefined) {
      continue;
    }
    const available = Math.max(0, Number(rawStock));
    minUnits = Math.min(minUnits, Math.floor(available / requiredQty));
  }

  return minUnits === Infinity ? 99 : Math.max(0, minUnits);
}

/**
 * Rounds an amount mathematically to the nearest integer ending in 0 or 5 (minimum 5 when positive).
 */
export function roundToNearestFive(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.max(5, Math.round(amount / 5) * 5);
}

/**
 * Computes bundle summary metrics from component SKUs:
 * summed price, 5% extra discounted price rounded to nearest 0/5, cost, net profit, and min stock.
 */
export function calculateBundlePricingSummary(
  componentProducts: Array<{
    id?: number;
    price: number;
    cost_price?: number | null;
    stock_quantity?: number | null;
  }>,
  discountRate: number = 0.05
): {
  originalPrice: number;
  discountedPrice: number;
  totalCost: number;
  netProfit: number;
  effectiveStock: number;
} {
  if (componentProducts.length === 0) {
    return {
      originalPrice: 0,
      discountedPrice: 0,
      totalCost: 0,
      netProfit: 0,
      effectiveStock: 0,
    };
  }

  let originalPrice = 0;
  let totalCost = 0;
  const counts = new Map<number, { count: number; stock: number | null | undefined }>();

  for (let i = 0; i < componentProducts.length; i++) {
    const item = componentProducts[i];
    originalPrice += Number(item.price || 0);
    totalCost += Number(item.cost_price || 0);

    const key = typeof item.id === 'number' && item.id > 0 ? item.id : -(i + 1);
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(key, { count: 1, stock: item.stock_quantity });
    }
  }

  const discountedPrice = roundToNearestFive(originalPrice * (1 - discountRate));
  const netProfit = discountedPrice - totalCost;

  let minUnits = Infinity;
  for (const { count, stock } of counts.values()) {
    if (stock === null || stock === undefined) continue;
    minUnits = Math.min(minUnits, Math.floor(Math.max(0, Number(stock)) / count));
  }
  const effectiveStock = minUnits === Infinity ? 99 : Math.max(0, minUnits);

  return {
    originalPrice,
    discountedPrice,
    totalCost,
    netProfit,
    effectiveStock,
  };
}

export interface BundlePriceSyncDiff {
  bundleId: number;
  name: string;
  currentPrice: number;
  nextPrice: number;
  currentOriginalPrice: number | null;
  nextOriginalPrice: number | null;
  currentCostPrice: number;
  nextCostPrice: number;
  nextNetProfit: number;
  effectiveStock: number;
  hasPriceOrCostChange: boolean;
  missingComponents: boolean;
}

/**
 * Compares a bundle's stored pricing/cost against the current prices/costs of its components.
 */
export function evaluateBundlePriceSyncDiff(
  bundle: {
    id: number;
    name: string;
    price: number;
    original_price?: number | null;
    cost_price?: number | null;
  },
  componentIds: number[],
  productsById: ReadonlyMap<
    number,
    { id: number; price: number; cost_price?: number | null; stock_quantity?: number | null }
  >
): BundlePriceSyncDiff {
  const components = componentIds
    .map((cid) => productsById.get(cid))
    .filter(
      (c): c is { id: number; price: number; cost_price?: number | null; stock_quantity?: number | null } =>
        Boolean(c)
    );

  const missingComponents = componentIds.length === 0 || components.length !== componentIds.length;
  if (missingComponents) {
    return {
      bundleId: bundle.id,
      name: bundle.name,
      currentPrice: Number(bundle.price || 0),
      nextPrice: Number(bundle.price || 0),
      currentOriginalPrice: bundle.original_price ?? null,
      nextOriginalPrice: bundle.original_price ?? null,
      currentCostPrice: Math.round(Number(bundle.cost_price ?? 0)),
      nextCostPrice: Math.round(Number(bundle.cost_price ?? 0)),
      nextNetProfit: Number(bundle.price || 0) - Math.round(Number(bundle.cost_price ?? 0)),
      effectiveStock: 0,
      hasPriceOrCostChange: false,
      missingComponents: true,
    };
  }

  const summary = calculateBundlePricingSummary(components);
  const currentPrice = Math.round(Number(bundle.price || 0));
  const currentOriginalPrice = bundle.original_price != null ? Math.round(Number(bundle.original_price)) : null;
  const nextOriginalPrice =
    summary.originalPrice > summary.discountedPrice ? summary.originalPrice : null;
  const currentCostPrice = Math.round(Number(bundle.cost_price ?? 0));

  const hasPriceOrCostChange =
    currentPrice !== summary.discountedPrice ||
    currentOriginalPrice !== nextOriginalPrice ||
    currentCostPrice !== summary.totalCost;

  return {
    bundleId: bundle.id,
    name: bundle.name,
    currentPrice,
    nextPrice: summary.discountedPrice,
    currentOriginalPrice,
    nextOriginalPrice,
    currentCostPrice,
    nextCostPrice: summary.totalCost,
    nextNetProfit: summary.netProfit,
    effectiveStock: summary.effectiveStock,
    hasPriceOrCostChange,
    missingComponents: false,
  };
}

export interface ProductEnrichmentOptions {
  includeHidden?: boolean;
  includeBundles?: boolean;
  onlyBundles?: boolean;
}

/**
 * Attaches bundle metadata and effective stock, and filters products according to visibility rules.
 */
export function enrichAndFilterProducts<
  T extends { id: number; stock_quantity?: number | null }
>(
  products: T[],
  config: OffersConfig,
  options: ProductEnrichmentOptions = {}
): Array<
  T & {
    is_bundle?: boolean;
    bundle_component_ids?: number[];
    is_hidden?: boolean;
  }
> {
  const { includeHidden = false, includeBundles = true, onlyBundles = false } = options;

  const stockLookup = new Map<number, number | null | undefined>();
  for (const p of products) {
    stockLookup.set(p.id, p.stock_quantity);
  }

  const enriched = products.map((p) => {
    const componentIds = getBundleComponentIds(config, p.id);
    const isBundle = componentIds.length > 0;
    const isHidden = isProductHidden(config, p.id);

    const effectiveStock = isBundle
      ? computeBundleEffectiveStock(componentIds, stockLookup)
      : p.stock_quantity;

    return {
      ...p,
      stock_quantity: effectiveStock,
      is_bundle: isBundle,
      ...(isBundle ? { bundle_component_ids: componentIds } : {}),
      is_hidden: isHidden,
    };
  });

  return enriched.filter((p) => {
    const isBundle = Boolean(p.is_bundle);
    if (onlyBundles && !isBundle) return false;
    if (!includeBundles && isBundle) return false;

    if (!includeHidden) {
      if (p.is_hidden) return false;
      if (isBundle && !config.bundles_section_enabled) return false;
    }

    return true;
  });
}
