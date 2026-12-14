'use server';

import { requireAdmin } from '@/lib/auth';

import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { revalidatePath } from 'next/cache';

// --- Announcements ---

export async function getPublicAnnouncements() {
  try {
    const { data, error } = await supabaseAdmin
      .from('announcements')
      .select('text')
      .eq('is_active', true)
      .order('created_at', { ascending: true });
      
    if (error) throw new Error(error.message);
    return { success: true, data };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function addAnnouncement(text: string) {
  await requireAdmin();
  try {
    const { data, error } = await supabaseAdmin
      .from('announcements')
      .insert({ text, is_active: true })
      .select()
      .single();

    if (error) throw new Error(error.message);
    revalidatePath('/', 'layout');
    revalidatePath('/admin/design');
    return { success: true, data };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function toggleAnnouncement(id: string, is_active: boolean) {
  await requireAdmin();
  try {
    const { error } = await supabaseAdmin
      .from('announcements')
      .update({ is_active })
      .eq('id', id);

    if (error) throw new Error(error.message);
    revalidatePath('/', 'layout');
    revalidatePath('/admin/design');
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deleteAnnouncement(id: string) {
  await requireAdmin();
  try {
    const { error } = await supabaseAdmin
      .from('announcements')
      .delete()
      .eq('id', id);

    if (error) throw new Error(error.message);
    revalidatePath('/', 'layout');
    revalidatePath('/admin/design');
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// --- Banners ---

export async function addBanner(image_url: string, sort_order: number) {
  await requireAdmin();
  try {
    const { data, error } = await supabaseAdmin
      .from('banners')
      .insert({ image_url, sort_order, is_active: true })
      .select()
      .single();

    if (error) throw new Error(error.message);
    revalidatePath('/', 'layout');
    revalidatePath('/admin/design');
    return { success: true, data };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deleteBanner(id: string, fileName: string) {
  await requireAdmin();
  try {
    // 1. Delete from DB
    const { error: dbError } = await supabaseAdmin
      .from('banners')
      .delete()
      .eq('id', id);

    if (dbError) throw new Error(dbError.message);

    // 2. Delete from storage using admin
    const { error: storageError } = await supabaseAdmin.storage
      .from('product-images')
      .remove([`banners/${fileName}`]);

    if (storageError) console.error('Failed to delete image from storage:', storageError);

    revalidatePath('/', 'layout');
    revalidatePath('/admin/design');
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// --- Screenshot Reviews ---

export async function addScreenshotReview(image_url: string, sort_order: number) {
  await requireAdmin();
  try {
    const { data, error } = await supabaseAdmin
      .from('screenshot_reviews')
      .insert({ image_url, sort_order, is_active: true })
      .select()
      .single();

    if (error) throw new Error(error.message);
    revalidatePath('/', 'layout');
    revalidatePath('/admin/reviews');
    return { success: true, data };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deleteScreenshotReview(id: string, fileName: string) {
  await requireAdmin();
  try {
    const { error: dbError } = await supabaseAdmin
      .from('screenshot_reviews')
      .delete()
      .eq('id', id);

    if (dbError) throw new Error(dbError.message);

    const { error: storageError } = await supabaseAdmin.storage
      .from('product-images')
      .remove([`testimonials/${fileName}`]);

    if (storageError) console.error('Failed to delete image from storage:', storageError);

    revalidatePath('/', 'layout');
    revalidatePath('/admin/reviews');
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}


// --- Store Settings ---

export async function getStoreSettings() {
  try {
    const { data, error } = await supabaseAdmin
      .from('store_settings')
      .select('*');
      
    // It's okay if the table doesn't exist yet, we just return empty array
    if (error && error.code !== 'PGRST205') throw new Error(error.message);
    return { success: true, data: data || [] };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function updateStoreSetting(key: string, value: string) {
  await requireAdmin();
  try {
    // Upsert logic: Check if exists, then update or insert
    const { data: existing } = await supabaseAdmin
      .from('store_settings')
      .select('id')
      .eq('key', key)
      .maybeSingle();

    let res;
    if (existing) {
      res = await supabaseAdmin
        .from('store_settings')
        .update({ value })
        .eq('id', existing.id);
    } else {
      res = await supabaseAdmin
        .from('store_settings')
        .insert({ key, value });
    }

    if (res.error) throw new Error(res.error.message);
    revalidatePath('/', 'layout');
    revalidatePath('/admin/design');
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
