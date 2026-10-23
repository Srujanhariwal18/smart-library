import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { dbAll, dbGet, dbRun } from '../config/db.js';
import { authenticateJWT } from '../middleware/auth.js';
import { logActivity } from '../utils/logger.js';
import { AUTH_CONFIG, validatePasswordStrength } from '../config/auth.js';
import { logSecurityEvent } from '../utils/appLogger.js';
import {
  loginRateLimiter,
  clearLoginRateLimit,
  forgotPasswordRateLimiter,
  resendVerificationRateLimiter,
  generalAuthRateLimiter,
  registerRateLimiter,
  clerkSyncRateLimiter
} from '../middleware/rateLimiter.js';
import { sendVerificationEmail, sendPasswordResetEmail } from '../utils/mailer.js';
import { sanitizeString, isValidEmail } from '../utils/sanitizer.js';
import { verifyClerkSessionToken } from '../utils/clerkAuth.js';

const router = express.Router();

// ─── Role Whitelist ─────────────────────────────────────────────────────────
const ADMIN_LIBRARIAN_EMAIL = (process.env.ADMIN_EMAIL || 'srujanhariwal464@gmail.com').toLowerCase().trim();
const TEACHER_EMAIL = (process.env.TEACHER_EMAIL || 'srujanhariwal18@gmail.com').toLowerCase().trim();

const resolveRoleForEmail = (email, requestedRole = null) => {
  const lower = (email || '').toLowerCase().trim();
  if (lower === ADMIN_LIBRARIAN_EMAIL) {
    return ['admin', 'librarian'].includes(requestedRole) ? requestedRole : 'admin';
  }
  if (lower === TEACHER_EMAIL) return 'teacher';
  // Regular users are strictly students by default to prevent privilege escalation
  return 'student';
};
// ────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/auth/clerk-sync
 * Securely synchronizes user identity using verified Clerk session token claims.
 * Derives user identity strictly from verified token, rejecting client-side identity spoofing.
 */
