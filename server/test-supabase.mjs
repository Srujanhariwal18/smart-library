import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('Supabase circulation permissions and audit trail', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const sql = statement => db.exec(statement);
  const scalar = async statement => Object.values((await db.query(statement)).rows[0])[0];
  const apply = async name => sql(await readFile(new URL('../database/' + name, import.meta.url), 'utf8'));
  const login = async sub => {
    await sql('RESET ROLE');
    await db.query("SELECT set_config('request.jwt.claims',$1,false)", [JSON.stringify({sub})]);
    await sql('SET ROLE authenticated');
  };

  // Supabase supplies these roles and JWT accessor in hosted PostgreSQL.
  await sql(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO authenticated, anon;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE
    AS $$ SELECT nullif(current_setting('request.jwt.claims',true),'')::jsonb $$;`);
  await apply('supabase_schema.sql');
  await apply('new_features_schema.sql');
  await apply('create_reservations_table.sql');
  await apply('create_activity_logs_table.sql');
  await sql(`GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated,anon;
    GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated;
    CREATE POLICY "Allow update reservations" ON reservations FOR UPDATE USING(true);
    CREATE POLICY "Public and Authenticated Select Logs" ON user_activity_logs FOR SELECT USING(true);
    UPDATE users SET clerk_id=role;
    INSERT INTO users(name,email,role,clerk_id) VALUES ('Teacher','teacher@example.test','teacher','teacher');
    UPDATE books SET available_copies=1,total_copies=1 WHERE id=1;`);
  await apply('fix_rls_policies.sql');
  await apply('fix_rls_policies.sql');

  await login('student');
  await sql("SELECT request_circulation('borrow',1)");
  const loan = await scalar('SELECT id FROM borrows');
  await assert.rejects(sql("INSERT INTO borrows(user_id,book_id,status,due_date) VALUES(3,1,'borrowed',now())"), /row-level security/);
  assert.equal(await scalar(`WITH changed AS (UPDATE borrows SET fine_amount=0,status='returned' WHERE id=${loan} RETURNING id) SELECT count(*)::int FROM changed`),0);

  await login('librarian');
  await sql(`UPDATE borrows SET status='borrowed' WHERE id=${loan}`);
  assert.equal(await scalar('SELECT available_copies FROM books WHERE id=1'),0);
  await assert.rejects(sql("INSERT INTO borrows(user_id,book_id,status,due_date) VALUES(3,1,'borrowed',now())"), /Copy count unavailable/);
  await login('teacher');
  assert.equal(await scalar('SELECT count(*)::int FROM borrows'),0);
  await assert.rejects(sql(`SELECT request_circulation('return',${loan})`),/Loan unavailable/);
  await sql("SELECT request_circulation('reserve',1)");
  assert.equal(await scalar("WITH changed AS (UPDATE reservations SET status='fulfilled' RETURNING id) SELECT count(*)::int FROM changed"),0);
  await assert.rejects(sql("SELECT request_circulation('reserve',1)"),/Already reserved/);
  const reservation = await scalar('SELECT id FROM reservations');
  await sql(`SELECT request_circulation('cancel',${reservation}); SELECT request_circulation('reserve',1)`);
  await login('student');
  assert.equal(await scalar('SELECT count(*)::int FROM reservations'),0);
  await assert.rejects(sql(`SELECT request_circulation('cancel',${reservation+1})`),/unavailable/);
  await sql(`SELECT request_circulation('return',${loan})`);
  assert.equal(await scalar('SELECT available_copies FROM books WHERE id=1'),0);
  await login('librarian');
  await sql(`UPDATE borrows SET status='returned' WHERE id=${loan}`);
  assert.equal(await scalar('SELECT available_copies FROM books WHERE id=1'),1);
  await login('teacher');
  assert.equal(await scalar("SELECT count(*)::int FROM reservations WHERE status='fulfilled'"),1);
  assert.equal(await scalar('SELECT count(*)::int FROM user_activity_logs'),0);
  for (const operation of ["INSERT INTO user_activity_logs(action) VALUES ('LOGIN')","UPDATE user_activity_logs SET action='LOGIN'","DELETE FROM user_activity_logs"]) {
    await assert.rejects(sql(operation), /permission denied/);
  }
  await login('admin');
  assert.equal(await scalar("SELECT count(*)::int FROM user_activity_logs WHERE user_id=3 AND action='BORROWS_INSERT'"),1);
  await assert.rejects(sql('TRUNCATE user_activity_logs'), /permission denied/);
  await sql('RESET ROLE; SET ROLE anon');
  await assert.rejects(sql("SELECT request_circulation('reserve',1)"), /permission denied/);
});
