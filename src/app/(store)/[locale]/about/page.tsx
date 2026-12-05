import type { Metadata } from 'next';
import AboutClient from './AboutClient';
import { isSupportedLocale } from '@/lib/locale';
import { getPageMetadata } from '@/lib/seo';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return getPageMetadata('about', isSupportedLocale(locale) ? locale : 'ar');
}

export default function AboutPage() {
  return <AboutClient />;
}
