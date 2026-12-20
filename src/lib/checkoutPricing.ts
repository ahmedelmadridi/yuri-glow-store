import type { PaymentSettings, ShippingSettings } from '@/data/storeSettingsDefaults';

export interface CheckoutPricingItem {
  unitPrice: number;
  quantity: number;
  isBundle: boolean;
  bundleFreeShipping?: boolean;
}

export interface CheckoutPricingInput {
  items: CheckoutPricingItem[];
  couponDiscountPercent?: number | null;
  baseShippingCost: number;
  shippingSettings: Pick<
    ShippingSettings,
    'free_shipping_enabled' | 'free_shipping_threshold' | 'allow_free_shipping_with_coupon'
  >;
  paymentSettings: Pick<
    PaymentSettings,
    | 'cod_deposit_required'
    | 'cod_deposit_amount_type'
    | 'cod_deposit_fixed_amount'
    | 'cod_deposit_free_shipping_amount'
  >;
}

export interface CheckoutPricingResult {
  bundleSubtotal: number;
  nonBundleSubtotal: number;
  rawSubtotal: number;
  hasBundles: boolean;
  hasOnlyBundles: boolean;
  hasFreeShippingBundle: boolean;
  couponDiscountAmount: number;
  subtotal: number;
  qualifiesForBundleFreeShipping: boolean;
  qualifiesForThresholdFreeShipping: boolean;
  isFreeShippingQualified: boolean;
  actualShippingCost: number;
  finalTotal: number;
  depositAmount: number;
}

/**
 * Computes authoritative order totals, coupon discounts (non-bundle items only),
 * free shipping qualification (bundle offer OR non-bundle threshold), and COD deposit.
 */
export function calculateCheckoutPricing({
  items,
  couponDiscountPercent,
  baseShippingCost,
  shippingSettings,
  paymentSettings,
}: CheckoutPricingInput): CheckoutPricingResult {
  let bundleSubtotal = 0;
  let nonBundleSubtotal = 0;
  let hasFreeShippingBundle = false;

  for (const item of items) {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const price = Math.max(0, Number(item.unitPrice) || 0);
    const lineTotal = price * qty;
    if (item.isBundle) {
      bundleSubtotal += lineTotal;
      if (qty > 0 && item.bundleFreeShipping) {
        hasFreeShippingBundle = true;
      }
    } else {
      nonBundleSubtotal += lineTotal;
    }
  }

  const rawSubtotal = bundleSubtotal + nonBundleSubtotal;
  const hasBundles = bundleSubtotal > 0;
  const hasOnlyBundles = hasBundles && nonBundleSubtotal <= 0;

  const validDiscountPct =
    couponDiscountPercent && couponDiscountPercent > 0 && nonBundleSubtotal > 0
      ? couponDiscountPercent
      : 0;
  const hasCoupon = validDiscountPct > 0;

  // Coupons apply exclusively to individual (non-bundle) products
  const couponDiscountAmount = hasCoupon
    ? Math.round(nonBundleSubtotal * (validDiscountPct / 100))
    : 0;
  const subtotal = Math.max(0, rawSubtotal - couponDiscountAmount);

  // Order-threshold free shipping applies exclusively to non-bundle products
  const qualifiesForBundleFreeShipping = hasFreeShippingBundle;
  const qualifiesForThresholdFreeShipping =
    shippingSettings.free_shipping_enabled &&
    nonBundleSubtotal >= shippingSettings.free_shipping_threshold &&
    (!hasCoupon || shippingSettings.allow_free_shipping_with_coupon);

  const isFreeShippingQualified =
    qualifiesForBundleFreeShipping || qualifiesForThresholdFreeShipping;

  const actualShippingCost = isFreeShippingQualified ? 0 : Math.max(0, baseShippingCost);
  const finalTotal = subtotal + actualShippingCost;

  let depositAmount = 0;
  if (paymentSettings.cod_deposit_required) {
    if (isFreeShippingQualified) {
      depositAmount = paymentSettings.cod_deposit_free_shipping_amount;
    } else if (paymentSettings.cod_deposit_amount_type === 'fixed') {
      depositAmount = paymentSettings.cod_deposit_fixed_amount;
    } else {
      depositAmount = actualShippingCost;
    }
  }

  return {
    bundleSubtotal,
    nonBundleSubtotal,
    rawSubtotal,
    hasBundles,
    hasOnlyBundles,
    hasFreeShippingBundle,
    couponDiscountAmount,
    subtotal,
    qualifiesForBundleFreeShipping,
    qualifiesForThresholdFreeShipping,
    isFreeShippingQualified,
    actualShippingCost,
    finalTotal,
    depositAmount,
  };
}
