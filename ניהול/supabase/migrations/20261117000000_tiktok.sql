-- RIMOV Workspace · TikTok references
-- A reference can now be a TikTok video/photo post. content_key is "tt_{numeric id}"
-- (fits the existing key pattern and can never collide with an Instagram shortcode's
-- canonical form), kind is 'tiktok', canonical_url is the tiktok.com address.

alter table public.ref_items drop constraint if exists ref_items_kind_check;
alter table public.ref_items add constraint ref_items_kind_check
  check (kind in ('post', 'reel', 'video', 'file', 'tiktok'));

alter table public.ref_items drop constraint if exists ref_items_canonical_url_check;
alter table public.ref_items add constraint ref_items_canonical_url_check check (
  canonical_url ~ '^https://www\.instagram\.com/(p|reel|tv)/[A-Za-z0-9_-]{5,64}/$'
  or canonical_url ~ '^https://www\.tiktok\.com/@[A-Za-z0-9._]{0,64}/(video|photo)/[0-9]{8,25}$'
);

-- The platform and the key must agree.
alter table public.ref_items add constraint ref_items_tiktok_key check (
  (kind = 'tiktok') = (coalesce(content_key, '') ~ '^tt_[0-9]{8,25}$')
);
