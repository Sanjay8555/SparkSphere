/**
 * Idea Evaluation & Similarity Search Service (Module 5 — Supabase Edition)
 * Evaluates novelty/feasibility/impact (0-10) using rubric prompt + computes
 * Top 5 similar ideas using stored embeddings + cosine similarity.
 */
const { getSupabase } = require('../config/supabase');
const { generateStructuredJSON } = require('./llmService');
const {
  generateEmbedding,
  cosineSimilarity,
  buildIdeaEmbeddingText,
} = require('./embeddingService');

const EVALUATION_PROMPT_TEMPLATE = `You are SparkSphere's Lead Innovation Evaluator.
Evaluate the student innovation idea objectively using the following 0–10 scoring rubric:

1. NOVELTY (0–10):
   - 0–3: Largely replicates common existing products with minimal differentiation.
   - 4–6: Applies a known concept to a specific niche or adds incremental improvements.
   - 7–8: Meaningful technical or workflow innovation with clear differentiation over prior art.
   - 9–10: Highly original breakthrough concept with compelling defensibility.

2. FEASIBILITY (0–10):
   - 0–3: Requires unavailable technology, massive funding, or unrealistic timelines for students.
   - 4–6: Achievable MVP with significant technical or operational challenges.
   - 7–8: Realistic for a small student team using modern open-source tools within 1–2 semesters.
   - 9–10: Low-risk, fast-to-prototype architecture with readily available data and APIs.

3. IMPACT (0–10):
   - 0–3: Narrow audience or minor convenience benefit.
   - 4–6: Useful to a specific campus or community segment with moderate measurable value.
   - 7–8: Strong social, economic, or educational impact across a broad user base.
   - 9–10: Transformative potential solving an urgent high-scale problem.

Also provide exactly 5 concrete, actionable improvement suggestions tailored to this idea.

Return ONLY valid raw JSON matching:
{
  "noveltyScore": 7.5,
  "feasibilityScore": 8.0,
  "impactScore": 8.5,
  "reasoning": {
    "novelty": "2-3 sentence justification citing rubric criteria.",
    "feasibility": "2-3 sentence justification citing stack/team/budget.",
    "impact": "2-3 sentence justification citing target users and outcomes."
  },
  "suggestions": ["Suggestion 1", "Suggestion 2", "Suggestion 3", "Suggestion 4", "Suggestion 5"]
}`;

function clampScore(val, fallback = 6.5) {
  const num = Number(val);
  if (Number.isNaN(num)) return fallback;
  return Number(Math.max(0, Math.min(10, num)).toFixed(1));
}

function buildFallbackEvaluation(idea, similarIdeas) {
  const maxSim = similarIdeas[0]?.similarity || 0;
  const descLen = (idea.description || '').length;
  const sourceBonus = Math.min(1.2, (idea.savedSources?.length || 0) * 0.25);

  const noveltyScore = clampScore(8.4 - (maxSim / 100) * 2.8 + ((idea.tags?.length || 0) >= 3 ? 0.5 : 0));
  const feasibilityScore = clampScore(
    (idea.budgetUsd <= 500 ? 7.6 : 6.8) + (idea.teamSize >= 2 ? 0.6 : 0) + (descLen > 180 ? 0.4 : 0) - 0.3
  );
  const impactScore = clampScore(7.0 + sourceBonus + (idea.expectedImpact?.length > 80 ? 0.7 : 0.2));

  return {
    noveltyScore,
    feasibilityScore,
    impactScore,
    reasoning: {
      novelty: `Scored ${noveltyScore}/10 based on domain differentiation in ${idea.category} and peak cosine similarity (${maxSim.toFixed(0)}%) against existing SparkSphere ideas.`,
      feasibility: `Scored ${feasibilityScore}/10 considering a team of ${idea.teamSize || 2}, declared budget of $${idea.budgetUsd || 0}, and current specification depth.`,
      impact: `Scored ${impactScore}/10 given the stated problem scope and expected outcomes. Adding quantified KPIs will strengthen mentor confidence.`,
    },
    suggestions: [
      'Define 2–3 measurable success metrics (baseline vs target accuracy, latency, or adoption) inside your problem statement.',
      `Build a narrow vertical-slice MVP targeting one specific user persona before expanding to secondary ${idea.category} workflows.`,
      'Interview 5–10 target users early to validate pain points and record direct quotes in your next milestone update.',
      'Benchmark your solution against at least two similar existing repositories or research papers to highlight clear advantages.',
      'Document a low-cost deployment plan using free-tier hosting, reproducible seed data, and automated smoke tests.',
    ],
  };
}

