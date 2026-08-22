/**
 * Comprehensive Sliding-Window Rate Limiting and Abuse Protection
 * Protects against brute force, credential stuffing, scraping, DoS, and automated bot attacks.
 */
import { logSecurityEvent, getClientIp } from '../utils/appLogger.js';

export class MemoryRateLimiter {
  constructor(options = {}) {
    this.name = options.name || 'default_limiter';
    this.windowMs = options.windowMs || 15 * 60 * 1000; // default 15 minutes
    this.max = options.max || 5; // default max 5 requests per window
    this.message = options.message || 'Too many requests. Please try again later.';
    this.keyGenerator = options.keyGenerator || ((req) => getClientIp(req));
    this.skipSuccessfulRequests = options.skipSuccessfulRequests || false;
    this.hits = new Map();

    // Periodically clean up expired entries every 3 minutes to prevent memory leaks
    setInterval(() => this.cleanup(), 3 * 60 * 1000).unref();
  }

  cleanup() {
    const now = Date.now();
    for (const [key, timestamps] of this.hits.entries()) {
      const validTimestamps = timestamps.filter(time => (now - time) < this.windowMs);
      if (validTimestamps.length === 0) {
        this.hits.delete(key);
      } else {
        this.hits.set(key, validTimestamps);
      }
    }
  }

  resetKey(key) {
    this.hits.delete(key);
  }

  middleware() {
    return (req, res, next) => {
      const key = this.keyGenerator(req);
      const now = Date.now();

      let timestamps = this.hits.get(key) || [];
      // Filter timestamps outside current sliding window
      timestamps = timestamps.filter(time => (now - time) < this.windowMs);

      const count = timestamps.length + 1;
      const remaining = Math.max(0, this.max - count);
      const oldestTimestamp = timestamps[0] || now;
      const resetTime = oldestTimestamp + this.windowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((resetTime - now) / 1000));

      res.setHeader('X-RateLimit-Limit', this.max);
      res.setHeader('X-RateLimit-Remaining', remaining);
      res.setHeader('X-RateLimit-Reset', Math.ceil(resetTime / 1000));

      if (count > this.max) {
        res.setHeader('Retry-After', retryAfterSeconds);

        // Dispatch security log event for rate limit trip
        logSecurityEvent('RATE_LIMITED', {
          limiterName: this.name,
          limit: this.max,
          windowMs: this.windowMs,
          retryAfterSeconds,
          key
        }, req);

        return res.status(429).json({
          error: 'Too Many Requests',
          message: `${this.message} Please try again in ${retryAfterSeconds > 60 ? Math.ceil(retryAfterSeconds / 60) + ' minute(s)' : retryAfterSeconds + ' second(s)'}.`,
          retryAfter: retryAfterSeconds
        });
      }

      timestamps.push(now);
      this.hits.set(key, timestamps);

      // Attach reset helper to response for login success cleanup
      res.locals.rateLimiterKey = key;
      res.locals.rateLimiter = this;

      next();
    };
  }
}

// ─── 1. Global API Catch-All Rate Limiter ──────────────────────────────────
// 100 requests per 1 minute per IP across any /api/* endpoints
export const globalApiRateLimiter = new MemoryRateLimiter({
  name: 'global_api',
  windowMs: 60 * 1000,
  max: 100,
  message: 'API rate limit exceeded.',
  keyGenerator: (req) => `global:${getClientIp(req)}`
}).middleware();

// ─── 2. Account Registration Limiter ────────────────────────────────────────
// Strict limit: 3 account creations per 1 hour per IP (prevents mass spam/bot account generation)
export const registerRateLimiter = new MemoryRateLimiter({
  name: 'account_registration',
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3,
  message: 'Account creation rate limit reached from this network.',
  keyGenerator: (req) => `register:${getClientIp(req)}`
}).middleware();

// ─── 3. Strict Login Brute-Force Rate Limiter ──────────────────────────────
// 5 attempts per 15 minutes per (IP + email)
export const loginRateLimiterInstance = new MemoryRateLimiter({
  name: 'login_brute_force',
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many failed login attempts from this device/account.',
  keyGenerator: (req) => {
    const email = (req.body?.email || '').toLowerCase().trim();
    const ip = getClientIp(req);
    return `login:${ip}:${email}`;
  }
});
export const loginRateLimiter = loginRateLimiterInstance.middleware();

// Helper to clear failed login attempts upon successful authentication
export const clearLoginRateLimit = (req) => {
  const email = (req.body?.email || '').toLowerCase().trim();
  const ip = getClientIp(req);
  loginRateLimiterInstance.resetKey(`login:${ip}:${email}`);
};

// ─── 4. Password Reset Request Rate Limiter ────────────────────────────────
// 3 requests per 15 minutes per IP
export const forgotPasswordRateLimiter = new MemoryRateLimiter({
  name: 'forgot_password',
  windowMs: 15 * 60 * 1000,
  max: 3,
  message: 'Too many password reset requests. Please check your inbox or try again later.',
  keyGenerator: (req) => `forgot_pwd:${getClientIp(req)}`
}).middleware();

// ─── 5. Email Verification Resend Limiter ──────────────────────────────────
// 3 requests per 15 minutes per IP
export const resendVerificationRateLimiter = new MemoryRateLimiter({
  name: 'resend_verification',
  windowMs: 15 * 60 * 1000,
  max: 3,
  message: 'Too many email verification resend attempts.',
  keyGenerator: (req) => `resend_verify:${getClientIp(req)}`
}).middleware();