router.post('/clerk-sync', clerkSyncRateLimiter, async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authorization token required for Clerk synchronization' });
  }

  const token = authHeader.split(' ')[1];
  let verified;
  try {
    verified = await verifyClerkSessionToken(token);
  } catch (verifyErr) {
    logSecurityEvent('CLERK_TOKEN_INVALID', { error: verifyErr.message }, req);
    return res.status(verifyErr.statusCode || 401).json({ message: verifyErr.message || 'Invalid or expired Clerk token' });
  }

  const { clerkUserId, email: tokenEmail, name: tokenName } = verified;
  const verifiedEmail = (tokenEmail || req.body.email || '').toLowerCase().trim();
  const verifiedClerkId = clerkUserId;

  if (!verifiedClerkId || !verifiedEmail) {
    return res.status(400).json({ message: 'Verified clerkId and email are required' });
  }

  // Defend against identity spoofing in request body: client cannot claim a different clerkId or email
  if (req.body.clerkId && req.body.clerkId !== verifiedClerkId) {
    logSecurityEvent('CLERK_IDENTITY_SPOOF_ATTEMPT', {
      tokenClerkId: verifiedClerkId,
      bodyClerkId: req.body.clerkId
    }, req);
    return res.status(403).json({ message: 'Provided clerkId does not match verified token' });
  }

  if (req.body.email && tokenEmail && req.body.email.toLowerCase().trim() !== tokenEmail) {
    logSecurityEvent('CLERK_IDENTITY_SPOOF_ATTEMPT', {
      tokenEmail,
      bodyEmail: req.body.email
    }, req);
    return res.status(403).json({ message: 'Provided email does not match verified token' });
  }

  try {
    // 1. Find user by verified clerk_id
    let user = await dbGet('SELECT * FROM users WHERE clerk_id = ?', [verifiedClerkId]);

    if (!user) {
      // 2. Link by verified email if exists
      user = await dbGet('SELECT * FROM users WHERE email = ?', [verifiedEmail]);
      if (user) {
        if (user.clerk_id && user.clerk_id !== verifiedClerkId) {
          logSecurityEvent('ACCOUNT_COLLISION_ATTEMPT', {
            targetUserId: user.id,
            email: verifiedEmail,
            existingClerkId: user.clerk_id,
            attemptedClerkId: verifiedClerkId
          }, req);
          return res.status(409).json({ message: 'This account is already linked to a different identity' });
        }
        await dbRun('UPDATE users SET clerk_id = ?, is_verified = 1 WHERE id = ?', [verifiedClerkId, user.id]);
        user.clerk_id = verifiedClerkId;
        user.is_verified = 1;
      }
    }

    if (!user) {
      // 3. New user provisioning: trusted server-side role resolution only
      const isAdminLibrarianEmail = verifiedEmail === ADMIN_LIBRARIAN_EMAIL;
      const requestedRole = req.body.requestedRole;

      if (isAdminLibrarianEmail && !['admin', 'librarian'].includes(requestedRole)) {
        return res.status(202).json({
          needsRolePick: true,
          message: 'This account requires role selection'
        });
      }

      // Resolve role strictly: regular users cannot request admin or librarian
      let role = resolveRoleForEmail(verifiedEmail, requestedRole);
      if (isAdminLibrarianEmail && !['admin', 'librarian'].includes(role)) {
        return res.status(202).json({
          needsRolePick: true,
          message: 'This account requires role selection'
        });
      }

      // Log privilege escalation attempt if ordinary user attempted to request privileged role
      if (!isAdminLibrarianEmail && ['admin', 'librarian'].includes(requestedRole)) {
        logSecurityEvent('ROLE_ESCALATION_ATTEMPT', {
          email: verifiedEmail,
          attemptedRole: requestedRole,
          assignedRole: role
        }, req);
      }

      const displayName = tokenName || req.body.name || verifiedEmail.split('@')[0];

      let result;
      try {
        result = await dbRun(
          'INSERT INTO users (name, email, role, status, is_verified, clerk_id) VALUES (?, ?, ?, ?, ?, ?)',
          [displayName, verifiedEmail, role, 'active', 1, verifiedClerkId]
        );
      } catch (insertErr) {
        console.warn('Backend sync failed, retrying with role student:', insertErr.message);
        result = await dbRun(
          'INSERT INTO users (name, email, role, status, is_verified, clerk_id) VALUES (?, ?, ?, ?, ?, ?)',
          [displayName, verifiedEmail, 'student', 'active', 1, verifiedClerkId]
        );
      }

      if (result) {
        user = await dbGet('SELECT * FROM users WHERE id = ?', [result.id]);
        await logActivity(user.id, 'REGISTER', `Clerk user registered: ${verifiedEmail} as ${user.role}`);
      }
    }

    if (user.email.toLowerCase() === ADMIN_LIBRARIAN_EMAIL && !['admin', 'librarian'].includes(user.role)) {
      return res.status(202).json({
        needsRolePick: true,
        message: 'This account requires role selection'
      });
    }

    if (user.status === 'suspended') {
      logSecurityEvent('AUTH_SUSPENDED_ATTEMPT', { userId: user.id, userEmail: user.email }, req);
      return res.status(403).json({ message: 'Your account is suspended. Contact administration.' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name, role: user.role },
      AUTH_CONFIG.JWT_SECRET,
      { expiresIn: AUTH_CONFIG.JWT_EXPIRES_IN }
    );

    await logActivity(user.id, 'LOGIN', 'Clerk SSO login successful');
    logSecurityEvent('LOGIN_SUCCESS', { userId: user.id, userEmail: user.email, method: 'clerk_sso' }, req);

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        is_verified: user.is_verified,
        created_at: user.created_at
      }
    });
  } catch (err) {
    console.error('Clerk Sync Error:', err.message);
    res.status(500).json({ message: 'Authentication sync failed' });
  }
});

/**
 * POST /api/auth/clerk-role-pick
 * Cryptographically verifies caller before permitting role assignment for admin accounts.
 */
