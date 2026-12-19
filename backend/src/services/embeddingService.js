/**
 * Embedding & Cosine Similarity Service (Module 5: Idea Evaluation)
 * Uses OpenAI or Gemini embeddings when configured, and falls back to a
 * deterministic 256-dim feature-hashed TF vector so similarity search always works.
 */
const axios = require('axios');
const env = require('../config/env');

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'will',
  'have', 'has', 'had', 'not', 'but', 'can', 'into', 'our', 'your', 'their', 'about',
  'more', 'using', 'use', 'used', 'which', 'also', 'than', 'then', 'when', 'where',
  'how', 'what', 'who', 'why', 'its', 'such', 'been', 'being', 'over', 'some', 'very',
  'through', 'between', 'across', 'per', 'via', 'all', 'any', 'both', 'each', 'few',
]);

/** Fast deterministic string hash (FNV-1a 32-bit). */
function hashToken(token) {
  let hash = 2166136261;
  for (let i = 0; i < token.length; i++) {
    hash ^= token.charCodeAt(i);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return Math.abs(hash >>> 0);
}

/**
 * Fallback embedding generator using feature hashing over unigrams + bigrams.
 * Returns an L2-normalized 256-dimensional vector.
 */
function localHashedEmbedding(text, dimensions = 256) {
  const vec = new Array(dimensions).fill(0);
  const tokens = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP_WORDS.has(t));

  if (tokens.length === 0) return vec;

  // Unigrams with weight 1.0
  for (const token of tokens) {
    const idx = hashToken(token) % dimensions;
    const sign = hashToken(`sign:${token}`) % 2 === 0 ? 1 : -1;
    vec[idx] += sign * 1.0;
  }

  // Bigrams with weight 0.6 to capture phrases like "machine learning" or "solar grid"
  for (let i = 0; i < tokens.length - 1; i++) {
    const bg = `${tokens[i]}_${tokens[i + 1]}`;
    const idx = hashToken(bg) % dimensions;
    const sign = hashToken(`sign:${bg}`) % 2 === 0 ? 1 : -1;
    vec[idx] += sign * 0.6;
  }

  // L2 normalize so cosine similarity is simply the dot product
  const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0));
  return norm > 0 ? vec.map((v) => Number((v / norm).toFixed(6))) : vec;
}

/** Generates a text embedding vector using live API or deterministic fallback. */
async function generateEmbedding(text) {
  const input = String(text || '').slice(0, 6000);
  if (!input.trim()) return localHashedEmbedding('');

  try {
    if (env.openaiApiKey && env.llmProvider !== 'mock' && env.llmProvider !== 'gemini') {
      const res = await axios.post(
        'https://api.openai.com/v1/embeddings',
        { model: env.openaiEmbeddingModel, input },
        { headers: { Authorization: `Bearer ${env.openaiApiKey}` }, timeout: 15000 }
      );
      const emb = res.data?.data?.[0]?.embedding;
      if (Array.isArray(emb) && emb.length > 0) return emb;
    }

    if (env.geminiApiKey && env.llmProvider !== 'mock') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.geminiEmbeddingModel}:embedContent?key=${env.geminiApiKey}`;
      const res = await axios.post(
        url,
        { content: { parts: [{ text: input }] } },
        { timeout: 15000 }
      );
      const emb = res.data?.embedding?.values;
      if (Array.isArray(emb) && emb.length > 0) return emb;
    }
  } catch (err) {
    console.warn('[Embedding] Live embedding failed, using local vector:', err.message);
  }

  return localHashedEmbedding(input);
}

/** Computes cosine similarity between two numeric vectors (returns 0..1). */
function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecB.length === 0) {
    return 0;
  }
  // If dimensions differ (e.g. mixed live vs fallback vectors), return 0 safely
  if (vecA.length !== vecB.length) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return Math.max(0, Math.min(1, dot / denom));
}

function buildIdeaEmbeddingText(idea) {
  return [
    idea.title,
    idea.category,
    (idea.tags || []).join(' '),
    idea.problemStatement,
    idea.description,
    idea.expectedImpact,
  ]
    .filter(Boolean)
    .join('. ');
}

module.exports = {
  localHashedEmbedding,
  generateEmbedding,
  cosineSimilarity,
  buildIdeaEmbeddingText,
};
