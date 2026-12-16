'use server';

import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { checkRateLimit } from '@/app/actions/rateLimit';
import { validateCoupon } from '@/app/actions/coupons';
import { getShippingSettings, getPaymentSettings } from '@/app/actions/settings';
import { createProductSlug } from '@/utils/slug';
import { getEgyptianPhoneErrorMessage, validateEgyptianPhone } from '@/utils/phone';
import {
  aggregateStockItems,
  checkStockAvailability,
  deductStockForItems,
  loadOffersConfigAdmin,
  restoreStockForItems,
  revalidateInventoryPaths,
  StockProductRow,
} from '@/lib/inventory';
import {
  computeBundleEffectiveStock,
  expandOrderedBundleComponents,
  getBundleComponentIds,
  isBundleProductId,
  isProductVisibleOnStorefront,
  type ExpandedOrderComponent,
  type OffersConfig,
} from '@/lib/offersConfig';

export interface ProductStockSnapshot {
  id: number;
  price: number;
  stock_quantity: number | null;
  is_bundle?: boolean;
  is_available?: boolean;
}

export interface CreateOrderInput {
  customerName: string;
  phone: string;
  governorate: string;
  address: string;
  notes?: string;
  paymentMethod: 'wallet' | 'cod';
  walletReference?: string;
  hasReceipt?: boolean;
  couponCode?: string | null;
  locale?: 'ar' | 'en';
  items: Array<{
    productId: number;
    quantity: number;
  }>;
}

export interface CreateOrderResult {
  success: boolean;
  error?: string;
  stockUpdates?: ProductStockSnapshot[];
  orderId?: string;
  subtotal?: number;
  shippingCost?: number;
  totalAmount?: number;
  depositAmount?: number;
  appliedCoupon?: { code: string; discount: number } | null;
  walletTitle?: string;
  codTitle?: string;
  orderedItems?: Array<{
    productId: number;
    name: string;
    name_en: string | null;
    quantity: number;
    price: number;
    isBundle?: boolean;
    bundleComponents?: ExpandedOrderComponent[];
  }>;
}

function collectNeededProductIds(productIds: number[], config: OffersConfig): number[] {
  const allIds = new Set<number>(productIds);
  for (const id of productIds) {
    for (const cid of getBundleComponentIds(config, id)) {
      allIds.add(cid);
    }
  }
  return Array.from(allIds);
}

async function fetchStockSnapshots(
  productIds: number[],
  existingConfig?: OffersConfig
): Promise<ProductStockSnapshot[]> {
  if (productIds.length === 0) return [];
  const config = existingConfig || (await loadOffersConfigAdmin());
  const neededIds = collectNeededProductIds(productIds, config);

  const { data, error } = await supabaseAdmin
    .from('products')
    .select('id, price, stock_quantity')
    .in('id', neededIds);

  if (error || !data) return [];

  const rowMap = new Map(data.map((p) => [p.id, p]));
  const stockLookup = new Map<number, number | null | undefined>(
    data.map((p) => [p.id, p.stock_quantity])
  );

  return productIds
    .map((id) => {
      const p = rowMap.get(id);
      if (!p) {
        return {
          id,
          price: 0,
          stock_quantity: 0,
          is_bundle: isBundleProductId(config, id),
          is_available: false,
        };
      }
      const componentIds = getBundleComponentIds(config, id);
      const isBundle = componentIds.length > 0;
      const isAvailable = isProductVisibleOnStorefront(config, id);
      const effectiveStock = !isAvailable
        ? 0
        : isBundle
          ? computeBundleEffectiveStock(componentIds, stockLookup)
          : p.stock_quantity;

      return {
        id: p.id,
        price: p.price,
        stock_quantity: effectiveStock,
        is_bundle: isBundle,
        is_available: isAvailable,
      };
    });
}

export async function getCartStockSnapshot(
  productIds: number[]
): Promise<{ success: boolean; products: ProductStockSnapshot[] }> {
  const cleanIds = Array.from(
    new Set(productIds.map(Number).filter((id) => Number.isInteger(id) && id > 0))
  ).slice(0, 100);

  if (cleanIds.length === 0) {
    return { success: true, products: [] };
  }

  const products = await fetchStockSnapshots(cleanIds);
  return { success: true, products };
}

