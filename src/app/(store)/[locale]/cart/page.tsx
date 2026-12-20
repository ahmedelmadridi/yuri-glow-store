"use client";

import { useEffect } from 'react';
import { useCart } from '@/context/CartContext';
import { useLanguage } from '@/context/LanguageContext';
import { getLocalizedProduct } from '@/data/products';
import { getCartStockSnapshot } from '@/app/actions/orders';
import Link from 'next/link';
import { formatPrice } from '@/utils/format';
import styles from './page.module.css';

export default function CartPage() {
  const { cart, removeFromCart, updateQuantity, syncCartProducts, totalPrice } = useCart();
  const { t, locale } = useLanguage();

  const cartProductIdsKey = cart.map((item) => item.product.id).sort((a, b) => a - b).join(',');

  useEffect(() => {
    if (!cartProductIdsKey) return;
    let isMounted = true;
    const ids = cartProductIdsKey.split(',').map(Number);

    getCartStockSnapshot(ids)
      .then((res) => {
        if (isMounted && res.success && res.products.length > 0) {
          syncCartProducts(res.products);
        }
      })
      .catch((err) => console.error('Failed to sync cart stock:', err));

    return () => {
      isMounted = false;
    };
  }, [cartProductIdsKey, syncCartProducts]);

  const hasStockIssue = cart.some((item) => {
    if (item.product.is_available === false) return true;
    const stock = item.product.stock_quantity;
    return stock !== undefined && stock !== null && (stock <= 0 || item.quantity > stock);
  });

  const hasFreeShippingBundle = cart.some(
    (item) => item.product.is_bundle && item.product.bundle_free_shipping
  );

  if (cart.length === 0) {
    return (
      <div className="container" style={{ padding: 'var(--spacing-3xl) var(--spacing-md)', textAlign: 'center', minHeight: '60vh' }}>
        <h1 style={{ marginBottom: 'var(--spacing-lg)' }}>{t('cart.emptyTitle')}</h1>
        <p style={{ color: 'var(--color-text-light)', marginBottom: 'var(--spacing-xl)' }}>{t('cart.emptySubtitle')}</p>
        <Link href="/products" className="btn-primary">{t('cart.browseProducts')}</Link>
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: 'var(--spacing-3xl) var(--spacing-md)' }}>
      <h1 className={styles.pageTitle}>{t('cart.title')}</h1>
      
      <div className={styles.cartLayout}>
        <div className={styles.cartItems}>
          {cart.map((item) => {
            const product = getLocalizedProduct(item.product, locale);
            return (
              <div key={item.product.id} className={styles.cartItem}>
                <div className={styles.itemImageWrapper}>
                  <img src={product.image} alt={product.name} />
                </div>
                <div className={styles.itemDetails}>
                  <h3 className={styles.itemName}>{product.name}</h3>
                  <div className={styles.itemPrice}>{formatPrice(product.price, locale)}</div>
                  {item.product.is_available === false ? (
                    <div style={{ color: '#c62828', fontSize: '0.85rem', fontWeight: 600, marginTop: '4px' }}>
                      {locale === 'en'
                        ? 'Currently unavailable — please remove this item'
                        : 'هذا العرض غير متاح حالياً — يرجى إزالته من السلة'}
                    </div>
                  ) : item.product.stock_quantity !== undefined && item.product.stock_quantity !== null && (
                    item.product.stock_quantity <= 0 ? (
                      <div style={{ color: '#c62828', fontSize: '0.85rem', fontWeight: 600, marginTop: '4px' }}>
                        {locale === 'en' ? 'Out of stock — please remove this item' : 'نفد من المخزون — يرجى إزالة هذا المنتج'}
                      </div>
                    ) : item.quantity > item.product.stock_quantity ? (
                      <div style={{ color: '#c62828', fontSize: '0.85rem', fontWeight: 600, marginTop: '4px' }}>
                        {locale === 'en'
                          ? `Only ${item.product.stock_quantity} left in stock — please reduce quantity`
                          : `المتبقي في المخزون: ${item.product.stock_quantity} فقط — يرجى تقليل الكمية`}
                      </div>
                    ) : null
                  )}
                </div>
                <div className={styles.itemTotal}>
                  {t('cart.itemTotal')} {formatPrice(product.price * item.quantity, locale)}
                </div>
                <div className={styles.itemActions}>
                  <div className={styles.quantityControl}>
                    <button onClick={() => updateQuantity(item.product.id, item.quantity - 1)} aria-label="Decrease quantity">-</button>
                    <span>{item.quantity}</span>
                    <button 
                      onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                      disabled={item.product.stock_quantity !== undefined && item.product.stock_quantity !== null && item.quantity >= item.product.stock_quantity}
                      style={{ opacity: (item.product.stock_quantity !== undefined && item.product.stock_quantity !== null && item.quantity >= item.product.stock_quantity) ? 0.3 : 1, cursor: (item.product.stock_quantity !== undefined && item.product.stock_quantity !== null && item.quantity >= item.product.stock_quantity) ? 'not-allowed' : 'pointer' }}
                      aria-label="Increase quantity"
                    >+</button>
                  </div>
                  <button 
                    className={styles.removeBtn} 
                    onClick={() => removeFromCart(item.product.id)}
                    aria-label={t('cart.removeItem')}
                  >
                    🗑️
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.cartSummary}>
          <h2 style={{ marginBottom: 'var(--spacing-md)' }}>{t('checkout.orderSummary')}</h2>
          <div className={styles.summaryRow}>
            <span>{t('cart.subtotal')}</span>
            <span>{formatPrice(totalPrice, locale)}</span>
          </div>
          <div className={styles.summaryRow}>
            <span>{t('checkout.shipping')}</span>
            <span>
              {hasFreeShippingBundle ? (
                <span style={{ color: '#27ae60', fontWeight: 'bold' }}>{t('common.free')}</span>
              ) : (
                locale === 'en' ? 'Calculated at checkout' : 'يتم حسابه عند الدفع'
              )}
            </span>
          </div>
          {hasFreeShippingBundle && (
            <div style={{ fontSize: '0.82rem', color: '#1e8449', backgroundColor: '#e8f8f5', padding: '7px 10px', borderRadius: '6px', marginTop: '6px', textAlign: 'center', fontWeight: 600 }}>
              {locale === 'en'
                ? '🎁 Your order qualifies for FREE shipping via bundle offer!'
                : '🎁 طلبك مؤهل للشحن المجاني عبر عرض الباندل!'}
            </div>
          )}
          <div style={{ fontSize: '0.8rem', color: '#856404', backgroundColor: '#fff3cd', padding: '8px', borderRadius: '4px', marginTop: '8px', textAlign: 'center' }}>
            <strong>{t('checkout.codNoticeLabel')}</strong>{' '}
            {hasFreeShippingBundle
              ? locale === 'en'
                ? 'For Cash on Delivery, a small advance confirmation deposit is required via Instapay or e-wallets.'
                : 'في حال اختيار "الدفع عند الاستلام"، يتم تحويل عربون تأكيد عبر انستاباي أو المحافظ الإلكترونية لتأكيد الطلب.'
              : locale === 'en'
                ? 'For Cash on Delivery, an advance shipping deposit is required via Instapay or e-wallets to confirm.'
                : 'في حال اختيار "الدفع عند الاستلام"، يتم تحويل قيمة الشحن مقدماً (عبر انستاباي أو المحافظ الإلكترونية) لتأكيد الطلب.'}
          </div>
          <hr className={styles.divider} />
          <div className={`${styles.summaryRow} ${styles.totalRow}`}>
            <span>{locale === 'en' ? 'Total (excl. shipping)' : 'الإجمالي (بدون الشحن)'}</span>
            <span>{formatPrice(totalPrice, locale)}</span>
          </div>
          {hasStockIssue ? (
            <div style={{ fontSize: '0.85rem', color: '#c62828', backgroundColor: '#ffebee', padding: '10px', borderRadius: '6px', marginBottom: '10px', textAlign: 'center', fontWeight: 600 }}>
              {locale === 'en'
                ? 'Please adjust or remove out-of-stock items before checking out.'
                : 'يرجى تعديل الكمية أو إزالة المنتجات غير المتوفرة قبل إتمام الشراء.'}
            </div>
          ) : null}
          {hasStockIssue ? (
            <button
              type="button"
              disabled
              className={`btn-primary ${styles.checkoutBtn}`}
              style={{ opacity: 0.5, cursor: 'not-allowed', width: '100%' }}
            >
              {t('cart.checkoutBtn')}
            </button>
          ) : (
            <Link href="/checkout" className={`btn-primary ${styles.checkoutBtn}`}>
              {t('cart.checkoutBtn')}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
