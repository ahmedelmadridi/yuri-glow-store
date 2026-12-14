'use client';

import React, { useMemo, useState, useRef } from 'react';
import { TimeSeriesPoint } from '@/lib/adminAnalytics';
import { formatPrice } from '@/utils/format';

type MetricKey = 'revenue' | 'netProfit' | 'orders' | 'aov' | 'visits';

interface MetricConfig {
  key: MetricKey;
  label: string;
  prevKey: keyof TimeSeriesPoint;
  color: string;
  fillStart: string;
  fillEnd: string;
  isCurrency: boolean;
  aggregation: 'sum' | 'avg';
}

const METRICS: MetricConfig[] = [
  {
    key: 'revenue',
    label: 'مبيعات المنتجات',
    prevKey: 'prevRevenue',
    color: '#A88F48',
    fillStart: 'rgba(168, 143, 72, 0.28)',
    fillEnd: 'rgba(168, 143, 72, 0.01)',
    isCurrency: true,
    aggregation: 'sum',
  },
  {
    key: 'netProfit',
    label: 'صافي الربح',
    prevKey: 'prevNetProfit',
    color: '#16a34a',
    fillStart: 'rgba(22, 163, 74, 0.24)',
    fillEnd: 'rgba(22, 163, 74, 0.01)',
    isCurrency: true,
    aggregation: 'sum',
  },
  {
    key: 'orders',
    label: 'الطلبات',
    prevKey: 'prevOrders',
    color: '#2563eb',
    fillStart: 'rgba(37, 99, 235, 0.22)',
    fillEnd: 'rgba(37, 99, 235, 0.01)',
    isCurrency: false,
    aggregation: 'sum',
  },
  {
    key: 'aov',
    label: 'متوسط الطلب',
    prevKey: 'prevAov',
    color: '#7c3aed',
    fillStart: 'rgba(124, 58, 237, 0.2)',
    fillEnd: 'rgba(124, 58, 237, 0.01)',
    isCurrency: true,
    aggregation: 'avg',
  },
  {
    key: 'visits',
    label: 'الزيارات',
    prevKey: 'prevVisits',
    color: '#d97706',
    fillStart: 'rgba(217, 119, 6, 0.22)',
    fillEnd: 'rgba(217, 119, 6, 0.01)',
    isCurrency: false,
    aggregation: 'sum',
  },
];

function formatCompactAxis(val: number, isCurrency: boolean): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  let formatted = '';
  if (abs >= 1_000_000) {
    formatted = `${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  } else if (abs >= 1_000) {
    formatted = `${(abs / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  } else {
    formatted = `${Math.round(abs)}`;
  }
  return isCurrency ? `${sign}${formatted} ج.م` : `${sign}${formatted}`;
}

function formatMetricValue(val: number, isCurrency: boolean): string {
  if (isCurrency) return formatPrice(val);
  return Math.round(val).toLocaleString('en-US');
}

function buildMonotonePath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;

    // Clamp control point Y within segment min/max to prevent overshoot below 0 or wild curves
    const minY = Math.min(p1.y, p2.y);
    const maxY = Math.max(p1.y, p2.y);
    const cp1y = Math.max(minY, Math.min(maxY, p1.y + (p2.y - p0.y) / 6));
    const cp2y = Math.max(minY, Math.min(maxY, p2.y - (p3.y - p1.y) / 6));

    path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return path;
}

