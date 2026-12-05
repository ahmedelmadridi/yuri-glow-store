import type { Metadata } from 'next';
import { isSupportedLocale } from '@/lib/locale';
import { getPageMetadata } from '@/lib/seo';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return getPageMetadata('contact', isSupportedLocale(locale) ? locale : 'ar');
}

export default function ContactLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
