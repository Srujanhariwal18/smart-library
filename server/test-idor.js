/**
 * Automated IDOR & Resource Ownership Security Test Suite
 * Tests strict object-level authorization across multiple users and roles.
 */
import http from 'http';
import jwt from 'jsonwebtoken';
import { dbGet, dbRun, dbAll } from './config/db.js';
import { AUTH_CONFIG } from './config/auth.js';
import express from 'express';
import cors from 'cors';

// Import routers
import authRouter from './routes/auth.js';
import booksRouter from './routes/books.js';
import borrowsRouter from './routes/borrows.js';
import reservationsRouter from './routes/reservations.js';
import reviewsRouter from './routes/reviews.js';
import notificationsRouter from './routes/notifications.js';
import adminRouter from './routes/admin.js';

const app = express();
app.use(cors());
app.use(express.json());

// Mount routers
app.use('/api/auth', authRouter);
app.use('/api/books', booksRouter);
app.use('/api/borrows', borrowsRouter);
app.use('/api/reservations', reservationsRouter);
app.use('/api', reviewsRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/admin', adminRouter);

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

function makeToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, name: user.name, role: user.role },
    AUTH_CONFIG.JWT_SECRET,
    { expiresIn: '1h' }
  );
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
  console.log('🛡️  SMART LIBRARY — IDOR & RESOURCE OWNERSHIP TEST SUITE');
  console.log('═══════════════════════════════════════════════════════════\n');

  // Start test server on random high port
  server = app.listen(0);
  const port = server.address().port;
  baseUrl = `http://127.0.0.1:${port}`;

  // 1. Setup Test Users
  const studentA = { id: 9101, name: 'Alice Student', email: 'alice.idor@test.com', role: 'student', status: 'active', is_verified: 1 };
  const studentB = { id: 9102, name: 'Bob Student', email: 'bob.idor@test.com', role: 'student', status: 'active', is_verified: 1 };
  const teacherA = { id: 9103, name: 'Clara Teacher', email: 'clara.idor@test.com', role: 'teacher', status: 'active', is_verified: 1 };
  const teacherB = { id: 9104, name: 'David Teacher', email: 'david.idor@test.com', role: 'teacher', status: 'active', is_verified: 1 };
  const librarian = { id: 9105, name: 'Lucy Librarian', email: 'lucy.idor@test.com', role: 'librarian', status: 'active', is_verified: 1 };
  const admin = { id: 9106, name: 'Adam Admin', email: 'adam.idor@test.com', role: 'admin', status: 'active', is_verified: 1 };

  for (const u of [studentA, studentB, teacherA, teacherB, librarian, admin]) {
    await dbRun('DELETE FROM users WHERE id = ? OR email = ?', [u.id, u.email]);
    await dbRun(
      'INSERT INTO users (id, name, email, password_hash, role, status, is_verified) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [u.id, u.name, u.email, '$2a$12$e8xL47rXJ3y8nE92u9B8IuN9y/E5/wZzN7e5H9h7g3b1a2c3d4e5f', u.role, u.status, u.is_verified]
    );
  }

  // Setup test books
  await dbRun('DELETE FROM books WHERE id IN (9901, 9902)');
  await dbRun(`
    INSERT INTO books (id, title, isbn, total_copies, available_copies)
    VALUES (9901, 'IDOR Security in Node.js', '978-IDOR-001', 5, 0),
           (9902, 'Advanced Web Security', '978-IDOR-002', 5, 5)
  `);

  const tokenAlice = makeToken(studentA);
  const tokenBob = makeToken(studentB);
  const tokenClara = makeToken(teacherA);
  const tokenDavid = makeToken(teacherB);
  const tokenLucy = makeToken(librarian);
  const tokenAdam = makeToken(admin);

  console.log('--- TEST SUITE 1: Reservations Ownership & IDOR Protection ---');

  // Alice reserves book 9901 (has 0 available copies)
  const resReserve = await request('POST', '/api/reservations/reserve', { bookId: 9901 }, tokenAlice);
  assert(resReserve.status === 201, 'Alice successfully reserves unavailable book');

  const aliceRes = await dbGet('SELECT id FROM reservations WHERE user_id = ? AND book_id = 9901', [studentA.id]);
  const aliceResId = aliceRes.id;

  // Bob attempts IDOR: cancel Alice's reservation
  const resBobCancelAlice = await request('POST', `/api/reservations/cancel/${aliceResId}`, {}, tokenBob);
  assert(resBobCancelAlice.status === 403, 'Bob is forbidden (403) from cancelling Alice\'s reservation');

  // Bob attempts IDOR: view Alice's single reservation by ID
  const resBobViewAliceRes = await request('GET', `/api/reservations/${aliceResId}`, null, tokenBob);
  assert(resBobViewAliceRes.status === 403, 'Bob is forbidden (403) from viewing Alice\'s reservation details');

  // Alice can view her own reservation
  const resAliceViewOwnRes = await request('GET', `/api/reservations/${aliceResId}`, null, tokenAlice);
  assert(resAliceViewOwnRes.status === 200, 'Alice can view her own reservation details');

  // Librarian can view any reservation
  const resLibrarianViewAliceRes = await request('GET', `/api/reservations/${aliceResId}`, null, tokenLucy);
  assert(resLibrarianViewAliceRes.status === 200, 'Librarian can legitimately view reservation details');

  // Alice cancels her own reservation
  const resAliceCancelOwn = await request('POST', `/api/reservations/cancel/${aliceResId}`, {}, tokenAlice);
  assert(resAliceCancelOwn.status === 200, 'Alice can successfully cancel her own reservation');

  console.log('\n--- TEST SUITE 2: Borrows & Circulation IDOR Protection ---');

  // Teacher Clara requests to borrow book 9902
  const resClaraBorrowReq = await request('POST', '/api/borrows/request-borrow', { bookId: 9902 }, tokenClara);
  assert(resClaraBorrowReq.status === 201, 'Clara submits borrow request');

  const claraBorrow = await dbGet('SELECT id FROM borrows WHERE user_id = ? AND book_id = 9902', [teacherA.id]);
  const claraBorrowId = claraBorrow.id;

  // Teacher David attempts IDOR: request return on Clara's borrow
  const resDavidReturnClara = await request('POST', `/api/borrows/request-return/${claraBorrowId}`, {}, tokenDavid);
  assert(resDavidReturnClara.status === 404, 'David cannot request return on Clara\'s borrow record (404/Not Found for his user_id)');

  // Teacher David attempts IDOR: request renewal on Clara's borrow
  const resDavidRenewClara = await request('POST', `/api/borrows/request-renewal/${claraBorrowId}`, {}, tokenDavid);
  assert(resDavidRenewClara.status === 404, 'David cannot request renewal on Clara\'s borrow record (404/Not Found for his user_id)');

  // Bob (student) attempts IDOR: view Clara's borrow record
  const resBobViewClaraBorrow = await request('GET', `/api/borrows/${claraBorrowId}`, null, tokenBob);
  assert(resBobViewClaraBorrow.status === 403, 'Bob is forbidden (403) from viewing Clara\'s borrow details');

  // Librarian approves Clara's borrow request
  const resLibrarianApprove = await request('POST', `/api/borrows/approve/${claraBorrowId}`, {}, tokenLucy);
  assert(resLibrarianApprove.status === 200, 'Librarian can legitimately approve circulation request');

  // Clara can view her own borrow record
  const resClaraViewOwnBorrow = await request('GET', `/api/borrows/${claraBorrowId}`, null, tokenClara);
  assert(resClaraViewOwnBorrow.status === 200, 'Clara can view her own borrow record');

  console.log('\n--- TEST SUITE 3: Notifications IDOR Protection ---');

  // Create notification for Alice
  const { id: notifId } = await dbRun('INSERT INTO notifications (user_id, message, is_read) VALUES (?, ?, 0)', [studentA.id, 'Secret message for Alice']);

  // Bob attempts IDOR: mark Alice's notification as read
  const resBobReadAliceNotif = await request('PUT', `/api/notifications/${notifId}/read`, {}, tokenBob);
  assert(resBobReadAliceNotif.status === 404, 'Bob cannot mark Alice\'s notification as read (404 Not Found)');

  // Bob attempts IDOR: delete Alice's notification
  const resBobDeleteAliceNotif = await request('DELETE', `/api/notifications/${notifId}`, null, tokenBob);
  assert(resBobDeleteAliceNotif.status === 404, 'Bob cannot delete Alice\'s notification (404 Not Found)');

  // Alice marks her own notification as read
  const resAliceReadOwn = await request('PUT', `/api/notifications/${notifId}/read`, {}, tokenAlice);
  assert(resAliceReadOwn.status === 200, 'Alice successfully marks her own notification as read');

  // Alice deletes her own notification
  const resAliceDeleteOwn = await request('DELETE', `/api/notifications/${notifId}`, null, tokenAlice);
  assert(resAliceDeleteOwn.status === 200, 'Alice successfully deletes her own notification');

  console.log('\n--- TEST SUITE 4: Reviews & Wishlists IDOR Protection ---');

  // Alice creates a review for book 9902
  const resAliceReview = await request('POST', '/api/books/9902/review', { rating: 5, comment: 'Excellent book by Alice' }, tokenAlice);
  assert(resAliceReview.status === 201 || resAliceReview.status === 200, 'Alice creates a review');

  const aliceReview = await dbGet('SELECT id FROM reviews WHERE user_id = ? AND book_id = 9902', [studentA.id]);
  const aliceReviewId = aliceReview.id;

  // Bob attempts IDOR: delete Alice's review
  const resBobDeleteAliceReview = await request('DELETE', `/api/reviews/${aliceReviewId}`, null, tokenBob);
  assert(resBobDeleteAliceReview.status === 403, 'Bob is forbidden (403) from deleting Alice\'s review');

  // Alice adds book 9902 to her wishlist
  const resAliceWishlist = await request('POST', '/api/wishlist/toggle', { bookId: 9902 }, tokenAlice);
  assert(resAliceWishlist.status === 200, 'Alice adds book to wishlist');

  const aliceWishlistItem = await dbGet('SELECT id FROM wishlists WHERE user_id = ? AND book_id = 9902', [studentA.id]);
  const aliceWishlistId = aliceWishlistItem.id;

  // Bob attempts IDOR: delete Alice's wishlist item
  const resBobDeleteAliceWishlist = await request('DELETE', `/api/wishlist/${aliceWishlistId}`, null, tokenBob);
  assert(resBobDeleteAliceWishlist.status === 404, 'Bob cannot delete Alice\'s wishlist item (404 Not Found)');

  // Alice deletes her own wishlist item
  const resAliceDeleteOwnWishlist = await request('DELETE', `/api/wishlist/${aliceWishlistId}`, null, tokenAlice);
  assert(resAliceDeleteOwnWishlist.status === 200, 'Alice can delete her own wishlist item');

  console.log('\n--- TEST SUITE 5: Activity Logs & Admin Guard IDOR Protection ---');

  // Log an activity for Alice
  await dbRun('INSERT INTO user_activity_logs (user_id, action, details) VALUES (?, ?, ?)', [studentA.id, 'LOGIN', 'Alice logged in from mobile']);

  // Alice gets her personal activity logs
  const resAliceLogs = await request('GET', '/api/auth/activity-logs', null, tokenAlice);
  assert(resAliceLogs.status === 200 && Array.isArray(resAliceLogs.data) && resAliceLogs.data.length > 0, 'Alice can fetch her personal activity logs');

  // Bob attempts to view admin system-wide logs
  const resBobAdminLogs = await request('GET', '/api/admin/logs', null, tokenBob);
  assert(resBobAdminLogs.status === 403, 'Bob (student) is forbidden (403) from accessing admin audit logs');

  // Bob attempts to modify another user via admin endpoint
  const resBobEditUser = await request('PUT', `/api/admin/users/${studentA.id}`, { role: 'admin' }, tokenBob);
  assert(resBobEditUser.status === 403, 'Bob is forbidden (403) from modifying user records via admin API');

  // Admin legitimately accesses logs
  const resAdminLogs = await request('GET', '/api/admin/logs', null, tokenAdam);
  assert(resAdminLogs.status === 200, 'Admin can legitimately access system audit logs');

  // Clean up test data
  await dbRun('DELETE FROM users WHERE id IN (9101, 9102, 9103, 9104, 9105, 9106)');
  await dbRun('DELETE FROM books WHERE id IN (9901, 9902)');

  server.close();

  console.log('\n═══════════════════════════════════════════════════════════');
  console.log(`🏁 TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('═══════════════════════════════════════════════════════════');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Fatal Test Runner Error:', err);
  if (server) server.close();
  process.exit(1);
});
