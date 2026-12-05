'use client';

import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';

export default function NotFound() {
  const { locale } = useLanguage();
  const isEn = locale === 'en';

  return (
    <div
      className="container"
      style={{
        padding: 'var(--spacing-3xl) var(--spacing-md)',
        textAlign: 'center',
        minHeight: '55vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 'var(--spacing-md)',
      }}
    >
      <h1 style={{ color: 'var(--color-primary-dark)', fontSize: '2rem', margin: 0 }}>
        {isEn ? 'Page Not Found' : 'الصفحة غير موجودة'}
      </h1>
      <p style={{ color: 'var(--color-text-light)', maxWidth: '460px' }}>
        {isEn
          ? 'Sorry, we could not find the page you were looking for.'
          : 'عذراً، لم نتمكن من العثور على الصفحة التي تبحث عنها.'}
      </p>
      <Link href="/products" className="btn-primary">
        {isEn ? 'Browse Products' : 'تصفحي المنتجات'}
      </Link>
    </div>
  );
}
