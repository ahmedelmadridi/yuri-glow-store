'use client';

import React, { useState } from 'react';
import { CustomerSegmentKey, SegmentSummary } from '@/lib/adminCustomers';
import { formatPrice } from '@/utils/format';

interface CustomerSegmentsCardProps {
  segments: SegmentSummary[];
  activeSegment: CustomerSegmentKey | 'ALL';
  onSelectSegment: (segment: CustomerSegmentKey | 'ALL') => void;
}

export default function CustomerSegmentsCard({
  segments,
  activeSegment,
  onSelectSegment,
}: CustomerSegmentsCardProps) {
  const [hoveredKey, setHoveredKey] = useState<CustomerSegmentKey | null>(null);

  const totalCustomers = segments.reduce((sum, s) => sum + s.count, 0);
  const highlightedKey = hoveredKey || (activeSegment !== 'ALL' ? activeSegment : null);
  const highlightedSlice = segments.find((s) => s.key === highlightedKey) || null;

  const size = 180;
  const strokeWidth = 24;
  const center = size / 2;
  const radius = center - strokeWidth / 2 - 4;
  const circumference = 2 * Math.PI * radius;

  const ringSegments = segments.reduce<
    Array<SegmentSummary & { dashLength: number; offset: number; cumulative: number }>
  >((acc, slice) => {
    const prevCumulative = acc.length > 0 ? acc[acc.length - 1].cumulative : 0;
    const fraction = totalCustomers > 0 ? slice.count / totalCustomers : 0;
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '14px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-primary-dark)' }}>
            تصنيفات العملاء (Customer Segments) 🏷️
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--color-text-light)' }}>
            اضغط على أي شريحة لتصفية جدول العملاء بالأسفل
          </p>
        </div>

        {activeSegment !== 'ALL' && (
          <button
            type="button"
            onClick={() => onSelectSegment('ALL')}
            style={{
              background: '#f6f5ef',
              border: '1px solid var(--color-border)',
              borderRadius: '8px',
              padding: '4px 10px',
              fontSize: '0.78rem',
              color: 'var(--color-primary-dark)',
              cursor: 'pointer',
              fontWeight: 700,
              fontFamily: 'inherit',
            }}
          >
            عرض الكل
          </button>
        )}
      </div>

      {totalCustomers === 0 ? (
        <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--color-text-light)' }}>
          لا توجد بيانات عملاء بعد.
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: '18px', flexWrap: 'wrap', flex: 1 }}>
          {/* Donut Ring */}
          <div style={{ position: 'relative', width: `${size}px`, height: `${size}px`, margin: '0 auto' }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
              <circle cx={center} cy={center} r={radius} fill="transparent" stroke="#f1f0e8" strokeWidth={strokeWidth} />
              {ringSegments.map((seg) => {
                if (seg.count === 0) return null;
                const isHighlighted = highlightedKey === seg.key;
                return (
                  <circle
                    key={seg.key}
                    cx={center}
                    cy={center}
                    r={radius}
                    fill="transparent"
                    stroke={seg.color}
                    strokeWidth={isHighlighted ? strokeWidth + 4 : strokeWidth}
                    strokeDasharray={`${seg.dashLength} ${circumference}`}
                    strokeDashoffset={seg.offset}
                    opacity={highlightedKey === null || isHighlighted ? 1 : 0.35}
                    style={{ transition: 'all 0.2s ease', cursor: 'pointer' }}
                    onMouseEnter={() => setHoveredKey(seg.key)}
                    onMouseLeave={() => setHoveredKey(null)}
                    onClick={() => onSelectSegment(activeSegment === seg.key ? 'ALL' : seg.key)}
                  />
                );
              })}
            </svg>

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
                {highlightedSlice ? highlightedSlice.count : totalCustomers}
              </span>
              <span style={{ fontSize: '0.72rem', color: 'var(--color-text-light)', marginTop: '3px', maxWidth: '94px' }}>
                {highlightedSlice ? highlightedSlice.label : 'إجمالي العملاء'}
              </span>
              {highlightedSlice && (
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: highlightedSlice.color, marginTop: '2px' }} dir="ltr">
                  {highlightedSlice.percent}%
                </span>
              )}
            </div>
          </div>

          {/* Segment Rows */}
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, flex: '1 1 240px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {segments.map((seg) => {
              const isSelected = activeSegment === seg.key;
              const isHovered = hoveredKey === seg.key;
              return (
                <li
                  key={seg.key}
                  onMouseEnter={() => setHoveredKey(seg.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  onClick={() => onSelectSegment(isSelected ? 'ALL' : seg.key)}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '7px 10px',
                    borderRadius: '8px',
                    backgroundColor: isSelected ? seg.bgColor : isHovered ? '#faf8f0' : 'transparent',
                    border: isSelected
                      ? `1px solid ${seg.color}`
                      : isHovered
                        ? '1px solid var(--color-border)'
                        : '1px solid transparent',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <span
                      style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '50%',
                        backgroundColor: seg.color,
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--color-text)' }}>
                        {seg.label}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--color-text-light)' }}>
                        {seg.description}
                      </div>
                    </div>
                  </div>

                  <div style={{ textAlign: 'left', flexShrink: 0 }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--color-text)' }}>
                      {seg.count}{' '}
                      <span style={{ fontSize: '0.74rem', fontWeight: 500, color: 'var(--color-text-light)' }} dir="ltr">
                        ({seg.percent}%)
                      </span>
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--color-primary-dark)', fontWeight: 600 }}>
                      {formatPrice(seg.totalSpend)}
                    </div>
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
