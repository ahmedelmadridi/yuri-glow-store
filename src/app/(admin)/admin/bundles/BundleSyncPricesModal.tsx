'use client';

import { useState } from 'react';
import type { Product } from '@/data/products';
import type { BundlePriceSyncDiff, OffersConfig } from '@/lib/offersConfig';
import { syncBundlePricesFromComponents } from '@/app/actions/offers';
import { formatPrice } from '@/utils/format';

interface BundleSyncPricesModalProps {
  diffs: BundlePriceSyncDiff[];
  onClose: () => void;
  onSynced: (result: { updatedCount: number; bundles: Product[]; config: OffersConfig }) => void;
}

export default function BundleSyncPricesModal({
  diffs,
  onClose,
  onSynced,
}: BundleSyncPricesModalProps) {
  const [selectedIds, setSelectedIds] = useState<Set<number>>(
    () => new Set(diffs.map((d) => d.bundleId))
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const allSelected = diffs.length > 0 && selectedIds.size === diffs.length;

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(diffs.map((d) => d.bundleId)));
    }
  };

  const toggleOne = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirmSync = async () => {
    if (selectedIds.size === 0) return;
    setIsSyncing(true);
    setErrorMsg('');

    const res = await syncBundlePricesFromComponents(Array.from(selectedIds));
    setIsSyncing(false);

    if (!res.success || !res.bundles || !res.config) {
      setErrorMsg(res.error || 'تعذر مزامنة أسعار الباندلز.');
      return;
    }

    onSynced({
      updatedCount: res.updatedCount ?? selectedIds.size,
      bundles: res.bundles,
      config: res.config,
    });
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.65)',
        zIndex: 9998,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'white',
          borderRadius: '14px',
          width: '100%',
          maxWidth: '860px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 20px 50px rgba(0,0,0,0.22)',
        }}
      >
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid #eee',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            backgroundColor: '#fcfaf5',
          }}
        >
          <div>
            <h2 style={{ margin: 0, color: 'var(--color-primary-dark)', fontSize: '1.16rem' }}>
              🔄 مزامنة أسعار الباندلز مع أسعار القطع الحالية
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#666' }}>
              إعادة حساب سعر كل باندل وفق نسبة خصمه المعتمدة عن مجموع أسعار مكوناته الحالية (مقرباً لأقرب 0 أو 5) مع تحديث التكلفة.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              backgroundColor: '#f1f1f1',
              border: 'none',
              borderRadius: '8px',
              padding: '6px 12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            إغلاق
          </button>
        </div>

        <div style={{ padding: '18px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {errorMsg && (
            <div style={{ backgroundColor: '#ffebee', color: '#c62828', padding: '10px 12px', borderRadius: '8px', fontWeight: 600 }}>
              {errorMsg}
            </div>
          )}

          {diffs.length === 0 ? (
            <div
              style={{
                backgroundColor: '#e8f5e9',
                border: '1px solid #a5d6a7',
                borderRadius: '10px',
                padding: '24px',
                textAlign: 'center',
                color: '#1b5e20',
                fontWeight: 700,
              }}
            >
              ✅ جميع أسعار وتكاليف الباندلز متطابقة بالفعل مع الأسعار الحالية للمكونات الفردية.
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <span style={{ fontSize: '0.9rem', fontWeight: 700 }}>
                  تم العثور على <strong>{diffs.length}</strong> باندل تغير سعر أو تكلفة مكوناته:
                </span>
                <button
                  type="button"
                  onClick={toggleAll}
                  style={{
                    backgroundColor: '#f5f5f5',
                    border: '1px solid #ddd',
                    borderRadius: '6px',
                    padding: '6px 12px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {allSelected ? 'إلغاء تحديد الكل' : 'تحديد الكل'}
                </button>
              </div>

              <div style={{ overflowX: 'auto', border: '1px solid #eee', borderRadius: '10px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem', textAlign: 'right' }}>
                  <thead style={{ backgroundColor: '#fafafa', borderBottom: '1px solid #eee' }}>
                    <tr>
                      <th style={{ padding: '10px' }}>تحديد</th>
                      <th style={{ padding: '10px' }}>الباندل</th>
                      <th style={{ padding: '10px' }}>السعر (بعد الخصم)</th>
                      <th style={{ padding: '10px' }}>قبل الخصم</th>
                      <th style={{ padding: '10px' }}>التكلفة</th>
                      <th style={{ padding: '10px' }}>الربح الجديد</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diffs.map((d) => {
                      const checked = selectedIds.has(d.bundleId);
                      const priceDelta = d.nextPrice - d.currentPrice;

                      return (
                        <tr
                          key={d.bundleId}
                          style={{
                            borderBottom: '1px solid #f2f2f2',
                            backgroundColor: checked ? '#fcfef9' : 'white',
                          }}
                        >
                          <td style={{ padding: '10px' }}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleOne(d.bundleId)}
                            />
                          </td>
                          <td style={{ padding: '10px', minWidth: '180px' }}>
                            <strong>#{d.bundleId}</strong> {d.name}
                            <div style={{ fontSize: '0.74rem', color: '#666', marginTop: '2px' }}>
                              نسبة الخصم المطبقة: {d.discountPercent}%
                            </div>
                          </td>
                          <td style={{ padding: '10px', whiteSpace: 'nowrap' }}>
                            <span style={{ color: '#888', textDecoration: 'line-through' }}>
                              {formatPrice(d.currentPrice)}
                            </span>{' '}
                            ←{' '}
                            <strong style={{ color: 'var(--color-primary-dark)' }}>
                              {formatPrice(d.nextPrice)}
                            </strong>
                            {priceDelta !== 0 && (
                              <span
                                style={{
                                  marginInlineStart: '6px',
                                  fontSize: '0.76rem',
                                  fontWeight: 700,
                                  color: priceDelta > 0 ? '#c62828' : '#2e7d32',
                                }}
                              >
                                ({priceDelta > 0 ? `+${priceDelta}` : priceDelta})
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '10px', whiteSpace: 'nowrap' }}>
                            {d.currentOriginalPrice != null ? formatPrice(d.currentOriginalPrice) : '—'} ←{' '}
                            <strong>{d.nextOriginalPrice != null ? formatPrice(d.nextOriginalPrice) : '—'}</strong>
                          </td>
                          <td style={{ padding: '10px', whiteSpace: 'nowrap' }}>
                            {formatPrice(d.currentCostPrice)} ← <strong>{formatPrice(d.nextCostPrice)}</strong>
                          </td>
                          <td style={{ padding: '10px', whiteSpace: 'nowrap' }}>
                            <strong style={{ color: d.nextNetProfit > 0 ? '#2e7d32' : '#c62828' }}>
                              {formatPrice(d.nextNetProfit)}
                            </strong>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div
          style={{
            padding: '14px 20px',
            borderTop: '1px solid #eee',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '10px',
            backgroundColor: '#fcfcfc',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            disabled={isSyncing}
            style={{
              backgroundColor: '#f1f1f1',
              border: 'none',
              borderRadius: '8px',
              padding: '10px 18px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            إغلاق
          </button>

          {diffs.length > 0 && (
            <button
              type="button"
              onClick={handleConfirmSync}
              disabled={isSyncing || selectedIds.size === 0}
              style={{
                backgroundColor: 'var(--color-primary)',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                padding: '10px 22px',
                fontWeight: 700,
                cursor: isSyncing ? 'wait' : selectedIds.size === 0 ? 'not-allowed' : 'pointer',
                opacity: selectedIds.size === 0 ? 0.6 : 1,
              }}
            >
              {isSyncing ? 'جاري المزامنة...' : `تأكيد ومزامنة المحدد (${selectedIds.size})`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
