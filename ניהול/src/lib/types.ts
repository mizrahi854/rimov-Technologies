import type { RefKind } from './instagram';

export interface CategoryRef {
  id: string;
  name: string;
}

export interface RefMedia {
  path: string;
  type: string;
  size: number;
  /** Short-lived viewing URL, added by the server. */
  url?: string | null;
}

export interface RefItem {
  id: string;
  /** Instagram shortcode; null for a file-only item. */
  contentKey: string | null;
  kind: RefKind | 'file';
  /** Canonical Instagram URL; null for a file-only item. */
  url: string | null;
  source: 'shortcut' | 'paste' | 'import' | 'share_target' | 'upload';
  media: RefMedia | null;
  title: string | null;
  note: string | null;
  createdAt: string;
  categories: CategoryRef[];
}

export interface Category {
  id: string;
  name: string;
  count: number;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface ItemList {
  total: number;
  items: RefItem[];
}

export interface Summary {
  pending: number;
  total: number;
  categories: number;
}

export interface TokenInfo {
  id: string;
  label: string;
  hint: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

export type View = 'pending' | 'all' | 'category';

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string; code?: string };

export function formatSize(bytes: number) {
  return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)}MB` : `${Math.max(1, Math.round(bytes / 1024))}KB`;
}
