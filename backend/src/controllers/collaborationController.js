/**
 * Collaboration & Mentorship Controller (Module 7 — Supabase Edition)
 */
const { getSupabase } = require('../config/supabase');
const {
  mapComment,
  mapFeedback,
  mapJoinRequest,
  fetchUsersMap,
} = require('../utils/mappers');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { suggestTeammates } = require('../services/teammateService');
const { createNotification } = require('../services/notificationService');
const { emitToIdea } = require('../config/socket');
const { logAudit } = require('../services/auditService');

const getSuggestedTeammates = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: row } = await sb
    .from('ideas')
    .select('id, title, description, category, tags, owner_id, team_member_ids')
    .eq('id', req.params.id)
    .eq('is_removed', false)
    .maybeSingle();

  if (!row) throw new AppError('Idea not found', 404);

  const suggestions = await suggestTeammates(
    {
      title: row.title,
      description: row.description,
      category: row.category,
      tags: row.tags,
      ownerId: row.owner_id,
      teamMemberIds: row.team_member_ids || [],
    },
    6
  );

  res.json({ success: true, suggestions });
});

const listJoinRequests = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: rows } = await sb
    .from('join_requests')
    .select('*')
    .eq('idea_id', req.params.id)
    .order('created_at', { ascending: false });

  const userIds = (rows || []).flatMap((r) => [r.requester_id, r.invited_by]).filter(Boolean);
  const userMap = await fetchUsersMap(sb, userIds);

  const requests = (rows || []).map((r) =>
    mapJoinRequest(r, {
      requester: userMap.get(r.requester_id) || null,
      invitedBy: r.invited_by ? userMap.get(r.invited_by) || null : null,
    })
  );

  res.json({ success: true, requests });
});

const createJoinRequest = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: idea } = await sb
    .from('ideas')
    .select('id, title, owner_id, team_member_ids')
    .eq('id', req.params.id)
    .eq('is_removed', false)
    .maybeSingle();

  if (!idea) throw new AppError('Idea not found', 404);

  const isInvite = Boolean(req.body.targetUserId);
  const targetUserId = isInvite ? req.body.targetUserId : req.user.id;

  if (isInvite && idea.owner_id !== req.user.id && req.user.role !== 'admin') {
    throw new AppError('Only the idea owner can send team invitations', 403);
  }
  if (!isInvite && idea.owner_id === req.user.id) {
    throw new AppError('You are already the owner of this idea', 400);
  }
  if ((idea.team_member_ids || []).includes(targetUserId)) {
    throw new AppError('User is already a member of this team', 409);
  }

  const { data: existing } = await sb
    .from('join_requests')
    .select('id')
    .eq('idea_id', idea.id)
    .eq('requester_id', targetUserId)
    .eq('status', 'pending')
    .maybeSingle();

  if (existing) {
    throw new AppError('A pending request/invite already exists for this user', 409);
  }

  const { data: row, error } = await sb
    .from('join_requests')
    .insert({
      idea_id: idea.id,
      requester_id: targetUserId,
      type: isInvite ? 'invite' : 'request',
      invited_by: isInvite ? req.user.id : null,
      message: (req.body.message || '').trim().slice(0, 500),
    })
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400);

  if (isInvite) {
    await createNotification({
      recipientId: targetUserId,
      senderId: req.user.id,
      type: 'team_invite',
      title: 'Team Invitation Received',
      message: `${req.user.name} invited you to join "${idea.title}".`,
      link: `/ideas/${idea.id}`,
    });
  } else {
    await createNotification({
      recipientId: idea.owner_id,
      senderId: req.user.id,
      type: 'join_request',
      title: 'New Team Join Request',
      message: `${req.user.name} requested to join "${idea.title}".`,
      link: `/ideas/${idea.id}`,
    });
  }

  const userMap = await fetchUsersMap(sb, [row.requester_id, row.invited_by]);
  res.status(201).json({
    success: true,
    request: mapJoinRequest(row, {
      requester: userMap.get(row.requester_id) || null,
      invitedBy: row.invited_by ? userMap.get(row.invited_by) || null : null,
    }),
  });
});

const respondJoinRequest = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['accepted', 'rejected'].includes(status)) {
    throw new AppError('Status must be accepted or rejected', 400);
  }

  const sb = getSupabase();
  const { data: joinReq } = await sb
    .from('join_requests')
    .select('*')
    .eq('id', req.params.requestId)
    .maybeSingle();

  if (!joinReq) throw new AppError('Join request not found', 404);
  if (joinReq.status !== 'pending') {
    throw new AppError('This request has already been handled', 400);
  }

  const { data: idea } = await sb
    .from('ideas')
    .select('id, title, owner_id, team_member_ids, team_size')
    .eq('id', joinReq.idea_id)
    .maybeSingle();

  if (!idea) throw new AppError('Idea not found', 404);

  const isOwner = idea.owner_id === req.user.id;
  const isInvitee = joinReq.type === 'invite' && joinReq.requester_id === req.user.id;
  if (!isOwner && !isInvitee && req.user.role !== 'admin') {
    throw new AppError('You are not authorized to respond to this request', 403);
  }

  const { data: updated } = await sb
    .from('join_requests')
    .update({ status, responded_at: new Date().toISOString() })
    .eq('id', joinReq.id)
    .select('*')
    .single();

  if (status === 'accepted') {
    const members = Array.isArray(idea.team_member_ids) ? [...idea.team_member_ids] : [];
    if (!members.includes(joinReq.requester_id)) {
      members.push(joinReq.requester_id);
      await sb
        .from('ideas')
        .update({ team_member_ids: members, team_size: Math.max(idea.team_size || 2, members.length + 1) })
        .eq('id', idea.id);
    }
  }

  const notifyRecipient = joinReq.type === 'invite' ? idea.owner_id : joinReq.requester_id;
  await createNotification({
    recipientId: notifyRecipient,
    senderId: req.user.id,
    type: status === 'accepted' ? 'request_accepted' : 'request_rejected',
    title: `Team ${joinReq.type} ${status}`,
    message: `${req.user.name} ${status} the team ${joinReq.type} for "${idea.title}".`,
    link: `/ideas/${idea.id}`,
  });

  res.json({ success: true, request: mapJoinRequest(updated) });
});

