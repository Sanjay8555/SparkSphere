/**
 * Reusable Multi-Source Exploration Panel (Module 3)
 * Tabs: All, Papers (arXiv), Articles (Semantic Scholar), Patents (Lens/Google Patents), GitHub.
 * Supports keyword extraction display, caching indicator, per-source status fallback, pagination, and "Save to idea".
 */
import { useState, useEffect, useCallback } from 'react';
import {
  Search,
  RefreshCw,
  ExternalLink,
  BookmarkPlus,
  BookmarkCheck,
  FileText,
  BookOpen,
  Scale,
  Github,
  AlertCircle,
  Cpu,
  Database,
  Sparkles,
} from 'lucide-react';
import api from '../api/client';
import { useSocket } from '../context/SocketContext';
import { LoadingState, EmptyState } from './UI';

const TABS = [
  { key: 'all', label: 'All Sources' },
  { key: 'paper', label: 'arXiv Papers', icon: FileText },
  { key: 'ieee', label: 'IEEE Papers', icon: Cpu },
  { key: 'article', label: 'Articles & Guides', icon: BookOpen },
  { key: 'patent', label: 'Patents', icon: Scale },
  { key: 'github', label: 'GitHub', icon: Github },
  { key: 'dataset', label: 'Datasets', icon: Database },
  { key: 'model', label: 'AI Models', icon: Sparkles },
];

const SUGGESTED_TOPICS = [
  'solar energy iot',
  'healthcare triage ai',
  'smart agriculture sensors',
  'phishing detection cybersecurity',
  'adaptive learning edtech',
  'fraud detection fintech',
  'water leak detection',
  'medical image segmentation',
];

