/**
 * Multi-Source Exploration Controller (Module 3 — Supabase Edition)
 */
const { getSupabase } = require('../config/supabase');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { exploreSources, extractKeywords } = require('../services/explorerService');

const searchSources = asyncHandler(async (req, res) => {
  const { query, title, description, tags, type = 'all', page = 1, limit = 12, refresh } = req.query;
  const parsedTags =
    typeof tags === 'string'
      ? tags.split(',').map((t) => t.trim()).filter(Boolean)
      : Array.isArray(tags)
      ? tags
      : [];

  if (!query && !title && !description && parsedTags.length === 0) {
    throw new AppError('Please provide a search query or idea context', 400);
  }

  const data = await exploreSources({
    query,
    title,
    description,
    tags: parsedTags,
    type,
    page,
    limit,
    skipCache: refresh === 'true',
  });

  res.json({ success: true, ...data });
});

const exploreForIdea = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const { data: idea } = await sb
    .from('ideas')
    .select('id, title, description, tags')
    .eq('id', req.params.ideaId)
    .eq('is_removed', false)
    .maybeSingle();

  if (!idea) throw new AppError('Idea not found', 404);

  const { type = 'all', page = 1, limit = 12, refresh, query } = req.query;
  const data = await exploreSources({
    query: query || '',
    title: idea.title,
    description: idea.description,
    tags: idea.tags || [],
    type,
    page,
    limit,
    skipCache: refresh === 'true',
  });

  if (data.keywords?.length) {
    await sb.from('ideas').update({ extracted_keywords: data.keywords }).eq('id', idea.id);
  }

  res.json({ success: true, ...data });
});

const getKeywords = asyncHandler(async (req, res) => {
  const { title = '', description = '', tags = [] } = req.body;
  const keywords = await extractKeywords({ title, description, tags });
  res.json({ success: true, keywords });
});

module.exports = { searchSources, exploreForIdea, getKeywords };
