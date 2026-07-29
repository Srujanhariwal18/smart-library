-- ============================================================
-- SMART LIBRARY — SUPABASE STORAGE SETUP SCRIPT
-- Run this script in the SQL Editor of your Supabase Dashboard
-- to instantiate all storage buckets and Row-Level Security policies.
-- ============================================================

-- 1. Create 'question-papers' bucket for Exam Paper PDF storage
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('question-papers', 'question-papers', true, 52428800, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY['application/pdf'];

-- 2. Create 'exam-papers' bucket alias for Exam Paper PDF storage
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('exam-papers', 'exam-papers', true, 52428800, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY['application/pdf'];

-- 3. Create 'ebooks' bucket for PDF e-book storage
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('ebooks', 'ebooks', true, 52428800, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY['application/pdf'];

-- 4. Create 'library' bucket for general library media (book covers, etc.)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('library', 'library', true, 52428800, NULL)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 52428800;

-- ============================================================
-- STORAGE RLS POLICIES
-- ============================================================

-- A. Policies for 'question-papers' bucket
DROP POLICY IF EXISTS "Public Read Question Papers" ON storage.objects;
CREATE POLICY "Public Read Question Papers" ON storage.objects
  FOR SELECT USING (bucket_id = 'question-papers');

DROP POLICY IF EXISTS "Authenticated Upload Question Papers" ON storage.objects;
CREATE POLICY "Authenticated Upload Question Papers" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'question-papers');

DROP POLICY IF EXISTS "Authenticated Update Question Papers" ON storage.objects;
CREATE POLICY "Authenticated Update Question Papers" ON storage.objects
  FOR UPDATE USING (bucket_id = 'question-papers');

DROP POLICY IF EXISTS "Authenticated Delete Question Papers" ON storage.objects;
CREATE POLICY "Authenticated Delete Question Papers" ON storage.objects
  FOR DELETE USING (bucket_id = 'question-papers');

-- B. Policies for 'exam-papers' bucket
DROP POLICY IF EXISTS "Public Read Exam Papers" ON storage.objects;
CREATE POLICY "Public Read Exam Papers" ON storage.objects
  FOR SELECT USING (bucket_id = 'exam-papers');

DROP POLICY IF EXISTS "Authenticated Upload Exam Papers" ON storage.objects;
CREATE POLICY "Authenticated Upload Exam Papers" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'exam-papers');

DROP POLICY IF EXISTS "Authenticated Update Exam Papers" ON storage.objects;
CREATE POLICY "Authenticated Update Exam Papers" ON storage.objects
  FOR UPDATE USING (bucket_id = 'exam-papers');

DROP POLICY IF EXISTS "Authenticated Delete Exam Papers" ON storage.objects;
CREATE POLICY "Authenticated Delete Exam Papers" ON storage.objects
  FOR DELETE USING (bucket_id = 'exam-papers');

-- C. Policies for 'ebooks' bucket
DROP POLICY IF EXISTS "Public Read Ebooks" ON storage.objects;
CREATE POLICY "Public Read Ebooks" ON storage.objects
  FOR SELECT USING (bucket_id = 'ebooks');

DROP POLICY IF EXISTS "Authenticated Upload Ebooks" ON storage.objects;
CREATE POLICY "Authenticated Upload Ebooks" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'ebooks');

DROP POLICY IF EXISTS "Authenticated Update Ebooks" ON storage.objects;
CREATE POLICY "Authenticated Update Ebooks" ON storage.objects
  FOR UPDATE USING (bucket_id = 'ebooks');

DROP POLICY IF EXISTS "Authenticated Delete Ebooks" ON storage.objects;
CREATE POLICY "Authenticated Delete Ebooks" ON storage.objects
  FOR DELETE USING (bucket_id = 'ebooks');

-- D. Policies for 'library' bucket
DROP POLICY IF EXISTS "Public Read Library" ON storage.objects;
CREATE POLICY "Public Read Library" ON storage.objects
  FOR SELECT USING (bucket_id = 'library');

DROP POLICY IF EXISTS "Authenticated Upload Library" ON storage.objects;
CREATE POLICY "Authenticated Upload Library" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'library');

DROP POLICY IF EXISTS "Authenticated Update Library" ON storage.objects;
CREATE POLICY "Authenticated Update Library" ON storage.objects
  FOR UPDATE USING (bucket_id = 'library');

DROP POLICY IF EXISTS "Authenticated Delete Library" ON storage.objects;
CREATE POLICY "Authenticated Delete Library" ON storage.objects
  FOR DELETE USING (bucket_id = 'library');
