import { governorates as defaultGovernorates } from '@/data/governorates';

export type AnalyticsPeriod =
  | 'all'
  | 'today'
  | 'yesterday'
  | '7d'
  | 'last_week'
  | '30d'
  | 'last_month'
  | '90d'
  | '1y'
  | 'custom';

export interface ResolvedPeriodWindow {
  period: AnalyticsPeriod;
  startDateIso: string | null;
  endDateIso: string | null;
  prevStartDateIso: string | null;
  prevEndDateIso: string | null;
  selectedDays: string[] | null;
  selectedDayInts: Set<number> | null;
  periodLabel: string;
  periodSubtitle: string;
  comparisonLabel: string;
}

export interface OrderItemRecord {
  quantity: number | null;
  price_at_time_of_order: number | null;
  product_id: number | null;
  products?:
    | {
        name?: string | null;
        cost_price?: number | null;
        category?: string | null;
      }
    | Array<{
        name?: string | null;
        cost_price?: number | null;
        category?: string | null;
      }>
    | null;
}

export interface OrderRecord {
  id: string;
  total_amount: number;
  subtotal_amount?: number | null;
  shipping_cost: number | null;
  governorate: string;
  status: string;
  notes?: string | null;
  created_at: string;
  order_items?: OrderItemRecord[] | null;
}

export interface StoreMetricRow {
  id: number;
  total_visits: number;
}

export interface GovernorateShipping {
  name: string;
  shippingCost: number;
}

export interface TimeSeriesPoint {
  key: string;
  label: string;
  fullLabel: string;
  revenue: number;
  netProfit: number;
  cogs: number;
  shippingLoss: number;
  orders: number;
  validOrders: number;
  aov: number;
  visits: number;
  addToCart: number;
  initiateCheckout: number;
  prevRevenue: number;
  prevNetProfit: number;
  prevOrders: number;
  prevAov: number;
  prevVisits: number;
}

export interface FunnelStage {
  id: 'visits' | 'cart' | 'checkout' | 'orders';
  label: string;
  count: number;
  prevCount: number | null;
  percentOfVisits: number;
  stepConversionPercent: number | null;
  color: string;
}

export interface BreakdownSlice {
  key: string;
  label: string;
  count: number;
  amount: number;
  percent: number;
  color: string;
}

export interface RankingItem {
  key: string;
  label: string;
  subLabel?: string;
  primaryValue: number;
  secondaryValue: number;
  percent: number;
}

export interface AdminChartsData {
  period: AnalyticsPeriod;
  hasComparison: boolean;
  granularity: 'hour' | 'day' | 'week' | 'month';
  visitsSupportsGranularity: boolean;
  visitsComparisonLabels?: {
    note: string;
    currentLabel: string;
    previousLabel: string;
  };
  timeSeries: TimeSeriesPoint[];
  funnel: {
    overallConversionRate: number;
    prevOverallConversionRate: number | null;
    stages: FunnelStage[];
  };
  orderStatuses: BreakdownSlice[];
  paymentMethods: BreakdownSlice[];
  topGovernorates: RankingItem[];
  topCategories: RankingItem[];
  topProducts: RankingItem[];
  financialSummary: {
    grossRevenue: number;
    totalCogs: number;
    totalShippingLoss: number;
    netProfit: number;
    profitMarginPercent: number;
  };
}

