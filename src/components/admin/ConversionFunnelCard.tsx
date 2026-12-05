'use client';

import React from 'react';
import { FunnelStage } from '@/lib/adminAnalytics';

interface ConversionFunnelCardProps {
  overallConversionRate: number;
  prevOverallConversionRate: number | null;
  stages: FunnelStage[];
}

export default function ConversionFunnelCard({
  overallConversionRate,
  prevOverallConversionRate,
  stages,
}: ConversionFunnelCardProps) {
  let rateDiff: number | null = null;
  if (prevOverallConversionRate !== null) {
    rateDiff = Math.round((overallConversionRate - prevOverallConversionRate) * 100) / 100;
  }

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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-primary-dark)' }}>
              قمع التحويل الشرائي (Conversion Funnel) 🛒
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--color-text-light)' }}>
              رحلة الزائر من زيارة المتجر حتى تأكيد الطلب
            </p>
          </div>
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-light)' }}>معدل التحويل الكلي</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'flex-end' }}>
              <strong style={{ fontSize: '1.5rem', color: '#15803d' }} dir="ltr">
                {overallConversionRate.toFixed(2)}%
              </strong>
              {rateDiff !== null && (
                <span
                  dir="ltr"
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: '10px',
                    backgroundColor: rateDiff > 0 ? '#e8f5e9' : rateDiff < 0 ? '#ffebee' : '#f5f5f5',
                    color: rateDiff > 0 ? '#2e7d32' : rateDiff < 0 ? '#c62828' : '#616161',
                  }}
                >
                  {rateDiff > 0 ? `+${rateDiff}%` : `${rateDiff}%`}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Visual Funnel Bars */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '8px' }}>
          {stages.map((stage, idx) => {
            const barWidth = stage.count > 0 ? Math.max(4, Math.min(100, stage.percentOfVisits)) : 0;
            return (
              <div key={stage.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        width: '22px',
                        height: '22px',
                        borderRadius: '50%',
                        backgroundColor: stage.color,
                        color: 'white',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {idx + 1}
                    </span>
                    <span style={{ fontWeight: 600, fontSize: '0.92rem', color: 'var(--color-text)' }}>
                      {stage.label}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {stage.stepConversionPercent !== null && (
                      <span
                        style={{
                          fontSize: '0.75rem',
                          backgroundColor: '#f6f5ef',
                          color: 'var(--color-text-light)',
                          padding: '2px 8px',
                          borderRadius: '10px',
                          border: '1px solid var(--color-border)',
                        }}
                      >
                        تحويل الخطوة: <strong dir="ltr">{stage.stepConversionPercent}%</strong>
                      </span>
                    )}
                    <span style={{ fontWeight: 700, color: 'var(--color-text)', fontSize: '0.95rem' }}>
                      {stage.count.toLocaleString('en-US')}
                    </span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--color-text-light)', minWidth: '44px', textAlign: 'left' }} dir="ltr">
                      ({stage.percentOfVisits}%)
                    </span>
                  </div>
                </div>

                {/* Progress Track */}
                <div
                  style={{
                    height: '14px',
                    width: '100%',
                    backgroundColor: '#f5f4ee',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    border: '1px solid rgba(0,0,0,0.04)',
                  }}
                >
                  <div
                    style={{
                      width: `${barWidth}%`,
                      height: '100%',
                      backgroundColor: stage.color,
                      borderRadius: '8px',
                      transition: 'width 0.4s ease',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div
        style={{
          marginTop: '18px',
          paddingTop: '12px',
          borderTop: '1px solid var(--color-border)',
          fontSize: '0.78rem',
          color: 'var(--color-text-light)',
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <span>تُحسب النسبة المئوية بناءً على إجمالي الزيارات في الفترة المحددة</span>
        {prevOverallConversionRate !== null && (
          <span>
            التحويل السابق: <strong dir="ltr">{prevOverallConversionRate.toFixed(2)}%</strong>
          </span>
        )}
      </div>
    </div>
  );
}
