import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { Analytics } from '@vercel/analytics/next';
import { GoogleAnalytics } from '@next/third-parties/google';
import { CartProvider } from '@/context/CartContext';
import { LanguageProvider } from '@/context/LanguageContext';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ViewCounter from '@/components/ViewCounter';
import WhatsAppButton from '@/components/WhatsAppButton';
import FacebookPixel from '@/components/FacebookPixel';
import TikTokPixel from '@/components/TikTokPixel';
import GoogleAdsTracking from '@/components/GoogleAdsTracking';
import { isSupportedLocale, type Locale } from '@/lib/locale';
import { getRootLayoutMetadata } from '@/lib/seo';
import { fontClassNames, getStoreThemeCssVars } from '@/lib/storeTheme';
import '@/app/globals.css';

export const revalidate = 3600;

export function generateStaticParams() {
  return [{ locale: 'ar' }, { locale: 'en' }];
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const validLocale: Locale = isSupportedLocale(locale) ? locale : 'ar';
  return getRootLayoutMetadata(validLocale);
}

export default async function StoreLocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) {
    notFound();
  }

  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  const cssVars = await getStoreThemeCssVars();

  return (
    <html lang={locale} dir={dir} suppressHydrationWarning style={cssVars}>
      <body className={fontClassNames}>
        <Suspense fallback={null}>
          <FacebookPixel />
          <TikTokPixel />
          <GoogleAdsTracking />
        </Suspense>
        <ViewCounter />
        <WhatsAppButton />
        <LanguageProvider initialLocale={locale} hasServerLocale={true}>
          <CartProvider>
            <Header />
            <main>{children}</main>
            <Footer />
          </CartProvider>
        </LanguageProvider>
        <Analytics />
        <GoogleAnalytics gaId="G-GHT70K89VB" />
      </body>
    </html>
  );
}
