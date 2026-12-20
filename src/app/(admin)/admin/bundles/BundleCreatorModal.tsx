'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Product } from '@/data/products';
import {
  calculateBundlePricingSummary,
  type OffersConfig,
} from '@/lib/offersConfig';
import { createBundleOffer } from '@/app/actions/offers';
import { translateProductFields } from '@/app/actions/translate';
import { uploadCompressedProductImage } from '@/utils/productImageUpload';
import { formatPrice } from '@/utils/format';
import BundleComponentPicker from './BundleComponentPicker';

interface BundleCreatorModalProps {
  availableProducts: Product[];
  defaultDiscountPercent?: number;
  defaultFreeShippingEnabled?: boolean;
  onClose: () => void;
  onCreated: (bundle: Product, nextConfig: OffersConfig) => void;
}

export default function BundleCreatorModal({
  availableProducts,
  defaultDiscountPercent = 5,
  defaultFreeShippingEnabled = false,
  onClose,
  onCreated,
}: BundleCreatorModalProps) {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [features, setFeatures] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [usageInstructions, setUsageInstructions] = useState('');

  const [nameEn, setNameEn] = useState('');
  const [descEn, setDescEn] = useState('');
  const [featuresEn, setFeaturesEn] = useState('');
  const [ingredientsEn, setIngredientsEn] = useState('');
  const [usageEn, setUsageEn] = useState('');

  const [discountPercentStr, setDiscountPercentStr] = useState(() =>
    String(defaultDiscountPercent)
  );
  const [priceStr, setPriceStr] = useState('');
  const [originalPriceStr, setOriginalPriceStr] = useState('');
  const [costPriceStr, setCostPriceStr] = useState('');
  const [isAutoPricing, setIsAutoPricing] = useState(true);

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState('');
  const [useFirstComponentImage, setUseFirstComponentImage] = useState(false);
  const [galleryFiles, setGalleryFiles] = useState<File[]>([]);
  const [freeShippingMode, setFreeShippingMode] = useState<'default' | 'free' | 'paid'>('default');
  const [startHidden, setStartHidden] = useState(true);

  const [isTranslating, setIsTranslating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const productById = useMemo(
    () => new Map(availableProducts.map((p) => [p.id, p])),
    [availableProducts]
  );

  const selectedProducts = useMemo(
    () => selectedIds.map((id) => productById.get(id)).filter(Boolean) as Product[],
    [selectedIds, productById]
  );

  const parsedDiscountPct = (() => {
    const num = Number(discountPercentStr);
    if (!Number.isFinite(num) || num < 0 || num > 90) return defaultDiscountPercent;
    return Math.round(num * 10) / 10;
  })();

  const summary = useMemo(
    () => calculateBundlePricingSummary(selectedProducts, parsedDiscountPct / 100),
    [selectedProducts, parsedDiscountPct]
  );

  useEffect(() => {
    if (!imageFile) {
      setImagePreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setImagePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const handleComponentsChange = (nextIds: number[]) => {
    setSelectedIds(nextIds);
    const nextProducts = nextIds.map((id) => productById.get(id)).filter(Boolean) as Product[];
    const nextSummary = calculateBundlePricingSummary(nextProducts, parsedDiscountPct / 100);

    if (!category && nextProducts[0]?.category) {
      setCategory(nextProducts[0].category);
    }

    if (isAutoPricing) {
      setPriceStr(nextSummary.discountedPrice > 0 ? String(nextSummary.discountedPrice) : '');
      setOriginalPriceStr(nextSummary.originalPrice > 0 ? String(nextSummary.originalPrice) : '');
      setCostPriceStr(nextProducts.length > 0 ? String(nextSummary.totalCost) : '');
    }
  };

  const handleDiscountChange = (val: string) => {
    setDiscountPercentStr(val);
    const num = Number(val);
    const effective =
      val !== '' && Number.isFinite(num) && num >= 0 && num <= 90
        ? Math.round(num * 10) / 10
        : defaultDiscountPercent;
    if (isAutoPricing && selectedProducts.length > 0) {
      const nextSummary = calculateBundlePricingSummary(selectedProducts, effective / 100);
      setPriceStr(nextSummary.discountedPrice > 0 ? String(nextSummary.discountedPrice) : '');
    }
  };

  const applyAutoPricing = () => {
    setIsAutoPricing(true);
    setPriceStr(summary.discountedPrice > 0 ? String(summary.discountedPrice) : '');
    setOriginalPriceStr(summary.originalPrice > 0 ? String(summary.originalPrice) : '');
    setCostPriceStr(selectedProducts.length > 0 ? String(summary.totalCost) : '');
  };

  const handleGenerateDescription = () => {
    if (selectedProducts.length === 0) return;
    const lines = selectedProducts.map(
      (p, idx) => `${idx + 1}. ${p.name} (${formatPrice(p.price)})`
    );
    setDescription(
      `مجموعة متكاملة تجمع ${selectedProducts.length} منتجات مختارة بعناية بخصم توفير إضافي:\n${lines.join('\n')}`
    );
  };

  const handleAutoTranslate = async () => {
    if (!name.trim() && !description.trim()) {
      setErrorMsg('يرجى إدخال اسم ووصف الباندل بالعربية أولاً.');
      return;
    }
    setIsTranslating(true);
    setErrorMsg('');
    try {
      const res = await translateProductFields({
        name,
        category,
        description,
        features,
        ingredients,
        usage_instructions: usageInstructions,
      });
      setNameEn(res.name_en || name);
      setDescEn(res.description_en || '');
      setFeaturesEn(res.features_en || '');
      setIngredientsEn(res.ingredients_en || '');
      setUsageEn(res.usage_instructions_en || '');
    } catch (err: any) {
      setErrorMsg('حدث خطأ أثناء الترجمة: ' + err.message);
    } finally {
      setIsTranslating(false);
    }
  };

  const numericPrice = Number(priceStr) || 0;
  const numericCost = Number(costPriceStr) || 0;
  const numericProfit = numericPrice - numericCost;
  const isPriceMultipleOfFive = numericPrice > 0 && numericPrice % 5 === 0;
  const fallbackFirstImage = selectedProducts[0]?.image || '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (selectedIds.length === 0) {
      setErrorMsg('يرجى اختيار المنتجات المكونة للباندل أولاً.');
      return;
    }
    if (!name.trim() || !category.trim() || !description.trim()) {
      setErrorMsg('يرجى تعبئة الاسم والتصنيف والوصف بالعربية.');
      return;
    }
    if (!numericPrice || numericPrice <= 0) {
      setErrorMsg('يرجى إدخال سعر بيع صحيح أكبر من صفر.');
      return;
    }
    if (!imageFile && !(useFirstComponentImage && fallbackFirstImage)) {
      setErrorMsg('يرجى رفع صورة للباندل أو تفعيل استخدام صورة المنتج الأول مؤقتاً.');
      return;
    }

    setIsSubmitting(true);
    try {
      let imageUrl = '';
      if (imageFile) {
        imageUrl = await uploadCompressedProductImage(imageFile, 'bundle');
      } else if (useFirstComponentImage && fallbackFirstImage) {
        imageUrl = fallbackFirstImage;
      }

      const galleryUrls: string[] = [];
      for (const gFile of galleryFiles) {
        if (gFile.size > 0) {
          galleryUrls.push(await uploadCompressedProductImage(gFile, 'bundle_gallery'));
        }
      }

      const res = await createBundleOffer({
        name: name.trim(),
        name_en: nameEn.trim() || null,
        category: category.trim(),
        price: Math.round(numericPrice),
        original_price: originalPriceStr ? Math.round(Number(originalPriceStr)) : null,
        cost_price: Math.max(0, Math.round(numericCost)),
        description: description.trim(),
        description_en: descEn.trim() || null,
        features: features.trim() || null,
        features_en: featuresEn.trim() || null,
        ingredients: ingredients.trim() || null,
        ingredients_en: ingredientsEn.trim() || null,
        usage_instructions: usageInstructions.trim() || null,
        usage_instructions_en: usageEn.trim() || null,
        image: imageUrl,
        gallery_images: galleryUrls.length > 0 ? galleryUrls : null,
        componentIds: selectedIds,
        discountPercent: parsedDiscountPct,
        freeShipping:
          freeShippingMode === 'default'
            ? null
            : freeShippingMode === 'free',
        startHidden,
      });

      if (!res.success || !res.bundle || !res.config) {
        throw new Error(res.error || 'تعذر إنشاء الباندل.');
      }

      onCreated(res.bundle, res.config);
    } catch (err: any) {
      setErrorMsg(err.message || 'حدث خطأ غير متوقع أثناء الحفظ.');
    } finally {
      setIsSubmitting(false);
    }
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
          maxWidth: '820px',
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
            <h2 style={{ margin: 0, color: 'var(--color-primary-dark)', fontSize: '1.2rem' }}>
              + إضافة باندل / روتين جديد 🎁
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#666' }}>
              يتم ربط المخزون تلقائياً بالمكونات المختارة، وحساب الخصم ({parsedDiscountPct}%) مقرباً لأقرب 0 أو 5، واستثناء الباندل من الكوبونات.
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

        <form
          onSubmit={handleSubmit}
          style={{
            overflowY: 'auto',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          {errorMsg && (
            <div style={{ backgroundColor: '#ffebee', color: '#c62828', padding: '12px', borderRadius: '8px', fontWeight: 600 }}>
              {errorMsg}
            </div>
          )}

          {/* 1. Component Selector */}
          <div>
            <h3 style={{ margin: '0 0 8px', fontSize: '1rem' }}>1) اختر المنتجات المكونة للباندل *</h3>
            <BundleComponentPicker
              availableProducts={availableProducts}
              selectedIds={selectedIds}
              onChange={handleComponentsChange}
            />
          </div>

          {/* 2. Live Pricing & Stock Box */}
          <div
            style={{
              backgroundColor: '#f7f9f5',
              border: '1px solid #d7e6cf',
              borderRadius: '10px',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <strong style={{ color: '#1b5e20' }}>2) التسعير والحساب التلقائي</strong>
              <button
                type="button"
                onClick={applyAutoPricing}
                disabled={selectedProducts.length === 0}
                style={{
                  backgroundColor: '#e8f5e9',
                  color: '#1b5e20',
                  border: '1px solid #a5d6a7',
                  borderRadius: '6px',
                  padding: '6px 10px',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: selectedProducts.length === 0 ? 'not-allowed' : 'pointer',
                }}
              >
                إعادة ضبط (-{parsedDiscountPct}% لأقرب 0/5)
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '4px' }}>
                  نسبة الخصم (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={90}
                  step="0.5"
                  value={discountPercentStr}
                  onChange={(e) => handleDiscountChange(e.target.value)}
                  style={{ width: '100%', padding: '9px', borderRadius: '6px', border: '1px solid #ccc' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '4px' }}>
                  سعر الباندل (بعد الخصم) *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={priceStr}
                  onChange={(e) => {
                    setIsAutoPricing(false);
                    setPriceStr(e.target.value);
                  }}
                  style={{ width: '100%', padding: '9px', borderRadius: '6px', border: '1px solid #ccc' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '4px' }}>
                  مجموع الأسعار الفردية (قبل الخصم)
                </label>
                <input
                  type="number"
                  min={1}
                  value={originalPriceStr}
                  onChange={(e) => {
                    setIsAutoPricing(false);
                    setOriginalPriceStr(e.target.value);
                  }}
                  style={{ width: '100%', padding: '9px', borderRadius: '6px', border: '1px solid #ccc' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '4px' }}>
                  التكلفة الإجمالية
                </label>
                <input
                  type="number"
                  min={0}
                  value={costPriceStr}
                  onChange={(e) => {
                    setIsAutoPricing(false);
                    setCostPriceStr(e.target.value);
                  }}
                  style={{ width: '100%', padding: '9px', borderRadius: '6px', border: '1px solid #ccc' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '0.86rem' }}>
              <span>
                المخزون الفعلي المحسوب:{' '}
                <strong style={{ color: summary.effectiveStock <= 0 ? '#c62828' : '#1b5e20' }}>
                  {summary.effectiveStock}
                </strong>
              </span>
              <span>
                صافي الربح:{' '}
                <strong style={{ color: numericProfit > 0 ? '#2e7d32' : '#c62828' }}>
                  {formatPrice(numericProfit)}
                </strong>
              </span>
              {numericPrice > 0 && !isPriceMultipleOfFive && (
                <span style={{ color: '#e65100', fontWeight: 700 }}>
                  تنبيه: الرقم الفردي للسعر لا ينتهي بـ 0 أو 5
                </span>
              )}
              {numericPrice > 0 && numericProfit <= 0 && (
                <span style={{ color: '#c62828', fontWeight: 700 }}>
                  ⚠️ السعر أقل من أو يساوي التكلفة!
                </span>
              )}
            </div>
          </div>

          {/* 3. Name, Category & Image */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: 700, fontSize: '0.9rem' }}>
                اسم الباندل (بالعربية) *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: روتين النضارة والترطيب..."
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--color-border)' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: 700, fontSize: '0.9rem' }}>
                التصنيف *
              </label>
              <select
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--color-border)', backgroundColor: 'white' }}
              >
                <option value="">اختر التصنيف...</option>
                <option value="العناية بالبشرة">العناية بالبشرة (Skincare)</option>
                <option value="العناية بالشعر">العناية بالشعر (Haircare)</option>
                <option value="مكياج">مكياج (Makeup)</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', alignItems: 'start' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: 700, fontSize: '0.9rem' }}>
                الصورة الرئيسية للباندل *
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  setImageFile(file);
                  if (file) setUseFirstComponentImage(false);
                }}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid var(--color-border)' }}
              />
              {fallbackFirstImage && !imageFile && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '8px', fontSize: '0.84rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={useFirstComponentImage}
                    onChange={(e) => setUseFirstComponentImage(e.target.checked)}
                  />
                  استخدام صورة المنتج الأول مؤقتاً للمسودة
                </label>
              )}
              {(imagePreviewUrl || (useFirstComponentImage && fallbackFirstImage)) && (
                <img
                  src={imagePreviewUrl || fallbackFirstImage}
                  alt="معاينة الباندل"
                  style={{ marginTop: '8px', width: '90px', height: '90px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #eee' }}
                />
              )}
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: 700, fontSize: '0.9rem' }}>
                صور إضافية (اختياري)
              </label>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => setGalleryFiles(Array.from(e.target.files || []))}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid var(--color-border)' }}
              />
            </div>
          </div>

          {/* Description & Auto-fill */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', gap: '8px' }}>
              <label style={{ fontWeight: 700, fontSize: '0.9rem' }}>وصف الباندل (بالعربية) *</label>
              <button
                type="button"
                onClick={handleGenerateDescription}
                disabled={selectedProducts.length === 0}
                style={{
                  backgroundColor: '#f3f3f3',
                  border: '1px solid #ddd',
                  borderRadius: '6px',
                  padding: '4px 10px',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: selectedProducts.length === 0 ? 'not-allowed' : 'pointer',
                }}
              >
                توليد وصف من المكونات
              </button>
            </div>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="وصف الروتين والمنتجات المضمنة وفوائده..."
              style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--color-border)' }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: 700, fontSize: '0.86rem' }}>المميزات (اختياري)</label>
              <textarea
                rows={2}
                value={features}
                onChange={(e) => setFeatures(e.target.value)}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid var(--color-border)' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: 700, fontSize: '0.86rem' }}>المكونات الفعالة (اختياري)</label>
              <textarea
                rows={2}
                value={ingredients}
                onChange={(e) => setIngredients(e.target.value)}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid var(--color-border)' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: 700, fontSize: '0.86rem' }}>طريقة الاستخدام (اختياري)</label>
              <textarea
                rows={2}
                value={usageInstructions}
                onChange={(e) => setUsageInstructions(e.target.value)}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid var(--color-border)' }}
              />
            </div>
          </div>

          {/* English section */}
          <div style={{ backgroundColor: '#fafafa', border: '1px solid #e5e5e5', borderRadius: '10px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <strong style={{ fontSize: '0.9rem' }}>🇬🇧 الترجمة الإنجليزية (اختياري — يُترجم تلقائياً عند الحفظ لو تُرك فارغاً)</strong>
              <button
                type="button"
                onClick={handleAutoTranslate}
                disabled={isTranslating}
                style={{
                  backgroundColor: 'var(--color-primary-dark)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '6px 12px',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: isTranslating ? 'wait' : 'pointer',
                }}
              >
                {isTranslating ? 'جاري الترجمة...' : '✨ ترجمة للإنجليزية الآن'}
              </button>
            </div>
            <input
              type="text"
              dir="ltr"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="Bundle Name (English)"
              style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #ccc' }}
            />
            <textarea
              dir="ltr"
              rows={2}
              value={descEn}
              onChange={(e) => setDescEn(e.target.value)}
              placeholder="Bundle Description (English)"
              style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #ccc' }}
            />
          </div>

          {/* Free Shipping Option + Hidden toggle + Submit */}
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: 700, fontSize: '0.9rem' }}>
              🚚 إعداد الشحن لهذا الباندل
            </label>
            <select
              value={freeShippingMode}
              onChange={(e) => setFreeShippingMode(e.target.value as 'default' | 'free' | 'paid')}
              style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--color-border)', backgroundColor: 'white' }}
            >
              <option value="default">
                تبع الإعداد العام للباندلز ({defaultFreeShippingEnabled ? 'شحن مجاني حالياً' : 'شحن عادي حالياً'})
              </option>
              <option value="free">شحن مجاني مخصص لهذا الباندل 🚚</option>
              <option value="paid">شحن عادي مخصص (حسب المحافظة)</option>
            </select>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '0.92rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={startHidden}
              onChange={(e) => setStartHidden(e.target.checked)}
            />
            حفظ الباندل مخفياً للمراجعة قبل ظهوره للعملاء
          </label>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', paddingTop: '6px' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              style={{
                backgroundColor: '#f1f1f1',
                border: 'none',
                borderRadius: '8px',
                padding: '10px 18px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                backgroundColor: 'var(--color-primary)',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                padding: '10px 22px',
                fontWeight: 700,
                cursor: isSubmitting ? 'wait' : 'pointer',
                opacity: isSubmitting ? 0.75 : 1,
              }}
            >
              {isSubmitting ? 'جاري الحفظ...' : 'حفظ وإضافة الباندل'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
