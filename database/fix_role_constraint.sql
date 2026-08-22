-- FIX ROLE CONSTRAINT IN SUPABASE DATABASE
-- Copy and run this script in the SQL Editor of your Supabase Dashboard to resolve the teacher check constraint error.

-- 1. Drop the existing role check constraint if it exists
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;

-- 2. Re-create the constraint to include all 4 personas: student, teacher, librarian, admin
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('student', 'teacher', 'librarian', 'admin'));

-- 3. Verify the change is active by checking the structure of the users table (optional)
-- SELECT * FROM information_schema.table_constraints WHERE table_name = 'users';
