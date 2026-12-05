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
  revalidatePath('/admin/products')
}
