/**
 * Idea CRUD, Search, Filter, Status Timeline, Report & PDF Controller (Supabase Edition)
 */
const crypto = require('crypto');
const { getSupabase } = require('../config/supabase');
const { IDEA_CATEGORIES, IDEA_STATUSES, isValidUUID } = require('../utils/constants');
const { hydrateIdeas } = require('../utils/mappers');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { generateEmbedding, buildIdeaEmbeddingText } = require('../services/embeddingService');
const { createNotification } = require('../services/notificationService');
const { logAudit } = require('../services/auditService');
const { generateIdeaReportPDF } = require('../services/pdfService');

function canModifyRow(row, user) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return row.owner_id === user.id;
}

const getMeta = asyncHandler(async (_req, res) => {
  res.json({ success: true, categories: IDEA_CATEGORIES, statuses: IDEA_STATUSES });
});

const listIdeas = asyncHandler(async (req, res) => {
  const { search, category, status, mine, mentorOnly, sort = 'newest', page = 1, limit = 12 } = req.query;
  const sb = getSupabase();

  let query = sb
    .from('ideas')
    .select('*', { count: 'exact' })
    .eq('is_removed', false);

  if (category && category !== 'all') query = query.eq('category', category);
  if (status && status !== 'all') query = query.eq('status', status);

  if (mine === 'true' && req.user) {
    query = query.or(`owner_id.eq.${req.user.id},team_member_ids.cs.{${req.user.id}}`);
  } else if (mentorOnly === 'true' && req.user) {
    query = query.eq('assigned_mentor_id', req.user.id);
  }

  if (search && search.trim()) {
    const term = search.trim().replace(/[%,]/g, '');
    query = query.or(
      `title.ilike.%${term}%,description.ilike.%${term}%,problem_statement.ilike.%${term}%`
    );
  }

  if (sort === 'oldest') query = query.order('created_at', { ascending: true });
  else if (sort === 'updated') query = query.order('updated_at', { ascending: false });
  else query = query.order('created_at', { ascending: false });

  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
  const from = (safePage - 1) * safeLimit;
  const to = from + safeLimit - 1;

  const { data: rows, count, error } = await query.range(from, to);
  if (error) throw new AppError(error.message, 500);

  let ideas = await hydrateIdeas(sb, rows || []);
  if (sort === 'score') {
    ideas.sort((a, b) => (b.evaluation?.overallScore || -1) - (a.evaluation?.overallScore || -1));
  }

  res.json({
    success: true,
    ideas,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total: count || 0,
      pages: Math.max(1, Math.ceil((count || 0) / safeLimit)),
    },
  });
});

const getIdea = asyncHandler(async (req, res) => {
  if (!isValidUUID(req.params.id)) throw new AppError('Invalid idea ID', 400);
  const sb = getSupabase();

  const { data: row, error } = await sb
    .from('ideas')
    .select('*')
    .eq('id', req.params.id)
    .eq('is_removed', false)
    .maybeSingle();

  if (error || !row) throw new AppError('Idea not found', 404);

  const [idea] = await hydrateIdeas(sb, [row]);
  delete idea.embedding;
  res.json({ success: true, idea });
});

const createIdea = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    category,
    tags,
    problemStatement,
    expectedImpact,
    status,
    teamSize,
    budgetUsd,
    assignedMentor,
  } = req.body;

  const normalizedTags = Array.isArray(tags)
    ? [...new Set(tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean))].slice(0, 12)
    : typeof tags === 'string'
    ? [...new Set(tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 12)
    : [];

  const initialStatus = status && IDEA_STATUSES.includes(status) ? status : 'Draft';
  const embedding = await generateEmbedding(
    buildIdeaEmbeddingText({ title, category, tags: normalizedTags, problemStatement, description, expectedImpact })
  );

  const sb = getSupabase();
  const { data: row, error } = await sb
    .from('ideas')
    .insert({
      title: title.trim(),
      description: description.trim(),
      category,
      tags: normalizedTags,
      problem_statement: problemStatement.trim(),
      expected_impact: expectedImpact.trim(),
      status: initialStatus,
      status_history: [
        {
          status: initialStatus,
          changedBy: req.user.id,
          changedByName: req.user.name,
          note: `Idea created as ${initialStatus}`,
          changedAt: new Date().toISOString(),
        },
      ],
      owner_id: req.user.id,
      assigned_mentor_id: assignedMentor || null,
      team_size: Number(teamSize) || 2,
      budget_usd: Number(budgetUsd) || 0,
      embedding,
    })
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400);

  if (assignedMentor) {
    await createNotification({
      recipientId: assignedMentor,
      senderId: req.user.id,
      type: 'mentor_assigned',
      title: 'New idea assigned for mentorship',
      message: `${req.user.name} requested your mentorship on "${row.title}".`,
      link: `/ideas/${row.id}`,
    });
  }

  await logAudit({
    actor: req.user,
    action: 'idea.create',
    targetType: 'Idea',
    targetId: row.id,
    details: `Created idea "${row.title}" (${row.category})`,
    req,
  });

  const [idea] = await hydrateIdeas(sb, [row]);
  delete idea.embedding;
  res.status(201).json({ success: true, idea });
});

