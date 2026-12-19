/**
 * Admin Panel Controller (Module 9 — Supabase Edition)
 */
const bcrypt = require('bcryptjs');
const { getSupabase } = require('../config/supabase');
const { IDEA_STATUSES } = require('../utils/constants');
const {
  mapUser,
  mapIdea,
  mapComment,
  mapAuditLog,
  mapApiMetric,
  fetchUsersMap,
  hydrateIdeas,
} = require('../utils/mappers');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');
const { getIO } = require('../config/socket');

const AVATAR_PALETTE = ['#4F46E5', '#0EA5E9', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6', '#14B8A6'];

// --- User Management ---
const listUsers = asyncHandler(async (req, res) => {
  const { search, role, status, page = 1, limit = 20 } = req.query;
  const sb = getSupabase();

  let query = sb
    .from('users')
    .select('id, name, email, role, college, skills, interests, bio, avatar_color, is_blocked, last_active_at, created_at, updated_at', { count: 'exact' })
    .order('created_at', { ascending: false });

  if (role && role !== 'all') query = query.eq('role', role);
  if (status === 'blocked') query = query.eq('is_blocked', true);
  if (status === 'active') query = query.eq('is_blocked', false);
  if (search && search.trim()) {
    const term = search.trim().replace(/[%,]/g, '');
    query = query.or(`name.ilike.%${term}%,email.ilike.%${term}%,college.ilike.%${term}%`);
  }

  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, parseInt(limit, 10) || 20);
  const { data: rows, count } = await query.range((safePage - 1) * safeLimit, safePage * safeLimit - 1);

  res.json({
    success: true,
    users: (rows || []).map(mapUser),
    pagination: { page: safePage, limit: safeLimit, total: count || 0, pages: Math.max(1, Math.ceil((count || 0) / safeLimit)) },
  });
});

const toggleBlockUser = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: target } = await sb.from('users').select('*').eq('id', req.params.id).maybeSingle();
  if (!target) throw new AppError('User not found', 404);
  if (target.id === req.user.id) {
    throw new AppError('You cannot block your own admin account', 400);
  }

  const nextBlocked = typeof req.body.isBlocked === 'boolean' ? req.body.isBlocked : !target.is_blocked;
  const { data: updated } = await sb
    .from('users')
    .update({ is_blocked: nextBlocked })
    .eq('id', target.id)
    .select('*')
    .single();

  await logAudit({
    actor: req.user,
    action: nextBlocked ? 'admin.user_blocked' : 'admin.user_unblocked',
    targetType: 'User',
    targetId: target.id,
    details: `${nextBlocked ? 'Blocked' : 'Unblocked'} user ${target.email}`,
    req,
  });

  res.json({ success: true, user: mapUser(updated) });
});

const changeUserRole = asyncHandler(async (req, res) => {
  const { role } = req.body;
  if (!['student', 'mentor', 'admin'].includes(role)) {
    throw new AppError('Invalid role — must be student, mentor, or admin', 400);
  }
  const sb = getSupabase();
  const { data: target } = await sb.from('users').select('*').eq('id', req.params.id).maybeSingle();
  if (!target) throw new AppError('User not found', 404);

  const { data: updated } = await sb
    .from('users')
    .update({ role })
    .eq('id', target.id)
    .select('*')
    .single();

  await logAudit({
    actor: req.user,
    action: 'admin.role_changed',
    targetType: 'User',
    targetId: target.id,
    details: `Changed role of ${target.email} from ${target.role} to ${role}`,
    req,
  });

  res.json({ success: true, user: mapUser(updated) });
});

const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role = 'student', college = '', skills = [], interests = [], bio = '' } = req.body;
  if (!name || name.trim().length < 2) throw new AppError('Name must be at least 2 characters', 400);
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) throw new AppError('Valid email is required', 400);
  if (!password || password.length < 6) throw new AppError('Password must be at least 6 characters', 400);
  if (!['student', 'mentor', 'admin'].includes(role)) throw new AppError('Invalid role', 400);

  const sb = getSupabase();
  const normalizedEmail = email.toLowerCase().trim();
  const { data: existing } = await sb.from('users').select('id').eq('email', normalizedEmail).maybeSingle();
  if (existing) throw new AppError('A user with this email already exists', 409);

  const passwordHash = await bcrypt.hash(password, 10);
  const avatarColor = AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)];

  const { data: created, error } = await sb
    .from('users')
    .insert({
      name: name.trim(),
      email: normalizedEmail,
      password_hash: passwordHash,
      role,
      college: String(college).trim(),
      skills: Array.isArray(skills) ? [...new Set(skills.map((s) => String(s).trim()).filter(Boolean))].slice(0, 25) : [],
      interests: Array.isArray(interests) ? [...new Set(interests.map((s) => String(s).trim()).filter(Boolean))].slice(0, 14) : [],
      bio: String(bio).trim(),
      avatar_color: avatarColor,
    })
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400);

  await logAudit({
    actor: req.user,
    action: 'admin.user_created',
    targetType: 'User',
    targetId: created.id,
    details: `Created ${role} account: ${normalizedEmail}`,
    req,
  });

  res.status(201).json({ success: true, user: mapUser(created) });
});

