/**
 * Vercel Serverless Function — Express API Catch-All
 * Routes: /api/* (e.g., /api/books, /api/auth/*, /api/borrows, /api/admin/*)
 */
import app from '../server/server.js';

export default function handler(req, res) {
  return app(req, res);
}
