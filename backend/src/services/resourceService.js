/**
 * Resource Optimization Service (Module 6)
 * Recommends tools, technologies, datasets, cloud tiers, and low-cost student resources.
 * Exact Weighted Scoring Formula:
 *   totalScore = (relevance * 0.40) + (cost * 0.30) + (easeOfUse * 0.20) + (communitySupport * 0.10)
 * Uses LLM to generate tailored justifications for each top-ranked recommendation.
 */
const { generateStructuredJSON } = require('./llmService');

const WEIGHTS = {
  relevance: 0.4,
  cost: 0.3,
  easeOfUse: 0.2,
  communitySupport: 0.1,
};

// Curated catalog of real, student-friendly tools, frameworks, datasets, and services
const RESOURCE_CATALOG = [
  { name: 'React + Vite', type: 'Framework', costTier: 'free', estimatedCostUsd: 0, link: 'https://vite.dev', domains: ['all', 'web', 'edtech', 'fintech', 'healthtech', 'ai', 'social'], easeOfUse: 92, communitySupport: 98, keywords: ['react', 'web', 'dashboard', 'ui', 'frontend', 'portal', 'app'] },
  { name: 'Node.js + Express', type: 'Framework', costTier: 'free', estimatedCostUsd: 0, link: 'https://expressjs.com', domains: ['all', 'web', 'fintech', 'edtech', 'iot', 'cybersecurity'], easeOfUse: 90, communitySupport: 96, keywords: ['api', 'backend', 'server', 'rest', 'realtime', 'socket'] },
  { name: 'MongoDB Atlas (M0 Free Tier)', type: 'Database', costTier: 'freemium', estimatedCostUsd: 0, link: 'https://www.mongodb.com/atlas', domains: ['all', 'web', 'ai', 'edtech', 'healthtech', 'fintech', 'iot'], easeOfUse: 91, communitySupport: 94, keywords: ['database', 'nosql', 'storage', 'cloud', 'json', 'vector'] },
  { name: 'Hugging Face Hub & Transformers', type: 'AI Platform', costTier: 'free', estimatedCostUsd: 0, link: 'https://huggingface.co', domains: ['ai', 'data', 'healthtech', 'edtech', 'robotics'], easeOfUse: 85, communitySupport: 97, keywords: ['nlp', 'llm', 'transformer', 'model', 'ml', 'ai', 'classification', 'embedding'] },
  { name: 'PyTorch', type: 'Framework', costTier: 'free', estimatedCostUsd: 0, link: 'https://pytorch.org', domains: ['ai', 'robotics', 'healthtech', 'data', 'ar'], easeOfUse: 80, communitySupport: 98, keywords: ['deep learning', 'neural', 'vision', 'cnn', 'ml', 'training', 'ai'] },
  { name: 'Google Colab', type: 'Cloud Compute', costTier: 'freemium', estimatedCostUsd: 0, link: 'https://colab.research.google.com', domains: ['ai', 'data', 'healthtech', 'edtech', 'cleantech'], easeOfUse: 95, communitySupport: 95, keywords: ['gpu', 'notebook', 'python', 'ml', 'experiment', 'training'] },
  { name: 'Kaggle Datasets', type: 'Dataset', costTier: 'free', estimatedCostUsd: 0, link: 'https://www.kaggle.com/datasets', domains: ['ai', 'data', 'healthtech', 'fintech', 'cleantech', 'social'], easeOfUse: 93, communitySupport: 96, keywords: ['dataset', 'csv', 'benchmark', 'training', 'data', 'analytics'] },
  { name: 'UCI Machine Learning Repository', type: 'Dataset', costTier: 'free', estimatedCostUsd: 0, link: 'https://archive.ics.uci.edu', domains: ['ai', 'data', 'healthtech', 'cleantech'], easeOfUse: 86, communitySupport: 88, keywords: ['dataset', 'research', 'tabular', 'classification', 'regression'] },
  { name: 'FastAPI (Python)', type: 'Framework', costTier: 'free', estimatedCostUsd: 0, link: 'https://fastapi.tiangolo.com', domains: ['ai', 'data', 'healthtech', 'fintech', 'iot'], easeOfUse: 91, communitySupport: 93, keywords: ['python', 'api', 'ml', 'microservice', 'inference', 'rest'] },
  { name: 'PostgreSQL + pgvector', type: 'Database', costTier: 'free', estimatedCostUsd: 0, link: 'https://github.com/pgvector/pgvector', domains: ['ai', 'fintech', 'web', 'data', 'cybersecurity'], easeOfUse: 80, communitySupport: 92, keywords: ['sql', 'vector', 'embedding', 'search', 'finance', 'ledger'] },
  { name: 'Supabase', type: 'Backend Platform', costTier: 'freemium', estimatedCostUsd: 0, link: 'https://supabase.com', domains: ['web', 'edtech', 'social', 'fintech', 'healthtech'], easeOfUse: 93, communitySupport: 91, keywords: ['auth', 'postgres', 'storage', 'realtime', 'mvp', 'rapid'] },
  { name: 'OpenAI API (gpt-4o-mini)', type: 'AI API', costTier: 'paid', estimatedCostUsd: 20, link: 'https://platform.openai.com', domains: ['ai', 'edtech', 'healthtech', 'fintech', 'social', 'web'], easeOfUse: 95, communitySupport: 97, keywords: ['llm', 'gpt', 'chatbot', 'summarize', 'ai', 'assistant', 'nlp'] },
  { name: 'Google Gemini API (Free/Paid)', type: 'AI API', costTier: 'freemium', estimatedCostUsd: 0, link: 'https://ai.google.dev', domains: ['ai', 'edtech', 'healthtech', 'data', 'ar', 'web'], easeOfUse: 93, communitySupport: 92, keywords: ['gemini', 'llm', 'multimodal', 'vision', 'ai', 'summarization'] },
  { name: 'MQTT + Mosquitto Broker', type: 'IoT Protocol', costTier: 'free', estimatedCostUsd: 0, link: 'https://mosquitto.org', domains: ['iot', 'cleantech', 'robotics'], easeOfUse: 82, communitySupport: 90, keywords: ['iot', 'sensor', 'mqtt', 'telemetry', 'edge', 'esp32', 'smart'] },
  { name: 'Arduino / ESP32 DevKit', type: 'Hardware', costTier: 'paid', estimatedCostUsd: 18, link: 'https://www.espressif.com', domains: ['iot', 'cleantech', 'robotics', 'healthtech'], easeOfUse: 86, communitySupport: 95, keywords: ['iot', 'hardware', 'sensor', 'microcontroller', 'wifi', 'ble', 'embedded'] },
  { name: 'Raspberry Pi 5 Starter Kit', type: 'Hardware', costTier: 'paid', estimatedCostUsd: 85, link: 'https://www.raspberrypi.com', domains: ['iot', 'robotics', 'cleantech', 'ai'], easeOfUse: 84, communitySupport: 97, keywords: ['edge', 'robotics', 'camera', 'sensor', 'linux', 'gateway'] },
  { name: 'ROS 2 (Robot Operating System)', type: 'Framework', costTier: 'free', estimatedCostUsd: 0, link: 'https://docs.ros.org', domains: ['robotics', 'iot', 'ar'], easeOfUse: 68, communitySupport: 91, keywords: ['robot', 'navigation', 'slam', 'lidar', 'actuator', 'automation'] },
  { name: 'OWASP ZAP', type: 'Security Tool', costTier: 'free', estimatedCostUsd: 0, link: 'https://www.zaproxy.org', domains: ['cybersecurity', 'web', 'fintech'], easeOfUse: 81, communitySupport: 90, keywords: ['security', 'vulnerability', 'pentest', 'owasp', 'scan', 'cyber'] },
  { name: 'Wireshark', type: 'Security Tool', costTier: 'free', estimatedCostUsd: 0, link: 'https://www.wireshark.org', domains: ['cybersecurity', 'iot'], easeOfUse: 78, communitySupport: 94, keywords: ['network', 'packet', 'traffic', 'intrusion', 'anomaly', 'cyber'] },
  { name: 'OpenStreetMap & Overpass API', type: 'Dataset', costTier: 'free', estimatedCostUsd: 0, link: 'https://www.openstreetmap.org', domains: ['cleantech', 'iot', 'social', 'data', 'web'], easeOfUse: 85, communitySupport: 93, keywords: ['map', 'geo', 'location', 'routing', 'city', 'transit', 'climate'] },
  { name: 'NASA Earthdata / OpenWeather', type: 'Dataset', costTier: 'freemium', estimatedCostUsd: 0, link: 'https://earthdata.nasa.gov', domains: ['cleantech', 'iot', 'data', 'social'], easeOfUse: 83, communitySupport: 89, keywords: ['weather', 'solar', 'climate', 'satellite', 'energy', 'carbon', 'crop'] },
  { name: 'PhysioNet Clinical Datasets', type: 'Dataset', costTier: 'free', estimatedCostUsd: 0, link: 'https://physionet.org', domains: ['healthtech', 'ai', 'data'], easeOfUse: 77, communitySupport: 87, keywords: ['medical', 'ecg', 'health', 'patient', 'clinical', 'wearable', 'diagnosis'] },
  { name: 'FHIR Sandbox (HAPI FHIR)', type: 'API / Standard', costTier: 'free', estimatedCostUsd: 0, link: 'https://hapifhir.io', domains: ['healthtech', 'web'], easeOfUse: 76, communitySupport: 86, keywords: ['ehr', 'health', 'hospital', 'interop', 'medical', 'clinical'] },
  { name: 'Stripe Test Mode & API', type: 'FinTech API', costTier: 'freemium', estimatedCostUsd: 0, link: 'https://stripe.com/docs', domains: ['fintech', 'web', 'social'], easeOfUse: 94, communitySupport: 97, keywords: ['payment', 'billing', 'wallet', 'transaction', 'invoice', 'finance'] },
  { name: 'Plaid Sandbox API', type: 'FinTech API', costTier: 'freemium', estimatedCostUsd: 0, link: 'https://plaid.com/docs', domains: ['fintech', 'data'], easeOfUse: 86, communitySupport: 89, keywords: ['bank', 'budget', 'expense', 'credit', 'finance', 'ledger'] },
  { name: 'Unity / WebXR (A-Frame)', type: 'AR/VR Engine', costTier: 'freemium', estimatedCostUsd: 0, link: 'https://aframe.io', domains: ['ar', 'edtech', 'robotics'], easeOfUse: 82, communitySupport: 92, keywords: ['vr', 'ar', '3d', 'spatial', 'simulation', 'immersive', 'metaverse'] },
  { name: 'Vercel / Render (Student Hosting)', type: 'Cloud Hosting', costTier: 'freemium', estimatedCostUsd: 0, link: 'https://render.com', domains: ['all', 'web', 'ai', 'edtech', 'fintech', 'social'], easeOfUse: 96, communitySupport: 93, keywords: ['deploy', 'hosting', 'ci', 'cloud', 'demo', 'mvp'] },
  { name: 'Docker & GitHub Actions', type: 'DevOps Tool', costTier: 'free', estimatedCostUsd: 0, link: 'https://docs.docker.com', domains: ['all', 'web', 'ai', 'cybersecurity', 'cloud'], easeOfUse: 82, communitySupport: 97, keywords: ['container', 'devops', 'ci/cd', 'pipeline', 'reproducible', 'deploy'] },
  { name: 'Figma Education Plan', type: 'Design Tool', costTier: 'free', estimatedCostUsd: 0, link: 'https://www.figma.com/education', domains: ['all', 'web', 'edtech', 'healthtech', 'fintech', 'social'], easeOfUse: 95, communitySupport: 96, keywords: ['ui', 'ux', 'wireframe', 'prototype', 'design', 'student'] },
  { name: 'GitHub Student Developer Pack', type: 'Resource Bundle', costTier: 'free', estimatedCostUsd: 0, link: 'https://education.github.com/pack', domains: ['all', 'web', 'ai', 'cybersecurity', 'data', 'iot'], easeOfUse: 96, communitySupport: 98, keywords: ['student', 'credits', 'domain', 'cloud', 'free', 'copilot'] },
  { name: 'AWS Activate / GCP Student Credits', type: 'Cloud Compute', costTier: 'paid', estimatedCostUsd: 50, link: 'https://cloud.google.com/edu', domains: ['ai', 'data', 'iot', 'cybersecurity', 'fintech', 'web'], easeOfUse: 79, communitySupport: 96, keywords: ['cloud', 'scalable', 'lambda', 'kubernetes', 'gpu', 'production'] },
];

