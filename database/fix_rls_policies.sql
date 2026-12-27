BEGIN;
-- COMPREHENSIVE ROW LEVEL SECURITY (RLS) & IDOR MITIGATION POLICIES
-- Copy and run this script in your Supabase SQL Editor.

-- 1. Enable RLS on all sensitive tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE borrows ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_activity_logs ENABLE ROW LEVEL SECURITY;

-- Resolve staff privileges from the protected profile, including account suspension.
CREATE OR REPLACE FUNCTION public.current_library_role() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT role FROM public.users WHERE clerk_id = auth.jwt()->>'sub' AND status = 'active'
$$;

-- A signed, administrator-managed Clerk claim authorizes dual-role staff.
CREATE OR REPLACE FUNCTION public.guard_library_profile() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  dual_staff boolean := coalesce(auth.jwt()->>'library_admin' = 'true', false);
BEGIN
  IF current_user NOT IN ('authenticated','anon') THEN RETURN NEW; END IF;
  IF public.current_library_role() = 'admin' THEN RETURN NEW; END IF;
  IF NEW.clerk_id IS DISTINCT FROM (auth.jwt()->>'sub') OR NEW.clerk_id IS NULL
     OR NEW.status <> 'active' THEN RAISE EXCEPTION 'Profile change denied'; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.id <> OLD.id OR NEW.email <> OLD.email OR OLD.status <> NEW.status
       OR (OLD.clerk_id IS NOT NULL AND OLD.clerk_id <> NEW.clerk_id)
       OR (OLD.clerk_id IS NULL AND lower(NEW.email) IS DISTINCT FROM lower(auth.jwt()->>'email'))
       THEN RAISE EXCEPTION 'Profile identity change denied'; END IF;
    IF OLD.role = NEW.role THEN RETURN NEW; END IF;
  ELSIF lower(NEW.email) IS DISTINCT FROM lower(auth.jwt()->>'email') THEN
    RAISE EXCEPTION 'Verified email claim required';
  END IF;
  IF NEW.role IN ('admin','librarian') AND NOT dual_staff THEN
    RAISE EXCEPTION 'Staff assignment requires administrator approval';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_library_profile ON public.users;
CREATE TRIGGER guard_library_profile BEFORE INSERT OR UPDATE ON public.users
FOR EACH ROW EXECUTE FUNCTION public.guard_library_profile();

-- 2. USERS TABLE POLICIES
DROP POLICY IF EXISTS "Users can insert own profile" ON users;
DROP POLICY IF EXISTS "Users can read own profile" ON users;
DROP POLICY IF EXISTS "Users can update own profile" ON users;
DROP POLICY IF EXISTS "Enable read access for all users" ON users;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON users;
DROP POLICY IF EXISTS "Service role full access on users" ON users;

CREATE POLICY "Service role full access on users" ON users FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Users can read own profile or staff can read all" ON users;
CREATE POLICY "Users can read own profile or staff can read all" ON users FOR SELECT TO authenticated
  USING (clerk_id = (auth.jwt()->>'sub') OR (clerk_id IS NULL AND lower(email) = lower(auth.jwt()->>'email')) OR public.current_library_role() IN ('admin', 'librarian'));
CREATE POLICY "Users can insert own profile" ON users FOR INSERT TO authenticated
  WITH CHECK (clerk_id = auth.jwt()->>'sub' OR public.current_library_role() = 'admin');
DROP POLICY IF EXISTS "Link verified legacy profile" ON users;
CREATE POLICY "Link verified legacy profile" ON users FOR UPDATE TO authenticated
  USING (clerk_id IS NULL AND lower(email) = lower(auth.jwt()->>'email'))
  WITH CHECK (clerk_id = auth.jwt()->>'sub');
CREATE POLICY "Users can update own profile" ON users FOR UPDATE TO authenticated
  USING (clerk_id = (auth.jwt()->>'sub') OR public.current_library_role() = 'admin')
  WITH CHECK (clerk_id = (auth.jwt()->>'sub') OR public.current_library_role() = 'admin');

DROP POLICY IF EXISTS "Admin can remove profiles" ON users;
CREATE POLICY "Admin can remove profiles" ON users FOR DELETE TO authenticated
  USING (public.current_library_role() = 'admin');

-- 3. NOTIFICATIONS TABLE POLICIES (Strict User Ownership)
DROP POLICY IF EXISTS "Users can read own notifications" ON notifications;
DROP POLICY IF EXISTS "Users can update own notifications" ON notifications;
DROP POLICY IF EXISTS "Users can delete own notifications" ON notifications;
DROP POLICY IF EXISTS "Service role full access on notifications" ON notifications;

CREATE POLICY "Service role full access on notifications" ON notifications FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Users can read own notifications" ON notifications FOR SELECT TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = (auth.jwt()->>'sub')));
CREATE POLICY "Users can update own notifications" ON notifications FOR UPDATE TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = (auth.jwt()->>'sub')))
  WITH CHECK (user_id IN (SELECT id FROM users WHERE clerk_id = (auth.jwt()->>'sub')));
CREATE POLICY "Users can delete own notifications" ON notifications FOR DELETE TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = (auth.jwt()->>'sub')));

-- 4. WISHLISTS TABLE POLICIES (Strict User Ownership)
DROP POLICY IF EXISTS "Users can manage own wishlist" ON wishlists;
DROP POLICY IF EXISTS "Service role full access on wishlists" ON wishlists;

