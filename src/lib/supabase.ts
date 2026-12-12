import { createClient } from '@supabase/supabase-js';

// Set at build time (GitHub Actions variables, or .env.local for development).
// Both values are safe to ship in the browser: access is enforced by row-level security in the database.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const LIVE = !!(url && key) && !new URLSearchParams(location.search).has('demo');
export const supabase = LIVE ? createClient(url!, key!, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } }) : null;

// Where Supabase sends people back after email links (sign-up confirmation, password reset).
export const SITE_URL = location.origin + location.pathname;
