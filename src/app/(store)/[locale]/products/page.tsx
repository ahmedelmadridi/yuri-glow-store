import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import styles from '@/app/page.module.css';

import { getProducts } from '@/data/products';
import {
  fetchOffersConfig,
  getStorefrontBundleDiscountSummary,
  getStorefrontBundleFreeShippingSummary,
} from '@/lib/offersConfig';
import { supabase } from '@/lib/supabase';
import SearchBar from '@/components/SearchBar';
import SortableProductGrid from '@/components/SortableProductGrid';
import LocalizedText from '@/components/LocalizedText';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { Metadata } from 'next';
import { isSupportedLocale } from '@/lib/locale';
import { getPageMetadata } from '@/lib/seo';

export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return getPageMetadata('products', isSupportedLocale(locale) ? locale : 'ar');
}

export default async function ProductsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) {
    notFound();
  }
  const [products, visibleBundles, offersConfig] = await Promise.all([
    getProducts(undefined, { includeBundles: false }),
    getProducts(undefined, { onlyBundles: true }),
    fetchOffersConfig(supabase),
  ]);
  const showBundlesBanner = offersConfig.bundles_section_enabled && visibleBundles.length > 0;
  const visibleBundleIds = visibleBundles.map((b) => b.id);
  const bundleDiscountSummary = getStorefrontBundleDiscountSummary(
    offersConfig,
    visibleBundleIds
  );
  const bundleFreeShippingSummary = getStorefrontBundleFreeShippingSummary(
    offersConfig,
    visibleBundleIds
  );
  
  // Fetch ratings
  const { data: reviews } = await supabaseAdmin
    .from('product_reviews')
    .select('product_id, rating')
    .eq('is_approved', true);
    
  const productRatings: Record<number, number> = {};
  if (reviews && reviews.length > 0) {
    const sums: Record<number, { sum: number, count: number }> = {};
    reviews.forEach(r => {
      if (!sums[r.product_id]) sums[r.product_id] = { sum: 0, count: 0 };
      sums[r.product_id].sum += r.rating;
      sums[r.product_id].count += 1;
    });
    Object.keys(sums).forEach(id => {
      const numId = Number(id);
      productRatings[numId] = sums[numId].sum / sums[numId].count;
    });
  }

  // Fetch sales counts for best sellers sorting
  const { data: orderItems } = await supabaseAdmin
    .from('order_items')
    .select('product_id, quantity');

  const productSales: Record<number, number> = {};
  if (orderItems && orderItems.length > 0) {
    orderItems.forEach(item => {
      productSales[item.product_id] = (productSales[item.product_id] || 0) + item.quantity;
    });
  }

  return (
    <div className="container" style={{ padding: 'var(--spacing-3xl) var(--spacing-md)' }}>
      <h1 className={styles.sectionTitle}>
        <LocalizedText path="nav.products" fallback="منتجاتنا" />
      </h1>
      <p style={{ textAlign: 'center', marginBottom: 'var(--spacing-2xl)', color: 'var(--color-text-light)' }}>
        <LocalizedText path="home.exploreProducts" fallback="تصفحي مجموعتنا الكاملة من منتجات العناية بالبشرة الكورية الأصيلة" />
      </p>

      <Suspense fallback={null}>
        <SearchBar />
      </Suspense>

      {showBundlesBanner && (
        <div
          style={{
            backgroundColor: '#fbf7ea',
            border: '1px solid rgba(190, 152, 55, 0.45)',
            borderRadius: '12px',
            padding: '14px 20px',
            marginBottom: 'var(--spacing-xl)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div>
            <strong style={{ color: 'var(--color-primary-dark)', fontSize: '1.05rem' }}>
              {locale === 'en'
                ? `🎁 Looking for a full routine? Save an extra ${bundleDiscountSummary.labelEn}${bundleFreeShippingSummary.allFree ? ' + Free Shipping 🚚' : bundleFreeShippingSummary.someFree ? ' (+ Free Shipping on selected sets 🚚)' : ''} on ${visibleBundles.length} Bundles!`
                : `🎁 عايزة روتين كامل بسعر أوفر؟ خصم إضافي ${bundleDiscountSummary.labelAr}${bundleFreeShippingSummary.allFree ? ' + شحن مجاني 🚚' : bundleFreeShippingSummary.someFree ? ' (+ شحن مجاني على عروض مختارة 🚚)' : ''} في قسم مجموعات العناية والروتين (${visibleBundles.length} عروض)!`}
            </strong>
          </div>
          <Link href="/bundles" className="btn-primary" style={{ whiteSpace: 'nowrap' }}>
            {locale === 'en' ? 'Shop Bundles & Routines' : 'تصفحي مجموعات العناية والروتين'}
          </Link>
        </div>
      )}

      {products.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 'var(--spacing-3xl) 0', color: 'var(--color-text-light)' }}>
          <LocalizedText path="search.noResults" fallback="لا توجد منتجات مطابقة لبحثك." />
        </div>
      ) : (
        <Suspense fallback={null}>
          <SortableProductGrid
            products={products}
            productRatings={productRatings}
            productSales={productSales}
          />
        </Suspense>
      )}
    </div>
  );
}
