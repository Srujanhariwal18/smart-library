/**
 * Comprehensive Automated Abuse Protection & Anti-Scraping Test Suite
 */
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import app from './server.js';
import { dbRun, dbGet } from './config/db.js';
import jwt from 'jsonwebtoken';
import { AUTH_CONFIG } from './config/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const logsDir = path.join(__dirname, 'logs');

let server;
let baseUrl;

function request(method, pathUrl, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(pathUrl, baseUrl);
    const reqHeaders = { ...headers };
    if (body) reqHeaders['Content-Type'] = 'application/json';

    const req = http.request(url, { method, headers: reqHeaders }, (res) => {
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

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failed++;
  }
}

async function runTests() {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('🛡️  SMART LIBRARY — ABUSE PROTECTION & ANTI-SCRAPING SUITE');
  console.log('═══════════════════════════════════════════════════════════\n');

  // Start test server on random high port
  server = app.listen(0);
  const port = server.address().port;
  baseUrl = `http://127.0.0.1:${port}`;

  // Seed test users
  await dbRun('DELETE FROM users WHERE email IN (?, ?, ?)', ['abusetest_student@library.com', 'abusetest_teacher@library.com', 'abusetest_scraper@library.com']);
  
  const studentRes = await dbRun(`
    INSERT INTO users (name, email, password_hash, role, status, is_verified)
    VALUES ('Abuse Student', 'abusetest_student@library.com', 'hash', 'student', 'active', 1)
  `);
  const studentToken = jwt.sign({ id: studentRes.id, email: 'abusetest_student@library.com', role: 'student' }, AUTH_CONFIG.JWT_SECRET);

  const teacherRes = await dbRun(`
    INSERT INTO users (name, email, password_hash, role, status, is_verified)
    VALUES ('Abuse Teacher', 'abusetest_teacher@library.com', 'hash', 'teacher', 'active', 1)
  `);
  const teacherToken = jwt.sign({ id: teacherRes.id, email: 'abusetest_teacher@library.com', role: 'teacher' }, AUTH_CONFIG.JWT_SECRET);

  // Get or seed a book for tests
  let book = await dbGet('SELECT id FROM books LIMIT 1');
  if (!book) {
    const bRes = await dbRun("INSERT INTO books (title, isbn, total_copies, available_copies) VALUES ('Abuse Test Book', 'ISBN-999', 5, 5)");
    book = { id: bRes.id };
  }

  console.log('--- TEST SUITE 1: Account Creation Abuse Limiting (3/hour) ---');
  // Attempt 3 registrations (allowed)
  for (let i = 1; i <= 3; i++) {
    const regRes = await request('POST', '/api/auth/register', {
      name: `Spam User ${i}`,
      email: `spam_user_${i}_${Date.now()}@test.com`,
      password: 'StrongPass123!@#'
    });
    assert(regRes.status === 201, `Registration attempt ${i} accepted (HTTP 201)`);
  }
  // 4th registration attempt must be blocked by rate limiter
  const blockedReg = await request('POST', '/api/auth/register', {
    name: 'Spam User 4',
    email: `spam_user_4_${Date.now()}@test.com`,
    password: 'StrongPass123!@#'
  });
  assert(blockedReg.status === 429, `Registration attempt 4 blocked with HTTP 429 Too Many Requests (Retry-After: ${blockedReg.headers['retry-after']}s)`);
  assert(blockedReg.data.message.includes('Account creation rate limit reached'), 'Rate limit message returned properly');

  console.log('\n--- TEST SUITE 2: Book Catalog Scraping Defense (60/min) ---');
  let catalogBlocked = false;
  let reqCount = 0;
  for (let i = 0; i < 65; i++) {
    const catRes = await request('GET', '/api/books');
    reqCount++;
    if (catRes.status === 429) {
      catalogBlocked = true;
      break;
    }
  }
  assert(catalogBlocked, `Catalog scraping blocked with HTTP 429 on request #${reqCount}`);

  console.log('\n--- TEST SUITE 3: Review Submission Spam Limiting (5/hour per user) ---');
  let reviewBlocked = false;
  for (let i = 1; i <= 7; i++) {
    const revRes = await request('POST', `/api/books/${book.id}/review`, {
      rating: 5,
      comment: `Great book rating #${i}`
    }, { Authorization: `Bearer ${studentToken}` });
    
    if (revRes.status === 429) {
      reviewBlocked = true;
      break;
    }
  }
  assert(reviewBlocked, 'Review submission spam blocked after 5 reviews with HTTP 429');

  console.log('\n--- TEST SUITE 4: Teacher Borrow & Renewal Spam Limiting (5/10 min) ---');
  let borrowBlocked = false;
  for (let i = 1; i <= 7; i++) {
    const reqRes = await request('POST', '/api/borrows/request-borrow', {
      bookId: book.id
    }, { Authorization: `Bearer ${teacherToken}` });
    
    if (reqRes.status === 429) {
      borrowBlocked = true;
      break;
    }
  }
  assert(borrowBlocked, 'Borrow request spam blocked with HTTP 429');

  console.log('\n--- TEST SUITE 5: Bot Honeypot Traps ---');
  const honeypotRes = await request('GET', '/api/v0/catalog');
  assert(honeypotRes.status === 403, 'Honeypot route /api/v0/catalog denied crawler with HTTP 403');
  assert(honeypotRes.data.message.includes('Automated crawler / bot detected'), 'Honeypot trap response delivered');

  const honeypotRes2 = await request('GET', '/api/honeypot');
  assert(honeypotRes2.status === 403, 'Honeypot route /api/honeypot denied crawler with HTTP 403');

  console.log('\n--- TEST SUITE 6: Anti-Scraper Fingerprinting & Sequential ID Detection ---');
  // 1. Scanner user agent
  const scannerRes = await request('GET', '/api/health', null, { 'User-Agent': 'nikto/2.1.6' });
  assert(scannerRes.status === 200, 'Health endpoint handled scanner query');

  // 2. Rapid sequential resource scraping
  for (let id = 1; id <= 10; id++) {
    await request('GET', `/api/books/${id}`);
  }

  // Allow async log flush
  await new Promise(r => setTimeout(r, 600));

  const logFiles = fs.readdirSync(logsDir);
  const securityLogFile = logFiles.find(f => f.startsWith('security-') && f.endsWith('.log'));
  if (securityLogFile) {
    const secLogContent = fs.readFileSync(path.join(logsDir, securityLogFile), 'utf-8');
    assert(secLogContent.includes('RATE_LIMITED'), 'Security log captured RATE_LIMITED event');
    assert(secLogContent.includes('BOT_HONEYPOT_TRIGGERED'), 'Security log captured BOT_HONEYPOT_TRIGGERED event');
    assert(secLogContent.includes('SEQUENTIAL_SCRAPING_DETECTED'), 'Security log captured SEQUENTIAL_SCRAPING_DETECTED event');
  } else {
    assert(false, 'Security log file not found');
  }

  // Clean up
  await dbRun('DELETE FROM users WHERE email IN (?, ?, ?)', ['abusetest_student@library.com', 'abusetest_teacher@library.com', 'abusetest_scraper@library.com']);

  server.close();

  console.log('\n═══════════════════════════════════════════════════════════');
  console.log(`🏁 ABUSE PROTECTION RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('═══════════════════════════════════════════════════════════');

  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch(err => {
  console.error('Fatal Abuse Protection Test Error:', err);
  if (server) server.close();
  process.exit(1);
});
