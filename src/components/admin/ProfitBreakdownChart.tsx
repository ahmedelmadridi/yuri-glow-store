'use client';

import React, { useState, useMemo } from 'react';
import { TimeSeriesPoint } from '@/lib/adminAnalytics';
import { formatPrice } from '@/utils/format';

interface ProfitBreakdownChartProps {
  data: TimeSeriesPoint[];
  financialSummary: {
    grossRevenue: number;
    totalCogs: number;
    totalShippingLoss: number;
    netProfit: number;
    profitMarginPercent: number;
  };
}

const CHART_WIDTH = 560;
const CHART_HEIGHT = 230;
const CHART_PAD = { top: 16, right: 14, bottom: 32, left: 56 };
const PLOT_W = CHART_WIDTH - CHART_PAD.left - CHART_PAD.right;
const PLOT_H = CHART_HEIGHT - CHART_PAD.top - CHART_PAD.bottom;

export default function ProfitBreakdownChart({
  data,
  financialSummary,
}: ProfitBreakdownChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = CHART_WIDTH;
  const height = CHART_HEIGHT;
  const pad = CHART_PAD;
  const plotW = PLOT_W;
  const plotH = PLOT_H;

  const { maxVal, minVal, zeroY, yTicks, barSlots } = useMemo(() => {
    const allVals = data.flatMap((d) => [d.revenue, d.netProfit, 0]);
    let min = Math.min(...allVals);
    let max = Math.max(...allVals);
    if (min === max) max = min + 100;
    else {
      const span = max - min;
      max += span * 0.12;
      if (min < 0) min -= span * 0.08;
    }

    const scaleY = (v: number) =>
      CHART_PAD.top + PLOT_H - ((v - min) / (max - min || 1)) * PLOT_H;
    const zY = scaleY(0);
    const ticks = [0, 0.33, 0.66, 1].map((t) => {
      const val = min + t * (max - min);
      return { val, y: scaleY(val) };
    });

    const slotW = data.length > 0 ? PLOT_W / data.length : PLOT_W;
    const barW = Math.max(4, Math.min(18, slotW * 0.32));

    const slots = data.map((d, i) => {
      const centerX = CHART_PAD.left + (i + 0.5) * slotW;
      const revY = scaleY(Math.max(0, d.revenue));
      const revH = Math.max(0, zY - revY);

      const profY = d.netProfit >= 0 ? scaleY(d.netProfit) : zY;
      const profH = Math.abs(scaleY(d.netProfit) - zY);

      return {
        centerX,
        revX: centerX - barW - 1,
        profX: centerX + 1,
        barW,
        revY,
        revH,
        profY,
        profH,
        isNegativeProfit: d.netProfit < 0,
      };
    });

    return { maxVal: max, minVal: min, zeroY: zY, yTicks: ticks, barSlots: slots };
  }, [data]);

  const activePoint = hoverIdx !== null ? data[hoverIdx] : null;
  const hasAnyValues = data.some((d) => d.revenue > 0 || d.netProfit !== 0);

  return (
    <div
      style={{
        backgroundColor: 'white',
        padding: 'var(--spacing-xl)',
        borderRadius: 'var(--border-radius-lg)',
        border: '1px solid var(--color-border)',
        boxShadow: 'var(--shadow-sm)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-primary-dark)' }}>
              تحليل الإيرادات وصافي الربح 💰
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--color-text-light)' }}>
              مقارنة المبيعات بصافي الربح بعد خصم التكلفة وفرق الشحن
            </p>
          </div>
          <span
            style={{
              fontSize: '0.82rem',
              fontWeight: 700,
              padding: '4px 10px',
              borderRadius: '12px',
              backgroundColor: financialSummary.profitMarginPercent >= 0 ? '#e8f5e9' : '#ffebee',
              color: financialSummary.profitMarginPercent >= 0 ? '#15803d' : '#c62828',
            }}
          >
            هامش الربح: <span dir="ltr">{financialSummary.profitMarginPercent}%</span>
          </span>
        </div>

        {/* 3 Mini Financial Pills */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '8px',
            marginBottom: '14px',
          }}
        >
          <div style={{ backgroundColor: '#faf9f5', padding: '8px 10px', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--color-text-light)' }}>تكلفة البضاعة</div>
            <strong style={{ fontSize: '0.88rem', color: 'var(--color-text)' }}>{formatPrice(financialSummary.totalCogs)}</strong>
          </div>
          <div style={{ backgroundColor: '#faf9f5', padding: '8px 10px', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--color-text-light)' }}>فرق دعم الشحن</div>
            <strong style={{ fontSize: '0.88rem', color: '#c2410c' }}>{formatPrice(financialSummary.totalShippingLoss)}</strong>
          </div>
          <div style={{ backgroundColor: '#f0fdf4', padding: '8px 10px', borderRadius: '8px', border: '1px solid #bbf7d0' }}>
            <div style={{ fontSize: '0.72rem', color: '#166534' }}>صافي الربح</div>
            <strong style={{ fontSize: '0.88rem', color: '#15803d' }}>{formatPrice(financialSummary.netProfit)}</strong>
          </div>
        </div>

        {/* Legend */}
        <div style={{ display: 'flex', gap: '16px', fontSize: '0.78rem', color: 'var(--color-text-light)', marginBottom: '6px' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: '#A88F48', display: 'inline-block' }} />
            المبيعات
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: '#16a34a', display: 'inline-block' }} />
            صافي الربح
          </span>
        </div>

        {!hasAnyValues || maxVal === minVal ? (
          <div style={{ padding: '36px 16px', textAlign: 'center', color: 'var(--color-text-light)', fontSize: '0.9rem' }}>
            لا توجد مبيعات مسجلة في هذه الفترة لعرض الرسم البياني.
          </div>
        ) : (
          <div style={{ position: 'relative', width: '100%' }} dir="ltr">
            <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {yTicks.map((tick, i) => (
                <g key={i}>
                  <line x1={pad.left} y1={tick.y} x2={width - pad.right} y2={tick.y} stroke="#f1f0e8" strokeWidth="1" />
                  <text x={pad.left - 6} y={tick.y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                    {Math.abs(tick.val) >= 1000 ? `${(tick.val / 1000).toFixed(1).replace(/\.0$/, '')}K` : Math.round(tick.val)}
                  </text>
                </g>
              ))}
              <line x1={pad.left} y1={zeroY} x2={width - pad.right} y2={zeroY} stroke="#cbd5e1" strokeWidth="1" />

              {barSlots.map((slot, i) => {
                const isHovered = hoverIdx === i;
                const pt = data[i];
                const slotWidth = plotW / Math.max(1, data.length);
                return (
                  <g
                    key={pt.key}
                    onMouseEnter={() => setHoverIdx(i)}
                    onMouseLeave={() => setHoverIdx(null)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      x={slot.centerX - slotWidth / 2}
                      y={pad.top}
                      width={slotWidth}
                      height={plotH}
                      fill={isHovered ? 'rgba(168, 143, 72, 0.08)' : 'transparent'}
                      rx="4"
                    />
                    <rect
                      x={slot.revX}
                      y={slot.revY}
                      width={slot.barW}
                      height={Math.max(slot.revH, pt.revenue > 0 ? 2 : 0)}
                      fill="#A88F48"
                      rx="2"
                      opacity={hoverIdx === null || isHovered ? 0.92 : 0.45}
                    />
                    <rect
                      x={slot.profX}
                      y={slot.profY}
                      width={slot.barW}
                      height={Math.max(slot.profH, pt.netProfit !== 0 ? 2 : 0)}
                      fill={slot.isNegativeProfit ? '#dc2626' : '#16a34a'}
                      rx="2"
                      opacity={hoverIdx === null || isHovered ? 0.95 : 0.45}
                    />
                    {pt.label && (data.length <= 8 || i % 2 === 0 || i === data.length - 1 || data.some((d) => !d.label)) && (
                      <text x={slot.centerX} y={height - 8} textAnchor="middle" fontSize="10" fill="#64748b">
                        {pt.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {activePoint && hoverIdx !== null && (
              <div
                dir="rtl"
                style={{
                  position: 'absolute',
                  top: '6px',
                  left: hoverIdx > data.length / 2 ? undefined : '12px',
                  right: hoverIdx > data.length / 2 ? '12px' : undefined,
                  backgroundColor: 'rgba(28, 32, 24, 0.96)',
                  color: 'white',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  fontSize: '0.78rem',
                  pointerEvents: 'none',
                  boxShadow: '0 6px 16px rgba(0,0,0,0.18)',
                  minWidth: '165px',
                  zIndex: 10,
                }}
              >
                <div style={{ fontWeight: 700, color: '#f3e7c3', marginBottom: '4px' }}>{activePoint.fullLabel}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                  <span style={{ color: '#cbd5e1' }}>المبيعات:</span>
                  <strong>{formatPrice(activePoint.revenue)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                  <span style={{ color: '#cbd5e1' }}>التكلفة:</span>
                  <span>{formatPrice(activePoint.cogs)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                  <span style={{ color: '#cbd5e1' }}>فرق الشحن:</span>
                  <span>{formatPrice(activePoint.shippingLoss)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', borderTop: '1px solid rgba(255,255,255,0.14)', marginTop: '4px', paddingTop: '4px' }}>
                  <span style={{ color: '#86efac' }}>صافي الربح:</span>
                  <strong>{formatPrice(activePoint.netProfit)}</strong>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
