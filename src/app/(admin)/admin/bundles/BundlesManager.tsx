'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Product } from '@/data/products';
import {
  evaluateBundlePriceSyncDiff,
  type BundlePriceSyncDiff,
  type OffersConfig,
} from '@/lib/offersConfig';
import {
  setBulkProductsVisibility,
  toggleBundlesSectionEnabled,
  toggleProductVisibility,
} from '@/app/actions/offers';
import { deleteProduct } from '@/app/actions/product';
import { formatPrice } from '@/utils/format';
import { createProductSlug } from '@/utils/slug';
import BundleCreatorModal from './BundleCreatorModal';
import BundleEditComponentsModal from './BundleEditComponentsModal';
import BundleSyncPricesModal from './BundleSyncPricesModal';

interface BundlesManagerProps {
  initialConfig: OffersConfig;
  initialBundles: Product[];
  productsById: Record<number, Product>;
}

type VisibilityFilter = 'ALL' | 'VISIBLE' | 'HIDDEN';

export default function BundlesManager({
  initialConfig,
  initialBundles,
  productsById,
}: BundlesManagerProps) {
  const router = useRouter();
  const [config, setConfig] = useState<OffersConfig>(initialConfig);
  const [bundles, setBundles] = useState<Product[]>(initialBundles);
  const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [busyBundleId, setBusyBundleId] = useState<number | null>(null);
  const [deletingBundleId, setDeletingBundleId] = useState<number | null>(null);
  const [previewImage, setPreviewImage] = useState<{ src: string; title: string } | null>(null);
  const [isCreatorOpen, setIsCreatorOpen] = useState(false);
  const [editingComponentsBundle, setEditingComponentsBundle] = useState<Product | null>(null);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('');

  useEffect(() => {
    setConfig(initialConfig);
  }, [initialConfig]);

  useEffect(() => {
    setBundles(initialBundles);
  }, [initialBundles]);

  const productLookupMap = useMemo(
    () => new Map(Object.values(productsById).map((p) => [p.id, p])),
    [productsById]
  );

  const { priceDiffByBundleId, outOfSyncDiffs } = useMemo(() => {
    const map = new Map<number, BundlePriceSyncDiff>();
    const diffs: BundlePriceSyncDiff[] = [];
    for (const bundle of bundles) {
      const diff = evaluateBundlePriceSyncDiff(
        bundle,
        bundle.bundle_component_ids || [],
        productLookupMap
      );
      map.set(bundle.id, diff);
      if (diff.hasPriceOrCostChange && !diff.missingComponents) {
        diffs.push(diff);
      }
    }
    return { priceDiffByBundleId: map, outOfSyncDiffs: diffs };
  }, [bundles, productLookupMap]);

  const availableComponentProducts = useMemo(
    () =>
      Object.values(productsById)
        .filter((p) => !p.is_bundle && !config.bundles[String(p.id)])
        .sort((a, b) => a.id - b.id),
    [productsById, config.bundles]
  );

  const hiddenSet = useMemo(() => new Set(config.hidden_product_ids), [config.hidden_product_ids]);

  const stats = useMemo(() => {
    let visible = 0;
    let hidden = 0;
    let outOfStock = 0;
    for (const b of bundles) {
      if (hiddenSet.has(b.id)) hidden += 1;
      else visible += 1;
      if ((b.stock_quantity ?? 0) <= 0) outOfStock += 1;
    }
    return { total: bundles.length, visible, hidden, outOfStock };
  }, [bundles, hiddenSet]);

  const filteredBundles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bundles.filter((b) => {
      const isHidden = hiddenSet.has(b.id);
      if (visibilityFilter === 'VISIBLE' && isHidden) return false;
      if (visibilityFilter === 'HIDDEN' && !isHidden) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        (b.name_en || '').toLowerCase().includes(q) ||
        b.id.toString().includes(q)
      );
    });
  }, [bundles, hiddenSet, visibilityFilter, searchQuery]);

  const handleToggleMasterSection = async () => {
    setIsBusy(true);
    setStatusMessage('');
    const nextEnabled = !config.bundles_section_enabled;
    const res = await toggleBundlesSectionEnabled(nextEnabled);
    setIsBusy(false);
    if (res.success && res.config) {
      setConfig(res.config);
      setStatusMessage(
        nextEnabled
          ? '✅ تم إظهار قسم الباندلز والروتينز في المتجر.'
          : '⏸️ تم إخفاء قسم الباندلز والروتينز عن العملاء.'
      );
    } else {
      alert(res.error || 'حدث خطأ أثناء تحديث حالة القسم');
    }
  };

  const handleToggleBundle = async (bundleId: number) => {
    const currentlyHidden = hiddenSet.has(bundleId);
    setBusyBundleId(bundleId);
    setStatusMessage('');
    const res = await toggleProductVisibility(bundleId, currentlyHidden);
    setBusyBundleId(null);
    if (res.success && res.config) {
      setConfig(res.config);
    } else {
      alert(res.error || 'تعذر تغيير حالة الباندل');
    }
  };

  const handleBulkVisibility = async (visible: boolean) => {
    if (bundles.length === 0) return;
    setIsBusy(true);
    setStatusMessage('');
    const ids = bundles.map((b) => b.id);
    const res = await setBulkProductsVisibility(ids, visible);
    setIsBusy(false);
    if (res.success && res.config) {
      setConfig(res.config);
      setStatusMessage(
        visible ? '✅ تم إظهار جميع الباندلز.' : '⏸️ تم إخفاء جميع الباندلز.'
      );
    } else {
      alert(res.error || 'حدث خطأ أثناء التحديث الجماعي');
    }
  };

  const handleDeleteBundle = async (bundle: Product) => {
    const confirmed = confirm(
      `هل أنت متأكد من حذف الباندل #${bundle.id}: "${bundle.name}" نهائياً؟\nملاحظة: المنتجات الفردية المكونة له لن تتأثر أو تُحذف.`
    );
    if (!confirmed) return;

    setDeletingBundleId(bundle.id);
    setStatusMessage('');
    const res = await deleteProduct(bundle.id);
    setDeletingBundleId(null);

    if (res.success) {
      setBundles((prev) => prev.filter((item) => item.id !== bundle.id));
      setConfig((prev) => {
        const nextBundles = { ...prev.bundles };
        delete nextBundles[String(bundle.id)];
        return {
          ...prev,
          hidden_product_ids: prev.hidden_product_ids.filter((id) => id !== bundle.id),
          bundles: nextBundles,
        };
      });
      setStatusMessage(`🗑️ تم حذف الباندل #${bundle.id} بنجاح دون المساس بمكوناته الفردية.`);
      router.refresh();
    } else {
      const msg = res.error || '';
      if (msg.toLowerCase().includes('foreign key') || msg.includes('23503')) {
        alert(
          'تعذر حذف الباندل نهائياً لوجود طلبات عملاء سابقة مرتبطة به.\nيمكنك الضغط على "إخفاء الباندل" بدلاً من الحذف للحفاظ على سجل الطلبات.'
        );
      } else {
        alert('تعذر حذف الباندل: ' + (msg || 'خطأ غير معروف'));
      }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ margin: 0, color: 'var(--color-primary-dark)' }}>إدارة الباندلز والعروض 🎁</h1>
          <p style={{ margin: '6px 0 0', color: 'var(--color-text-light)', fontSize: '0.94rem' }}>
            مراجعة الصور والأسعار والمكونات، إضافة باندلات جديدة أو حذف القديمة، والتحكم الكامل في الإظهار والإخفاء.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setIsCreatorOpen(true)}
            style={{
              backgroundColor: 'var(--color-primary)',
              color: 'white',
              border: 'none',
              padding: '10px 18px',
              borderRadius: '8px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            + إضافة باندل / روتين جديد
          </button>
          <Link
            href="/admin/products"
            style={{
              backgroundColor: '#f3f3f3',
              color: 'var(--color-text)',
              padding: '10px 16px',
              borderRadius: '8px',
              textDecoration: 'none',
              fontWeight: 700,
            }}
          >
            &larr; إدارة المنتجات
          </Link>
        </div>
      </div>

      {/* Master Section Visibility Banner */}
      <div
        style={{
          backgroundColor: config.bundles_section_enabled ? '#e8f5e9' : '#fff8e1',
          border: `1px solid ${config.bundles_section_enabled ? '#81c784' : '#ffd54f'}`,
          borderRadius: '12px',
          padding: '18px 20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '14px',
        }}
      >
        <div>
          <div style={{ fontWeight: 800, fontSize: '1.08rem', color: config.bundles_section_enabled ? '#1b5e20' : '#795548' }}>
            {config.bundles_section_enabled
              ? '🟢 قسم الباندلز والروتينز ظاهر حالياً في المتجر'
              : '🟡 قسم الباندلز والروتينز مخفي حالياً عن العملاء (وضع المراجعة)'}
          </div>
          <div style={{ fontSize: '0.9rem', color: '#555', marginTop: '4px' }}>
            {config.bundles_section_enabled
              ? 'العملاء يشاهدون الآن الباندلز المفعّلة أدناه في الرئيسية وصفحة الباندلز.'
              : 'لا يظهر أي باندل للعملاء الآن. راجع الصور والأسعار ثم فعّل الباندلز التي تريدها واضغط "إظهار القسم".'}
          </div>
        </div>
        <button
          type="button"
          onClick={handleToggleMasterSection}
          disabled={isBusy}
          style={{
            backgroundColor: config.bundles_section_enabled ? '#c62828' : '#2e7d32',
            color: 'white',
            border: 'none',
            padding: '12px 22px',
            borderRadius: '8px',
            fontWeight: 700,
            fontSize: '0.95rem',
            cursor: isBusy ? 'wait' : 'pointer',
          }}
        >
          {isBusy
            ? 'جاري الحفظ...'
            : config.bundles_section_enabled
              ? 'إخفاء قسم العروض بالكامل'
              : 'إظهار قسم العروض للعملاء'}
        </button>
      </div>

      {statusMessage && (
        <div style={{ backgroundColor: '#eef6ff', color: '#1b4f72', padding: '10px 14px', borderRadius: '8px', fontWeight: 600 }}>
          {statusMessage}
        </div>
      )}

      {/* Stats + Filters + Bulk Actions */}
      <div
        style={{
          backgroundColor: 'white',
          padding: '16px 20px',
          borderRadius: '12px',
          boxShadow: 'var(--shadow-sm)',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '0.9rem' }}>
            <span>الإجمالي: <strong>{stats.total}</strong></span>
            <span>|</span>
            <span style={{ color: '#2e7d32' }}>ظاهر: <strong>{stats.visible}</strong></span>
            <span>|</span>
            <span style={{ color: '#b71c1c' }}>مخفي: <strong>{stats.hidden}</strong></span>
            <span>|</span>
            <span style={{ color: '#e65100' }}>ناقص مخزون: <strong>{stats.outOfStock}</strong></span>
            {outOfSyncDiffs.length > 0 && (
              <>
                <span>|</span>
                <span style={{ color: '#b45309', fontWeight: 700 }}>
                  ⚠️ يحتاج مزامنة سعر: {outOfSyncDiffs.length}
                </span>
              </>
            )}
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setIsSyncModalOpen(true)}
              disabled={isBusy}
              style={{
                backgroundColor: outOfSyncDiffs.length > 0 ? '#fff3cd' : '#eef6ff',
                color: outOfSyncDiffs.length > 0 ? '#856404' : '#1b4f72',
                border: `1px solid ${outOfSyncDiffs.length > 0 ? '#ffe082' : '#bbdefb'}`,
                padding: '8px 14px',
                borderRadius: '6px',
                fontWeight: 700,
                cursor: isBusy ? 'wait' : 'pointer',
              }}
            >
              {outOfSyncDiffs.length > 0
                ? `🔄 مزامنة الأسعار (${outOfSyncDiffs.length})`
                : '🔄 مزامنة الأسعار مع المكونات'}
            </button>
            <button
              type="button"
              onClick={() => handleBulkVisibility(true)}
              disabled={isBusy}
              style={{
                backgroundColor: '#e8f5e9',
                color: '#1b5e20',
                border: '1px solid #a5d6a7',
                padding: '8px 14px',
                borderRadius: '6px',
                fontWeight: 700,
                cursor: isBusy ? 'wait' : 'pointer',
              }}
            >
              إظهار كل الباندلز
            </button>
            <button
              type="button"
              onClick={() => handleBulkVisibility(false)}
              disabled={isBusy}
              style={{
                backgroundColor: '#ffebee',
                color: '#b71c1c',
                border: '1px solid #ef9a9a',
                padding: '8px 14px',
                borderRadius: '6px',
                fontWeight: 700,
                cursor: isBusy ? 'wait' : 'pointer',
              }}
            >
              إخفاء كل الباندلز
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم الباندل أو رقمه..."
            style={{
              flex: '1',
              minWidth: '220px',
              padding: '10px 14px',
              borderRadius: '8px',
              border: '1px solid var(--color-border)',
            }}
          />
          <select
            value={visibilityFilter}
            onChange={(e) => setVisibilityFilter(e.target.value as VisibilityFilter)}
            style={{
              padding: '10px 14px',
              borderRadius: '8px',
              border: '1px solid var(--color-border)',
              backgroundColor: 'white',
            }}
          >
            <option value="ALL">الكل ({stats.total})</option>
            <option value="VISIBLE">الظاهرة فقط ({stats.visible})</option>
            <option value="HIDDEN">المخفية فقط ({stats.hidden})</option>
          </select>
        </div>
      </div>

      {/* Bundles Review List */}
      {filteredBundles.length === 0 ? (
        <div style={{ backgroundColor: 'white', padding: '40px', borderRadius: '12px', textAlign: 'center' }}>
          <p style={{ color: 'var(--color-text-light)', margin: 0 }}>لا توجد باندلز مطابقة للعرض حالياً.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '18px' }}>
          {filteredBundles.map((bundle) => {
            const isHidden = hiddenSet.has(bundle.id);
            const compIds = bundle.bundle_component_ids || [];
            const components = compIds.map((cid) => productsById[cid]).filter(Boolean);
            const sumCurrent = bundle.original_price && bundle.original_price > bundle.price
              ? bundle.original_price
              : components.reduce((s, c) => s + c.price, 0);
            const discPct = sumCurrent > 0
              ? (((sumCurrent - bundle.price) / sumCurrent) * 100).toFixed(1)
              : '0';
            const cost = bundle.cost_price ?? components.reduce((s, c) => s + (c.cost_price || 0), 0);
            const netProfit = bundle.price - cost;
            const effectiveStock = bundle.stock_quantity ?? 0;
            const canPreviewStore = config.bundles_section_enabled && !isHidden;
            const priceSyncDiff = priceDiffByBundleId.get(bundle.id);

            return (
              <div
                key={bundle.id}
                style={{
                  backgroundColor: 'white',
                  borderRadius: '12px',
                  boxShadow: 'var(--shadow-sm)',
                  border: `1px solid ${isHidden ? '#f3d2d2' : '#d7ecd9'}`,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div style={{ display: 'flex', gap: '14px', padding: '14px', borderBottom: '1px solid #f2f2f2' }}>
                  <button
                    type="button"
                    onClick={() => setPreviewImage({ src: bundle.image, title: bundle.name })}
                    title="اضغط لتكبير الصورة"
                    style={{
                      padding: 0,
                      border: '1px solid #eee',
                      borderRadius: '10px',
                      overflow: 'hidden',
                      width: '105px',
                      height: '105px',
                      flexShrink: 0,
                      cursor: 'zoom-in',
                      backgroundColor: '#FDFCF0',
                    }}
                  >
                    <img
                      src={bundle.image}
                      alt={bundle.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </button>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                      <span style={{ fontSize: '0.8rem', color: 'var(--color-text-light)', fontWeight: 700 }}>
                        #{bundle.id} • {bundle.category}
                      </span>
                      <span
                        style={{
                          backgroundColor: isHidden ? '#ffebee' : '#e8f5e9',
                          color: isHidden ? '#c62828' : '#2e7d32',
                          padding: '2px 8px',
                          borderRadius: '999px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                        }}
                      >
                        {isHidden ? 'مخفي' : 'ظاهر'}
                      </span>
                    </div>

                    <h3 style={{ margin: '0 0 4px', fontSize: '1rem', lineHeight: 1.35 }}>{bundle.name}</h3>
                    {bundle.name_en && (
                      <div style={{ fontSize: '0.78rem', color: '#777', marginBottom: '8px' }} dir="ltr">
                        {bundle.name_en}
                      </div>
                    )}

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', fontSize: '0.88rem' }}>
                      <strong style={{ color: 'var(--color-primary-dark)', fontSize: '1.08rem' }}>
                        {formatPrice(bundle.price)}
                      </strong>
                      {sumCurrent > bundle.price && (
                        <span style={{ textDecoration: 'line-through', color: '#999' }}>
                          {formatPrice(sumCurrent)}
                        </span>
                      )}
                      <span style={{ color: '#2e7d32', fontWeight: 700 }}>(-{discPct}%)</span>
                    </div>
                  </div>
                </div>

                <div style={{ padding: '12px 14px', fontSize: '0.84rem', display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                  {priceSyncDiff?.hasPriceOrCostChange && !priceSyncDiff.missingComponents && (
                    <div
                      style={{
                        backgroundColor: '#fff8e1',
                        border: '1px solid #ffe082',
                        color: '#795548',
                        borderRadius: '8px',
                        padding: '6px 10px',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                      }}
                    >
                      ⚠️ تغيرت أسعار المكونات: السعر المقترح الآن{' '}
                      <strong>{formatPrice(priceSyncDiff.nextPrice)}</strong>
                      {priceSyncDiff.nextOriginalPrice != null && (
                        <> (من {formatPrice(priceSyncDiff.nextOriginalPrice)})</>
                      )}{' '}
                      • تكلفة {formatPrice(priceSyncDiff.nextCostPrice)}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', backgroundColor: '#fafafa', padding: '8px 10px', borderRadius: '8px' }}>
                    <span>التكلفة: <strong>{formatPrice(cost)}</strong></span>
                    <span>صافي الربح: <strong style={{ color: netProfit > 0 ? '#2e7d32' : '#c62828' }}>{formatPrice(netProfit)}</strong></span>
                    <span>المخزون الفعلي: <strong style={{ color: effectiveStock <= 0 ? '#c62828' : '#1b5e20' }}>{effectiveStock}</strong></span>
                  </div>

                  <div>
                    <div style={{ fontWeight: 700, marginBottom: '4px', color: '#555' }}>
                      المكونات المربوطة ({components.length}):
                    </div>
                    <ul style={{ margin: 0, paddingInlineStart: '18px', color: '#444', lineHeight: 1.55 }}>
                      {components.map((comp) => (
                        <li key={comp.id}>
                          #{comp.id} {comp.name} — <strong>{formatPrice(comp.price)}</strong> (مخزون: {comp.stock_quantity ?? 0})
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div
                  style={{
                    padding: '10px 14px',
                    borderTop: '1px solid #f2f2f2',
                    display: 'flex',
                    gap: '8px',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: '#fcfcfc',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleBundle(bundle.id)}
                    disabled={busyBundleId === bundle.id}
                    style={{
                      backgroundColor: isHidden ? '#2e7d32' : '#fff8e1',
                      color: isHidden ? 'white' : '#795548',
                      border: isHidden ? 'none' : '1px solid #ffe082',
                      padding: '8px 14px',
                      borderRadius: '6px',
                      fontWeight: 700,
                      cursor: busyBundleId === bundle.id ? 'wait' : 'pointer',
                    }}
                  >
                    {busyBundleId === bundle.id
                      ? '...'
                      : isHidden
                        ? 'إظهار الباندل'
                        : 'إخفاء الباندل'}
                  </button>

                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {canPreviewStore && (
                      <Link
                        href={`/products/${createProductSlug(bundle.name, bundle.id)}`}
                        target="_blank"
                        style={{
                          padding: '8px 10px',
                          borderRadius: '6px',
                          backgroundColor: '#eef6ff',
                          color: '#1b4f72',
                          textDecoration: 'none',
                          fontWeight: 700,
                          fontSize: '0.82rem',
                        }}
                      >
                        معاينة
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingComponentsBundle(bundle)}
                      style={{
                        padding: '8px 10px',
                        borderRadius: '6px',
                        backgroundColor: '#f3e5f5',
                        color: '#6a1b9a',
                        border: 'none',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                      }}
                    >
                      المكونات
                    </button>
                    <Link
                      href={`/admin/products/${bundle.id}/edit`}
                      style={{
                        padding: '8px 10px',
                        borderRadius: '6px',
                        backgroundColor: '#f1f1f1',
                        color: 'var(--color-text)',
                        textDecoration: 'none',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                      }}
                    >
                      تعديل
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDeleteBundle(bundle)}
                      disabled={deletingBundleId === bundle.id}
                      style={{
                        padding: '8px 10px',
                        borderRadius: '6px',
                        backgroundColor: '#ffebee',
                        color: '#c62828',
                        border: '1px solid #ffcdd2',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        cursor: deletingBundleId === bundle.id ? 'wait' : 'pointer',
                      }}
                    >
                      {deletingBundleId === bundle.id ? '...' : 'حذف'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isCreatorOpen && (
        <BundleCreatorModal
          availableProducts={availableComponentProducts}
          onClose={() => setIsCreatorOpen(false)}
          onCreated={(newBundle, nextConfig) => {
            setBundles((prev) => [...prev, newBundle]);
            setConfig(nextConfig);
            setIsCreatorOpen(false);
            setStatusMessage(
              `✅ تم إضافة الباندل #${newBundle.id} (${newBundle.name}) وربط مكوناته بنجاح.`
            );
            router.refresh();
          }}
        />
      )}

      {editingComponentsBundle && (
        <BundleEditComponentsModal
          bundle={editingComponentsBundle}
          availableProducts={availableComponentProducts}
          onClose={() => setEditingComponentsBundle(null)}
          onUpdated={(updatedBundle, nextConfig) => {
            setBundles((prev) =>
              prev.map((item) => (item.id === updatedBundle.id ? updatedBundle : item))
            );
            setConfig(nextConfig);
            setEditingComponentsBundle(null);
            setStatusMessage(`✅ تم تحديث مكونات الباندل #${updatedBundle.id} بنجاح.`);
            router.refresh();
          }}
        />
      )}

      {isSyncModalOpen && (
        <BundleSyncPricesModal
          diffs={outOfSyncDiffs}
          onClose={() => setIsSyncModalOpen(false)}
          onSynced={({ updatedCount, bundles: nextBundles, config: nextConfig }) => {
            setBundles(nextBundles);
            setConfig(nextConfig);
            setIsSyncModalOpen(false);
            setStatusMessage(
              `✅ تمت مزامنة أسعار وتكاليف ${updatedCount} باندل مع أحدث أسعار المكونات الفردية.`
            );
            router.refresh();
          }}
        />
      )}

      {/* Lightbox Image Preview Modal */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.75)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: 'white',
              borderRadius: '14px',
              padding: '16px',
              maxWidth: '640px',
              width: '100%',
              textAlign: 'center',
            }}
          >
            <img
              src={previewImage.src}
              alt={previewImage.title}
              style={{ width: '100%', maxHeight: '72vh', objectFit: 'contain', borderRadius: '10px' }}
            />
            <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <strong style={{ textAlign: 'right' }}>{previewImage.title}</strong>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                style={{
                  backgroundColor: 'var(--color-primary-dark)',
                  color: 'white',
                  border: 'none',
                  padding: '8px 18px',
                  borderRadius: '6px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
