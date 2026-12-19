/**
 * Teammate Matching Service (Module 7 — Supabase Edition)
 */
const { getSupabase } = require('../config/supabase');
const { mapUser } = require('../utils/mappers');

function normalizeSet(arr = []) {
  return new Set(arr.map((s) => String(s).trim().toLowerCase()).filter(Boolean));
}

async function suggestTeammates(idea, limit = 6) {
  const excludedIds = new Set([
    idea.ownerId || idea.owner?.id || idea.owner?._id,
    ...(idea.teamMemberIds || []),
  ]);

  const sb = getSupabase();
  const { data: rows } = await sb
    .from('users')
    .select('id, name, email, role, college, skills, interests, bio, avatar_color')
    .eq('role', 'student')
    .eq('is_blocked', false);

  const candidates = (rows || []).filter((u) => !excludedIds.has(u.id)).map(mapUser);

  const ideaTokens = normalizeSet([
    ...(idea.tags || []),
    idea.category,
    ...String(idea.title || '').toLowerCase().split(/\W+/).filter((w) => w.length > 3),
    ...String(idea.description || '').toLowerCase().split(/\W+/).filter((w) => w.length > 4),
  ]);
  const categoryLower = String(idea.category || '').toLowerCase();

  const scored = candidates.map((user) => {
    const userSkills = normalizeSet(user.skills);
    const userInterests = normalizeSet(user.interests);

    const matchedSkills = [...userSkills].filter((s) =>
      [...ideaTokens].some((tok) => tok.includes(s) || s.includes(tok))
    );
    const matchedInterests = [...userInterests].filter(
      (i) => i.includes(categoryLower.split(' ')[0]) || categoryLower.includes(i.split(' ')[0])
    );

    const skillScore = Math.min(60, matchedSkills.length * 20);
    const interestScore = Math.min(35, matchedInterests.length * 22);
    const profileBonus = user.skills.length >= 2 && user.bio ? 5 : 0;
    const matchScore = Math.min(99, skillScore + interestScore + profileBonus);

    const reasons = [];
    if (matchedSkills.length) reasons.push(`Skills match: ${matchedSkills.slice(0, 3).join(', ')}`);
    if (matchedInterests.length) reasons.push(`Interest in ${matchedInterests[0]}`);
    if (!reasons.length && user.skills.length) reasons.push(`Complementary skills: ${user.skills.slice(0, 3).join(', ')}`);

    return {
      user,
      matchScore,
      matchedSkills,
      matchedInterests,
      reason: reasons.join(' · ') || 'Active SparkSphere student open to collaboration',
    };
  });

  return scored.sort((a, b) => b.matchScore - a.matchScore).slice(0, limit);
}

module.exports = { suggestTeammates };
