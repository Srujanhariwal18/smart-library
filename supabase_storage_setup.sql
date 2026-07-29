-- ============================================================
-- SMART LIBRARY — SUPABASE STORAGE SETUP SCRIPT
-- Run this script in the SQL Editor of your Supabase Dashboard
-- to instantiate the storage buckets and Row-Level Security policies.
-- ============================================================

-- 1. Create 'ebooks' bucket for PDF e-book storage
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('ebooks', 'ebooks', true, 52428800, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY['application/pdf'];

-- 2. Create 'library' bucket for general library media (book covers, etc.)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('library', 'library', true, 52428800, NULL)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 52428800;

-- 3. Storage RLS Policies for 'ebooks' bucket

-- Public / Authenticated READ policy for downloading/viewing ebooks
DROP POLICY IF EXISTS "Public Read Ebooks" ON storage.objects;
CREATE POLICY "Public Read Ebooks" ON storage.objects
  FOR SELECT USING (bucket_id = 'ebooks');

-- Authenticated INSERT policy for uploading ebooks
DROP POLICY IF EXISTS "Authenticated Upload Ebooks" ON storage.objects;
CREATE POLICY "Authenticated Upload Ebooks" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'ebooks');

-- Authenticated UPDATE policy for updating existing ebooks
DROP POLICY IF EXISTS "Authenticated Update Ebooks" ON storage.objects;
CREATE POLICY "Authenticated Update Ebooks" ON storage.objects
  FOR UPDATE USING (bucket_id = 'ebooks');

-- Authenticated DELETE policy for deleting ebooks
DROP POLICY IF EXISTS "Authenticated Delete Ebooks" ON storage.objects;
CREATE POLICY "Authenticated Delete Ebooks" ON storage.objects
  FOR DELETE USING (bucket_id = 'ebooks');

-- 4. Storage RLS Policies for 'library' bucket

-- Public / Authenticated READ policy for covers and general library media
DROP POLICY IF EXISTS "Public Read Library" ON storage.objects;
CREATE POLICY "Public Read Library" ON storage.objects
  FOR SELECT USING (bucket_id = 'library');

-- Authenticated INSERT policy for covers
DROP POLICY IF EXISTS "Authenticated Upload Library" ON storage.objects;
CREATE POLICY "Authenticated Upload Library" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'library');

-- Authenticated UPDATE policy
DROP POLICY IF EXISTS "Authenticated Update Library" ON storage.objects;
CREATE POLICY "Authenticated Update Library" ON storage.objects
  FOR UPDATE USING (bucket_id = 'library');

-- Authenticated DELETE policy
DROP POLICY IF EXISTS "Authenticated Delete Library" ON storage.objects;
CREATE POLICY "Authenticated Delete Library" ON storage.objects
  FOR DELETE USING (bucket_id = 'library');
