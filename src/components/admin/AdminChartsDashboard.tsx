'use client';

import React from 'react';
import { AdminChartsData } from '@/lib/adminAnalytics';
import TimeSeriesComparisonChart from './TimeSeriesComparisonChart';
import ConversionFunnelCard from './ConversionFunnelCard';
import ProfitBreakdownChart from './ProfitBreakdownChart';
import BreakdownDonutCard from './BreakdownDonutCard';
import HorizontalBarRankingCard from './HorizontalBarRankingCard';

interface AdminChartsDashboardProps {
  chartsData: AdminChartsData;
  summaryTotals: {
    revenue: number;
    prevRevenue: number;
    netProfit: number;
    prevNetProfit: number;
    orders: number;
    prevOrders: number;
    aov: number;
    prevAov: number;
    visits: number;
    prevVisits: number;
  };
}

export default function AdminChartsDashboard({
  chartsData,
  summaryTotals,
}: AdminChartsDashboardProps) {
  return (
    <section style={{ marginBottom: 'var(--spacing-2xl)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
        <h2 style={{ margin: 0, fontSize: '1.35rem', color: 'var(--color-primary-dark)' }}>
          التحليلات والرسوم البيانية التفاعلية 📊
        </h2>
        <span style={{ fontSize: '0.82rem', color: 'var(--color-text-light)' }}>
          مرر المؤشر على أي نقطة لعرض التفاصيل ومقارنة الفترات
        </span>
      </div>

      {/* Row 1: Hero Time-Series Chart */}
      <div style={{ marginBottom: 'var(--spacing-xl)' }}>
        <TimeSeriesComparisonChart
          data={chartsData.timeSeries}
          hasComparison={chartsData.hasComparison}
          visitsSupportsGranularity={chartsData.visitsSupportsGranularity}
          visitsComparisonLabels={chartsData.visitsComparisonLabels}
          todayVisitsSummary={{
            current: summaryTotals.visits,
            previous: summaryTotals.prevVisits,
          }}
          summaryTotals={summaryTotals}
        />
      </div>

      {/* Row 2: Conversion Funnel + Profit vs Revenue Breakdown */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: 'var(--spacing-xl)',
          marginBottom: 'var(--spacing-xl)',
        }}
      >
        <ConversionFunnelCard
          overallConversionRate={chartsData.funnel.overallConversionRate}
          prevOverallConversionRate={chartsData.funnel.prevOverallConversionRate}
          stages={chartsData.funnel.stages}
        />

        <ProfitBreakdownChart
          data={chartsData.timeSeries}
          financialSummary={chartsData.financialSummary}
        />
      </div>

      {/* Row 3: Order Statuses Donut + Payment Methods Donut */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 'var(--spacing-xl)',
          marginBottom: 'var(--spacing-xl)',
        }}
      >
        <BreakdownDonutCard
          title="توزيع حالات الطلبات 📦"
          subtitle="نسبة كل حالة من إجمالي الطلبات في الفترة المحددة"
          slices={chartsData.orderStatuses}
          emptyText="لا توجد طلبات مسجلة في هذه الفترة."
          centerLabel="إجمالي الطلبات"
        />

        <BreakdownDonutCard
          title="توزيع طرق الدفع 💳"
          subtitle="تفضيلات الدفع للطلبات الصالحة (غير الملغاة)"
          slices={chartsData.paymentMethods}
          emptyText="لا توجد طلبات صالحة في هذه الفترة."
          centerLabel="طلبات صالحة"
        />
      </div>

      {/* Row 4: Governorates + Categories + Top Products Bars */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 'var(--spacing-xl)',
          alignItems: 'start',
        }}
      >
        <HorizontalBarRankingCard
          title="المبيعات حسب المحافظة 📍"
          subtitle="أعلى المحافظات طلباً وإيراداً"
          items={chartsData.topGovernorates}
          emptyText="لا توجد طلبات مسجلة بالمحافظات بعد."
          primaryLabel="المبيعات (ج.م)"
          secondaryLabel="عدد الطلبات"
          secondaryUnit="طلب"
          barColor="#A88F48"
        />

        <HorizontalBarRankingCard
          title="المبيعات حسب التصنيف 🏷️"
          subtitle="توزيع الإيرادات والوحدات على الأقسام"
          items={chartsData.topCategories}
          emptyText="لا توجد مبيعات مصنفة في هذه الفترة."
          primaryLabel="المبيعات (ج.م)"
          secondaryLabel="الكمية"
          secondaryUnit="قطعة"
          barColor="#2563eb"
        />

        <HorizontalBarRankingCard
          title="مقارنة أفضل المنتجات مبيعاً 🏆"
          subtitle="حصة كل منتج من الإيرادات والكمية المباعة"
          items={chartsData.topProducts}
          emptyText="لا توجد مبيعات منتجات في هذه الفترة."
          primaryLabel="المبيعات (ج.م)"
          secondaryLabel="الكمية"
          secondaryUnit="قطعة"
          barColor="#16a34a"
          initialLimit={8}
        />
      </div>
    </section>
  );
}
