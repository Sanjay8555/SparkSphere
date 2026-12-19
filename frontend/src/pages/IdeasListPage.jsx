/**
 * Innovation Ideas List Page (Module 2)
 * Search, filter by category/status, mine/all toggle, sort, and pagination.
 */
import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, PlusCircle, Lightbulb, Sparkles, BookOpen, Users, Star } from 'lucide-react';
import api from '../api/client';
import { StatusBadge, Avatar, LoadingState, EmptyState, ALL_STATUSES } from '../components/UI';

export default function IdeasListPage() {
  const [ideas, setIdeas] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });

  const [filters, setFilters] = useState({
    search: '',
    category: 'all',
    status: 'all',
    sort: 'newest',
    mine: false,
    page: 1,
  });

  useEffect(() => {
    api.get('/ideas/meta').then(({ data }) => setCategories(data.categories || [])).catch(() => {});
  }, []);

  const fetchIdeas = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: filters.page,
        limit: 9,
        sort: filters.sort,
        ...(filters.search.trim() ? { search: filters.search.trim() } : {}),
        ...(filters.category !== 'all' ? { category: filters.category } : {}),
        ...(filters.status !== 'all' ? { status: filters.status } : {}),
        ...(filters.mine ? { mine: 'true' } : {}),
      };
      const { data } = await api.get('/ideas', { params });
      setIdeas(data.ideas || []);
      setPagination(data.pagination || { page: 1, pages: 1, total: 0 });
    } catch (_err) {
      setIdeas([]);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const t = setTimeout(fetchIdeas, 220);
    return () => clearTimeout(t);
  }, [fetchIdeas]);

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Innovation Ideas</h1>
          <p className="page-subtitle">
            Discover student ventures, explore research evidence, collaborate, and track lifecycle progress.
          </p>
        </div>
        <Link to="/ideas/new" className="btn btn-primary">
          <PlusCircle size={16} />
          <span>Submit New Idea</span>
        </Link>
      </div>

      {/* Filters Toolbar */}
      <div className="card card-compact">
        <div className="row-wrap" style={{ gap: 10 }}>
          <div style={{ position: 'relative', flex: '1 1 240px' }}>
            <Search size={16} color="var(--ink-faint)" style={{ position: 'absolute', left: 12, top: 11 }} />
            <input
              className="input"
              style={{ paddingLeft: 36 }}
              placeholder="Search title, problem, description, or tags..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })}
            />
          </div>

          <select
            className="select"
            style={{ width: 'auto', minWidth: 180 }}
            value={filters.category}
            onChange={(e) => setFilters({ ...filters, category: e.target.value, page: 1 })}
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            className="select"
            style={{ width: 'auto', minWidth: 145 }}
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}
          >
            <option value="all">All Statuses</option>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            className="select"
            style={{ width: 'auto', minWidth: 145 }}
            value={filters.sort}
            onChange={(e) => setFilters({ ...filters, sort: e.target.value, page: 1 })}
          >
            <option value="newest">Newest first</option>
            <option value="score">Highest AI score</option>
            <option value="updated">Recently updated</option>
            <option value="oldest">Oldest first</option>
          </select>

          <button
            type="button"
            className={`btn ${filters.mine ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setFilters({ ...filters, mine: !filters.mine, page: 1 })}
          >
            {filters.mine ? 'Showing My Ideas' : 'My Ideas Only'}
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading innovation ideas..." />
      ) : ideas.length === 0 ? (
        <EmptyState
          icon={Lightbulb}
          title="No innovation ideas found"
          description="Try clearing your filters or submit the first idea in this domain."
          action={
            <Link to="/ideas/new" className="btn btn-primary btn-sm">
              <PlusCircle size={15} /> Submit Idea
            </Link>
          }
        />
      ) : (
        <>
          <div className="text-xs text-muted">
            Showing {ideas.length} of {pagination.total} idea(s)
          </div>

          <div className="grid-auto">
            {ideas.map((idea) => (
              <Link key={idea._id} to={`/ideas/${idea._id}`} className="card card-interactive stack-sm">
                <div className="row-between">
                  <span className="badge badge-indigo">{idea.category}</span>
                  <StatusBadge status={idea.status} />
                </div>

                <div>
                  <h3 style={{ fontSize: 16.5, fontWeight: 700, lineHeight: 1.3 }}>{idea.title}</h3>
                  <p
                    className="text-sm text-secondary mt-1"
                    style={{
                      margin: '6px 0 0',
                      display: '-webkit-box',
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {idea.description}
                  </p>
                </div>

                {(idea.tags || []).length > 0 && (
                  <div className="row-wrap" style={{ gap: 5 }}>
                    {idea.tags.slice(0, 4).map((t) => (
                      <span key={t} className="tag">#{t}</span>
                    ))}
                  </div>
                )}

                <div
                  className="row-between text-xs text-muted"
                  style={{ paddingTop: 10, borderTop: '1px solid var(--border)', marginTop: 'auto' }}
                >
                  <div className="row" style={{ gap: 7 }}>
                    <Avatar name={idea.owner?.name} color={idea.owner?.avatarColor} size={24} />
                    <span className="fw-600 text-secondary">{idea.owner?.name}</span>
                  </div>

                  <div className="row" style={{ gap: 10 }}>
                    {idea.evaluation?.overallScore != null && (
                      <span className="row" style={{ gap: 3, color: 'var(--primary)', fontWeight: 600 }}>
                        <Sparkles size={13} /> {idea.evaluation.overallScore}
                      </span>
                    )}
                    {idea.mentorRatingAvg > 0 && (
                      <span className="row" style={{ gap: 3, color: '#b45309', fontWeight: 600 }}>
                        <Star size={13} fill="#f59e0b" color="#f59e0b" /> {idea.mentorRatingAvg}
                      </span>
                    )}
                    <span className="row" style={{ gap: 3 }}>
                      <BookOpen size={13} /> {idea.savedSources?.length || 0}
                    </span>
                    <span className="row" style={{ gap: 3 }}>
                      <Users size={13} /> {(idea.teamMembers?.length || 0) + 1}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {pagination.pages > 1 && (
            <div className="row" style={{ justifyContent: 'center', marginTop: 8 }}>
              <button
                className="btn btn-secondary btn-sm"
                disabled={pagination.page <= 1}
                onClick={() => setFilters({ ...filters, page: pagination.page - 1 })}
              >
                Previous
              </button>
              <span className="text-sm text-muted">
                Page {pagination.page} of {pagination.pages}
              </span>
              <button
                className="btn btn-secondary btn-sm"
                disabled={pagination.page >= pagination.pages}
                onClick={() => setFilters({ ...filters, page: pagination.page + 1 })}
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
