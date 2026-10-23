import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase env vars missing — falling back to local mock mode');
}

/**
 * Dynamically fetches a fresh Clerk session JWT token right before each Supabase request.
 */
export const getFreshToken = async () => {
  if (typeof window !== 'undefined' && window.Clerk?.session) {
    // 1. Try legacy Clerk JWT template ('supabase')
    try {
      const token = await window.Clerk.session.getToken({ template: 'supabase' });
      if (token) return token;
    } catch (err) {
      console.warn('[Supabase Client] Clerk template "supabase" getToken error:', err?.message || err);
    }

    // 2. Fall back to official native Clerk session token (Supabase 3rd-party auth integration)
    try {
      const nativeToken = await window.Clerk.session.getToken();
      if (nativeToken) return nativeToken;
    } catch (err) {
      console.warn('[Supabase Client] Clerk native session getToken error:', err?.message || err);
    }
  }

  const storedToken = localStorage.getItem('lib_token');
  if (storedToken) return storedToken;

  return null;
};

/**
 * Creates a Supabase client with a dynamic fetch interceptor.
 * Every HTTP request to Postgrest DB or Storage automatically attaches
 * a fresh, non-expired Clerk JWT token in the Authorization header.
 */
export const createDynamicSupabaseClient = (explicitToken = null) => {
  if (!supabaseUrl || !supabaseAnonKey) return null;

  return createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      fetch: async (url, options = {}) => {
        const token = explicitToken || (await getFreshToken());
        const headers = new Headers(options.headers || {});
        if (token) {
          headers.set('Authorization', `Bearer ${token}`);
        }
        return fetch(url, { ...options, headers });
      },
    },
  });
};

export const supabase = createDynamicSupabaseClient();
export const supabaseClient = async (explicitToken) => createDynamicSupabaseClient(explicitToken);


