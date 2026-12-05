import type React from 'react';
import { Inter, Playfair_Display, Cairo } from 'next/font/google';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
export const playfair = Playfair_Display({ subsets: ['latin'], variable: '--font-playfair' });
export const cairo = Cairo({
  subsets: ['arabic'],
  weight: ['400', '600', '700'],
  variable: '--font-cairo',
});

export const fontClassNames = `${inter.variable} ${playfair.variable} ${cairo.variable}`;

export async function getStoreThemeCssVars(): Promise<React.CSSProperties> {
  const { data: settings } = await supabaseAdmin.from('store_settings').select('*');
  const colors =
    settings?.reduce((acc: Record<string, string>, s: { key: string; value: string }) => {
      acc[s.key] = s.value;
      return acc;
    }, {}) || {};

  return {
    '--color-primary': colors.color_primary || undefined,
    '--color-primary-dark': colors.color_primary_dark || undefined,
    '--color-bg': colors.color_bg || undefined,
    '--color-text': colors.color_text || undefined,
  } as React.CSSProperties;
}
