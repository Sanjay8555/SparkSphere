/**
 * Multi-Source Exploration Service (Module 3 — Supabase Cache Edition)
 * Fetches arXiv, Semantic Scholar, GitHub Search, and Patents with caching & fallback.
 */
const axios = require('axios');
const { XMLParser } = require('fast-xml-parser');
const env = require('../config/env');
const { getSupabase, isSupabaseConfigured } = require('../config/supabase');
const { generateStructuredJSON } = require('./llmService');

const memoryCache = new Map();
const xmlParser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'will',
  'have', 'has', 'had', 'not', 'but', 'can', 'into', 'our', 'your', 'their', 'about',
  'more', 'using', 'use', 'used', 'which', 'also', 'than', 'then', 'when', 'where',
  'how', 'what', 'who', 'why', 'its', 'such', 'been', 'being', 'over', 'some', 'very',
  'through', 'between', 'across', 'students', 'student', 'platform', 'system', 'project',
  'application', 'build', 'create', 'help', 'based', 'solution', 'problem', 'idea',
]);

function heuristicKeywords({ title = '', description = '', tags = [] }) {
  const tagTerms = (tags || []).map((t) => String(t).trim().toLowerCase()).filter(Boolean);
  const combined = `${title} ${title} ${description}`.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ');
  const counts = new Map();
  for (const word of combined.split(/\s+/)) {
    if (word.length < 3 || STOP_WORDS.has(word) || /^\d+$/.test(word)) continue;
    counts.set(word, (counts.get(word) || 0) + 1);
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([w]) => w);
  return [...new Set([...tagTerms, ...ranked])].slice(0, 7);
}

async function extractKeywords({ title = '', description = '', tags = [] }) {
  const fallback = heuristicKeywords({ title, description, tags });
  const result = await generateStructuredJSON({
    operation: 'extract_keywords',
    systemPrompt:
      'You are a technical research librarian. Extract 5 to 8 concise, searchable keywords or short phrases (1-3 words each) suitable for academic paper, patent, and GitHub repository search. Return ONLY JSON: {"keywords": ["..."]}.',
    userPrompt: `Title: ${title}\nTags: ${(tags || []).join(', ')}\nDescription: ${String(description).slice(0, 1200)}`,
    validateFn: (d) => Array.isArray(d?.keywords) && d.keywords.length >= 3,
    fallbackFn: () => ({ keywords: fallback }),
  });

  const list = (result.data.keywords || fallback)
    .map((k) => String(k).trim())
    .filter(Boolean)
    .slice(0, 8);
  return list.length ? list : fallback;
}

async function getCached(key) {
  const mem = memoryCache.get(key);
  if (mem && mem.expiresAt > Date.now()) return mem.data;
  if (!isSupabaseConfigured()) return null;

  try {
    const { data: entry } = await getSupabase()
      .from('cache_entries')
      .select('data, expires_at')
      .eq('key', key)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();

    if (entry) {
      memoryCache.set(key, { data: entry.data, expiresAt: new Date(entry.expires_at).getTime() });
      return entry.data;
    }
  } catch (_err) {
    // ignore cache errors
  }
  return null;
}

async function setCached(key, data) {
  const ttlMs = env.exploreCacheTtlMinutes * 60 * 1000;
  const expiresAtIso = new Date(Date.now() + ttlMs).toISOString();
  memoryCache.set(key, { data, expiresAt: Date.now() + ttlMs });
  if (!isSupabaseConfigured()) return;

  try {
    await getSupabase()
      .from('cache_entries')
      .upsert({ key, data, expires_at: expiresAtIso }, { onConflict: 'key' });
  } catch (_err) {
    // ignore cache write errors
  }
}