interface TimeSeriesComparisonChartProps {
  data: TimeSeriesPoint[];
  hasComparison: boolean;
  visitsSupportsGranularity: boolean;
  visitsComparisonLabels?: {
    note: string;
    currentLabel: string;
    previousLabel: string;
  };
  todayVisitsSummary?: { current: number; previous: number };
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

const TS_WIDTH = 820;
const TS_HEIGHT = 270;
const TS_PAD = { top: 18, right: 20, bottom: 34, left: 66 };
const TS_PLOT_W = TS_WIDTH - TS_PAD.left - TS_PAD.right;
const TS_PLOT_H = TS_HEIGHT - TS_PAD.top - TS_PAD.bottom;

export default function TimeSeriesComparisonChart({
  data,
  hasComparison,
  visitsSupportsGranularity,
  visitsComparisonLabels,
  todayVisitsSummary,
  summaryTotals,
}: TimeSeriesComparisonChartProps) {
  const [activeMetric, setActiveMetric] = useState<MetricKey>('revenue');
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const metricCfg = METRICS.find((m) => m.key === activeMetric) || METRICS[0];

  const headlineStats = useMemo(() => {
    const map: Record<MetricKey, { curr: number; prev: number }> = {
      revenue: { curr: summaryTotals.revenue, prev: summaryTotals.prevRevenue },
      netProfit: { curr: summaryTotals.netProfit, prev: summaryTotals.prevNetProfit },
      orders: { curr: summaryTotals.orders, prev: summaryTotals.prevOrders },
      aov: { curr: summaryTotals.aov, prev: summaryTotals.prevAov },
      visits: { curr: summaryTotals.visits, prev: summaryTotals.prevVisits },
    };
    const { curr, prev } = map[activeMetric];
    let changePercent: number | null = null;
    if (hasComparison) {
      if (prev === 0) changePercent = curr === 0 ? 0 : 100;
      else changePercent = Math.round(((curr - prev) / Math.abs(prev)) * 100);
    }
    return { curr, prev, changePercent };
  }, [activeMetric, hasComparison, summaryTotals]);

  const width = TS_WIDTH;
  const height = TS_HEIGHT;
  const pad = TS_PAD;
  const plotW = TS_PLOT_W;
  const plotH = TS_PLOT_H;

  const chartGeometry = useMemo(() => {
    const values = data.map((d) => Number(d[activeMetric]) || 0);
    const prevValues = hasComparison ? data.map((d) => Number(d[metricCfg.prevKey]) || 0) : [];
    const allVals = [...values, ...prevValues, 0];
    let minVal = Math.min(...allVals);
    let maxVal = Math.max(...allVals);

    if (minVal === maxVal) {
      maxVal = minVal + 10;
    } else {
      const span = maxVal - minVal;
      maxVal = maxVal + span * 0.1;
      if (minVal < 0) minVal = minVal - span * 0.08;
    }

    const scaleX = (idx: number) =>
      data.length <= 1 ? TS_PAD.left + TS_PLOT_W / 2 : TS_PAD.left + (idx / (data.length - 1)) * TS_PLOT_W;

    const scaleY = (v: number) => {
      const ratio = (v - minVal) / (maxVal - minVal || 1);
      return TS_PAD.top + TS_PLOT_H - ratio * TS_PLOT_H;
    };

    const currentPoints = values.map((v, i) => ({ x: scaleX(i), y: scaleY(v), val: v }));
    const prevPoints = prevValues.map((v, i) => ({ x: scaleX(i), y: scaleY(v), val: v }));

    const currentPath = buildMonotonePath(currentPoints);
    const prevPath = hasComparison ? buildMonotonePath(prevPoints) : '';
    const zeroY = scaleY(0);

    const areaPath =
      currentPoints.length > 0
        ? `${currentPath} L ${currentPoints[currentPoints.length - 1].x.toFixed(2)} ${zeroY.toFixed(2)} L ${currentPoints[0].x.toFixed(2)} ${zeroY.toFixed(2)} Z`
        : '';

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const val = minVal + t * (maxVal - minVal);
      return { val, y: scaleY(val) };
    });

    return {
      currentPoints,
      prevPoints,
      currentPath,
      prevPath,
      areaPath,
      yTicks,
      zeroY,
    };
  }, [data, activeMetric, metricCfg.prevKey, hasComparison]);

  const handlePointerMove = (clientX: number) => {
    if (!svgRef.current || data.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width === 0) return;
    const svgX = ((clientX - rect.left) / rect.width) * width;
    const clampedX = Math.max(pad.left, Math.min(pad.left + plotW, svgX));
    const ratio = (clampedX - pad.left) / (plotW || 1);
    const idx = Math.round(ratio * Math.max(0, data.length - 1));
    setHoverIndex(Math.max(0, Math.min(data.length - 1, idx)));
  };

  const activePoint = hoverIndex !== null ? data[hoverIndex] : null;
  const activeSvgPt = hoverIndex !== null ? chartGeometry.currentPoints[hoverIndex] : null;
  const activePrevPt =
    hoverIndex !== null && hasComparison ? chartGeometry.prevPoints[hoverIndex] : null;

  const isVisitsDailyFallback = activeMetric === 'visits' && !visitsSupportsGranularity;

  return (
    <div
      style={{
        backgroundColor: 'white',
        padding: 'var(--spacing-xl)',
        borderRadius: 'var(--border-radius-lg)',
        border: '1px solid var(--color-border)',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      {/* Top Bar: Title + Metric Switcher */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '20px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--color-primary-dark)' }}>
              الأداء عبر الزمن — {metricCfg.label}
            </h2>
            {headlineStats.changePercent !== null && (
              <span
                style={{
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  padding: '2px 10px',
                  borderRadius: '12px',
                  backgroundColor:
                    headlineStats.changePercent > 0
                      ? '#e8f5e9'
                      : headlineStats.changePercent < 0
                        ? '#ffebee'
                        : '#f5f5f5',
                  color:
                    headlineStats.changePercent > 0
                      ? '#2e7d32'
                      : headlineStats.changePercent < 0
                        ? '#c62828'
                        : '#616161',
                }}
                dir="ltr"
              >
                {headlineStats.changePercent > 0 ? '↑ +' : headlineStats.changePercent < 0 ? '↓ ' : ''}
                {headlineStats.changePercent}%
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '14px', marginTop: '6px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '1.75rem', fontWeight: 700, color: metricCfg.color }}>
              {formatMetricValue(headlineStats.curr, metricCfg.isCurrency)}
            </span>
            {hasComparison && (
              <span style={{ fontSize: '0.85rem', color: 'var(--color-text-light)' }}>
                الفترة السابقة: <strong>{formatMetricValue(headlineStats.prev, metricCfg.isCurrency)}</strong>
              </span>
            )}
          </div>
        </div>

        {/* Shopify-style Metric Tabs */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '6px',
            backgroundColor: '#f6f5ef',
            padding: '4px',
            borderRadius: '10px',
            border: '1px solid var(--color-border)',
          }}
        >
          {METRICS.map((m) => {
            const isActive = m.key === activeMetric;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => {
                  setActiveMetric(m.key);
                  setHoverIndex(null);
                }}
                style={{
                  padding: '7px 14px',
                  borderRadius: '7px',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.85rem',
                  fontWeight: isActive ? 700 : 500,
                  backgroundColor: isActive ? 'white' : 'transparent',
                  color: isActive ? 'var(--color-primary-dark)' : 'var(--color-text-light)',
                  boxShadow: isActive ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  transition: 'all 0.15s ease',
                  fontFamily: 'inherit',
                }}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      {!isVisitsDailyFallback && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '20px',
            marginBottom: '10px',
            fontSize: '0.82rem',
            color: 'var(--color-text-light)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span
              style={{
                width: '18px',
                height: '3px',
                backgroundColor: metricCfg.color,
                borderRadius: '2px',
                display: 'inline-block',
              }}
            />
            الفترة الحالية
          </span>
          {hasComparison && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span
                style={{
                  width: '18px',
                  height: '0',
                  borderTop: '2px dashed #94a3b8',
                  display: 'inline-block',
                }}
              />
              الفترة السابقة (للمقارنة)
            </span>
          )}
        </div>
      )}

      {/* Chart Area or Today-Visits Fallback */}
      {isVisitsDailyFallback ? (
        <div
          style={{
            padding: '24px',
            backgroundColor: '#faf9f5',
            borderRadius: '10px',
            border: '1px dashed var(--color-border)',
          }}
        >
          <p style={{ margin: '0 0 16px', fontSize: '0.9rem', color: 'var(--color-text-light)' }}>
            {visitsComparisonLabels?.note ??
              'ملاحظة: عداد الزيارات يسجل إجماليات يومية فقط (بدون تفصيل بالساعة). مقارنة اليوم بأمس:'}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px' }}>
            {[
              {
                label: visitsComparisonLabels?.currentLabel ?? 'زيارات اليوم',
                value: todayVisitsSummary?.current ?? summaryTotals.visits,
                color: '#d97706',
              },
              {
                label: visitsComparisonLabels?.previousLabel ?? 'زيارات أمس',
                value: todayVisitsSummary?.previous ?? summaryTotals.prevVisits,
                color: '#94a3b8',
              },
            ].map((bar) => {
              const maxV = Math.max(
                todayVisitsSummary?.current ?? summaryTotals.visits,
                todayVisitsSummary?.previous ?? summaryTotals.prevVisits,
                1
              );
              const pct = Math.round((bar.value / maxV) * 100);
              return (
                <div key={bar.label} style={{ backgroundColor: 'white', padding: '14px', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '0.9rem' }}>
                    <span>{bar.label}</span>
                    <strong>{bar.value.toLocaleString('en-US')}</strong>
                  </div>
                  <div style={{ height: '10px', backgroundColor: '#f1f5f9', borderRadius: '6px', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', backgroundColor: bar.color, borderRadius: '6px' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : data.length === 0 ? (
        <div style={{ padding: '40px', textAlign: 'center', color: 'var(--color-text-light)' }}>
          لا توجد بيانات كافية لعرض الرسم البياني في هذه الفترة.
        </div>
      ) : (
        <div style={{ position: 'relative', width: '100%' }} dir="ltr">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${width} ${height}`}
            style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible', touchAction: 'pan-y' }}
            onMouseMove={(e) => handlePointerMove(e.clientX)}
            onMouseLeave={() => setHoverIndex(null)}
            onTouchMove={(e) => {
              if (e.touches[0]) handlePointerMove(e.touches[0].clientX);
            }}
            onTouchEnd={() => setHoverIndex(null)}
          >
            <defs>
              <linearGradient id={`grad-${activeMetric}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={metricCfg.fillStart} />
                <stop offset="100%" stopColor={metricCfg.fillEnd} />
              </linearGradient>
            </defs>

            {/* Horizontal Gridlines & Y Axis Labels */}
            {chartGeometry.yTicks.map((tick, i) => (
              <g key={i}>
                <line
                  x1={pad.left}
                  y1={tick.y}
                  x2={width - pad.right}
                  y2={tick.y}
                  stroke={Math.abs(tick.val) < 0.001 ? '#cbd5e1' : '#f1f0e8'}
                  strokeWidth="1"
                />
                <text
                  x={pad.left - 8}
                  y={tick.y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="#64748b"
                  style={{ fontFamily: 'var(--font-cairo), sans-serif' }}
                >
                  {formatCompactAxis(tick.val, metricCfg.isCurrency)}
                </text>
              </g>
            ))}

            {/* Area Fill */}
            {chartGeometry.areaPath && (
              <path d={chartGeometry.areaPath} fill={`url(#grad-${activeMetric})`} />
            )}

            {/* Previous Period Dashed Line */}
            {hasComparison && chartGeometry.prevPath && (
              <path
                d={chartGeometry.prevPath}
                fill="none"
                stroke="#94a3b8"
                strokeWidth="2"
                strokeDasharray="5 5"
                strokeLinecap="round"
              />
            )}

            {/* Current Period Solid Line */}
            {chartGeometry.currentPath && (
              <path
                d={chartGeometry.currentPath}
                fill="none"
                stroke={metricCfg.color}
                strokeWidth="2.75"
                strokeLinecap="round"
              />
            )}

            {/* Single data point dot */}
            {chartGeometry.currentPoints.length === 1 && (
              <circle
                cx={chartGeometry.currentPoints[0].x}
                cy={chartGeometry.currentPoints[0].y}
                r="5"
                fill={metricCfg.color}
                stroke="white"
                strokeWidth="2"
              />
            )}

            {/* X Axis Labels */}
            {data.map((pt, i) => {
              if (!pt.label) return null;
              const x = chartGeometry.currentPoints[i]?.x ?? pad.left;
              return (
                <text
                  key={pt.key}
                  x={x}
                  y={height - 8}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#64748b"
                  style={{ fontFamily: 'var(--font-cairo), sans-serif' }}
                >
                  {pt.label}
                </text>
              );
            })}

            {/* Hover Crosshair & Active Dots */}
            {activeSvgPt && (
              <g>
                <line
                  x1={activeSvgPt.x}
                  y1={pad.top}
                  x2={activeSvgPt.x}
                  y2={pad.top + plotH}
                  stroke="#94a3b8"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                {activePrevPt && (
                  <circle
                    cx={activePrevPt.x}
                    cy={activePrevPt.y}
                    r="4.5"
                    fill="#94a3b8"
                    stroke="white"
                    strokeWidth="2"
                  />
                )}
                <circle
                  cx={activeSvgPt.x}
                  cy={activeSvgPt.y}
                  r="6"
                  fill={metricCfg.color}
                  stroke="white"
                  strokeWidth="2.5"
                />
              </g>
            )}
          </svg>

          {/* Floating Tooltip */}
          {activePoint && activeSvgPt && (
            <div
              dir="rtl"
              style={{
                position: 'absolute',
                top: '8px',
                left: activeSvgPt.x > width * 0.58 ? undefined : `${Math.min(72, (activeSvgPt.x / width) * 100 + 2)}%`,
                right: activeSvgPt.x > width * 0.58 ? `${Math.min(72, ((width - activeSvgPt.x) / width) * 100 + 2)}%` : undefined,
                backgroundColor: 'rgba(28, 32, 24, 0.96)',
                color: 'white',
                padding: '10px 14px',
                borderRadius: '8px',
                boxShadow: '0 8px 20px rgba(0,0,0,0.18)',
                pointerEvents: 'none',
                zIndex: 20,
                minWidth: '185px',
                fontSize: '0.82rem',
                lineHeight: 1.5,
              }}
            >
              <div style={{ fontWeight: 700, borderBottom: '1px solid rgba(255,255,255,0.14)', paddingBottom: '4px', marginBottom: '6px', color: '#f3e7c3' }}>
                {activePoint.fullLabel}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                <span style={{ color: '#cbd5e1' }}>الحالي ({metricCfg.label}):</span>
                <strong>{formatMetricValue(Number(activePoint[activeMetric]) || 0, metricCfg.isCurrency)}</strong>
              </div>
              {hasComparison && (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginTop: '2px' }}>
                  <span style={{ color: '#94a3b8' }}>الفترة السابقة:</span>
                  <span>{formatMetricValue(Number(activePoint[metricCfg.prevKey]) || 0, metricCfg.isCurrency)}</span>
                </div>
              )}
              {activeMetric !== 'orders' && activeMetric !== 'visits' && (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginTop: '4px', paddingTop: '4px', borderTop: '1px solid rgba(255,255,255,0.1)', color: '#cbd5e1' }}>
                  <span>الطلبات الصالحة:</span>
                  <span>{activePoint.validOrders} طلب</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