const updateUser = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: target } = await sb.from('users').select('*').eq('id', req.params.id).maybeSingle();
  if (!target) throw new AppError('User not found', 404);

  const updates = {};
  if (req.body.name !== undefined) updates.name = String(req.body.name).trim();
  if (req.body.college !== undefined) updates.college = String(req.body.college).trim();
  if (req.body.bio !== undefined) updates.bio = String(req.body.bio).trim();
  if (req.body.role !== undefined) {
    if (!['student', 'mentor', 'admin'].includes(req.body.role)) throw new AppError('Invalid role', 400);
    updates.role = req.body.role;
  }
  if (typeof req.body.isBlocked === 'boolean') {
    if (target.id === req.user.id && req.body.isBlocked) {
      throw new AppError('You cannot block your own admin account', 400);
    }
    updates.is_blocked = req.body.isBlocked;
  }
  if (Array.isArray(req.body.skills)) {
    updates.skills = [...new Set(req.body.skills.map((s) => String(s).trim()).filter(Boolean))].slice(0, 25);
  }
  if (Array.isArray(req.body.interests)) {
    updates.interests = [...new Set(req.body.interests.map((s) => String(s).trim()).filter(Boolean))].slice(0, 14);
  }

  const { data: updated, error } = await sb
    .from('users')
    .update(updates)
    .eq('id', target.id)
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400);

  await logAudit({
    actor: req.user,
    action: 'admin.user_updated',
    targetType: 'User',
    targetId: target.id,
    details: `Admin updated profile for ${target.email} (${Object.keys(updates).join(', ')})`,
    req,
  });

  res.json({ success: true, user: mapUser(updated) });
});

const deleteUser = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  if (req.params.id === req.user.id) {
    throw new AppError('You cannot delete your own admin account', 400);
  }
  const { data: target } = await sb.from('users').select('id, email').eq('id', req.params.id).maybeSingle();
  if (!target) throw new AppError('User not found', 404);

  const { error } = await sb.from('users').delete().eq('id', target.id);
  if (error) throw new AppError(error.message, 400);

  await logAudit({
    actor: req.user,
    action: 'admin.user_deleted',
    targetType: 'User',
    targetId: target.id,
    details: `Permanently deleted user ${target.email}`,
    req,
  });

  res.json({ success: true, message: 'User deleted successfully' });
});

// --- All-Access Ideas & Mentorship Control ---
const listAllIdeasAdmin = asyncHandler(async (req, res) => {
  const { search, status, includeRemoved = 'true' } = req.query;
  const sb = getSupabase();

  let query = sb.from('ideas').select('*').order('updated_at', { ascending: false }).limit(100);
  if (includeRemoved !== 'true') query = query.eq('is_removed', false);
  if (status && status !== 'all') query = query.eq('status', status);
  if (search && search.trim()) {
    const term = search.trim().replace(/[%,]/g, '');
    query = query.or(`title.ilike.%${term}%,category.ilike.%${term}%`);
  }

  const [{ data: rows }, { data: mentorRows }] = await Promise.all([
    query,
    sb.from('users').select('id, name, email, role, avatar_color').eq('role', 'mentor').eq('is_blocked', false).order('name'),
  ]);

  const ideas = await hydrateIdeas(sb, rows || []);
  res.json({
    success: true,
    ideas,
    mentors: (mentorRows || []).map(mapUser),
  });
});

