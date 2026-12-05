import type { Metadata } from 'next';
import PrivacyPolicyClient from './PrivacyPolicyClient';
import { isSupportedLocale } from '@/lib/locale';
import { getPageMetadata } from '@/lib/seo';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return getPageMetadata('privacy-policy', isSupportedLocale(locale) ? locale : 'ar');
}

export default function PrivacyPolicyPage() {
  return <PrivacyPolicyClient />;
}
