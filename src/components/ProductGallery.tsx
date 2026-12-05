'use client';

import { useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import styles from './ProductGallery.module.css';

interface ProductGalleryProps {
  mainImage: string;
  galleryImages?: string[] | null;
  productName: string;
  calculatedDiscount?: number | null;
}

export default function ProductGallery({ mainImage, galleryImages, productName, calculatedDiscount }: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const { locale, isRTL } = useLanguage();

  const allImages = [mainImage];
  if (galleryImages && galleryImages.length > 0) {
    allImages.push(...galleryImages);
  }

  const activeImage = allImages[activeIndex];

  const handleNext = () => {
    setActiveIndex((prev) => (prev === allImages.length - 1 ? 0 : prev + 1));
  };

  const handlePrev = () => {
    setActiveIndex((prev) => (prev === 0 ? allImages.length - 1 : prev - 1));
  };

  const hasDiscount = Boolean(calculatedDiscount && calculatedDiscount > 0);

  return (
    <div className={styles.galleryContainer}>
      <div className={styles.mainImageWrapper}>
        <img src={activeImage} alt={productName} className={styles.mainImage} />
        {hasDiscount && (
          <div className={styles.discountBadge}>
            {locale === 'en' ? `${calculatedDiscount}% OFF` : `خصم ${calculatedDiscount}%`}
          </div>
        )}

        {allImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              className={`${styles.navButton} ${styles.prevButton}`}
              aria-label={locale === 'en' ? 'Previous image' : 'الصورة السابقة'}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {isRTL ? (
                  <polyline points="9 18 15 12 9 6" />
                ) : (
                  <polyline points="15 18 9 12 15 6" />
                )}
              </svg>
            </button>
            <button
              type="button"
              onClick={handleNext}
              className={`${styles.navButton} ${styles.nextButton}`}
              aria-label={locale === 'en' ? 'Next image' : 'الصورة التالية'}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {isRTL ? (
                  <polyline points="15 18 9 12 15 6" />
                ) : (
                  <polyline points="9 18 15 12 9 6" />
                )}
              </svg>
            </button>
          </>
        )}
      </div>

      {allImages.length > 1 && (
        <div className={styles.thumbnailList}>
          {allImages.map((img, index) => (
            <div
              key={index}
              className={`${styles.thumbnailWrapper} ${activeIndex === index ? styles.activeThumbnail : ''}`}
              onClick={() => setActiveIndex(index)}
            >
              <img
                src={img}
                alt={locale === 'en' ? `${productName} - Image ${index + 1}` : `${productName} - صورة ${index + 1}`}
                className={styles.thumbnail}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