const updateIdeaAdmin = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: existing } = await sb.from('ideas').select('*').eq('id', req.params.id).maybeSingle();
  if (!existing) throw new AppError('Idea not found', 404);

  const updates = {};
  if (req.body.status !== undefined) {
    if (!IDEA_STATUSES.includes(req.body.status)) throw new AppError('Invalid status', 400);
    updates.status = req.body.status;
    if (req.body.status !== existing.status) {
      updates.status_history = [
        ...(existing.status_history || []),
        {
          status: req.body.status,
          changedBy: req.user.id,
          changedByName: `${req.user.name} (Admin)`,
          note: `Admin set status to ${req.body.status}`,
          changedAt: new Date().toISOString(),
        },
      ];
    }
  }
  if (req.body.assignedMentor !== undefined) {
    updates.assigned_mentor_id = req.body.assignedMentor || null;
  }
  if (typeof req.body.isRemoved === 'boolean') {
    updates.is_removed = req.body.isRemoved;
    if (!req.body.isRemoved) updates.is_flagged = false;
  }
  if (typeof req.body.isFlagged === 'boolean') {
    updates.is_flagged = req.body.isFlagged;
    if (!req.body.isFlagged) updates.flag_reason = '';
  }

  const { data: updated, error } = await sb
    .from('ideas')
    .update(updates)
    .eq('id', existing.id)
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400);

  if (req.body.assignedMentor && req.body.assignedMentor !== existing.assigned_mentor_id) {
    await createNotification({
      recipientId: req.body.assignedMentor,
      senderId: req.user.id,
      type: 'mentor_assigned',
      title: 'Assigned as mentor by Admin',
      message: `Admin assigned you to mentor "${updated.title}".`,
      link: `/ideas/${updated.id}`,
    });
  }

  if (req.body.status && req.body.status !== existing.status) {
    await createNotification({
      recipientId: existing.owner_id,
      senderId: req.user.id,
      type: 'status_change',
      title: `Idea status updated: ${req.body.status}`,
      message: `Admin updated "${updated.title}" to ${req.body.status}.`,
      link: `/ideas/${updated.id}`,
    });
  }

  await logAudit({
    actor: req.user,
    action: 'admin.idea_updated',
    targetType: 'Idea',
    targetId: updated.id,
    details: `Admin updated idea "${updated.title}" (${Object.keys(updates).join(', ')})`,
    req,
  });

  const [idea] = await hydrateIdeas(sb, [updated]);
  res.json({ success: true, idea });
});

// --- Content Moderation ---
const getModerationQueue = asyncHandler(async (_req, res) => {
  const sb = getSupabase();
  const [{ data: flaggedIdeaRows }, { data: flaggedCommentRows }, { data: recentIdeaRows }] = await Promise.all([
    sb.from('ideas').select('*').eq('is_flagged', true).eq('is_removed', false).order('updated_at', { ascending: false }),
    sb.from('comments').select('*').eq('is_flagged', true).eq('is_removed', false).order('updated_at', { ascending: false }),
    sb.from('ideas').select('*').eq('is_removed', false).order('created_at', { ascending: false }).limit(25),
  ]);

  const userIds = [
    ...(flaggedIdeaRows || []).map((i) => i.owner_id),
    ...(recentIdeaRows || []).map((i) => i.owner_id),
    ...(flaggedCommentRows || []).map((c) => c.author_id),
  ];
  const userMap = await fetchUsersMap(sb, userIds);

  const commentIdeaIds = [...new Set((flaggedCommentRows || []).map((c) => c.idea_id))];
  const ideaTitleMap = new Map();
  if (commentIdeaIds.length) {
    const { data: titleRows } = await sb.from('ideas').select('id, title').in('id', commentIdeaIds);
    for (const tr of titleRows || []) ideaTitleMap.set(tr.id, { id: tr.id, _id: tr.id, title: tr.title });
  }

  res.json({
    success: true,
    flaggedIdeas: (flaggedIdeaRows || []).map((r) => mapIdea(r, { owner: userMap.get(r.owner_id) || null })),
    flaggedComments: (flaggedCommentRows || []).map((c) =>
      mapComment(c, { author: userMap.get(c.author_id) || null, idea: ideaTitleMap.get(c.idea_id) || null })
    ),
    recentIdeas: (recentIdeaRows || []).map((r) => mapIdea(r, { owner: userMap.get(r.owner_id) || null })),
  });
});

const moderateIdea = asyncHandler(async (req, res) => {
  const { action, reason = '' } = req.body;
  const sb = getSupabase();
  const { data: idea } = await sb.from('ideas').select('id, title').eq('id', req.params.id).maybeSingle();
  if (!idea) throw new AppError('Idea not found', 404);

  let updates = {};
  if (action === 'flag') updates = { is_flagged: true, flag_reason: reason || 'Flagged by moderator' };
  else if (action === 'unflag') updates = { is_flagged: false, flag_reason: '', reported_by: [] };
  else if (action === 'remove') updates = { is_removed: true, is_flagged: false };
  else throw new AppError('Invalid moderation action', 400);

  const { data: updated } = await sb.from('ideas').update(updates).eq('id', idea.id).select('*').single();

  await logAudit({
    actor: req.user,
    action: `admin.idea_${action}`,
    targetType: 'Idea',
    targetId: idea.id,
    details: `Moderator action "${action}" on idea "${idea.title}" ${reason ? `— ${reason}` : ''}`,
    req,
  });

  res.json({ success: true, idea: mapIdea(updated) });
});

