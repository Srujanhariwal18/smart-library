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

-- Permissions and audit triggers are installed by fix_rls_policies.sql.
