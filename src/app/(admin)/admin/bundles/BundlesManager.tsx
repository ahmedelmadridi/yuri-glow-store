'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Product } from '@/data/products';
import {
  evaluateBundlePriceSyncDiff,
  getEffectiveBundleDiscountPercent,
  getEffectiveBundleFreeShipping,
  hasCustomBundleDiscount,
  hasCustomBundleFreeShipping,
  normalizeBundleOrderIds,
  type BundlePriceSyncDiff,
  type OffersConfig,
} from '@/lib/offersConfig';
import {
  setBulkProductsVisibility,
  toggleBundlesSectionEnabled,
  toggleProductVisibility,
  updateBundlesOrder,
  updateGlobalBundleDiscountPercent,
  updateGlobalBundleFreeShipping,
  updateSingleBundleDiscountPercent,
  updateSingleBundleFreeShipping,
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
  const [globalDiscountInput, setGlobalDiscountInput] = useState(() =>
    String(initialConfig.default_bundle_discount_percent ?? 5)
  );
  const [applyGlobalToCustom, setApplyGlobalToCustom] = useState(false);
  const [isUpdatingGlobalDiscount, setIsUpdatingGlobalDiscount] = useState(false);
  const [applyGlobalFreeShippingToCustom, setApplyGlobalFreeShippingToCustom] = useState(false);
  const [isUpdatingGlobalFreeShipping, setIsUpdatingGlobalFreeShipping] = useState(false);
  const [bundleDiscountDrafts, setBundleDiscountDrafts] = useState<Record<number, string>>({});
  const [updatingDiscountBundleId, setUpdatingDiscountBundleId] = useState<number | null>(null);
  const [updatingFreeShippingBundleId, setUpdatingFreeShippingBundleId] = useState<number | null>(null);
  const [isSavingOrder, setIsSavingOrder] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('');

  useEffect(() => {
    setConfig(initialConfig);
    setGlobalDiscountInput(String(initialConfig.default_bundle_discount_percent ?? 5));
  }, [initialConfig]);

  useEffect(() => {
    setBundles(initialBundles);
  }, [initialBundles]);

  const productLookupMap = useMemo(
    () => new Map(Object.values(productsById).map((p) => [p.id, p])),
    [productsById]
  );

  const customDiscountCount = useMemo(
    () => bundles.filter((b) => hasCustomBundleDiscount(config, b.id)).length,
    [bundles, config]
  );

  const customFreeShippingCount = useMemo(
    () => bundles.filter((b) => hasCustomBundleFreeShipping(config, b.id)).length,
    [bundles, config]
  );

  const { priceDiffByBundleId, outOfSyncDiffs } = useMemo(() => {
    const map = new Map<number, BundlePriceSyncDiff>();
    const diffs: BundlePriceSyncDiff[] = [];
    for (const bundle of bundles) {
      const diff = evaluateBundlePriceSyncDiff(
        bundle,
        bundle.bundle_component_ids || [],
        productLookupMap,
        getEffectiveBundleDiscountPercent(config, bundle.id)
      );
      map.set(bundle.id, diff);
      if (diff.hasPriceOrCostChange && !diff.missingComponents) {
        diffs.push(diff);
      }
    }
    return { priceDiffByBundleId: map, outOfSyncDiffs: diffs };
  }, [bundles, productLookupMap, config]);

  const availableComponentProducts = useMemo(
    () =>
      Object.values(productsById)
        .filter((p) => !p.is_bundle && !config.bundles[String(p.id)])
        .sort((a, b) => a.id - b.id),
    [productsById, config.bundles]
  );

  const hiddenSet = useMemo(() => new Set(config.hidden_product_ids), [config.hidden_product_ids]);

  const {
    bundleRankMap,
    orderedVisibleIds,
    orderedHiddenIds,
    visiblePositionMap,
    homepageFeaturedRankMap,
  } = useMemo(() => {
    const canonical = normalizeBundleOrderIds(
      bundles.map((b) => b.id),
      config.bundle_order || []
    );
    const rankMap = new Map(canonical.map((id, idx) => [id, idx]));
    const visIds = canonical.filter((id) => !hiddenSet.has(id));
    const hidIds = canonical.filter((id) => hiddenSet.has(id));
    const visPosMap = new Map(visIds.map((id, idx) => [id, idx + 1]));

    const bundleById = new Map(bundles.map((b) => [b.id, b]));
    const visBundles = visIds.map((id) => bundleById.get(id)).filter(Boolean) as Product[];
    const inStockVis = visBundles.filter(
      (b) => !(b.stock_quantity !== undefined && b.stock_quantity !== null && b.stock_quantity <= 0)
    );
    const featured = (inStockVis.length > 0 ? inStockVis : visBundles).slice(0, 6);
    const homeMap = new Map(featured.map((b, idx) => [b.id, idx + 1]));

    return {
      bundleRankMap: rankMap,
      orderedVisibleIds: visIds,
      orderedHiddenIds: hidIds,
      visiblePositionMap: visPosMap,
      homepageFeaturedRankMap: homeMap,
    };
  }, [bundles, config.bundle_order, hiddenSet]);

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
    return bundles
      .filter((b) => {
        const isHidden = hiddenSet.has(b.id);
        if (visibilityFilter === 'VISIBLE' && isHidden) return false;
        if (visibilityFilter === 'HIDDEN' && !isHidden) return false;
        if (!q) return true;
        return (
          b.name.toLowerCase().includes(q) ||
          (b.name_en || '').toLowerCase().includes(q) ||
          b.id.toString().includes(q)
        );
      })
      .sort((a, b) => {
        const aHidden = hiddenSet.has(a.id) ? 1 : 0;
        const bHidden = hiddenSet.has(b.id) ? 1 : 0;
        if (aHidden !== bHidden) return aHidden - bHidden;
        return (bundleRankMap.get(a.id) ?? 999999) - (bundleRankMap.get(b.id) ?? 999999);
      });
  }, [bundles, hiddenSet, visibilityFilter, searchQuery, bundleRankMap]);

  const handleMoveVisibleBundle = async (bundleId: number, targetZeroBasedIndex: number) => {
    const currentIndex = orderedVisibleIds.indexOf(bundleId);
    if (currentIndex === -1) return;

    const clampedTarget = Math.max(0, Math.min(orderedVisibleIds.length - 1, targetZeroBasedIndex));
    if (clampedTarget === currentIndex) return;

    const nextVisibleIds = [...orderedVisibleIds];
    nextVisibleIds.splice(currentIndex, 1);
    nextVisibleIds.splice(clampedTarget, 0, bundleId);
    const nextFullOrder = [...nextVisibleIds, ...orderedHiddenIds];

    const prevConfig = config;
    setIsSavingOrder(true);
    setStatusMessage('');
    setConfig({ ...config, bundle_order: nextFullOrder });

    const res = await updateBundlesOrder(nextFullOrder);
    setIsSavingOrder(false);

    if (res.success && res.config) {
      setConfig(res.config);
      setStatusMessage('✅ تم حفظ ترتيب ظهور المجموعات في الصفحة الرئيسية والمتجر.');
      router.refresh();
    } else {
      setConfig(prevConfig);
      alert(res.error || 'تعذر حفظ ترتيب المجموعات');
    }
  };

  const handleApplyGlobalDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(globalDiscountInput);
    if (!Number.isFinite(num) || num < 0 || num > 90) {
      alert('يرجى إدخال نسبة خصم صحيحة بين 0% و 90%.');
      return;
    }

    setIsUpdatingGlobalDiscount(true);
    setStatusMessage('');
    const res = await updateGlobalBundleDiscountPercent(num, applyGlobalToCustom);
    setIsUpdatingGlobalDiscount(false);

    if (res.success && res.config && res.bundles) {
      setConfig(res.config);
      setBundles(res.bundles);
      setGlobalDiscountInput(String(res.config.default_bundle_discount_percent));
      if (applyGlobalToCustom) {
        setBundleDiscountDrafts({});
        setApplyGlobalToCustom(false);
      }
      setStatusMessage(
        `✅ تم تحديث نسبة الخصم العامة إلى ${res.config.default_bundle_discount_percent}% وتطبيقها فوراً (${res.updatedCount ?? 0} مجموعة تم تحديث سعرها).`
      );
      router.refresh();
    } else {
      alert(res.error || 'تعذر تحديث نسبة الخصم العامة');
    }
  };

  const handleApplySingleBundleDiscount = async (
    bundleId: number,
    customPercent: number | null
  ) => {
    setUpdatingDiscountBundleId(bundleId);
    setStatusMessage('');
    const res = await updateSingleBundleDiscountPercent(bundleId, customPercent);
    setUpdatingDiscountBundleId(null);

    if (res.success && res.config && res.bundles) {
      setConfig(res.config);
      setBundles(res.bundles);
      setBundleDiscountDrafts((prev) => {
        const next = { ...prev };
        delete next[bundleId];
        return next;
      });
      const activePct = getEffectiveBundleDiscountPercent(res.config, bundleId);
      setStatusMessage(
        customPercent === null
          ? `✅ تمت استعادة النسبة العامة (${activePct}%) للمجموعة #${bundleId} وتحديث السعر فوراً.`
          : `✅ تم تطبيق خصم مخصص (${activePct}%) للمجموعة #${bundleId} وتحديث السعر فوراً.`
      );
      router.refresh();
    } else {
      alert(res.error || 'تعذر تحديث نسبة الخصم للمجموعة');
    }
  };

  const handleToggleGlobalFreeShipping = async () => {
    const nextEnabled = !config.bundles_free_shipping_enabled;
    setIsUpdatingGlobalFreeShipping(true);
    setStatusMessage('');
    const res = await updateGlobalBundleFreeShipping(
      nextEnabled,
      applyGlobalFreeShippingToCustom
    );
    setIsUpdatingGlobalFreeShipping(false);

    if (res.success && res.config && res.bundles) {
      setConfig(res.config);
      setBundles(res.bundles);
      if (applyGlobalFreeShippingToCustom) {
        setApplyGlobalFreeShippingToCustom(false);
      }
      setStatusMessage(
        nextEnabled
          ? '✅ تم تفعيل الشحن المجاني العام لعروض الباندلز.'
          : '⏸️ تم إيقاف الشحن المجاني العام لعروض الباندلز (يُحسب شحن المحافظة العادي).'
      );
      router.refresh();
    } else {
      alert(res.error || 'تعذر تحديث إعداد الشحن المجاني للباندلز');
    }
  };

  const handleUpdateSingleBundleFreeShipping = async (
    bundleId: number,
    customFreeShipping: boolean | null
  ) => {
    setUpdatingFreeShippingBundleId(bundleId);
    setStatusMessage('');
    const res = await updateSingleBundleFreeShipping(bundleId, customFreeShipping);
    setUpdatingFreeShippingBundleId(null);

    if (res.success && res.config && res.bundles) {
      setConfig(res.config);
      setBundles(res.bundles);
      const effectiveFree = getEffectiveBundleFreeShipping(res.config, bundleId);
      setStatusMessage(
        customFreeShipping === null
          ? `✅ تمت استعادة إعداد الشحن العام (${effectiveFree ? 'شحن مجاني' : 'شحن عادي'}) للمجموعة #${bundleId}.`
          : effectiveFree
            ? `🚚 تم تفعيل الشحن المجاني المخصص للمجموعة #${bundleId}.`
            : `📦 تم تعيين شحن عادي مخصص للمجموعة #${bundleId}.`
      );
      router.refresh();
    } else {
      alert(res.error || 'تعذر تحديث شحن المجموعة');
    }
  };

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

      {/* Global Bundle Discount Rate Card (Applied Immediately) */}
      <form
        onSubmit={handleApplyGlobalDiscount}
        style={{
          backgroundColor: '#f8faf6',
          border: '1px solid #d7e6cf',
          borderRadius: '12px',
          padding: '16px 20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '14px',
        }}
      >
        <div style={{ flex: '1 1 300px' }}>
          <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--color-primary-dark)' }}>
            💸 نسبة الخصم الإضافي العامة: {config.default_bundle_discount_percent}%
          </div>
          <div style={{ fontSize: '0.86rem', color: '#555', marginTop: '4px' }}>
            أي تغيير هنا يُحسب ويُطبق <strong>فوراً</strong> (بالتقريب لأقرب 0 أو 5) على جميع المجموعات التي تستخدم النسبة العامة، ويمكنك أيضاً تخصيص نسبة مختلفة لأي مجموعة بالأسفل.
          </div>
          {customDiscountCount > 0 && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginTop: '8px', fontSize: '0.84rem', color: '#5c4b1c', cursor: 'pointer', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={applyGlobalToCustom}
                onChange={(e) => setApplyGlobalToCustom(e.target.checked)}
              />
              تطبيق النسبة الجديدة أيضاً على المجموعات ذات النسبة المخصصة ({customDiscountCount})
            </label>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <input
            type="number"
            min={0}
            max={90}
            step="0.5"
            required
            value={globalDiscountInput}
            onChange={(e) => setGlobalDiscountInput(e.target.value)}
            aria-label="نسبة الخصم الإضافي العامة"
            style={{
              width: '90px',
              padding: '9px 12px',
              borderRadius: '8px',
              border: '1px solid #c5d6bb',
              fontWeight: 700,
              textAlign: 'center',
            }}
          />
          <span style={{ fontWeight: 700 }}>%</span>
          <button
            type="submit"
            disabled={isUpdatingGlobalDiscount}
            style={{
              backgroundColor: 'var(--color-primary)',
              color: 'white',
              border: 'none',
              padding: '10px 18px',
              borderRadius: '8px',
              fontWeight: 700,
              cursor: isUpdatingGlobalDiscount ? 'wait' : 'pointer',
            }}
          >
            {isUpdatingGlobalDiscount ? 'جاري التطبيق...' : 'تطبيق النسبة فوراً'}
          </button>
        </div>
      </form>

      {/* Global Bundle Free Shipping Card */}
      <div
        style={{
          backgroundColor: config.bundles_free_shipping_enabled ? '#e8f8f5' : '#fafafa',
          border: `1px solid ${config.bundles_free_shipping_enabled ? '#a3e4d7' : '#e0e0e0'}`,
          borderRadius: '12px',
          padding: '16px 20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '14px',
        }}
      >
        <div style={{ flex: '1 1 320px' }}>
          <div
            style={{
              fontWeight: 800,
              fontSize: '1rem',
              color: config.bundles_free_shipping_enabled ? '#1e8449' : 'var(--color-primary-dark)',
            }}
          >
            🚚 الشحن المجاني لعروض الباندلز:{' '}
            {config.bundles_free_shipping_enabled ? 'مفعّل للجميع ✅' : 'معطّل افتراضياً'}
          </div>
          <div style={{ fontSize: '0.85rem', color: '#555', marginTop: '4px', lineHeight: 1.5 }}>
            عند تفعيله، يصبح الشحن مجانياً لأي طلب يحتوي على باندل (حتى مع منتجات فردية أخرى).
            <br />
            ملاحظة: الكوبونات وحد الشحن المجاني للطلبات الكبيرة (3,000 ج.م) يطبقان على المنتجات الفردية فقط ولا يشملان الباندلز.
          </div>
          {customFreeShippingCount > 0 && (
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                marginTop: '8px',
                fontSize: '0.84rem',
                color: '#5c4b1c',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              <input
                type="checkbox"
                checked={applyGlobalFreeShippingToCustom}
                onChange={(e) => setApplyGlobalFreeShippingToCustom(e.target.checked)}
              />
              تطبيق الإعداد العام أيضاً على المجموعات ذات التخصيص المستقل ({customFreeShippingCount})
            </label>
          )}
        </div>

        <button
          type="button"
          onClick={handleToggleGlobalFreeShipping}
          disabled={isUpdatingGlobalFreeShipping}
          style={{
            backgroundColor: config.bundles_free_shipping_enabled ? '#795548' : '#1e8449',
            color: 'white',
            border: 'none',
            padding: '10px 18px',
            borderRadius: '8px',
            fontWeight: 700,
            cursor: isUpdatingGlobalFreeShipping ? 'wait' : 'pointer',
          }}
        >
          {isUpdatingGlobalFreeShipping
            ? 'جاري الحفظ...'
            : config.bundles_free_shipping_enabled
              ? 'إيقاف الشحن المجاني العام للباندلز'
              : 'تفعيل الشحن المجاني لكل الباندلز'}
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
            const effectiveDiscountPct = getEffectiveBundleDiscountPercent(config, bundle.id);
            const isCustomDiscount = hasCustomBundleDiscount(config, bundle.id);
            const effectiveFreeShipping = getEffectiveBundleFreeShipping(config, bundle.id);
            const isCustomFreeShipping = hasCustomBundleFreeShipping(config, bundle.id);
            const discountDraftValue =
              bundleDiscountDrafts[bundle.id] ?? String(effectiveDiscountPct);
            const visiblePos = !isHidden ? visiblePositionMap.get(bundle.id) : undefined;
            const homepageRank = !isHidden ? homepageFeaturedRankMap.get(bundle.id) : undefined;

            return (
              <div
                key={bundle.id}
                style={{
                  backgroundColor: isHidden ? '#f4f4f4' : 'white',
                  borderRadius: '12px',
                  boxShadow: isHidden ? 'none' : '0 4px 12px rgba(46, 125, 50, 0.08)',
                  border: isHidden ? '1px dashed #d4d4d4' : '1px solid #81c784',
                  opacity: isHidden ? 0.56 : 1,
                  filter: isHidden ? 'grayscale(42%)' : 'none',
                  transition: 'opacity 0.25s ease, filter 0.25s ease, background-color 0.25s ease, border-color 0.25s ease',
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
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {homepageRank && (
                          <span
                            style={{
                              backgroundColor: '#fbf7ea',
                              color: '#8c753b',
                              border: '1px solid rgba(190, 152, 55, 0.5)',
                              padding: '2px 8px',
                              borderRadius: '999px',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                            }}
                          >
                            ⭐ الرئيسية #{homepageRank}
                          </span>
                        )}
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
                          {isHidden ? 'مخفي' : visiblePos ? `ظاهر (#${visiblePos})` : 'ظاهر'}
                        </span>
                      </div>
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

                  {/* Per-Bundle Discount Control */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '8px',
                      backgroundColor: isCustomDiscount ? '#fdf8ea' : '#f7f9f5',
                      border: `1px solid ${isCustomDiscount ? '#f0d890' : '#e0ead8'}`,
                      padding: '8px 10px',
                      borderRadius: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontWeight: 700 }}>نسبة الخصم:</span>
                      <input
                        type="number"
                        min={0}
                        max={90}
                        step="0.5"
                        value={discountDraftValue}
                        onChange={(e) =>
                          setBundleDiscountDrafts((prev) => ({
                            ...prev,
                            [bundle.id]: e.target.value,
                          }))
                        }
                        style={{
                          width: '64px',
                          padding: '4px 6px',
                          borderRadius: '6px',
                          border: '1px solid #ccc',
                          textAlign: 'center',
                          fontWeight: 700,
                        }}
                      />
                      <span>%</span>
                      <button
                        type="button"
                        disabled={updatingDiscountBundleId === bundle.id}
                        onClick={() => {
                          const num = Number(discountDraftValue);
                          if (!Number.isFinite(num) || num < 0 || num > 90) {
                            alert('يرجى إدخال نسبة خصم بين 0% و 90%.');
                            return;
                          }
                          handleApplySingleBundleDiscount(bundle.id, num);
                        }}
                        style={{
                          backgroundColor: 'var(--color-primary-dark)',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          padding: '4px 10px',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: updatingDiscountBundleId === bundle.id ? 'wait' : 'pointer',
                        }}
                      >
                        {updatingDiscountBundleId === bundle.id ? '...' : 'تطبيق'}
                      </button>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem' }}>
                      {isCustomDiscount ? (
                        <>
                          <span style={{ color: '#8a6d1a', fontWeight: 700 }}>مخصصة</span>
                          <button
                            type="button"
                            disabled={updatingDiscountBundleId === bundle.id}
                            onClick={() => handleApplySingleBundleDiscount(bundle.id, null)}
                            style={{
                              backgroundColor: 'white',
                              color: '#555',
                              border: '1px solid #d0d0d0',
                              borderRadius: '6px',
                              padding: '3px 8px',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            استعادة العام ({config.default_bundle_discount_percent}%)
                          </button>
                        </>
                      ) : (
                        <span style={{ color: '#666' }}>نسبة عامة</span>
                      )}
                    </div>
                  </div>

                  {/* Per-Bundle Free Shipping Control */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '8px',
                      backgroundColor: effectiveFreeShipping ? '#e8f8f5' : '#f8f8f8',
                      border: `1px solid ${effectiveFreeShipping ? '#a3e4d7' : '#e4e4e4'}`,
                      padding: '8px 10px',
                      borderRadius: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontWeight: 700,
                          color: effectiveFreeShipping ? '#1e8449' : '#555',
                        }}
                      >
                        {effectiveFreeShipping ? '🚚 شحن مجاني' : '📦 شحن عادي'}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: isCustomFreeShipping ? '#8a6d1a' : '#666', fontWeight: isCustomFreeShipping ? 700 : 400 }}>
                        ({isCustomFreeShipping ? 'مخصص' : 'عام'})
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        disabled={updatingFreeShippingBundleId === bundle.id}
                        onClick={() =>
                          handleUpdateSingleBundleFreeShipping(bundle.id, !effectiveFreeShipping)
                        }
                        style={{
                          backgroundColor: effectiveFreeShipping ? '#fff8e1' : '#1e8449',
                          color: effectiveFreeShipping ? '#795548' : 'white',
                          border: effectiveFreeShipping ? '1px solid #ffe082' : 'none',
                          borderRadius: '6px',
                          padding: '4px 10px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          cursor: updatingFreeShippingBundleId === bundle.id ? 'wait' : 'pointer',
                        }}
                      >
                        {updatingFreeShippingBundleId === bundle.id
                          ? '...'
                          : effectiveFreeShipping
                            ? 'تعيين شحن عادي'
                            : 'تفعيل شحن مجاني'}
                      </button>

                      {isCustomFreeShipping && (
                        <button
                          type="button"
                          disabled={updatingFreeShippingBundleId === bundle.id}
                          onClick={() => handleUpdateSingleBundleFreeShipping(bundle.id, null)}
                          style={{
                            backgroundColor: 'white',
                            color: '#555',
                            border: '1px solid #d0d0d0',
                            borderRadius: '6px',
                            padding: '3px 8px',
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          استعادة العام ({config.bundles_free_shipping_enabled ? 'مجاني' : 'عادي'})
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Homepage Display Order Bar for Visible Bundles */}
                  {!isHidden && visiblePos !== undefined && orderedVisibleIds.length > 1 && (
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '8px',
                        backgroundColor: homepageRank ? '#fffcf2' : '#f9f9f9',
                        border: `1px solid ${homepageRank ? 'rgba(190, 152, 55, 0.35)' : '#e6e6e6'}`,
                        padding: '7px 10px',
                        borderRadius: '8px',
                      }}
                    >
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: homepageRank ? '#7a5d17' : '#555' }}>
                        {homepageRank
                          ? `🏠 الترتيب بالرئيسية: #${homepageRank} من 6`
                          : `ترتيب العرض: #${visiblePos} (صفحة المجموعات)`}
                      </span>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <button
                          type="button"
                          title="تحريك للأعلى"
                          disabled={isSavingOrder || visiblePos <= 1}
                          onClick={() => handleMoveVisibleBundle(bundle.id, visiblePos - 2)}
                          style={{
                            padding: '3px 8px',
                            borderRadius: '6px',
                            border: '1px solid #d5d5d5',
                            backgroundColor: 'white',
                            cursor: visiblePos <= 1 || isSavingOrder ? 'not-allowed' : 'pointer',
                            opacity: visiblePos <= 1 ? 0.4 : 1,
                            fontWeight: 700,
                          }}
                        >
                          ▲
                        </button>
                        <button
                          type="button"
                          title="تحريك للأسفل"
                          disabled={isSavingOrder || visiblePos >= orderedVisibleIds.length}
                          onClick={() => handleMoveVisibleBundle(bundle.id, visiblePos)}
                          style={{
                            padding: '3px 8px',
                            borderRadius: '6px',
                            border: '1px solid #d5d5d5',
                            backgroundColor: 'white',
                            cursor: visiblePos >= orderedVisibleIds.length || isSavingOrder ? 'not-allowed' : 'pointer',
                            opacity: visiblePos >= orderedVisibleIds.length ? 0.4 : 1,
                            fontWeight: 700,
                          }}
                        >
                          ▼
                        </button>
                        <select
                          aria-label={`ترتيب المجموعة #${bundle.id}`}
                          value={visiblePos}
                          disabled={isSavingOrder}
                          onChange={(e) =>
                            handleMoveVisibleBundle(bundle.id, Number(e.target.value) - 1)
                          }
                          style={{
                            padding: '3px 6px',
                            borderRadius: '6px',
                            border: '1px solid #ccc',
                            backgroundColor: 'white',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            cursor: isSavingOrder ? 'wait' : 'pointer',
                          }}
                        >
                          {orderedVisibleIds.map((_, idx) => (
                            <option key={idx + 1} value={idx + 1}>
                              #{idx + 1} {idx < 6 ? '(رئيسية)' : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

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
          defaultDiscountPercent={config.default_bundle_discount_percent}
          defaultFreeShippingEnabled={config.bundles_free_shipping_enabled}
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
          defaultDiscountPercent={config.default_bundle_discount_percent}
          initialCustomDiscount={config.bundles[String(editingComponentsBundle.id)]?.discountPercent}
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
