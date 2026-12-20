import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import styles from '@/app/page.module.css';
import { getProducts } from '@/data/products';
import { getShippingSettings } from '@/app/actions/settings';
import {
  fetchOffersConfig,
  getStorefrontBundleDiscountSummary,
  getStorefrontBundleFreeShippingSummary,
} from '@/lib/offersConfig';
import { supabase } from '@/lib/supabase';
import BundlesGridClient from '@/components/BundlesGridClient';
import { isSupportedLocale } from '@/lib/locale';
import { getPageMetadata } from '@/lib/seo';

export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return getPageMetadata('bundles', isSupportedLocale(locale) ? locale : 'ar');
}

export default async function BundlesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) {
    notFound();
  }

  const isEn = locale === 'en';
  const [offersConfig, bundles, shippingRes] = await Promise.all([
    fetchOffersConfig(supabase),
    getProducts(undefined, { onlyBundles: true }),
    getShippingSettings(),
  ]);

  const showBundles = offersConfig.bundles_section_enabled && bundles.length > 0;
  const visibleBundleIds = bundles.map((b) => b.id);
  const bundleDiscountSummary = getStorefrontBundleDiscountSummary(
    offersConfig,
    visibleBundleIds
  );
  const bundleFreeShippingSummary = getStorefrontBundleFreeShippingSummary(
    offersConfig,
    visibleBundleIds
  );
  const shippingSettings = shippingRes.data;
  const formattedThreshold = shippingSettings.free_shipping_threshold.toLocaleString('en-US');

  return (
    <div className="container" style={{ padding: 'var(--spacing-3xl) var(--spacing-md)', minHeight: '65vh' }}>
      <div style={{ textAlign: 'center', marginBottom: 'var(--spacing-2xl)' }}>
        <span
          style={{
            display: 'inline-block',
            backgroundColor: '#fbf7ea',
            color: 'var(--color-primary-dark)',
            border: '1px solid rgba(190, 152, 55, 0.45)',
            padding: '6px 14px',
            borderRadius: '999px',
            fontWeight: 700,
            fontSize: '0.88rem',
            marginBottom: '12px',
          }}
        >
          {isEn
            ? bundleFreeShippingSummary.allFree
              ? `🎁 Extra ${bundleDiscountSummary.labelEn} Discount + Free Shipping 🚚`
              : bundleFreeShippingSummary.someFree
                ? `🎁 Extra ${bundleDiscountSummary.labelEn} Discount + Free Shipping on Selected Sets 🚚`
                : `🎁 Extra ${bundleDiscountSummary.labelEn} Bundle Discount`
            : bundleFreeShippingSummary.allFree
              ? `🎁 خصم إضافي ${bundleDiscountSummary.labelAr} + شحن مجاني على جميع المجموعات 🚚`
              : bundleFreeShippingSummary.someFree
                ? `🎁 خصم إضافي ${bundleDiscountSummary.labelAr} + شحن مجاني على مجموعات مختارة 🚚`
                : `🎁 خصم إضافي ${bundleDiscountSummary.labelAr} على مجموعات العناية والروتين`}
        </span>
        <h1 className={styles.sectionTitle} style={{ marginBottom: '10px' }}>
          {isEn ? 'Curated Bundles & Routines' : 'مجموعات العناية والروتين'}
        </h1>
        <p style={{ color: 'var(--color-text-light)', maxWidth: '680px', margin: '0 auto 14px auto', lineHeight: 1.6 }}>
          {isEn
            ? bundleFreeShippingSummary.allFree
              ? `Complete Korean skincare & haircare routines curated by ingredient compatibility — already discounted ~${bundleDiscountSummary.labelEn} on top of current item prices, with free shipping included.`
              : bundleFreeShippingSummary.someFree
                ? `Complete Korean skincare & haircare routines curated by ingredient compatibility — already discounted ~${bundleDiscountSummary.labelEn} on top of current item prices (plus free shipping on marked sets).`
                : `Complete Korean skincare & haircare routines curated by ingredient compatibility — already discounted ~${bundleDiscountSummary.labelEn} on top of current item prices.`
            : bundleFreeShippingSummary.allFree
              ? `مجموعات متكاملة للعناية بالبشرة والشعر متوافقة في المكونات، وبخصم إضافي ${bundleDiscountSummary.labelAr} عن أسعار القطع منفردة مع شحن مجاني.`
              : bundleFreeShippingSummary.someFree
                ? `مجموعات متكاملة للعناية بالبشرة والشعر متوافقة في المكونات، وبخصم إضافي ${bundleDiscountSummary.labelAr} عن أسعار القطع منفردة (وشحن مجاني على المجموعات المميزة بشارة الشحن المجاني).`
                : `مجموعات متكاملة للعناية بالبشرة والشعر متوافقة في المكونات، وبخصم إضافي ${bundleDiscountSummary.labelAr} عن أسعار القطع منفردة.`}
        </p>
        <p style={{ color: '#8a6d1a', fontSize: '0.85rem', margin: 0 }}>
          {isEn
            ? shippingSettings.free_shipping_enabled
              ? `Note: Coupon codes and free shipping over ${formattedThreshold} EGP apply to individual products only and exclude bundle offers.`
              : 'Note: Coupon codes cannot be combined with bundle offers.'
            : shippingSettings.free_shipping_enabled
              ? `ملاحظة: أكواد الخصم والشحن المجاني للطلبات فوق ${formattedThreshold} ج.م يطبقان على المنتجات الفردية فقط ولا يشملان عروض المجموعات.`
              : 'ملاحظة: أكواد الخصم غير سارية على عروض المجموعات لأنها مخفضة بالفعل.'}
        </p>
      </div>

      {!showBundles ? (
        <div
          style={{
            backgroundColor: 'white',
            borderRadius: 'var(--border-radius-lg)',
            padding: 'var(--spacing-3xl) var(--spacing-xl)',
            textAlign: 'center',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>✨</div>
          <h2 style={{ color: 'var(--color-primary-dark)', marginBottom: '8px' }}>
            {isEn ? 'No Bundle Offers Available Right Now' : 'لا توجد عروض مجموعات متاحة حالياً'}
          </h2>
          <p style={{ color: 'var(--color-text-light)', marginBottom: '20px' }}>
            {isEn
              ? 'Explore our full selection of authentic Korean skincare and haircare products.'
              : 'تصفحي جميع منتجاتنا الكورية الأصلية الفردية في قسم المنتجات.'}
          </p>
          <Link href="/products" className="btn-primary">
            {isEn ? 'Browse Products' : 'تصفح المنتجات'}
          </Link>
        </div>
      ) : (
        <BundlesGridClient bundles={bundles} />
      )}
    </div>
  );
}
