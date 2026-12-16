import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { enrichAndFilterProducts, fetchOffersConfig } from '@/lib/offersConfig';
import type { Product } from '@/data/products';
import BundlesManager from './BundlesManager';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function AdminBundlesPage() {
  const [{ data: rawProducts, error }, offersConfig] = await Promise.all([
    supabaseAdmin.from('products').select('*').order('id', { ascending: true }),
    fetchOffersConfig(supabaseAdmin),
  ]);

  const allEnriched = enrichAndFilterProducts(rawProducts || [], offersConfig, {
    includeHidden: true,
    includeBundles: true,
  }) as Product[];

  const bundles = allEnriched.filter((p) => p.is_bundle);
  const allProductsById: Record<number, Product> = {};
  for (const p of allEnriched) {
    allProductsById[p.id] = p;
  }

  return (
    <div>
      {error ? (
        <div style={{ backgroundColor: '#ffebee', color: '#c62828', padding: '16px', borderRadius: '8px' }}>
          حدث خطأ أثناء تحميل الباندلز: {error.message}
        </div>
      ) : (
        <BundlesManager
          initialConfig={offersConfig}
          initialBundles={bundles}
          productsById={allProductsById}
        />
      )}
    </div>
  );
}