export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  const locale: 'ar' | 'en' = input.locale === 'ar' ? 'ar' : 'en';

  try {
    const customerName = (input.customerName || '').trim();
    const phone = (input.phone || '').trim();
    const governorate = (input.governorate || '').trim();
    const address = (input.address || '').trim();
    const notes = (input.notes || '').trim();
    const walletReference = (input.walletReference || '').trim();

    if (!customerName || !address || !governorate) {
      return {
        success: false,
        error:
          locale === 'en'
            ? 'Please fill in all required shipping fields.'
            : 'يرجى تعبئة جميع بيانات الشحن المطلوبة.',
      };
    }

    const phoneValidation = validateEgyptianPhone(phone);
    if (phoneValidation.status !== 'valid' || !phoneValidation.normalizedLocal) {
      return {
        success: false,
        error: getEgyptianPhoneErrorMessage(phoneValidation.status, locale),
      };
    }
    const normalizedPhone = phoneValidation.normalizedLocal;

    const aggregatedItems = aggregateStockItems(input.items || []);
    if (aggregatedItems.length === 0) {
      return {
        success: false,
        error: locale === 'en' ? 'Your cart is empty.' : 'سلة المشتريات فارغة.',
      };
    }

    const productIds = aggregatedItems.map((i) => i.productId);
    const offersConfig = await loadOffersConfigAdmin();
    const allNeededIds = collectNeededProductIds(productIds, offersConfig);

    // 1. Fetch authoritative product prices & live stock from DB (including bundle components)
    const { data: dbProducts, error: productsError } = await supabaseAdmin
      .from('products')
      .select('id, name, name_en, price, stock_quantity')
      .in('id', allNeededIds);

    if (productsError || !dbProducts) {
      console.error('Fetch products for order error:', productsError);
      return {
        success: false,
        error:
          locale === 'en'
            ? 'An error occurred while verifying products. Please try again.'
            : 'حدث خطأ أثناء التحقق من المنتجات. يرجى المحاولة مرة أخرى.',
      };
    }

    const productMap = new Map<number, StockProductRow>(
      dbProducts.map((p) => [p.id, p])
    );

    // 1b. Verify all ordered items are currently visible/active on the storefront
    for (const item of aggregatedItems) {
      const orderedProduct = productMap.get(item.productId);
      if (!orderedProduct || !isProductVisibleOnStorefront(offersConfig, item.productId)) {
        const stockUpdates = await fetchStockSnapshots(productIds, offersConfig);
        const displayName = orderedProduct
          ? locale === 'en'
            ? orderedProduct.name_en || orderedProduct.name
            : orderedProduct.name
          : `#${item.productId}`;
        return {
          success: false,
          error:
            locale === 'en'
              ? `Offer or product "${displayName}" is currently unavailable. Please remove it from your cart.`
              : `العرض أو المنتج "${displayName}" غير متاح حالياً. يرجى إزالته من السلة للمتابعة.`,
          stockUpdates,
        };
      }
    }

    // 2. Pre-check stock availability before consuming rate limit
    const stockCheck = await checkStockAvailability(
      aggregatedItems,
      productMap,
      locale,
      offersConfig
    );
    if (!stockCheck.available) {
      const stockUpdates = await fetchStockSnapshots(productIds, offersConfig);
      return {
        success: false,
        error: stockCheck.error,
        stockUpdates,
      };
    }

    // 3. Calculate totals using authoritative DB prices (coupons do NOT apply to bundles)
    let bundleSubtotal = 0;
    let nonBundleSubtotal = 0;
    for (const item of aggregatedItems) {
      const product = productMap.get(item.productId)!;
      const lineTotal = product.price * item.quantity;
      if (isBundleProductId(offersConfig, item.productId)) {
        bundleSubtotal += lineTotal;
      } else {
        nonBundleSubtotal += lineTotal;
      }
    }
    const rawSubtotal = bundleSubtotal + nonBundleSubtotal;

    let appliedCoupon: { code: string; discount: number } | null = null;
    if (input.couponCode && input.couponCode.trim()) {
      if (nonBundleSubtotal <= 0) {
        return {
          success: false,
          error:
            locale === 'en'
              ? 'Coupon codes cannot be applied to bundles and routines.'
              : 'أكواد الخصم غير متاحة على مجموعات العناية والروتين لأنها مخفضة بالفعل.',
        };
      }

      const couponResult = await validateCoupon(input.couponCode.trim());
      if (couponResult.error || !couponResult.code || !couponResult.discount) {
        return {
          success: false,
          error:
            couponResult.error ||
            (locale === 'en'
              ? 'Invalid or expired coupon code.'
              : 'كود الخصم غير صحيح أو منتهي الصلاحية.'),
        };
      }
      appliedCoupon = { code: couponResult.code, discount: couponResult.discount };
    }

    const couponDiscountAmount = appliedCoupon
      ? Math.round(nonBundleSubtotal * (appliedCoupon.discount / 100))
      : 0;
    const subtotal = Math.max(0, rawSubtotal - couponDiscountAmount);

    // 4. Load dynamic shipping and payment settings
    const [shipRes, payRes] = await Promise.all([
      getShippingSettings(),
      getPaymentSettings(),
    ]);

    const shippingSettings = shipRes.data;
    const paymentSettings = payRes.data;

    if (input.paymentMethod === 'wallet' && !paymentSettings.wallet_enabled) {
      return {
        success: false,
        error:
          locale === 'en'
            ? 'Electronic wallet payment is currently unavailable.'
            : 'الدفع عبر المحفظة غير متاح حالياً.',
      };
    }

    if (input.paymentMethod === 'cod' && !paymentSettings.cod_enabled) {
      return {
        success: false,
        error:
          locale === 'en'
            ? 'Cash on Delivery is currently unavailable.'
            : 'الدفع عند الاستلام غير متاح حالياً.',
      };
    }

    const activeGovs = shippingSettings.governorates.filter((g) => g.is_active !== false);
    const matchedGov = activeGovs.find((g) => g.name === governorate);
    if (!matchedGov) {
      return {
        success: false,
        error:
          locale === 'en'
            ? 'Selected governorate is currently unavailable.'
            : 'المحافظة المختارة غير متاحة للشحن حالياً.',
      };
    }

    const isFreeShippingQualified =
      shippingSettings.free_shipping_enabled &&
      rawSubtotal >= shippingSettings.free_shipping_threshold &&
      (!appliedCoupon || shippingSettings.allow_free_shipping_with_coupon);

    const actualShippingCost = isFreeShippingQualified ? 0 : matchedGov.shippingCost;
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

    if (input.paymentMethod === 'wallet') {
      if (!walletReference) {
        return {
          success: false,
          error:
            locale === 'en'
              ? 'Please provide the sender phone number or transaction ID.'
              : 'يرجى كتابة رقم الهاتف المحول منه أو رقم العملية لتأكيد الدفع.',
        };
      }
      if (paymentSettings.require_receipt_upload && !input.hasReceipt) {
        return {
          success: false,
          error:
            locale === 'en'
              ? 'Please attach the transfer screenshot to confirm your order.'
              : 'يرجى إرفاق سكرين شوت التحويل لتأكيد الطلب.',
        };
      }
    }

    if (input.paymentMethod === 'cod' && depositAmount > 0) {
      if (!walletReference) {
        return {
          success: false,
          error:
            locale === 'en'
              ? 'Please provide the sender phone number to confirm deposit payment.'
              : 'يرجى كتابة رقم الهاتف المحول منه لتأكيد دفع العربون.',
        };
      }
      if (paymentSettings.require_receipt_upload && !input.hasReceipt) {
        return {
          success: false,
          error:
            locale === 'en'
              ? 'Please attach the deposit transfer screenshot to confirm your order.'
              : 'يرجى إرفاق سكرين شوت تحويل العربون لتأكيد الطلب.',
        };
      }
    }

    // 5. Check IP Rate Limit against spam bots
    const rateLimitResult = await checkRateLimit();
    if (!rateLimitResult.success) {
      return {
        success: false,
        error:
          rateLimitResult.message ||
          (locale === 'en'
            ? 'An unexpected error occurred. Please try again later.'
            : 'حدث خطأ غير متوقع. يرجى المحاولة لاحقاً.'),
      };
    }

    // 6. Atomically deduct stock from products
    const deductResult = await deductStockForItems(aggregatedItems, locale);
    if (!deductResult.success) {
      const stockUpdates = await fetchStockSnapshots(productIds, offersConfig);
      return {
        success: false,
        error: deductResult.error,
        stockUpdates,
      };
    }

    // 7. Create order & order_items (roll back stock if either insert fails)
    const orderId = crypto.randomUUID();
    const paymentNoteDetail =
      input.paymentMethod === 'wallet'
        ? `\n[${paymentSettings.wallet_title} - الرقم المرجعي: ${walletReference}]`
        : `\n[${paymentSettings.cod_title}${
            depositAmount > 0
              ? ` - تم دفع ${depositAmount} مقدماً من: ${walletReference || 'لم يحدد'}`
              : ' - بدون عربون'
          }]`;

    const fullNotes =
      notes +
      (appliedCoupon ? `\n(تم استخدام كود خصم: ${appliedCoupon.code})` : '') +
      paymentNoteDetail;

    const { error: orderError } = await supabaseAdmin.from('orders').insert({
      id: orderId,
      customer_name: customerName,
      phone: normalizedPhone,
      governorate: matchedGov.name,
      address,
      notes: fullNotes,
      subtotal_amount: subtotal,
      shipping_cost: actualShippingCost,
      total_amount: finalTotal,
      status: 'pending',
    });

    if (orderError) {
      console.error('Order Insert Error:', orderError);
      await restoreStockForItems(deductResult.deductedItems);
      return {
        success: false,
        error:
          locale === 'en'
            ? `An error occurred while placing the order: ${orderError.message}`
            : `حدث خطأ أثناء تسجيل الطلب: ${orderError.message}`,
      };
    }

    const orderItems = aggregatedItems.map((item) => ({
      order_id: orderId,
      product_id: item.productId,
      quantity: item.quantity,
      price_at_time_of_order: productMap.get(item.productId)!.price,
    }));

    const { error: itemsError } = await supabaseAdmin
      .from('order_items')
      .insert(orderItems);

    if (itemsError) {
      console.error('Order Items Insert Error:', itemsError);
      // Roll back order and deducted stock so inventory and orders stay consistent
      await supabaseAdmin.from('orders').delete().eq('id', orderId);
      await restoreStockForItems(deductResult.deductedItems);
      return {
        success: false,
        error:
          locale === 'en'
            ? 'An error occurred while saving order items. Please try again.'
            : 'حدث خطأ أثناء حفظ منتجات الطلب. يرجى المحاولة مرة أخرى.',
      };
    }

    // 8. Revalidate cached storefront & admin inventory views
    const productSlugs = dbProducts.map((p) => createProductSlug(p.name, p.id));
    revalidateInventoryPaths(productSlugs);

    const productNameLookup = new Map<number, string>(
      dbProducts.map((p) => [p.id, p.name])
    );

    return {
      success: true,
      orderId,
      subtotal,
      shippingCost: actualShippingCost,
      totalAmount: finalTotal,
      depositAmount,
      appliedCoupon,
      walletTitle: paymentSettings.wallet_title,
      codTitle: paymentSettings.cod_title,
      orderedItems: aggregatedItems.map((item) => {
        const p = productMap.get(item.productId)!;
        const componentIds = getBundleComponentIds(offersConfig, item.productId);
        const isBundle = componentIds.length > 0;
        const bundleComponents = isBundle
          ? expandOrderedBundleComponents(componentIds, item.quantity, productNameLookup)
          : undefined;
        return {
          productId: item.productId,
          name: p.name,
          name_en: p.name_en,
          quantity: item.quantity,
          price: p.price,
          ...(isBundle ? { isBundle: true, bundleComponents } : {}),
        };
      }),
    };
  } catch (err: unknown) {
    console.error('Create Order Unexpected Error:', err);
    return {
      success: false,
      error:
        locale === 'en'
          ? 'An unexpected error occurred while processing your order.'
          : 'حدث خطأ غير متوقع أثناء تنفيذ الطلب. يرجى المحاولة لاحقاً.',
    };
  }
}
