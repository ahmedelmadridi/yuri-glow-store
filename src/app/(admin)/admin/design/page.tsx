import { supabaseAdmin } from '@/lib/supabaseAdmin';
import AdminTabs from '@/components/admin/AdminTabs';
import BannerManager from './BannerManager';
import ColorManager from './ColorManager';
import AnnouncementManager from '../announcements/AnnouncementManager';

export const revalidate = 0;

export default async function AdminDesignPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;

  const [
    { data: banners, error: bannersError },
    { data: settings, error: settingsError },
    { data: announcements, error: announcementsError },
  ] = await Promise.all([
    supabaseAdmin.from('banners').select('*').order('sort_order', { ascending: true }),
    supabaseAdmin.from('store_settings').select('*'),
    supabaseAdmin.from('announcements').select('*').order('created_at', { ascending: true }),
  ]);

  const currentSettings =
    settings?.reduce((acc: Record<string, string>, s: { key: string; value: string }) => {
      acc[s.key] = s.value;
      return acc;
    }, {}) || {};

  const designContent = (
    <div style={{ display: 'grid', gap: 'var(--spacing-2xl)' }}>
      {/* Colors Section */}
      <section>
        <h2 style={{ marginBottom: 'var(--spacing-md)' }}>ألوان المتجر</h2>
        {settingsError && settingsError.code === 'PGRST205' ? (
          <div style={{ backgroundColor: '#fff3cd', color: '#856404', padding: '16px', borderRadius: '8px' }}>
            <strong>تنبيه:</strong> يبدو أنك لم تقم بإنشاء جدول <code>store_settings</code> في قاعدة البيانات. قم بإنشائه للتحكم في الألوان.
          </div>
        ) : (
          <ColorManager initialSettings={currentSettings} />
        )}
      </section>

      {/* Banners Section */}
      <section>
        <h2 style={{ marginBottom: 'var(--spacing-md)' }}>البنرات (الصور المتحركة بالرئيسية)</h2>
        {bannersError ? (
          <div style={{ backgroundColor: '#fff3cd', color: '#856404', padding: '16px', borderRadius: '8px' }}>
            <strong>تنبيه:</strong> يبدو أنك لم تقم بإنشاء جدول <code>banners</code> في قاعدة البيانات بعد. يرجى تنفيذ الكود البرمجي في Supabase SQL Editor أولاً.
          </div>
        ) : (
          <BannerManager initialBanners={banners || []} />
        )}
      </section>
    </div>
  );

  const announcementsContent = announcementsError ? (
    <div style={{ backgroundColor: '#fff3cd', color: '#856404', padding: '16px', borderRadius: '8px' }}>
      <strong>تنبيه:</strong> يبدو أنك لم تقم بإنشاء جدول <code>announcements</code> في قاعدة البيانات بعد. يرجى تنفيذ الكود البرمجي في Supabase SQL Editor أولاً.
    </div>
  ) : (
    <AnnouncementManager initialAnnouncements={announcements || []} />
  );

  return (
    <div>
      <div style={{ marginBottom: 'var(--spacing-lg)' }}>
        <h1 style={{ margin: 0, color: 'var(--color-primary-dark)' }}>تنسيق المتجر وشريط الأخبار</h1>
        <p style={{ margin: '6px 0 0', fontSize: '0.92rem', color: 'var(--color-text-light)' }}>
          التحكم في ألوان المتجر وبنرات الصفحة الرئيسية وأخبار الشريط الإعلاني من مكان واحد.
        </p>
      </div>

      <AdminTabs
        initialTab={tab}
        tabs={[
          {
            id: 'design',
            label: '🎨 ألوان المتجر والبنرات',
            content: designContent,
          },
          {
            id: 'announcements',
            label: '📢 شريط الأخبار الإعلاني',
            badge: (announcements || []).length,
            content: announcementsContent,
          },
        ]}
      />
    </div>
  );
}
