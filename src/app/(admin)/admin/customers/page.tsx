import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { getPaymentSettings } from '@/app/actions/settings';
import { buildCustomersAnalytics, CustomerOrderInput } from '@/lib/adminCustomers';
import CustomersManager from '@/components/admin/CustomersManager';

export const revalidate = 0;

async function fetchAllOrdersForCustomers(): Promise<{
  orders: CustomerOrderInput[];
  errorMessage: string | null;
}> {
  const PAGE_SIZE = 1000;
  const collected: CustomerOrderInput[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabaseAdmin
      .from('orders')
      .select(`
        id,
        customer_name,
        phone,
        governorate,
        address,
        notes,
        subtotal_amount,
        shipping_cost,
        total_amount,
        status,
        created_at,
        order_items (
          quantity,
          price_at_time_of_order,
          product_id,
          products (
            name,
            image,
            category
          )
        )
      `)
      .order('created_at', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      return { orders: [], errorMessage: error.message };
    }

    const batch = (data || []) as CustomerOrderInput[];
    collected.push(...batch);

    if (batch.length < PAGE_SIZE) {
      break;
    }
    from += PAGE_SIZE;
  }

  return { orders: collected, errorMessage: null };
}

export default async function AdminCustomersPage() {
  const [{ orders, errorMessage }, paymentSettingsRes] = await Promise.all([
    fetchAllOrdersForCustomers(),
    getPaymentSettings(),
  ]);

  if (errorMessage) {
    return (
      <div style={{ backgroundColor: '#ffebee', color: '#c62828', padding: '16px', borderRadius: '8px' }}>
        حدث خطأ أثناء جلب بيانات العملاء: {errorMessage}
      </div>
    );
  }

  const { customers, summary } = buildCustomersAnalytics({
    orders,
    now: new Date(),
    paymentTitles: {
      walletTitle: paymentSettingsRes.data.wallet_title,
      codTitle: paymentSettingsRes.data.cod_title,
    },
  });

  return <CustomersManager customers={customers} summary={summary} />;
}
