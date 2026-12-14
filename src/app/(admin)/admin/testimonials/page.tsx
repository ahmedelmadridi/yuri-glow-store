import { redirect } from 'next/navigation';

export default function AdminTestimonialsRedirectPage() {
  redirect('/admin/reviews?tab=testimonials');
}