/** Maps verbose category names to compact catalog domain tokens. */
function mapCategoryToDomain(category = '') {
  const c = category.toLowerCase();
  if (c.includes('ai') || c.includes('machine')) return 'ai';
  if (c.includes('health')) return 'healthtech';
  if (c.includes('edtech') || c.includes('edu')) return 'edtech';
  if (c.includes('fin')) return 'fintech';
  if (c.includes('clean') || c.includes('sustain')) return 'cleantech';
  if (c.includes('iot') || c.includes('smart')) return 'iot';
  if (c.includes('cyber')) return 'cybersecurity';
  if (c.includes('robot')) return 'robotics';
  if (c.includes('data')) return 'data';
  if (c.includes('ar') || c.includes('vr')) return 'ar';
  if (c.includes('social')) return 'social';
  return 'web';
}

/** Calculates 0-100 cost efficiency score factoring in declared student budget. */
function scoreCost(resource, maxBudgetUsd) {
  if (resource.costTier === 'free') return 100;
  if (resource.costTier === 'freemium') return resource.estimatedCostUsd === 0 ? 92 : 82;
  if (maxBudgetUsd === null || maxBudgetUsd === undefined) return 55;
  if (maxBudgetUsd === 0) return 20;
  if (resource.estimatedCostUsd <= maxBudgetUsd * 0.25) return 75;
  if (resource.estimatedCostUsd <= maxBudgetUsd * 0.6) return 60;
  if (resource.estimatedCostUsd <= maxBudgetUsd) return 45;
  return 18;
}

