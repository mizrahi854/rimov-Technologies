'use client';

import { useCallback, useState } from 'react';
import { requestUpload } from '../actions';

export const ACCEPT = 'video/mp4,video/quicktime,video/x-m4v,video/webm,image/jpeg,image/png,image/webp,image/heic';
const TYPES = new Set(ACCEPT.split(','));
export const MAX_MB = 50;

export interface Uploaded {
  path: string;
  type: string;
  size: number;
}

/**
 * Uploads a file straight from the browser to storage (Supabase signed URL, or the
 * local dev route) with progress. The server picks the path; nothing is saved to
 * the reference until the caller attaches it.
 */
export function useUpload() {
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const upload = useCallback(async (file: File): Promise<Uploaded | null> => {
    setError(null);
    const type = file.type || (file.name.toLowerCase().endsWith('.mov') ? 'video/quicktime' : '');
    if (!TYPES.has(type)) {
      setError('סוג הקובץ לא נתמך. אפשר סרטון (MP4, MOV) או תמונה.');
      return null;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`הקובץ גדול מ־${MAX_MB}MB.`);
      return null;
    }
    const target = await requestUpload(type, file.size);
    if (!target.ok) {
      setError(target.error);
      return null;
    }
    setProgress(0);
    const ok = await new Promise<boolean>((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', target.data.url);
      xhr.setRequestHeader('content-type', type);
      if (target.data.kind === 'supabase') xhr.setRequestHeader('x-upsert', 'false');
      xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(e.loaded / e.total);
      xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
      xhr.onerror = () => resolve(false);
      xhr.send(file);
    });
    setProgress(null);
    if (!ok) {
      setError('ההעלאה נכשלה. הקובץ לא נשמר, אפשר לנסות שוב.');
      return null;
    }
    return { path: target.data.path, type, size: file.size };
  }, []);

  return { upload, progress, error, setError };
}