export default function IdeaExplorerPanel({
  ideaId = null,
  savedLinks = [],
  onSourceSaved = null,
  availableIdeas = [],
  initialQuery = '',
}) {
  const { showToast } = useSocket();
  const [query, setQuery] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState('all');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [targetIdeaId, setTargetIdeaId] = useState(ideaId || availableIdeas[0]?._id || '');
  const [savingId, setSavingId] = useState('');
  const [localSaved, setLocalSaved] = useState(() => new Set(savedLinks));

  useEffect(() => {
    setLocalSaved(new Set(savedLinks));
  }, [savedLinks]);

  useEffect(() => {
    if (!ideaId && !targetIdeaId && availableIdeas.length > 0) {
      setTargetIdeaId(availableIdeas[0]._id);
    }
  }, [ideaId, targetIdeaId, availableIdeas]);

  const runSearch = useCallback(
    async (opts = {}) => {
      const tab = opts.type ?? activeTab;
      const pg = opts.page ?? page;
      const q = opts.query ?? query;
      const refresh = opts.refresh ?? false;

      if (!ideaId && !q.trim()) return;
      setLoading(true);
      setError('');
      try {
        const url = ideaId ? `/explore/idea/${ideaId}` : '/explore/search';
        const params = {
          type: tab,
          page: pg,
          limit: 12,
          ...(q.trim() ? { query: q.trim() } : {}),
          ...(refresh ? { refresh: 'true' } : {}),
        };
        const res = await api.get(url, { params });
        setData(res.data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [ideaId, activeTab, page, query]
  );

  // Auto-load exploration for an idea when mounted inside IdeaDetailPage
  useEffect(() => {
    if (ideaId) {
      runSearch({ page: 1, type: 'all' });
    }
  }, [ideaId]);

  const handleSave = async (item) => {
    const saveTo = ideaId || targetIdeaId;
    if (!saveTo) {
      return showToast('Please select an idea to save this source to.', 'error');
    }
    setSavingId(item.externalId);
    try {
      const { data: res } = await api.post(`/ideas/${saveTo}/sources`, item);
      setLocalSaved((prev) => new Set([...prev, item.link, item.externalId]));
      showToast('Source saved to idea!', 'success');
      if (onSourceSaved) onSourceSaved(res.savedSources);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingId('');
    }
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setPage(1);
    if (data || ideaId || query.trim()) runSearch({ type: tab, page: 1 });
  };

  const handlePageChange = (newPage) => {
    setPage(newPage);
    runSearch({ page: newPage });
  };

  const providerBadge = (sourceType) => {
    if (sourceType === 'paper') return 'badge-indigo';
    if (sourceType === 'ieee') return 'badge-violet';
    if (sourceType === 'article') return 'badge-sky';
    if (sourceType === 'patent') return 'badge-amber';
    if (sourceType === 'dataset') return 'badge-indigo';
    if (sourceType === 'model') return 'badge-rose';
    return 'badge-emerald';
  };

  return (
    <div className="stack-md">
      {/* Search Bar */}
      <div className="card card-compact">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            runSearch({ page: 1, query });
          }}
          className="row-wrap"
          style={{ gap: 10 }}
        >
          <div style={{ position: 'relative', flex: '1 1 260px' }}>
            <Search size={16} color="var(--ink-faint)" style={{ position: 'absolute', left: 12, top: 11 }} />
            <input
              className="input"
              style={{ paddingLeft: 36 }}
              placeholder={
                ideaId
                  ? 'Optional custom query override (leave blank to use extracted idea keywords)...'
                  : 'Enter a topic, technology, or problem statement...'
              }
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {!ideaId && availableIdeas.length > 0 && (
            <select
              className="select"
              style={{ width: 'auto', minWidth: 200 }}
              value={targetIdeaId}
              onChange={(e) => setTargetIdeaId(e.target.value)}
              title="Save sources to idea"
            >
              {availableIdeas.map((i) => (
                <option key={i._id} value={i._id}>
                  Save to: {i.title.slice(0, 32)}
                </option>
              ))}
            </select>
          )}

          <button type="submit" className="btn btn-primary" disabled={loading}>
            <Search size={15} />
            <span>Explore Sources</span>
          </button>

          {data && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={loading}
              onClick={() => runSearch({ refresh: true })}
              title="Bypass cache and fetch fresh results"
            >
              <RefreshCw size={15} />
            </button>
          )}
        </form>

        {/* Extracted Keywords & Cache Status */}
        {data && (
          <div className="stack-sm mt-2" style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
            <div className="row-between">
              <div className="row-wrap" style={{ gap: 6 }}>
                <span className="text-xs fw-600 text-muted">Extracted Keywords:</span>
                {(data.keywords || []).map((kw) => (
                  <span key={kw} className="badge badge-indigo">
                    {kw}
                  </span>
                ))}
              </div>
              <span className={`badge ${data.fromCache ? 'badge-slate' : 'badge-emerald'}`}>
                {data.fromCache ? 'Served from cache' : 'Live API fetch'}
              </span>
            </div>

            {data.sourceStatus && (
              <div className="row-wrap" style={{ gap: 8 }}>
                {Object.entries(data.sourceStatus).map(([src, st]) => (
                  <span
                    key={src}
                    className={`text-xs ${st.ok ? 'text-muted' : ''}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      color: st.ok ? 'var(--ink-muted)' : 'var(--rose)',
                    }}
                  >
                    {!st.ok && <AlertCircle size={12} />}
                    <strong style={{ textTransform: 'capitalize' }}>{src}</strong>:{' '}
                    {st.ok ? `${st.count} items` : 'fallback/unavailable'}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="tabs" style={{ marginBottom: 4 }}>
        {TABS.map((t) => {
          const Icon = t.icon;
          const count = data?.counts?.[t.key];
          return (
            <button
              key={t.key}
              className={`tab-btn ${activeTab === t.key ? 'active' : ''}`}
              onClick={() => handleTabChange(t.key)}
            >
              {Icon && <Icon size={15} />}
              <span>{t.label}</span>
              {typeof count === 'number' && (
                <span className="badge badge-slate" style={{ padding: '1px 7px' }}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <LoadingState label="Querying 9 sources: arXiv, IEEE, Semantic Scholar, Hacker News, Wikipedia, Patents, GitHub, Datasets & AI Models..." />
      ) : !data ? (
        <div className="stack-md">
          <EmptyState
            icon={Search}
            title="Discover 90+ research & builder sources in one search"
            description="Search across arXiv, IEEE papers, Semantic Scholar, Hacker News, Wikipedia, Patents, GitHub repos, Hugging Face Datasets, and AI Models."
          />
          <div className="card card-compact">
            <div className="text-xs fw-600 text-muted mb-2">Suggested Topics — click to explore instantly:</div>
            <div className="row-wrap" style={{ gap: 7 }}>
              {SUGGESTED_TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  className="chip-btn"
                  onClick={() => {
                    setQuery(topic);
                    setPage(1);
                    setActiveTab('all');
                    runSearch({ query: topic, page: 1, type: 'all' });
                  }}
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : data.results?.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No results in this category"
          description="Try switching tabs or searching with broader keywords."
        />
      ) : (
        <>
          <div className="grid-2">
            {data.results.map((item) => {
              const isSaved = localSaved.has(item.link) || localSaved.has(item.externalId);
              return (
                <div key={item.externalId + item.link} className="card card-compact stack-sm">
                  <div className="row-between">
                    <div className="row" style={{ gap: 6 }}>
                      <span className={`badge ${providerBadge(item.sourceType)}`} style={{ textTransform: 'capitalize' }}>
                        {item.sourceType}
                      </span>
                      <span className="text-xs text-muted fw-600">{item.provider}</span>
                    </div>
                    {item.date && <span className="text-xs text-muted mono">{item.date}</span>}
                  </div>

                  <h4 style={{ fontSize: 15, lineHeight: 1.35 }}>
                    <a href={item.link} target="_blank" rel="noreferrer" style={{ color: 'var(--ink)' }}>
                      {item.title}
                    </a>
                  </h4>

                  <p className="text-sm text-secondary" style={{ margin: 0 }}>
                    {item.description}
                  </p>

                  {item.authors?.length > 0 && (
                    <div className="text-xs text-muted">
                      Authors: {item.authors.join(', ')}
                    </div>
                  )}

                  {item.metadata?.stars !== undefined && (
                    <div className="row text-xs text-muted">
                      <span>★ {item.metadata.stars.toLocaleString()} stars</span>
                      <span>· {item.metadata.language}</span>
                    </div>
                  )}

                  {(item.metadata?.venue || item.metadata?.doi) && (
                    <div className="row-wrap text-xs text-muted" style={{ gap: 6 }}>
                      {item.metadata.venue && <span>{item.metadata.venue}</span>}
                      {item.metadata.doi && <span className="mono">DOI: {item.metadata.doi}</span>}
                      {item.metadata.citations > 0 && <span>· {item.metadata.citations} citations</span>}
                    </div>
                  )}

                  {item.metadata?.downloads !== undefined && (
                    <div className="row-wrap text-xs text-muted" style={{ gap: 8 }}>
                      <span>↓ {item.metadata.downloads.toLocaleString()} downloads</span>
                      {item.metadata.likes > 0 && <span>· ♥ {item.metadata.likes.toLocaleString()} likes</span>}
                      {item.metadata.task && <span className="tag">{item.metadata.task}</span>}
                    </div>
                  )}

                  {item.metadata?.points !== undefined && (
                    <div className="row text-xs text-muted" style={{ gap: 6 }}>
                      <span>▲ {item.metadata.points} points</span>
                      <span>· {item.metadata.comments || 0} comments</span>
                    </div>
                  )}

                  <div className="row-between mt-1" style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-ghost btn-sm"
                      style={{ color: 'var(--primary)', paddingLeft: 0 }}
                    >
                      <span>Open Source</span>
                      <ExternalLink size={13} />
                    </a>

                    <button
                      type="button"
                      className={`btn btn-sm ${isSaved ? 'btn-success' : 'btn-soft'}`}
                      disabled={isSaved || savingId === item.externalId}
                      onClick={() => handleSave(item)}
                    >
                      {isSaved ? <BookmarkCheck size={14} /> : <BookmarkPlus size={14} />}
                      <span>{isSaved ? 'Saved' : savingId === item.externalId ? 'Saving...' : 'Save to idea'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {data.pagination?.pages > 1 && (
            <div className="row" style={{ justifyContent: 'center', marginTop: 8 }}>
              <button
                className="btn btn-secondary btn-sm"
                disabled={data.pagination.page <= 1}
                onClick={() => handlePageChange(data.pagination.page - 1)}
              >
                Previous
              </button>
              <span className="text-sm text-muted">
                Page {data.pagination.page} of {data.pagination.pages} ({data.pagination.total} items)
              </span>
              <button
                className="btn btn-secondary btn-sm"
                disabled={data.pagination.page >= data.pagination.pages}
                onClick={() => handlePageChange(data.pagination.page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
