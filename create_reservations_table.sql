-- ============================================================
-- SMART LIBRARY — RESERVATIONS TABLE & RLS POLICIES
-- ============================================================

CREATE TABLE IF NOT EXISTS public.reservations (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES public.users(id) ON DELETE CASCADE,
    book_id INTEGER REFERENCES public.books(id) ON DELETE CASCADE,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'fulfilled', 'cancelled')),
    waitlist_position INTEGER DEFAULT 1,
    reservation_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Enable RLS
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;

-- Policies
DROP POLICY IF EXISTS "Allow select reservations" ON public.reservations;
DROP POLICY IF EXISTS "Allow insert reservations" ON public.reservations;
DROP POLICY IF EXISTS "Allow update reservations" ON public.reservations;

CREATE POLICY "Allow select reservations" ON public.reservations FOR SELECT USING (true);
CREATE POLICY "Allow insert reservations" ON public.reservations FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow update reservations" ON public.reservations FOR UPDATE USING (true);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_reservations_user ON public.reservations(user_id);
CREATE INDEX IF NOT EXISTS idx_reservations_book ON public.reservations(book_id);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON public.reservations(status);
