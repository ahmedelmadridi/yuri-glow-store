"use client";

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Product, getLocalizedProduct } from '@/data/products';
import { useCart } from '@/context/CartContext';
import { useLanguage } from '@/context/LanguageContext';
import { localizeStorePath } from '@/lib/locale';
import { formatPrice } from '@/utils/format';
import styles from './ProductCard.module.css';
import WishlistButton from './WishlistButton';
import { createProductSlug } from '@/utils/slug';

interface ProductCardProps {
  product: Product;
}

export default function ProductCard({ product: rawProduct }: ProductCardProps) {
  const { addToCart, startExpressCheckout } = useCart();
  const { t, locale } = useLanguage();
  const router = useRouter();
  const [justAdded, setJustAdded] = useState(false);
  const product = getLocalizedProduct(rawProduct, locale);

  // Calculate discount percentage automatically
  let calculatedDiscount = product.discount_percentage;
  if (!calculatedDiscount && product.original_price && product.original_price > product.price) {
    calculatedDiscount = Math.round(((product.original_price - product.price) / product.original_price) * 100);
  }

  const isOutOfStock =
    product.stock_quantity !== undefined &&
    product.stock_quantity !== null &&
    product.stock_quantity <= 0;

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isOutOfStock) return;
    addToCart(rawProduct, 1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1800);
  };

  const handleQuickBuy = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isOutOfStock) return;
    startExpressCheckout(rawProduct, 1);
    router.push(localizeStorePath(locale, '/checkout?mode=express'));
  };

  return (
    <div className={`${styles.productCard} ${isOutOfStock ? styles.outOfStockCard : ''}`}>
      <Link href={`/products/${createProductSlug(rawProduct.name, product.id)}`} className={styles.productImageWrapper}>
        <img src={product.image} alt={product.name} className={`${styles.productImage} ${isOutOfStock ? styles.dimmedImage : ''}`} />

        {isOutOfStock ? (
          <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', backgroundColor: 'rgba(0,0,0,0.7)', color: 'white', padding: '8px 16px', borderRadius: '4px', fontWeight: 'bold', fontSize: '1.2rem', zIndex: 10, whiteSpace: 'nowrap' }}>
            {t('common.outOfStock')}
          </div>
        ) : calculatedDiscount && calculatedDiscount > 0 ? (
          <div className={styles.discountBadge}>
            {locale === 'en' ? `${calculatedDiscount}% OFF` : `خصم ${calculatedDiscount}%`}
          </div>
        ) : null}

        <div onClick={(e) => e.preventDefault()} style={{ position: 'absolute', top: '10px', insetInlineEnd: '10px', zIndex: 10 }}>
          <WishlistButton productId={product.id} />
        </div>
        {rawProduct.is_bundle && (
          <div
            style={{
              position: 'absolute',
              bottom: '10px',
              insetInlineStart: '10px',
              backgroundColor: 'rgba(43, 48, 36, 0.88)',
              color: '#FDFCF0',
              padding: '4px 10px',
              borderRadius: '999px',
              fontSize: '0.75rem',
              fontWeight: 700,
              zIndex: 9,
              border: '1px solid rgba(190, 152, 55, 0.65)',
            }}
          >
            {locale === 'en' ? 'Bundle Offer 🎁' : 'مجموعة توفير 🎁'}
          </div>
        )}
        {rawProduct.is_bundle && rawProduct.bundle_free_shipping && (
          <div
            style={{
              position: 'absolute',
              bottom: '10px',
              insetInlineEnd: '10px',
              backgroundColor: 'rgba(30, 132, 73, 0.92)',
              color: '#FFFFFF',
              padding: '4px 10px',
              borderRadius: '999px',
              fontSize: '0.74rem',
              fontWeight: 700,
              zIndex: 9,
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.16)',
            }}
          >
            {locale === 'en' ? 'Free Shipping 🚚' : 'شحن مجاني 🚚'}
          </div>
        )}
      </Link>
      <div className={styles.productInfo}>
        <div className={styles.productCategory}>{product.category}</div>
        <Link href={`/products/${createProductSlug(rawProduct.name, product.id)}`}>
          <h3 className={styles.productName}>{product.name}</h3>
        </Link>
        <div className={styles.productBottom}>
          <div className={styles.priceContainer}>
            <span className={styles.productPrice}>{formatPrice(product.price, locale)}</span>
            {product.original_price && (
              <span className={styles.originalPrice}>{formatPrice(product.original_price, locale)}</span>
            )}
          </div>
          <div className={styles.actionsContainer}>
            <Link href={`/products/${createProductSlug(rawProduct.name, product.id)}`} className={styles.detailsBtn}>
              {locale === 'en' ? 'Details' : 'التفاصيل'}
            </Link>
            <button
              type="button"
              onClick={handleAddToCart}
              className={`${styles.addToCartBtn} ${justAdded ? styles.addToCartBtnAdded : ''}`}
              aria-label={t('product.addToCart')}
              title={justAdded ? t('product.addedToCart') : t('product.addToCart')}
              disabled={isOutOfStock}
              style={{ opacity: isOutOfStock ? 0.5 : 1, cursor: isOutOfStock ? 'not-allowed' : 'pointer' }}
            >
              {justAdded ? (
                <span style={{ fontWeight: 800, fontSize: '1rem' }}>✓</span>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="9" cy="21" r="1"></circle>
                  <circle cx="20" cy="21" r="1"></circle>
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                </svg>
              )}
            </button>
          </div>
          {!isOutOfStock && (
            <button
              type="button"
              onClick={handleQuickBuy}
              className={styles.quickBuyBtn}
            >
              {t('product.buyNow')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
