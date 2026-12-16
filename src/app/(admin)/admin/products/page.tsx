import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { enrichAndFilterProducts, fetchOffersConfig } from '@/lib/offersConfig';
import type { Product } from '@/data/products';
import Link from 'next/link';
import ProductsManager from './ProductsManager';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function AdminProductsPage() {
  const [{ data: rawProducts, error }, offersConfig] = await Promise.all([
    supabaseAdmin.from('products').select('*').order('id', { ascending: false }),
    fetchOffersConfig(supabaseAdmin),
  ]);

  const products = enrichAndFilterProducts(rawProducts || [], offersConfig, {
    includeHidden: true,
    includeBundles: true,
  }) as Product[];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--spacing-xl)', flexWrap: 'wrap', gap: '12px' }}>
        <h1>إدارة المنتجات</h1>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <Link href="/admin/bundles" style={{ backgroundColor: '#2B3024', color: '#f3d27a', padding: '10px 18px', borderRadius: '8px', textDecoration: 'none', fontWeight: 'bold' }}>
            🎁 إدارة الباندلز والإخفاء/الإظهار
          </Link>
          <Link href="/admin/products/new" style={{ backgroundColor: 'var(--color-primary)', color: 'white', padding: '10px 20px', borderRadius: '8px', textDecoration: 'none', fontWeight: 'bold' }}>
            + إضافة منتج جديد
          </Link>
        </div>
      </div>

      {error ? (
        <div style={{ backgroundColor: '#ffebee', color: '#c62828', padding: '16px', borderRadius: '8px' }}>
          حدث خطأ أثناء جلب المنتجات: {error.message}
        </div>
      ) : (
        <ProductsManager products={products} />
      )}
    </div>
  );
}
