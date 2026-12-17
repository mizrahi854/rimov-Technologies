import { BASE_PATH } from '@/config/base-path';

/** Public URL of a site file, usable in the browser (public bucket, or the local dev route). */
export function siteFileUrl(path: string) {
  if (!path) return '';
  const sb = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return sb ? `${sb}/storage/v1/object/public/site-media/${path}` : `${BASE_PATH}/api/site/media/${path}`;
}
