"use client";

import { useMemo, useState } from 'react';
import ProductCard from './ProductCard';
import type { Product } from '@/data/products';
import { useLanguage } from '@/context/LanguageContext';
import styles from './SortableProductGrid.module.css';

interface BundlesGridClientProps {
  bundles: Product[];
}

type SortOption = 'default' | 'price_asc' | 'price_desc';

export default function BundlesGridClient({ bundles }: BundlesGridClientProps) {
  const { locale } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortOption, setSortOption] = useState<SortOption>('default');

  const categories = useMemo(() => {
    const cats = new Set<string>();
    for (const b of bundles) {
      if (b.category && b.category.trim()) {
        cats.add(b.category.trim());
      }
    }
    return Array.from(cats);
  }, [bundles]);

  const filtered = useMemo(() => {
    const byCat =
      selectedCategory === 'all'
        ? bundles
        : bundles.filter((b) => b.category === selectedCategory);

    return [...byCat].sort((a, b) => {
      if (sortOption === 'price_asc') return a.price - b.price;
      if (sortOption === 'price_desc') return b.price - a.price;
      return a.id - b.id;
    });
  }, [bundles, selectedCategory, sortOption]);

  return (
    <div>
      <div
        className={styles.filterSection}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: 'var(--spacing-xl)',
        }}
      >
        <div className={styles.pillContainer}>
          <button
            type="button"
            className={`${styles.pill} ${selectedCategory === 'all' ? styles.activePill : ''}`}
            onClick={() => setSelectedCategory('all')}
          >
            <span>🎁</span>
            <span>{locale === 'en' ? `All Bundles (${bundles.length})` : `جميع المجموعات (${bundles.length})`}</span>
          </button>
          {categories.map((cat) => {
            const count = bundles.filter((b) => b.category === cat).length;
            const label =
              locale === 'en'
                ? cat === 'العناية بالبشرة'
                  ? 'Skincare'
                  : cat === 'العناية بالشعر'
                    ? 'Haircare'
                    : cat
                : cat;
            return (
              <button
                key={cat}
                type="button"
                className={`${styles.pill} ${selectedCategory === cat ? styles.activePill : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                <span>{label} ({count})</span>
              </button>
            );
          })}
        </div>

        <select
          value={sortOption}
          onChange={(e) => setSortOption(e.target.value as SortOption)}
          style={{
            padding: '10px 14px',
            borderRadius: '999px',
            border: '1px solid var(--color-border)',
            backgroundColor: 'white',
            fontSize: '0.9rem',
            cursor: 'pointer',
          }}
        >
          <option value="default">{locale === 'en' ? 'Featured Order' : 'الترتيب الافتراضي'}</option>
          <option value="price_asc">{locale === 'en' ? 'Price: Low to High' : 'السعر: من الأقل للأعلى'}</option>
          <option value="price_desc">{locale === 'en' ? 'Price: High to Low' : 'السعر: من الأعلى للأقل'}</option>
        </select>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))',
          gap: 'var(--spacing-xl)',
        }}
      >
        {filtered.map((bundle) => (
          <ProductCard key={bundle.id} product={bundle} />
        ))}
      </div>
    </div>
  );
}
