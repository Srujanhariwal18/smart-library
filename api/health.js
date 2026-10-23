/**
 * Vercel Serverless Function — Health Check
 * Route: GET /api/health
 */
export default function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  return res.status(200).json({
    status: 'healthy',
    platform: 'vercel-serverless',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'production',
    authProvider: 'Clerk',
    cloudDatabase: process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL ? 'configured' : 'not_set'
  });
}