const updateIdea = asyncHandler(async (req, res) => {
  if (!isValidUUID(req.params.id)) throw new AppError('Invalid idea ID', 400);
  const sb = getSupabase();

  const { data: existing } = await sb
    .from('ideas')
    .select('*')
    .eq('id', req.params.id)
    .eq('is_removed', false)
    .maybeSingle();

  if (!existing) throw new AppError('Idea not found', 404);
  if (!canModifyRow(existing, req.user)) {
    throw new AppError('You do not have permission to edit this idea', 403);
  }

  const updates = {};
  if (req.body.title !== undefined) updates.title = req.body.title.trim();
  if (req.body.description !== undefined) updates.description = req.body.description.trim();
  if (req.body.category !== undefined) updates.category = req.body.category;
  if (req.body.problemStatement !== undefined) updates.problem_statement = req.body.problemStatement.trim();
  if (req.body.expectedImpact !== undefined) updates.expected_impact = req.body.expectedImpact.trim();
  if (req.body.teamSize !== undefined) updates.team_size = Number(req.body.teamSize) || 2;
  if (req.body.budgetUsd !== undefined) updates.budget_usd = Number(req.body.budgetUsd) || 0;
  if (req.body.assignedMentor !== undefined) updates.assigned_mentor_id = req.body.assignedMentor || null;
  if (req.body.tags !== undefined) {
    updates.tags = Array.isArray(req.body.tags)
      ? [...new Set(req.body.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean))].slice(0, 12)
      : String(req.body.tags).split(',').map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 12);
  }

  const statusChanged = req.body.status && req.body.status !== existing.status;
  if (statusChanged) {
    updates.status = req.body.status;
    updates.status_history = [
      ...(existing.status_history || []),
      {
        status: req.body.status,
        changedBy: req.user.id,
        changedByName: req.user.name,
        note: req.body.statusNote || `Status updated from ${existing.status} to ${req.body.status}`,
        changedAt: new Date().toISOString(),
      },
    ];
  }

  updates.embedding = await generateEmbedding(
    buildIdeaEmbeddingText({
      title: updates.title ?? existing.title,
      category: updates.category ?? existing.category,
      tags: updates.tags ?? existing.tags,
      problemStatement: updates.problem_statement ?? existing.problem_statement,
      description: updates.description ?? existing.description,
      expectedImpact: updates.expected_impact ?? existing.expected_impact,
    })
  );

  const { data: updatedRow, error } = await sb
    .from('ideas')
    .update(updates)
    .eq('id', existing.id)
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400);

  if (statusChanged) {
    const recipients = new Set([
      existing.owner_id,
      ...(existing.team_member_ids || []),
      ...(existing.assigned_mentor_id ? [existing.assigned_mentor_id] : []),
    ]);
    for (const recipientId of recipients) {
      await createNotification({
        recipientId,
        senderId: req.user.id,
        type: 'status_change',
        title: `Status updated: ${req.body.status}`,
        message: `"${updatedRow.title}" moved from ${existing.status} to ${req.body.status}.`,
        link: `/ideas/${updatedRow.id}`,
      });
    }
  }

  if (req.body.assignedMentor && req.body.assignedMentor !== existing.assigned_mentor_id) {
    await createNotification({
      recipientId: req.body.assignedMentor,
      senderId: req.user.id,
      type: 'mentor_assigned',
      title: 'Assigned as mentor',
      message: `You were assigned to mentor "${updatedRow.title}".`,
      link: `/ideas/${updatedRow.id}`,
    });
  }

  await logAudit({
    actor: req.user,
    action: 'idea.update',
    targetType: 'Idea',
    targetId: updatedRow.id,
    details: `Updated idea "${updatedRow.title}"`,
    req,
  });

  const [idea] = await hydrateIdeas(sb, [updatedRow]);
  delete idea.embedding;
  res.json({ success: true, idea });
});

const updateStatus = asyncHandler(async (req, res) => {
  const { status, note } = req.body;
  const sb = getSupabase();
  const { data: existing } = await sb
    .from('ideas')
    .select('*')
    .eq('id', req.params.id)
    .eq('is_removed', false)
    .maybeSingle();

  if (!existing) throw new AppError('Idea not found', 404);

  const isMentor = existing.assigned_mentor_id === req.user.id || req.user.role === 'mentor';
  if (!canModifyRow(existing, req.user) && !isMentor) {
    throw new AppError('Not authorized to change idea status', 403);
  }

  const nextHistory = [
    ...(existing.status_history || []),
    {
      status,
      changedBy: req.user.id,
      changedByName: req.user.name,
      note: note || `Moved from ${existing.status} to ${status}`,
      changedAt: new Date().toISOString(),
    },
  ];

  await sb
    .from('ideas')
    .update({ status, status_history: nextHistory })
    .eq('id', existing.id);

  const recipients = new Set([
    existing.owner_id,
    ...(existing.team_member_ids || []),
    ...(existing.assigned_mentor_id ? [existing.assigned_mentor_id] : []),
  ]);
  for (const recipientId of recipients) {
    await createNotification({
      recipientId,
      senderId: req.user.id,
      type: 'status_change',
      title: `Idea status: ${status}`,
      message: `${req.user.name} updated "${existing.title}" to ${status}.`,
      link: `/ideas/${existing.id}`,
    });
  }

  res.json({ success: true, status, statusHistory: nextHistory });
});

