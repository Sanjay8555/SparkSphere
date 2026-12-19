/**
 * AI Insight Engine & Evaluation Controller (Modules 4 & 5 — Supabase Edition)
 */
const { getSupabase } = require('../config/supabase');
const { hydrateIdeas } = require('../utils/mappers');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { generateIdeaInsights, INSIGHT_SYSTEM_PROMPT } = require('../services/insightService');
const { evaluateIdea, EVALUATION_PROMPT_TEMPLATE } = require('../services/evaluationService');
const { resolveProvider } = require('../services/llmService');
const { logAudit } = require('../services/auditService');

const getAIStatus = asyncHandler(async (_req, res) => {
  const { provider, model } = resolveProvider();
  res.json({
    success: true,
    provider,
    model,
    liveLLMConfigured: provider !== 'mock',
    prompts: {
      insightSystemPrompt: INSIGHT_SYSTEM_PROMPT,
      evaluationPromptTemplate: EVALUATION_PROMPT_TEMPLATE,
    },
  });
});

const runInsightEngine = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: row } = await sb
    .from('ideas')
    .select('*')
    .eq('id', req.params.id)
    .eq('is_removed', false)
    .maybeSingle();

  if (!row) throw new AppError('Idea not found', 404);
  const [idea] = await hydrateIdeas(sb, [row]);

  if (!idea.savedSources || idea.savedSources.length === 0) {
    throw new AppError('Save at least one research source to this idea before generating AI insights', 400);
  }

  const aiInsights = await generateIdeaInsights(idea);
  await sb.from('ideas').update({ ai_insights: aiInsights }).eq('id', idea.id);

  await logAudit({
    actor: req.user,
    action: 'ai.insights_generated',
    targetType: 'Idea',
    targetId: idea.id,
    details: `Generated AI insights for "${idea.title}" (${aiInsights.provider})`,
    req,
  });

  res.json({ success: true, aiInsights });
});

const runEvaluation = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: row } = await sb
    .from('ideas')
    .select('*')
    .eq('id', req.params.id)
    .eq('is_removed', false)
    .maybeSingle();

  if (!row) throw new AppError('Idea not found', 404);
  const [idea] = await hydrateIdeas(sb, [row]);

  const { embedding, evaluation } = await evaluateIdea(idea);
  await sb.from('ideas').update({ embedding, evaluation }).eq('id', idea.id);

  await logAudit({
    actor: req.user,
    action: 'ai.evaluation_generated',
    targetType: 'Idea',
    targetId: idea.id,
    details: `Evaluated "${idea.title}" — Overall ${evaluation.overallScore}/10 (${evaluation.provider})`,
    req,
  });

  res.json({ success: true, evaluation });
});

module.exports = { getAIStatus, runInsightEngine, runEvaluation };
