import { normalizePhoneInput, validateEgyptianPhone } from '@/utils/phone';
import { detectPaymentMethod } from '@/lib/adminAnalytics';

export type CustomerSegmentKey =
  | 'vip'
  | 'loyal'
  | 'new'
  | 'promising'
  | 'at_risk'
  | 'cancelled_only';

export type CustomerType = 'new' | 'returning' | 'cancelled_only';

export interface CustomerOrderItemInput {
  quantity: number | null;
  price_at_time_of_order: number | null;
  product_id: number | null;
  products?:
    | {
        name?: string | null;
        image?: string | null;
        category?: string | null;
      }
    | Array<{
        name?: string | null;
        image?: string | null;
        category?: string | null;
      }>
    | null;
}

export interface CustomerOrderInput {
  id: string;
  customer_name: string;
  phone: string;
  governorate: string;
  address: string;
  notes?: string | null;
  subtotal_amount?: number | null;
  shipping_cost: number | null;
  total_amount: number;
  status: string;
  created_at: string;
  order_items?: CustomerOrderItemInput[] | null;
}

export interface CustomerOrderSummary {
  id: string;
  shortId: string;
  createdAt: string;
  status: string;
  governorate: string;
  address: string;
  totalAmount: number;
  subtotalAmount: number;
  shippingCost: number;
  paymentMethod: 'wallet' | 'cod_deposit' | 'cod' | 'unknown';
  couponCode: string | null;
  notes: string;
  isFirstValidOrder: boolean;
  items: Array<{
    productId: number | null;
    name: string;
    image: string;
    quantity: number;
    price: number;
  }>;
}

export interface CustomerProfile {
  id: string;
  name: string;
  alternateNames: string[];
  phone: string;
  whatsappPhone: string | null;
  governorate: string;
  governoratesUsed: string[];
  latestAddress: string;
  segment: CustomerSegmentKey;
  customerType: CustomerType;
  tags: string[];
  totalOrders: number;
  validOrdersCount: number;
  cancelledOrdersCount: number;
  totalSpend: number;
  productsSpend: number;
  averageOrderValue: number;
  totalItemsPurchased: number;
  firstOrderAt: string;
  lastOrderAt: string;
  daysSinceLastOrder: number;
  usedCoupons: string[];
  usedWalletPayment: boolean;
  usedCodPayment: boolean;
  topProducts: Array<{
    name: string;
    quantity: number;
    spend: number;
  }>;
  orders: CustomerOrderSummary[];
}

export interface SegmentSummary {
  key: CustomerSegmentKey;
  label: string;
  description: string;
  color: string;
  bgColor: string;
  count: number;
  percent: number;
  totalSpend: number;
}

export interface NewVsReturningMonthPoint {
  key: string;
  label: string;
  fullLabel: string;
  newOrders: number;
  returningOrders: number;
  newRevenue: number;
  returningRevenue: number;
}

export interface CustomersAnalyticsSummary {
  totalCustomers: number;
  activeCustomers: number;
  newCustomersCount: number;
  returningCustomersCount: number;
  cancelledOnlyCustomersCount: number;
  repeatCustomerRate: number;
  averageCustomerSpend: number;
  newCustomersRevenue: number;
  returningCustomersRevenue: number;
  newCustomersRevenueShare: number;
  returningCustomersRevenueShare: number;
  segments: SegmentSummary[];
  monthlyNewVsReturning: NewVsReturningMonthPoint[];
  governoratesList: string[];
}

export const SEGMENT_META: Record<
  CustomerSegmentKey,
  { label: string; description: string; color: string; bgColor: string }
> = {
  vip: {
    label: 'عملاء VIP',
    description: '3+ طلبات صالحة أو إجمالي إنفاق ≥ 3,000 ج.م',
    color: '#8c6d1f',
    bgColor: '#fef3c7',
  },
  loyal: {
    label: 'عملاء متكررون',
    description: 'طلبان صالحان فأكثر (ولاء مستمر)',
    color: '#15803d',
    bgColor: '#dcfce7',
  },
  new: {
    label: 'عملاء جدد',
    description: 'طلب واحد صالح خلال آخر 30 يوماً',
    color: '#2563eb',
    bgColor: '#dbeafe',
  },
  promising: {
    label: 'طلب واحد (متابعة)',
    description: 'طلب واحد صالح منذ 31 إلى 90 يوماً',
    color: '#7c3aed',
    bgColor: '#ede9fe',
  },
  at_risk: {
    label: 'خاملون (+90 يوم)',
    description: 'آخر طلب صالح منذ أكثر من 90 يوماً',
    color: '#c2410c',
    bgColor: '#ffedd5',
  },
  cancelled_only: {
    label: 'ملغى فقط',
    description: 'جميع طلباتهم السابقة ملغاة',
    color: '#b91c1c',
    bgColor: '#fee2e2',
  },
};

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const EGYPT_OFFSET_MS = 2 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function unwrapProduct(
  products: CustomerOrderItemInput['products']
): { name?: string | null; image?: string | null; category?: string | null } | null {
  if (!products) return null;
  return Array.isArray(products) ? products[0] || null : products;
}

