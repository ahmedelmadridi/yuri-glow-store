'use client';

import React, { useMemo, useState } from 'react';
import {
  CustomerProfile,
  CustomerSegmentKey,
  CustomersAnalyticsSummary,
  SEGMENT_META,
} from '@/lib/adminCustomers';
import { formatPrice } from '@/utils/format';
import { normalizePhoneInput } from '@/utils/phone';
import NewVsReturningChart from './NewVsReturningChart';
import CustomerSegmentsCard from './CustomerSegmentsCard';
import CustomerDetailDrawer from './CustomerDetailDrawer';

type BehaviorFilter = 'ALL' | 'RETURNING' | 'NEW' | 'COUPON' | 'WALLET' | 'COD';
type SortKey = 'spend_desc' | 'orders_desc' | 'recent_desc' | 'oldest_desc' | 'aov_desc';

interface CustomersManagerProps {
  customers: CustomerProfile[];
  summary: CustomersAnalyticsSummary;
}

const PAGE_SIZE = 20;

export default function CustomersManager({ customers, summary }: CustomersManagerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSegment, setActiveSegment] = useState<CustomerSegmentKey | 'ALL'>('ALL');
  const [selectedGov, setSelectedGov] = useState('ALL');
  const [behaviorFilter, setBehaviorFilter] = useState<BehaviorFilter>('ALL');
  const [sortBy, setSortBy] = useState<SortKey>('spend_desc');
  const [page, setPage] = useState(1);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerProfile | null>(null);

  const handleSegmentChange = (seg: CustomerSegmentKey | 'ALL') => {
    setActiveSegment(seg);
    setPage(1);
  };

  const filteredCustomers = useMemo(() => {
    const rawQ = searchQuery.trim().toLowerCase();
    const compactQ = normalizePhoneInput(searchQuery).replace(/[^\d]/g, '');

    const list = customers.filter((c) => {
      if (activeSegment !== 'ALL' && c.segment !== activeSegment) return false;
      if (selectedGov !== 'ALL' && !c.governoratesUsed.includes(selectedGov)) return false;

      if (behaviorFilter === 'RETURNING' && c.customerType !== 'returning') return false;
      if (behaviorFilter === 'NEW' && c.customerType !== 'new') return false;
      if (behaviorFilter === 'COUPON' && c.usedCoupons.length === 0) return false;
      if (behaviorFilter === 'WALLET' && !c.usedWalletPayment) return false;
      if (behaviorFilter === 'COD' && !c.usedCodPayment) return false;

      if (!rawQ) return true;

      const matchesText =
        c.name.toLowerCase().includes(rawQ) ||
        c.alternateNames.some((n) => n.toLowerCase().includes(rawQ)) ||
        c.governorate.toLowerCase().includes(rawQ) ||
        c.latestAddress.toLowerCase().includes(rawQ) ||
        c.phone.toLowerCase().includes(rawQ);

      const matchesDigits =
        compactQ.length >= 3 &&
        (c.phone.replace(/[^\d]/g, '').includes(compactQ) ||
          (c.whatsappPhone && c.whatsappPhone.includes(compactQ)));

      return matchesText || Boolean(matchesDigits);
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'orders_desc':
          return b.validOrdersCount - a.validOrdersCount || b.totalSpend - a.totalSpend;
        case 'recent_desc':
          return new Date(b.lastOrderAt).getTime() - new Date(a.lastOrderAt).getTime();
        case 'oldest_desc':
          return b.daysSinceLastOrder - a.daysSinceLastOrder;
        case 'aov_desc':
          return b.averageOrderValue - a.averageOrderValue;
        case 'spend_desc':
        default:
          return b.totalSpend - a.totalSpend || b.validOrdersCount - a.validOrdersCount;
      }
    });
  }, [customers, searchQuery, activeSegment, selectedGov, behaviorFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedCustomers = filteredCustomers.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    activeSegment !== 'ALL' ||
    selectedGov !== 'ALL' ||
    behaviorFilter !== 'ALL';

  const resetFilters = () => {
    setSearchQuery('');
    setActiveSegment('ALL');
    setSelectedGov('ALL');
    setBehaviorFilter('ALL');
    setPage(1);
  };

  const handleExportCsv = () => {
    const header = [
      'الاسم',
      'رقم الهاتف',
      'المحافظة',
      'التصنيف',
      'النوع',
      'الطلبات الصالحة',
      'الطلبات الملغاة',
      'إجمالي الإنفاق (ج.م)',
      'متوسط الطلب (ج.م)',
      'آخر طلب',
      'الكوبونات',
    ];

    const escapeCsv = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;

    const rows = filteredCustomers.map((c) => [
      escapeCsv(c.name),
      escapeCsv(c.phone),
      escapeCsv(c.governorate),
      escapeCsv(SEGMENT_META[c.segment].label),
      escapeCsv(
        c.customerType === 'returning'
          ? 'عميل متكرر'
          : c.customerType === 'new'
            ? 'عميل جديد'
            : 'ملغى فقط'
      ),
      c.validOrdersCount,
      c.cancelledOrdersCount,
      Math.round(c.totalSpend),
      Math.round(c.averageOrderValue),
      escapeCsv(new Date(c.lastOrderAt).toLocaleDateString('ar-EG')),
      escapeCsv(c.usedCoupons.join(' | ')),
    ]);

    const csvString = '\uFEFF' + [header.map(escapeCsv).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `yuriglow-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const formatDaysAgo = (days: number, dateStr: string) => {
    if (days === 0) return 'اليوم';
    if (days === 1) return 'أمس';
    if (days < 30) return `منذ ${days} يوم`;
    return new Date(dateStr).toLocaleDateString('ar-EG');
  };

  return (
    <div>
      {/* Page Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: 'var(--spacing-xl)',
        }}
      >
        <div>
          <h1 style={{ margin: 0, color: 'var(--color-primary-dark)' }}>
            إدارة العملاء وتصنيفاتهم (Customers) 👥
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.9rem', color: 'var(--color-text-light)' }}>
            سجل طلبات كل عميل، إجمالي الإنفاق، العملاء الجدد مقابل المتكررين، وتقسيم الشرائح (Segments)
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredCustomers.length === 0}
          style={{
            backgroundColor: 'var(--color-primary)',
            color: 'white',
            border: 'none',
            padding: '10px 18px',
            borderRadius: '8px',
            fontWeight: 700,
            fontSize: '0.9rem',
            cursor: filteredCustomers.length === 0 ? 'not-allowed' : 'pointer',
            opacity: filteredCustomers.length === 0 ? 0.6 : 1,
            fontFamily: 'inherit',
          }}
        >
          📥 تصدير العملاء (CSV)
        </button>
      </div>

      {/* 6 KPI Summary Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 'var(--spacing-md)',
          marginBottom: 'var(--spacing-xl)',
        }}
      >
        <div style={{ backgroundColor: 'white', padding: 'var(--spacing-lg)', borderRadius: 'var(--border-radius-lg)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ fontSize: '0.88rem', color: 'var(--color-text-light)', marginBottom: '6px' }}>إجمالي العملاء 👥</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--color-primary-dark)' }}>{summary.totalCustomers}</div>
          <div style={{ fontSize: '0.76rem', color: 'var(--color-text-light)', marginTop: '4px' }}>
            نشطون (غير ملغى): <strong>{summary.activeCustomers}</strong>
          </div>
        </div>

        <div style={{ backgroundColor: 'white', padding: 'var(--spacing-lg)', borderRadius: 'var(--border-radius-lg)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ fontSize: '0.88rem', color: 'var(--color-text-light)', marginBottom: '6px' }}>العملاء الجدد (طلب واحد) 🆕</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: '#2563eb' }}>{summary.newCustomersCount}</div>
          <div style={{ fontSize: '0.76rem', color: 'var(--color-text-light)', marginTop: '4px' }}>
            من النشطين:{' '}
            <strong dir="ltr">
              {summary.activeCustomers > 0
                ? Math.round((summary.newCustomersCount / summary.activeCustomers) * 1000) / 10
                : 0}
              %
            </strong>
          </div>
        </div>

        <div style={{ backgroundColor: 'white', padding: 'var(--spacing-lg)', borderRadius: 'var(--border-radius-lg)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ fontSize: '0.88rem', color: 'var(--color-text-light)', marginBottom: '6px' }}>العملاء المتكررون (2+ طلب) 🔁</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: '#16a34a' }}>{summary.returningCustomersCount}</div>
          <div style={{ fontSize: '0.76rem', color: '#15803d', marginTop: '4px' }}>
            معدل التكرار: <strong dir="ltr">{summary.repeatCustomerRate}%</strong>
          </div>
        </div>

        <div style={{ backgroundColor: 'white', padding: 'var(--spacing-lg)', borderRadius: 'var(--border-radius-lg)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ fontSize: '0.88rem', color: 'var(--color-text-light)', marginBottom: '6px' }}>متوسط قيمة العميل (LTV) 💎</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--color-primary)' }}>
            {formatPrice(summary.averageCustomerSpend)}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--color-text-light)', marginTop: '4px' }}>
            متوسط إنفاق العميل النشط
          </div>
        </div>

        <div style={{ backgroundColor: 'white', padding: 'var(--spacing-lg)', borderRadius: 'var(--border-radius-lg)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ fontSize: '0.88rem', color: 'var(--color-text-light)', marginBottom: '6px' }}>مبيعات العملاء الجدد</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 700, color: '#1d4ed8' }}>
            {formatPrice(summary.newCustomersRevenue)}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--color-text-light)', marginTop: '4px' }}>
            الحصة: <strong dir="ltr">{summary.newCustomersRevenueShare}%</strong> من الإنفاق
          </div>
        </div>

        <div style={{ backgroundColor: 'white', padding: 'var(--spacing-lg)', borderRadius: 'var(--border-radius-lg)', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ fontSize: '0.88rem', color: 'var(--color-text-light)', marginBottom: '6px' }}>مبيعات العملاء المتكررين</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 700, color: '#15803d' }}>
            {formatPrice(summary.returningCustomersRevenue)}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--color-text-light)', marginTop: '4px' }}>
            الحصة: <strong dir="ltr">{summary.returningCustomersRevenueShare}%</strong> من الإنفاق
          </div>
        </div>
      </div>

      {/* Charts Row: New vs Returning + Customer Segments */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: 'var(--spacing-xl)',
          marginBottom: 'var(--spacing-xl)',
        }}
      >
        <NewVsReturningChart
          monthlyData={summary.monthlyNewVsReturning}
          newCustomersCount={summary.newCustomersCount}
          returningCustomersCount={summary.returningCustomersCount}
          newCustomersRevenue={summary.newCustomersRevenue}
          returningCustomersRevenue={summary.returningCustomersRevenue}
          repeatCustomerRate={summary.repeatCustomerRate}
        />

        <CustomerSegmentsCard
          segments={summary.segments}
          activeSegment={activeSegment}
          onSelectSegment={handleSegmentChange}
        />
      </div>

      {/* Segment Filter Pills + Search & Filters */}
      <div
        style={{
          backgroundColor: 'white',
          padding: '18px 20px',
          borderRadius: 'var(--border-radius-lg)',
          border: '1px solid var(--color-border)',
          boxShadow: 'var(--shadow-sm)',
          marginBottom: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        {/* Segment Tabs */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <button
            type="button"
            onClick={() => handleSegmentChange('ALL')}
            style={{
              padding: '7px 14px',
              borderRadius: '20px',
              border: activeSegment === 'ALL' ? '1px solid var(--color-primary)' : '1px solid var(--color-border)',
              backgroundColor: activeSegment === 'ALL' ? 'var(--color-primary)' : '#faf9f5',
              color: activeSegment === 'ALL' ? 'white' : 'var(--color-text)',
              fontWeight: 700,
              fontSize: '0.84rem',
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            الكل ({summary.totalCustomers})
          </button>

          {summary.segments.map((seg) => {
            const isActive = activeSegment === seg.key;
            return (
              <button
                key={seg.key}
                type="button"
                onClick={() => handleSegmentChange(seg.key)}
                style={{
                  padding: '7px 14px',
                  borderRadius: '20px',
                  border: isActive ? `1px solid ${seg.color}` : '1px solid var(--color-border)',
                  backgroundColor: isActive ? seg.bgColor : '#faf9f5',
                  color: isActive ? seg.color : 'var(--color-text)',
                  fontWeight: isActive ? 700 : 600,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                {seg.label} ({seg.count})
              </button>
            );
          })}
        </div>

        {/* Search & Dropdowns */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="🔍 ابحث بالاسم، رقم الهاتف، المحافظة، أو العنوان..."
            style={{
              flex: '1 1 260px',
              padding: '10px 14px',
              borderRadius: '8px',
              border: '1px solid var(--color-border)',
              backgroundColor: '#fafafa',
              fontSize: '0.92rem',
              outline: 'none',
              fontFamily: 'inherit',
            }}
          />

          <select
            value={selectedGov}
            onChange={(e) => {
              setSelectedGov(e.target.value);
              setPage(1);
            }}
            style={{
              padding: '10px 12px',
              borderRadius: '8px',
              border: '1px solid var(--color-border)',
              backgroundColor: 'white',
              fontSize: '0.88rem',
              fontFamily: 'inherit',
            }}
          >
            <option value="ALL">جميع المحافظات ({summary.governoratesList.length})</option>
            {summary.governoratesList.map((gov) => (
              <option key={gov} value={gov}>
                {gov}
              </option>
            ))}
          </select>

          <select
            value={behaviorFilter}
            onChange={(e) => {
              setBehaviorFilter(e.target.value as BehaviorFilter);
              setPage(1);
            }}
            style={{
              padding: '10px 12px',
              borderRadius: '8px',
              border: '1px solid var(--color-border)',
              backgroundColor: 'white',
              fontSize: '0.88rem',
              fontFamily: 'inherit',
            }}
          >
            <option value="ALL">كل السلوكيات</option>
            <option value="RETURNING">العملاء المتكررون (2+ طلب)</option>
            <option value="NEW">العملاء الجدد (طلب واحد)</option>
            <option value="COUPON">استخدموا كود خصم</option>
            <option value="WALLET">دفع إلكتروني (إنستاباي/محفظة)</option>
            <option value="COD">الدفع عند الاستلام</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            style={{
              padding: '10px 12px',
              borderRadius: '8px',
              border: '1px solid var(--color-border)',
              backgroundColor: 'white',
              fontSize: '0.88rem',
              fontFamily: 'inherit',
            }}
          >
            <option value="spend_desc">الترتيب: الأعلى إنفاقاً</option>
            <option value="orders_desc">الترتيب: الأكثر طلباً</option>
            <option value="recent_desc">الترتيب: الأحدث طلباً</option>
            <option value="oldest_desc">الترتيب: الأقدم طلباً (خاملون)</option>
            <option value="aov_desc">الترتيب: الأعلى متوسط طلب</option>
          </select>
        </div>

        {/* Status Bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.85rem',
            color: 'var(--color-text-light)',
            borderTop: '1px solid #f1f0e8',
            paddingTop: '10px',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <span>
            عرض <strong>{filteredCustomers.length}</strong> عميل من أصل <strong>{customers.length}</strong>
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-primary)',
                fontWeight: 700,
                cursor: 'pointer',
                textDecoration: 'underline',
                fontFamily: 'inherit',
              }}
            >
              إعادة ضبط الفلاتر
            </button>
          )}
        </div>
      </div>

      {/* Customers Table */}
      <div
        style={{
          backgroundColor: 'white',
          borderRadius: 'var(--border-radius-lg)',
          border: '1px solid var(--color-border)',
          boxShadow: 'var(--shadow-sm)',
          overflowX: 'auto',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'right', minWidth: '820px' }}>
          <thead>
            <tr style={{ backgroundColor: '#faf8f2', borderBottom: '2px solid var(--color-border)' }}>
              <th style={{ padding: '14px 16px' }}>العميل</th>
              <th style={{ padding: '14px 16px' }}>التصنيف (Segment)</th>
              <th style={{ padding: '14px 16px' }}>المحافظة</th>
              <th style={{ padding: '14px 16px' }}>الطلبات</th>
              <th style={{ padding: '14px 16px' }}>إجمالي الإنفاق</th>
              <th style={{ padding: '14px 16px' }}>متوسط الطلب</th>
              <th style={{ padding: '14px 16px' }}>آخر طلب</th>
              <th style={{ padding: '14px 16px' }}>إجراء</th>
            </tr>
          </thead>
          <tbody>
            {pagedCustomers.map((customer) => {
              const segMeta = SEGMENT_META[customer.segment];
              return (
                <tr
                  key={customer.id}
                  onClick={() => setSelectedCustomer(customer)}
                  style={{
                    borderBottom: '1px solid var(--color-border)',
                    cursor: 'pointer',
                    transition: 'background-color 0.15s',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#faf9f4')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ fontWeight: 700, color: 'var(--color-text)' }}>{customer.name}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--color-text-light)', display: 'flex', gap: '8px', alignItems: 'center', marginTop: '2px' }}>
                      <span dir="ltr">{customer.phone}</span>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          padding: '1px 6px',
                          borderRadius: '8px',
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
                          fontWeight: 700,
                        }}
                      >
                        {customer.customerType === 'returning'
                          ? 'متكرر'
                          : customer.customerType === 'new'
                            ? 'جديد'
                            : 'ملغى'}
                      </span>
                    </div>
                  </td>

                  <td style={{ padding: '14px 16px' }}>
                    <span
                      style={{
                        display: 'inline-block',
                        padding: '4px 10px',
                        borderRadius: '12px',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        backgroundColor: segMeta.bgColor,
                        color: segMeta.color,
                      }}
                    >
                      {segMeta.label}
                    </span>
                  </td>

                  <td style={{ padding: '14px 16px', fontSize: '0.9rem' }}>{customer.governorate}</td>

                  <td style={{ padding: '14px 16px' }}>
                    <strong style={{ color: 'var(--color-text)' }}>{customer.validOrdersCount}</strong>{' '}
                    <span style={{ fontSize: '0.8rem', color: 'var(--color-text-light)' }}>صالح</span>
                    {customer.cancelledOrdersCount > 0 && (
                      <div style={{ fontSize: '0.74rem', color: '#dc2626' }}>
                        ({customer.cancelledOrdersCount} ملغى)
                      </div>
                    )}
                  </td>

                  <td style={{ padding: '14px 16px', fontWeight: 700, color: 'var(--color-primary-dark)' }}>
                    {formatPrice(customer.totalSpend)}
                  </td>

                  <td style={{ padding: '14px 16px', fontSize: '0.9rem', color: 'var(--color-text-light)' }}>
                    {formatPrice(customer.averageOrderValue)}
                  </td>

                  <td style={{ padding: '14px 16px', fontSize: '0.84rem', color: 'var(--color-text-light)' }}>
                    <div>{formatDaysAgo(customer.daysSinceLastOrder, customer.lastOrderAt)}</div>
                    <div style={{ fontSize: '0.72rem', opacity: 0.8 }}>
                      {new Date(customer.lastOrderAt).toLocaleDateString('ar-EG')}
                    </div>
                  </td>

                  <td style={{ padding: '14px 16px' }} onClick={(e) => e.stopPropagation()}>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <button
                        type="button"
                        onClick={() => setSelectedCustomer(customer)}
                        style={{
                          backgroundColor: '#f6f5ef',
                          color: 'var(--color-primary-dark)',
                          border: '1px solid var(--color-border)',
                          padding: '6px 12px',
                          borderRadius: '6px',
                          fontWeight: 700,
                          fontSize: '0.8rem',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        سجل الطلبات
                      </button>

                      {customer.whatsappPhone && (
                        <a
                          href={`https://wa.me/${customer.whatsappPhone}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="مراسلة واتساب"
                          style={{
                            backgroundColor: '#e8f8ee',
                            color: '#15803d',
                            padding: '6px 10px',
                            borderRadius: '6px',
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            textDecoration: 'none',
                          }}
                        >
                          واتساب
                        </a>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}

            {pagedCustomers.length === 0 && (
              <tr>
                <td colSpan={8} style={{ padding: '40px', textAlign: 'center', color: 'var(--color-text-light)' }}>
                  لا يوجد عملاء مطابقون لمعايير البحث والتصفية الحالية.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '12px',
            marginTop: '20px',
          }}
        >
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: '1px solid var(--color-border)',
              backgroundColor: 'white',
              cursor: safePage <= 1 ? 'not-allowed' : 'pointer',
              opacity: safePage <= 1 ? 0.5 : 1,
              fontFamily: 'inherit',
            }}
          >
            السابق
          </button>
          <span style={{ fontSize: '0.9rem', color: 'var(--color-text-light)' }}>
            صفحة <strong>{safePage}</strong> من <strong>{totalPages}</strong>
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: '1px solid var(--color-border)',
              backgroundColor: 'white',
              cursor: safePage >= totalPages ? 'not-allowed' : 'pointer',
              opacity: safePage >= totalPages ? 0.5 : 1,
              fontFamily: 'inherit',
            }}
          >
            التالي
          </button>
        </div>
      )}

      {/* Slide-Over Customer Detail & Order History Drawer */}
      <CustomerDetailDrawer
        customer={selectedCustomer}
        onClose={() => setSelectedCustomer(null)}
      />
    </div>
  );
}