async function fetchArxiv(query, limit = 8) {
  const url = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(query)}&start=0&max_results=${limit}&sortBy=relevance&sortOrder=descending`;
  const res = await axios.get(url, { timeout: 10000 });
  const parsed = xmlParser.parse(res.data);
  const rawEntries = parsed?.feed?.entry;
  const entries = Array.isArray(rawEntries) ? rawEntries : rawEntries ? [rawEntries] : [];
  return entries.map((entry, idx) => {
    const authorsRaw = entry.author;
    const authors = (Array.isArray(authorsRaw) ? authorsRaw : authorsRaw ? [authorsRaw] : [])
      .map((a) => a?.name)
      .filter(Boolean)
      .slice(0, 4);
    const idUrl = String(entry.id || `arxiv-${idx}`);
    return {
      externalId: idUrl,
      title: String(entry.title || 'Untitled paper').replace(/\s+/g, ' ').trim(),
      sourceType: 'paper',
      provider: 'arXiv',
      link: idUrl.replace('http://', 'https://'),
      description: String(entry.summary || '').replace(/\s+/g, ' ').trim().slice(0, 420),
      authors,
      date: entry.published ? String(entry.published).slice(0, 10) : '',
    };
  });
}

async function fetchSemanticScholar(query, limit = 8) {
  const headers = {};
  if (env.semanticScholarApiKey) headers['x-api-key'] = env.semanticScholarApiKey;
  const url = `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(query)}&limit=${limit}&fields=title,abstract,url,year,authors,publicationDate,citationCount,venue`;
  const res = await axios.get(url, { headers, timeout: 10000 });
  return (res.data?.data || []).map((p, idx) => ({
    externalId: p.paperId || `s2-${idx}`,
    title: String(p.title || 'Untitled article').trim(),
    sourceType: 'article',
    provider: 'Semantic Scholar',
    link: p.url || `https://www.semanticscholar.org/paper/${p.paperId}`,
    description: String(p.abstract || 'No abstract available. Click through to view full paper details and citations.')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 420),
    authors: (p.authors || []).map((a) => a.name).filter(Boolean).slice(0, 4),
    date: p.publicationDate || (p.year ? String(p.year) : ''),
    metadata: { citations: p.citationCount || 0, venue: p.venue || '' },
  }));
}

async function fetchGitHub(query, limit = 8) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'SparkSphere-Innovation-Platform',
  };
  if (env.githubToken) headers.Authorization = `Bearer ${env.githubToken}`;
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=${limit}`;
  const res = await axios.get(url, { headers, timeout: 10000 });
  return (res.data?.items || []).map((repo) => ({
    externalId: `gh-${repo.id}`,
    title: repo.full_name,
    sourceType: 'github',
    provider: 'GitHub',
    link: repo.html_url,
    description: String(repo.description || 'Open-source repository matching your innovation keywords.').slice(0, 420),
    authors: repo.owner?.login ? [repo.owner.login] : [],
    date: repo.updated_at ? String(repo.updated_at).slice(0, 10) : '',
    metadata: { stars: repo.stargazers_count || 0, language: repo.language || 'Unknown', forks: repo.forks_count || 0 },
  }));
}

async function fetchPatents(query, keywords = [], limit = 6) {
  if (env.lensApiKey) {
    const res = await axios.post(
      'https://api.lens.org/patent/search',
      {
        query: { match_phrase: { title: query } },
        size: limit,
        include: ['lens_id', 'date_published', 'biblio.invention_title', 'abstract', 'jurisdiction'],
      },
      { headers: { Authorization: `Bearer ${env.lensApiKey}`, 'Content-Type': 'application/json' }, timeout: 10000 }
    );
    const docs = res.data?.data || [];
    if (docs.length > 0) {
      return docs.map((d) => ({
        externalId: `lens-${d.lens_id}`,
        title: d.biblio?.invention_title?.[0]?.text || 'Patent Filing',
        sourceType: 'patent',
        provider: 'Lens.org',
        link: `https://www.lens.org/lens/patent/${d.lens_id}`,
        description: String(d.abstract?.[0]?.text || 'Patent filing returned by Lens.org prior-art search.').slice(0, 420),
        authors: [],
        date: d.date_published || '',
        metadata: { jurisdiction: d.jurisdiction || '' },
      }));
    }
  }

  try {
    const cleanTerm = keywords.slice(0, 2).join(' ') || query;
    const oaRes = await axios.get(
      `https://api.openalex.org/works?search=${encodeURIComponent(`${cleanTerm} patent invention`)}&per-page=${limit}&sort=relevance_score:desc`,
      { timeout: 9000 }
    );
    const works = oaRes.data?.results || [];
    if (works.length > 0) {
      return works.map((w, idx) => ({
        externalId: w.id || `patent-oa-${idx}`,
        title: String(w.title || 'Related Prior-Art Filing').trim(),
        sourceType: 'patent',
        provider: 'Google Patents / OpenAlex',
        link: `https://patents.google.com/?q=${encodeURIComponent(w.title || cleanTerm)}`,
        description: `Prior-art and applied-research reference related to "${cleanTerm}". Open Google Patents link to inspect claims and filing families.`,
        authors: (w.authorships || []).map((a) => a.author?.display_name).filter(Boolean).slice(0, 3),
        date: w.publication_date || (w.publication_year ? String(w.publication_year) : ''),
      }));
    }
  } catch (_err) {
    // Fall through to Google Patents search links
  }

  const termGroups = keywords.slice(0, Math.min(4, keywords.length));
  if (!termGroups.length) termGroups.push(query);
  return termGroups.map((kw, i) => ({
    externalId: `gp-search-${encodeURIComponent(kw)}-${i}`,
    title: `Google Patents Prior-Art Search: "${kw}"`,
    sourceType: 'patent',
    provider: 'Google Patents',
    link: `https://patents.google.com/?q=${encodeURIComponent(`${kw} ${query}`)}`,
    description: `Explore granted patents and published applications covering "${kw}". Set LENS_API_KEY in backend/.env for inline Lens.org abstracts.`,
    authors: [],
    date: new Date().toISOString().slice(0, 10),
  }));
}

