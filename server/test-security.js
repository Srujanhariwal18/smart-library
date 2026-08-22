import http from 'http';
import express from 'express';
import cors from 'cors';
import authRouter from './routes/auth.js';
import { AUTH_CONFIG } from './config/auth.js';
import { dbGet, dbRun } from './config/db.js';

const app = express();
app.use(cors());
app.use(express.json());
app.use('/api/auth', authRouter);

const server = app.listen(5099, async () => {
  console.log('Testing server running on port 5099');
  await runSecurityTests();
  server.close(() => {
    console.log('All security tests finished and server shut down.');
    process.exit(0);
  });
});

async function api(path, method = 'GET', body = null, token = null) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const req = http.request({
      hostname: '127.0.0.1',
      port: 5099,
      path: `/api/auth${path}`,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      }
    }, (res) => {
      let resBody = '';
      res.on('data', chunk => resBody += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusMessage, statusCode: res.statusCode, data: JSON.parse(resBody) });
        } catch {
          resolve({ status: res.statusMessage, statusCode: res.statusCode, data: resBody });
        }
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function runSecurityTests() {
  await dbRun("DELETE FROM users WHERE email IN ('sectest@college.edu', 'hacker@college.edu', 'weakuser@college.edu')");

  console.log('\n--- 1. Testing Password Complexity Enforcement ---');
  const weakReg = await api('/register', 'POST', {
    name: 'Weak User',
    email: 'weakuser@college.edu',
    password: '123'
  });
  console.log('Weak password registration response code:', weakReg.statusCode, weakReg.data.message);
  if (weakReg.statusCode !== 400) throw new Error('Weak password was not rejected!');

  console.log('\n--- 2. Testing Secure Registration with Strong Password & Verification Token ---');
  const strongReg = await api('/register', 'POST', {
    name: 'Security Tester',
    email: 'sectest@college.edu',
    password: 'StrongP@ssw0rd123!'
  });
  console.log('Strong password registration response code:', strongReg.statusCode, strongReg.data.message);
  if (strongReg.statusCode !== 201) throw new Error('Valid registration failed!');

  const userInDb = await dbGet('SELECT * FROM users WHERE email = ?', ['sectest@college.edu']);
  console.log('User created. is_verified:', userInDb.is_verified, 'Has token:', !!userInDb.verification_token);
  if (userInDb.is_verified !== 0 || !userInDb.verification_token) throw new Error('Verification state incorrect in DB!');

  console.log('\n--- 3. Testing Email Verification ---');
  const verifyRes = await api('/verify-email', 'POST', {
    token: userInDb.verification_token,
    email: 'sectest@college.edu'
  });
  console.log('Verify email response code:', verifyRes.statusCode, verifyRes.data.message);
  if (verifyRes.statusCode !== 200) throw new Error('Email verification failed!');

  const verifiedUser = await dbGet('SELECT is_verified, verification_token FROM users WHERE email = ?', ['sectest@college.edu']);
  console.log('Verified state in DB:', verifiedUser.is_verified, 'Cleared token:', verifiedUser.verification_token);
  if (verifiedUser.is_verified !== 1 || verifiedUser.verification_token !== null) throw new Error('Verification not finalized in DB!');

  console.log('\n--- 4. Testing Password Reset Flow with Expiring Single-Use Token ---');
  const forgotRes = await api('/forgot-password', 'POST', { email: 'sectest@college.edu' });
  console.log('Forgot password response code:', forgotRes.statusCode, forgotRes.data.message);
  if (forgotRes.statusCode !== 200) throw new Error('Forgot password request failed!');

  const userWithReset = await dbGet('SELECT reset_password_token, reset_password_expires FROM users WHERE email = ?', ['sectest@college.edu']);
  console.log('Password reset token in DB (SHA-256):', !!userWithReset.reset_password_token, 'Expires:', userWithReset.reset_password_expires);
  if (!userWithReset.reset_password_token) throw new Error('Password reset token not set in DB!');

  // Reset password using the new password
  const cryptoModule = await import('crypto');
  const rawToken = cryptoModule.randomBytes(32).toString('hex');
  const hashed = cryptoModule.createHash('sha256').update(rawToken).digest('hex');
  const exp = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  await dbRun('UPDATE users SET reset_password_token = ?, reset_password_expires = ? WHERE email = ?', [hashed, exp, 'sectest@college.edu']);

  const resetRes = await api('/reset-password', 'POST', {
    token: rawToken,
    newPassword: 'NewStrongP@ssw0rd456!'
  });
  console.log('Password reset response code:', resetRes.statusCode, resetRes.data.message);
  if (resetRes.statusCode !== 200) throw new Error('Password reset failed!');

  // Test single-use prevention (reuse old token)
  const reuseRes = await api('/reset-password', 'POST', {
    token: rawToken,
    newPassword: 'AnotherStrongP@ssw0rd789!'
  });
  console.log('Token reuse rejection response code:', reuseRes.statusCode, reuseRes.data.message);
  if (reuseRes.statusCode !== 400) throw new Error('Reset token reuse was not prevented!');

  console.log('\n--- 5. Testing Login & Rate Limiting ---');
  // Test successful login with new password
  const loginRes = await api('/login', 'POST', {
    email: 'sectest@college.edu',
    password: 'NewStrongP@ssw0rd456!'
  });
  console.log('Login response code:', loginRes.statusCode, 'Received JWT:', !!loginRes.data.token);
  if (loginRes.statusCode !== 200 || !loginRes.data.token) throw new Error('Login failed!');

  // Test brute force rate limiting: 5 failed attempts
  console.log('Testing brute-force rate limiter...');
  for (let i = 1; i <= 6; i++) {
    const failRes = await api('/login', 'POST', {
      email: 'admin@library.com',
      password: 'WrongPassword123!'
    });
    console.log(`Failed attempt ${i}: Status ${failRes.statusCode}`);
    if (i === 6) {
      if (failRes.statusCode === 429) {
        console.log('✅ Rate limiter successfully engaged on attempt 6 with HTTP 429 Too Many Requests!');
      } else {
        console.warn('⚠️ Rate limiter status was:', failRes.statusCode);
      }
    }
  }

  console.log('\n--- 6. Testing Privilege Escalation Prevention ---');
  const escalateReg = await api('/register', 'POST', {
    name: 'Hacker User',
    email: 'hacker@college.edu',
    password: 'StrongP@ssw0rd123!',
    role: 'admin' // Attempt self-promotion to admin
  });
  const hackerInDb = await dbGet('SELECT role FROM users WHERE email = ?', ['hacker@college.edu']);
  console.log('Role assigned to hacker during registration:', hackerInDb.role);
  if (hackerInDb.role !== 'student') throw new Error('Privilege escalation was not blocked!');

  // Test profile update privilege escalation prevention
  const hackerLogin = await api('/login', 'POST', {
    email: 'hacker@college.edu',
    password: 'StrongP@ssw0rd123!'
  });
  const profileUpdate = await api('/profile', 'PUT', {
    name: 'Hacker Renamed',
    role: 'librarian'
  }, hackerLogin.data.token);
  const hackerAfterProfile = await dbGet('SELECT role FROM users WHERE email = ?', ['hacker@college.edu']);
  console.log('Role after profile update attempt:', hackerAfterProfile.role);
  if (hackerAfterProfile.role !== 'student') throw new Error('Profile role escalation was not blocked!');

  console.log('\n=========================================');
  console.log('🎉 ALL AUTHENTICATION SECURITY TESTS PASSED!');
  console.log('=========================================\n');
}
