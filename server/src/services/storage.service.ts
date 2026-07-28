import { randomUUID } from 'crypto';
import { supabase } from '../config/supabase';
import { env } from '../config/env';
import { AppError } from '../errors/AppError';

function parseBase64Image(dataUrl: string): { buffer: Buffer; extension: string } {
  const match = dataUrl.match(/^data:image\/(png|jpe?g|gif|webp);base64,(.+)$/i);

  if (!match) {
    throw new AppError('Invalid image format', 400, 'INVALID_IMAGE');
  }

  const [, extension, base64Data] = match;
  return { buffer: Buffer.from(base64Data, 'base64'), extension: extension.toLowerCase() };
}

export async function uploadImage(dataUrl: string): Promise<string> {
  const { buffer, extension } = parseBase64Image(dataUrl);
  const path = `${randomUUID()}.${extension}`;

  const { error } = await supabase.storage.from(env.SUPABASE_BUCKET).upload(path, buffer, {
    contentType: `image/${extension}`,
  });

  if (error) {
    throw new AppError(`Image upload failed: ${error.message}`, 502, 'UPLOAD_FAILED');
  }

  const { data } = supabase.storage.from(env.SUPABASE_BUCKET).getPublicUrl(path);

  return data.publicUrl;
}
