'use client';

import React, { useState, useMemo } from 'react';
import { NewVsReturningMonthPoint } from '@/lib/adminCustomers';
import { formatPrice } from '@/utils/format';

interface NewVsReturningChartProps {
  monthlyData: NewVsReturningMonthPoint[];
  newCustomersCount: number;
  returningCustomersCount: number;
  newCustomersRevenue: number;
  returningCustomersRevenue: number;
  repeatCustomerRate: number;
}

const CHART_W = 580;
const CHART_H = 225;
const PAD = { top: 16, right: 14, bottom: 32, left: 54 };
const PLOT_W = CHART_W - PAD.left - PAD.right;
const PLOT_H = CHART_H - PAD.top - PAD.bottom;

export default function NewVsReturningChart({
  monthlyData,
  newCustomersCount,
  returningCustomersCount,
  newCustomersRevenue,
  returningCustomersRevenue,
  repeatCustomerRate,
}: NewVsReturningChartProps) {
  const [mode, setMode] = useState<'orders' | 'revenue'>('orders');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const totalActive = newCustomersCount + returningCustomersCount;
  const newCountPct = totalActive > 0 ? Math.round((newCustomersCount / totalActive) * 1000) / 10 : 0;
  const retCountPct = totalActive > 0 ? Math.round((returningCustomersCount / totalActive) * 1000) / 10 : 0;

  const { yTicks, bars } = useMemo(() => {
    const totals = monthlyData.map((d) =>
      mode === 'orders' ? d.newOrders + d.returningOrders : d.newRevenue + d.returningRevenue
    );
    const maxVal = Math.max(...totals, 1);
    const niceMax = maxVal * 1.15;

    const scaleY = (v: number) => PAD.top + PLOT_H - (v / (niceMax || 1)) * PLOT_H;
    const ticks = [0, 0.33, 0.66, 1].map((t) => {
      const val = t * niceMax;
      return { val, y: scaleY(val) };
    });

    const slotW = monthlyData.length > 0 ? PLOT_W / monthlyData.length : PLOT_W;
    const barW = Math.max(10, Math.min(34, slotW * 0.54));

    const computedBars = monthlyData.map((d, i) => {
      const newVal = mode === 'orders' ? d.newOrders : d.newRevenue;
      const retVal = mode === 'orders' ? d.returningOrders : d.returningRevenue;
      const centerX = PAD.left + (i + 0.5) * slotW;
      const baseY = PAD.top + PLOT_H;
      const newH = (newVal / (niceMax || 1)) * PLOT_H;
      const retH = (retVal / (niceMax || 1)) * PLOT_H;

      return {
        centerX,
        x: centerX - barW / 2,
        barW,
        newY: baseY - newH,
        newH,
        retY: baseY - newH - retH,
        retH,
        newVal,
        retVal,
      };
    });

    return { yTicks: ticks, bars: computedBars };
  }, [monthlyData, mode]);

  const activePoint = hoverIdx !== null ? monthlyData[hoverIdx] : null;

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
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '14px',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-primary-dark)' }}>
              العملاء الجدد مقابل المتكررين 🔄
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--color-text-light)' }}>
              مقارنة طلبات وإيرادات أول مرة مقابل العملاء العائدين للشراء
            </p>
          </div>

          <div
            style={{
              display: 'inline-flex',
              backgroundColor: '#f6f5ef',
              padding: '3px',
              borderRadius: '8px',
              border: '1px solid var(--color-border)',
            }}
          >
            <button
              type="button"
              onClick={() => setMode('orders')}
              style={{
                padding: '5px 12px',
                border: 'none',
                borderRadius: '6px',
                fontSize: '0.78rem',
                fontWeight: mode === 'orders' ? 700 : 500,
                backgroundColor: mode === 'orders' ? 'white' : 'transparent',
                color: mode === 'orders' ? 'var(--color-primary-dark)' : 'var(--color-text-light)',
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              عدد الطلبات
            </button>
            <button
              type="button"
              onClick={() => setMode('revenue')}
              style={{
                padding: '5px 12px',
                border: 'none',
                borderRadius: '6px',
                fontSize: '0.78rem',
                fontWeight: mode === 'revenue' ? 700 : 500,
                backgroundColor: mode === 'revenue' ? 'white' : 'transparent',
                color: mode === 'revenue' ? 'var(--color-primary-dark)' : 'var(--color-text-light)',
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              الإيرادات (ج.م)
            </button>
          </div>
        </div>

        {/* Summary Split Bar */}
        <div
          style={{
            backgroundColor: '#faf9f5',
            padding: '12px 14px',
            borderRadius: '10px',
            border: '1px solid var(--color-border)',
            marginBottom: '14px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: '6px', flexWrap: 'wrap', gap: '8px' }}>
            <span>
              <strong style={{ color: '#2563eb' }}>جدد ({newCustomersCount}):</strong>{' '}
              <span dir="ltr">{newCountPct}%</span> ({formatPrice(newCustomersRevenue)})
            </span>
            <span>
              <strong style={{ color: '#16a34a' }}>متكررون ({returningCustomersCount}):</strong>{' '}
              <span dir="ltr">{retCountPct}%</span> ({formatPrice(returningCustomersRevenue)})
            </span>
          </div>
          <div style={{ height: '10px', borderRadius: '6px', overflow: 'hidden', display: 'flex', backgroundColor: '#e2e8f0' }}>
            <div style={{ width: `${newCountPct}%`, backgroundColor: '#2563eb', transition: 'width 0.35s ease' }} />
            <div style={{ width: `${retCountPct}%`, backgroundColor: '#16a34a', transition: 'width 0.35s ease' }} />
          </div>
          <div style={{ marginTop: '6px', fontSize: '0.75rem', color: 'var(--color-text-light)' }}>
            معدل تكرار الشراء (Repeat Customer Rate): <strong style={{ color: '#15803d' }} dir="ltr">{repeatCustomerRate}%</strong>
          </div>
        </div>

        {/* Legend */}
        <div style={{ display: 'flex', gap: '16px', fontSize: '0.78rem', color: 'var(--color-text-light)', marginBottom: '6px' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: '#2563eb', display: 'inline-block' }} />
            طلب لأول مرة (عميل جديد)
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: '#16a34a', display: 'inline-block' }} />
            طلب متكرر (عميل عائد)
          </span>
        </div>

        {monthlyData.length === 0 ? (
          <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--color-text-light)', fontSize: '0.9rem' }}>
            لا توجد طلبات صالحة لعرض التوزيع الشهري بعد.
          </div>
        ) : (
          <div style={{ position: 'relative', width: '100%' }} dir="ltr">
            <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {yTicks.map((tick, i) => (
                <g key={i}>
                  <line x1={PAD.left} y1={tick.y} x2={CHART_W - PAD.right} y2={tick.y} stroke="#f1f0e8" strokeWidth="1" />
                  <text x={PAD.left - 6} y={tick.y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                    {mode === 'revenue' && tick.val >= 1000
                      ? `${(tick.val / 1000).toFixed(1).replace(/\.0$/, '')}K`
                      : Math.round(tick.val)}
                  </text>
                </g>
              ))}
              <line x1={PAD.left} y1={PAD.top + PLOT_H} x2={CHART_W - PAD.right} y2={PAD.top + PLOT_H} stroke="#cbd5e1" strokeWidth="1" />

              {bars.map((bar, i) => {
                const pt = monthlyData[i];
                const isHovered = hoverIdx === i;
                const slotW = PLOT_W / Math.max(1, monthlyData.length);
                return (
                  <g
                    key={pt.key}
                    onMouseEnter={() => setHoverIdx(i)}
                    onMouseLeave={() => setHoverIdx(null)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      x={bar.centerX - slotW / 2}
                      y={PAD.top}
                      width={slotW}
                      height={PLOT_H}
                      fill={isHovered ? 'rgba(168, 143, 72, 0.08)' : 'transparent'}
                      rx="4"
                    />
                    {bar.newH > 0 && (
                      <rect
                        x={bar.x}
                        y={bar.newY}
                        width={bar.barW}
                        height={Math.max(2, bar.newH)}
                        fill="#2563eb"
                        rx={bar.retH > 0 ? 0 : 3}
                        opacity={hoverIdx === null || isHovered ? 0.92 : 0.48}
                      />
                    )}
                    {bar.retH > 0 && (
                      <rect
                        x={bar.x}
                        y={bar.retY}
                        width={bar.barW}
                        height={Math.max(2, bar.retH)}
                        fill="#16a34a"
                        rx="3"
                        opacity={hoverIdx === null || isHovered ? 0.95 : 0.48}
                      />
                    )}
                    {(monthlyData.length <= 8 || i % 2 === 0 || i === monthlyData.length - 1) && (
                      <text x={bar.centerX} y={CHART_H - 8} textAnchor="middle" fontSize="10" fill="#64748b">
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
                  top: '8px',
                  left: hoverIdx > monthlyData.length / 2 ? undefined : '12px',
                  right: hoverIdx > monthlyData.length / 2 ? '12px' : undefined,
                  backgroundColor: 'rgba(28, 32, 24, 0.96)',
                  color: 'white',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  fontSize: '0.78rem',
                  pointerEvents: 'none',
                  boxShadow: '0 6px 16px rgba(0,0,0,0.18)',
                  minWidth: '175px',
                  zIndex: 10,
                }}
              >
                <div style={{ fontWeight: 700, color: '#f3e7c3', marginBottom: '4px' }}>{activePoint.fullLabel}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span style={{ color: '#93c5fd' }}>عملاء جدد:</span>
                  <strong>
                    {mode === 'orders' ? `${activePoint.newOrders} طلب` : formatPrice(activePoint.newRevenue)}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginTop: '2px' }}>
                  <span style={{ color: '#86efac' }}>عملاء متكررون:</span>
                  <strong>
                    {mode === 'orders' ? `${activePoint.returningOrders} طلب` : formatPrice(activePoint.returningRevenue)}
                  </strong>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
