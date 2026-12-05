'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { CustomerProfile, SEGMENT_META } from '@/lib/adminCustomers';
import { formatPrice } from '@/utils/format';

interface CustomerDetailDrawerProps {
  customer: CustomerProfile | null;
  onClose: () => void;
}

const STATUS_BADGE: Record<string, { label: string; bg: string; color: string }> = {
  pending: { label: 'قيد الانتظار', bg: '#fef3c7', color: '#b45309' },
  confirmed: { label: 'مؤكد', bg: '#dbeafe', color: '#1d4ed8' },
  shipped: { label: 'تم الشحن', bg: '#ede9fe', color: '#6d28d9' },
  delivered: { label: 'مكتمل', bg: '#dcfce7', color: '#15803d' },
  cancelled: { label: 'ملغى', bg: '#fee2e2', color: '#b91c1c' },
};

const PAYMENT_LABEL: Record<string, string> = {
  wallet: 'إنستاباي / محفظة إلكترونية',
  cod_deposit: 'عند الاستلام (بعربون)',
  cod: 'الدفع عند الاستلام',
  unknown: 'غير محدد',
};

export default function CustomerDetailDrawer({ customer, onClose }: CustomerDetailDrawerProps) {
  useEffect(() => {
    if (!customer) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [customer, onClose]);

  if (!customer) return null;

  const segMeta = SEGMENT_META[customer.segment];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`تفاصيل العميل ${customer.name}`}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.45)',
        zIndex: 1000,
        display: 'flex',
        justifyContent: 'flex-end',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '580px',
          height: '100%',
          backgroundColor: '#fdfcf7',
          boxShadow: '-8px 0 30px rgba(0,0,0,0.18)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Drawer Header */}
        <div
          style={{
            backgroundColor: 'white',
            padding: '20px 24px',
            borderBottom: '1px solid var(--color-border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '12px',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '1.3rem', color: 'var(--color-primary-dark)' }}>
                {customer.name}
              </h2>
              <span
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  padding: '3px 10px',
                  borderRadius: '12px',
                  backgroundColor: segMeta.bgColor,
                  color: segMeta.color,
                }}
              >
                {segMeta.label}
              </span>
              <span
                style={{
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  padding: '3px 10px',
                  borderRadius: '12px',
                  backgroundColor:
                    customer.customerType === 'returning'
                      ? '#dcfce7'
                      : customer.customerType === 'new'
                        ? '#dbeafe'
                        : '#fee2e2',
                  color:
                    customer.customerType === 'returning'
                      ? '#15803d'
                      : customer.customerType === 'new'
                        ? '#1d4ed8'
                        : '#b91c1c',
                }}
              >
                {customer.customerType === 'returning'
                  ? 'عميل متكرر'
                  : customer.customerType === 'new'
                    ? 'عميل جديد'
                    : 'ملغى فقط'}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginTop: '6px', fontSize: '0.88rem', color: 'var(--color-text-light)', flexWrap: 'wrap' }}>
              <span dir="ltr" style={{ fontWeight: 600, color: 'var(--color-text)' }}>
                {customer.phone}
              </span>
              <span>• {customer.governorate}</span>
              <span>• أول طلب: {new Date(customer.firstOrderAt).toLocaleDateString('ar-EG')}</span>
            </div>

            {customer.alternateNames.length > 0 && (
              <div style={{ fontSize: '0.76rem', color: 'var(--color-text-light)', marginTop: '4px' }}>
                أسماء أخرى مسجلة: {customer.alternateNames.join('، ')}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            style={{
              background: '#f1f0e8',
              border: 'none',
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              cursor: 'pointer',
              fontSize: '1.1rem',
              color: 'var(--color-text)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>

        {/* Scrollable Content */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Quick Contact Buttons */}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {customer.whatsappPhone && (
              <a
                href={`https://wa.me/${customer.whatsappPhone}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  backgroundColor: '#25D366',
                  color: 'white',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  fontWeight: 700,
                  fontSize: '0.86rem',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                💬 تواصل واتساب
              </a>
            )}
            <a
              href={`tel:${customer.phone}`}
              style={{
                backgroundColor: 'white',
                color: 'var(--color-text)',
                border: '1px solid var(--color-border)',
                padding: '8px 16px',
                borderRadius: '8px',
                fontWeight: 700,
                fontSize: '0.86rem',
                textDecoration: 'none',
              }}
            >
              📞 اتصال بالعميل
            </a>
          </div>

          {/* 4 Customer Stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
            <div style={{ backgroundColor: 'white', padding: '12px 14px', borderRadius: '10px', border: '1px solid var(--color-border)' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-light)' }}>إجمالي الإنفاق (شامل الشحن)</div>
              <strong style={{ fontSize: '1.25rem', color: 'var(--color-primary-dark)' }}>
                {formatPrice(customer.totalSpend)}
              </strong>
            </div>
            <div style={{ backgroundColor: 'white', padding: '12px 14px', borderRadius: '10px', border: '1px solid var(--color-border)' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-light)' }}>صافي مشتريات المنتجات</div>
              <strong style={{ fontSize: '1.25rem', color: '#15803d' }}>
                {formatPrice(customer.productsSpend)}
              </strong>
            </div>
            <div style={{ backgroundColor: 'white', padding: '12px 14px', borderRadius: '10px', border: '1px solid var(--color-border)' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-light)' }}>الطلبات الصالحة / الإجمالي</div>
              <strong style={{ fontSize: '1.15rem', color: 'var(--color-text)' }}>
                {customer.validOrdersCount} من {customer.totalOrders} طلب
              </strong>
              <span style={{ display: 'block', fontSize: '0.74rem', color: 'var(--color-text-light)' }}>
                ({customer.totalItemsPurchased} قطعة إجمالاً)
              </span>
            </div>
            <div style={{ backgroundColor: 'white', padding: '12px 14px', borderRadius: '10px', border: '1px solid var(--color-border)' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-light)' }}>متوسط قيمة الطلب (AOV)</div>
              <strong style={{ fontSize: '1.15rem', color: '#2563eb' }}>
                {formatPrice(customer.averageOrderValue)}
              </strong>
              <span style={{ display: 'block', fontSize: '0.74rem', color: 'var(--color-text-light)' }}>
                آخر طلب منذ {customer.daysSinceLastOrder === 0 ? 'اليوم' : `${customer.daysSinceLastOrder} يوم`}
              </span>
            </div>
          </div>

          {/* Address & Behavioral Tags */}
          <div style={{ backgroundColor: 'white', padding: '14px 16px', borderRadius: '10px', border: '1px solid var(--color-border)' }}>
            <div style={{ fontSize: '0.86rem', marginBottom: '8px' }}>
              <strong>آخر عنوان شحن:</strong> {customer.governorate} — {customer.latestAddress}
            </div>
            {customer.usedCoupons.length > 0 && (
              <div style={{ fontSize: '0.84rem', marginBottom: '8px' }}>
                <strong>الكوبونات المستخدمة:</strong>{' '}
                {customer.usedCoupons.map((c) => (
                  <span
                    key={c}
                    style={{
                      display: 'inline-block',
                      backgroundColor: '#fef3c7',
                      color: '#92400e',
                      padding: '2px 8px',
                      borderRadius: '6px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      marginLeft: '6px',
                    }}
                  >
                    {c}
                  </span>
                ))}
              </div>
            )}
            {customer.tags.length > 0 && (
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}>
                {customer.tags.map((tag) => (
                  <span
                    key={tag}
                    style={{
                      fontSize: '0.74rem',
                      backgroundColor: '#f6f5ef',
                      color: 'var(--color-text-light)',
                      border: '1px solid var(--color-border)',
                      padding: '2px 8px',
                      borderRadius: '12px',
                    }}
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Favorite Products */}
          {customer.topProducts.length > 0 && (
            <div style={{ backgroundColor: 'white', padding: '14px 16px', borderRadius: '10px', border: '1px solid var(--color-border)' }}>
              <h3 style={{ margin: '0 0 10px', fontSize: '0.98rem', color: 'var(--color-primary-dark)' }}>
                المنتجات المفضلة لهذا العميل 🛍️
              </h3>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {customer.topProducts.map((p, i) => (
                  <li
                    key={i}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.85rem',
                      paddingBottom: i !== customer.topProducts.length - 1 ? '6px' : 0,
                      borderBottom: i !== customer.topProducts.length - 1 ? '1px solid #f1f0e8' : 'none',
                    }}
                  >
                    <span style={{ fontWeight: 500 }}>{p.name}</span>
                    <span style={{ color: 'var(--color-text-light)' }}>
                      {p.quantity} قطعة — <strong style={{ color: 'var(--color-primary-dark)' }}>{formatPrice(p.spend)}</strong>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Chronological Order History */}
          <div>
            <h3 style={{ margin: '0 0 10px', fontSize: '1.02rem', color: 'var(--color-primary-dark)' }}>
              سجل الطلبات الكامل ({customer.orders.length}) 📦
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {customer.orders.map((order) => {
                const st = STATUS_BADGE[order.status] || {
                  label: order.status,
                  bg: '#f1f5f9',
                  color: '#475569',
                };
                return (
                  <div
                    key={order.id}
                    style={{
                      backgroundColor: 'white',
                      borderRadius: '10px',
                      border: '1px solid var(--color-border)',
                      padding: '14px 16px',
                      opacity: order.status === 'cancelled' ? 0.78 : 1,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '0.92rem', color: 'var(--color-text)' }} dir="ltr">
                          #{order.shortId}
                        </strong>
                        <span
                          style={{
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '10px',
                            backgroundColor: st.bg,
                            color: st.color,
                          }}
                        >
                          {st.label}
                        </span>
                        {order.isFirstValidOrder && (
                          <span
                            style={{
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              padding: '2px 7px',
                              borderRadius: '10px',
                              backgroundColor: '#eff6ff',
                              color: '#1d4ed8',
                            }}
                          >
                            أول طلب
                          </span>
                        )}
                      </div>

                      <span style={{ fontSize: '0.78rem', color: 'var(--color-text-light)' }}>
                        {new Date(order.createdAt).toLocaleDateString('ar-EG', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>

                    <div style={{ fontSize: '0.78rem', color: 'var(--color-text-light)', marginBottom: '8px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                      <span>💳 {PAYMENT_LABEL[order.paymentMethod]}</span>
                      <span>📍 {order.governorate}</span>
                      {order.couponCode && (
                        <span style={{ color: '#b45309', fontWeight: 700 }}>🎟️ كوبون: {order.couponCode}</span>
                      )}
                    </div>

                    {/* Items */}
                    {order.items.length > 0 && (
                      <ul style={{ listStyle: 'none', padding: '8px 10px', margin: '0 0 10px', backgroundColor: '#faf9f5', borderRadius: '6px', fontSize: '0.82rem' }}>
                        {order.items.map((item, idx) => (
                          <li key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                            <span>
                              {item.quantity} × {item.name}
                            </span>
                            <span style={{ fontWeight: 600 }}>{formatPrice(item.price * item.quantity)}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #f1f0e8', paddingTop: '8px', fontSize: '0.86rem' }}>
                      <div>
                        <span style={{ color: 'var(--color-text-light)' }}>الإجمالي: </span>
                        <strong style={{ color: 'var(--color-primary-dark)' }}>{formatPrice(order.totalAmount)}</strong>
                        {order.shippingCost > 0 && (
                          <span style={{ fontSize: '0.74rem', color: 'var(--color-text-light)', marginRight: '6px' }}>
                            (شحن: {formatPrice(order.shippingCost)})
                          </span>
                        )}
                      </div>

                      <Link
                        href={`/admin/orders/${order.id}`}
                        style={{
                          color: 'var(--color-primary)',
                          fontWeight: 700,
                          fontSize: '0.82rem',
                          textDecoration: 'none',
                        }}
                      >
                        تفاصيل الطلب وإدارة الحالة ←
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
