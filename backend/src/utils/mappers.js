/**
 * Row mappers converting Supabase PostgreSQL snake_case rows into
 * clean camelCase JSON objects compatible with SparkSphere's React frontend.
 * Exposes both `id` and `_id` so existing UI routes and components work seamlessly.
 */

function mapUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    college: row.college || '',
    skills: Array.isArray(row.skills) ? row.skills : [],
    interests: Array.isArray(row.interests) ? row.interests : [],
    bio: row.bio || '',
    avatarColor: row.avatar_color || '#4F46E5',
    isBlocked: Boolean(row.is_blocked),
    lastActiveAt: row.last_active_at || row.created_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapIdea(row, { owner = null, assignedMentor = null, teamMembers = [] } = {}) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    tags: Array.isArray(row.tags) ? row.tags : [],
    problemStatement: row.problem_statement,
    expectedImpact: row.expected_impact,
    status: row.status,
    statusHistory: Array.isArray(row.status_history) ? row.status_history : [],
    owner: owner || row.owner_id,
    ownerId: row.owner_id,
    teamMembers: teamMembers.length ? teamMembers : [],
    teamMemberIds: Array.isArray(row.team_member_ids) ? row.team_member_ids : [],
    assignedMentor: assignedMentor || null,
    assignedMentorId: row.assigned_mentor_id || null,
    teamSize: Number(row.team_size || 2),
    budgetUsd: Number(row.budget_usd || 0),
    extractedKeywords: Array.isArray(row.extracted_keywords) ? row.extracted_keywords : [],
    savedSources: Array.isArray(row.saved_sources) ? row.saved_sources : [],
    aiInsights: row.ai_insights || {},
    evaluation: row.evaluation || {},
    embedding: Array.isArray(row.embedding) ? row.embedding : undefined,
    recommendedResources: row.recommended_resources || {},
    mentorRatingAvg: Number(row.mentor_rating_avg || 0),
    mentorFeedbackCount: Number(row.mentor_feedback_count || 0),
    isFlagged: Boolean(row.is_flagged),
    flagReason: row.flag_reason || '',
    reportedBy: Array.isArray(row.reported_by) ? row.reported_by : [],
    isRemoved: Boolean(row.is_removed),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapComment(row, { author = null, idea = null } = {}) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    idea: idea || row.idea_id,
    ideaId: row.idea_id,
    author: author || row.author_id,
    content: row.content,
    parentComment: row.parent_comment_id || null,
    isFlagged: Boolean(row.is_flagged),
    flagReason: row.flag_reason || '',
    reportedBy: Array.isArray(row.reported_by) ? row.reported_by : [],
    isRemoved: Boolean(row.is_removed),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapFeedback(row, { mentor = null } = {}) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    idea: row.idea_id,
    mentor: mentor || row.mentor_id,
    rating: Number(row.rating),
    remarks: row.remarks,
    strengths: Array.isArray(row.strengths) ? row.strengths : [],
    improvements: Array.isArray(row.improvements) ? row.improvements : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapJoinRequest(row, { requester = null, invitedBy = null } = {}) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    idea: row.idea_id,
    requester: requester || row.requester_id,
    type: row.type,
    invitedBy: invitedBy || row.invited_by || null,
    message: row.message || '',
    status: row.status,
    respondedAt: row.responded_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapNotification(row, { sender = null } = {}) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    recipient: row.recipient_id,
    sender: sender || row.sender_id || null,
    type: row.type,
    title: row.title,
    message: row.message,
    link: row.link || '',
    isRead: Boolean(row.is_read),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAuditLog(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    actor: row.actor_id,
    actorName: row.actor_name,
    actorRole: row.actor_role,
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id,
    details: row.details,
    metadata: row.metadata || {},
    ipAddress: row.ip_address || '',
    createdAt: row.created_at,
  };
}

function mapApiMetric(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    kind: row.kind,
    method: row.method,
    path: row.path,
    statusCode: row.status_code,
    durationMs: row.duration_ms,
    userId: row.user_id,
    operation: row.operation,
    provider: row.provider,
    model: row.model,
    estimatedTokens: row.estimated_tokens,
    isFallback: Boolean(row.is_fallback),
    errorMessage: row.error_message || '',
    createdAt: row.created_at,
  };
}

/** Batch-fetches user profiles by ID array and returns a Map<id, mappedUser>. */
async function fetchUsersMap(supabase, userIds = []) {
  const uniqueIds = [...new Set(userIds.filter(Boolean))];
  const map = new Map();
  if (!uniqueIds.length) return map;

  const { data } = await supabase
    .from('users')
    .select('id, name, email, role, college, skills, interests, bio, avatar_color, is_blocked, last_active_at, created_at, updated_at')
    .in('id', uniqueIds);

  for (const row of data || []) {
    map.set(row.id, mapUser(row));
  }
  return map;
}

/** Hydrates an array of raw idea rows with owner, assignedMentor, and teamMembers. */
async function hydrateIdeas(supabase, rows = []) {
  if (!rows.length) return [];
  const allUserIds = [];
  for (const r of rows) {
    if (r.owner_id) allUserIds.push(r.owner_id);
    if (r.assigned_mentor_id) allUserIds.push(r.assigned_mentor_id);
    for (const tm of r.team_member_ids || []) allUserIds.push(tm);
  }
  const userMap = await fetchUsersMap(supabase, allUserIds);

  return rows.map((r) =>
    mapIdea(r, {
      owner: userMap.get(r.owner_id) || null,
      assignedMentor: r.assigned_mentor_id ? userMap.get(r.assigned_mentor_id) || null : null,
      teamMembers: (r.team_member_ids || []).map((id) => userMap.get(id)).filter(Boolean),
    })
  );
}

module.exports = {
  mapUser,
  mapIdea,
  mapComment,
  mapFeedback,
  mapJoinRequest,
  mapNotification,
  mapAuditLog,
  mapApiMetric,
  fetchUsersMap,
  hydrateIdeas,
};
