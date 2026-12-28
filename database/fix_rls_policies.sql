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

DROP POLICY IF EXISTS "Staff manage reservations" ON reservations;
CREATE POLICY "Staff manage reservations" ON reservations FOR UPDATE TO authenticated
  USING (public.current_library_role() IN ('admin', 'librarian'));

-- 7. BORROWS TABLE POLICIES
DROP POLICY IF EXISTS "Users can view own borrows, staff can view all" ON borrows;
DROP POLICY IF EXISTS "Staff can insert/update borrows, users can request" ON borrows;
DROP POLICY IF EXISTS "Service role full access on borrows" ON borrows;

CREATE POLICY "Service role full access on borrows" ON borrows FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Users can view own borrows, staff can view all" ON borrows FOR SELECT TO authenticated
  USING (user_id IN (SELECT id FROM users WHERE clerk_id = (auth.jwt()->>'sub')) OR public.current_library_role() IN ('admin', 'librarian'));
DROP POLICY IF EXISTS "Users can create borrow requests" ON borrows;
DROP POLICY IF EXISTS "Staff issue loans" ON borrows;
CREATE POLICY "Staff issue loans" ON borrows FOR INSERT TO authenticated
  WITH CHECK (public.current_library_role() IN ('admin', 'librarian'));
DROP POLICY IF EXISTS "Users can update own borrow requests, staff can update all" ON borrows;
DROP POLICY IF EXISTS "Staff process loans" ON borrows;
CREATE POLICY "Staff process loans" ON borrows FOR UPDATE TO authenticated
  USING (public.current_library_role() IN ('admin', 'librarian'));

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

-- Catalog writes can cascade to circulation records. Restrict them to staff.
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.books FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.books TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.books TO authenticated;
DROP POLICY IF EXISTS catalog_read ON public.books;
CREATE POLICY catalog_read ON public.books FOR SELECT USING (true);
DROP POLICY IF EXISTS catalog_staff ON public.books;
CREATE POLICY catalog_staff ON public.books FOR ALL TO authenticated
  USING (public.current_library_role() IN ('admin','librarian'))
  WITH CHECK (public.current_library_role() IN ('admin','librarian'));
REVOKE ALL ON FUNCTION public.adjust_loan_inventory() FROM PUBLIC,anon,authenticated;

-- Library members can submit requests. Staff approve and record circulation.
REVOKE ALL ON public.borrows, public.reservations, public.user_activity_logs
  FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.borrows TO authenticated;
GRANT SELECT, UPDATE ON public.reservations TO authenticated;
GRANT SELECT ON public.user_activity_logs TO authenticated;

DROP POLICY IF EXISTS "Allow select reservations" ON reservations;
DROP POLICY IF EXISTS "Allow insert reservations" ON reservations;
DROP POLICY IF EXISTS "Allow update reservations" ON reservations;
DROP POLICY IF EXISTS "Public and Authenticated Select Logs" ON user_activity_logs;
DROP POLICY IF EXISTS "Public and Authenticated Insert Logs" ON user_activity_logs;
DROP POLICY IF EXISTS "Public and Authenticated Update Logs" ON user_activity_logs;
DROP POLICY IF EXISTS "Public and Authenticated Delete Logs" ON user_activity_logs;
DROP POLICY IF EXISTS "Administrators read activity logs" ON user_activity_logs;
CREATE POLICY "Administrators read activity logs" ON user_activity_logs FOR SELECT TO authenticated
  USING (public.current_library_role() = 'admin');

