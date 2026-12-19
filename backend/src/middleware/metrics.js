/**
 * Request metrics collector middleware (Module 9 — Supabase Edition).
 */
const { getSupabase, isSupabaseConfigured } = require('../config/supabase');

const UUID_PATTERN = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

function metricsMiddleware(req, res, next) {
  const start = Date.now();
  const cleanPath = req.originalUrl.split('?')[0];

  if (cleanPath === '/api/health' || cleanPath === '/favicon.ico') {
    return next();
  }

  res.on('finish', () => {
    if (!isSupabaseConfigured() || !cleanPath.startsWith('/api/')) return;
    const durationMs = Date.now() - start;
    getSupabase()
      .from('api_metrics')
      .insert({
        kind: 'api_request',
        method: req.method,
        path: cleanPath.replace(UUID_PATTERN, ':id'),
        status_code: res.statusCode,
        duration_ms: durationMs,
        user_id: req.user?.id || null,
      })
      .then(() => {})
      .catch(() => {});
  });

  next();
}

module.exports = { metricsMiddleware };
