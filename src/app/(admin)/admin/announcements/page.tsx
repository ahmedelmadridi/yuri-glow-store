import { redirect } from 'next/navigation';

export default function AdminAnnouncementsRedirectPage() {
  redirect('/admin/design?tab=announcements');
}
