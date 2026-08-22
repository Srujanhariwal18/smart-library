import dotenv from 'dotenv';
dotenv.config();

/**
 * Authentication Configuration & Security Settings
 */

// JWT Secret Key configuration
// Warn clearly if default key is used in development
const DEFAULT_FALLBACK_SECRET = 'supersecretlibrarykey123!_secure_dev_only';
if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('CRITICAL SECURITY ERROR: JWT_SECRET environment variable must be set in production.');
  } else {
    console.warn('⚠️ [SECURITY WARNING] JWT_SECRET is not set in environment. Using development fallback. Please configure JWT_SECRET in server/.env for production.');
  }
}

export const AUTH_CONFIG = {
  // Cryptographic secrets
  JWT_SECRET: process.env.JWT_SECRET || DEFAULT_FALLBACK_SECRET,
  
  // Expirations
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '24h',
  EMAIL_VERIFICATION_TOKEN_EXPIRES_HOURS: 24,
  PASSWORD_RESET_TOKEN_EXPIRES_MINUTES: 15,
  
  // Bcrypt salt work factor
  BCRYPT_SALT_ROUNDS: 12,
  
  // Password policy validation
  // Minimum 8 characters, at least 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character
  PASSWORD_REGEX: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/,
  PASSWORD_POLICY_MESSAGE: 'Password must be at least 8 characters long and include uppercase, lowercase, a number, and a special character.'
};

/**
 * Validates password against the security policy
 * @param {string} password 
 * @returns {{ valid: boolean, message?: string }}
 */
export const validatePasswordStrength = (password) => {
  if (!password || typeof password !== 'string') {
    return { valid: false, message: 'Password is required' };
  }
  if (!AUTH_CONFIG.PASSWORD_REGEX.test(password)) {
    return { valid: false, message: AUTH_CONFIG.PASSWORD_POLICY_MESSAGE };
  }
  return { valid: true };
};
