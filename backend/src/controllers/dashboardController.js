/**
 * Role-Based Dashboard & Analytics Controller (Module 8 — Supabase Edition)
 * Computes domain distribution, status breakdown, monthly trends, and avg evaluation scores.
 */
const { getSupabase } = require('../config/supabase');
const { hydrateIdeas, mapNotification } = require('../utils/mappers');
const { asyncHandler } = require('../middleware/errorHandler');

function computeAnalytics(ideaRows = []) {
  const domainCounts = new Map();
  const statusCounts = new Map();
  const monthMap = new Map();
  const domainScoreMap = new Map();

  let noveltySum = 0;
  let feasibilitySum = 0;
  let impactSum = 0;
  let overallSum = 0;
  let evaluatedCount = 0;

  for (const row of ideaRows) {
    domainCounts.set(row.category, (domainCounts.get(row.category) || 0) + 1);
    statusCounts.set(row.status, (statusCounts.get(row.status) || 0) + 1);

    const month = String(row.created_at || '').slice(0, 7) || 'unknown';
    if (!monthMap.has(month)) monthMap.set(month, { month, total: 0 });
    const mEntry = monthMap.get(month);
    mEntry.total += 1;
    mEntry[row.category] = (mEntry[row.category] || 0) + 1;

    const ev = row.evaluation;
    if (ev && ev.overallScore !== null && ev.overallScore !== undefined) {
      noveltySum += Number(ev.noveltyScore || 0);
      feasibilitySum += Number(ev.feasibilityScore || 0);
      impactSum += Number(ev.impactScore || 0);
      overallSum += Number(ev.overallScore || 0);
      evaluatedCount += 1;

      if (!domainScoreMap.has(row.category)) {
        domainScoreMap.set(row.category, { domain: row.category, novelty: 0, feasibility: 0, impact: 0, count: 0 });
      }
      const ds = domainScoreMap.get(row.category);
      ds.novelty += Number(ev.noveltyScore || 0);
      ds.feasibility += Number(ev.feasibilityScore || 0);
      ds.impact += Number(ev.impactScore || 0);
      ds.count += 1;
    }
  }

  const ideasPerDomain = [...domainCounts.entries()]
    .map(([domain, count]) => ({ domain, count }))
    .sort((a, b) => b.count - a.count);

  const statusDistribution = [...statusCounts.entries()].map(([status, count]) => ({ status, count }));
  const topDomains = ideasPerDomain.slice(0, 4).map((d) => d.domain);

  const trendingOverTime = [...monthMap.values()]
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((row) => {
      const entry = { month: row.month, total: row.total };
      for (const dom of topDomains) entry[dom] = row[dom] || 0;
      return entry;
    });

  const domainScores = [...domainScoreMap.values()]
    .map((d) => ({
      domain: d.domain,
      novelty: Number((d.novelty / d.count).toFixed(1)),
      feasibility: Number((d.feasibility / d.count).toFixed(1)),
      impact: Number((d.impact / d.count).toFixed(1)),
      count: d.count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  return {
    ideasPerDomain,
    statusDistribution,
    scoreAverages: {
      avgNovelty: evaluatedCount ? Number((noveltySum / evaluatedCount).toFixed(1)) : 0,
      avgFeasibility: evaluatedCount ? Number((feasibilitySum / evaluatedCount).toFixed(1)) : 0,
      avgImpact: evaluatedCount ? Number((impactSum / evaluatedCount).toFixed(1)) : 0,
      avgOverall: evaluatedCount ? Number((overallSum / evaluatedCount).toFixed(1)) : 0,
      evaluatedCount,
    },
    domainScores,
    trendingOverTime,
    topDomains,
  };
}

const getDashboard = asyncHandler(async (req, res) => {
  const user = req.user;
  const sb = getSupabase();

  const [{ data: allIdeaRows }, { data: notifRows }, { count: unreadCount }] = await Promise.all([
    sb
      .from('ideas')
      .select('id, title, category, status, owner_id, team_member_ids, assigned_mentor_id, saved_sources, evaluation, mentor_rating_avg, is_flagged, created_at, updated_at')
      .eq('is_removed', false)
      .order('updated_at', { ascending: false }),
    sb
      .from('notifications')
      .select('*')
      .eq('recipient_id', user.id)
      .order('created_at', { ascending: false })
      .limit(6),
    sb
      .from('notifications')
      .select('id', { head: true, count: 'exact' })
      .eq('recipient_id', user.id)
      .eq('is_read', false),
  ]);

  const rows = allIdeaRows || [];
  const analytics = computeAnalytics(rows);
  const notifications = (notifRows || []).map((n) => mapNotification(n));

  if (user.role === 'student') {
    const myRows = rows.filter(
      (r) => r.owner_id === user.id || (r.team_member_ids || []).includes(user.id)
    );
    const myIdeas = await hydrateIdeas(sb, myRows);
    const evaluated = myIdeas.filter(
      (i) => i.evaluation?.overallScore !== null && i.evaluation?.overallScore !== undefined
    );
    const avgScore = evaluated.length
      ? Number((evaluated.reduce((s, i) => s + Number(i.evaluation.overallScore), 0) / evaluated.length).toFixed(1))
      : 0;
    const completedCount = myIdeas.filter((i) => i.status === 'Completed').length;

    let pendingRequests = 0;
    if (myIdeas.length) {
      const { count } = await sb
        .from('join_requests')
        .select('id', { head: true, count: 'exact' })
        .in('idea_id', myIdeas.map((i) => i.id))
        .eq('status', 'pending');
      pendingRequests = count || 0;
    }

    return res.json({
      success: true,
      role: 'student',
      summary: {
        myIdeasCount: myIdeas.length,
        evaluatedCount: evaluated.length,
        avgScore,
        completedCount,
        totalSources: myIdeas.reduce((s, i) => s + (i.savedSources?.length || 0), 0),
        pendingRequests,
        unreadNotifications: unreadCount || 0,
      },
      myIdeas,
      notifications,
      analytics,
    });
  }

  if (user.role === 'mentor') {
    const assignedRows = rows.filter((r) => r.assigned_mentor_id === user.id);
    const assignedIdeas = await hydrateIdeas(sb, assignedRows);
    const { data: myFeedbacks } = await sb
      .from('mentor_feedback')
      .select('idea_id, rating')
      .eq('mentor_id', user.id);

    const reviewedSet = new Set((myFeedbacks || []).map((f) => f.idea_id));
    const pendingIdeas = assignedIdeas.filter((i) => !reviewedSet.has(i.id));

    return res.json({
      success: true,
      role: 'mentor',
      summary: {
        assignedCount: assignedIdeas.length,
        pendingFeedbackCount: pendingIdeas.length,
        reviewsCompleted: (myFeedbacks || []).length,
        avgGivenRating: (myFeedbacks || []).length
          ? Number(((myFeedbacks || []).reduce((s, f) => s + Number(f.rating), 0) / myFeedbacks.length).toFixed(1))
          : 0,
        unreadNotifications: unreadCount || 0,
      },
      assignedIdeas,
      pendingIdeas,
      notifications,
      analytics,
    });
  }

  // Admin dashboard
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const [{ count: totalUsers }, { count: activeUsers }, { count: aiCallsCount }, { count: errorCount }] =
    await Promise.all([
      sb.from('users').select('id', { head: true, count: 'exact' }),
      sb.from('users').select('id', { head: true, count: 'exact' }).gte('last_active_at', sevenDaysAgo),
      sb.from('api_metrics').select('id', { head: true, count: 'exact' }).eq('kind', 'ai_call'),
      sb.from('api_metrics').select('id', { head: true, count: 'exact' }).eq('kind', 'error').gte('created_at', sevenDaysAgo),
    ]);

  res.json({
    success: true,
    role: 'admin',
    summary: {
      totalUsers: totalUsers || 0,
      totalIdeas: rows.length,
      activeUsers: activeUsers || 0,
      flaggedIdeas: rows.filter((r) => r.is_flagged).length,
      aiCallsCount: aiCallsCount || 0,
      errorCount: errorCount || 0,
      unreadNotifications: unreadCount || 0,
    },
    notifications,
    analytics,
  });
});

module.exports = { getDashboard };
