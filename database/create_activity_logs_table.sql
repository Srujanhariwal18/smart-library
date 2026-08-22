-- ============================================================
-- SMART LIBRARY — USER ACTIVITY LOGS SCHEMA & POLICIES
-- Run this script in the SQL Editor of your Supabase Dashboard
-- to instantiate the user_activity_logs table and RLS policies.
-- ============================================================

-- 1. Create user_activity_logs table if not exists
CREATE TABLE IF NOT EXISTS user_activity_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    details TEXT,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Index for faster query ordering by timestamp
CREATE INDEX IF NOT EXISTS idx_user_activity_logs_timestamp ON user_activity_logs(timestamp DESC);

-- 3. Enable Row-Level Security (RLS)
ALTER TABLE user_activity_logs ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies for user_activity_logs
DROP POLICY IF EXISTS "Public and Authenticated Select Logs" ON user_activity_logs;
CREATE POLICY "Public and Authenticated Select Logs" ON user_activity_logs
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public and Authenticated Insert Logs" ON user_activity_logs;
CREATE POLICY "Public and Authenticated Insert Logs" ON user_activity_logs
    FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public and Authenticated Update Logs" ON user_activity_logs;
CREATE POLICY "Public and Authenticated Update Logs" ON user_activity_logs
    FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Public and Authenticated Delete Logs" ON user_activity_logs;
CREATE POLICY "Public and Authenticated Delete Logs" ON user_activity_logs
    FOR DELETE USING (true);

-- 5. Seed initial activity log entries safely (dynamically linking to an existing user or NULL)
INSERT INTO user_activity_logs (user_id, action, details, timestamp) VALUES
((SELECT id FROM users ORDER BY id ASC LIMIT 1), 'LOGIN', 'Admin logged in via Clerk SSO', NOW() - INTERVAL '2 hours'),
((SELECT id FROM users ORDER BY id ASC LIMIT 1), 'ADD_BOOK', 'Added new book: "A Brief History of Time"', NOW() - INTERVAL '1 hour 45 minutes'),
((SELECT id FROM users ORDER BY id ASC LIMIT 1), 'UPLOAD_EBOOK', 'Uploaded PDF e-book for "A Brief History of Time"', NOW() - INTERVAL '45 minutes'),
((SELECT id FROM users ORDER BY id ASC LIMIT 1), 'REQUEST_BORROW', 'Requested to borrow book "1984"', NOW() - INTERVAL '30 minutes');