export function normalizeCustomerPhoneKey(rawPhone: string, fallbackName: string): {
  key: string;
  displayPhone: string;
  whatsappPhone: string | null;
} {
  const validation = validateEgyptianPhone(rawPhone || '');
  if (validation.normalizedLocal) {
    return {
      key: validation.normalizedLocal,
      displayPhone: validation.normalizedLocal,
      whatsappPhone: `2${validation.normalizedLocal}`, // e.g. 201012345678
    };
  }

  const compact = normalizePhoneInput(rawPhone || '').replace(/[^\d]/g, '');
  if (compact.length >= 8) {
    const whatsapp =
      compact.startsWith('20') && compact.length === 12
        ? compact
        : compact.startsWith('01') && compact.length === 11
          ? `2${compact}`
          : null;
    return {
      key: compact,
      displayPhone: compact,
      whatsappPhone: whatsapp,
    };
  }

  const cleanName = (fallbackName || 'عميل غير معروف').trim().toLowerCase();
  return {
    key: `name:${cleanName}`,
    displayPhone: (rawPhone || '').trim() || 'غير متوفر',
    whatsappPhone: null,
  };
}

function extractCouponCode(notes: string | null | undefined): string | null {
  if (!notes) return null;
  const match = notes.match(/\(تم استخدام كود خصم:\s*([^)]+)\)/);
  return match ? match[1].trim() : null;
}

function classifySegment(params: {
  validOrdersCount: number;
  cancelledOrdersCount: number;
  totalSpend: number;
  daysSinceLastValidOrder: number;
}): CustomerSegmentKey {
  const { validOrdersCount, cancelledOrdersCount, totalSpend, daysSinceLastValidOrder } = params;

  if (validOrdersCount === 0 && cancelledOrdersCount > 0) {
    return 'cancelled_only';
  }
  if (validOrdersCount >= 3 || totalSpend >= 3000) {
    return 'vip';
  }
  if (validOrdersCount >= 2) {
    return daysSinceLastValidOrder > 90 ? 'at_risk' : 'loyal';
  }
  if (daysSinceLastValidOrder <= 30) {
    return 'new';
  }
  if (daysSinceLastValidOrder <= 90) {
    return 'promising';
  }
  return 'at_risk';
}

