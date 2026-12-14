"use client";

import Link from 'next/link';
import styles from './layout.module.css';
import { usePathname } from 'next/navigation';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isLoginPage = pathname === '/admin/login';

  return (
    <div className={styles.adminLayout} dir="rtl">
      {/* Sidebar */}
      {!isLoginPage && (
      <aside className={styles.sidebar}>
        <div className={styles.sidebarHeader}>
          <h2>Yuri Glow Admin</h2>
        </div>
        <nav className={styles.nav}>
          <ul style={{ listStyle: 'none', padding: '0 8px', margin: 0 }}>
            <li style={{ marginBottom: '4px' }}>
              <Link href="/admin" style={{ display: 'block', padding: '8px 12px', color: 'white', textDecoration: 'none', borderRadius: '4px', backgroundColor: pathname === '/admin' ? 'rgba(255,255,255,0.1)' : 'transparent' }}>لوحة القيادة</Link>
            </li>
            <li style={{ marginBottom: '4px' }}>
              <Link href="/admin/orders" style={{ display: 'block', padding: '8px 12px', color: 'white', textDecoration: 'none', borderRadius: '4px', backgroundColor: pathname.startsWith('/admin/orders') ? 'rgba(255,255,255,0.1)' : 'transparent' }}>الطلبات الواردة</Link>
            </li>
            <li style={{ marginBottom: '4px' }}>
              <Link href="/admin/customers" style={{ display: 'block', padding: '8px 12px', color: 'white', textDecoration: 'none', borderRadius: '4px', backgroundColor: pathname.startsWith('/admin/customers') ? 'rgba(255,255,255,0.1)' : 'transparent' }}>العملاء والتصنيفات</Link>
            </li>
            <li style={{ marginBottom: '4px' }}>
              <Link href="/admin/products" style={{ display: 'block', padding: '8px 12px', color: 'white', textDecoration: 'none', borderRadius: '4px', backgroundColor: pathname.startsWith('/admin/products') ? 'rgba(255,255,255,0.1)' : 'transparent' }}>إدارة المنتجات</Link>
            </li>
            <li style={{ marginBottom: '4px' }}>
              <Link href="/admin/design" style={{ display: 'block', padding: '8px 12px', color: 'white', textDecoration: 'none', borderRadius: '4px', backgroundColor: pathname.startsWith('/admin/design') ? 'rgba(255,255,255,0.1)' : 'transparent' }}>تنسيق المتجر</Link>
            </li>
            <li style={{ marginBottom: '4px' }}>
              <Link href="/admin/announcements" style={{ display: 'block', padding: '8px 12px', color: 'white', textDecoration: 'none', borderRadius: '4px', backgroundColor: pathname.startsWith('/admin/announcements') ? 'rgba(255,255,255,0.1)' : 'transparent' }}>شريط الأخبار الإعلاني</Link>
            </li>
            <li style={{ marginBottom: '4px' }}>
              <Link href="/admin/reviews" style={{ display: 'block', padding: '8px 12px', color: 'white', textDecoration: 'none', borderRadius: '4px', backgroundColor: pathname.startsWith('/admin/reviews') ? 'rgba(255,255,255,0.1)' : 'transparent' }}>إدارة التقييمات</Link>
            </li>
            <li style={{ marginBottom: '4px' }}>
              <Link href="/admin/testimonials" style={{ display: 'block', padding: '8px 12px', color: 'white', textDecoration: 'none', borderRadius: '4px', backgroundColor: pathname.startsWith('/admin/testimonials') ? 'rgba(255,255,255,0.1)' : 'transparent' }}>آراء العملاء (صور)</Link>
            </li>
            <li style={{ marginBottom: '4px' }}>
              <Link href="/admin/coupons" style={{ display: 'block', padding: '8px 12px', color: 'white', textDecoration: 'none', borderRadius: '4px', backgroundColor: pathname.startsWith('/admin/coupons') ? 'rgba(255,255,255,0.1)' : 'transparent' }}>أكواد الخصم</Link>
            </li>
            <li style={{ marginBottom: '4px' }}>
              <Link href="/admin/shipping" style={{ display: 'block', padding: '8px 12px', color: 'white', textDecoration: 'none', borderRadius: '4px', backgroundColor: pathname.startsWith('/admin/shipping') ? 'rgba(255,255,255,0.1)' : 'transparent' }}>أسعار الشحن</Link>
            </li>
            <li style={{ marginBottom: '4px' }}>
              <Link href="/admin/payment" style={{ display: 'block', padding: '8px 12px', color: 'white', textDecoration: 'none', borderRadius: '4px', backgroundColor: pathname.startsWith('/admin/payment') ? 'rgba(255,255,255,0.1)' : 'transparent' }}>طرق الدفع</Link>
            </li>
            <li style={{ marginBottom: '4px' }}>
              <Link href="/admin/telegram" style={{ display: 'block', padding: '8px 12px', color: 'white', textDecoration: 'none', borderRadius: '4px', backgroundColor: pathname.startsWith('/admin/telegram') ? 'rgba(255,255,255,0.1)' : 'transparent' }}>إشعارات تليجرام ✈️</Link>
            </li>
            <li style={{ marginBottom: '4px' }}>
              <Link href="/admin/security" style={{ display: 'block', padding: '8px 12px', color: 'white', textDecoration: 'none', borderRadius: '4px', backgroundColor: pathname.startsWith('/admin/security') ? 'rgba(255,255,255,0.1)' : 'transparent' }}>الأمان وكلمة المرور 🔐</Link>
            </li>
          </ul>
          <button 
            onClick={async () => {
              const { logoutAdmin } = await import('@/app/actions/admin-auth');
              await logoutAdmin();
              document.cookie = "admin_session=; path=/; max-age=0; SameSite=Lax";
              window.location.href = '/admin/login';
            }}
            style={{ 
              marginTop: 'auto', 
              borderTop: '1px solid rgba(255,255,255,0.1)', 
              display: 'block', 
              padding: '12px 16px', 
              color: '#ff6b6b', 
              backgroundColor: 'transparent',
              border: 'none',
              borderBottom: '1px solid rgba(255,255,255,0.1)',
              width: '100%',
              textAlign: 'right',
              cursor: 'pointer',
              fontSize: '1rem',
              fontWeight: 'bold'
            }}
          >
            تسجيل الخروج
          </button>
          <Link href="/" className={styles.navLink} style={{ display: 'block', padding: '12px 16px', color: 'white', textDecoration: 'none' }}>
            العودة للمتجر
          </Link>
        </nav>
      </aside>
      )}

      {/* Main Content */}
      <main className={styles.mainContent} style={isLoginPage ? { marginRight: 0 } : {}}>
        {children}
      </main>
    </div>
  );
}
