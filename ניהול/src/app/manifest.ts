import type { MetadataRoute } from 'next';
import { BASE_PATH } from '@/config/base-path';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: `${BASE_PATH}/`,
    name: 'RIMOV',
    short_name: 'RIMOV',
    description: 'מערכות פנימיות של RIMOV Technologies',
    lang: 'he',
    dir: 'rtl',
    start_url: `${BASE_PATH}/`,
    scope: `${BASE_PATH}/`,
    display: 'standalone',
    background_color: '#f1f2f5',
    theme_color: '#f1f2f5',
    icons: [
      { src: `${BASE_PATH}/icons/icon-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: `${BASE_PATH}/icons/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: `${BASE_PATH}/icons/maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [{ name: 'רפרנסים', url: `${BASE_PATH}/references`, icons: [{ src: `${BASE_PATH}/icons/icon-192.png`, sizes: '192x192' }] }],
    // Optional extra for browsers that support Web Share Target (Android Chrome).
    // iPhone sharing goes through the Apple Shortcut, see README.
    share_target: { action: `${BASE_PATH}/references/add`, method: 'GET', params: { title: 'title', text: 'text', url: 'url' } },
  } as MetadataRoute.Manifest;
}