router.post('/clerk-role-pick', generalAuthRateLimiter, async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authorization token required for role selection' });
  }

  const token = authHeader.split(' ')[1];
  let verified;
  try {
    verified = await verifyClerkSessionToken(token);
  } catch (verifyErr) {
    logSecurityEvent('CLERK_TOKEN_INVALID', { error: verifyErr.message }, req);
    return res.status(verifyErr.statusCode || 401).json({ message: verifyErr.message || 'Invalid or expired Clerk token' });
  }

  const { clerkUserId, email: tokenEmail } = verified;
  const verifiedEmail = (tokenEmail || req.body.email || '').toLowerCase().trim();
  const verifiedClerkId = clerkUserId;
  const { role } = req.body;

  if (!verifiedClerkId || !verifiedEmail || !['admin', 'librarian'].includes(role)) {
    return res.status(400).json({ message: 'Invalid role pick request' });
  }

  if (verifiedEmail !== ADMIN_LIBRARIAN_EMAIL) {
    logSecurityEvent('ROLE_ESCALATION_ATTEMPT', { targetEmail: verifiedEmail, requestedRole: role }, req);
    return res.status(403).json({ message: 'Role picking is not allowed for this email' });
  }

  try {
    let user = await dbGet('SELECT * FROM users WHERE clerk_id = ?', [verifiedClerkId]);

    if (!user) {
      const displayName = verified.name || req.body.name || verifiedEmail.split('@')[0];
      const result = await dbRun(
        'INSERT INTO users (name, email, role, status, is_verified, clerk_id) VALUES (?, ?, ?, ?, ?, ?)',
        [displayName, verifiedEmail, role, 'active', 1, verifiedClerkId]
      );
      user = await dbGet('SELECT * FROM users WHERE id = ?', [result.id]);
      await logActivity(user.id, 'REGISTER', `Admin/Librarian registered as ${role}`);
    } else {
      await dbRun('UPDATE users SET role = ?, is_verified = 1 WHERE id = ?', [role, user.id]);
      user.role = role;
    }

    const appToken = jwt.sign(
      { id: user.id, email: user.email, name: user.name, role: user.role },
      AUTH_CONFIG.JWT_SECRET,
      { expiresIn: AUTH_CONFIG.JWT_EXPIRES_IN }
    );

    res.json({
      token: appToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        is_verified: 1,
        created_at: user.created_at
      }
    });
  } catch (err) {
    console.error('Role Pick Error:', err.message);
    res.status(500).json({ message: 'Role selection failed' });
  }
});

/**
 * POST /api/auth/register
 * Register a new user with password complexity checks, bcrypt 12 hashing, and email verification.
 */
