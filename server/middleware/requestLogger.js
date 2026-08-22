import { logSecurityEvent, getClientIp } from '../utils/appLogger.js';

// In-memory sliding tracker for anomaly detection
class AnomalyDetector {
  constructor() {
    this.ipTracking = new Map();
    // Clean up every 2 minutes
    setInterval(() => this.cleanup(), 2 * 60 * 1000).unref();
  }

  cleanup() {
    const now = Date.now();
    for (const [ip, stats] of this.ipTracking.entries()) {
      if (now - stats.lastSeen > 5 * 60 * 1000) {
        this.ipTracking.delete(ip);
      }
    }
  }

  getRecord(ip) {
    let stats = this.ipTracking.get(ip);
    const now = Date.now();
    if (!stats || now - stats.windowStart > 60 * 1000) {
      stats = {
        windowStart: now,
        lastSeen: now,
        requestCount: 0,
        unauthorizedCount: 0,
        lastBurstAlert: 0,
        lastFailureAlert: 0
      };
      this.ipTracking.set(ip, stats);
    }
    stats.lastSeen = now;
    return stats;
  }

  trackRequest(req) {
    const ip = getClientIp(req);
    const stats = this.getRecord(ip);
    const now = Date.now();
    stats.requestCount += 1;

    // 1. Traffic Burst Detection (>60 requests in 60s window from single IP)
    if (stats.requestCount > 60 && (now - stats.lastBurstAlert > 60 * 1000)) {
      stats.lastBurstAlert = now;
      logSecurityEvent('ANOMALY_TRAFFIC_BURST', {
        severity: 'HIGH',
        message: `High request volume from IP: ${stats.requestCount} req/min`,
        requestCount: stats.requestCount
      }, req);
    }

    // 2. Suspicious Scanner / Bot User-Agent Detection
    const userAgent = (req.headers['user-agent'] || '').toLowerCase();
    const suspiciousSignatures = [
      'sqlmap', 'nikto', 'nmap', 'masscan', 'acunetix', 
      'nessus', 'wpscan', 'dirbuster', 'gobuster', 'zgrab',
      'python-requests', 'scrapy', 'postmanruntime'
    ];

    const isSuspicious = suspiciousSignatures.some(sig => userAgent.includes(sig));
    if (isSuspicious && !req.url.startsWith('/api/health')) {
      logSecurityEvent('SUSPICIOUS_USER_AGENT', {
        severity: 'MEDIUM',
        message: `Request from automated tool / scanner user-agent: ${userAgent}`,
        userAgent
      }, req);
    }

    // 3. Known Vulnerability Probe Paths
    const probePatterns = [
      'wp-login', 'wp-admin', '.env', '.git', 'phpmyadmin', 
      'actuator', 'console', 'config.json', 'xmlrpc.php'
    ];
    const isProbe = probePatterns.some(probe => req.url.toLowerCase().includes(probe));
    if (isProbe) {
      logSecurityEvent('PROBE_SCAN_DETECTED', {
        severity: 'HIGH',
        message: `Access attempt to known probe/scanner endpoint: ${req.originalUrl || req.url}`,
        path: req.originalUrl || req.url
      }, req);
    }
  }

  trackResponse(req, res) {
    const ip = getClientIp(req);
    const stats = this.getRecord(ip);
    const now = Date.now();

    // Track 401 Unauthorized / 403 Forbidden spikes
    if (res.statusCode === 401 || res.statusCode === 403) {
      stats.unauthorizedCount += 1;
      if (stats.unauthorizedCount >= 8 && (now - stats.lastFailureAlert > 60 * 1000)) {
        stats.lastFailureAlert = now;
        logSecurityEvent('ANOMALY_AUTH_FAILURE_SPIKE', {
          severity: 'CRITICAL',
          message: `Elevated 401/403 authorization failures (${stats.unauthorizedCount} in 1 min) from IP`,
          unauthorizedCount: stats.unauthorizedCount
        }, req);
      }
    }
  }
}

const anomalyDetector = new AnomalyDetector();

/**
 * Anomaly Detection & Security Request Logger Middleware
 */
export const requestSecurityMonitor = (req, res, next) => {
  // Monitor incoming request
  anomalyDetector.trackRequest(req);

  // Monitor outgoing response when finished
  res.on('finish', () => {
    anomalyDetector.trackResponse(req, res);
  });

  next();
};
