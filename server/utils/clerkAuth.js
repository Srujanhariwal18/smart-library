import { createClerkClient, verifyToken } from '@clerk/backend';
import jwt from 'jsonwebtoken';
import { logSecurityEvent } from './appLogger.js';

let mockClerkVerifier = null;

/**
 * Configure a custom or mock verifier for automated testing environments.
 * @param {Function|null} verifierFn 
 */
export const setMockClerkVerifier = (verifierFn) => {
  mockClerkVerifier = verifierFn;
};

export const getClerkClient = () => {
  if (process.env.CLERK_SECRET_KEY) {
    try {
      return createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
    } catch (err) {
      console.warn('Failed to initialize Clerk client:', err.message);
    }
  }
  return null;
};

/**
 * Cryptographically verifies a Clerk session token and returns the verified identity claims.
 * Rejects missing, malformed, expired, and signature-invalid tokens.
 * 
 * @param {string} token 
 * @returns {Promise<{ clerkUserId: string, email: string, name: string, claims: object }>}
 */
export const verifyClerkSessionToken = async (token) => {
  if (!token || typeof token !== 'string') {
    const error = new Error('Authorization token is required');
    error.statusCode = 401;
    throw error;
  }

  // Check if a mock verifier is configured (for deterministic automated test suites)
  if (mockClerkVerifier) {
    return await mockClerkVerifier(token);
  }

  // Ensure Clerk secret is configured
  const secretKey = process.env.CLERK_SECRET_KEY;
  const jwtKey = process.env.CLERK_JWT_KEY;

  if (!secretKey && !jwtKey) {
    const error = new Error('Clerk authentication is not configured on this server');
    error.statusCode = 503;
    throw error;
  }

  try {
    const options = {};
    if (secretKey) options.secretKey = secretKey;
    if (jwtKey) options.jwtKey = jwtKey;
    if (process.env.CLERK_AUTHORIZED_PARTIES) {
      options.authorizedParties = process.env.CLERK_AUTHORIZED_PARTIES.split(',').map(s => s.trim());
    }

    const verified = await verifyToken(token, options);

    if (!verified || !verified.sub) {
      const error = new Error('Malformed token claims: missing subject');
      error.statusCode = 401;
      throw error;
    }

    const clerkUserId = verified.sub;
    let email = (verified.email || verified.email_address || '').toLowerCase().trim();
    let name = verified.name || verified.username || '';

    // If email is not present in token claims, fetch from Clerk API
    const client = getClerkClient();
    if (client && !email) {
      try {
        const clerkUser = await client.users.getUser(clerkUserId);
        if (clerkUser) {
          const primaryEmailObj = clerkUser.emailAddresses?.find(
            e => e.id === clerkUser.primaryEmailAddressId
          ) || clerkUser.emailAddresses?.[0];
          
          if (primaryEmailObj?.emailAddress) {
            email = primaryEmailObj.emailAddress.toLowerCase().trim();
          }
          if (!name) {
            name = `${clerkUser.firstName || ''} ${clerkUser.lastName || ''}`.trim() || clerkUser.username || '';
          }
        }
      } catch (userFetchErr) {
        console.warn('Could not fetch user details from Clerk API:', userFetchErr.message);
      }
    }

    return {
      clerkUserId,
      email: email || '',
      name: name || email.split('@')[0] || 'Clerk User',
      claims: verified
    };
  } catch (err) {
    const error = new Error(err.message || 'Invalid or expired Clerk token');
    error.statusCode = 401;
    throw error;
  }
};