/** Calculates 0-100 relevance score using domain match, keyword hits, and team size fit. */
function scoreRelevance(resource, ideaText, domainKey, teamSize) {
  let score = 42; // Baseline utility
  if (resource.domains.includes('all')) score += 16;
  if (resource.domains.includes(domainKey)) score += 28;

  let kwHits = 0;
  for (const kw of resource.keywords) {
    if (ideaText.includes(kw)) kwHits += 1;
  }
  score += Math.min(26, kwHits * 8);

  // Small student teams get a slight bump for lightweight / low-ops tools
  if (teamSize <= 2 && resource.easeOfUse >= 90) score += 4;
  return Math.min(100, Math.max(20, score));
}

/**
 * Runs weighted scoring (40/30/20/10), applies budget filter, and asks LLM to justify each pick.
 */
async function optimizeResources(idea, options = {}) {
  const teamSize = Number(options.teamSize || idea.teamSize || 2);
  const budgetFilter = (options.budgetFilter || 'all').toLowerCase();
  const maxBudgetUsd =
    options.maxBudgetUsd !== undefined && options.maxBudgetUsd !== null && options.maxBudgetUsd !== ''
      ? Number(options.maxBudgetUsd)
      : idea.budgetUsd ?? null;

  const domainKey = mapCategoryToDomain(idea.category);
  const ideaText = [
    idea.title,
    idea.description,
    idea.problemStatement,
    idea.expectedImpact,
    (idea.tags || []).join(' '),
  ]
    .join(' ')
    .toLowerCase();

  // Filter catalog by budget tier if requested
  const candidates = RESOURCE_CATALOG.filter((res) => {
    if (budgetFilter === 'free') return res.costTier === 'free';
    if (budgetFilter === 'freemium') return res.costTier === 'free' || res.costTier === 'freemium';
    if (budgetFilter === 'paid') return res.costTier === 'paid';
    return true;
  });

  // Compute exact weighted score (Relevance 40%, Cost 30%, Ease 20%, Community 10%)
  const ranked = candidates
    .map((res) => {
      const relevance = scoreRelevance(res, ideaText, domainKey, teamSize);
      const cost = scoreCost(res, maxBudgetUsd);
      const easeOfUse = res.easeOfUse;
      const communitySupport = res.communitySupport;

      const totalScore = Number(
        (
          relevance * WEIGHTS.relevance +
          cost * WEIGHTS.cost +
          easeOfUse * WEIGHTS.easeOfUse +
          communitySupport * WEIGHTS.communitySupport
        ).toFixed(1)
      );

      return {
        name: res.name,
        type: res.type,
        costTier: res.costTier,
        estimatedCostUsd: res.estimatedCostUsd,
        link: res.link,
        score: totalScore,
        breakdown: { relevance, cost, easeOfUse, communitySupport },
        reason: `${res.type} with strong ${domainKey.toUpperCase()} fit (${relevance}% relevance), ${res.costTier} pricing (${cost}% cost score), and mature community docs.`,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  // Use LLM to generate tailored one-line justification per ranked option
  const llmResult = await generateStructuredJSON({
    operation: 'resource_justification',
    systemPrompt:
      'You are a startup technical advisor helping student teams pick low-cost tools. For each ranked resource below, write one concise, specific sentence justifying why it fits this innovation idea (mention relevance, cost, or team size). Return ONLY JSON: {"reasons": {"Exact Resource Name": "Justification sentence."}}',
    userPrompt: `Idea: ${idea.title} (${idea.category})
Description: ${String(idea.description).slice(0, 800)}
Team Size: ${teamSize}, Max Budget: $${maxBudgetUsd ?? 'flexible'}, Budget Filter: ${budgetFilter}
Top Ranked Resources:
${ranked.map((r) => `- ${r.name} (${r.type}, ${r.costTier}, Score: ${r.score})`).join('\n')}`,
    validateFn: (d) => d && typeof d.reasons === 'object',
    fallbackFn: () => {
      const reasons = {};
      for (const r of ranked) {
        reasons[r.name] = `Ranked #${ranked.indexOf(r) + 1} (${r.score}/100): Ideal ${r.type.toLowerCase()} for a ${teamSize}-person ${idea.category} team — ${r.costTier} tier keeps costs low while offering ${r.breakdown.easeOfUse}% ease-of-use and strong docs.`;
      }
      return { reasons };
    },
  });

  const items = ranked.map((item) => ({
    ...item,
    reason: llmResult.data?.reasons?.[item.name] || item.reason,
  }));

  return {
    items,
    weights: WEIGHTS,
    teamSize,
    budgetFilter,
    maxBudgetUsd,
    generatedAt: new Date(),
    isFallback: llmResult.isFallback,
  };
}

module.exports = { WEIGHTS, optimizeResources };
