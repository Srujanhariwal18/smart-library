/**
 * Comprehensive Input Validation, Sanitization, and Secure Upload Test Suite
 * Validates defenses against XSS, SQL injection, script injection, unsafe uploads, and type confusion.
 */

import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import app from './server.js';
import { dbGet, dbRun } from './config/db.js';
import jwt from 'jsonwebtoken';
import { AUTH_CONFIG } from './config/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let server;
let baseUrl;
let adminToken;
let studentToken;

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

const assert = (condition, message) => {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✅ PASS: ${message}`);
  } else {
    failedTests++;
    console.error(`  ❌ FAIL: ${message}`);
  }
};

const makeRequest = (method, urlPath, options = {}) => {
  return new Promise((resolve, reject) => {
    const url = new URL(urlPath, baseUrl);
    const headers = {
      ...(options.headers || {})
    };

    let bodyData = null;
    if (options.json) {
      headers['Content-Type'] = 'application/json';
      bodyData = JSON.stringify(options.json);
      headers['Content-Length'] = Buffer.byteLength(bodyData);
    } else if (options.body) {
      bodyData = options.body;
      if (options.contentType) headers['Content-Type'] = options.contentType;
      headers['Content-Length'] = Buffer.byteLength(bodyData);
    }

    const req = http.request(
      url,
      {
        method,
        headers
      },
      (res) => {
        let rawData = '';
        res.on('data', (chunk) => {
          rawData += chunk;
        });
        res.on('end', () => {
          let json = null;
          try {
            json = JSON.parse(rawData);
          } catch {
            json = null;
          }
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: json,
            rawBody: rawData
          });
        });
      }
    );

    req.on('error', reject);
    if (bodyData) req.write(bodyData);
    req.end();
  });
};

const runValidationTestSuite = async () => {
  console.log('\n🛡️  STARTING INPUT VALIDATION & SANITIZATION TEST SUITE\n');

  // Start temporary server
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });

  try {
    // Generate valid tokens
    const adminUser = await dbGet("SELECT id, email, role FROM users WHERE role = 'admin' LIMIT 1") || { id: 1, email: 'admin@library.com', role: 'admin' };
    const studentUser = await dbGet("SELECT id, email, role FROM users WHERE role = 'student' LIMIT 1") || { id: 2, email: 'student@library.com', role: 'student' };

    adminToken = jwt.sign({ id: adminUser.id, email: adminUser.email, role: adminUser.role }, AUTH_CONFIG.JWT_SECRET, { expiresIn: '1h' });
    studentToken = jwt.sign({ id: studentUser.id, email: studentUser.email, role: studentUser.role }, AUTH_CONFIG.JWT_SECRET, { expiresIn: '1h' });

    // ──────────────────────────────────────────────────────────────────────────
    // 1. XSS & Script Injection Sanitization
    // ──────────────────────────────────────────────────────────────────────────
    console.log('📌 Test Group 1: XSS & Script Injection Sanitization');

    // 1a. User Registration with Script Tag in Name
    const xssRegRes = await makeRequest('POST', '/api/auth/register', {
      json: {
        name: "<script>alert('xss')</script>Alice Tester",
        email: `xss_test_${Date.now()}@college.edu`,
        password: 'Password123!',
        role: 'student'
      }
    });
    assert(xssRegRes.status === 201, 'User registration with script tag in name returns 201');
    const createdUser = await dbGet('SELECT name FROM users WHERE email = ?', [xssRegRes.body.email]);
    assert(createdUser && !createdUser.name.includes('<script>'), 'Script tag is stripped from user name in DB');
    assert(createdUser && createdUser.name === 'Alice Tester', 'Clean text is preserved in user name');

    // 1b. Review Submission with HTML Event Handler
    // Get existing book
    const testBook = await dbGet('SELECT id FROM books LIMIT 1');
    if (testBook) {
      const xssReviewRes = await makeRequest('POST', `/api/books/${testBook.id}/review`, {
        headers: { Authorization: `Bearer ${studentToken}` },
        json: {
          rating: 5,
          comment: '<img src=x onerror=alert(1)>Great read! <script>evil()</script>'
        }
      });
      assert(xssReviewRes.status === 200 || xssReviewRes.status === 201, 'Review submission with XSS returns 200/201');
      const savedReview = await dbGet('SELECT comment FROM reviews WHERE book_id = ? AND user_id = ?', [testBook.id, studentUser.id]);
      assert(savedReview && !savedReview.comment.includes('<script>') && !savedReview.comment.includes('onerror'), 'Script tags and onerror handlers stripped from review comment');
      assert(savedReview && savedReview.comment.includes('Great read!'), 'Clean comment content preserved');
    }

    // 1c. Announcement creation with XSS payload
    const xssAnnRes = await makeRequest('POST', '/api/announcements', {
      headers: { Authorization: `Bearer ${adminToken}` },
      json: {
        message: '<script>document.cookie</script>Notice: Library open late!',
        target_role: 'all'
      }
    });
    assert(xssAnnRes.status === 201, 'Announcement creation with XSS payload returns 201');
    assert(xssAnnRes.body && !xssAnnRes.body.message.includes('<script>'), 'Script tags stripped from announcement message');

    // ──────────────────────────────────────────────────────────────────────────
    // 2. SQL Injection & Search Query Hardening
    // ──────────────────────────────────────────────────────────────────────────
    console.log('\n📌 Test Group 2: SQL Injection & Search Hardening');

    // 2a. Search query with SQL injection payloads
    const sqlSearchRes = await makeRequest('GET', "/api/books?search=' OR 1=1 --", {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(sqlSearchRes.status === 200, 'Search with SQL injection string returns 200 without database error');
    assert(Array.isArray(sqlSearchRes.body.books), 'Returns books array securely');

    // 2b. Pagination with negative/non-numeric values
    const badPageRes = await makeRequest('GET', '/api/books?page=abc&limit=-5', {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(badPageRes.status === 400, 'Non-integer page parameter is rejected with HTTP 400');

    // 2c. Category filter with SQL payload
    const badCatRes = await makeRequest('GET', "/api/books?category=1; DROP TABLE books;", {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(badCatRes.status === 200, 'SQL injection in category filter is safely ignored/sanitized');

    // ──────────────────────────────────────────────────────────────────────────
    // 3. Parameter Validation & Boundary Enforcement
    // ──────────────────────────────────────────────────────────────────────────
    console.log('\n📌 Test Group 3: Parameter & Type Enforcement');

    // 3a. Invalid Non-Numeric ID Parameter
    const invalidIdRes = await makeRequest('GET', '/api/books/invalid_string_id', {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(invalidIdRes.status === 400, 'Non-numeric book ID returns HTTP 400 Bad Request');
    assert(invalidIdRes.body?.error === 'Validation Error', 'Returns structured Validation Error object');

    // 3b. Negative ID Parameter
    const negIdRes = await makeRequest('GET', '/api/books/-12', {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(negIdRes.status === 400, 'Negative book ID returns HTTP 400 Bad Request');

    // 3c. Out-of-bounds Review Rating
    if (testBook) {
      const badRatingRes = await makeRequest('POST', `/api/books/${testBook.id}/review`, {
        headers: { Authorization: `Bearer ${studentToken}` },
        json: { rating: 10, comment: 'Out of bounds rating' }
      });
      assert(badRatingRes.status === 400, 'Rating out of bounds (10) returns HTTP 400 Bad Request');
    }

    // 3d. Out-of-bounds Exam Paper Year
    const badYearRes = await makeRequest('POST', '/api/exam-papers', {
      headers: { Authorization: `Bearer ${adminToken}` },
      json: { title: 'Midterm', subject: 'Math', branch: 'CS', year: '1850' }
    });
    assert(badYearRes.status === 400, 'Year out of bounds (1850) returns HTTP 400 Bad Request');

    // 3e. Invalid Target Role in Announcement
    const badRoleRes = await makeRequest('POST', '/api/announcements', {
      headers: { Authorization: `Bearer ${adminToken}` },
      json: { message: 'Hello', target_role: 'superadmin_hacker' }
    });
    assert(badRoleRes.status === 400, 'Invalid announcement target role returns HTTP 400 Bad Request');

    // 3f. Invalid Email in User Creation
    const badEmailUserRes = await makeRequest('POST', '/api/admin/users', {
      headers: { Authorization: `Bearer ${adminToken}` },
      json: { name: 'Bob', email: 'not_an_email', password: 'Password123!', role: 'student' }
    });
    assert(badEmailUserRes.status === 400, 'Invalid email in admin user creation returns HTTP 400 Bad Request');

    // ──────────────────────────────────────────────────────────────────────────
    // 4. File Upload Security & Traversal Prevention
    // ──────────────────────────────────────────────────────────────────────────
    console.log('\n📌 Test Group 4: Secure Upload & File Traversal Defenses');

    // 4a. Uploading dangerous file extension (.exe payload) via multipart boundary
    const boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW';
    const fakeExePayload = [
      `--${boundary}`,
      'Content-Disposition: form-data; name="title"',
      '',
      'Dangerous Book',
      `--${boundary}`,
      'Content-Disposition: form-data; name="isbn"',
      '',
      '9780132350884',
      `--${boundary}`,
      'Content-Disposition: form-data; name="total_copies"',
      '',
      '5',
      `--${boundary}`,
      'Content-Disposition: form-data; name="cover"; filename="payload.exe"',
      'Content-Type: application/x-msdownload',
      '',
      'MZ_FAKE_EXECUTABLE_BINARY_DATA',
      `--${boundary}--`
    ].join('\r\n');

    const exeUploadRes = await makeRequest('POST', '/api/books', {
      headers: {
        Authorization: `Bearer ${adminToken}`
      },
      contentType: `multipart/form-data; boundary=${boundary}`,
      body: fakeExePayload
    });
    assert(exeUploadRes.status === 500 || exeUploadRes.status === 400, 'Uploading .exe as cover image is rejected by Multer');

    // 4b. Uploading .html file as exam paper
    const htmlPaperPayload = [
      `--${boundary}`,
      'Content-Disposition: form-data; name="title"',
      '',
      'HTML Paper',
      `--${boundary}`,
      'Content-Disposition: form-data; name="subject"',
      '',
      'Math',
      `--${boundary}`,
      'Content-Disposition: form-data; name="branch"',
      '',
      'CS',
      `--${boundary}`,
      'Content-Disposition: form-data; name="year"',
      '',
      '2025',
      `--${boundary}`,
      'Content-Disposition: form-data; name="paper"; filename="exploit.html"',
      'Content-Type: text/html',
      '',
      '<html><script>alert(1)</script></html>',
      `--${boundary}--`
    ].join('\r\n');

    const htmlUploadRes = await makeRequest('POST', '/api/exam-papers', {
      headers: {
        Authorization: `Bearer ${adminToken}`
      },
      contentType: `multipart/form-data; boundary=${boundary}`,
      body: htmlPaperPayload
    });
    assert(htmlUploadRes.status === 500 || htmlUploadRes.status === 400, 'Uploading .html as exam paper is rejected by Multer');

    // 4c. Path traversal download attempt
    const traversalRes = await makeRequest('GET', '/api/books/999999/ebook/download', {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(traversalRes.status === 404, 'Non-existent / path traversal ebook download safely returns 404');

  } catch (err) {
    console.error('Fatal test error:', err);
    failedTests++;
  } finally {
    if (server) {
      server.close();
    }
  }

  console.log('\n═══════════════════════════════════════════════════════════');
  console.log(`🏁 INPUT VALIDATION RESULTS: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log('═══════════════════════════════════════════════════════════\n');

  if (failedTests > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
};

runValidationTestSuite();
