/**
 * Unified LLM Service (Modules 3, 4, 5, 6 — Supabase Edition)
 * - Supports OpenAI (gpt-4o-mini) and Google Gemini (gemini-2.0-flash)
 * - Graceful heuristic fallback when no API key is configured
 * - JSON extraction and retry loop on malformed output
 * - Token estimation and chunking helpers for long contexts
 * - Logs AI calls to Supabase api_metrics table
 */
const axios = require('axios');
const env = require('../config/env');
const { getSupabase, isSupabaseConfigured } = require('../config/supabase');

function estimateTokens(text = '') {
  return Math.ceil(String(text).length / 4);
}

function chunkText(text, maxTokensPerChunk = 1800, overlapChars = 150) {
  const maxChars = maxTokensPerChunk * 4;
  const input = String(text || '').trim();
  if (!input) return [];
  if (input.length <= maxChars) return [input];

  const chunks = [];
  let start = 0;
  while (start < input.length) {
    let end = Math.min(start + maxChars, input.length);
    if (end < input.length) {
      const breakPoint = Math.max(input.lastIndexOf('\n', end), input.lastIndexOf('. ', end));
      if (breakPoint > start + maxChars * 0.5) end = breakPoint + 1;
    }
    chunks.push(input.slice(start, end).trim());
    if (end >= input.length) break;
    start = Math.max(end - overlapChars, start + 1);
  }
  return chunks;
}

function resolveProvider() {
  if (env.llmProvider === 'mock') return { provider: 'mock', model: 'sparksphere-heuristic-v1' };
  if (env.llmProvider === 'openai' && env.openaiApiKey) {
    return { provider: 'openai', model: env.openaiModel };
  }
  if (env.llmProvider === 'gemini' && env.geminiApiKey) {
    return { provider: 'gemini', model: env.geminiModel };
  }
  if (env.openaiApiKey) return { provider: 'openai', model: env.openaiModel };
  if (env.geminiApiKey) return { provider: 'gemini', model: env.geminiModel };
  return { provider: 'mock', model: 'sparksphere-heuristic-v1' };
}

async function callExternalLLM({ provider, model, systemPrompt, userPrompt, temperature = 0.3 }) {
  if (provider === 'openai') {
    const res = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model,
        temperature,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      },
      {
        headers: {
          Authorization: `Bearer ${env.openaiApiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 45000,
      }
    );
    return res.data?.choices?.[0]?.message?.content || '';
  }

  if (provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.geminiApiKey}`;
    const res = await axios.post(
      url,
      {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature },
      },
      { headers: { 'Content-Type': 'application/json' }, timeout: 45000 }
    );
    return res.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  }

  throw new Error('No external LLM provider configured');
}

function extractJSON(rawText) {
  if (!rawText || typeof rawText !== 'string') throw new Error('Empty LLM response');
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (_err) {
    const firstObj = cleaned.indexOf('{');
    const lastObj = cleaned.lastIndexOf('}');
    if (firstObj !== -1 && lastObj > firstObj) {
      return JSON.parse(cleaned.slice(firstObj, lastObj + 1));
    }
    const firstArr = cleaned.indexOf('[');
    const lastArr = cleaned.lastIndexOf(']');
    if (firstArr !== -1 && lastArr > firstArr) {
      return JSON.parse(cleaned.slice(firstArr, lastArr + 1));
    }
    throw new Error('Response does not contain valid JSON');
  }
}

async function logAICall({ operation, provider, model, promptText, responseText, durationMs, isFallback, errorMessage = '' }) {
  if (!isSupabaseConfigured()) return;
  try {
    await getSupabase().from('api_metrics').insert({
      kind: 'ai_call',
      operation,
      provider,
      model,
      duration_ms: durationMs,
      estimated_tokens: estimateTokens(promptText) + estimateTokens(responseText),
      is_fallback: Boolean(isFallback),
      status_code: errorMessage ? 502 : 200,
      error_message: errorMessage.slice(0, 300),
    });
  } catch (_err) {
    // Non-blocking telemetry
  }
}

async function generateStructuredJSON({
  operation,
  systemPrompt,
  userPrompt,
  temperature = 0.25,
  maxRetries = 2,
  validateFn = null,
  fallbackFn = null,
}) {
  const start = Date.now();
  const { provider, model } = resolveProvider();

  if (provider === 'mock') {
    const data = fallbackFn ? fallbackFn() : {};
    await logAICall({
      operation,
      provider: 'heuristic-fallback',
      model,
      promptText: systemPrompt + userPrompt,
      responseText: JSON.stringify(data),
      durationMs: Date.now() - start,
      isFallback: true,
    });
    return { data, provider: 'heuristic-fallback', model, isFallback: true };
  }

  let currentPrompt = userPrompt;
  let lastError = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const raw = await callExternalLLM({
        provider,
        model,
        systemPrompt,
        userPrompt: currentPrompt,
        temperature: attempt === 0 ? temperature : 0.1,
      });

      const parsed = extractJSON(raw);
      if (validateFn && !validateFn(parsed)) {
        throw new Error('Parsed JSON did not match required schema fields');
      }

      await logAICall({
        operation,
        provider,
        model,
        promptText: systemPrompt + currentPrompt,
        responseText: raw,
        durationMs: Date.now() - start,
        isFallback: false,
      });

      return { data: parsed, provider, model, isFallback: false };
    } catch (err) {
      lastError = err;
      currentPrompt = `${userPrompt}\n\nIMPORTANT: Your previous response could not be parsed (${err.message}). Return ONLY valid raw JSON matching the exact requested schema with no markdown fences or commentary.`;
    }
  }

  console.warn(`[LLM] ${operation} failed after retries (${lastError?.message}). Using fallback.`);
  if (fallbackFn) {
    const data = fallbackFn();
    await logAICall({
      operation,
      provider: `${provider}->fallback`,
      model,
      promptText: systemPrompt + userPrompt,
      responseText: JSON.stringify(data),
      durationMs: Date.now() - start,
      isFallback: true,
      errorMessage: lastError?.message || 'Unknown LLM error',
    });
    return { data, provider: 'heuristic-fallback', model: 'fallback-after-error', isFallback: true };
  }

  throw lastError || new Error('LLM generation failed');
}

module.exports = {
  estimateTokens,
  chunkText,
  resolveProvider,
  extractJSON,
  generateStructuredJSON,
};
