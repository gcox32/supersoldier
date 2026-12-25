import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_PUBLIC_SUPABASE_URL ??
  import.meta.env.VITE_SUPABASE_URL) as string | undefined;
const anonKey = (import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY ??
  import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!)
  : null;

export const STORAGE_BUCKET = 'ssr-media';

/**
 * Uploads a File to Supabase Storage (`ssr-media`) if configured,
 * otherwise falls back to a local Data URL (for images <= 4MB) or Object URL (for clips)
 * so the desktop app works immediately in Local Sandbox Mode.
 */
export async function uploadMediaFile(file: File, folder: string): Promise<string> {
  if (supabase) {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'bin';
    const safeName = file.name
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 48);
    const path = `${folder}/${Date.now()}_${safeName}.${ext}`;

    const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, {
      cacheControl: '3600',
      upsert: true,
    });
    if (error) {
      throw new Error(`Storage upload failed: ${error.message}`);
    }
    const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
    return data.publicUrl;
  }

  // Local Sandbox Mode fallback
  if (file.type.startsWith('image/') && file.size <= 3 * 1024 * 1024) {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read local image'));
      reader.readAsDataURL(file);
    });
  }
  return URL.createObjectURL(file);
}
