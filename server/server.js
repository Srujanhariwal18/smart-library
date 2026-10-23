import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Validate environment settings and cryptographic secrets at startup
import { validateEnvironment } from './utils/envValidator.js';
import { appLogger, morganStream, logSecurityEvent, getClientIp } from './utils/appLogger.js';
import { requestSecurityMonitor } from './middleware/requestLogger.js';
import { dbGet } from './config/db.js';

// Import routers
import authRouter from './routes/auth.js';
import booksRouter from './routes/books.js';
import borrowsRouter from './routes/borrows.js';
import reservationsRouter from './routes/reservations.js';
import reviewsRouter from './routes/reviews.js';
import notificationsRouter from './routes/notifications.js';
import adminRouter from './routes/admin.js';
import exampapersRouter from './routes/exampapers.js';
import announcementsRouter from './routes/announcements.js';

// Import cron scheduler
import { initCronScheduler } from './cron/reminders.js';

// Run startup environment validator
validateEnvironment();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';

// Trust proxy for reverse proxies (Nginx, Cloudflare, Render, Railway, AWS ALB)
app.set('trust proxy', 1);

// 1. HTTPS Enforcement Middleware for Production & Reverse Proxies
app.use((req, res, next) => {
  if (isProduction) {
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    if (!isHttps) {
      logSecurityEvent('HTTP_TO_HTTPS_REDIRECT', { originalUrl: req.originalUrl }, req);
      return res.redirect(301, `https://${req.headers.host}${req.url}`);
    }
  }
  next();
});

// 2. HTTP Security Headers via Helmet
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "blob:", "https:", "http:"],
      connectSrc: ["'self'", "https:", "wss:", "http://localhost:*", "ws://localhost:*"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: isProduction ? [] : null
    }
  },
  hsts: {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true
  },
  frameguard: {
    action: 'deny'
  },
  noSniff: true,
  referrerPolicy: {
    policy: 'strict-origin-when-cross-origin'
  },
  crossOriginResourcePolicy: {
    policy: 'cross-origin'
  }
}));

// 3. CORS Hardening with Explicit Origin Matching
const allowedOrigins = [
  process.env.CLIENT_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : null,
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3000'
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow non-browser requests or matching origins
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    // Allow Vercel preview deployments if running in Vercel environment
    if (process.env.VERCEL && /\.vercel\.app$/.test(new URL(origin).hostname)) {
      return callback(null, true);
    }
    if (!isProduction) {
      // In development, permit local network addresses
      return callback(null, true);
    }
    logSecurityEvent('CORS_BLOCKED_ORIGIN', { blockedOrigin: origin });
    return callback(new Error(`CORS origin '${origin}' is not allowed by policy.`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// 4. Structured HTTP Access Logging via Morgan
app.use(morgan(
  ':remote-addr - :remote-user [:date[clf]] ":method :url HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent" - :response-time ms',
  { stream: morganStream }
));

// 5. Anomaly Detection & Request Monitoring Middleware
app.use(requestSecurityMonitor);

// 6. Body Parsers with Controlled Limits (prevents memory payload flooding)
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 7. Static File Serving with Cache and Security Controls
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  dotfiles: 'deny',
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
  }
}));

// Ensure default placeholder image exists
const placeholderPath = path.join(__dirname, 'uploads/covers/placeholder.jpg');
if (!fs.existsSync(placeholderPath)) {
  fs.mkdirSync(path.dirname(placeholderPath), { recursive: true });
  fs.writeFileSync(placeholderPath, '');
}

// 8. Health Check Endpoint (For uptime monitoring, load balancers, and readiness probes)
app.get('/api/health', async (req, res) => {
  try {
    const dbCheck = await dbGet('SELECT 1 as alive');
    res.json({
      status: 'healthy',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      database: dbCheck?.alive === 1 ? 'connected' : 'disconnected',
      environment: process.env.NODE_ENV || 'development'
    });
  } catch (err) {
    appLogger.error('Health check failed:', { error: err.message });
    res.status(503).json({
      status: 'unhealthy',
      database: 'disconnected',
      error: isProduction ? 'Service unavailable' : err.message
    });
  }
});

import { globalApiRateLimiter } from './middleware/rateLimiter.js';

// 9. Bot Honeypot Traps (Decoys to catch scrapers and scanners)
app.all(['/api/v0/catalog', '/api/admin/backup', '/api/honeypot', '/api/hidden-books', '/api/crawler-trap'], (req, res) => {
  res.status(403).json({ error: 'Access Denied', message: 'Automated crawler / bot detected.' });
});

// 10. Global API Catch-All Rate Limiter (100 req/min per IP)
app.use('/api', globalApiRateLimiter);

// 11. Mount Application API Routes
app.use('/api/auth', authRouter);
app.use('/api/books', booksRouter);
app.use('/api/borrows', borrowsRouter);
app.use('/api/reservations', reservationsRouter);
app.use('/api', reviewsRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/admin', adminRouter);
app.use('/api/exam-papers', exampapersRouter);
app.use('/api/announcements', announcementsRouter);

// 12. 404 Route Handler
app.use((req, res) => {
  res.status(404).json({ message: 'Resource endpoint not found' });
});

// 11. Structured Global Error Handler
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  const isInternal = status >= 500;

  // Log structured error event with stack trace and request context
  appLogger.error(`[API ERROR] ${req.method} ${req.originalUrl || req.url} - ${err.message}`, {
    statusCode: status,
    ip: getClientIp(req),
    userId: req.user?.id || null,
    userAgent: req.headers['user-agent'] || 'unknown',
    stack: err.stack,
    name: err.name
  });

  if (isInternal) {
    logSecurityEvent('SERVER_INTERNAL_ERROR', {
      statusCode: status,
      errorMessage: err.message,
      path: req.originalUrl || req.url
    }, req);
  }

  res.status(status).json({
    message: isProduction && isInternal ? 'Internal server error. Please try again later.' : (err.message || 'Internal server error'),
    ...(isProduction ? {} : { stack: err.stack })
  });
});

// Start Express Server in standalone Node.js runtime (avoid starting listener in serverless or test environments)
let server = null;
if (!process.env.VERCEL && process.env.NODE_ENV !== 'test') {
  server = app.listen(PORT, () => {
    appLogger.info(`Smart Library backend running on port ${PORT} [Mode: ${process.env.NODE_ENV || 'development'}]`);
    
    // Start cron scheduler for email reminders
    initCronScheduler();
  });
}

export { server };
export default app;
