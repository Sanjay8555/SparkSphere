/**
 * Resource Optimization Controller (Module 6 — Supabase Edition)
 */
const { getSupabase } = require('../config/supabase');
const { hydrateIdeas } = require('../utils/mappers');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { optimizeResources, WEIGHTS } = require('../services/resourceService');

const getWeights = asyncHandler(async (_req, res) => {
  res.json({ success: true, weights: WEIGHTS });
});

const recommendForIdea = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: row } = await sb
    .from('ideas')
    .select('*')
    .eq('id', req.params.id)
    .eq('is_removed', false)
    .maybeSingle();

  if (!row) throw new AppError('Idea not found', 404);
  const [idea] = await hydrateIdeas(sb, [row]);

  const { teamSize, budgetFilter = 'all', maxBudgetUsd } = req.body;
  const result = await optimizeResources(idea, { teamSize, budgetFilter, maxBudgetUsd });

  await sb
    .from('ideas')
    .update({
      recommended_resources: {
        items: result.items,
        teamSize: result.teamSize,
        budgetFilter: result.budgetFilter,
        maxBudgetUsd: result.maxBudgetUsd,
        generatedAt: result.generatedAt,
        isFallback: result.isFallback,
      },
    })
    .eq('id', idea.id);

  res.json({ success: true, ...result });
});

module.exports = { getWeights, recommendForIdea };