export function buildCustomersAnalytics(params: {
  orders: CustomerOrderInput[];
  now?: Date;
  paymentTitles?: { walletTitle?: string; codTitle?: string };
}): {
  customers: CustomerProfile[];
  summary: CustomersAnalyticsSummary;
} {
  const { orders, now = new Date(), paymentTitles } = params;
  const nowMs = now.getTime();

  // Group raw orders by normalized customer key
  const grouped = new Map<
    string,
    {
      id: string;
      displayPhone: string;
      whatsappPhone: string | null;
      rawOrders: CustomerOrderInput[];
    }
  >();

  orders.forEach((order) => {
    const phoneMeta = normalizeCustomerPhoneKey(order.phone, order.customer_name);
    const existing = grouped.get(phoneMeta.key);
    if (existing) {
      existing.rawOrders.push(order);
    } else {
      grouped.set(phoneMeta.key, {
        id: phoneMeta.key,
        displayPhone: phoneMeta.displayPhone,
        whatsappPhone: phoneMeta.whatsappPhone,
        rawOrders: [order],
      });
    }
  });

  const customers: CustomerProfile[] = [];
  const allGovsSet = new Set<string>();
  const monthlyMap = new Map<
    string,
    {
      year: number;
      month: number;
      newOrders: number;
      returningOrders: number;
      newRevenue: number;
      returningRevenue: number;
    }
  >();

  let newCustomersRevenue = 0;
  let returningCustomersRevenue = 0;

  grouped.forEach((group) => {
    // Sort ascending chronologically first to find the customer's first-ever valid order
    const ascOrders = [...group.rawOrders].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );

    const firstValidOrder = ascOrders.find((o) => o.status !== 'cancelled');
    const firstValidOrderId = firstValidOrder?.id ?? null;

    // Track monthly new vs returning orders & revenue
    ascOrders.forEach((order) => {
      if (order.status === 'cancelled') return;
      const egyptDate = new Date(new Date(order.created_at).getTime() + EGYPT_OFFSET_MS);
      const y = egyptDate.getUTCFullYear();
      const m = egyptDate.getUTCMonth();
      const mKey = `${y}-${String(m + 1).padStart(2, '0')}`;
      if (!monthlyMap.has(mKey)) {
        monthlyMap.set(mKey, {
          year: y,
          month: m,
          newOrders: 0,
          returningOrders: 0,
          newRevenue: 0,
          returningRevenue: 0,
        });
      }
      const bucket = monthlyMap.get(mKey)!;
      const amt = order.total_amount || 0;
      if (order.id === firstValidOrderId) {
        bucket.newOrders += 1;
        bucket.newRevenue += amt;
      } else {
        bucket.returningOrders += 1;
        bucket.returningRevenue += amt;
      }
    });

    // Desc chronological for display
    const descOrders = [...ascOrders].reverse();
    const latestOrder = descOrders[0];
    const earliestOrder = ascOrders[0];

    const nameSet = new Set<string>();
    const govSet = new Set<string>();
    const couponSet = new Set<string>();
    const prodAgg = new Map<string, { name: string; quantity: number; spend: number }>();

    let validOrdersCount = 0;
    let cancelledOrdersCount = 0;
    let totalSpend = 0;
    let productsSpend = 0;
    let totalItemsPurchased = 0;
    let usedWalletPayment = false;
    let usedCodPayment = false;
    let lastValidOrderAtMs = 0;

    const orderSummaries: CustomerOrderSummary[] = descOrders.map((order) => {
      const cleanName = (order.customer_name || '').trim();
      if (cleanName) nameSet.add(cleanName);

      const cleanGov = (order.governorate || 'غير محدد').trim();
      if (cleanGov) {
        govSet.add(cleanGov);
        allGovsSet.add(cleanGov);
      }

      const paymentMethod = detectPaymentMethod(
        order.notes,
        paymentTitles?.walletTitle,
        paymentTitles?.codTitle
      );
      const couponCode = extractCouponCode(order.notes);
      if (couponCode) couponSet.add(couponCode);

      if (paymentMethod === 'wallet') usedWalletPayment = true;
      if (paymentMethod === 'cod' || paymentMethod === 'cod_deposit') usedCodPayment = true;

      const isValid = order.status !== 'cancelled';
      const shipping = order.shipping_cost || 0;
      const totalAmt = order.total_amount || 0;
      const prodAmt =
        order.subtotal_amount != null ? order.subtotal_amount : Math.max(0, totalAmt - shipping);

      if (isValid) {
        validOrdersCount += 1;
        totalSpend += totalAmt;
        productsSpend += Math.max(0, totalAmt - shipping);
        const orderMs = new Date(order.created_at).getTime();
        if (orderMs > lastValidOrderAtMs) lastValidOrderAtMs = orderMs;
      } else {
        cancelledOrdersCount += 1;
      }

      const items = (order.order_items || []).map((item) => {
        const prod = unwrapProduct(item.products);
        const qty = item.quantity || 0;
        const price = item.price_at_time_of_order || 0;
        const pName = prod?.name || 'منتج محذوف';

        if (isValid) {
          totalItemsPurchased += qty;
          const pKey = String(item.product_id ?? pName);
          const existingProd = prodAgg.get(pKey);
          if (existingProd) {
            existingProd.quantity += qty;
            existingProd.spend += qty * price;
          } else {
            prodAgg.set(pKey, { name: pName, quantity: qty, spend: qty * price });
          }
        }

        return {
          productId: item.product_id,
          name: pName,
          image: prod?.image || '',
          quantity: qty,
          price,
        };
      });

      return {
        id: order.id,
        shortId: order.id.split('-')[0],
        createdAt: order.created_at,
        status: order.status,
        governorate: cleanGov,
        address: order.address || '',
        totalAmount: totalAmt,
        subtotalAmount: prodAmt,
        shippingCost: shipping,
        paymentMethod,
        couponCode,
        notes: order.notes || '',
        isFirstValidOrder: order.id === firstValidOrderId,
        items,
      };
    });

    const referenceLastOrderMs =
      lastValidOrderAtMs > 0 ? lastValidOrderAtMs : new Date(latestOrder.created_at).getTime();
    const daysSinceLastOrder = Math.max(0, Math.floor((nowMs - referenceLastOrderMs) / DAY_MS));

    const customerType: CustomerType =
      validOrdersCount === 0
        ? 'cancelled_only'
        : validOrdersCount >= 2
          ? 'returning'
          : 'new';

    const segment = classifySegment({
      validOrdersCount,
      cancelledOrdersCount,
      totalSpend,
      daysSinceLastValidOrder: daysSinceLastOrder,
    });

    if (customerType === 'new') newCustomersRevenue += totalSpend;
    else if (customerType === 'returning') returningCustomersRevenue += totalSpend;

    const tags: string[] = [];
    if (couponSet.size > 0) tags.push('مستخدم للكوبونات');
    if (usedWalletPayment) tags.push('دفع إلكتروني');
    if (usedCodPayment) tags.push('دفع عند الاستلام');
    if (govSet.size > 1) tags.push('متعدد المحافظات');
    if (totalSpend >= 2000 && validOrdersCount >= 1) tags.push('قيمة إنفاق عالية');

    const topProducts = Array.from(prodAgg.values())
      .sort((a, b) => b.quantity - a.quantity || b.spend - a.spend)
      .slice(0, 5);

    const primaryName = (latestOrder.customer_name || '').trim() || 'عميل بدون اسم';
    const alternateNames = Array.from(nameSet).filter((n) => n !== primaryName);

    customers.push({
      id: group.id,
      name: primaryName,
      alternateNames,
      phone: group.displayPhone,
      whatsappPhone: group.whatsappPhone,
      governorate: (latestOrder.governorate || 'غير محدد').trim(),
      governoratesUsed: Array.from(govSet),
      latestAddress: latestOrder.address || '',
      segment,
      customerType,
      tags,
      totalOrders: descOrders.length,
      validOrdersCount,
      cancelledOrdersCount,
      totalSpend,
      productsSpend,
      averageOrderValue: validOrdersCount > 0 ? Math.round(totalSpend / validOrdersCount) : 0,
      totalItemsPurchased,
      firstOrderAt: earliestOrder.created_at,
      lastOrderAt: latestOrder.created_at,
      daysSinceLastOrder,
      usedCoupons: Array.from(couponSet),
      usedWalletPayment,
      usedCodPayment,
      topProducts,
      orders: orderSummaries,
    });
  });

  // Sort default by total spend descending, then last order date
  customers.sort(
    (a, b) =>
      b.totalSpend - a.totalSpend ||
      new Date(b.lastOrderAt).getTime() - new Date(a.lastOrderAt).getTime()
  );

  const totalCustomers = customers.length;
  const newCustomersCount = customers.filter((c) => c.customerType === 'new').length;
  const returningCustomersCount = customers.filter((c) => c.customerType === 'returning').length;
  const cancelledOnlyCustomersCount = customers.filter(
    (c) => c.customerType === 'cancelled_only'
  ).length;
  const activeCustomers = newCustomersCount + returningCustomersCount;

  const repeatCustomerRate =
    activeCustomers > 0 ? Math.round((returningCustomersCount / activeCustomers) * 1000) / 10 : 0;

  const totalActiveSpend = newCustomersRevenue + returningCustomersRevenue;
  const averageCustomerSpend =
    activeCustomers > 0 ? Math.round(totalActiveSpend / activeCustomers) : 0;

  const newCustomersRevenueShare =
    totalActiveSpend > 0 ? Math.round((newCustomersRevenue / totalActiveSpend) * 1000) / 10 : 0;
  const returningCustomersRevenueShare =
    totalActiveSpend > 0
      ? Math.round((returningCustomersRevenue / totalActiveSpend) * 1000) / 10
      : 0;

  const segmentOrder: CustomerSegmentKey[] = [
    'vip',
    'loyal',
    'new',
    'promising',
    'at_risk',
    'cancelled_only',
  ];

  const segments: SegmentSummary[] = segmentOrder.map((key) => {
    const matched = customers.filter((c) => c.segment === key);
    const spend = matched.reduce((s, c) => s + c.totalSpend, 0);
    return {
      key,
      label: SEGMENT_META[key].label,
      description: SEGMENT_META[key].description,
      color: SEGMENT_META[key].color,
      bgColor: SEGMENT_META[key].bgColor,
      count: matched.length,
      percent: totalCustomers > 0 ? Math.round((matched.length / totalCustomers) * 1000) / 10 : 0,
      totalSpend: spend,
    };
  });

  const monthlyNewVsReturning: NewVsReturningMonthPoint[] = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([key, val]) => ({
      key,
      label: ARABIC_MONTHS[val.month],
      fullLabel: `${ARABIC_MONTHS[val.month]} ${val.year}`,
      newOrders: val.newOrders,
      returningOrders: val.returningOrders,
      newRevenue: val.newRevenue,
      returningRevenue: val.returningRevenue,
    }));

  return {
    customers,
    summary: {
      totalCustomers,
      activeCustomers,
      newCustomersCount,
      returningCustomersCount,
      cancelledOnlyCustomersCount,
      repeatCustomerRate,
      averageCustomerSpend,
      newCustomersRevenue,
      returningCustomersRevenue,
      newCustomersRevenueShare,
      returningCustomersRevenueShare,
      segments,
      monthlyNewVsReturning,
      governoratesList: Array.from(allGovsSet).sort((a, b) => a.localeCompare(b, 'ar')),
    },
  };
}
