-- MoveUrBull: customer move photos + longer move descriptions.
-- Run in the Supabase SQL editor (after the earlier migrations). Safe to re-run.

-- 1) Where a booking's photo file paths are stored.
alter table public.jobs
  add column if not exists photo_paths text[] not null default '{}';

-- 2) Private storage bucket for the photos (not publicly readable).
--    Uploads happen through one-time signed upload URLs issued by
--    /api/book/photos; the operator views them through short-lived signed
--    URLs from /api/admin/job-photos. No public policies are needed.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'move-photos',
  'move-photos',
  false,
  10485760, -- 10 MB per photo
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
