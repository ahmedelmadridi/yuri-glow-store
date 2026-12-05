'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import Script from 'next/script';
import { useEffect } from 'react';

// Set NEXT_PUBLIC_GOOGLE_ADS_ID in environment variables (starts with AW-)
const GOOGLE_ADS_ID = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID || '';
const isValidGoogleAdsId =
  GOOGLE_ADS_ID.startsWith('AW-') && !GOOGLE_ADS_ID.includes('YOUR_');

export default function GoogleAdsTracking() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!isValidGoogleAdsId) return;
    const win = window as Window & { gtag?: (...args: unknown[]) => void };
    if (typeof window !== 'undefined' && typeof win.gtag === 'function') {
      win.gtag('config', GOOGLE_ADS_ID, {
        page_path: pathname + (searchParams?.toString() ? `?${searchParams.toString()}` : ''),
      });
    }
  }, [pathname, searchParams]);

  if (!isValidGoogleAdsId) {
    return null;
  }

  return (
    <Script
      id="google-ads-config"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{
        __html: `
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('config', '${GOOGLE_ADS_ID}');
        `,
      }}
    />
  );
}
