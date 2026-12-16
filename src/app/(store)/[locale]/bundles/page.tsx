import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import styles from '@/app/page.module.css';
import { getProducts } from '@/data/products';
import { fetchOffersConfig, getStorefrontBundleDiscountSummary } from '@/lib/offersConfig';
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
  const [offersConfig, bundles] = await Promise.all([
    fetchOffersConfig(supabase),
    getProducts(undefined, { onlyBundles: true }),
  ]);

  const showBundles = offersConfig.bundles_section_enabled && bundles.length > 0;
  const bundleDiscountSummary = getStorefrontBundleDiscountSummary(
    offersConfig,
    bundles.map((b) => b.id)
  );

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
            ? `🎁 Extra ${bundleDiscountSummary.labelEn} Bundle Discount`
            : `🎁 خصم إضافي ${bundleDiscountSummary.labelAr} على مجموعات العناية والروتين`}
        </span>
        <h1 className={styles.sectionTitle} style={{ marginBottom: '10px' }}>
          {isEn ? 'Curated Bundles & Routines' : 'مجموعات العناية والروتين'}
        </h1>
        <p style={{ color: 'var(--color-text-light)', maxWidth: '680px', margin: '0 auto 14px auto', lineHeight: 1.6 }}>
          {isEn
            ? `Complete Korean skincare & haircare routines curated by ingredient compatibility — already discounted ~${bundleDiscountSummary.labelEn} on top of current item prices.`
            : `مجموعات متكاملة للعناية بالبشرة والشعر متوافقة في المكونات، وبخصم إضافي ${bundleDiscountSummary.labelAr} عن أسعار القطع منفردة (مع شحن مجاني للطلبات من 3,000 ج.م).`}
        </p>
        <p style={{ color: '#8a6d1a', fontSize: '0.85rem', margin: 0 }}>
          {isEn
            ? 'Note: Coupon codes cannot be combined with bundle offers.'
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