const deleteIdea = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: existing } = await sb
    .from('ideas')
    .select('id, owner_id, title')
    .eq('id', req.params.id)
    .eq('is_removed', false)
    .maybeSingle();

  if (!existing) throw new AppError('Idea not found', 404);
  if (!canModifyRow(existing, req.user)) {
    throw new AppError('You do not have permission to delete this idea', 403);
  }

  await sb.from('ideas').update({ is_removed: true }).eq('id', existing.id);

  await logAudit({
    actor: req.user,
    action: 'idea.delete',
    targetType: 'Idea',
    targetId: existing.id,
    details: `Deleted idea "${existing.title}"`,
    req,
  });

  res.json({ success: true, message: 'Idea deleted successfully' });
});

const saveSourceToIdea = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: existing } = await sb
    .from('ideas')
    .select('id, owner_id, team_member_ids, saved_sources')
    .eq('id', req.params.id)
    .eq('is_removed', false)
    .maybeSingle();

  if (!existing) throw new AppError('Idea not found', 404);
  const isMember = (existing.team_member_ids || []).includes(req.user.id);
  if (!canModifyRow(existing, req.user) && !isMember) {
    throw new AppError('Only the idea owner or team members can save sources', 403);
  }

  const { externalId, title, sourceType, provider, link, description, authors, date } = req.body;
  const sources = Array.isArray(existing.saved_sources) ? [...existing.saved_sources] : [];
  if (sources.some((s) => s.externalId === externalId || s.link === link)) {
    return res.json({ success: true, message: 'Source is already saved to this idea', savedSources: sources });
  }

  sources.push({
    _id: crypto.randomUUID(),
    externalId: externalId || `src-${Date.now()}`,
    title,
    sourceType: ['paper', 'ieee', 'article', 'patent', 'github', 'dataset', 'model'].includes(sourceType) ? sourceType : 'article',
    provider: provider || '',
    link,
    description: description || '',
    authors: Array.isArray(authors) ? authors : [],
    date: date || '',
    savedAt: new Date().toISOString(),
  });

  await sb.from('ideas').update({ saved_sources: sources }).eq('id', existing.id);
  res.status(201).json({ success: true, savedSources: sources });
});

const removeSavedSource = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: existing } = await sb
    .from('ideas')
    .select('id, owner_id, team_member_ids, saved_sources')
    .eq('id', req.params.id)
    .eq('is_removed', false)
    .maybeSingle();

  if (!existing) throw new AppError('Idea not found', 404);
  const isMember = (existing.team_member_ids || []).includes(req.user.id);
  if (!canModifyRow(existing, req.user) && !isMember) {
    throw new AppError('Not authorized to remove sources from this idea', 403);
  }

  const sources = (existing.saved_sources || []).filter((s) => String(s._id) !== req.params.sourceId);
  await sb.from('ideas').update({ saved_sources: sources }).eq('id', existing.id);
  res.json({ success: true, savedSources: sources });
});

const reportIdea = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: existing } = await sb
    .from('ideas')
    .select('id, title, reported_by')
    .eq('id', req.params.id)
    .eq('is_removed', false)
    .maybeSingle();

  if (!existing) throw new AppError('Idea not found', 404);

  const reason = (req.body.reason || 'Inappropriate or spam content').trim().slice(0, 300);
  const reports = [...(existing.reported_by || []), { user: req.user.id, reason, reportedAt: new Date().toISOString() }];
  await sb
    .from('ideas')
    .update({ is_flagged: true, flag_reason: reason, reported_by: reports })
    .eq('id', existing.id);

  await logAudit({
    actor: req.user,
    action: 'idea.report',
    targetType: 'Idea',
    targetId: existing.id,
    details: `Reported idea "${existing.title}": ${reason}`,
    req,
  });

  res.json({ success: true, message: 'Idea reported for moderator review' });
});

const exportPdfReport = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: row } = await sb
    .from('ideas')
    .select('*')
    .eq('id', req.params.id)
    .eq('is_removed', false)
    .maybeSingle();
  if (!row) throw new AppError('Idea not found', 404);

  const [idea] = await hydrateIdeas(sb, [row]);
  generateIdeaReportPDF(idea, res);
});

module.exports = {
  getMeta,
  listIdeas,
  getIdea,
  createIdea,
  updateIdea,
  updateStatus,
  deleteIdea,
  saveSourceToIdea,
  removeSavedSource,
  reportIdea,
  exportPdfReport,
};
