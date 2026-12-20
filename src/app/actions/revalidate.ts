'use server'

import { revalidatePath } from 'next/cache'

export async function revalidateStore() {
  revalidatePath('/', 'layout')
  revalidatePath('/')
  revalidatePath('/ar')
  revalidatePath('/en')
  revalidatePath('/products')
  revalidatePath('/ar/products')
  revalidatePath('/en/products')
  revalidatePath('/bundles')
  revalidatePath('/ar/bundles')
  revalidatePath('/en/bundles')
  revalidatePath('/(store)/[locale]/products/[slug]', 'page')
  revalidatePath('/sitemap.xml')
  revalidatePath('/api/feed/csv')
  revalidatePath('/admin/products')
  revalidatePath('/admin/bundles')
}
