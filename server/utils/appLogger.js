import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const logsDir = path.join(__dirname, '../logs');

// Ensure logs directory exists
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

const { combine, timestamp, printf, json, colorize } = winston.format;

// Human-readable format for development console
const devConsoleFormat = printf(({ level, message, timestamp, ...metadata }) => {
  let metaStr = Object.keys(metadata).length ? ` ${JSON.stringify(metadata)}` : '';
  return `[${timestamp}] ${level}: ${message}${metaStr}`;
});

// 1. General Application Logger (Combined & Errors)
export const appLogger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
    json()
  ),
  defaultMeta: { service: 'smart-library-server' },
  transports: [
    // Daily rotate combined log
    new DailyRotateFile({
      filename: path.join(logsDir, 'combined-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      zippedArchive: true,
      maxSize: '20m',
      maxFiles: '14d',
      level: 'info'
    }),
    // Daily rotate error log
    new DailyRotateFile({
      filename: path.join(logsDir, 'error-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      zippedArchive: true,
      maxSize: '20m',
      maxFiles: '30d',
      level: 'error'
    })
  ]
});

// 2. Dedicated Security & Audit Logger (Auth events, Anomaly detection, Rate limits)
export const securityLogger = winston.createLogger({
  level: 'info',
  format: combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
    json()
  ),
  defaultMeta: { service: 'smart-library-security' },
  transports: [
    new DailyRotateFile({
      filename: path.join(logsDir, 'security-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      zippedArchive: true,
      maxSize: '20m',
      maxFiles: '90d' // Keep security audit logs for 90 days
    })
  ]
});

// In development, also output colorized logs to stdout
if (process.env.NODE_ENV !== 'production') {
  appLogger.add(new winston.transports.Console({
    format: combine(
      colorize(),
      timestamp({ format: 'HH:mm:ss' }),
      devConsoleFormat
    )
  }));
  
  securityLogger.add(new winston.transports.Console({
    format: combine(
      colorize(),
      timestamp({ format: 'HH:mm:ss' }),
      devConsoleFormat
    )
  }));
}

/**
 * Helper to extract client IP safely considering proxies
 */
export const getClientIp = (req) => {
  if (!req) return 'unknown';
  const forwarded = req.headers?.['x-forwarded-for'];
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || req.connection?.remoteAddress || '127.0.0.1';
};

/**
 * Structured Security Event Dispatcher
 * @param {string} eventType - e.g. 'LOGIN_SUCCESS', 'LOGIN_FAILURE', 'UNUSUAL_TRAFFIC', 'RATE_LIMITED'
 * @param {object} details - Additional event context
 * @param {object} [req] - Express request object to extract IP and user agent
 */
export const logSecurityEvent = (eventType, details = {}, req = null) => {
  const securityEvent = {
    event: eventType,
    ip: req ? getClientIp(req) : details.ip || 'system',
    userAgent: req?.headers?.['user-agent'] || details.userAgent || 'unknown',
    userId: req?.user?.id || details.userId || null,
    userEmail: req?.user?.email || details.userEmail || null,
    path: req?.originalUrl || req?.url || details.path || null,
    method: req?.method || details.method || null,
    ...details
  };

  securityLogger.info(`[SECURITY] ${eventType}`, securityEvent);
};

// Morgan stream integration for HTTP request access logging
export const morganStream = {
  write: (message) => {
    appLogger.info(message.trim(), { type: 'http_access' });
  }
};
