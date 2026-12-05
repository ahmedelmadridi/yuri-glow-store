"use client";

import { useCart, Product } from '@/context/CartContext';
import { useLanguage } from '@/context/LanguageContext';
import { useState } from 'react';
import styles from './AddToCartButton.module.css';

export default function AddToCartButton({ product }: { product: Product }) {
  const { addToCart } = useCart();
  const { t } = useLanguage();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const handleAdd = () => {
    addToCart(product, quantity);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const isOutOfStock = product.stock_quantity !== undefined && product.stock_quantity !== null && product.stock_quantity <= 0;

  if (isOutOfStock) {
    return (
      <div className={styles.container} style={{ justifyContent: 'center' }}>
        <button 
          className={`btn-primary ${styles.addButton}`}
          style={{ backgroundColor: '#95a5a6', cursor: 'not-allowed', width: '100%' }}
          disabled
        >
          {t('common.outOfStock')} 😔
        </button>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.quantityControl}>
        <button 
          onClick={() => setQuantity(Math.max(1, quantity - 1))}
          className={styles.qtyBtn}
          aria-label="Decrease quantity"
        >-</button>
        <span className={styles.qtyValue}>{quantity}</span>
        <button 
          onClick={() => {
            const maxStock = product.stock_quantity ?? 99; // Assume 99 if not tracked
            setQuantity(Math.min(maxStock, quantity + 1));
          }}
          className={styles.qtyBtn}
          disabled={product.stock_quantity !== undefined && product.stock_quantity !== null && quantity >= product.stock_quantity}
          style={{ opacity: (product.stock_quantity !== undefined && product.stock_quantity !== null && quantity >= product.stock_quantity) ? 0.5 : 1 }}
          aria-label="Increase quantity"
        >+</button>
      </div>
      <button 
        className={`btn-primary ${styles.addButton} ${added ? styles.added : ''}`}
        onClick={handleAdd}
      >
        {added ? t('product.addedToCart') : t('product.addToCart')}
      </button>
    </div>
  );
}
