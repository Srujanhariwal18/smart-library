/**
 * Automated Authentication & Authorization Security Test Suite
 * Tests Clerk identity verification, privilege escalation prevention,
 * role-based access control, token tampering, and account linking.
 */
import http from 'http';
import jwt from 'jsonwebtoken';
import express from 'express';
import cors from 'cors';
import { dbGet, dbRun, dbAll } from './config/db.js';
import { AUTH_CONFIG } from './config/auth.js';
import { setMockClerkVerifier } from './utils/clerkAuth.js';

// Routers
import authRouter from './routes/auth.js';
import adminRouter from './routes/admin.js';
import booksRouter from './routes/books.js';
import reservationsRouter from './routes/reservations.js';
import reviewsRouter from './routes/reviews.js';

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);
app.use('/api/books', booksRouter);
app.use('/api/reservations', reservationsRouter);
app.use('/api', reviewsRouter);

let server;
let baseUrl;

function request(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (body) headers['Content-Type'] = 'application/json';

    const req = http.request(url, { method, headers }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: data ? JSON.parse(data) : {}, headers: res.headers });
        } catch {
          resolve({ status: res.statusCode, data: { raw: data }, headers: res.headers });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    process.exit(1);
  }
  console.log(`  ✅ PASS: ${message}`);
}

