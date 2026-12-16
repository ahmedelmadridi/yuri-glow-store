import type { MetadataRoute } from 'next';
import { getProducts } from '@/data/products';
import { fetchOffersConfig } from '@/lib/offersConfig';
import { supabase } from '@/lib/supabase';
import { createProductSlug } from '@/utils/slug';
import { getLocaleLanguageLinks, getLocalizedUrl, toAbsoluteImageUrl } from '@/lib/seo';

type ChangeFrequency = NonNullable<MetadataRoute.Sitemap[number]['changeFrequency']>;

function createBilingualEntries(
  path: string,
  options: {
    lastModified: Date;
    changeFrequency: ChangeFrequency;
    priority: number;
    images?: string[];
  }
): MetadataRoute.Sitemap {
  const languages = getLocaleLanguageLinks(path);

  return (['ar', 'en'] as const).map((locale) => ({
    url: getLocalizedUrl(locale, path),
    lastModified: options.lastModified,
    changeFrequency: options.changeFrequency,
    priority: options.priority,
    alternates: { languages },
    ...(options.images ? { images: options.images } : {}),
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, offersConfig, bundles] = await Promise.all([
    getProducts(),
    fetchOffersConfig(supabase),
    getProducts(undefined, { onlyBundles: true }),
  ]);
  const now = new Date();
  const hasVisibleBundles = offersConfig.bundles_section_enabled && bundles.length > 0;

  const staticPages: Array<{
    path: string;
    changeFrequency: ChangeFrequency;
    priority: number;
  }> = [
    { path: '/', changeFrequency: 'daily', priority: 1 },
    { path: '/products', changeFrequency: 'daily', priority: 0.9 },
    ...(hasVisibleBundles ? [{ path: '/bundles', changeFrequency: 'daily' as ChangeFrequency, priority: 0.9 }] : []),
    { path: '/about', changeFrequency: 'monthly', priority: 0.5 },
    { path: '/contact', changeFrequency: 'monthly', priority: 0.5 },
    { path: '/return-policy', changeFrequency: 'monthly', priority: 0.3 },
    { path: '/privacy-policy', changeFrequency: 'monthly', priority: 0.3 },
  ];

  const staticEntries = staticPages.flatMap((page) =>
    createBilingualEntries(page.path, {
      lastModified: now,
      changeFrequency: page.changeFrequency,
      priority: page.priority,
    })
  );

  const productEntries = products.flatMap((product) =>
    createBilingualEntries(`/products/${createProductSlug(product.name, product.id)}`, {
      lastModified: product.created_at ? new Date(product.created_at) : now,
      changeFrequency: 'weekly',
      priority: 0.9,
      images: product.image ? [toAbsoluteImageUrl(product.image)] : undefined,
    })
  );

  return [...staticEntries, ...productEntries];
}
