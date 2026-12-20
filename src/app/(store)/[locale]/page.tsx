import type { Metadata } from 'next';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import styles from '@/app/page.module.css';

// Mock data for featured products
import { getProducts } from '@/data/products';
import {
  fetchOffersConfig,
  getStorefrontBundleDiscountSummary,
  getStorefrontBundleFreeShippingSummary,
} from '@/lib/offersConfig';
import { supabase } from '@/lib/supabase';
import ProductCard from '@/components/ProductCard';
import SearchBar from '@/components/SearchBar';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import HeroSlider from '@/components/HeroSlider';
import TestimonialSlider from '@/components/TestimonialSlider';
import ShopByConcern from '@/components/ShopByConcern';
import LocalizedText from '@/components/LocalizedText';
import { isSupportedLocale } from '@/lib/locale';
import { buildHomeJsonLd, getPageMetadata } from '@/lib/seo';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return getPageMetadata('home', isSupportedLocale(locale) ? locale : 'ar');
}

export const revalidate = 3600; // Cache the home page for 1 hour

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) {
    notFound();
  }
  const jsonLdList = buildHomeJsonLd(locale);
  const [allSingleProducts, bundleProducts, offersConfig] = await Promise.all([
    getProducts(undefined, { includeBundles: false }),
    getProducts(undefined, { onlyBundles: true }),
    fetchOffersConfig(supabase),
  ]);
  const showBundlesSection =
    offersConfig.bundles_section_enabled && bundleProducts.length > 0;
  const visibleBundleIds = bundleProducts.map((b) => b.id);
  const bundleDiscountSummary = getStorefrontBundleDiscountSummary(
    offersConfig,
    visibleBundleIds
  );
  const bundleFreeShippingSummary = getStorefrontBundleFreeShippingSummary(
    offersConfig,
    visibleBundleIds
  );
  const inStockBundles = bundleProducts.filter(
    (p) => !(p.stock_quantity !== undefined && p.stock_quantity !== null && p.stock_quantity <= 0)
  );
  const featuredBundles = (inStockBundles.length > 0 ? inStockBundles : bundleProducts).slice(0, 6);

  const inStockProducts = allSingleProducts.filter(p => !(p.stock_quantity !== undefined && p.stock_quantity !== null && p.stock_quantity <= 0));
  let featuredProducts = inStockProducts.slice(0, 6);

  // Fetch real best sellers
  const { data: orderItems } = await supabaseAdmin
    .from('order_items')
    .select('product_id, quantity');

  if (orderItems && orderItems.length > 0) {
    const salesCount: Record<number, number> = {};
    orderItems.forEach(item => {
      salesCount[item.product_id] = (salesCount[item.product_id] || 0) + item.quantity;
    });
    
    const sortedProductIds = Object.entries(salesCount)
      .sort((a, b) => b[1] - a[1])
      .map(entry => Number(entry[0]));
      
    const realBestSellers = sortedProductIds
      .map(id => inStockProducts.find(p => p.id === id))
      .filter(Boolean) as typeof inStockProducts;
      
    if (realBestSellers.length > 0) {
      // Pad with other products if less than 6 best sellers exist
      featuredProducts = [...realBestSellers, ...inStockProducts]
        .filter((v, i, a) => a.findIndex(t => t.id === v.id) === i)
        .slice(0, 6);
    }
  }

  // Fetch hero banners
  let bannerImages = ['/hero.jpg']; // Default fallback
  const { data: banners, error: bannersError } = await supabaseAdmin
    .from('banners')
    .select('image_url')
    .order('sort_order', { ascending: true })
    .eq('is_active', true);
    
  if (!bannersError && banners && banners.length > 0) {
    bannerImages = banners.map(b => b.image_url);
  }

  // Fetch screenshot reviews
  const { data: testimonials } = await supabaseAdmin
    .from('screenshot_reviews')
    .select('id, image_url, sort_order')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  return (
    <>
      {jsonLdList.map((schema, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
      <section className={styles.heroFullWidth}>
        <HeroSlider images={bannerImages} />
      </section>

      <div className="container" style={{ marginTop: 'var(--spacing-md)' }}>
        <Suspense fallback={null}>
          <SearchBar />
        </Suspense>
      </div>

      <ShopByConcern />

      <section className={styles.section} style={{ paddingTop: 0 }}>
        <div className="container">
          <h2 className={styles.sectionTitle}>
            <LocalizedText path="home.bestSellers" fallback="الأكثر مبيعاً" />
          </h2>
          <div className={styles.productGrid}>
          {featuredProducts.slice(0, 6).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
          </div>
        </div>
      </section>

      {showBundlesSection && featuredBundles.length > 0 && (
        <section
          className={styles.section}
          style={{
            backgroundColor: '#fbf7ea',
            borderTop: '1px solid rgba(190, 152, 55, 0.25)',
            borderBottom: '1px solid rgba(190, 152, 55, 0.25)',
          }}
        >
          <div className="container">
            <div style={{ textAlign: 'center', marginBottom: 'var(--spacing-xl)' }}>
              <span
                style={{
                  display: 'inline-block',
                  backgroundColor: 'white',
                  color: 'var(--color-primary-dark)',
                  border: '1px solid rgba(190, 152, 55, 0.45)',
                  padding: '5px 14px',
                  borderRadius: '999px',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  marginBottom: '10px',
                }}
              >
                {locale === 'en'
                  ? bundleFreeShippingSummary.allFree
                    ? `🎁 Extra ${bundleDiscountSummary.labelEn} Discount + Free Shipping 🚚`
                    : bundleFreeShippingSummary.someFree
                      ? `🎁 Extra ${bundleDiscountSummary.labelEn} Discount + Free Shipping on Selected Sets 🚚`
                      : `🎁 Extra ${bundleDiscountSummary.labelEn} Bundle Discount`
                  : bundleFreeShippingSummary.allFree
                    ? `🎁 خصم إضافي ${bundleDiscountSummary.labelAr} + شحن مجاني 🚚`
                    : bundleFreeShippingSummary.someFree
                      ? `🎁 خصم إضافي ${bundleDiscountSummary.labelAr} + شحن مجاني على مجموعات مختارة 🚚`
                      : `🎁 خصم إضافي ${bundleDiscountSummary.labelAr} عن القطع منفردة`}
              </span>
              <h2 className={styles.sectionTitle} style={{ marginBottom: '8px' }}>
                {locale === 'en' ? 'Curated Bundles & Routines' : 'مجموعات العناية والروتين'}
              </h2>
              <p style={{ color: 'var(--color-text-light)', margin: 0 }}>
                {locale === 'en'
                  ? 'Complete skincare & haircare sets built for real results and extra savings.'
                  : 'مجموعات متكاملة متوافقة المكونات لتوفير أكبر ونتائج أسرع.'}
              </p>
            </div>
            <div className={styles.productGrid}>
              {featuredBundles.map((bundle) => (
                <ProductCard key={bundle.id} product={bundle} />
              ))}
            </div>
            <div style={{ textAlign: 'center', marginTop: 'var(--spacing-xl)' }}>
              <Link href="/bundles" className="btn-primary">
                {locale === 'en'
                  ? `View All Bundles & Routines (${bundleProducts.length})`
                  : `عرض جميع مجموعات العناية والروتين (${bundleProducts.length})`}
              </Link>
            </div>
          </div>
        </section>
      )}

      {testimonials && testimonials.length > 0 && (
        <section className={styles.section} style={{ backgroundColor: '#fcfbf4' }}>
          <div className="container" style={{ position: 'relative' }}>
            <h2 className={styles.sectionTitle}>
              <LocalizedText path="home.customerReviews" fallback="آراء عملائنا" />
            </h2>
            <TestimonialSlider testimonials={testimonials} />
          </div>
        </section>
      )}
    </>
  );
}
