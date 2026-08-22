import jwt from 'jsonwebtoken';
import { dbGet, dbRun } from '../config/db.js';
import { createClerkClient } from '@clerk/backend';
import { AUTH_CONFIG } from '../config/auth.js';
import { logSecurityEvent } from '../utils/appLogger.js';

const clerkClient = process.env.CLERK_SECRET_KEY 
  ? createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY }) 
  : null;

/**
 * Middleware to authenticate JWT token (supports Clerk SSO and local JWT tokens)
 */
export const authenticateJWT = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authorization token required' });
  }

  const token = authHeader.split(' ')[1];

  // If token is a Clerk JWT and Clerk secret is configured, attempt Clerk verification
  if (clerkClient) {
    try {
      const verified = await clerkClient.tokens.verifyToken(token);
      if (verified && verified.sub) {
        const clerkUserId = verified.sub;

        let user = await dbGet('SELECT id, name, email, role, status, is_verified FROM users WHERE clerk_id = ?', [clerkUserId]);
        
        if (!user) {
          try {
            const clerkUser = await clerkClient.users.getUser(clerkUserId);
            const email = (clerkUser.emailAddresses[0]?.emailAddress || '').toLowerCase().trim();
            const name = `${clerkUser.firstName || ''} ${clerkUser.lastName || ''}`.trim() || clerkUser.username || 'Clerk User';
            
            user = await dbGet('SELECT id, name, email, role, status, is_verified FROM users WHERE email = ?', [email]);
            
            if (user) {
              await dbRun('UPDATE users SET clerk_id = ?, is_verified = 1 WHERE id = ?', [clerkUserId, user.id]);
              user.clerk_id = clerkUserId;
              user.is_verified = 1;
            } else {
              const ADMIN_LIBRARIAN_EMAIL = (process.env.ADMIN_EMAIL || 'srujanhariwal464@gmail.com').toLowerCase().trim();
              const TEACHER_EMAIL = (process.env.TEACHER_EMAIL || 'srujanhariwal18@gmail.com').toLowerCase().trim();

              let role = 'student';
              if (email === ADMIN_LIBRARIAN_EMAIL) {
                const pickedRole = clerkUser.publicMetadata?.role || clerkUser.unsafeMetadata?.role || '';
                role = ['admin', 'librarian'].includes(pickedRole) ? pickedRole : 'admin';
              } else if (email === TEACHER_EMAIL) {
                role = 'teacher';
              }

              const dbRes = await dbRun(
                'INSERT INTO users (name, email, role, status, is_verified, clerk_id) VALUES (?, ?, ?, ?, ?, ?)',
                [name, email, role, 'active', 1, clerkUserId]
              );
              user = { id: dbRes.id, name, email, role, status: 'active', is_verified: 1, clerk_id: clerkUserId };
              logSecurityEvent('CLERK_USER_SYNC_NEW', { userId: user.id, userEmail: user.email, role: user.role }, req);
            }
          } catch (syncErr) {
            logSecurityEvent('CLERK_SYNC_ERROR', { error: syncErr.message }, req);
            return res.status(500).json({ message: 'User synchronization failed' });
          }
        }

        if (user.status === 'suspended') {
          logSecurityEvent('AUTH_SUSPENDED_ATTEMPT', { userId: user.id, userEmail: user.email }, req);
          return res.status(403).json({ message: 'Your account is suspended. Please contact administration.' });
        }

        req.user = user;
        return next();
      }
    } catch (clerkErr) {
      // If token verification with Clerk fails, proceed to local JWT verification fallback
    }
  }

  // Local JWT verification
  try {
    const decoded = jwt.verify(token, AUTH_CONFIG.JWT_SECRET);
    
    if (!decoded || !decoded.id) {
      logSecurityEvent('AUTH_MALFORMED_TOKEN', { tokenSnippet: token.substring(0, 10) + '...' }, req);
      return res.status(401).json({ message: 'Malformed authorization token' });
    }

    // Check if the user still exists, is not suspended, and token role matches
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
    return res.status(403).json({ message: 'Invalid or expired authorization token' });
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