/**
 * Fetch IEEE papers.
 * Uses official IEEE Xplore API when IEEE_API_KEY is configured in backend/.env.
 * Otherwise uses Crossref API filtered strictly to member:263 (official IEEE publisher)
 * — free, no API key required, returns real IEEE DOIs, titles, authors, and venues.
 */
async function fetchIEEE(query, limit = 8) {
  if (env.ieeeApiKey) {
    const url = `https://ieeexploreapi.ieee.org/api/v1/search/articles?querytext=${encodeURIComponent(query)}&max_records=${limit}&sort_order=desc&sort_field=publication_year&apikey=${encodeURIComponent(env.ieeeApiKey)}`;
    const res = await axios.get(url, { timeout: 10000 });
    const articles = res.data?.articles || [];
    if (articles.length > 0) {
      return articles.map((a, idx) => ({
        externalId: `ieee-${a.article_number || a.doi || idx}`,
        title: String(a.title || 'Untitled IEEE Paper').trim(),
        sourceType: 'ieee',
        provider: 'IEEE Xplore',
        link: a.html_url || (a.doi ? `https://doi.org/${a.doi}` : `https://ieeexplore.ieee.org/search/searchresult.jsp?queryText=${encodeURIComponent(query)}`),
        description: String(a.abstract || `Published in ${a.publication_title || 'IEEE'}. Open link to inspect full paper details.`).replace(/\s+/g, ' ').trim().slice(0, 420),
        authors: (a.authors?.authors || []).map((au) => au.full_name).filter(Boolean).slice(0, 4),
        date: a.publication_date || (a.publication_year ? String(a.publication_year) : ''),
        metadata: {
          doi: a.doi || '',
          venue: a.publication_title || 'IEEE',
          citations: a.citing_paper_count || 0,
        },
      }));
    }
  }

  // Free public Crossref API filtered to IEEE publisher (member:263)
  const url = `https://api.crossref.org/works?query=${encodeURIComponent(query)}&filter=member:263&rows=${limit}&sort=relevance`;
  const res = await axios.get(url, {
    headers: { 'User-Agent': 'SparkSphere-Innovation-Platform/1.0' },
    timeout: 10000,
  });
  const items = res.data?.message?.items || [];

  return items.map((item, idx) => {
    const title = Array.isArray(item.title) ? item.title[0] : item.title || 'Untitled IEEE Paper';
    const venue = Array.isArray(item['container-title']) ? item['container-title'][0] : 'IEEE';
    const rawAbstract = item.abstract ? String(item.abstract).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '';
    const authors = (item.author || [])
      .map((a) => [a.given, a.family].filter(Boolean).join(' '))
      .filter(Boolean)
      .slice(0, 4);
    const dateParts = item.published?.['date-parts']?.[0] || item.issued?.['date-parts']?.[0] || [];
    const date = dateParts.length
      ? dateParts.map((n, i) => (i === 0 ? String(n) : String(n).padStart(2, '0'))).join('-')
      : '';
    const doi = item.DOI || '';

    return {
      externalId: `ieee-${doi || idx}`,
      title: String(title).trim(),
      sourceType: 'ieee',
      provider: 'IEEE (Crossref)',
      link: item.URL || (doi ? `https://doi.org/${doi}` : `https://ieeexplore.ieee.org/search/searchresult.jsp?queryText=${encodeURIComponent(title)}`),
      description: (
        rawAbstract ||
        `Published in ${venue || 'IEEE'}${doi ? ` (DOI: ${doi})` : ''}. Open link to view full IEEE publication details and citations.`
      ).slice(0, 420),
      authors,
      date,
      metadata: {
        doi,
        venue,
        citations: item['is-referenced-by-count'] || 0,
      },
    };
  });
}

