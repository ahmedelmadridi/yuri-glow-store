'use client';

import { useMemo, useState } from 'react';
import type { Product } from '@/data/products';
import {
  calculateBundlePricingSummary,
  type OffersConfig,
} from '@/lib/offersConfig';
import { updateBundleComponents } from '@/app/actions/offers';
import { formatPrice } from '@/utils/format';
import BundleComponentPicker from './BundleComponentPicker';

interface BundleEditComponentsModalProps {
  bundle: Product;
  availableProducts: Product[];
  defaultDiscountPercent?: number;
  initialCustomDiscount?: number;
  onClose: () => void;
  onUpdated: (updatedBundle: Product, nextConfig: OffersConfig) => void;
}

export default function BundleEditComponentsModal({
  bundle,
  availableProducts,
  defaultDiscountPercent = 5,
  initialCustomDiscount,
  onClose,
  onUpdated,
}: BundleEditComponentsModalProps) {
  const [selectedIds, setSelectedIds] = useState<number[]>(
    () => bundle.bundle_component_ids || []
  );
  const [syncPricesAndCost, setSyncPricesAndCost] = useState(true);
  const [discountPercentStr, setDiscountPercentStr] = useState(() =>
    String(initialCustomDiscount ?? defaultDiscountPercent)
  );
  const [priceStr, setPriceStr] = useState(() => String(bundle.price));
  const [originalPriceStr, setOriginalPriceStr] = useState(() =>
    bundle.original_price ? String(bundle.original_price) : ''
  );
  const [costPriceStr, setCostPriceStr] = useState(() => String(bundle.cost_price ?? 0));
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const parsedDiscountPct = (() => {
    const num = Number(discountPercentStr);
    if (!Number.isFinite(num) || num < 0 || num > 90) return defaultDiscountPercent;
    return Math.round(num * 10) / 10;
  })();

  const productById = useMemo(
    () => new Map(availableProducts.map((p) => [p.id, p])),
    [availableProducts]
  );

  const selectedProducts = useMemo(
    () => selectedIds.map((id) => productById.get(id)).filter(Boolean) as Product[],
    [selectedIds, productById]
  );

  const summary = useMemo(
    () => calculateBundlePricingSummary(selectedProducts, parsedDiscountPct / 100),
    [selectedProducts, parsedDiscountPct]
  );

  const handleComponentsChange = (nextIds: number[]) => {
    setSelectedIds(nextIds);
    const nextProducts = nextIds.map((id) => productById.get(id)).filter(Boolean) as Product[];
    const nextSummary = calculateBundlePricingSummary(nextProducts, parsedDiscountPct / 100);

    if (syncPricesAndCost) {
      setPriceStr(nextSummary.discountedPrice > 0 ? String(nextSummary.discountedPrice) : '');
      setOriginalPriceStr(nextSummary.originalPrice > 0 ? String(nextSummary.originalPrice) : '');
      setCostPriceStr(nextProducts.length > 0 ? String(nextSummary.totalCost) : '0');
    }
  };

  const handleDiscountChange = (val: string) => {
    setDiscountPercentStr(val);
    const num = Number(val);
    const effective =
      val !== '' && Number.isFinite(num) && num >= 0 && num <= 90
        ? Math.round(num * 10) / 10
        : defaultDiscountPercent;
    if (syncPricesAndCost && selectedProducts.length > 0) {
      const nextSummary = calculateBundlePricingSummary(selectedProducts, effective / 100);
      setPriceStr(nextSummary.discountedPrice > 0 ? String(nextSummary.discountedPrice) : '');
    }
  };

  const applySuggestedValues = () => {
    setSyncPricesAndCost(true);
    setPriceStr(summary.discountedPrice > 0 ? String(summary.discountedPrice) : '');
    setOriginalPriceStr(summary.originalPrice > 0 ? String(summary.originalPrice) : '');
    setCostPriceStr(selectedProducts.length > 0 ? String(summary.totalCost) : '0');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (selectedIds.length === 0) {
      setErrorMsg('يرجى اختيار منتج واحد على الأقل ضمن مكونات الباندل.');
      return;
    }

    const numericPrice = Number(priceStr) || 0;
    if (syncPricesAndCost && numericPrice <= 0) {
      setErrorMsg('يرجى إدخال سعر بيع صحيح أكبر من صفر.');
      return;
    }

    setIsSaving(true);
    const res = await updateBundleComponents(
      bundle.id,
      selectedIds,
      syncPricesAndCost
        ? {
            syncPricesAndCost: true,
            price: Math.round(numericPrice),
            original_price: originalPriceStr ? Math.round(Number(originalPriceStr)) : null,
            cost_price: Math.max(0, Math.round(Number(costPriceStr) || 0)),
            discountPercent: parsedDiscountPct,
          }
        : { syncPricesAndCost: false }
    );
    setIsSaving(false);

    if (!res.success || !res.config || !res.bundle) {
      setErrorMsg(res.error || 'تعذر حفظ المكونات.');
      return;
    }

    onUpdated(res.bundle, res.config);
  };

  const numericPrice = Number(priceStr) || 0;
  const numericCost = Number(costPriceStr) || 0;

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
          maxWidth: '760px',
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
            <h2 style={{ margin: 0, color: 'var(--color-primary-dark)', fontSize: '1.12rem' }}>
              تعديل مكونات الباندل #{bundle.id}
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#666' }}>{bundle.name}</p>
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

        <form
          onSubmit={handleSave}
          style={{
            overflowY: 'auto',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          {errorMsg && (
            <div style={{ backgroundColor: '#ffebee', color: '#c62828', padding: '10px 12px', borderRadius: '8px', fontWeight: 600 }}>
              {errorMsg}
            </div>
          )}

          <BundleComponentPicker
            availableProducts={availableProducts}
            selectedIds={selectedIds}
            onChange={handleComponentsChange}
          />

          <div
            style={{
              backgroundColor: '#f7f9f5',
              border: '1px solid #d7e6cf',
              borderRadius: '10px',
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={syncPricesAndCost}
                  onChange={(e) => setSyncPricesAndCost(e.target.checked)}
                />
                تحديث سعر الباندل والتكلفة حسب المكونات الجديدة
              </label>

              <button
                type="button"
                onClick={applySuggestedValues}
                disabled={selectedProducts.length === 0}
                style={{
                  backgroundColor: '#e8f5e9',
                  color: '#1b5e20',
                  border: '1px solid #a5d6a7',
                  borderRadius: '6px',
                  padding: '5px 10px',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: selectedProducts.length === 0 ? 'not-allowed' : 'pointer',
                }}
              >
                حساب مقترح (-{parsedDiscountPct}% لأقرب 0/5)
              </button>
            </div>

            {syncPricesAndCost && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>نسبة الخصم (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    step="0.5"
                    value={discountPercentStr}
                    onChange={(e) => handleDiscountChange(e.target.value)}
                    style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #ccc' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>السعر الجديد *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={priceStr}
                    onChange={(e) => setPriceStr(e.target.value)}
                    style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #ccc' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>السعر قبل الخصم</label>
                  <input
                    type="number"
                    min={1}
                    value={originalPriceStr}
                    onChange={(e) => setOriginalPriceStr(e.target.value)}
                    style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #ccc' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>التكلفة</label>
                  <input
                    type="number"
                    min={0}
                    value={costPriceStr}
                    onChange={(e) => setCostPriceStr(e.target.value)}
                    style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #ccc' }}
                  />
                </div>
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '0.84rem' }}>
              <span>
                المقترح: <strong>{formatPrice(summary.discountedPrice)}</strong> (من {formatPrice(summary.originalPrice)})
              </span>
              <span>
                المخزون الفعلي الجديد:{' '}
                <strong style={{ color: summary.effectiveStock <= 0 ? '#c62828' : '#1b5e20' }}>
                  {summary.effectiveStock}
                </strong>
              </span>
              {syncPricesAndCost && (
                <span>
                  الربح:{' '}
                  <strong style={{ color: numericPrice - numericCost > 0 ? '#2e7d32' : '#c62828' }}>
                    {formatPrice(numericPrice - numericCost)}
                  </strong>
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              style={{
                backgroundColor: '#f1f1f1',
                border: 'none',
                borderRadius: '8px',
                padding: '10px 16px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSaving}
              style={{
                backgroundColor: 'var(--color-primary-dark)',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                padding: '10px 20px',
                fontWeight: 700,
                cursor: isSaving ? 'wait' : 'pointer',
              }}
            >
              {isSaving ? 'جاري الحفظ...' : 'حفظ المكونات'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
