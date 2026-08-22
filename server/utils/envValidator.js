import { appLogger } from './appLogger.js';

/**
 * Startup Environment and Security Validator
 * Validates security constraints, secret lengths, and deployment variables.
 */
export const validateEnvironment = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  const warnings = [];
  const errors = [];

  // 1. JWT_SECRET Validation
  const jwtSecret = process.env.JWT_SECRET;
  const knownWeakSecrets = [
    'supersecretlibrarykey123!_secure_dev_only',
    'secret',
    'jwt_secret',
    'changeme',
    '12345678'
  ];

  if (!jwtSecret) {
    if (isProduction) {
      errors.push('CRITICAL: JWT_SECRET environment variable is missing in production environment.');
    } else {
      warnings.push('JWT_SECRET is not set. Using a fallback dev secret. Generate a strong 64-char secret for production.');
    }
  } else {
    if (jwtSecret.length < 32) {
      if (isProduction) {
        errors.push(`CRITICAL: JWT_SECRET is too short (${jwtSecret.length} chars). Production requires at least 32 characters.`);
      } else {
        warnings.push(`JWT_SECRET is short (${jwtSecret.length} chars). Recommend 32+ characters.`);
      }
    }
    if (knownWeakSecrets.includes(jwtSecret.toLowerCase())) {
      errors.push('CRITICAL: JWT_SECRET is using a known default/weak value. Change it immediately.');
    }
  }

  // 2. CLIENT_URL & CORS Validation
  const clientUrl = process.env.CLIENT_URL;
  if (!clientUrl && isProduction) {
    warnings.push('CLIENT_URL is not set. CORS will default to localhost:5173 which may block production frontend clients.');
  } else if (clientUrl && isProduction && !clientUrl.startsWith('https://')) {
    warnings.push(`CLIENT_URL "${clientUrl}" does not use HTTPS. Production frontend should be served over HTTPS.`);
  }

  // 3. SMTP Mailer Settings Check
  const smtpConfigured = process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS;
  if (!smtpConfigured) {
    warnings.push('SMTP credentials not configured. Auth emails will fall back to Ethereal mock/console output.');
  }

  // 4. Output validation results
  if (warnings.length > 0) {
    warnings.forEach((w) => appLogger.warn(`[CONFIG WARNING] ${w}`));
  }

  if (errors.length > 0) {
    errors.forEach((e) => appLogger.error(`[CONFIG ERROR] ${e}`));
    if (isProduction) {
      throw new Error(`Deployment Configuration Failed:\n${errors.join('\n')}`);
    }
  } else {
    appLogger.info(`[CONFIG] Environment validated successfully. Running in [${process.env.NODE_ENV || 'development'}] mode.`);
  }

  return { valid: errors.length === 0, warnings, errors };
};
