'use client';

import { useMemo, useState } from 'react';
import type { Product } from '@/data/products';
import { formatPrice } from '@/utils/format';

interface BundleComponentPickerProps {
  availableProducts: Product[];
  selectedIds: number[];
  onChange: (nextIds: number[]) => void;
}

export default function BundleComponentPicker({
  availableProducts,
  selectedIds,
  onChange,
}: BundleComponentPickerProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const productLookup = useMemo(() => {
    const map = new Map<number, Product>();
    for (const p of availableProducts) {
      map.set(p.id, p);
    }
    return map;
  }, [availableProducts]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of availableProducts) {
      if (p.category?.trim()) set.add(p.category.trim());
    }
    return Array.from(set);
  }, [availableProducts]);

  const selectedEntries = useMemo(() => {
    const counts = new Map<number, number>();
    const order: number[] = [];
    for (const id of selectedIds) {
      if (!counts.has(id)) order.push(id);
      counts.set(id, (counts.get(id) || 0) + 1);
    }
    return order.map((id) => ({
      id,
      count: counts.get(id) || 1,
      product: productLookup.get(id),
    }));
  }, [selectedIds, productLookup]);

  const countById = useMemo(() => {
    const counts = new Map<number, number>();
    for (const id of selectedIds) {
      counts.set(id, (counts.get(id) || 0) + 1);
    }
    return counts;
  }, [selectedIds]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return availableProducts.filter((p) => {
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.name_en || '').toLowerCase().includes(q) ||
        p.id.toString().includes(q)
      );
    });
  }, [availableProducts, query, categoryFilter]);

  const handleAddOne = (id: number) => {
    onChange([...selectedIds, id]);
  };

  const handleRemoveOne = (id: number) => {
    const idx = selectedIds.lastIndexOf(id);
    if (idx === -1) return;
    const next = [...selectedIds];
    next.splice(idx, 1);
    onChange(next);
  };

  const handleRemoveAll = (id: number) => {
    onChange(selectedIds.filter((item) => item !== id));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {/* Selected Components Chips */}
      <div
        style={{
          backgroundColor: '#fafafa',
          border: '1px solid var(--color-border)',
          borderRadius: '10px',
          padding: '12px',
        }}
      >
        <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '8px', color: 'var(--color-primary-dark)' }}>
          المنتجات المكونة المختارة ({selectedIds.length} قطعة):
        </div>

        {selectedEntries.length === 0 ? (
          <div style={{ fontSize: '0.85rem', color: '#888' }}>
            لم يتم اختيار أي منتج بعد. اختر المنتجات من القائمة أدناه.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {selectedEntries.map(({ id, count, product }) => (
              <div
                key={id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  backgroundColor: 'white',
                  border: '1px solid #e6e6e6',
                  borderRadius: '8px',
                  padding: '6px 10px',
                  fontSize: '0.85rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                  {product?.image && (
                    <img
                      src={product.image}
                      alt={product.name}
                      style={{ width: '32px', height: '32px', objectFit: 'cover', borderRadius: '6px', flexShrink: 0 }}
                    />
                  )}
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <strong>#{id}</strong> {product?.name || 'منتج غير موجود'}{' '}
                    {product && (
                      <span style={{ color: '#666' }}>
                        ({formatPrice(product.price)} | مخزون: {product.stock_quantity ?? 0})
                      </span>
                    )}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={() => handleRemoveOne(id)}
                    aria-label="تقليل الكمية"
                    style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '6px',
                      border: '1px solid #ddd',
                      backgroundColor: '#f7f7f7',
                      cursor: 'pointer',
                      fontWeight: 700,
                    }}
                  >
                    -
                  </button>
                  <strong style={{ minWidth: '18px', textAlign: 'center' }}>{count}</strong>
                  <button
                    type="button"
                    onClick={() => handleAddOne(id)}
                    aria-label="زيادة الكمية"
                    style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '6px',
                      border: '1px solid #ddd',
                      backgroundColor: '#f7f7f7',
                      cursor: 'pointer',
                      fontWeight: 700,
                    }}
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveAll(id)}
                    aria-label="إزالة المنتج"
                    style={{
                      border: 'none',
                      backgroundColor: '#ffebee',
                      color: '#c62828',
                      borderRadius: '6px',
                      padding: '4px 8px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    حذف
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ابحث باسم المنتج الفردي أو رقمه (#ID)..."
          style={{
            flex: 1,
            minWidth: '180px',
            padding: '9px 12px',
            borderRadius: '8px',
            border: '1px solid var(--color-border)',
            fontSize: '0.9rem',
          }}
        />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          style={{
            padding: '9px 12px',
            borderRadius: '8px',
            border: '1px solid var(--color-border)',
            backgroundColor: 'white',
            fontSize: '0.9rem',
          }}
        >
          <option value="ALL">كل التصنيفات</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Available Single Products Scrollable List */}
      <div
        style={{
          maxHeight: '230px',
          overflowY: 'auto',
          border: '1px solid var(--color-border)',
          borderRadius: '10px',
          backgroundColor: 'white',
        }}
      >
        {filteredProducts.length === 0 ? (
          <div style={{ padding: '20px', textAlign: 'center', color: '#888', fontSize: '0.88rem' }}>
            لا توجد منتجات مطابقة للبحث.
          </div>
        ) : (
          filteredProducts.map((p) => {
            const qty = countById.get(p.id) || 0;
            const stock = p.stock_quantity ?? 0;

            return (
              <div
                key={p.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '8px 12px',
                  borderBottom: '1px solid #f2f2f2',
                  backgroundColor: qty > 0 ? '#f4fbf5' : 'white',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                  <img
                    src={p.image}
                    alt={p.name}
                    style={{ width: '38px', height: '38px', objectFit: 'cover', borderRadius: '6px', flexShrink: 0 }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '0.86rem',
                        fontWeight: 700,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      #{p.id} — {p.name}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#666' }}>
                      سعر: <strong>{formatPrice(p.price)}</strong> • تكلفة: {formatPrice(p.cost_price || 0)} •{' '}
                      <span style={{ color: stock <= 0 ? '#c62828' : '#2e7d32', fontWeight: 700 }}>
                        مخزون: {stock}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleAddOne(p.id)}
                  style={{
                    backgroundColor: qty > 0 ? '#2e7d32' : 'var(--color-primary-dark)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '6px 12px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {qty > 0 ? `+ إضافة (${qty})` : '+ اختيار'}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
