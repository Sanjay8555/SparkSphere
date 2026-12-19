/**
 * Notification Service (Module 7 — Supabase Edition)
 * Persists notifications in Supabase Postgres and pushes them live via Socket.io.
 */
const { getSupabase } = require('../config/supabase');
const { mapNotification, mapUser } = require('../utils/mappers');
const { emitToUser } = require('../config/socket');

async function createNotification({ recipientId, senderId = null, type, title, message, link = '' }) {
  if (!recipientId) return null;
  if (senderId && String(recipientId) === String(senderId)) return null;

  try {
    const sb = getSupabase();
    const { data: row, error } = await sb
      .from('notifications')
      .insert({
        recipient_id: recipientId,
        sender_id: senderId || null,
        type,
        title,
        message,
        link,
      })
      .select('*')
      .single();

    if (error) throw error;

    let sender = null;
    if (senderId) {
      const { data: sRow } = await sb
        .from('users')
        .select('id, name, role, avatar_color')
        .eq('id', senderId)
        .maybeSingle();
      if (sRow) sender = mapUser(sRow);
    }

    const mapped = mapNotification(row, { sender });
    emitToUser(recipientId, 'notification:new', mapped);
    return mapped;
  } catch (err) {
    console.warn('[Notification] Failed to create notification:', err.message);
    return null;
  }
}

module.exports = { createNotification };
