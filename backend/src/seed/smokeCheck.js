/**
 * Offline Smoke Check — verifies backend modules load cleanly and core algorithms work.
 * Run: npm run test:smoke (inside backend/)
 */
const assert = require('assert');
const { chunkText, estimateTokens, extractJSON } = require('../services/llmService');
const { localHashedEmbedding, cosineSimilarity } = require('../services/embeddingService');
const { WEIGHTS } = require('../services/resourceService');
const app = require('../app');

console.log('[Smoke] 1. Express app loaded:', typeof app === 'function');

// 2. Verify JSON extraction handles fenced markdown
const parsed = extractJSON('```json\n{"noveltyScore": 8.2, "ok": true}\n```');
assert.strictEqual(parsed.noveltyScore, 8.2);
console.log('[Smoke] 2. LLM JSON extractor verified.');

// 3. Verify token chunker splits long text cleanly
const longText = 'Sentence about AI research and clean energy systems. '.repeat(200);
const chunks = chunkText(longText, 300, 40);
assert(chunks.length > 1 && estimateTokens(longText) > 300);
console.log(`[Smoke] 3. Token chunker split ${estimateTokens(longText)} est. tokens into ${chunks.length} chunks.`);

// 4. Verify cosine similarity distinguishes similar vs unrelated ideas
const v1 = localHashedEmbedding('Solar energy IoT smart grid forecasting with ESP32 sensors');
const v2 = localHashedEmbedding('Campus rooftop solar generation prediction using IoT meters');
const v3 = localHashedEmbedding('Medieval European pottery restoration techniques in museums');
const simRelated = cosineSimilarity(v1, v2);
const simUnrelated = cosineSimilarity(v1, v3);
assert(simRelated > simUnrelated, 'Related ideas should have higher cosine similarity');
console.log(`[Smoke] 4. Cosine similarity verified (related=${simRelated.toFixed(3)}, unrelated=${simUnrelated.toFixed(3)}).`);

// 5. Verify exact resource weighting sums to 1.0 (40/30/20/10)
const sumWeights = Number((WEIGHTS.relevance + WEIGHTS.cost + WEIGHTS.easeOfUse + WEIGHTS.communitySupport).toFixed(4));
assert.strictEqual(sumWeights, 1.0);
console.log('[Smoke] 5. Resource scoring weights verified:', WEIGHTS);

console.log('[Smoke] ✅ All backend smoke checks passed!');