const moderateComment = asyncHandler(async (req, res) => {
  const { action, reason = '' } = req.body;
  const sb = getSupabase();
  const { data: comment } = await sb.from('comments').select('id').eq('id', req.params.id).maybeSingle();
  if (!comment) throw new AppError('Comment not found', 404);

  let updates = {};
  if (action === 'flag') updates = { is_flagged: true, flag_reason: reason || 'Flagged by moderator' };
  else if (action === 'unflag') updates = { is_flagged: false, flag_reason: '', reported_by: [] };
  else if (action === 'remove') updates = { is_removed: true, is_flagged: false };
  else throw new AppError('Invalid moderation action', 400);

  const { data: updated } = await sb.from('comments').update(updates).eq('id', comment.id).select('*').single();

  await logAudit({
    actor: req.user,
    action: `admin.comment_${action}`,
    targetType: 'Comment',
    targetId: comment.id,
    details: `Moderator action "${action}" on comment`,
    req,
  });

  res.json({ success: true, comment: mapComment(updated) });
});

// --- System Monitoring & Active Users ---
const getActiveUsers = asyncHandler(async (_req, res) => {
  const sb = getSupabase();
  const nowMs = Date.now();
  const fiveMinAgo = nowMs - 5 * 60 * 1000;
  const last24h = nowMs - 24 * 60 * 60 * 1000;
  const last7d = nowMs - 7 * 24 * 60 * 60 * 1000;

  const { data: userRows } = await sb
    .from('users')
    .select('id, name, email, role, college, avatar_color, is_blocked, last_active_at, created_at')
    .order('last_active_at', { ascending: false });

  const io = getIO();
  const socketOnlineIds = new Set(
    io && typeof io.getOnlineUserIds === 'function' ? io.getOnlineUserIds() : []
  );

  const enriched = (userRows || []).map((u) => {
    const lastMs = u.last_active_at ? new Date(u.last_active_at).getTime() : 0;
    const isSocketOnline = socketOnlineIds.has(u.id);
    const isRecentlyActive = !u.is_blocked && (isSocketOnline || lastMs >= fiveMinAgo);
    const isActive24h = !u.is_blocked && (isRecentlyActive || lastMs >= last24h);
    const isActive7d = !u.is_blocked && (isActive24h || lastMs >= last7d);

    let activityStatus = 'inactive';
    if (u.is_blocked) activityStatus = 'blocked';
    else if (isRecentlyActive) activityStatus = 'online';
    else if (isActive24h) activityStatus = 'active_24h';
    else if (isActive7d) activityStatus = 'active_7d';

    return {
      ...mapUser(u),
      isOnline: isRecentlyActive,
      isSocketConnected: isSocketOnline,
      activityStatus,
    };
  });

  const onlineUsers = enriched.filter((u) => u.activityStatus === 'online');
  const active24hUsers = enriched.filter((u) => u.activityStatus === 'online' || u.activityStatus === 'active_24h');
  const active7dUsers = enriched.filter(
    (u) => u.activityStatus === 'online' || u.activityStatus === 'active_24h' || u.activityStatus === 'active_7d'
  );

  res.json({
    success: true,
    counts: {
      totalUsers: enriched.length,
      onlineNow: onlineUsers.length,
      active24h: active24hUsers.length,
      active7d: active7dUsers.length,
      inactive: enriched.filter((u) => u.activityStatus === 'inactive').length,
      blocked: enriched.filter((u) => u.activityStatus === 'blocked').length,
    },
    users: enriched,
  });
});

