/**
 * Notification Controller (Module 7 — Supabase Edition)
 */
const { getSupabase } = require('../config/supabase');
const { mapNotification, fetchUsersMap } = require('../utils/mappers');
const { asyncHandler, AppError } = require('../middleware/errorHandler');

const listNotifications = asyncHandler(async (req, res) => {
  const limit = Math.min(100, parseInt(req.query.limit, 10) || 30);
  const sb = getSupabase();

  const [{ data: rows }, { count: unreadCount }] = await Promise.all([
    sb
      .from('notifications')
      .select('*')
      .eq('recipient_id', req.user.id)
      .order('created_at', { ascending: false })
      .limit(limit),
    sb
      .from('notifications')
      .select('id', { head: true, count: 'exact' })
      .eq('recipient_id', req.user.id)
      .eq('is_read', false),
  ]);

  const userMap = await fetchUsersMap(sb, (rows || []).map((n) => n.sender_id).filter(Boolean));
  const notifications = (rows || []).map((n) =>
    mapNotification(n, { sender: n.sender_id ? userMap.get(n.sender_id) || null : null })
  );

  res.json({ success: true, notifications, unreadCount: unreadCount || 0 });
});

const markAsRead = asyncHandler(async (req, res) => {
  const { data: row, error } = await getSupabase()
    .from('notifications')
    .update({ is_read: true })
    .eq('id', req.params.id)
    .eq('recipient_id', req.user.id)
    .select('*')
    .maybeSingle();

  if (error || !row) throw new AppError('Notification not found', 404);
  res.json({ success: true, notification: mapNotification(row) });
});

const markAllAsRead = asyncHandler(async (req, res) => {
  await getSupabase()
    .from('notifications')
    .update({ is_read: true })
    .eq('recipient_id', req.user.id)
    .eq('is_read', false);

  res.json({ success: true, message: 'All notifications marked as read' });
});

module.exports = { listNotifications, markAsRead, markAllAsRead };
