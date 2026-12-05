'use server';

import { requireAdmin } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { revalidatePath } from 'next/cache';
import {
  deductStockForItems,
  restoreStockForItems,
  revalidateInventoryPaths,
  StockItemInput,
} from '@/lib/inventory';
import { createProductSlug } from '@/utils/slug';

const VALID_ORDER_STATUSES = new Set([
  'pending',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
]);

async function transitionOrderStatus(
  orderId: string,
  fromStatus: string,
  toStatus: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { data: updatedOrder, error: updateError } = await supabaseAdmin
    .from('orders')
    .update({ status: toStatus })
    .eq('id', orderId)
    .eq('status', fromStatus)
    .select('id')
    .maybeSingle();

  if (updateError) {
    console.error('Error updating order status:', updateError);
    return { ok: false, message: 'حدث خطأ أثناء التحديث' };
  }

  if (!updatedOrder) {
    return {
      ok: false,
      message: 'تم تعديل حالة الطلب من جلسة أخرى، يرجى تحديث الصفحة والمحاولة مرة أخرى.',
    };
  }

  return { ok: true };
}

export type UpdateOrderStatusState = {
  success: boolean;
  message: string;
  timestamp?: number;
} | null;

export async function updateOrderStatus(
  prevState: UpdateOrderStatusState,
  formData: FormData
) {
  await requireAdmin();

  const newStatus = (formData.get('status') as string) || '';
  const orderId = (formData.get('orderId') as string) || '';

  if (!orderId || !newStatus || !VALID_ORDER_STATUSES.has(newStatus)) {
    return { success: false, message: 'بيانات غير مكتملة أو غير صالحة', timestamp: Date.now() };
  }

  // 1. Fetch current order status and its items
  const { data: order, error: fetchError } = await supabaseAdmin
    .from('orders')
    .select(`
      id,
      status,
      order_items (
        product_id,
        quantity,
        products ( id, name )
      )
    `)
    .eq('id', orderId)
    .maybeSingle();

  if (fetchError || !order) {
    console.error('Error fetching order for status update:', fetchError);
    return { success: false, message: 'تعذر العثور على الطلب', timestamp: Date.now() };
  }

  const prevStatus = order.status;
  if (prevStatus === newStatus) {
    return { success: true, message: 'حالة الطلب محدّثة بالفعل.', timestamp: Date.now() };
  }

  const rawItems = (order.order_items || []) as Array<{
    product_id: number;
    quantity: number;
    products?: { id: number; name: string } | { id: number; name: string }[] | null;
  }>;

  const stockItems: StockItemInput[] = rawItems.map((item) => ({
    productId: item.product_id,
    quantity: item.quantity,
  }));

  const productSlugs: string[] = [];
  for (const item of rawItems) {
    const prod = Array.isArray(item.products) ? item.products[0] : item.products;
    if (prod?.id && prod?.name) {
      productSlugs.push(createProductSlug(prod.name, prod.id));
    }
  }

  const wasCancelled = prevStatus === 'cancelled';
  const willBeCancelled = newStatus === 'cancelled';
  let stockChanged = false;
  let successMessage = 'تم تحديث الحالة بنجاح!';

  if (!wasCancelled && willBeCancelled) {
    // Active -> Cancelled: claim transition first with optimistic lock, then restore stock
    const transition = await transitionOrderStatus(orderId, prevStatus, newStatus);
    if (!transition.ok) {
      return { success: false, message: transition.message, timestamp: Date.now() };
    }

    if (stockItems.length > 0) {
      const restoreRes = await restoreStockForItems(stockItems);
      if (!restoreRes.success) {
        // Revert status if stock restoration failed
        await supabaseAdmin
          .from('orders')
          .update({ status: prevStatus })
          .eq('id', orderId)
          .eq('status', newStatus);
        return {
          success: false,
          message: restoreRes.error || 'تعذر إرجاع الكميات للمخزون، لم يتم تغيير الحالة.',
          timestamp: Date.now(),
        };
      }
      stockChanged = true;
      successMessage = 'تم إلغاء الطلب وإرجاع القطع إلى المخزون بنجاح!';
    }
  } else if (wasCancelled && !willBeCancelled) {
    // Cancelled -> Active: deduct stock first, then transition status with optimistic lock
    let deductedItems: StockItemInput[] = [];
    if (stockItems.length > 0) {
      const deductRes = await deductStockForItems(stockItems, 'ar');
      if (!deductRes.success) {
        return {
          success: false,
          message: deductRes.error || 'الكمية غير متوفرة لإعادة تفعيل الطلب.',
          timestamp: Date.now(),
        };
      }
      deductedItems = deductRes.deductedItems;
    }

    const transition = await transitionOrderStatus(orderId, prevStatus, newStatus);
    if (!transition.ok) {
      if (deductedItems.length > 0) {
        await restoreStockForItems(deductedItems);
      }
      return { success: false, message: transition.message, timestamp: Date.now() };
    }

    if (deductedItems.length > 0) {
      stockChanged = true;
      successMessage = 'تم إعادة تفعيل الطلب وخصم القطع من المخزون بنجاح!';
    }
  } else {
    // Active -> Active (e.g. pending -> confirmed -> shipped -> delivered)
    const transition = await transitionOrderStatus(orderId, prevStatus, newStatus);
    if (!transition.ok) {
      return { success: false, message: transition.message, timestamp: Date.now() };
    }
  }

  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath('/admin/orders', 'layout');
  if (stockChanged) {
    revalidateInventoryPaths(productSlugs);
  }

  return { success: true, message: successMessage, timestamp: Date.now() };
}
