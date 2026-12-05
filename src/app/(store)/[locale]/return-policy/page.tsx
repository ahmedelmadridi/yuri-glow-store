import type { Metadata } from 'next';
import ReturnPolicyClient from './ReturnPolicyClient';
import { isSupportedLocale } from '@/lib/locale';
import { getPageMetadata } from '@/lib/seo';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return getPageMetadata('return-policy', isSupportedLocale(locale) ? locale : 'ar');
}

export default function ReturnPolicyPage() {
  return <ReturnPolicyClient />;
}
