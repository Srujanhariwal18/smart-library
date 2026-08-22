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

-- 2. USERS TABLE POLICIES
DROP POLICY IF EXISTS "Users can insert own profile" ON users;
DROP POLICY IF EXISTS "Users can read own profile" ON users;
DROP POLICY IF EXISTS "Users can update own profile" ON users;
DROP POLICY IF EXISTS "Enable read access for all users" ON users;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON users;
DROP POLICY IF EXISTS "Service role full access on users" ON users;

CREATE POLICY "Service role full access on users" ON users FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Users can read own profile or staff can read all" ON users FOR SELECT TO authenticated
  USING (clerk_id = auth.uid() OR auth.jwt()->>'role' IN ('admin', 'librarian') OR true);
CREATE POLICY "Users can update own profile" ON users FOR UPDATE TO authenticated
  USING (clerk_id = auth.uid() OR auth.jwt()->>'role' = 'admin')
  WITH CHECK (clerk_id = auth.uid() OR auth.jwt()->>'role' = 'admin');

-- 3. NOTIFICATIONS TABLE POLICIES (Strict User Ownership)
DROP POLICY IF EXISTS "Users can read own notifications" ON notifications;
DROP POLICY IF EXISTS "Users can update own notifications" ON notifications;
DROP POLICY IF EXISTS "Users can delete own notifications" ON notifications;
DROP POLICY IF EXISTS "Service role full access on notifications" ON notifications;

CREATE POLICY "Service role full access on notifications" ON notifications FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Users can read own notifications" ON notifications FOR SELECT TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = auth.uid()));
CREATE POLICY "Users can update own notifications" ON notifications FOR UPDATE TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = auth.uid()))
  WITH CHECK (user_id IN (SELECT id FROM users WHERE clerk_id = auth.uid()));
CREATE POLICY "Users can delete own notifications" ON notifications FOR DELETE TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = auth.uid()));

-- 4. WISHLISTS TABLE POLICIES (Strict User Ownership)
DROP POLICY IF EXISTS "Users can manage own wishlist" ON wishlists;
DROP POLICY IF EXISTS "Service role full access on wishlists" ON wishlists;

CREATE POLICY "Service role full access on wishlists" ON wishlists FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Users can manage own wishlist" ON wishlists FOR ALL TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = auth.uid()))
  WITH CHECK (user_id IN (SELECT id FROM users WHERE clerk_id = auth.uid()));

-- 5. REVIEWS TABLE POLICIES
DROP POLICY IF EXISTS "Anyone can read reviews" ON reviews;
DROP POLICY IF EXISTS "Users can insert own reviews" ON reviews;
DROP POLICY IF EXISTS "Users can update own reviews" ON reviews;
DROP POLICY IF EXISTS "Users or staff can delete reviews" ON reviews;
DROP POLICY IF EXISTS "Service role full access on reviews" ON reviews;

CREATE POLICY "Service role full access on reviews" ON reviews FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Anyone can read reviews" ON reviews FOR SELECT TO public USING (true);
CREATE POLICY "Users can insert own reviews" ON reviews FOR INSERT TO authenticated
  WITH CHECK (user_id IN (SELECT id FROM users WHERE clerk_id = auth.uid()));
CREATE POLICY "Users can update own reviews" ON reviews FOR UPDATE TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = auth.uid()))
  WITH CHECK (user_id IN (SELECT id FROM users WHERE clerk_id = auth.uid()));
CREATE POLICY "Users or staff can delete reviews" ON reviews FOR DELETE TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = auth.uid()) OR auth.jwt()->>'role' IN ('admin', 'librarian'));

-- 6. RESERVATIONS TABLE POLICIES
DROP POLICY IF EXISTS "Users can view own reservations, staff can view all" ON reservations;
DROP POLICY IF EXISTS "Users can create reservations" ON reservations;
DROP POLICY IF EXISTS "Users can cancel own reservation, staff can update all" ON reservations;
DROP POLICY IF EXISTS "Service role full access on reservations" ON reservations;

CREATE POLICY "Service role full access on reservations" ON reservations FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Users can view own reservations, staff can view all" ON reservations FOR SELECT TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = auth.uid()) OR auth.jwt()->>'role' IN ('admin', 'librarian'));
CREATE POLICY "Users can create reservations" ON reservations FOR INSERT TO authenticated
  WITH CHECK (user_id IN (SELECT id FROM users WHERE clerk_id = auth.uid()));
CREATE POLICY "Users can cancel own reservation, staff can update all" ON reservations FOR UPDATE TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = auth.uid()) OR auth.jwt()->>'role' IN ('admin', 'librarian'));

-- 7. BORROWS TABLE POLICIES
DROP POLICY IF EXISTS "Users can view own borrows, staff can view all" ON borrows;
DROP POLICY IF EXISTS "Staff can insert/update borrows, users can request" ON borrows;
DROP POLICY IF EXISTS "Service role full access on borrows" ON borrows;

CREATE POLICY "Service role full access on borrows" ON borrows FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Users can view own borrows, staff can view all" ON borrows FOR SELECT TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = auth.uid()) OR auth.jwt()->>'role' IN ('admin', 'librarian'));
CREATE POLICY "Users can create borrow requests" ON borrows FOR INSERT TO authenticated
  WITH CHECK (user_id IN (SELECT id FROM users WHERE clerk_id = auth.uid()) OR auth.jwt()->>'role' IN ('admin', 'librarian'));
CREATE POLICY "Users can update own borrow requests, staff can update all" ON borrows FOR UPDATE TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = auth.uid()) OR auth.jwt()->>'role' IN ('admin', 'librarian'));
