/**
 * Audit Log Service (Module 9 — Supabase Edition)
 */
const { getSupabase, isSupabaseConfigured } = require('../config/supabase');

async function logAudit({
  actor = null,
  action,
  targetType = '',
  targetId = '',
  details = '',
  metadata = {},
  req = null,
}) {
  if (!isSupabaseConfigured()) return;
  try {
    await getSupabase().from('audit_logs').insert({
      actor_id: actor?.id || actor?._id || null,
      actor_name: actor?.name || 'System',
      actor_role: actor?.role || 'system',
      action,
      target_type: targetType,
      target_id: targetId ? String(targetId) : '',
      details,
      metadata,
      ip_address: req ? String(req.ip || req.headers['x-forwarded-for'] || '') : '',
    });
  } catch (err) {
    console.warn('[Audit] Failed to record audit log:', err.message);
  }
}

module.exports = { logAudit };