CREATE OR REPLACE FUNCTION public.request_circulation(operation text, target_id integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  member public.users%ROWTYPE;
  copies integer;
  position integer;
  result_message text;
BEGIN
  SELECT * INTO member FROM public.users WHERE clerk_id = auth.jwt()->>'sub' AND status = 'active';
  IF member.id IS NULL THEN RAISE EXCEPTION 'Active account required'; END IF;
  IF operation = 'cancel' THEN
    UPDATE public.reservations SET status = 'cancelled', waitlist_position = 0
      WHERE id = target_id AND status = 'pending'
        AND (user_id = member.id OR member.role IN ('admin','librarian'));
    IF NOT FOUND THEN RAISE EXCEPTION 'Pending reservation unavailable'; END IF;
    result_message := 'Reservation cancelled successfully';
  ELSE
    IF member.role NOT IN ('student','teacher') THEN RAISE EXCEPTION 'Borrower account required'; END IF;
    IF operation IN ('borrow','reserve') THEN
      SELECT available_copies INTO STRICT copies FROM public.books WHERE id = target_id FOR UPDATE;
      IF EXISTS (SELECT FROM public.borrows WHERE book_id = target_id AND user_id = member.id
                 AND status NOT IN ('returned','rejected')) THEN RAISE EXCEPTION 'Loan or request already active'; END IF;
      IF operation = 'reserve' THEN
        IF copies > 0 THEN RAISE EXCEPTION 'Book is available to borrow'; END IF;
        IF EXISTS (SELECT FROM public.reservations WHERE book_id = target_id AND user_id = member.id
                   AND status = 'pending') THEN RAISE EXCEPTION 'Already reserved'; END IF;
        SELECT coalesce(max(waitlist_position),0)+1 INTO position FROM public.reservations
          WHERE book_id = target_id AND status = 'pending';
        INSERT INTO public.reservations (user_id,book_id,status,waitlist_position)
          VALUES (member.id,target_id,'pending',position);
        result_message := format('Book reserved. Your queue position is %s.',position);
      ELSE
        IF copies <= 0 THEN RAISE EXCEPTION 'No copies available'; END IF;
        INSERT INTO public.borrows (user_id,book_id,due_date,status) VALUES (member.id,target_id,now(),'pending_borrow');
        result_message := 'Borrow request submitted for approval';
      END IF;
    ELSIF operation IN ('return','renewal') THEN
      UPDATE public.borrows SET status = 'pending_' || operation
        WHERE id = target_id AND user_id = member.id AND status IN ('borrowed','overdue')
          AND (operation <> 'renewal' OR renewal_count < 2);
      IF NOT FOUND THEN RAISE EXCEPTION 'Loan unavailable for this request'; END IF;
      result_message := 'Request submitted for librarian approval';
    ELSE RAISE EXCEPTION 'Unknown circulation operation';
    END IF;
  END IF;
  INSERT INTO public.notifications(user_id,message) VALUES (member.id,result_message);
  RETURN jsonb_build_object('message',result_message,'waitlist_position',position);
END $$;
REVOKE ALL ON FUNCTION public.request_circulation(text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.request_circulation(text,integer) TO authenticated;

-- A confirmed return advances one reservation as part of the same transaction.
CREATE OR REPLACE FUNCTION public.fulfill_return_reservation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE recipient integer;
BEGIN
  UPDATE public.reservations SET status='fulfilled', waitlist_position=0
    WHERE id=(SELECT id FROM public.reservations WHERE book_id=NEW.book_id AND status='pending'
              ORDER BY waitlist_position,reservation_date,id LIMIT 1 FOR UPDATE)
    RETURNING user_id INTO recipient;
  IF FOUND THEN
    INSERT INTO public.notifications(user_id,message)
      SELECT recipient, format('Your reserved book "%s" is available.', title) FROM public.books WHERE id=NEW.book_id;
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.fulfill_return_reservation() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS fulfill_return_reservation ON public.borrows;
CREATE TRIGGER fulfill_return_reservation AFTER UPDATE ON public.borrows FOR EACH ROW
  WHEN (OLD.status IN ('borrowed','overdue','pending_return','pending_renewal') AND NEW.status='returned')
  EXECUTE FUNCTION public.fulfill_return_reservation();

CREATE OR REPLACE FUNCTION public.audit_library_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE record_id integer; actor integer;
BEGIN
  SELECT id INTO actor FROM public.users WHERE clerk_id=auth.jwt()->>'sub';
  record_id := CASE WHEN TG_OP='DELETE' THEN OLD.id ELSE NEW.id END;
  INSERT INTO public.user_activity_logs(user_id,action,details)
    VALUES(actor, upper(TG_TABLE_NAME)||'_'||TG_OP, concat(format('%s record %s',TG_TABLE_NAME,record_id), CASE WHEN TG_TABLE_NAME IN ('borrows','reservations') AND TG_OP <> 'DELETE' THEN ': ' || (to_jsonb(NEW)->>'status') END));
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.audit_library_change() FROM PUBLIC,anon,authenticated;
DO $$
DECLARE rel text;
BEGIN
  FOREACH rel IN ARRAY ARRAY['borrows','reservations','users','books','reviews','wishlists','ebooks','announcements','exam_papers'] LOOP
    IF to_regclass(format('public.%I',rel)) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS audit_library_change ON public.%I',rel);
      EXECUTE format('CREATE TRIGGER audit_library_change AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.audit_library_change()',rel);
    END IF;
  END LOOP;
END $$;

COMMIT;
