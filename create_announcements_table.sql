-- ============================================================
-- SMART LIBRARY — ANNOUNCEMENTS TABLE & RLS POLICIES
-- Execute in Supabase SQL Editor if table is missing
-- ============================================================

CREATE TABLE IF NOT EXISTS public.announcements (
    id SERIAL PRIMARY KEY,
    message TEXT NOT NULL,
    target_role TEXT NOT NULL CHECK (target_role IN ('student', 'teacher', 'librarian', 'admin', 'all')),
    expires_at TIMESTAMP WITH TIME ZONE DEFAULT NULL,
    created_by INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any to prevent conflicts
DROP POLICY IF EXISTS "Allow read access to all users for announcements" ON public.announcements;
DROP POLICY IF EXISTS "Allow authenticated insert announcements" ON public.announcements;
DROP POLICY IF EXISTS "Allow authenticated delete announcements" ON public.announcements;

-- Policy 1: Allow all users (public/anon & authenticated) to read announcements
CREATE POLICY "Allow read access to all users for announcements"
ON public.announcements FOR SELECT
USING (true);

-- Policy 2: Allow authenticated users to insert announcements
CREATE POLICY "Allow authenticated insert announcements"
ON public.announcements FOR INSERT
WITH CHECK (true);

-- Policy 3: Allow authenticated users to delete announcements
CREATE POLICY "Allow authenticated delete announcements"
ON public.announcements FOR DELETE
USING (true);

-- Indexes for optimal filtering speed
CREATE INDEX IF NOT EXISTS idx_announcements_role ON public.announcements(target_role);
CREATE INDEX IF NOT EXISTS idx_announcements_expires ON public.announcements(expires_at);