async function exploreSources({ query = '', title = '', description = '', tags = [], type = 'all', page = 1, limit = 12, skipCache = false }) {
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(4, parseInt(limit, 10) || 12));

  const keywords =
    title || description || (tags && tags.length)
      ? await extractKeywords({ title: title || query, description, tags })
      : heuristicKeywords({ title: query, description: '', tags: [] });

  const searchPhrase = (query && query.trim()) || keywords.slice(0, 4).join(' ');
  const cacheKey = `explore:v2:${searchPhrase.toLowerCase().slice(0, 120)}`;

  let aggregated = skipCache ? null : await getCached(cacheKey);
  const fromCache = Boolean(aggregated);

  if (!aggregated) {
    const shortQuery = keywords.slice(0, 3).join(' ') || searchPhrase;
    const [arxivRes, ieeeRes, s2Res, ghRes, patentRes] = await Promise.allSettled([
      fetchArxiv(shortQuery, 8),
      fetchIEEE(shortQuery, 8),
      fetchSemanticScholar(shortQuery, 8),
      fetchGitHub(shortQuery, 8),
      fetchPatents(shortQuery, keywords, 6),
    ]);

    const sourceStatus = {
      arxiv: arxivRes.status === 'fulfilled' ? { ok: true, count: arxivRes.value.length } : { ok: false, error: arxivRes.reason?.message || 'Unavailable' },
      ieee: ieeeRes.status === 'fulfilled' ? { ok: true, count: ieeeRes.value.length } : { ok: false, error: ieeeRes.reason?.message || 'Unavailable' },
      semanticScholar: s2Res.status === 'fulfilled' ? { ok: true, count: s2Res.value.length } : { ok: false, error: s2Res.reason?.message || 'Unavailable' },
      github: ghRes.status === 'fulfilled' ? { ok: true, count: ghRes.value.length } : { ok: false, error: ghRes.reason?.message || 'Unavailable' },
      patents: patentRes.status === 'fulfilled' ? { ok: true, count: patentRes.value.length } : { ok: false, error: patentRes.reason?.message || 'Unavailable' },
    };

    const items = [
      ...(arxivRes.status === 'fulfilled' ? arxivRes.value : []),
      ...(ieeeRes.status === 'fulfilled' ? ieeeRes.value : []),
      ...(s2Res.status === 'fulfilled' ? s2Res.value : []),
      ...(ghRes.status === 'fulfilled' ? ghRes.value : []),
      ...(patentRes.status === 'fulfilled' ? patentRes.value : []),
    ];

    aggregated = { keywords, searchPhrase, items, sourceStatus, fetchedAt: new Date().toISOString() };
    if (items.length > 0) await setCached(cacheKey, aggregated);
  }

  const filtered = type && type !== 'all' ? aggregated.items.filter((i) => i.sourceType === type) : aggregated.items;
  const counts = {
    all: aggregated.items.length,
    paper: aggregated.items.filter((i) => i.sourceType === 'paper').length,
    ieee: aggregated.items.filter((i) => i.sourceType === 'ieee').length,
    article: aggregated.items.filter((i) => i.sourceType === 'article').length,
    patent: aggregated.items.filter((i) => i.sourceType === 'patent').length,
    github: aggregated.items.filter((i) => i.sourceType === 'github').length,
  };

  const total = filtered.length;
  const startIdx = (safePage - 1) * safeLimit;
  return {
    keywords: aggregated.keywords,
    searchPhrase: aggregated.searchPhrase,
    sourceStatus: aggregated.sourceStatus,
    counts,
    fromCache,
    fetchedAt: aggregated.fetchedAt,
    pagination: { page: safePage, limit: safeLimit, total, pages: Math.max(1, Math.ceil(total / safeLimit)) },
    results: filtered.slice(startIdx, startIdx + safeLimit),
  };
}

module.exports = { extractKeywords, exploreSources };
