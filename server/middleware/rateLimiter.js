/**
 * In-Memory Sliding-Window Rate Limiter for Authentication and Sensitive Endpoints
 * Protects against brute force, credential stuffing, and email bombing attacks.
 */

class MemoryRateLimiter {
  constructor(options = {}) {
    this.windowMs = options.windowMs || 15 * 60 * 1000; // default 15 minutes
    this.max = options.max || 5; // default max 5 requests per window
    this.message = options.message || 'Too many requests. Please try again later.';
    this.keyGenerator = options.keyGenerator || ((req) => req.ip || req.connection.remoteAddress || 'unknown');
    this.skipSuccessfulRequests = options.skipSuccessfulRequests || false;
    this.hits = new Map();

    // Periodically clean up expired entries every 5 minutes to prevent memory leaks
    setInterval(() => this.cleanup(), 5 * 60 * 1000).unref();
  }

  cleanup() {
    const now = Date.now();
    for (const [key, record] of this.hits.entries()) {
      if (now > record.resetTime) {
        this.hits.delete(key);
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

      let record = this.hits.get(key);
      if (!record || now > record.resetTime) {
        record = {
          count: 0,
          resetTime: now + this.windowMs
        };
        this.hits.set(key, record);
      }

      record.count += 1;

      const remaining = Math.max(0, this.max - record.count);
      const retryAfterSeconds = Math.ceil((record.resetTime - now) / 1000);

      res.setHeader('X-RateLimit-Limit', this.max);
      res.setHeader('X-RateLimit-Remaining', remaining);
      res.setHeader('X-RateLimit-Reset', Math.ceil(record.resetTime / 1000));

      if (record.count > this.max) {
        res.setHeader('Retry-After', retryAfterSeconds);
        return res.status(429).json({
          error: 'Too Many Requests',
          message: `${this.message} Try again in ${Math.ceil(retryAfterSeconds / 60)} minute(s).`,
          retryAfter: retryAfterSeconds
        });
      }

      // Attach reset helper to response for login success cleanup
      res.locals.rateLimiterKey = key;
      res.locals.rateLimiter = this;

      next();
    };
  }
}

// 1. Strict Login Brute Force Protection (5 attempts per 15 minutes per IP + email)
export const loginRateLimiter = new MemoryRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many failed login attempts from this device/account.',
  keyGenerator: (req) => {
    const email = (req.body?.email || '').toLowerCase().trim();
    const ip = req.ip || req.connection?.remoteAddress || '127.0.0.1';
    return `login:${ip}:${email}`;
  }
}).middleware();

// Helper to clear failed login attempts on successful authentication
export const clearLoginRateLimit = (req) => {
  const email = (req.body?.email || '').toLowerCase().trim();
  const ip = req.ip || req.connection?.remoteAddress || '127.0.0.1';
  loginRateLimiterInstance.resetKey(`login:${ip}:${email}`);
};

export const loginRateLimiterInstance = new MemoryRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyGenerator: (req) => {
    const email = (req.body?.email || '').toLowerCase().trim();
    const ip = req.ip || req.connection?.remoteAddress || '127.0.0.1';
    return `login:${ip}:${email}`;
  }
});

// 2. Forgot Password Request Rate Limiter (3 requests per 15 minutes per IP)
export const forgotPasswordRateLimiter = new MemoryRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 3,
  message: 'Too many password reset requests. Please check your inbox or try again later.',
  keyGenerator: (req) => {
    const ip = req.ip || req.connection?.remoteAddress || '127.0.0.1';
    return `forgot_pwd:${ip}`;
  }
}).middleware();

// 3. Verification Resend Rate Limiter (3 requests per 15 minutes per IP)
export const resendVerificationRateLimiter = new MemoryRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 3,
  message: 'Too many email verification resend attempts.',
  keyGenerator: (req) => {
    const ip = req.ip || req.connection?.remoteAddress || '127.0.0.1';
    return `resend_verify:${ip}`;
  }
}).middleware();

// 4. General Auth Rate Limiter (30 requests per minute per IP for registration/other routes)
export const generalAuthRateLimiter = new MemoryRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: 'Too many authentication requests.',
  keyGenerator: (req) => {
    const ip = req.ip || req.connection?.remoteAddress || '127.0.0.1';
    return `general_auth:${ip}`;
  }
}).middleware();
