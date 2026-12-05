import type { Metadata } from 'next';
import { getProducts } from '@/data/products';
import WishlistClient from './WishlistClient';
import { isSupportedLocale } from '@/lib/locale';
import { getPageMetadata } from '@/lib/seo';

export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return getPageMetadata('wishlist', isSupportedLocale(locale) ? locale : 'ar');
}

export default async function WishlistPage() {
  const products = await getProducts();

  return <WishlistClient allProducts={products} />;
}