const getSystemMonitoring = asyncHandler(async (_req, res) => {
  const sb = getSupabase();
  const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const last7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const fiveMinAgo = Date.now() - 5 * 60 * 1000;

  const [
    { data: reqRows },
    { data: aiRows },
    { data: errRows },
    { data: activeUserRows },
    { count: totalUsers },
  ] = await Promise.all([
    sb.from('api_metrics').select('method, path, duration_ms, created_at').eq('kind', 'api_request').order('created_at', { ascending: false }).limit(2000),
    sb.from('api_metrics').select('operation, duration_ms, is_fallback, estimated_tokens').eq('kind', 'ai_call').limit(2000),
    sb.from('api_metrics').select('*').eq('kind', 'error').order('created_at', { ascending: false }).limit(20),
    sb.from('users').select('id, name, email, role, college, avatar_color, is_blocked, last_active_at').eq('is_blocked', false).gte('last_active_at', last7d).order('last_active_at', { ascending: false }),
    sb.from('users').select('id', { head: true, count: 'exact' }),
  ]);

  const io = getIO();
  const socketOnlineIds = new Set(
    io && typeof io.getOnlineUserIds === 'function' ? io.getOnlineUserIds() : []
  );

  const activeUsers = (activeUserRows || []).map((u) => {
    const lastMs = u.last_active_at ? new Date(u.last_active_at).getTime() : 0;
    const isOnline = socketOnlineIds.has(u.id) || lastMs >= fiveMinAgo;
    return {
      ...mapUser(u),
      isOnline,
      activityStatus: isOnline ? 'online' : lastMs >= Date.parse(last24h) ? 'active_24h' : 'active_7d',
    };
  });
  const activeUsers7d = activeUsers.length;
  const onlineNow = activeUsers.filter((u) => u.isOnline).length;

  const requests = reqRows || [];
  const aiCalls = aiRows || [];

  const epMap = new Map();
  for (const r of requests) {
    const key = `${r.method} ${r.path}`;
    if (!epMap.has(key)) epMap.set(key, { method: r.method, path: r.path, count: 0, totalMs: 0 });
    const entry = epMap.get(key);
    entry.count += 1;
    entry.totalMs += Number(r.duration_ms || 0);
  }
  const topEndpoints = [...epMap.values()]
    .map((e) => ({ method: e.method, path: e.path, count: e.count, avgMs: Math.round(e.totalMs / e.count) }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const aiMap = new Map();
  let totalEstimatedTokens = 0;
  for (const a of aiCalls) {
    const op = a.operation || 'unknown';
    if (!aiMap.has(op)) aiMap.set(op, { operation: op, count: 0, totalMs: 0, fallbackCount: 0, tokens: 0 });
    const entry = aiMap.get(op);
    entry.count += 1;
    entry.totalMs += Number(a.duration_ms || 0);
    if (a.is_fallback) entry.fallbackCount += 1;
    entry.tokens += Number(a.estimated_tokens || 0);
    totalEstimatedTokens += Number(a.estimated_tokens || 0);
  }
  const aiByOperation = [...aiMap.values()]
    .map((e) => ({
      operation: e.operation,
      count: e.count,
      avgLatencyMs: Math.round(e.totalMs / e.count),
      fallbackCount: e.fallbackCount,
      tokens: e.tokens,
    }))
    .sort((a, b) => b.count - a.count);

  res.json({
    success: true,
    metrics: {
      totalRequests: requests.length,
      requests24h: requests.filter((r) => r.created_at >= last24h).length,
      totalAICalls: aiCalls.length,
      totalEstimatedTokens,
      errorCount: (errRows || []).length,
      activeUsers7d,
      onlineNow,
      totalUsers: totalUsers || 0,
      uptimeSeconds: Math.round(process.uptime()),
      memoryMB: Math.round(process.memoryUsage().rss / (1024 * 1024)),
    },
    activeUsers,
    aiByOperation,
    topEndpoints,
    recentErrors: (errRows || []).map(mapApiMetric),
  });
});

// --- Activity Audit Log ---
const getAuditLogs = asyncHandler(async (req, res) => {
  const { action, page = 1, limit = 30 } = req.query;
  const sb = getSupabase();

  let query = sb.from('audit_logs').select('*', { count: 'exact' }).order('created_at', { ascending: false });
  if (action && action !== 'all') query = query.ilike('action', `%${action.trim()}%`);

  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, parseInt(limit, 10) || 30);
  const { data: rows, count } = await query.range((safePage - 1) * safeLimit, safePage * safeLimit - 1);

  res.json({
    success: true,
    logs: (rows || []).map(mapAuditLog),
    pagination: { page: safePage, limit: safeLimit, total: count || 0, pages: Math.max(1, Math.ceil((count || 0) / safeLimit)) },
  });
});

module.exports = {
  listUsers,
  createUser,
  updateUser,
  deleteUser,
  toggleBlockUser,
  changeUserRole,
  listAllIdeasAdmin,
  updateIdeaAdmin,
  getModerationQueue,
  moderateIdea,
  moderateComment,
  getActiveUsers,
  getSystemMonitoring,
  getAuditLogs,
};
