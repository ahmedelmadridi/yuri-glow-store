import { governorates as defaultGovernorates } from '@/data/governorates';

export type AnalyticsPeriod = 'all' | 'today' | '7d' | '30d' | '90d' | '1y';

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
  prevStartDateIso: string | null,
  currentOrders: OrderRecord[],
  dailyMetrics: StoreMetricRow[]
): {
  granularity: 'hour' | 'day' | 'week' | 'month';
  hasComparison: boolean;
  currentBuckets: BucketMeta[];
  prevBuckets: BucketMeta[];
} {
  const nowMs = now.getTime();
  const todayStartMs = getEgyptDayStartUtcMs(now);

  if (period === 'today') {
    const yesterdayStartMs = todayStartMs - DAY_MS;
    const currentBuckets: BucketMeta[] = [];
    const prevBuckets: BucketMeta[] = [];

    for (let h = 0; h < 24; h++) {
      const hourLabel = formatHourLabel(h);
      currentBuckets.push({
        key: `h-${h}`,
        label: h % 4 === 0 ? hourLabel : '',
        fullLabel: `اليوم ${hourLabel}`,
        startMs: todayStartMs + h * 3600_000,
        endMs: todayStartMs + (h + 1) * 3600_000,
      });
      prevBuckets.push({
        key: `ph-${h}`,
        label: hourLabel,
        fullLabel: `أمس ${hourLabel}`,
        startMs: yesterdayStartMs + h * 3600_000,
        endMs: yesterdayStartMs + (h + 1) * 3600_000,
      });
    }
    return { granularity: 'hour', hasComparison: true, currentBuckets, prevBuckets };
  }

  if (period === '7d' || period === '30d' || period === '90d') {
    const daysCount = period === '7d' ? 7 : period === '30d' ? 30 : 90;
    const startMs = startDateIso ? getEgyptDayStartUtcMs(new Date(startDateIso)) : todayStartMs - (daysCount - 1) * DAY_MS;
    const totalCurrentDays = Math.max(daysCount, Math.round((todayStartMs - startMs) / DAY_MS) + 1);

    if (period === '90d') {
      // Group 90d into weekly buckets (~13 weeks) for clean visualization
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

    const currentBuckets: BucketMeta[] = [];
    const prevBuckets: BucketMeta[] = [];
    const prevBaseMs = prevStartDateIso
      ? getEgyptDayStartUtcMs(new Date(prevStartDateIso))
      : startMs - totalCurrentDays * DAY_MS;

    for (let i = 0; i < totalCurrentDays; i++) {
      const bStart = startMs + i * DAY_MS;
      const bEnd = i === totalCurrentDays - 1 ? nowMs + 1 : bStart + DAY_MS;
      const pStart = prevBaseMs + i * DAY_MS;
      const pEnd = pStart + DAY_MS;
      const showLabel = period === '7d' || i % 5 === 0 || i === totalCurrentDays - 1;
      currentBuckets.push({
        key: `d-${toEgyptDateInt(new Date(bStart))}`,
        label: showLabel ? formatDayShort(bStart) : '',
        fullLabel: formatDayShort(bStart),
        startMs: bStart,
        endMs: bEnd,
      });
      prevBuckets.push({
        key: `pd-${toEgyptDateInt(new Date(pStart))}`,
        label: formatDayShort(pStart),
        fullLabel: formatDayShort(pStart),
        startMs: pStart,
        endMs: pEnd,
      });
    }

    return { granularity: 'day', hasComparison: true, currentBuckets, prevBuckets };
  }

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

  // 'all' period: find earliest timestamp from orders or daily metrics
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
  prevStartDateIso: string | null;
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
    prevStartDateIso,
    currentOrders,
    previousOrders,
    metricsRows,
    currentMetrics,
    previousMetrics,
    currentGovernorates,
    paymentTitles,
  } = params;

  const dailyMetrics = metricsRows.filter((r) => r.id > 10);
  const { granularity, hasComparison, currentBuckets, prevBuckets } = buildBuckets(
    period,
    now,
    startDateIso,
    prevStartDateIso,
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
        idx = t < prevBuckets[0].startMs ? 0 : prevBuckets.length - 1;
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
  if (visitsSupportsGranularity) {
    dailyMetrics.forEach((row) => {
      const type = row.id % 10;
      const dInt = Math.floor(row.id / 10);
      const dayUtcMs = parseDateIntToUtcMs(dInt) + 12 * 3600_000; // Noon Egypt time to avoid edge boundaries

      const cIdx = findBucketIndex(currentBuckets, dayUtcMs);
      if (cIdx >= 0) {
        if (type === 1) series[cIdx].visits += row.total_visits;
        else if (type === 2) series[cIdx].addToCart += row.total_visits;
        else if (type === 3) series[cIdx].initiateCheckout += row.total_visits;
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