async function evaluateIdea(idea) {
  const embeddingText = buildIdeaEmbeddingText(idea);
  const currentEmbedding = await generateEmbedding(embeddingText);

  const sb = getSupabase();
  const { data: others } = await sb
    .from('ideas')
    .select('id, title, category, tags, description, problem_statement, expected_impact, embedding')
    .neq('id', idea.id || idea._id)
    .eq('is_removed', false);

  const scoredNeighbors = [];
  for (const other of others || []) {
    let otherVec = other.embedding;
    if (!Array.isArray(otherVec) || otherVec.length !== currentEmbedding.length) {
      otherVec = await generateEmbedding(
        buildIdeaEmbeddingText({
          title: other.title,
          category: other.category,
          tags: other.tags,
          problemStatement: other.problem_statement,
          description: other.description,
          expectedImpact: other.expected_impact,
        })
      );
    }
    const sim = cosineSimilarity(currentEmbedding, otherVec);
    scoredNeighbors.push({
      ideaId: other.id,
      title: other.title,
      category: other.category,
      similarity: Number((sim * 100).toFixed(1)),
    });
  }

  const similarIdeas = scoredNeighbors.sort((a, b) => b.similarity - a.similarity).slice(0, 5);

  const userPrompt = `Idea Title: ${idea.title}
Category: ${idea.category}
Tags: ${(idea.tags || []).join(', ')}
Team Size: ${idea.teamSize || 2}
Budget (USD): $${idea.budgetUsd || 0}
Problem Statement: ${idea.problemStatement}
Description: ${idea.description}
Expected Impact: ${idea.expectedImpact}
Saved Research Sources: ${(idea.savedSources || []).length}
Most Similar Existing Ideas:
${similarIdeas.map((s) => `- ${s.title} (${s.category}) — ${s.similarity}% match`).join('\n') || 'None yet'}`;

  const result = await generateStructuredJSON({
    operation: 'evaluate_idea',
    systemPrompt: EVALUATION_PROMPT_TEMPLATE,
    userPrompt,
    maxRetries: 2,
    validateFn: (d) =>
      d &&
      typeof d.noveltyScore !== 'undefined' &&
      typeof d.feasibilityScore !== 'undefined' &&
      typeof d.impactScore !== 'undefined' &&
      Array.isArray(d.suggestions),
    fallbackFn: () => buildFallbackEvaluation(idea, similarIdeas),
  });

  const noveltyScore = clampScore(result.data.noveltyScore);
  const feasibilityScore = clampScore(result.data.feasibilityScore);
  const impactScore = clampScore(result.data.impactScore);
  const overallScore = Number(((noveltyScore + feasibilityScore + impactScore) / 3).toFixed(1));

  return {
    embedding: currentEmbedding,
    evaluation: {
      noveltyScore,
      feasibilityScore,
      impactScore,
      overallScore,
      reasoning: {
        novelty: result.data.reasoning?.novelty || '',
        feasibility: result.data.reasoning?.feasibility || '',
        impact: result.data.reasoning?.impact || '',
      },
      similarIdeas,
      suggestions: (result.data.suggestions || []).slice(0, 5),
      provider: result.provider,
      model: result.model,
      evaluatedAt: new Date().toISOString(),
      isFallback: result.isFallback,
    },
  };
}

module.exports = { EVALUATION_PROMPT_TEMPLATE, evaluateIdea };
