"use client";

import { useEffect } from 'react';
import Link from 'next/link';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import WishlistHeaderLink from './WishlistHeaderLink';
import AnnouncementBar from './AnnouncementBar';
import LanguageSwitcher from './LanguageSwitcher';
import { usePathname } from 'next/navigation';

export default function Header({ showBundlesNav = false }: { showBundlesNav?: boolean }) {
  const { totalItems } = useCart();
  const { t, isRTL } = useLanguage();
  const pathname = usePathname();

  useEffect(() => {
    // Reset any unwanted horizontal scroll offset caused by Android in-app browsers in RTL
    if (typeof window !== 'undefined' && window.scrollX !== 0) {
      window.scrollTo(0, window.scrollY);
    }
  }, [pathname]);

  if (pathname.startsWith('/admin')) {
    return null;
  }

  return (
    <header className="site-header" style={{ padding: 0 }}>
      <AnnouncementBar />
      <div className="container header-content" style={{ padding: 'var(--spacing-md)' }}>
        <Link href="/" className="logo">
          <img src="/logo.png" alt="Yuri Glow" style={{ maxHeight: '50px', width: 'auto', objectFit: 'contain' }} />
        </Link>
        <nav className="main-nav">
          <Link href="/">{t('nav.home')}</Link>
          <Link href="/products">{t('nav.products')}</Link>
          {showBundlesNav && (
            <Link href="/bundles" style={{ color: 'var(--color-primary-dark)', fontWeight: 700 }}>
              {t('nav.bundles')}
            </Link>
          )}
          <Link href="/track">{t('nav.track')}</Link>
          <Link href="/about">{t('nav.about')}</Link>
          <Link href="/contact">{t('nav.contact')}</Link>
        </nav>

        <div className="header-actions" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <LanguageSwitcher />
          <WishlistHeaderLink />
          <Link href="/cart" className="cart-btn" aria-label={t('nav.cart')}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="9" cy="21" r="1"></circle>
                <circle cx="20" cy="21" r="1"></circle>
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
              </svg>
              {totalItems > 0 && (
                <span style={{
                  position: 'absolute',
                  top: '-8px',
                  ...(isRTL ? { right: '-12px' } : { left: '16px' }),
                  backgroundColor: 'var(--color-primary)',
                  color: 'white',
                  borderRadius: '50%',
                  width: '20px',
                  height: '20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '12px',
                  fontWeight: 'bold'
                }}>
                  {totalItems}
                </span>
              )}
            </div>
          </Link>
        </div>
      </div>
    </header>
  );
}
