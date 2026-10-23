/**
 * Vercel Serverless Function — Health Check
 * Route: GET /api/health
 * Executes the Express server's integrated health check probe.
 */
import app from '../server/server.js';

export default function handler(req, res) {
  return app(req, res);
}