const listComments = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: rows } = await sb
    .from('comments')
    .select('*')
    .eq('idea_id', req.params.id)
    .eq('is_removed', false)
    .order('created_at', { ascending: true });

  const userMap = await fetchUsersMap(sb, (rows || []).map((r) => r.author_id));
  const comments = (rows || []).map((r) => mapComment(r, { author: userMap.get(r.author_id) || null }));
  res.json({ success: true, comments });
});

const addComment = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: idea } = await sb
    .from('ideas')
    .select('id, title, owner_id, team_member_ids, assigned_mentor_id')
    .eq('id', req.params.id)
    .eq('is_removed', false)
    .maybeSingle();

  if (!idea) throw new AppError('Idea not found', 404);

  const { data: row, error } = await sb
    .from('comments')
    .insert({
      idea_id: idea.id,
      author_id: req.user.id,
      content: req.body.content.trim(),
      parent_comment_id: req.body.parentComment || null,
    })
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400);

  const comment = mapComment(row, { author: req.user });
  emitToIdea(idea.id, 'comment:new', comment);

  const recipients = new Set([
    idea.owner_id,
    ...(idea.team_member_ids || []),
    ...(idea.assigned_mentor_id ? [idea.assigned_mentor_id] : []),
  ]);
  for (const r of recipients) {
    await createNotification({
      recipientId: r,
      senderId: req.user.id,
      type: 'new_comment',
      title: 'New Discussion Comment',
      message: `${req.user.name} commented on "${idea.title}".`,
      link: `/ideas/${idea.id}`,
    });
  }

  res.status(201).json({ success: true, comment });
});

const reportComment = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: comment } = await sb
    .from('comments')
    .select('id, reported_by')
    .eq('id', req.params.commentId)
    .eq('is_removed', false)
    .maybeSingle();

  if (!comment) throw new AppError('Comment not found', 404);

  const reason = (req.body.reason || 'Reported by community member').trim().slice(0, 300);
  const reports = [...(comment.reported_by || []), { user: req.user.id, reason, reportedAt: new Date().toISOString() }];
  await sb
    .from('comments')
    .update({ is_flagged: true, flag_reason: reason, reported_by: reports })
    .eq('id', comment.id);

  await logAudit({
    actor: req.user,
    action: 'comment.report',
    targetType: 'Comment',
    targetId: comment.id,
    details: `Reported comment: ${reason}`,
    req,
  });

  res.json({ success: true, message: 'Comment reported for moderation' });
});

const listMentorFeedback = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: rows } = await sb
    .from('mentor_feedback')
    .select('*')
    .eq('idea_id', req.params.id)
    .order('created_at', { ascending: false });

  const userMap = await fetchUsersMap(sb, (rows || []).map((r) => r.mentor_id));
  const feedbacks = (rows || []).map((r) => mapFeedback(r, { mentor: userMap.get(r.mentor_id) || null }));
  res.json({ success: true, feedbacks });
});

const addMentorFeedback = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: idea } = await sb
    .from('ideas')
    .select('id, title, owner_id, team_member_ids')
    .eq('id', req.params.id)
    .eq('is_removed', false)
    .maybeSingle();

  if (!idea) throw new AppError('Idea not found', 404);

  const { rating, remarks, strengths = [], improvements = [] } = req.body;
  const { data: row, error } = await sb
    .from('mentor_feedback')
    .insert({
      idea_id: idea.id,
      mentor_id: req.user.id,
      rating: Number(rating),
      remarks: remarks.trim(),
      strengths: Array.isArray(strengths) ? strengths.filter(Boolean) : [],
      improvements: Array.isArray(improvements) ? improvements.filter(Boolean) : [],
    })
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400);

  // Recalculate aggregate mentor rating on the idea
  const { data: allRatings } = await sb
    .from('mentor_feedback')
    .select('rating')
    .eq('idea_id', idea.id);

  const count = (allRatings || []).length;
  const avg = count
    ? Number(((allRatings || []).reduce((s, x) => s + Number(x.rating), 0) / count).toFixed(1))
    : 0;

  await sb
    .from('ideas')
    .update({ mentor_rating_avg: avg, mentor_feedback_count: count })
    .eq('id', idea.id);

  const recipients = [idea.owner_id, ...(idea.team_member_ids || [])];
  for (const r of recipients) {
    await createNotification({
      recipientId: r,
      senderId: req.user.id,
      type: 'mentor_feedback',
      title: `Mentor Feedback (${rating}/5)`,
      message: `${req.user.name} left feedback on "${idea.title}".`,
      link: `/ideas/${idea.id}`,
    });
  }

  res.status(201).json({
    success: true,
    feedback: mapFeedback(row, { mentor: req.user }),
    mentorRatingAvg: avg,
    mentorFeedbackCount: count,
  });
});

module.exports = {
  getSuggestedTeammates,
  listJoinRequests,
  createJoinRequest,
  respondJoinRequest,
  listComments,
  addComment,
  reportComment,
  listMentorFeedback,
  addMentorFeedback,
};