router.post('/register', registerRateLimiter, async (req, res) => {
  const { name, email, password, role } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Validation Error', message: 'Name, email, and password are required' });
  }

  const cleanName = sanitizeString(name, 100);
  const lowerEmail = String(email).toLowerCase().trim();

  if (!cleanName) {
    return res.status(400).json({ error: 'Validation Error', message: 'Please provide a valid name' });
  }

  if (!isValidEmail(lowerEmail)) {
    return res.status(400).json({ error: 'Validation Error', message: 'Please enter a valid email address' });
  }

  // Validate Password Complexity
  const passwordCheck = validatePasswordStrength(password);
  if (!passwordCheck.valid) {
    return res.status(400).json({ error: 'Validation Error', message: passwordCheck.message });
  }

  try {
    const existingUser = await dbGet('SELECT id FROM users WHERE email = ?', [lowerEmail]);
    if (existingUser) {
      return res.status(400).json({ message: 'An account with this email already exists' });
    }

    // Role Escalation Detection
    if (role && role !== 'student' && lowerEmail !== ADMIN_LIBRARIAN_EMAIL && lowerEmail !== TEACHER_EMAIL) {
      logSecurityEvent('ROLE_ESCALATION_ATTEMPT', {
        email: lowerEmail,
        attemptedRole: role,
        assignedRole: 'student'
      }, req);
    }

    // Hash password with 12 rounds
    const salt = await bcrypt.genSalt(AUTH_CONFIG.BCRYPT_SALT_ROUNDS);
    const passwordHash = await bcrypt.hash(password, salt);

    // Enforce role assignment: students by default; verified emails only for privileged accounts
    let targetRole = 'student';
    if (lowerEmail === ADMIN_LIBRARIAN_EMAIL) {
      targetRole = ['admin', 'librarian'].includes(role) ? role : 'admin';
    } else if (lowerEmail === TEACHER_EMAIL) {
      targetRole = 'teacher';
    }

    // Generate cryptographic verification token
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const verificationExpires = new Date(Date.now() + AUTH_CONFIG.EMAIL_VERIFICATION_TOKEN_EXPIRES_HOURS * 60 * 60 * 1000).toISOString();

    const { id } = await dbRun(
      `INSERT INTO users (name, email, password_hash, role, status, is_verified, verification_token, verification_token_expires) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [cleanName, lowerEmail, passwordHash, targetRole, 'active', 0, verificationToken, verificationExpires]
    );

    await logActivity(id, 'REGISTER', `User registered with email: ${lowerEmail} as ${targetRole}`);
    logSecurityEvent('REGISTRATION_SUCCESS', { userId: id, userEmail: lowerEmail, assignedRole: targetRole }, req);

    // Dispatch verification email asynchronously
    sendVerificationEmail(lowerEmail, cleanName, verificationToken).catch(err => {
      console.error('Async verification email dispatch error:', err.message);
    });

    res.status(201).json({
      message: 'Registration successful! A verification email has been sent. Please verify your email.',
      email: lowerEmail,
      requiresVerification: true
    });
  } catch (err) {
    console.error('Registration Error:', err.message);
    res.status(500).json({ message: 'Internal server error during registration' });
  }
});

/**
 * POST /api/auth/verify-email
 * Verifies email with single-use expiring token
 */
router.post('/verify-email', generalAuthRateLimiter, async (req, res) => {
  const { token, email } = req.body;

  if (!token) {
    return res.status(400).json({ message: 'Verification token is required' });
  }

  try {
    const user = await dbGet(
      'SELECT id, email, name, role, is_verified, verification_token_expires FROM users WHERE verification_token = ?',
      [token]
    );

    if (!user) {
      logSecurityEvent('VERIFICATION_INVALID_TOKEN', { tokenSnippet: token.substring(0, 10) + '...' }, req);
      return res.status(400).json({ message: 'Invalid or already used verification token.' });
    }

    // Check expiration
    if (user.verification_token_expires && new Date(user.verification_token_expires) < new Date()) {
      logSecurityEvent('VERIFICATION_EXPIRED_TOKEN', { userId: user.id, userEmail: user.email }, req);
      return res.status(400).json({
        message: 'Verification token has expired. Please request a new verification email.',
        expired: true
      });
    }

    // Mark as verified and invalidate token
    await dbRun(
      'UPDATE users SET is_verified = 1, verification_token = NULL, verification_token_expires = NULL WHERE id = ?',
      [user.id]
    );

    await logActivity(user.id, 'VERIFY_EMAIL', `User email verified: ${user.email}`);
    logSecurityEvent('VERIFICATION_SUCCESS', { userId: user.id, userEmail: user.email }, req);

    res.json({
      message: 'Email successfully verified! You can now log in.',
      success: true
    });
  } catch (err) {
    console.error('Verification Error:', err.message);
    res.status(500).json({ message: 'Email verification failed' });
  }
});

/**
 * POST /api/auth/resend-verification
 * Resends verification email with rate limiting
 */
router.post('/resend-verification', resendVerificationRateLimiter, async (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ message: 'Email is required' });
  }

  const lowerEmail = email.toLowerCase().trim();

  try {
    const user = await dbGet('SELECT id, name, email, is_verified FROM users WHERE email = ?', [lowerEmail]);

    if (!user) {
      // Return generic message to prevent user enumeration
      return res.json({ message: 'If the account exists and is unverified, a new verification link has been sent.' });
    }

    if (user.is_verified) {
      return res.status(400).json({ message: 'This email is already verified. Please sign in.' });
    }

    const verificationToken = crypto.randomBytes(32).toString('hex');
    const verificationExpires = new Date(Date.now() + AUTH_CONFIG.EMAIL_VERIFICATION_TOKEN_EXPIRES_HOURS * 60 * 60 * 1000).toISOString();

    await dbRun(
      'UPDATE users SET verification_token = ?, verification_token_expires = ? WHERE id = ?',
      [verificationToken, verificationExpires, user.id]
    );

    await sendVerificationEmail(user.email, user.name, verificationToken);
    await logActivity(user.id, 'RESEND_VERIFICATION', `Resent verification email to ${user.email}`);
    logSecurityEvent('RESEND_VERIFICATION', { userId: user.id, userEmail: user.email }, req);

    res.json({ message: 'A fresh verification email has been sent. Please check your inbox.' });
  } catch (err) {
    console.error('Resend Verification Error:', err.message);
    res.status(500).json({ message: 'Failed to resend verification email' });
  }
});

/**
 * POST /api/auth/login
 * User login with brute force rate limiting and timing-attack resistant comparisons
 */
router.post('/login', loginRateLimiter, async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  const lowerEmail = email.toLowerCase().trim();

  try {
    const user = await dbGet('SELECT * FROM users WHERE email = ?', [lowerEmail]);
    
    // Always run bcrypt comparison even if user does not exist to prevent timing attacks
    const dummyHash = '$2a$12$e8xL47rXJ3y8nE92u9B8IuN9y/E5/wZzN7e5H9h7g3b1a2c3d4e5f';
    const hashToCompare = user?.password_hash || dummyHash;
    const isMatch = await bcrypt.compare(password, hashToCompare);

    if (!user || !isMatch) {
      logSecurityEvent('LOGIN_FAILURE', {
        attemptedEmail: lowerEmail,
        reason: !user ? 'ACCOUNT_NOT_FOUND' : 'INVALID_PASSWORD'
      }, req);
      return res.status(400).json({ message: 'Invalid email or password' });
    }

    if (user.status === 'suspended') {
      logSecurityEvent('AUTH_SUSPENDED_ATTEMPT', { userId: user.id, userEmail: user.email }, req);
      return res.status(403).json({ message: 'Your account has been suspended. Please contact the library administration.' });
    }

    // Clear failed attempts counter upon successful login
    clearLoginRateLimit(req);

    // Generate JWT
    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name, role: user.role },
      AUTH_CONFIG.JWT_SECRET,
      { expiresIn: AUTH_CONFIG.JWT_EXPIRES_IN }
    );

    await logActivity(user.id, 'LOGIN', 'User logged in successfully');
    logSecurityEvent('LOGIN_SUCCESS', { userId: user.id, userEmail: user.email, role: user.role }, req);

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        is_verified: user.is_verified === 1,
        status: user.status
      }
    });
  } catch (err) {
    console.error('Login Error:', err.message);
    res.status(500).json({ message: 'Internal server error during login' });
  }
});

/**
 * POST /api/auth/forgot-password
 * Initiates password reset with expiring single-use token and anti-enumeration protection
 */
router.post('/forgot-password', forgotPasswordRateLimiter, async (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ message: 'Email address is required' });
  }

  const lowerEmail = email.toLowerCase().trim();

  try {
    const user = await dbGet('SELECT id, name, email FROM users WHERE email = ?', [lowerEmail]);

    if (user) {
      // Generate unguessable random raw token
      const rawToken = crypto.randomBytes(32).toString('hex');
      // Store SHA-256 hash of token in DB
      const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
      const resetExpires = new Date(Date.now() + AUTH_CONFIG.PASSWORD_RESET_TOKEN_EXPIRES_MINUTES * 60 * 1000).toISOString();

      await dbRun(
        'UPDATE users SET reset_password_token = ?, reset_password_expires = ? WHERE id = ?',
        [hashedToken, resetExpires, user.id]
      );

      // Send rawToken in email link
      await sendPasswordResetEmail(user.email, user.name, rawToken);
      await logActivity(user.id, 'FORGOT_PASSWORD', `Password reset requested for ${user.email}`);
      logSecurityEvent('PASSWORD_RESET_REQUESTED', { userId: user.id, userEmail: user.email }, req);
    } else {
      logSecurityEvent('PASSWORD_RESET_NONEXISTENT_EMAIL', { attemptedEmail: lowerEmail }, req);
    }

    // Always respond with the exact same success message to prevent user enumeration attacks
    res.json({
      message: 'If an account with that email exists, a password reset link has been dispatched to your inbox.'
    });
  } catch (err) {
    console.error('Forgot Password Error:', err.message);
    res.status(500).json({ message: 'Failed to process password reset request' });
  }
});

/**
 * POST /api/auth/reset-password
 * Validates reset token and sets new password securely
 */
router.post('/reset-password', generalAuthRateLimiter, async (req, res) => {
  const { token, newPassword } = req.body;

  if (!token || !newPassword) {
    return res.status(400).json({ message: 'Reset token and new password are required' });
  }

  // Validate password strength
  const passwordCheck = validatePasswordStrength(newPassword);
  if (!passwordCheck.valid) {
    return res.status(400).json({ message: passwordCheck.message });
  }

  try {
    // Hash incoming raw token with SHA-256 to compare with DB
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await dbGet(
      'SELECT id, email, reset_password_expires FROM users WHERE reset_password_token = ?',
      [hashedToken]
    );

    if (!user) {
      logSecurityEvent('PASSWORD_RESET_INVALID_TOKEN', {}, req);
      return res.status(400).json({ message: 'Invalid or expired password reset link.' });
    }

    // Check expiration
    if (new Date(user.reset_password_expires) < new Date()) {
      logSecurityEvent('PASSWORD_RESET_EXPIRED_TOKEN', { userId: user.id, userEmail: user.email }, req);
      // Invalidate expired token
      await dbRun('UPDATE users SET reset_password_token = NULL, reset_password_expires = NULL WHERE id = ?', [user.id]);
      return res.status(400).json({ message: 'Password reset link has expired. Please request a new one.' });
    }

    // Hash new password with 12 rounds
    const salt = await bcrypt.genSalt(AUTH_CONFIG.BCRYPT_SALT_ROUNDS);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    // Update password and invalidate reset token (single-use)
    await dbRun(
      'UPDATE users SET password_hash = ?, reset_password_token = NULL, reset_password_expires = NULL WHERE id = ?',
      [passwordHash, user.id]
    );

    await logActivity(user.id, 'RESET_PASSWORD', `Password successfully reset for ${user.email}`);
    logSecurityEvent('PASSWORD_RESET_SUCCESS', { userId: user.id, userEmail: user.email }, req);

    res.json({
      message: 'Password has been successfully updated! You can now sign in with your new password.',
      success: true
    });
  } catch (err) {
    console.error('Reset Password Error:', err.message);
    res.status(500).json({ message: 'Failed to reset password' });
  }
});

/**
 * GET /api/auth/profile
 */
router.get('/profile', authenticateJWT, async (req, res) => {
  try {
    const user = await dbGet(
      'SELECT id, name, email, role, status, is_verified, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (!user) {
      return res.status(404).json({ message: 'User profile not found' });
    }
    res.json(user);
  } catch (err) {
    console.error('Profile Retrieval Error:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
});

/**
 * PUT /api/auth/profile
 * Update user display name. Privilege escalation strictly prevented.
 */
router.put('/profile', authenticateJWT, async (req, res) => {
  const { name, role } = req.body;
  
  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ message: 'Valid name is required' });
  }

  // Attempting to change role via profile update is logged as an escalation attempt
  if (role && role !== req.user.role) {
    logSecurityEvent('ROLE_ESCALATION_ATTEMPT', {
      userId: req.user.id,
      currentRole: req.user.role,
      attemptedRole: role
    }, req);
  }

  try {
    const cleanName = name.trim();
    // Role cannot be modified by user via profile endpoint
    await dbRun(
      'UPDATE users SET name = ? WHERE id = ?',
      [cleanName, req.user.id]
    );

    await logActivity(req.user.id, 'UPDATE_PROFILE', `User updated name to "${cleanName}"`);

    res.json({
      message: 'Profile updated successfully',
      user: {
        id: req.user.id,
        name: cleanName,
        email: req.user.email,
        role: req.user.role
      }
    });
  } catch (err) {
    console.error('Profile Update Error:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
});

/**
 * POST /api/auth/switch-role
 * Only allowed for authorized administrator email
 */
router.post('/switch-role', authenticateJWT, async (req, res) => {
  const { role } = req.body;
  if (!['admin', 'librarian'].includes(role)) {
    return res.status(400).json({ message: 'Invalid role selection' });
  }

  const lowerEmail = req.user.email.toLowerCase();
  if (lowerEmail !== ADMIN_LIBRARIAN_EMAIL) {
    logSecurityEvent('UNAUTHORIZED_ROLE_SWITCH_ATTEMPT', { userId: req.user.id, email: lowerEmail, attemptedRole: role }, req);
    return res.status(403).json({ message: 'Role switching is restricted to system administrators' });
  }

  try {
    await dbRun('UPDATE users SET role = ? WHERE id = ?', [role, req.user.id]);
    await logActivity(req.user.id, 'SWITCH_ROLE', `Switched active role to: ${role}`);
    logSecurityEvent('ROLE_SWITCH_SUCCESS', { userId: req.user.id, newRole: role }, req);
    res.json({ message: 'Role switched successfully', role });
  } catch (err) {
    console.error('Switch Role Error:', err.message);
    res.status(500).json({ message: 'Failed to switch role' });
  }
});

/**
 * GET /api/auth/activity-logs
 * Retrieves personal activity logs strictly scoped to the authenticated user.
 */
router.get('/activity-logs', authenticateJWT, async (req, res) => {
  try {
    const logs = await dbAll(
      'SELECT id, action, details, timestamp FROM user_activity_logs WHERE user_id = ? ORDER BY timestamp DESC LIMIT 50',
      [req.user.id]
    );
    res.json(logs);
  } catch (err) {
    console.error('Personal Activity Logs Error:', err.message);
    res.status(500).json({ message: 'Failed to retrieve activity history' });
  }
});

export default router;