// ─── 6. General Authentication Route Limiter ───────────────────────────────
// 30 requests per minute per IP
export const generalAuthRateLimiter = new MemoryRateLimiter({
  name: 'general_auth',
  windowMs: 60 * 1000,
  max: 30,
  message: 'Too many authentication requests.',
  keyGenerator: (req) => `general_auth:${getClientIp(req)}`
}).middleware();

// ─── 7. Clerk SSO Synchronization Limiter ──────────────────────────────────
// 15 sync requests per 1 minute per IP
export const clerkSyncRateLimiter = new MemoryRateLimiter({
  name: 'clerk_sync',
  windowMs: 60 * 1000,
  max: 15,
  message: 'Too many SSO synchronization requests.',
  keyGenerator: (req) => `clerk_sync:${getClientIp(req)}`
}).middleware();

// ─── 8. Book Catalog & Anti-Scraping Limiter ───────────────────────────────
// 60 catalog requests per minute per IP (prevents full catalog scraping)
export const bookCatalogRateLimiter = new MemoryRateLimiter({
  name: 'book_catalog_scraping',
  windowMs: 60 * 1000,
  max: 60,
  message: 'Too many catalog requests. Automated scraping is prohibited.',
  keyGenerator: (req) => `catalog:${getClientIp(req)}`
}).middleware();

// ─── 9. Book Search Query Limiter ──────────────────────────────────────────
// 30 search queries per minute per IP (prevents search endpoint overloading)
export const bookSearchRateLimiter = new MemoryRateLimiter({
  name: 'book_search',
  windowMs: 60 * 1000,
  max: 30,
  message: 'Search query rate limit reached.',
  keyGenerator: (req) => `search:${getClientIp(req)}`
}).middleware();

// ─── 10. File & E-Book Download Rate Limiter ───────────────────────────────
// 10 downloads per 10 minutes per (userId || IP)
export const downloadRateLimiter = new MemoryRateLimiter({
  name: 'file_download',
  windowMs: 10 * 60 * 1000,
  max: 10,
  message: 'Download limit exceeded. Please wait before downloading more files.',
  keyGenerator: (req) => `download:${req.user?.id || getClientIp(req)}`
}).middleware();

// ─── 11. AI Generation & Heavy Query Rate Limiter ──────────────────────────
// 10 AI generation / recommendation requests per 5 minutes per user
export const aiGenerationRateLimiter = new MemoryRateLimiter({
  name: 'ai_generation',
  windowMs: 5 * 60 * 1000,
  max: 10,
  message: 'AI request limit reached. Please wait before submitting more requests.',
  keyGenerator: (req) => `ai_gen:${req.user?.id || getClientIp(req)}`
}).middleware();

// ─── 12. Book Reviews & Ratings Submission Limiter ─────────────────────────
// 5 review submissions per 1 hour per user (prevents review bombing / spam)
export const reviewSubmitRateLimiter = new MemoryRateLimiter({
  name: 'review_submission',
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: 'Review submission limit reached (max 5 per hour).',
  keyGenerator: (req) => `review_submit:${req.user?.id || getClientIp(req)}`
}).middleware();

// ─── 13. Wishlist Modification Limiter ─────────────────────────────────────
// 20 wishlist operations per 10 minutes per user
export const wishlistRateLimiter = new MemoryRateLimiter({
  name: 'wishlist_ops',
  windowMs: 10 * 60 * 1000,
  max: 20,
  message: 'Wishlist update rate limit reached.',
  keyGenerator: (req) => `wishlist:${req.user?.id || getClientIp(req)}`
}).middleware();

// ─── 14. Circulation & Borrow Request Limiter ──────────────────────────────
// 5 borrow requests per 10 minutes per user
export const borrowRequestRateLimiter = new MemoryRateLimiter({
  name: 'borrow_requests',
  windowMs: 10 * 60 * 1000,
  max: 5,
  message: 'Borrow request limit reached. Please wait before creating new requests.',
  keyGenerator: (req) => `borrow_req:${req.user?.id || getClientIp(req)}`
}).middleware();

// ─── 15. Reservation Request Limiter ───────────────────────────────────────
// 5 reservation requests per 10 minutes per user
export const reservationRateLimiter = new MemoryRateLimiter({
  name: 'reservation_requests',
  windowMs: 10 * 60 * 1000,
  max: 5,
  message: 'Reservation request limit reached.',
  keyGenerator: (req) => `reservation_req:${req.user?.id || getClientIp(req)}`
}).middleware();

// ─── 16. Exam Papers Listing & Download Limiter ────────────────────────────
// 15 exam paper requests per 10 minutes per user/IP
export const examPaperRateLimiter = new MemoryRateLimiter({
  name: 'exam_papers',
  windowMs: 10 * 60 * 1000,
  max: 15,
  message: 'Exam papers access rate limit reached.',
  keyGenerator: (req) => `exam_papers:${req.user?.id || getClientIp(req)}`
}).middleware();

// ─── 17. User Notifications Polling Limiter ────────────────────────────────
// 30 notification requests per 1 minute per user
export const notificationRateLimiter = new MemoryRateLimiter({
  name: 'notifications_poll',
  windowMs: 60 * 1000,
  max: 30,
  message: 'Notification polling rate limit exceeded.',
  keyGenerator: (req) => `notif_poll:${req.user?.id || getClientIp(req)}`
}).middleware();
