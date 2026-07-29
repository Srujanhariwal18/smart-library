import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase env vars missing — falling back to local mock mode');
}

/**
 * Dynamically fetches a fresh Clerk session JWT token right before each Supabase request.
 * Supabase JS v2 SDK invokes the `accessToken` option function on every HTTP request.
 */
export const getFreshToken = async () => {
  if (typeof window !== 'undefined' && window.Clerk?.session) {
    try {
      const token = await window.Clerk.session.getToken({ template: 'supabase' });
      if (token) return token;
    } catch (err) {
      console.warn('[Supabase Client] Clerk session getToken error:', err?.message || err);
    }
  }

  // Fallback to localStorage token if available (e.g. mock auth or static token)
  const storedToken = localStorage.getItem('lib_token');
  if (storedToken) return storedToken;

  return null;
};

// Recommended Supabase JS v2 SDK pattern: create Supabase client passing a dynamic
// `accessToken` async function callback instead of setting a static Authorization header.
export const supabase = (supabaseUrl && supabaseAnonKey)
  ? createClient(supabaseUrl, supabaseAnonKey, {
      accessToken: getFreshToken,
    })
  : null;

// Pattern to create a Supabase client with custom access token or fallback to fresh token
export const supabaseClient = async (explicitToken) => {
  if (!supabaseUrl || !supabaseAnonKey) return null;

  return createClient(supabaseUrl, supabaseAnonKey, {
    accessToken: async () => explicitToken || await getFreshToken(),
  });
};

