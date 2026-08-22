import { logSecurityEvent, getClientIp } from '../utils/appLogger.js';

// In-memory sliding tracker for anomaly detection and bot scraping prevention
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
        lastFailureAlert: 0,
        sequentialIdHistory: []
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
    const url = req.originalUrl || req.url || '';
    const lowerUrl = url.toLowerCase();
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

    // 2. Honeypot Route Detection (Invisible routes that only automated crawlers/bots scrape)
    const honeypotRoutes = [
      '/api/v0/catalog',
      '/api/admin/backup',
      '/api/honeypot',
      '/api/hidden-books',
      '/api/crawler-trap'
    ];
    if (honeypotRoutes.some(route => lowerUrl.startsWith(route))) {
      logSecurityEvent('BOT_HONEYPOT_TRIGGERED', {
        severity: 'CRITICAL',
        message: `Automated bot/scraper trapped by honeypot endpoint: ${url}`,
        path: url
      }, req);
    }

    // 3. Suspicious Scanner / Scraper Bot User-Agent Detection
    const userAgent = (req.headers['user-agent'] || '').toLowerCase();
    const suspiciousSignatures = [
      'sqlmap', 'nikto', 'nmap', 'masscan', 'acunetix', 
      'nessus', 'wpscan', 'dirbuster', 'gobuster', 'zgrab',
      'python-requests', 'scrapy', 'beautifulsoup', 'urllib',
      'aiohttp', 'selenium', 'phantomjs', 'puppeteer'
    ];

    const isSuspicious = suspiciousSignatures.some(sig => userAgent.includes(sig));
    if (isSuspicious && !url.startsWith('/api/health')) {
      logSecurityEvent('SUSPICIOUS_USER_AGENT', {
        severity: 'MEDIUM',
        message: `Request from automated tool / scraper user-agent: ${userAgent}`,
        userAgent
      }, req);
    }

    // 4. Missing Standard Browser Headers on Scraping Targets
    if (url.startsWith('/api/books') && !req.headers['accept'] && !req.headers['authorization']) {
      logSecurityEvent('SUSPICIOUS_BOT_FINGERPRINT', {
        severity: 'LOW',
        message: 'API catalog requested without standard Accept header',
        path: url
      }, req);
    }

    // 5. Sequential ID Scraping Pattern Detection (e.g. /api/books/1, /api/books/2, /api/books/3...)
    const numericIdMatch = url.match(/\/api\/(?:books|borrows|reservations|exam-papers)\/(\d+)/);
    if (numericIdMatch) {
      const resourceId = parseInt(numericIdMatch[1], 10);
      stats.sequentialIdHistory.push({ id: resourceId, time: now });
      // Keep only history in past 30 seconds
      stats.sequentialIdHistory = stats.sequentialIdHistory.filter(h => (now - h.time) < 30 * 1000);

      if (stats.sequentialIdHistory.length >= 8) {
        const ids = stats.sequentialIdHistory.map(h => h.id);
        const isSequential = ids.every((val, idx) => idx === 0 || Math.abs(val - ids[idx - 1]) <= 2);
        if (isSequential) {
          logSecurityEvent('SEQUENTIAL_SCRAPING_DETECTED', {
            severity: 'HIGH',
            message: `Sequential ID resource scraping detected (${ids.length} consecutive IDs in 30s)`,
            scrapedIds: ids,
            path: url
          }, req);
        }
      }
    }

    // 6. Known Vulnerability Probe Paths
    const probePatterns = [
      'wp-login', 'wp-admin', '.env', '.git', 'phpmyadmin', 
      'actuator', 'console', 'config.json', 'xmlrpc.php'
    ];
    const isProbe = probePatterns.some(probe => lowerUrl.includes(probe));
    if (isProbe) {
      logSecurityEvent('PROBE_SCAN_DETECTED', {
        severity: 'HIGH',
        message: `Access attempt to known probe/scanner endpoint: ${url}`,
        path: url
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
