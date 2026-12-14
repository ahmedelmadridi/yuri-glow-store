'use client';

import React, { useState } from 'react';
import { RankingItem } from '@/lib/adminAnalytics';
import { formatPrice } from '@/utils/format';

interface HorizontalBarRankingCardProps {
  title: string;
  subtitle: string;
  items: RankingItem[];
  emptyText: string;
  primaryLabel: string;
  secondaryLabel: string;
  secondaryUnit: string;
  barColor?: string;
  initialLimit?: number;
}

export default function HorizontalBarRankingCard({
  title,
  subtitle,
  items,
  emptyText,
  primaryLabel,
  secondaryLabel,
  secondaryUnit,
  barColor = '#A88F48',
  initialLimit,
}: HorizontalBarRankingCardProps) {
  const [mode, setMode] = useState<'primary' | 'secondary'>('primary');
  const [isExpanded, setIsExpanded] = useState(false);

  const sortedItems = [...items].sort((a, b) =>
    mode === 'primary' ? b.primaryValue - a.primaryValue : b.secondaryValue - a.secondaryValue
  );
  const maxVal = sortedItems.reduce(
    (max, item) => Math.max(max, mode === 'primary' ? item.primaryValue : item.secondaryValue),
    0
  );
  const hasMore = Boolean(initialLimit && initialLimit > 0 && sortedItems.length > initialLimit);
  const visibleItems =
    hasMore && !isExpanded ? sortedItems.slice(0, initialLimit) : sortedItems;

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
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '10px',
          flexWrap: 'wrap',
          marginBottom: '16px',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-primary-dark)' }}>{title}</h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--color-text-light)' }}>{subtitle}</p>
        </div>

        {items.length > 0 && (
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
              onClick={() => setMode('primary')}
              style={{
                padding: '4px 10px',
                border: 'none',
                borderRadius: '6px',
                fontSize: '0.76rem',
                fontWeight: mode === 'primary' ? 700 : 500,
                backgroundColor: mode === 'primary' ? 'white' : 'transparent',
                color: mode === 'primary' ? 'var(--color-primary-dark)' : 'var(--color-text-light)',
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {primaryLabel}
            </button>
            <button
              type="button"
              onClick={() => setMode('secondary')}
              style={{
                padding: '4px 10px',
                border: 'none',
                borderRadius: '6px',
                fontSize: '0.76rem',
                fontWeight: mode === 'secondary' ? 700 : 500,
                backgroundColor: mode === 'secondary' ? 'white' : 'transparent',
                color: mode === 'secondary' ? 'var(--color-primary-dark)' : 'var(--color-text-light)',
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {secondaryLabel}
            </button>
          </div>
        )}
      </div>

      {sortedItems.length === 0 ? (
        <div style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--color-text-light)', fontSize: '0.9rem' }}>
          {emptyText}
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {visibleItems.map((item, idx) => {
              const val = mode === 'primary' ? item.primaryValue : item.secondaryValue;
              const widthPct = maxVal > 0 ? Math.max(4, Math.round((val / maxVal) * 100)) : 0;

              return (
                <div key={item.key}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', gap: '8px', fontSize: '0.86rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <span
                        style={{
                          width: '20px',
                          height: '20px',
                          borderRadius: '6px',
                          backgroundColor: idx < 3 ? barColor : '#f1f0e8',
                          color: idx < 3 ? 'white' : '#64748b',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {idx + 1}
                      </span>
                      <span
                        style={{
                          fontWeight: 600,
                          color: 'var(--color-text)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={item.label}
                      >
                        {item.label}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                      <strong style={{ color: 'var(--color-primary-dark)' }}>
                        {mode === 'primary' ? formatPrice(item.primaryValue) : `${item.secondaryValue} ${secondaryUnit}`}
                      </strong>
                      <span style={{ fontSize: '0.74rem', color: 'var(--color-text-light)' }} dir="ltr">
                        ({item.percent}%)
                      </span>
                    </div>
                  </div>

                  <div style={{ height: '9px', backgroundColor: '#f5f4ee', borderRadius: '6px', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${widthPct}%`,
                        height: '100%',
                        backgroundColor: barColor,
                        opacity: Math.max(0.45, 1 - idx * 0.07),
                        borderRadius: '6px',
                        transition: 'width 0.35s ease',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {hasMore && initialLimit && (
            <div style={{ marginTop: '16px', textAlign: 'center' }}>
              <button
                type="button"
                onClick={() => setIsExpanded((prev) => !prev)}
                style={{
                  backgroundColor: isExpanded ? '#f5f5f5' : '#ffffff',
                  border: '1px solid var(--color-border)',
                  borderRadius: '20px',
                  padding: '6px 18px',
                  fontSize: '0.85rem',
                  color: 'var(--color-primary-dark)',
                  cursor: 'pointer',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: 'var(--shadow-sm)',
                  fontFamily: 'inherit',
                  transition: 'all 0.2s ease',
                }}
              >
                {isExpanded ? (
                  <>
                    <span>عرض أقل</span>
                    <span style={{ fontSize: '0.75rem' }}>▲</span>
                  </>
                ) : (
                  <>
                    <span>عرض المزيد ({sortedItems.length - initialLimit} إضافي)</span>
                    <span style={{ fontSize: '0.75rem' }}>▼</span>
                  </>
                )}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