const EGYPT_OFFSET_MS = 2 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const ARABIC_MONTHS = [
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

const ARABIC_WEEKDAYS = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

export function toEgyptDate(date: Date): Date {
  return new Date(date.getTime() + EGYPT_OFFSET_MS);
}

export function toEgyptDateInt(date: Date): number {
  const egypt = toEgyptDate(date);
  const y = egypt.getUTCFullYear();
  const m = String(egypt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(egypt.getUTCDate()).padStart(2, '0');
  return parseInt(`${y}${m}${d}`, 10);
}

export function formatUtcMsToYmd(utcMs: number): string {
  const egypt = toEgyptDate(new Date(utcMs));
  const y = egypt.getUTCFullYear();
  const m = String(egypt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(egypt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseYmdToEgyptMidnightUtcMs(ymd: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) return null;
  const y = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const d = parseInt(match[3], 10);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return dt.getTime() - EGYPT_OFFSET_MS;
}

export function ymdToDateInt(ymd: string): number {
  return parseInt(ymd.replaceAll('-', ''), 10);
}

export function formatDateArabicShort(utcMs: number): string {
  const egypt = toEgyptDate(new Date(utcMs));
  const day = egypt.getUTCDate();
  const month = ARABIC_MONTHS[egypt.getUTCMonth()];
  return `${day} ${month}`;
}

export function formatDateArabicWithYear(utcMs: number): string {
  const egypt = toEgyptDate(new Date(utcMs));
  const day = egypt.getUTCDate();
  const month = ARABIC_MONTHS[egypt.getUTCMonth()];
  const year = egypt.getUTCFullYear();
  return `${day} ${month} ${year}`;
}

export function formatDateArabicFull(utcMs: number): string {
  const egypt = toEgyptDate(new Date(utcMs));
  const weekday = ARABIC_WEEKDAYS[egypt.getUTCDay()];
  return `${weekday}، ${formatDateArabicWithYear(utcMs)}`;
}

const VALID_PRESET_PERIODS = new Set<AnalyticsPeriod>([
  'all',
  'today',
  'yesterday',
  '7d',
  'last_week',
  '30d',
  'last_month',
  '90d',
  '1y',
  'custom',
]);

export function resolvePeriodWindow(params: {
  period?: string;
  from?: string;
  to?: string;
  days?: string;
  now?: Date;
}): ResolvedPeriodWindow {
  const now = params.now ?? new Date();
  const egyptNow = toEgyptDate(now);
  const todayStartMs =
    Date.UTC(egyptNow.getUTCFullYear(), egyptNow.getUTCMonth(), egyptNow.getUTCDate(), 0, 0, 0, 0) -
    EGYPT_OFFSET_MS;

  const rawPeriod = (params.period || 'all').trim();
  const candidatePeriod: AnalyticsPeriod = VALID_PRESET_PERIODS.has(rawPeriod as AnalyticsPeriod)
    ? (rawPeriod as AnalyticsPeriod)
    : 'all';

  if (candidatePeriod === 'custom') {
    // 1. Check discrete days list (?period=custom&days=2026-12-01,2026-12-05)
    if (params.days && params.days.trim()) {
      const seen = new Set<string>();
      params.days
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((s) => {
          if (parseYmdToEgyptMidnightUtcMs(s) !== null) {
            seen.add(s);
          }
        });

      const validDays = Array.from(seen).sort((a, b) => a.localeCompare(b)).slice(0, 366);
      if (validDays.length === 1) {
        const dayMs = parseYmdToEgyptMidnightUtcMs(validDays[0])!;
        const startDateIso = new Date(dayMs).toISOString();
        const endDateIso = new Date(dayMs + DAY_MS).toISOString();
        const prevStartDateIso = new Date(dayMs - DAY_MS).toISOString();
        return {
          period: 'custom',
          startDateIso,
          endDateIso,
          prevStartDateIso,
          prevEndDateIso: startDateIso,
          selectedDays: null,
          selectedDayInts: null,
          periodLabel: formatDateArabicWithYear(dayMs),
          periodSubtitle: `اليوم المحدد: ${formatDateArabicFull(dayMs)}`,
          comparisonLabel: 'مقارنة باليوم السابق',
        };
      }

      if (validDays.length >= 2) {
        const firstMs = parseYmdToEgyptMidnightUtcMs(validDays[0])!;
        const lastMs = parseYmdToEgyptMidnightUtcMs(validDays[validDays.length - 1])!;
        const selectedDayInts = new Set(validDays.map(ymdToDateInt));
        const previewDates =
          validDays.length <= 4
            ? validDays
                .map((d) => formatDateArabicShort(parseYmdToEgyptMidnightUtcMs(d)!))
                .join('، ')
            : `${formatDateArabicShort(firstMs)} ... ${formatDateArabicWithYear(lastMs)}`;

        return {
          period: 'custom',
          startDateIso: new Date(firstMs).toISOString(),
          endDateIso: new Date(lastMs + DAY_MS).toISOString(),
          prevStartDateIso: null,
          prevEndDateIso: null,
          selectedDays: validDays,
          selectedDayInts,
          periodLabel: `${validDays.length} أيام محددة`,
          periodSubtitle: `أيام محددة (${validDays.length}): ${previewDates}`,
          comparisonLabel: '',
        };
      }
    }

    // 2. Check range (?period=custom&from=YYYY-MM-DD&to=YYYY-MM-DD)
    const fromMs = params.from ? parseYmdToEgyptMidnightUtcMs(params.from) : null;
    const toMs = params.to ? parseYmdToEgyptMidnightUtcMs(params.to) : null;
    if (fromMs !== null || toMs !== null) {
      const a = fromMs ?? toMs!;
      const b = toMs ?? fromMs!;
      const startMs = Math.min(a, b);
      const lastMs = Math.max(a, b);
      const endMs = lastMs + DAY_MS;
      const spanDays = Math.round((lastMs - startMs) / DAY_MS) + 1;
      const prevStartMs = startMs - spanDays * DAY_MS;
      const startDateIso = new Date(startMs).toISOString();

      if (spanDays === 1) {
        return {
          period: 'custom',
          startDateIso,
          endDateIso: new Date(endMs).toISOString(),
          prevStartDateIso: new Date(prevStartMs).toISOString(),
          prevEndDateIso: startDateIso,
          selectedDays: null,
          selectedDayInts: null,
          periodLabel: formatDateArabicWithYear(startMs),
          periodSubtitle: `اليوم المحدد: ${formatDateArabicFull(startMs)}`,
          comparisonLabel: 'مقارنة باليوم السابق',
        };
      }

      return {
        period: 'custom',
        startDateIso,
        endDateIso: new Date(endMs).toISOString(),
        prevStartDateIso: new Date(prevStartMs).toISOString(),
        prevEndDateIso: startDateIso,
        selectedDays: null,
        selectedDayInts: null,
        periodLabel: `${formatDateArabicShort(startMs)} - ${formatDateArabicShort(lastMs)}`,
        periodSubtitle: `من ${formatDateArabicWithYear(startMs)} إلى ${formatDateArabicWithYear(lastMs)} (${spanDays} يوم)`,
        comparisonLabel: `مقارنة بـ ${spanDays} أيام السابقة`,
      };
    }

    // Fallback to 'all' if custom params were missing/invalid
    return {
      period: 'all',
      startDateIso: null,
      endDateIso: null,
      prevStartDateIso: null,
      prevEndDateIso: null,
      selectedDays: null,
      selectedDayInts: null,
      periodLabel: 'كل الأوقات',
      periodSubtitle: 'مقارنة الأداء والنمو عبر كامل تاريخ المتجر',
      comparisonLabel: '',
    };
  }

  if (candidatePeriod === 'today') {
    const startDateIso = new Date(todayStartMs).toISOString();
    return {
      period: 'today',
      startDateIso,
      endDateIso: null,
      prevStartDateIso: new Date(todayStartMs - DAY_MS).toISOString(),
      prevEndDateIso: startDateIso,
      selectedDays: null,
      selectedDayInts: null,
      periodLabel: 'اليوم',
      periodSubtitle: `اليوم (${formatDateArabicFull(todayStartMs)})`,
      comparisonLabel: 'مقارنة بالأمس',
    };
  }

  if (candidatePeriod === 'yesterday') {
    const startMs = todayStartMs - DAY_MS;
    const startDateIso = new Date(startMs).toISOString();
    return {
      period: 'yesterday',
      startDateIso,
      endDateIso: new Date(todayStartMs).toISOString(),
      prevStartDateIso: new Date(startMs - DAY_MS).toISOString(),
      prevEndDateIso: startDateIso,
      selectedDays: null,
      selectedDayInts: null,
      periodLabel: 'أمس',
      periodSubtitle: `أمس (${formatDateArabicFull(startMs)})`,
      comparisonLabel: 'مقارنة بأول أمس',
    };
  }

  if (candidatePeriod === '7d') {
    const startMs = todayStartMs - 6 * DAY_MS;
    const startDateIso = new Date(startMs).toISOString();
    return {
      period: '7d',
      startDateIso,
      endDateIso: null,
      prevStartDateIso: new Date(todayStartMs - 13 * DAY_MS).toISOString(),
      prevEndDateIso: startDateIso,
      selectedDays: null,
      selectedDayInts: null,
      periodLabel: 'آخر 7 أيام',
      periodSubtitle: `آخر 7 أيام (${formatDateArabicShort(startMs)} - ${formatDateArabicWithYear(todayStartMs)})`,
      comparisonLabel: 'مقارنة بـ 7 أيام السابقة',
    };
  }

  if (candidatePeriod === 'last_week') {
    // Egypt calendar week: Saturday through Friday
    const daysSinceSaturday = (egyptNow.getUTCDay() + 1) % 7;
    const currentWeekStartMs = todayStartMs - daysSinceSaturday * DAY_MS;
    const startMs = currentWeekStartMs - 7 * DAY_MS;
    const lastDayMs = currentWeekStartMs - DAY_MS;
    const startDateIso = new Date(startMs).toISOString();
    return {
      period: 'last_week',
      startDateIso,
      endDateIso: new Date(currentWeekStartMs).toISOString(),
      prevStartDateIso: new Date(startMs - 7 * DAY_MS).toISOString(),
      prevEndDateIso: startDateIso,
      selectedDays: null,
      selectedDayInts: null,
      periodLabel: 'الأسبوع السابق',
      periodSubtitle: `الأسبوع السابق (${formatDateArabicShort(startMs)} - ${formatDateArabicWithYear(lastDayMs)})`,
      comparisonLabel: 'مقارنة بالأسبوع الأسبق',
    };
  }

  if (candidatePeriod === '30d') {
    const startMs = todayStartMs - 29 * DAY_MS;
    const startDateIso = new Date(startMs).toISOString();
    return {
      period: '30d',
      startDateIso,
      endDateIso: null,
      prevStartDateIso: new Date(todayStartMs - 59 * DAY_MS).toISOString(),
      prevEndDateIso: startDateIso,
      selectedDays: null,
      selectedDayInts: null,
      periodLabel: 'آخر 30 يوم',
      periodSubtitle: `آخر 30 يوم (${formatDateArabicShort(startMs)} - ${formatDateArabicWithYear(todayStartMs)})`,
      comparisonLabel: 'مقارنة بـ 30 يوماً السابقة',
    };
  }

  if (candidatePeriod === 'last_month') {
    const y = egyptNow.getUTCFullYear();
    const m = egyptNow.getUTCMonth();
    const startMs = Date.UTC(y, m - 1, 1) - EGYPT_OFFSET_MS;
    const endMs = Date.UTC(y, m, 1) - EGYPT_OFFSET_MS;
    const prevStartMs = Date.UTC(y, m - 2, 1) - EGYPT_OFFSET_MS;
    const startDateIso = new Date(startMs).toISOString();
    const targetEgypt = toEgyptDate(new Date(startMs));
    const monthTitle = `${ARABIC_MONTHS[targetEgypt.getUTCMonth()]} ${targetEgypt.getUTCFullYear()}`;
    return {
      period: 'last_month',
      startDateIso,
      endDateIso: new Date(endMs).toISOString(),
      prevStartDateIso: new Date(prevStartMs).toISOString(),
      prevEndDateIso: startDateIso,
      selectedDays: null,
      selectedDayInts: null,
      periodLabel: 'الشهر السابق',
      periodSubtitle: `الشهر السابق (${monthTitle})`,
      comparisonLabel: 'مقارنة بالشهر الأسبق',
    };
  }

  if (candidatePeriod === '90d') {
    const startMs = todayStartMs - 89 * DAY_MS;
    const startDateIso = new Date(startMs).toISOString();
    return {
      period: '90d',
      startDateIso,
      endDateIso: null,
      prevStartDateIso: new Date(todayStartMs - 179 * DAY_MS).toISOString(),
      prevEndDateIso: startDateIso,
      selectedDays: null,
      selectedDayInts: null,
      periodLabel: 'آخر 90 يوم',
      periodSubtitle: `آخر 90 يوم (${formatDateArabicShort(startMs)} - ${formatDateArabicWithYear(todayStartMs)})`,
      comparisonLabel: 'مقارنة بـ 90 يوماً السابقة',
    };
  }

  if (candidatePeriod === '1y') {
    const start1yMs =
      Date.UTC(egyptNow.getUTCFullYear(), egyptNow.getUTCMonth() - 11, 1) - EGYPT_OFFSET_MS;
    const prevStart1yMs =
      Date.UTC(egyptNow.getUTCFullYear() - 1, egyptNow.getUTCMonth() - 11, 1) - EGYPT_OFFSET_MS;
    const startDateIso = new Date(start1yMs).toISOString();
    return {
      period: '1y',
      startDateIso,
      endDateIso: null,
      prevStartDateIso: new Date(prevStart1yMs).toISOString(),
      prevEndDateIso: startDateIso,
      selectedDays: null,
      selectedDayInts: null,
      periodLabel: 'آخر سنة',
      periodSubtitle: `آخر 12 شهراً (${formatDateArabicWithYear(start1yMs)} - ${formatDateArabicWithYear(todayStartMs)})`,
      comparisonLabel: 'مقارنة بالسنة السابقة',
    };
  }

  return {
    period: 'all',
    startDateIso: null,
    endDateIso: null,
    prevStartDateIso: null,
    prevEndDateIso: null,
    selectedDays: null,
    selectedDayInts: null,
    periodLabel: 'كل الأوقات',
    periodSubtitle: 'مقارنة الأداء والنمو عبر كامل تاريخ المتجر',
    comparisonLabel: '',
  };
}

function getEgyptDayStartUtcMs(date: Date): number {
  const egypt = toEgyptDate(date);
  const utcMidnight = Date.UTC(
    egypt.getUTCFullYear(),
    egypt.getUTCMonth(),
    egypt.getUTCDate(),
    0,
    0,
    0,
    0
  );
  return utcMidnight - EGYPT_OFFSET_MS;
}

function parseDateIntToUtcMs(dateInt: number): number {
  const str = String(dateInt);
  if (str.length !== 8) return 0;
  const y = parseInt(str.slice(0, 4), 10);
  const m = parseInt(str.slice(4, 6), 10) - 1;
  const d = parseInt(str.slice(6, 8), 10);
  return Date.UTC(y, m, d, 0, 0, 0, 0) - EGYPT_OFFSET_MS;
}

function unwrapProduct(
  products: OrderItemRecord['products']
): { name?: string | null; cost_price?: number | null; category?: string | null } | null {
  if (!products) return null;
  return Array.isArray(products) ? products[0] || null : products;
}

export function computeOrderFinancials(
  order: OrderRecord,
  currentGovernorates: GovernorateShipping[]
) {
  const isValid = order.status !== 'cancelled';
  if (!isValid) {
    return {
      isValid: false,
      revenue: 0,
      cogs: 0,
      shippingLoss: 0,
      netProfit: 0,
    };
  }

  const customerShipping = order.shipping_cost || 0;
  const revenue = (order.total_amount || 0) - customerShipping;

  const courierFee =
    currentGovernorates.find((g) => g.name === order.governorate)?.shippingCost ??
    defaultGovernorates.find((g) => g.name === order.governorate)?.shippingCost ??
    0;
  const shippingLoss = Math.max(0, courierFee - customerShipping);

  let cogs = 0;
  order.order_items?.forEach((item) => {
    const prod = unwrapProduct(item.products);
    const qty = item.quantity || 0;
    const cost = prod?.cost_price || 0;
    cogs += cost * qty;
  });

  const netProfit = revenue - cogs - shippingLoss;
  return {
    isValid: true,
    revenue,
    cogs,
    shippingLoss,
    netProfit,
  };
}

export function calculatePeriodStats(
  orderList: OrderRecord[],
  currentGovernorates: GovernorateShipping[]
) {
  const validOrders = orderList.filter((o) => o.status !== 'cancelled');
  const totalOrders = orderList.length;
  const pendingOrders = orderList.filter((o) => o.status === 'pending').length;

  let revenue = 0;
  let totalCostOfGoods = 0;
  let totalShippingLoss = 0;

  validOrders.forEach((order) => {
    const fin = computeOrderFinancials(order, currentGovernorates);
    revenue += fin.revenue;
    totalCostOfGoods += fin.cogs;
    totalShippingLoss += fin.shippingLoss;
  });

  const averageOrderValue = validOrders.length > 0 ? revenue / validOrders.length : 0;
  const netProfit = revenue - totalCostOfGoods - totalShippingLoss;

  return {
    totalOrders,
    pendingOrders,
    validOrders,
    revenue,
    averageOrderValue,
    netProfit,
    totalCostOfGoods,
    totalShippingLoss,
  };
}

export function detectPaymentMethod(
  notes: string | null | undefined,
  walletTitle?: string,
  codTitle?: string
): 'wallet' | 'cod_deposit' | 'cod' | 'unknown' {
  const text = (notes || '').trim();
  if (!text) return 'unknown';

  const normalizedWalletTitle = (walletTitle || '').trim();
  const normalizedCodTitle = (codTitle || '').trim();

  const isWallet =
    (normalizedWalletTitle && text.includes(`[${normalizedWalletTitle}`)) ||
    text.includes('انستاباي') ||
    text.includes('محفظة إلكترونية') ||
    text.includes('فودافون كاش') ||
    text.includes('الرقم المرجعي:');

  if (isWallet && !text.includes('الدفع عند الاستلام')) {
    return 'wallet';
  }

  const isCod =
    (normalizedCodTitle && text.includes(`[${normalizedCodTitle}`)) ||
    text.includes('الدفع عند الاستلام') ||
    text.includes('Cash On Delivery') ||
    text.includes('بدون عربون') ||
    text.includes('تم دفع');

  if (isCod) {
    if (text.includes('تم دفع') && !text.includes('بدون عربون')) {
      return 'cod_deposit';
    }
    return 'cod';
  }

  if (isWallet) return 'wallet';
  return 'unknown';
}

function formatDayShort(utcMs: number): string {
  const egypt = toEgyptDate(new Date(utcMs));
  const day = egypt.getUTCDate();
  const month = ARABIC_MONTHS[egypt.getUTCMonth()];
  return `${day} ${month}`;
}

function formatMonthLabel(year: number, monthIndex: number): string {
  return `${ARABIC_MONTHS[monthIndex]} ${year}`;
}

function formatHourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

interface BucketMeta {
  key: string;
  label: string;
  fullLabel: string;
  startMs: number;
  endMs: number;
}

function buildBuckets(
  period: AnalyticsPeriod,
  now: Date,
  startDateIso: string | null,
  endDateIso: string | null,
  prevStartDateIso: string | null,
  prevEndDateIso: string | null,
  selectedDays: string[] | null,
  currentOrders: OrderRecord[],
  dailyMetrics: StoreMetricRow[]
): {
  granularity: 'hour' | 'day' | 'week' | 'month';
  hasComparison: boolean;
  visitsComparisonLabels?: {
    note: string;
    currentLabel: string;
    previousLabel: string;
  };
  currentBuckets: BucketMeta[];
  prevBuckets: BucketMeta[];
} {
  const nowMs = now.getTime();
  const todayStartMs = getEgyptDayStartUtcMs(now);

  // 1. Discrete non-contiguous custom days (?period=custom&days=...)
  if (period === 'custom' && selectedDays && selectedDays.length > 1) {
    if (selectedDays.length <= 45) {
      const step = selectedDays.length <= 10 ? 1 : selectedDays.length <= 24 ? 3 : 5;
      const currentBuckets: BucketMeta[] = [];
      selectedDays.forEach((ymd, i) => {
        const bStart = parseYmdToEgyptMidnightUtcMs(ymd);
        if (bStart === null) return;
        const showLabel = i % step === 0 || i === selectedDays.length - 1;
        currentBuckets.push({
          key: `d-${ymdToDateInt(ymd)}`,
          label: showLabel ? formatDayShort(bStart) : '',
          fullLabel: formatDateArabicWithYear(bStart),
          startMs: bStart,
          endMs: bStart + DAY_MS,
        });
      });
      return { granularity: 'day', hasComparison: false, currentBuckets, prevBuckets: [] };
    }

    // > 45 discrete days: group into unique months present in selection
    const monthKeys = new Set<number>();
    selectedDays.forEach((ymd) => {
      const ms = parseYmdToEgyptMidnightUtcMs(ymd);
      if (ms === null) return;
      const e = toEgyptDate(new Date(ms));
      monthKeys.add(e.getUTCFullYear() * 12 + e.getUTCMonth());
    });
    const sortedMonths = Array.from(monthKeys).sort((a, b) => a - b);
    const currentBuckets: BucketMeta[] = sortedMonths.map((mTotal) => {
      const y = Math.floor(mTotal / 12);
      const m = mTotal % 12;
      const bStart = Date.UTC(y, m, 1) - EGYPT_OFFSET_MS;
      const bEnd = Date.UTC(y, m + 1, 1) - EGYPT_OFFSET_MS;
      return {
        key: `m-${y}-${m + 1}`,
        label: ARABIC_MONTHS[m],
        fullLabel: formatMonthLabel(y, m),
        startMs: bStart,
        endMs: bEnd,
      };
    });
    return { granularity: 'month', hasComparison: false, currentBuckets, prevBuckets: [] };
  }

  // Compute spanDays when startDateIso and endDateIso are both bounded
  const boundedStartMs = startDateIso ? getEgyptDayStartUtcMs(new Date(startDateIso)) : null;
  const boundedEndMs = endDateIso ? new Date(endDateIso).getTime() : null;
  const boundedSpanDays =
    boundedStartMs !== null && boundedEndMs !== null
      ? Math.max(1, Math.round((getEgyptDayStartUtcMs(new Date(boundedEndMs - 1)) - boundedStartMs) / DAY_MS) + 1)
      : null;

  // 2. Single-day periods: today, yesterday, or custom single day
  const isSingleDayCustom = period === 'custom' && boundedSpanDays === 1;
  if (period === 'today' || period === 'yesterday' || isSingleDayCustom) {
    const dayStartMs = period === 'today' ? todayStartMs : boundedStartMs ?? todayStartMs;
    const prevDayStartMs = prevStartDateIso
      ? getEgyptDayStartUtcMs(new Date(prevStartDateIso))
      : dayStartMs - DAY_MS;

    const currentPrefix =
      period === 'today' ? 'اليوم' : period === 'yesterday' ? 'أمس' : formatDayShort(dayStartMs);
    const prevPrefix =
      period === 'today' ? 'أمس' : period === 'yesterday' ? 'أول أمس' : formatDayShort(prevDayStartMs);

    const currentBuckets: BucketMeta[] = [];
    const prevBuckets: BucketMeta[] = [];

    for (let h = 0; h < 24; h++) {
      const hourLabel = formatHourLabel(h);
      currentBuckets.push({
        key: `h-${h}`,
        label: h % 4 === 0 ? hourLabel : '',
        fullLabel: `${currentPrefix} ${hourLabel}`,
        startMs: dayStartMs + h * 3600_000,
        endMs: dayStartMs + (h + 1) * 3600_000,
      });
      prevBuckets.push({
        key: `ph-${h}`,
        label: hourLabel,
        fullLabel: `${prevPrefix} ${hourLabel}`,
        startMs: prevDayStartMs + h * 3600_000,
        endMs: prevDayStartMs + (h + 1) * 3600_000,
      });
    }

    const visitsComparisonLabels =
      period === 'today'
        ? {
            note: 'ملاحظة: عداد الزيارات يسجل إجماليات يومية فقط (بدون تفصيل بالساعة). مقارنة اليوم بأمس:',
            currentLabel: 'زيارات اليوم',
            previousLabel: 'زيارات أمس',
          }
        : period === 'yesterday'
          ? {
              note: 'ملاحظة: عداد الزيارات يسجل إجماليات يومية فقط (بدون تفصيل بالساعة). مقارنة أمس بأول أمس:',
              currentLabel: 'زيارات أمس',
              previousLabel: 'زيارات أول أمس',
            }
          : {
              note: `ملاحظة: عداد الزيارات يسجل إجماليات يومية فقط (بدون تفصيل بالساعة). مقارنة ${formatDateArabicWithYear(dayStartMs)} باليوم السابق:`,
              currentLabel: `زيارات ${formatDayShort(dayStartMs)}`,
              previousLabel: `زيارات ${formatDayShort(prevDayStartMs)}`,
            };

    return {
      granularity: 'hour',
      hasComparison: true,
      visitsComparisonLabels,
      currentBuckets,
      prevBuckets,
    };
  }

  // 3. 90d rolling weekly buckets (preserve existing behavior)
  if (period === '90d') {
    const startMs = boundedStartMs ?? todayStartMs - 89 * DAY_MS;
    const totalCurrentDays = Math.max(90, Math.round((todayStartMs - startMs) / DAY_MS) + 1);
    const weekCount = Math.ceil(totalCurrentDays / 7);
    const currentStartMs = todayStartMs - (weekCount * 7 - 1) * DAY_MS;
    const prevStartMs = prevStartDateIso
      ? getEgyptDayStartUtcMs(new Date(prevStartDateIso))
      : currentStartMs - weekCount * 7 * DAY_MS;

    const currentBuckets: BucketMeta[] = [];
    const prevBuckets: BucketMeta[] = [];
    for (let i = 0; i < weekCount; i++) {
      const bStart = currentStartMs + i * 7 * DAY_MS;
      const bEnd = i === weekCount - 1 ? nowMs + 1 : bStart + 7 * DAY_MS;
      const pStart = prevStartMs + i * 7 * DAY_MS;
      const pEnd = pStart + 7 * DAY_MS;
      currentBuckets.push({
        key: `w-${i}`,
        label: formatDayShort(bStart),
        fullLabel: `${formatDayShort(bStart)} - ${formatDayShort(Math.min(bEnd - 1, todayStartMs))}`,
        startMs: bStart,
        endMs: bEnd,
      });
      prevBuckets.push({
        key: `pw-${i}`,
        label: formatDayShort(pStart),
        fullLabel: `${formatDayShort(pStart)} - ${formatDayShort(pEnd - 1)}`,
        startMs: pStart,
        endMs: pEnd,
      });
    }
    return { granularity: 'week', hasComparison: true, currentBuckets, prevBuckets };
  }

  // 4. 1y rolling 12 months (preserve existing behavior)
  if (period === '1y') {
    const egyptNow = toEgyptDate(now);
    const currentYear = egyptNow.getUTCFullYear();
    const currentMonth = egyptNow.getUTCMonth();

    const currentBuckets: BucketMeta[] = [];
    const prevBuckets: BucketMeta[] = [];

    for (let offset = 11; offset >= 0; offset--) {
      const d = new Date(Date.UTC(currentYear, currentMonth - offset, 1));
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth();
      const bStart = Date.UTC(y, m, 1) - EGYPT_OFFSET_MS;
      const bEnd = offset === 0 ? nowMs + 1 : Date.UTC(y, m + 1, 1) - EGYPT_OFFSET_MS;

      const py = y - 1;
      const pStart = Date.UTC(py, m, 1) - EGYPT_OFFSET_MS;
      const pEnd = Date.UTC(py, m + 1, 1) - EGYPT_OFFSET_MS;

      currentBuckets.push({
        key: `m-${y}-${m + 1}`,
        label: ARABIC_MONTHS[m],
        fullLabel: formatMonthLabel(y, m),
        startMs: bStart,
        endMs: bEnd,
      });
      prevBuckets.push({
        key: `pm-${py}-${m + 1}`,
        label: ARABIC_MONTHS[m],
        fullLabel: formatMonthLabel(py, m),
        startMs: pStart,
        endMs: pEnd,
      });
    }

    return { granularity: 'month', hasComparison: true, currentBuckets, prevBuckets };
  }

  // 5. Multi-day bounded or rolling ranges: 7d, last_week, 30d, last_month, custom range
  if (
    period === '7d' ||
    period === 'last_week' ||
    period === '30d' ||
    period === 'last_month' ||
    period === 'custom'
  ) {
    const defaultDays = period === '7d' || period === 'last_week' ? 7 : 30;
    const startMs = boundedStartMs ?? todayStartMs - (defaultDays - 1) * DAY_MS;
    const endMs = boundedEndMs ?? nowMs + 1;
    const lastDayStartMs = boundedEndMs
      ? getEgyptDayStartUtcMs(new Date(boundedEndMs - 1))
      : todayStartMs;
    const totalCurrentDays = Math.max(1, Math.round((lastDayStartMs - startMs) / DAY_MS) + 1);
    const prevStartMs = prevStartDateIso
      ? getEgyptDayStartUtcMs(new Date(prevStartDateIso))
      : startMs - totalCurrentDays * DAY_MS;
    const prevEndMs = prevEndDateIso ? new Date(prevEndDateIso).getTime() : startMs;

    if (totalCurrentDays <= 45) {
      const step = totalCurrentDays <= 10 ? 1 : totalCurrentDays <= 24 ? 3 : 5;
      const currentBuckets: BucketMeta[] = [];
      const prevBuckets: BucketMeta[] = [];

      for (let i = 0; i < totalCurrentDays; i++) {
        const bStart = startMs + i * DAY_MS;
        const bEnd = i === totalCurrentDays - 1 ? endMs : bStart + DAY_MS;
        const pStartRaw = prevStartMs + i * DAY_MS;
        const pStart = Math.min(pStartRaw, prevEndMs);
        const pEnd = Math.min(pStartRaw + DAY_MS, prevEndMs);
        const showLabel = i % step === 0 || i === totalCurrentDays - 1;

        currentBuckets.push({
          key: `d-${toEgyptDateInt(new Date(bStart))}`,
          label: showLabel ? formatDayShort(bStart) : '',
          fullLabel: formatDayShort(bStart),
          startMs: bStart,
          endMs: bEnd,
        });
        prevBuckets.push({
          key: pStart < pEnd ? `pd-${toEgyptDateInt(new Date(pStart))}` : `pd-empty-${i}`,
          label: pStart < pEnd ? formatDayShort(pStart) : '',
          fullLabel: pStart < pEnd ? formatDayShort(pStart) : '',
          startMs: pStart,
          endMs: pEnd,
        });
      }
      return { granularity: 'day', hasComparison: true, currentBuckets, prevBuckets };
    }

    if (totalCurrentDays <= 180) {
      const weekCount = Math.ceil(totalCurrentDays / 7);
      const currentBuckets: BucketMeta[] = [];
      const prevBuckets: BucketMeta[] = [];
      for (let i = 0; i < weekCount; i++) {
        const bStart = startMs + i * 7 * DAY_MS;
        const bEnd = i === weekCount - 1 ? endMs : Math.min(endMs, bStart + 7 * DAY_MS);
        const pStartRaw = prevStartMs + i * 7 * DAY_MS;
        const pStart = Math.min(pStartRaw, prevEndMs);
        const pEnd = i === weekCount - 1 ? prevEndMs : Math.min(prevEndMs, pStartRaw + 7 * DAY_MS);
        const showLabel = weekCount <= 14 || i % 2 === 0 || i === weekCount - 1;

        currentBuckets.push({
          key: `w-${i}`,
          label: showLabel ? formatDayShort(bStart) : '',
          fullLabel: `${formatDayShort(bStart)} - ${formatDayShort(Math.max(bStart, bEnd - 1))}`,
          startMs: bStart,
          endMs: bEnd,
        });
        prevBuckets.push({
          key: `pw-${i}`,
          label: pStart < pEnd ? formatDayShort(pStart) : '',
          fullLabel:
            pStart < pEnd
              ? `${formatDayShort(pStart)} - ${formatDayShort(Math.max(pStart, pEnd - 1))}`
              : '',
          startMs: pStart,
          endMs: pEnd,
        });
      }
      return { granularity: 'week', hasComparison: true, currentBuckets, prevBuckets };
    }

    // > 180 days custom range: monthly buckets
    const egyptStart = toEgyptDate(new Date(startMs));
    const egyptEnd = toEgyptDate(new Date(lastDayStartMs));
    const startMonthTotal = egyptStart.getUTCFullYear() * 12 + egyptStart.getUTCMonth();
    const endMonthTotal = egyptEnd.getUTCFullYear() * 12 + egyptEnd.getUTCMonth();
    const currentBuckets: BucketMeta[] = [];

    for (let mTotal = startMonthTotal; mTotal <= endMonthTotal; mTotal++) {
      const y = Math.floor(mTotal / 12);
      const m = mTotal % 12;
      const rawStart = Date.UTC(y, m, 1) - EGYPT_OFFSET_MS;
      const rawEnd = Date.UTC(y, m + 1, 1) - EGYPT_OFFSET_MS;
      const bStart = mTotal === startMonthTotal ? startMs : rawStart;
      const bEnd = mTotal === endMonthTotal ? endMs : rawEnd;
      currentBuckets.push({
        key: `m-${y}-${m + 1}`,
        label: ARABIC_MONTHS[m],
        fullLabel: formatMonthLabel(y, m),
        startMs: bStart,
        endMs: bEnd,
      });
    }

    const prevBuckets: BucketMeta[] = [];
    let cursor = prevStartMs;
    currentBuckets.forEach((cb, i) => {
      const dur = Math.max(0, cb.endMs - cb.startMs);
      const pStart = Math.min(cursor, prevEndMs);
      const pEnd =
        i === currentBuckets.length - 1 ? prevEndMs : Math.min(prevEndMs, cursor + dur);
      cursor = pEnd;
      prevBuckets.push({
        key: `pm-${i}`,
        label: pStart < pEnd ? formatDayShort(pStart) : '',
        fullLabel: pStart < pEnd ? formatMonthLabel(toEgyptDate(new Date(pStart)).getUTCFullYear(), toEgyptDate(new Date(pStart)).getUTCMonth()) : '',
        startMs: pStart,
        endMs: pEnd,
      });
    });

    return { granularity: 'month', hasComparison: true, currentBuckets, prevBuckets };
  }

  // 6. 'all' period: find earliest timestamp from orders or daily metrics
  let earliestMs = todayStartMs - 13 * DAY_MS;
  currentOrders.forEach((o) => {
    const t = new Date(o.created_at).getTime();
    if (!Number.isNaN(t) && t < earliestMs) earliestMs = t;
  });
  dailyMetrics.forEach((r) => {
    if (r.id > 10) {
      const dInt = Math.floor(r.id / 10);
      const t = parseDateIntToUtcMs(dInt);
      if (t > 0 && t < earliestMs) earliestMs = t;
    }
  });

  const earliestDayStart = getEgyptDayStartUtcMs(new Date(earliestMs));
  const spanDays = Math.max(1, Math.round((todayStartMs - earliestDayStart) / DAY_MS) + 1);

  if (spanDays <= 45) {
    const currentBuckets: BucketMeta[] = [];
    for (let i = 0; i < spanDays; i++) {
      const bStart = earliestDayStart + i * DAY_MS;
      const bEnd = i === spanDays - 1 ? nowMs + 1 : bStart + DAY_MS;
      const step = spanDays <= 10 ? 1 : spanDays <= 24 ? 3 : 5;
      const showLabel = i % step === 0 || i === spanDays - 1;
      currentBuckets.push({
        key: `d-${toEgyptDateInt(new Date(bStart))}`,
        label: showLabel ? formatDayShort(bStart) : '',
        fullLabel: formatDayShort(bStart),
        startMs: bStart,
        endMs: bEnd,
      });
    }
    return { granularity: 'day', hasComparison: false, currentBuckets, prevBuckets: [] };
  }

  if (spanDays <= 180) {
    const weekCount = Math.ceil(spanDays / 7);
    const currentBuckets: BucketMeta[] = [];
    for (let i = 0; i < weekCount; i++) {
      const bStart = earliestDayStart + i * 7 * DAY_MS;
      const bEnd = i === weekCount - 1 ? nowMs + 1 : bStart + 7 * DAY_MS;
      currentBuckets.push({
        key: `w-${i}`,
        label: i % 2 === 0 || i === weekCount - 1 ? formatDayShort(bStart) : '',
        fullLabel: `${formatDayShort(bStart)} - ${formatDayShort(Math.min(bEnd - 1, todayStartMs))}`,
        startMs: bStart,
        endMs: bEnd,
      });
    }
    return { granularity: 'week', hasComparison: false, currentBuckets, prevBuckets: [] };
  }

  // Monthly for > 180 days
  const egyptStart = toEgyptDate(new Date(earliestDayStart));
  const egyptEnd = toEgyptDate(now);
  const startMonthTotal = egyptStart.getUTCFullYear() * 12 + egyptStart.getUTCMonth();
  const endMonthTotal = egyptEnd.getUTCFullYear() * 12 + egyptEnd.getUTCMonth();
  const currentBuckets: BucketMeta[] = [];

  for (let mTotal = startMonthTotal; mTotal <= endMonthTotal; mTotal++) {
    const y = Math.floor(mTotal / 12);
    const m = mTotal % 12;
    const bStart = Date.UTC(y, m, 1) - EGYPT_OFFSET_MS;
    const bEnd = mTotal === endMonthTotal ? nowMs + 1 : Date.UTC(y, m + 1, 1) - EGYPT_OFFSET_MS;
    currentBuckets.push({
      key: `m-${y}-${m + 1}`,
      label: ARABIC_MONTHS[m],
      fullLabel: formatMonthLabel(y, m),
      startMs: bStart,
      endMs: bEnd,
    });
  }

  return { granularity: 'month', hasComparison: false, currentBuckets, prevBuckets: [] };
}

function findBucketIndex(buckets: BucketMeta[], timestampMs: number): number {
  for (let i = 0; i < buckets.length; i++) {
    if (timestampMs >= buckets[i].startMs && timestampMs < buckets[i].endMs) {
      return i;
    }
  }
  return -1;
}

export function buildAdminChartsData(params: {
  period: AnalyticsPeriod;
  now: Date;
  startDateIso: string | null;
  endDateIso?: string | null;
  prevStartDateIso: string | null;
  prevEndDateIso?: string | null;
  selectedDays?: string[] | null;
  currentOrders: OrderRecord[];
  previousOrders: OrderRecord[];
  metricsRows: StoreMetricRow[];
  currentMetrics: { visits: number; addToCart: number; initiateCheckout: number };
  previousMetrics: { visits: number; addToCart: number; initiateCheckout: number };
  currentGovernorates: GovernorateShipping[];
  paymentTitles?: { walletTitle?: string; codTitle?: string };
}): AdminChartsData {
  const {
    period,
    now,
    startDateIso,
    endDateIso = null,
    prevStartDateIso,
    prevEndDateIso = null,
    selectedDays = null,
    currentOrders,
    previousOrders,
    metricsRows,
    currentMetrics,
    previousMetrics,
    currentGovernorates,
    paymentTitles,
  } = params;

  const dailyMetrics = metricsRows.filter((r) => r.id > 10);
  const {
    granularity,
    hasComparison,
    visitsComparisonLabels,
    currentBuckets,
    prevBuckets,
  } = buildBuckets(
    period,
    now,
    startDateIso,
    endDateIso,
    prevStartDateIso,
    prevEndDateIso,
    selectedDays,
    currentOrders,
    dailyMetrics
  );

  // Initialize series
  const series: TimeSeriesPoint[] = currentBuckets.map((b) => ({
    key: b.key,
    label: b.label,
    fullLabel: b.fullLabel,
    revenue: 0,
    netProfit: 0,
    cogs: 0,
    shippingLoss: 0,
    orders: 0,
    validOrders: 0,
    aov: 0,
    visits: 0,
    addToCart: 0,
    initiateCheckout: 0,
    prevRevenue: 0,
    prevNetProfit: 0,
    prevOrders: 0,
    prevAov: 0,
    prevVisits: 0,
  }));

  const prevValidOrdersCount = new Array<number>(series.length).fill(0);

  // Aggregate current orders
  currentOrders.forEach((order) => {
    const t = new Date(order.created_at).getTime();
    let idx = findBucketIndex(currentBuckets, t);
    if (idx === -1 && currentBuckets.length > 0) {
      // Clamp boundary edge cases to first/last bucket so totals stay consistent
      idx = t < currentBuckets[0].startMs ? 0 : currentBuckets.length - 1;
    }
    if (idx < 0) return;

    series[idx].orders += 1;
    const fin = computeOrderFinancials(order, currentGovernorates);
    if (fin.isValid) {
      series[idx].validOrders += 1;
      series[idx].revenue += fin.revenue;
      series[idx].netProfit += fin.netProfit;
      series[idx].cogs += fin.cogs;
      series[idx].shippingLoss += fin.shippingLoss;
    }
  });

  // Aggregate previous orders
  if (hasComparison && prevBuckets.length === series.length) {
    previousOrders.forEach((order) => {
      const t = new Date(order.created_at).getTime();
      let idx = findBucketIndex(prevBuckets, t);
      if (idx === -1 && prevBuckets.length > 0) {
        if (t < prevBuckets[0].startMs) {
          idx = 0;
        } else if (period !== 'last_month') {
          idx = prevBuckets.length - 1;
        }
      }
      if (idx < 0) return;

      series[idx].prevOrders += 1;
      const fin = computeOrderFinancials(order, currentGovernorates);
      if (fin.isValid) {
        prevValidOrdersCount[idx] += 1;
        series[idx].prevRevenue += fin.revenue;
        series[idx].prevNetProfit += fin.netProfit;
      }
    });
  }

  // Compute AOV per bucket
  series.forEach((point, i) => {
    point.aov = point.validOrders > 0 ? Math.round(point.revenue / point.validOrders) : 0;
    point.prevAov = prevValidOrdersCount[i] > 0 ? Math.round(point.prevRevenue / prevValidOrdersCount[i]) : 0;
  });

  // Aggregate store_metrics into daily/weekly/monthly buckets (visits only have daily granularity)
  const visitsSupportsGranularity = granularity !== 'hour';
  const selectedDayIntsSet =
    period === 'custom' && selectedDays && selectedDays.length > 1
      ? new Set(selectedDays.map(ymdToDateInt))
      : null;

  if (visitsSupportsGranularity) {
    dailyMetrics.forEach((row) => {
      const type = row.id % 10;
      const dInt = Math.floor(row.id / 10);
      const dayUtcMs = parseDateIntToUtcMs(dInt) + 12 * 3600_000; // Noon Egypt time to avoid edge boundaries

      if (!selectedDayIntsSet || selectedDayIntsSet.has(dInt)) {
        const cIdx = findBucketIndex(currentBuckets, dayUtcMs);
        if (cIdx >= 0) {
          if (type === 1) series[cIdx].visits += row.total_visits;
          else if (type === 2) series[cIdx].addToCart += row.total_visits;
          else if (type === 3) series[cIdx].initiateCheckout += row.total_visits;
        }
      }

      if (hasComparison && prevBuckets.length === series.length) {
        const pIdx = findBucketIndex(prevBuckets, dayUtcMs);
        if (pIdx >= 0 && type === 1) {
          series[pIdx].prevVisits += row.total_visits;
        }
      }
    });
  }

  // Conversion Funnel
  const currentValidOrdersTotal = currentOrders.filter((o) => o.status !== 'cancelled').length;
  const prevValidOrdersTotal = previousOrders.filter((o) => o.status !== 'cancelled').length;
  const visitsDenominator = currentMetrics.visits > 0 ? currentMetrics.visits : 0;

  const pctOfVisits = (val: number) =>
    visitsDenominator > 0 ? Math.min(100, Math.round((val / visitsDenominator) * 1000) / 10) : 0;

  const stepPct = (curr: number, prev: number) =>
    prev > 0 ? Math.min(100, Math.round((curr / prev) * 1000) / 10) : null;

  const overallConversionRate =
    visitsDenominator > 0
      ? Math.round((currentValidOrdersTotal / visitsDenominator) * 10000) / 100
      : 0;
  const prevOverallConversionRate =
    hasComparison && previousMetrics.visits > 0
      ? Math.round((prevValidOrdersTotal / previousMetrics.visits) * 10000) / 100
      : null;

  const stages: FunnelStage[] = [
    {
      id: 'visits',
      label: 'زيارات المتجر',
      count: currentMetrics.visits,
      prevCount: hasComparison ? previousMetrics.visits : null,
      percentOfVisits: currentMetrics.visits > 0 ? 100 : 0,
      stepConversionPercent: null,
      color: '#A88F48',
    },
    {
      id: 'cart',
      label: 'إضافة للسلة',
      count: currentMetrics.addToCart,
      prevCount: hasComparison ? previousMetrics.addToCart : null,
      percentOfVisits: pctOfVisits(currentMetrics.addToCart),
      stepConversionPercent: stepPct(currentMetrics.addToCart, currentMetrics.visits),
      color: '#d48806',
    },
    {
      id: 'checkout',
      label: 'بدء الدفع',
      count: currentMetrics.initiateCheckout,
      prevCount: hasComparison ? previousMetrics.initiateCheckout : null,
      percentOfVisits: pctOfVisits(currentMetrics.initiateCheckout),
      stepConversionPercent: stepPct(currentMetrics.initiateCheckout, currentMetrics.addToCart),
      color: '#7c3aed',
    },
    {
      id: 'orders',
      label: 'طلبات مكتملة / مؤكدة',
      count: currentValidOrdersTotal,
      prevCount: hasComparison ? prevValidOrdersTotal : null,
      percentOfVisits: pctOfVisits(currentValidOrdersTotal),
      stepConversionPercent: stepPct(currentValidOrdersTotal, currentMetrics.initiateCheckout),
      color: '#15803d',
    },
  ];

  // Order Statuses Breakdown
  const statusMeta: Record<string, { label: string; color: string }> = {
    delivered: { label: 'مكتمل (تم التوصيل)', color: '#16a34a' },
    shipped: { label: 'تم الشحن', color: '#7c3aed' },
    confirmed: { label: 'مؤكد', color: '#2563eb' },
    pending: { label: 'قيد الانتظار', color: '#d97706' },
    cancelled: { label: 'ملغى', color: '#dc2626' },
  };
  const statusAgg: Record<string, { count: number; amount: number }> = {};
  currentOrders.forEach((order) => {
    const key = order.status || 'pending';
    if (!statusAgg[key]) statusAgg[key] = { count: 0, amount: 0 };
    statusAgg[key].count += 1;
    statusAgg[key].amount += order.total_amount || 0;
  });
  const totalOrdersCount = currentOrders.length;
  const orderStatuses: BreakdownSlice[] = Object.entries(statusAgg)
    .map(([key, val]) => ({
      key,
      label: statusMeta[key]?.label || key,
      count: val.count,
      amount: val.amount,
      percent: totalOrdersCount > 0 ? Math.round((val.count / totalOrdersCount) * 1000) / 10 : 0,
      color: statusMeta[key]?.color || '#64748b',
    }))
    .sort((a, b) => b.count - a.count);

  // Payment Methods Breakdown (non-cancelled orders)
  const validOrders = currentOrders.filter((o) => o.status !== 'cancelled');
  const paymentMeta: Record<string, { label: string; color: string }> = {
    cod: { label: 'الدفع عند الاستلام', color: '#A88F48' },
    cod_deposit: { label: 'عند الاستلام (بعربون)', color: '#2563eb' },
    wallet: { label: 'انستاباي / محفظة إلكترونية', color: '#16a34a' },
    unknown: { label: 'غير محدد', color: '#94a3b8' },
  };
  const payAgg: Record<string, { count: number; amount: number }> = {};
  validOrders.forEach((order) => {
    const pm = detectPaymentMethod(
      order.notes,
      paymentTitles?.walletTitle,
      paymentTitles?.codTitle
    );
    if (!payAgg[pm]) payAgg[pm] = { count: 0, amount: 0 };
    payAgg[pm].count += 1;
    payAgg[pm].amount += (order.total_amount || 0) - (order.shipping_cost || 0);
  });
  const validOrdersTotalCount = validOrders.length;
  const paymentMethods: BreakdownSlice[] = Object.entries(payAgg)
    .map(([key, val]) => ({
      key,
      label: paymentMeta[key]?.label || key,
      count: val.count,
      amount: val.amount,
      percent: validOrdersTotalCount > 0 ? Math.round((val.count / validOrdersTotalCount) * 1000) / 10 : 0,
      color: paymentMeta[key]?.color || '#64748b',
    }))
    .sort((a, b) => b.count - a.count);

  // Top Governorates (Sales by Location)
  const govAgg: Record<string, { revenue: number; orders: number }> = {};
  validOrders.forEach((order) => {
    const gov = (order.governorate || 'غير محدد').trim();
    if (!govAgg[gov]) govAgg[gov] = { revenue: 0, orders: 0 };
    govAgg[gov].revenue += (order.total_amount || 0) - (order.shipping_cost || 0);
    govAgg[gov].orders += 1;
  });
  const totalValidRevenue = validOrders.reduce(
    (sum, o) => sum + ((o.total_amount || 0) - (o.shipping_cost || 0)),
    0
  );
  const topGovernorates: RankingItem[] = Object.entries(govAgg)
    .sort((a, b) => b[1].revenue - a[1].revenue)
    .slice(0, 8)
    .map(([gov, val]) => ({
      key: gov,
      label: gov,
      subLabel: `${val.orders} طلب`,
      primaryValue: val.revenue,
      secondaryValue: val.orders,
      percent: totalValidRevenue > 0 ? Math.round((val.revenue / totalValidRevenue) * 1000) / 10 : 0,
    }));

  // Top Categories & Top Products
  const catAgg: Record<string, { revenue: number; units: number }> = {};
  const prodAgg: Record<string, { name: string; revenue: number; units: number }> = {};

  validOrders.forEach((order) => {
    order.order_items?.forEach((item) => {
      const prod = unwrapProduct(item.products);
      const qty = item.quantity || 0;
      const itemRev = (item.price_at_time_of_order || 0) * qty;

      const cat = (prod?.category || 'غير مصنف').trim();
      if (!catAgg[cat]) catAgg[cat] = { revenue: 0, units: 0 };
      catAgg[cat].revenue += itemRev;
      catAgg[cat].units += qty;

      const pKey = String(item.product_id ?? prod?.name ?? 'unknown');
      if (!prodAgg[pKey]) {
        prodAgg[pKey] = {
          name: prod?.name || 'منتج محذوف',
          revenue: 0,
          units: 0,
        };
      }
      prodAgg[pKey].revenue += itemRev;
      prodAgg[pKey].units += qty;
    });
  });

  const totalCategoryRev = Object.values(catAgg).reduce((s, c) => s + c.revenue, 0);
  const topCategories: RankingItem[] = Object.entries(catAgg)
    .sort((a, b) => b[1].revenue - a[1].revenue)
    .slice(0, 6)
    .map(([cat, val]) => ({
      key: cat,
      label: cat,
      subLabel: `${val.units} قطعة`,
      primaryValue: val.revenue,
      secondaryValue: val.units,
      percent: totalCategoryRev > 0 ? Math.round((val.revenue / totalCategoryRev) * 1000) / 10 : 0,
    }));

  const totalTopProdRev = Object.values(prodAgg).reduce((s, p) => s + p.revenue, 0);
  const topProducts: RankingItem[] = Object.entries(prodAgg)
    .sort((a, b) => b[1].revenue - a[1].revenue)
    .slice(0, 8)
    .map(([key, val]) => ({
      key,
      label: val.name,
      subLabel: `${val.units} قطعة`,
      primaryValue: val.revenue,
      secondaryValue: val.units,
      percent: totalTopProdRev > 0 ? Math.round((val.revenue / totalTopProdRev) * 1000) / 10 : 0,
    }));

  const financialSummary = series.reduce(
    (acc, p) => {
      acc.grossRevenue += p.revenue;
      acc.totalCogs += p.cogs;
      acc.totalShippingLoss += p.shippingLoss;
      acc.netProfit += p.netProfit;
      return acc;
    },
    { grossRevenue: 0, totalCogs: 0, totalShippingLoss: 0, netProfit: 0, profitMarginPercent: 0 }
  );
  financialSummary.profitMarginPercent =
    financialSummary.grossRevenue > 0
      ? Math.round((financialSummary.netProfit / financialSummary.grossRevenue) * 1000) / 10
      : 0;

  return {
    period,
    hasComparison,
    granularity,
    visitsSupportsGranularity,
    visitsComparisonLabels,
    timeSeries: series,
    funnel: {
      overallConversionRate,
      prevOverallConversionRate,
      stages,
    },
    orderStatuses,
    paymentMethods,
    topGovernorates,
    topCategories,
    topProducts,
    financialSummary,
  };
}
