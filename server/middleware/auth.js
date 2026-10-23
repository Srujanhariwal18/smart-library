import jwt from 'jsonwebtoken';
import { dbGet, dbRun } from '../config/db.js';
import { AUTH_CONFIG } from '../config/auth.js';
import { logSecurityEvent } from '../utils/appLogger.js';
import { verifyClerkSessionToken } from '../utils/clerkAuth.js';

/**
 * Middleware to authenticate JWT token (supports both Clerk SSO and local JWT tokens)
 */
export const authenticateJWT = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authorization token required' });
  }

  const token = authHeader.split(' ')[1];
  if (!token || !token.trim()) {
    logSecurityEvent('AUTH_MALFORMED_TOKEN', { reason: 'Empty bearer token' }, req);
    return res.status(401).json({ message: 'Malformed authorization token' });
  }

  // 1. First, check if Clerk is enabled / if token verifies with Clerk
  const isClerkConfigured = Boolean(process.env.CLERK_SECRET_KEY || process.env.CLERK_JWT_KEY || process.env.ENABLE_MOCK_CLERK);
  if (isClerkConfigured) {
    try {
      const verifiedClerk = await verifyClerkSessionToken(token);
      if (verifiedClerk && verifiedClerk.clerkUserId) {
        const { clerkUserId, email, name } = verifiedClerk;

        let user = await dbGet('SELECT id, name, email, role, status, is_verified FROM users WHERE clerk_id = ?', [clerkUserId]);

        if (!user && email) {
          const lowerEmail = email.toLowerCase().trim();
          user = await dbGet('SELECT id, name, email, role, status, is_verified, clerk_id FROM users WHERE email = ?', [lowerEmail]);

          if (user) {
            if (user.clerk_id && user.clerk_id !== clerkUserId) {
              logSecurityEvent('ACCOUNT_COLLISION_ATTEMPT', { targetUserId: user.id, email: lowerEmail, clerkUserId }, req);
              return res.status(403).json({ message: 'Account is already linked to a different identity' });
            }
            await dbRun('UPDATE users SET clerk_id = ?, is_verified = 1 WHERE id = ?', [clerkUserId, user.id]);
            user.clerk_id = clerkUserId;
            user.is_verified = 1;
          } else {
            // New user provisioning based on server email policy
            const ADMIN_LIBRARIAN_EMAIL = (process.env.ADMIN_EMAIL || 'srujanhariwal464@gmail.com').toLowerCase().trim();
            const TEACHER_EMAIL = (process.env.TEACHER_EMAIL || 'srujanhariwal18@gmail.com').toLowerCase().trim();

            let role = 'student';
            if (lowerEmail === ADMIN_LIBRARIAN_EMAIL) {
              const pickedRole = verifiedClerk.claims?.role || verifiedClerk.claims?.publicMetadata?.role || '';
              role = ['admin', 'librarian'].includes(pickedRole) ? pickedRole : 'admin';
            } else if (lowerEmail === TEACHER_EMAIL) {
              role = 'teacher';
            }

            const dbRes = await dbRun(
              'INSERT INTO users (name, email, role, status, is_verified, clerk_id) VALUES (?, ?, ?, ?, ?, ?)',
              [name, lowerEmail, role, 'active', 1, clerkUserId]
            );
            user = { id: dbRes.id, name, email: lowerEmail, role, status: 'active', is_verified: 1, clerk_id: clerkUserId };
            logSecurityEvent('CLERK_USER_SYNC_NEW', { userId: user.id, userEmail: user.email, role: user.role }, req);
          }
        }

        if (!user) {
          logSecurityEvent('AUTH_USER_NOT_FOUND', { clerkUserId }, req);
          return res.status(401).json({ message: 'Account no longer exists' });
        }

        if (user.status === 'suspended') {
          logSecurityEvent('AUTH_SUSPENDED_ATTEMPT', { userId: user.id, userEmail: user.email }, req);
          return res.status(403).json({ message: 'Your account is suspended. Please contact administration.' });
        }

        req.user = user;
        return next();
      }
    } catch {
      // If token is not a valid Clerk token, fall through to local JWT verification
    }
  }

  // 2. Local JWT verification
  try {
    const decoded = jwt.verify(token, AUTH_CONFIG.JWT_SECRET);

    if (!decoded || !decoded.id) {
      logSecurityEvent('AUTH_MALFORMED_TOKEN', { tokenSnippet: token.substring(0, 10) + '...' }, req);
      return res.status(401).json({ message: 'Malformed authorization token' });
    }

    const user = await dbGet('SELECT id, name, email, role, status, is_verified FROM users WHERE id = ?', [decoded.id]);
    if (!user) {
      logSecurityEvent('AUTH_USER_NOT_FOUND', { targetUserId: decoded.id }, req);
      return res.status(401).json({ message: 'Account no longer exists' });
    }

    if (user.status === 'suspended') {
      logSecurityEvent('AUTH_SUSPENDED_ATTEMPT', { userId: user.id, userEmail: user.email }, req);
      return res.status(403).json({ message: 'Your account is suspended. Please contact administration.' });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      logSecurityEvent('AUTH_TOKEN_EXPIRED', { reason: 'JWT expired' }, req);
      return res.status(401).json({ message: 'Session expired. Please log in again.' });
    }
    logSecurityEvent('AUTH_TOKEN_INVALID', { error: err.message }, req);
    return res.status(401).json({ message: 'Invalid or expired authorization token' });
  }
};

/**
 * Middleware to enforce role-based access control (RBAC)
 * @param {string[]} roles 
 */
export const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      logSecurityEvent('ROLE_UNAUTHENTICATED', { requiredRoles: roles }, req);
      return res.status(401).json({ message: 'Unauthorized. Authentication required.' });
    }

    if (!roles.includes(req.user.role)) {
      logSecurityEvent('ROLE_ACCESS_DENIED', {
        userId: req.user.id,
        userRole: req.user.role,
        requiredRoles: roles,
        attemptedPath: req.originalUrl || req.url
      }, req);
      return res.status(403).json({ message: 'Access denied. Insufficient permissions.' });
    }

    next();
  };
};
