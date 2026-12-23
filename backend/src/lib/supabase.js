import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';

// Accept either the legacy anon JWT (SUPABASE_ANON_KEY) or the new publishable
// key format (SUPABASE_PUBLISHABLE_KEY). Both are public, RLS-enforced keys.
const supabaseKey =
  (env.SUPABASE_ANON_KEY || '').trim() || (env.SUPABASE_PUBLISHABLE_KEY || '').trim();

if (!supabaseKey) {
  throw new Error('Missing SUPABASE_ANON_KEY or SUPABASE_PUBLISHABLE_KEY in environment');
}

export const supabase = createClient(env.SUPABASE_URL, supabaseKey);

// Privileged client for tables with RLS and no anon policies (e.g. users,
// conversation_memory). Accepts either the legacy service_role key or the
// modern Supabase secret key (sb_secret_...), which is a drop-in replacement
// with service_role/BYPASSRLS privileges. Null when both are absent so callers
// can degrade instead of crashing at import time.
const supabaseAdminKey =
  (env.SUPABASE_SERVICE_ROLE_KEY || '').trim() || (env.SUPABASE_SECRET_KEY || '').trim();

export const supabaseAdmin = supabaseAdminKey
  ? createClient(env.SUPABASE_URL, supabaseAdminKey)
  : null;
