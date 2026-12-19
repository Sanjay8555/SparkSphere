/**
 * Supabase PostgreSQL Client (server-side using Service Role Key).
 * All auth/RBAC checks are strictly enforced inside Express middleware.
 */
const { createClient } = require('@supabase/supabase-js');
const env = require('./env');

let supabaseInstance = null;

function isSupabaseConfigured() {
  return Boolean(
    env.supabaseUrl &&
      env.supabaseServiceRoleKey &&
      env.supabaseUrl.startsWith('http')
  );
}

function getSupabase() {
  if (!supabaseInstance) {
    if (!isSupabaseConfigured()) {
      throw new Error(
        'Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env'
      );
    }
    supabaseInstance = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return supabaseInstance;
}

/**
 * Verifies connectivity to Supabase at server startup.
 */
async function connectSupabase() {
  if (!isSupabaseConfigured()) {
    console.error('[DB] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in backend/.env');
    console.error('[DB] Create a project at https://supabase.com and run backend/supabase/schema.sql first.');
    process.exit(1);
  }
  try {
    const sb = getSupabase();
    const { error } = await sb.from('users').select('id', { head: true, count: 'exact' });
    if (error) {
      throw new Error(error.message);
    }
    console.log(`[DB] Connected to Supabase PostgreSQL (${env.supabaseUrl})`);
  } catch (err) {
    console.error(`[DB] Supabase check failed: ${err.message}`);
    console.error('[DB] Make sure you ran backend/supabase/schema.sql in the Supabase SQL Editor.');
    process.exit(1);
  }
}

module.exports = { getSupabase, connectSupabase, isSupabaseConfigured };
