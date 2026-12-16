import { supabaseAdmin } from '@/lib/supabaseAdmin';
import {
  expandOrderedBundleComponents,
  fetchOffersConfig,
  getBundleComponentIds,
} from '@/lib/offersConfig';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { formatPrice } from '@/utils/format';
import StatusForm from './StatusForm';

export const revalidate = 0;

export default async function AdminOrderDetails({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const orderId = resolvedParams.id;

  // Fetch Order
  const { data: order, error: orderError } = await supabaseAdmin
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .single();

  if (orderError || !order) {
    return notFound();
  }

  // Fetch Order Items + offers config for bundle packing details
  const [{ data: items }, offersConfig] = await Promise.all([
    supabaseAdmin
      .from('order_items')
      .select(`
        product_id,
        quantity,
        price_at_time_of_order,
        products (name, image)
      `)
      .eq('order_id', orderId),
    fetchOffersConfig(supabaseAdmin),
  ]);

  const componentIdsNeeded = new Set<number>();
  for (const item of items || []) {
    const prodId = Number((item as any).product_id);
    if (prodId > 0) {
      for (const cid of getBundleComponentIds(offersConfig, prodId)) {
        componentIdsNeeded.add(cid);
      }
    }
  }

  const componentNameLookup = new Map<number, string>();
  if (componentIdsNeeded.size > 0) {
    const { data: compRows } = await supabaseAdmin
      .from('products')
      .select('id, name')
      .in('id', Array.from(componentIdsNeeded));
    for (const row of compRows || []) {
      componentNameLookup.set(row.id, row.name);
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--spacing-xl)' }}>
        <h1 style={{ color: 'var(--color-primary-dark)' }}>تفاصيل الطلب: {order.id.split('-')[0]}</h1>
        <Link href="/admin/orders" style={{ padding: '8px 16px', backgroundColor: 'var(--color-bg-alt)', borderRadius: '4px', textDecoration: 'none', color: 'var(--color-text)' }}>
          &larr; العودة للطلبات
        </Link>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 'var(--spacing-lg)' }}>
        
        {/* Customer Details */}
        <div style={{ backgroundColor: 'white', padding: 'var(--spacing-lg)', borderRadius: 'var(--border-radius)', border: '1px solid var(--color-border)' }}>
          <h2 style={{ marginBottom: 'var(--spacing-md)', fontSize: '1.2rem', borderBottom: '1px solid var(--color-border)', paddingBottom: '8px' }}>بيانات العميل</h2>
          <p style={{ margin: '8px 0' }}><strong>الاسم:</strong> {order.customer_name}</p>
          <p style={{ margin: '8px 0' }}><strong>رقم الهاتف:</strong> <a href={`tel:${order.phone}`} dir="ltr">{order.phone}</a></p>
          <p style={{ margin: '8px 0' }}><strong>المحافظة:</strong> {order.governorate}</p>
          <p style={{ margin: '8px 0' }}><strong>العنوان:</strong> {order.address}</p>
          {order.notes && <p style={{ margin: '8px 0', backgroundColor: '#fff9e6', padding: '8px', borderRadius: '4px' }}><strong>ملاحظات:</strong> {order.notes}</p>}
        </div>

        {/* Order Status & Update */}
        <div style={{ backgroundColor: 'white', padding: 'var(--spacing-lg)', borderRadius: 'var(--border-radius)', border: '1px solid var(--color-border)' }}>
          <h2 style={{ marginBottom: 'var(--spacing-md)', fontSize: '1.2rem', borderBottom: '1px solid var(--color-border)', paddingBottom: '8px' }}>حالة الطلب</h2>
          
          <StatusForm orderId={orderId} currentStatus={order.status} />
        </div>
      </div>

      {/* Order Items */}
      <h2 style={{ margin: 'var(--spacing-xl) 0 var(--spacing-md) 0', fontSize: '1.2rem' }}>المنتجات المطلوبة</h2>
      <div style={{ backgroundColor: 'white', borderRadius: 'var(--border-radius)', border: '1px solid var(--color-border)', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'right' }}>
          <thead style={{ backgroundColor: 'var(--color-bg-alt)' }}>
            <tr>
              <th style={{ padding: 'var(--spacing-md)' }}>المنتج</th>
              <th style={{ padding: 'var(--spacing-md)' }}>السعر</th>
              <th style={{ padding: 'var(--spacing-md)' }}>الكمية</th>
              <th style={{ padding: 'var(--spacing-md)' }}>المجموع</th>
            </tr>
          </thead>
          <tbody>
            {items?.map((item, index) => {
              const product = (item as any).products as any;
              const prodId = Number((item as any).product_id);
              const compIds = prodId > 0 ? getBundleComponentIds(offersConfig, prodId) : [];
              const expandedComponents =
                compIds.length > 0
                  ? expandOrderedBundleComponents(compIds, item.quantity, componentNameLookup)
                  : [];

              return (
                <tr key={index} style={{ borderBottom: '1px solid var(--color-border)' }}>
                  <td style={{ padding: 'var(--spacing-md)', verticalAlign: 'top' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                      <img src={product?.image || ''} alt={product?.name || ''} style={{ width: '50px', height: '50px', objectFit: 'cover', borderRadius: '4px', flexShrink: 0 }} />
                      <div>
                        <div style={{ fontWeight: 600 }}>
                          {product?.name || 'منتج غير معروف'}
                          {expandedComponents.length > 0 && (
                            <span style={{ marginInlineStart: '8px', backgroundColor: '#e8f5e9', color: '#2e7d32', padding: '2px 8px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700 }}>
                              باندل 🎁
                            </span>
                          )}
                        </div>
                        {expandedComponents.length > 0 && (
                          <ul style={{ margin: '6px 0 0', paddingInlineStart: '18px', fontSize: '0.84rem', color: '#555', lineHeight: 1.5 }}>
                            {expandedComponents.map((comp) => (
                              <li key={comp.productId}>
                                #{comp.productId} {comp.name} <strong>(x{comp.quantity})</strong>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: 'var(--spacing-md)' }}>{formatPrice(item.price_at_time_of_order)}</td>
                  <td style={{ padding: 'var(--spacing-md)' }}>{item.quantity}</td>
                  <td style={{ padding: 'var(--spacing-md)', fontWeight: 'bold' }}>{formatPrice(item.price_at_time_of_order * item.quantity)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        
        {/* Financial Summary */}
        <div style={{ padding: 'var(--spacing-lg)', backgroundColor: '#fafafa', borderTop: '2px solid var(--color-border)', display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '300px' }}>
            <span>المجموع الفرعي:</span>
            <span>{formatPrice(order.subtotal_amount)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '300px' }}>
            <span>مصاريف الشحن:</span>
            <span>{formatPrice(order.shipping_cost)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '300px', fontSize: '1.2rem', fontWeight: 'bold', color: 'var(--color-primary-dark)', marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #ddd' }}>
            <span>الإجمالي:</span>
            <span>{formatPrice(order.total_amount)}</span>
          </div>
        </div>
      </div>
      
    </div>
  );
}
