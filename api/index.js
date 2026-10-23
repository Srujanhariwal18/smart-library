/**
 * Vercel Serverless Function — Express API Entry Point
 * Route: /api
 */
import app from '../server/server.js';

export default function handler(req, res) {
  return app(req, res);
}
