import type { Metadata, Viewport } from 'next';
import '@/app/globals.css';
import { fontClassNames, getStoreThemeCssVars } from '@/lib/storeTheme';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export const metadata: Metadata = {
  title: 'لوحة تحكم Yuri Glow',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cssVars = await getStoreThemeCssVars();

  return (
    <html lang="ar" dir="rtl" style={cssVars}>
      <body className={fontClassNames}>{children}</body>
    </html>
  );
}
