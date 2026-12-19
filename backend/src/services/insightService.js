/**
 * AI Insight Engine Service (Module 4)
 * Takes sources collected for an idea and produces structured JSON:
 *   { summaries, keyPoints, trends, gaps }
 * Includes:
 *   - Explicit exported system prompt
 *   - Token-limit handling via chunking & hierarchical merging
 *   - Retry on invalid JSON (via llmService.generateStructuredJSON)
 *   - Smart heuristic fallback when no LLM API key is configured
 */
const { chunkText, estimateTokens, generateStructuredJSON } = require('./llmService');

const INSIGHT_SYSTEM_PROMPT = `You are SparkSphere's Senior Research Synthesis AI.
Given a student's innovation idea and a collection of academic papers, articles, patents, and GitHub repositories, analyze the evidence carefully and produce a crisp, objective synthesis.

Requirements:
1. "summaries": For EACH source provided, write a concise 3-line summary (3 short sentences separated by spaces or newlines) capturing its core method, result, and relevance to the idea.
2. "keyPoints": Extract 5 to 8 high-signal factual takeaways across all sources.
3. "trends": Identify 4 to 6 common technical or market trends emerging across the literature and open-source tools.
4. "gaps": Highlight 4 to 6 actionable research gaps and innovation opportunities where the student's idea can stand out.

Return ONLY valid raw JSON matching this exact shape:
{
  "summaries": [
    { "title": "Exact source title", "sourceType": "paper|article|patent|github", "link": "https://...", "summary": "Line 1. Line 2. Line 3." }
  ],
  "keyPoints": ["..."],
  "trends": ["..."],
  "gaps": ["..."]
}`;

/** Deterministic structured fallback when no live LLM key is configured. */
function buildFallbackInsights(idea, sources) {
  const effectiveSources = sources.length
    ? sources
    : [
        {
          title: `${idea.category} Baseline Literature`,
          sourceType: 'paper',
          link: '',
          description: idea.problemStatement,
        },
      ];

  const domain = idea.category;
  const tags = (idea.tags || []).slice(0, 4);
  const tagText = tags.length ? tags.join(', ') : domain.toLowerCase();

  const summaries = effectiveSources.map((src) => ({
    title: src.title,
    sourceType: src.sourceType || 'paper',
    link: src.link || '',
    summary: [
      `This ${src.sourceType || 'source'} (${src.provider || 'research archive'}) investigates concepts closely related to "${idea.title}".`,
      src.description
        ? `${src.description.slice(0, 155).replace(/\.+$/, '')}.`
        : `It presents technical patterns relevant to ${domain} and ${tagText}.`,
      `For your team, it serves as a benchmark for validating assumptions around architecture, evaluation metrics, and user adoption.`,
    ].join('\n'),
  }));

  return {
    summaries,
    keyPoints: [
      `Collected ${sources.length} reference source(s) spanning ${[...new Set(sources.map((s) => s.sourceType))].join(', ') || 'core domain concepts'}.`,
      `Existing solutions in ${domain} heavily emphasize automation, measurable latency/accuracy improvements, and low-friction onboarding.`,
      `Open-source repositories accelerate prototyping by covering boilerplate pipelines so your team can focus on ${tagText}.`,
      `Prior work frequently validates prototypes using small domain benchmarks before scaling to real-world campus or industry pilots.`,
      `Clear problem framing around "${idea.problemStatement.slice(0, 75)}..." aligns strongly with current applied research priorities.`,
    ],
    trends: [
      `Rapid convergence of lightweight AI/LLM workflows with domain-specific tools in ${domain}.`,
      `Shift toward open-source, reproducible stacks and transparent evaluation metrics.`,
      `Growing emphasis on edge/low-cost deployment suitable for student and emerging-market budgets.`,
      `Increased focus on human-in-the-loop verification, explainability, and privacy-by-design.`,
    ],
    gaps: [
      `Few reviewed sources directly optimize end-to-end usability for non-technical end users in ${domain}.`,
      `Limited longitudinal field data measuring sustained impact beyond initial proof-of-concept demos.`,
      `Opportunity to differentiate "${idea.title}" with tighter integration around ${tagText}.`,
      `Gap in affordable, turnkey templates or datasets specifically tailored to campus/community deployments.`,
    ],
  };
}

/**
 * Generates AI insights for an idea from its saved sources (with chunking for large source sets).
 */
async function generateIdeaInsights(idea) {
  const sources = idea.savedSources || [];
  if (sources.length === 0) {
    throw new Error('Save at least one research source before generating AI insights.');
  }

  // Serialize sources for prompt construction
  const serializedSources = sources
    .map(
      (s, i) =>
        `[Source ${i + 1}] (${s.sourceType} | ${s.provider || 'unknown'} | ${s.date || 'n/a'})\nTitle: ${s.title}\nLink: ${s.link}\nExcerpt: ${s.description || 'N/A'}`
    )
    .join('\n\n');

  const totalTokens = estimateTokens(serializedSources);
  let digestForSynthesis = serializedSources;

  // Token-limit handling: if source text exceeds ~2600 tokens, chunk and pre-summarize each chunk
  if (totalTokens > 2600) {
    const chunks = chunkText(serializedSources, 2000, 120);
    const chunkNotes = [];

    for (let i = 0; i < chunks.length; i++) {
      const partial = await generateStructuredJSON({
        operation: 'insight_chunk_summary',
        systemPrompt:
          'Compress the provided research sources into concise factual bullets preserving each source title, link, type, key method, and limitations. Return JSON: {"notes": "..."}.',
        userPrompt: `Chunk ${i + 1}/${chunks.length}:\n${chunks[i]}`,
        fallbackFn: () => ({ notes: chunks[i].slice(0, 1800) }),
      });
      chunkNotes.push(partial.data?.notes || chunks[i].slice(0, 1500));
    }

    digestForSynthesis = chunkNotes.join('\n\n');
  }

  const userPrompt = `Idea Title: ${idea.title}
Category: ${idea.category}
Tags: ${(idea.tags || []).join(', ')}
Problem Statement: ${idea.problemStatement}
Expected Impact: ${idea.expectedImpact}

Collected Research Sources (${sources.length}):
${digestForSynthesis}`;

  const result = await generateStructuredJSON({
    operation: 'generate_insights',
    systemPrompt: INSIGHT_SYSTEM_PROMPT,
    userPrompt,
    maxRetries: 2,
    validateFn: (d) =>
      d &&
      Array.isArray(d.summaries) &&
      Array.isArray(d.keyPoints) &&
      Array.isArray(d.trends) &&
      Array.isArray(d.gaps),
    fallbackFn: () => buildFallbackInsights(idea, sources),
  });

  return {
    summaries: result.data.summaries || [],
    keyPoints: result.data.keyPoints || [],
    trends: result.data.trends || [],
    gaps: result.data.gaps || [],
    provider: result.provider,
    model: result.model,
    generatedAt: new Date(),
    isFallback: result.isFallback,
  };
}

module.exports = { INSIGHT_SYSTEM_PROMPT, generateIdeaInsights };
