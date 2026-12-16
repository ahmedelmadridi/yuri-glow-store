import { getBundleComponents, getProductById, getRelatedProducts, getProducts, getLocalizedProduct } from '@/data/products';
import { notFound } from 'next/navigation';
import { Metadata } from 'next';
import { supabase } from '@/lib/supabase';
import { getIdFromSlug, createProductSlug } from '@/utils/slug';
import ProductViewTracker from '@/components/ProductViewTracker';
import ProductDetailsClient from './ProductDetailsClient';
import { isSupportedLocale } from '@/lib/locale';
import { buildLocaleAlternates, buildProductJsonLd, getLocalizedUrl, toAbsoluteImageUrl } from '@/lib/seo';


export const revalidate = 3600; // Cache and revalidate every hour (ISR)

export async function generateStaticParams() {
  const products = await getProducts();
  return products.map((product) => ({
    slug: createProductSlug(product.name, product.id),
  }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const resolvedParams = await params;
  const locale = isSupportedLocale(resolvedParams.locale) ? resolvedParams.locale : 'ar';
  const id = getIdFromSlug(decodeURIComponent(resolvedParams.slug));
  const rawProduct = await getProductById(id);

  if (!rawProduct) {
    return {
      title: locale === 'en' ? 'Product Not Found' : 'المنتج غير موجود',
    };
  }

  const product = getLocalizedProduct(rawProduct, locale);
  const description = product.description.substring(0, 160) + '...';
  const productSlug = createProductSlug(rawProduct.name, rawProduct.id);
  const ogImage = toAbsoluteImageUrl(rawProduct.image);

  return {
    title: product.name,
    description,
    openGraph: {
      title: product.name,
      description,
      url: getLocalizedUrl(locale, `/products/${productSlug}`),
      locale: locale === 'en' ? 'en_US' : 'ar_EG',
      images: [
        {
          url: ogImage,
          width: 800,
          height: 800,
          alt: product.name,
        },
      ],
      type: 'article',
    },
    twitter: {
      card: 'summary_large_image',
      title: product.name,
      description,
      images: [ogImage],
    },
    alternates: buildLocaleAlternates(locale, `/products/${productSlug}`),
  };
}

export default async function ProductDetails({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const resolvedParams = await params;
  if (!isSupportedLocale(resolvedParams.locale)) {
    notFound();
  }
  const locale = resolvedParams.locale;
  const id = getIdFromSlug(decodeURIComponent(resolvedParams.slug));
  const product = await getProductById(id);

  if (!product) {
    notFound();
  }

  // Fetch related products and bundle components (if applicable)
  const [relatedProducts, bundleComponents] = await Promise.all([
    getRelatedProducts(product.category, product.id),
    product.is_bundle && product.bundle_component_ids?.length
      ? getBundleComponents(product.bundle_component_ids)
      : Promise.resolve([]),
  ]);

  // Fetch approved reviews
  const { data: reviews } = await supabase
    .from('product_reviews')
    .select('*')
    .eq('product_id', product.id)
    .order('created_at', { ascending: false });

  // Calculate discount percentage automatically
  let calculatedDiscount = product.discount_percentage;
  if (!calculatedDiscount && product.original_price && product.original_price > product.price) {
    calculatedDiscount = Math.round(((product.original_price - product.price) / product.original_price) * 100);
  }

  const productSlug = createProductSlug(product.name, product.id);
  const jsonLd = buildProductJsonLd(product, reviews || [], locale, productSlug);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProductViewTracker productId={product.id} productName={product.name} price={product.price} />
      <ProductDetailsClient
        product={product}
        relatedProducts={relatedProducts}
        bundleComponents={bundleComponents}
        reviews={reviews || []}
        calculatedDiscount={calculatedDiscount}
      />
    </>
  );
}