CREATE POLICY "Service role full access on wishlists" ON wishlists FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Users can manage own wishlist" ON wishlists FOR ALL TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = (auth.jwt()->>'sub')))
  WITH CHECK (user_id IN (SELECT id FROM users WHERE clerk_id = (auth.jwt()->>'sub')));

-- 5. REVIEWS TABLE POLICIES
DROP POLICY IF EXISTS "Anyone can read reviews" ON reviews;
DROP POLICY IF EXISTS "Users can insert own reviews" ON reviews;
DROP POLICY IF EXISTS "Users can update own reviews" ON reviews;
DROP POLICY IF EXISTS "Users or staff can delete reviews" ON reviews;
DROP POLICY IF EXISTS "Service role full access on reviews" ON reviews;

CREATE POLICY "Service role full access on reviews" ON reviews FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Anyone can read reviews" ON reviews FOR SELECT TO public USING (true);
CREATE POLICY "Users can insert own reviews" ON reviews FOR INSERT TO authenticated
  WITH CHECK (user_id IN (SELECT id FROM users WHERE clerk_id = (auth.jwt()->>'sub')));
CREATE POLICY "Users can update own reviews" ON reviews FOR UPDATE TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = (auth.jwt()->>'sub')))
  WITH CHECK (user_id IN (SELECT id FROM users WHERE clerk_id = (auth.jwt()->>'sub')));
CREATE POLICY "Users or staff can delete reviews" ON reviews FOR DELETE TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = (auth.jwt()->>'sub')) OR public.current_library_role() IN ('admin', 'librarian'));

-- 6. RESERVATIONS TABLE POLICIES
DROP POLICY IF EXISTS "Users can view own reservations, staff can view all" ON reservations;
DROP POLICY IF EXISTS "Users can create reservations" ON reservations;
DROP POLICY IF EXISTS "Users can cancel own reservation, staff can update all" ON reservations;
DROP POLICY IF EXISTS "Service role full access on reservations" ON reservations;

CREATE POLICY "Service role full access on reservations" ON reservations FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Users can view own reservations, staff can view all" ON reservations FOR SELECT TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = (auth.jwt()->>'sub')) OR public.current_library_role() IN ('admin', 'librarian'));
CREATE POLICY "Users can create reservations" ON reservations FOR INSERT TO authenticated
  WITH CHECK (user_id IN (SELECT id FROM users WHERE clerk_id = (auth.jwt()->>'sub')));
CREATE POLICY "Users can cancel own reservation, staff can update all" ON reservations FOR UPDATE TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = (auth.jwt()->>'sub')) OR public.current_library_role() IN ('admin', 'librarian'));

-- 7. BORROWS TABLE POLICIES
DROP POLICY IF EXISTS "Users can view own borrows, staff can view all" ON borrows;
DROP POLICY IF EXISTS "Staff can insert/update borrows, users can request" ON borrows;
DROP POLICY IF EXISTS "Service role full access on borrows" ON borrows;

CREATE POLICY "Service role full access on borrows" ON borrows FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Users can view own borrows, staff can view all" ON borrows FOR SELECT TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = (auth.jwt()->>'sub')) OR public.current_library_role() IN ('admin', 'librarian'));
DROP POLICY IF EXISTS "Users can create borrow requests" ON borrows;
CREATE POLICY "Users can create borrow requests" ON borrows FOR INSERT TO authenticated
  WITH CHECK (user_id IN (SELECT id FROM users WHERE clerk_id = (auth.jwt()->>'sub')) OR public.current_library_role() IN ('admin', 'librarian'));
DROP POLICY IF EXISTS "Users can update own borrow requests, staff can update all" ON borrows;
CREATE POLICY "Users can update own borrow requests, staff can update all" ON borrows FOR UPDATE TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = (auth.jwt()->>'sub')) OR public.current_library_role() IN ('admin', 'librarian'));

ALTER TABLE public.borrows DROP CONSTRAINT IF EXISTS borrows_status_check;
ALTER TABLE public.borrows ADD CONSTRAINT borrows_status_check CHECK (
  status IN ('pending_borrow','pending_return','pending_renewal','borrowed','returned','overdue','rejected')
);

-- Inventory follows the loan row in the same transaction. PostgreSQL locks
-- the book while applying the relative change, including the last-copy check.
CREATE OR REPLACE FUNCTION public.adjust_loan_inventory() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  active_states text[] := ARRAY['borrowed','overdue','pending_return','pending_renewal'];
  delta integer := 0;
  target_book integer;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    target_book := OLD.book_id;
    IF OLD.status = ANY(active_states) THEN delta := 1; END IF;
  END IF;
  IF TG_OP <> 'DELETE' THEN
    IF TG_OP = 'UPDATE' AND OLD.book_id <> NEW.book_id THEN
      RAISE EXCEPTION 'Cannot move a loan to another title';
    END IF;
    target_book := NEW.book_id;
    IF NEW.status = ANY(active_states) THEN delta := delta - 1; END IF;
  END IF;
  IF delta <> 0 THEN
    UPDATE public.books SET available_copies = available_copies + delta
      WHERE id = target_book AND available_copies + delta BETWEEN 0 AND total_copies;
    IF NOT FOUND AND TG_OP <> 'DELETE' THEN RAISE EXCEPTION 'Copy count unavailable'; END IF;
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS adjust_loan_inventory ON public.borrows;
CREATE TRIGGER adjust_loan_inventory AFTER INSERT OR UPDATE OR DELETE ON public.borrows
FOR EACH ROW EXECUTE FUNCTION public.adjust_loan_inventory();

COMMIT;
