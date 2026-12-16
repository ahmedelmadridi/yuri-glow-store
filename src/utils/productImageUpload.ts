import { supabase } from '@/lib/supabase';
import { compressImage } from '@/utils/imageCompression';

/**
 * Compresses an image file to WebP and uploads it to the `product-images` bucket.
 */
export async function uploadCompressedProductImage(
  file: File,
  filePrefix: string = ''
): Promise<string> {
  const compressed = await compressImage(file, {
    maxWidth: 1200,
    maxHeight: 1200,
    quality: 0.82,
    targetFormat: 'image/webp',
  });

  const randomPart = Math.random().toString(36).substring(2, 15);
  const safePrefix = filePrefix ? `${filePrefix}_` : '';
  const fileName = `${safePrefix}${randomPart}_${Date.now()}.webp`;
  const filePath = `public/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from('product-images')
    .upload(filePath, compressed.file, {
      contentType: 'image/webp',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data: publicUrlData } = supabase.storage
    .from('product-images')
    .getPublicUrl(filePath);

  return publicUrlData.publicUrl;
}
