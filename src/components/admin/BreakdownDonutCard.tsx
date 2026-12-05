'use client';

import React, { useState } from 'react';
import { BreakdownSlice } from '@/lib/adminAnalytics';
import { formatPrice } from '@/utils/format';

interface BreakdownDonutCardProps {
  title: string;
  subtitle: string;
  slices: BreakdownSlice[];
  emptyText: string;
  centerLabel: string;
}

export default function BreakdownDonutCard({
  title,
  subtitle,
  slices,
  emptyText,
  centerLabel,
}: BreakdownDonutCardProps) {
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const totalCount = slices.reduce((sum, s) => sum + s.count, 0);
  const activeSlice = slices.find((s) => s.key === activeKey) || null;

  const size = 180;
  const strokeWidth = 24;
  const center = size / 2;
  const radius = center - strokeWidth / 2 - 4;
  const circumference = 2 * Math.PI * radius;

  // Compute dash offsets for each slice without mutating closure variables during render
  const segments = slices.reduce<
    Array<(typeof slices)[number] & { dashLength: number; offset: number; cumulative: number }>
  >((acc, slice) => {
    const prevCumulative = acc.length > 0 ? acc[acc.length - 1].cumulative : 0;
    const fraction = totalCount > 0 ? slice.count / totalCount : 0;
    const dashLength = fraction * circumference;
    const offset = -prevCumulative * circumference;
    acc.push({
      ...slice,
      dashLength,
      offset,
      cumulative: prevCumulative + fraction,
    });
    return acc;
  }, []);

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
      }}
    >
      <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-primary-dark)' }}>{title}</h2>
      <p style={{ margin: '4px 0 18px', fontSize: '0.82rem', color: 'var(--color-text-light)' }}>
        {subtitle}
      </p>

      {totalCount === 0 ? (
        <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--color-text-light)', fontSize: '0.9rem' }}>
          {emptyText}
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '20px',
            flexWrap: 'wrap',
            flex: 1,
          }}
        >
          {/* SVG Donut */}
          <div style={{ position: 'relative', width: `${size}px`, height: `${size}px`, margin: '0 auto' }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="transparent"
                stroke="#f1f0e8"
                strokeWidth={strokeWidth}
              />
              {segments.map((seg) => {
                const isHovered = activeKey === seg.key;
                return (
                  <circle
                    key={seg.key}
                    cx={center}
                    cy={center}
                    r={radius}
                    fill="transparent"
                    stroke={seg.color}
                    strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                    strokeDasharray={`${seg.dashLength} ${circumference}`}
                    strokeDashoffset={seg.offset}
                    opacity={activeKey === null || isHovered ? 1 : 0.45}
                    style={{ transition: 'all 0.2s ease', cursor: 'pointer' }}
                    onMouseEnter={() => setActiveKey(seg.key)}
                    onMouseLeave={() => setActiveKey(null)}
                  />
                );
              })}
            </svg>

            {/* Center Readout */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'none',
                textAlign: 'center',
                padding: '12px',
              }}
            >
              <span style={{ fontSize: '1.45rem', fontWeight: 700, color: 'var(--color-text)', lineHeight: 1.1 }}>
                {activeSlice ? activeSlice.count : totalCount}
              </span>
              <span style={{ fontSize: '0.72rem', color: 'var(--color-text-light)', marginTop: '3px', maxWidth: '92px' }}>
                {activeSlice ? activeSlice.label : centerLabel}
              </span>
              {activeSlice && (
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: activeSlice.color, marginTop: '2px' }} dir="ltr">
                  {activeSlice.percent}%
                </span>
              )}
            </div>
          </div>

          {/* Interactive Legend */}
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, flex: '1 1 210px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {slices.map((slice) => {
              const isHovered = activeKey === slice.key;
              return (
                <li
                  key={slice.key}
                  onMouseEnter={() => setActiveKey(slice.key)}
                  onMouseLeave={() => setActiveKey(null)}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '7px 10px',
                    borderRadius: '8px',
                    backgroundColor: isHovered ? '#faf8f0' : 'transparent',
                    border: isHovered ? '1px solid var(--color-border)' : '1px solid transparent',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '50%',
                        backgroundColor: slice.color,
                        flexShrink: 0,
                      }}
                    />
                    <div>
                      <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--color-text)' }}>
                        {slice.label}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--color-text-light)' }}>
                        {formatPrice(slice.amount)}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'left' }}>
                    <strong style={{ fontSize: '0.88rem', color: 'var(--color-text)' }}>{slice.count}</strong>
                    <span style={{ fontSize: '0.75rem', color: 'var(--color-text-light)', marginRight: '6px' }} dir="ltr">
                      ({slice.percent}%)
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