async function runTests() {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('🔐  SMART LIBRARY — AUTHENTICATION & RBAC SECURITY SUITE');
  console.log('═══════════════════════════════════════════════════════════\n');

  // Start test server on dynamic port
  server = app.listen(0);
  const port = server.address().port;
  baseUrl = `http://127.0.0.1:${port}`;

  // Configure deterministic mock Clerk verifier for offline testing
  const validClerkTokens = {
    'clerk_token_student_eva': {
      clerkUserId: 'clerk_user_eva_1001',
      email: 'eva.student@college.edu',
      name: 'Eva Student',
      claims: { sub: 'clerk_user_eva_1001', email: 'eva.student@college.edu' }
    },
    'clerk_token_admin_srujan': {
      clerkUserId: 'clerk_user_admin_2002',
      email: 'srujanhariwal464@gmail.com',
      name: 'Srujan Admin',
      claims: { sub: 'clerk_user_admin_2002', email: 'srujanhariwal464@gmail.com', role: 'admin' }
    },
    'clerk_token_teacher': {
      clerkUserId: 'clerk_user_teach_3003',
      email: 'srujanhariwal18@gmail.com',
      name: 'Prof. Teacher',
      claims: { sub: 'clerk_user_teach_3003', email: 'srujanhariwal18@gmail.com' }
    },
    'clerk_token_hacker': {
      clerkUserId: 'clerk_user_hack_4004',
      email: 'attacker@evil.com',
      name: 'Malicious Actor',
      claims: { sub: 'clerk_user_hack_4004', email: 'attacker@evil.com' }
    }
  };

  setMockClerkVerifier(async (token) => {
    if (!token || token === 'malformed') {
      const err = new Error('Malformed token claims: missing subject');
      err.statusCode = 401;
      throw err;
    }
    if (token === 'expired_token') {
      const err = new Error('Token has expired');
      err.statusCode = 401;
      throw err;
    }
    if (token === 'tampered_signature_token') {
      const err = new Error('Invalid token signature');
      err.statusCode = 401;
      throw err;
    }
    if (validClerkTokens[token]) {
      return validClerkTokens[token];
    }
    const err = new Error('Invalid Clerk token');
    err.statusCode = 401;
    throw err;
  });

  // Seed test users in DB
  await dbRun("DELETE FROM users WHERE email LIKE '%@test-auth.com' OR email IN ('eva.student@college.edu', 'attacker@evil.com')");
  
  const adminRes = await dbRun(
    "INSERT INTO users (name, email, role, status, is_verified) VALUES (?, ?, ?, ?, ?)",
    ['Auth Test Admin', 'admin.auth@test-auth.com', 'admin', 'active', 1]
  );
  const studentRes = await dbRun(
    "INSERT INTO users (name, email, role, status, is_verified) VALUES (?, ?, ?, ?, ?)",
    ['Auth Test Student', 'student.auth@test-auth.com', 'student', 'active', 1]
  );
  const targetUserRes = await dbRun(
    "INSERT INTO users (name, email, role, status, is_verified, clerk_id) VALUES (?, ?, ?, ?, ?, ?)",
    ['Protected Victim', 'victim.auth@test-auth.com', 'student', 'active', 1, 'clerk_victim_orig_id']
  );

  const adminToken = jwt.sign(
    { id: adminRes.id, email: 'admin.auth@test-auth.com', name: 'Auth Test Admin', role: 'admin' },
    AUTH_CONFIG.JWT_SECRET,
    { expiresIn: '1h' }
  );

  const studentToken = jwt.sign(
    { id: studentRes.id, email: 'student.auth@test-auth.com', name: 'Auth Test Student', role: 'student' },
    AUTH_CONFIG.JWT_SECRET,
    { expiresIn: '1h' }
  );

  const expiredToken = jwt.sign(
    { id: studentRes.id, email: 'student.auth@test-auth.com', name: 'Auth Test Student', role: 'student' },
    AUTH_CONFIG.JWT_SECRET,
    { expiresIn: '-10s' }
  );

  const tamperedToken = studentToken.slice(0, -6) + 'abcdef';

  console.log('--- TEST SUITE 1: Token Validity, Format & Expiration ---');
  // 1. Missing authentication token
  const resMissingToken = await request('GET', '/api/admin/dashboard');
  assert(resMissingToken.status === 401, 'Missing token returns HTTP 401 Unauthorized');

  // 2. Malformed token
  const resMalformed = await request('GET', '/api/auth/profile', null, 'malformed-not-a-jwt');
  assert(resMalformed.status === 401, 'Malformed token returns HTTP 401 Unauthorized');

  // 3. Invalid or tampered token
  const resTampered = await request('GET', '/api/auth/profile', null, tamperedToken);
  assert(resTampered.status === 401, 'Tampered token signature returns HTTP 401 Unauthorized');

  // 4. Expired token
  const resExpired = await request('GET', '/api/auth/profile', null, expiredToken);
  assert(resExpired.status === 401, 'Expired authorization token returns HTTP 401 Unauthorized');

  console.log('\n--- TEST SUITE 2: Role Authorization & Privilege Escalation ---');
  // 5. Authenticated ordinary user accessing an administrator endpoint
  const resStudentAdminAccess = await request('GET', '/api/admin/dashboard', null, studentToken);
  assert(resStudentAdminAccess.status === 403, 'Authenticated student accessing /api/admin/dashboard returns HTTP 403 Forbidden');

  // 6. Student attempting to grant themselves an administrator or librarian role
  const resEscalationSync = await request(
    'POST',
    '/api/auth/clerk-sync',
    { requestedRole: 'admin' },
    'clerk_token_student_eva'
  );
  assert(resEscalationSync.status === 200, 'Student Clerk sync completes successfully');
  assert(resEscalationSync.data.user.role === 'student', 'Student requesting role "admin" is strictly denied and assigned "student"');

  const resForbiddenRolePick = await request(
    'POST',
    '/api/auth/clerk-role-pick',
    { role: 'admin' },
    'clerk_token_student_eva'
  );
  assert(resForbiddenRolePick.status === 403, 'Non-admin email attempting /api/auth/clerk-role-pick is rejected with HTTP 403');

  console.log('\n--- TEST SUITE 3: Account Ownership, Overwrite & IDOR Defenses ---');
  // 7. User A attempting to modify or retrieve User B's protected records
  const resIDOR = await request('DELETE', `/api/admin/users/${targetUserRes.id}`, null, studentToken);
  assert(resIDOR.status === 403, 'Student cannot delete or modify other users via admin API (HTTP 403)');

  // 8. User synchronization attempting to overwrite a different account
  // Attacker tries to bind their clerk token to an account that is already linked to victim
  const resOverwriteAttempt = await request(
    'POST',
    '/api/auth/clerk-sync',
    { email: 'victim.auth@test-auth.com' }, // Spoofing body email
    'clerk_token_hacker'
  );
  assert(resOverwriteAttempt.status === 403 || resOverwriteAttempt.status === 409, 'Identity overwrite/spoofing attempt is safely rejected (HTTP 403/409)');

  // 9. Unauthenticated access to protected routes
  const resUnauthSync = await request('POST', '/api/auth/clerk-sync', { email: 'test@example.com' });
  assert(resUnauthSync.status === 401, 'Unauthenticated /api/auth/clerk-sync returns HTTP 401');

  const resUnauthRolePick = await request('POST', '/api/auth/clerk-role-pick', { role: 'admin' });
  assert(resUnauthRolePick.status === 401, 'Unauthenticated /api/auth/clerk-role-pick returns HTTP 401');

  console.log('\n--- TEST SUITE 4: Authorized Operations & Integrity ---');
  // 10. Valid authorized administrator access
  const resAdminAccess = await request('GET', '/api/admin/dashboard', null, adminToken);
  assert(resAdminAccess.status === 200, 'Authorized administrator access to dashboard returns HTTP 200');

  // 11. Valid ordinary-user access to permitted features
  const resStudentProfile = await request('GET', '/api/auth/profile', null, studentToken);
  assert(resStudentProfile.status === 200, 'Authenticated student can retrieve their own profile (HTTP 200)');
  assert(resStudentProfile.data.email === 'student.auth@test-auth.com', 'Profile matches authenticated student');

  // 12. Database errors and invalid request bodies
  const resInvalidBody = await request('POST', '/api/admin/users', { name: 'Broken' }, adminToken);
  assert(resInvalidBody.status === 400, 'Missing required fields in admin user creation returns HTTP 400 Validation Error');

  // 13. Role changes attempted through direct API requests
  const resDirectRoleChange = await request(
    'PUT',
    '/api/auth/profile',
    { name: 'Auth Test Student', role: 'admin' },
    studentToken
  );
  assert(resDirectRoleChange.status === 200, 'Profile update returns 200');
  assert(resDirectRoleChange.data.user.role === 'student', 'Direct role escalation payload in profile update is ignored (role remains student)');

  const resDirectRoleSwitch = await request(
    'POST',
    '/api/auth/switch-role',
    { role: 'admin' },
    studentToken
  );
  assert(resDirectRoleSwitch.status === 403, 'Non-admin calling /api/auth/switch-role is rejected with HTTP 403');

  // Cleanup
  await dbRun("DELETE FROM users WHERE email LIKE '%@test-auth.com' OR email IN ('eva.student@college.edu', 'attacker@evil.com')");
  server.close();

  console.log('\n═══════════════════════════════════════════════════════════');
  console.log('🏁 AUTH & RBAC RESULTS: ALL 13 TEST CASES PASSED!');
  console.log('═══════════════════════════════════════════════════════════\n');
}

runTests().catch(err => {
  console.error('Test Execution Error:', err);
  if (server) server.close();
  process.exit(1);
});
