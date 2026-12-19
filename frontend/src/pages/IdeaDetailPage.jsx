/**
 * Unified Innovation Idea Detail Workspace (Modules 2, 3, 4, 5, 6, 7, 8, 9)
 */
import { useEffect, useState, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Edit3,
  Trash2,
  FileDown,
  Flag,
  Compass,
  BrainCircuit,
  Sparkles,
  Wrench,
  Users,
  MessageSquare,
  LayoutList,
} from 'lucide-react';
import api, { getApiUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import {
  Avatar,
  StatusBadge,
  StatusStepper,
  StatusTimeline,
  LoadingState,
  EmptyState,
  ALL_STATUSES,
} from '../components/UI';
import IdeaExplorerPanel from '../components/IdeaExplorerPanel';
import IdeaInsightsTab from '../components/IdeaInsightsTab';
import IdeaEvaluationTab from '../components/IdeaEvaluationTab';
import IdeaResourcesTab from '../components/IdeaResourcesTab';
import IdeaCollaborationTab from '../components/IdeaCollaborationTab';
import IdeaChatPanel from '../components/IdeaChatPanel';

const TABS = [
  { key: 'overview', label: 'Overview & Timeline', icon: LayoutList },
  { key: 'explore', label: 'Explore Sources', icon: Compass },
  { key: 'insights', label: 'AI Insights', icon: BrainCircuit },
  { key: 'evaluate', label: 'Evaluation & Radar', icon: Sparkles },
  { key: 'resources', label: 'Resources', icon: Wrench },
  { key: 'team', label: 'Team & Mentorship', icon: Users },
  { key: 'chat', label: 'Live Discussion', icon: MessageSquare },
];

export default function IdeaDetailPage() {
  const { id } = useParams();
  const { user, token } = useAuth();
  const { showToast } = useSocket();
  const navigate = useNavigate();

  const [idea, setIdea] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadIdea = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/ideas/${id}`);
      setIdea(data.idea);
    } catch (_err) {
      setIdea(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadIdea();
  }, [loadIdea]);

  const handleStatusChange = async (newStatus) => {
    setUpdatingStatus(true);
    try {
      const { data } = await api.patch(`/ideas/${id}/status`, { status: newStatus });
      setIdea((prev) => ({ ...prev, status: data.status, statusHistory: data.statusHistory }));
      showToast(`Status updated to ${newStatus}`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this innovation idea? This action cannot be undone.')) return;
    try {
      await api.delete(`/ideas/${id}`);
      showToast('Idea deleted.', 'info');
      navigate('/ideas');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleReport = async () => {
    const reason = window.prompt('Why are you reporting this idea for moderation?');
    if (!reason) return;
    try {
      await api.post(`/ideas/${id}/report`, { reason });
      showToast('Idea reported to administrators.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleExportPdf = async () => {
    try {
      const res = await fetch(`${getApiUrl()}/ideas/${id}/report/pdf`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to generate PDF report');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sparksphere-${idea.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('PDF report downloaded!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingState label="Loading innovation workspace..." />;
  if (!idea) {
    return (
      <EmptyState
        icon={LayoutList}
        title="Idea not found"
        description="This idea may have been removed or the link is invalid."
        action={<Link to="/ideas" className="btn btn-primary btn-sm">Back to Ideas</Link>}
      />
    );
  }

  const isOwner = idea.owner?._id === user?._id || user?.role === 'admin';
  const canUpdateStatus = isOwner || user?.role === 'mentor';
  const savedLinks = (idea.savedSources || []).flatMap((s) => [s.link, s.externalId]);

  return (
    <div className="stack-md">
      {/* Header */}
      <div className="card">
        <div className="row-between mb-2">
          <Link to="/ideas" className="row text-sm text-muted" style={{ gap: 5 }}>
            <ArrowLeft size={15} /> Back to Innovation Ideas
          </Link>

          <div className="row-wrap" style={{ gap: 8 }}>
            <button className="btn btn-secondary btn-sm" onClick={handleExportPdf}>
              <FileDown size={14} /> Export PDF
            </button>
            {isOwner && (
              <>
                <Link to={`/ideas/${id}/edit`} className="btn btn-soft btn-sm">
                  <Edit3 size={14} /> Edit
                </Link>
                <button className="btn btn-danger btn-sm" onClick={handleDelete}>
                  <Trash2 size={14} /> Delete
                </button>
              </>
            )}
            {!isOwner && (
              <button className="btn btn-ghost btn-sm" onClick={handleReport} title="Report content">
                <Flag size={14} /> Report
              </button>
            )}
          </div>
        </div>

        <div className="row-wrap mb-2" style={{ gap: 8 }}>
          <span className="badge badge-indigo">{idea.category}</span>
          <StatusBadge status={idea.status} />
          {idea.evaluation?.overallScore != null && (
            <span className="badge badge-emerald mono">AI Score: {idea.evaluation.overallScore}/10</span>
          )}
          {idea.isFlagged && <span className="badge badge-rose">Flagged for review</span>}
        </div>

        <h1 style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.25 }}>{idea.title}</h1>

        <div className="row-between mt-3" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div className="row" style={{ gap: 10 }}>
            <Avatar name={idea.owner?.name} color={idea.owner?.avatarColor} size={34} />
            <div>
              <div className="text-sm fw-600">{idea.owner?.name}</div>
              <div className="text-xs text-muted">
                {idea.owner?.college || 'Student Innovator'} · Updated {new Date(idea.updatedAt).toLocaleDateString()}
              </div>
            </div>
          </div>

          <StatusStepper currentStatus={idea.status} />
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="tabs" style={{ marginBottom: 4 }}>
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              className={`tab-btn ${activeTab === t.key ? 'active' : ''}`}
              onClick={() => setActiveTab(t.key)}
            >
              <Icon size={15} />
              <span>{t.label}</span>
              {t.key === 'insights' && (idea.savedSources?.length || 0) > 0 && (
                <span className="badge badge-slate" style={{ padding: '1px 6px' }}>
                  {idea.savedSources.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid-3" style={{ alignItems: 'start' }}>
          <div className="stack-md" style={{ gridColumn: 'span 2' }}>
            <div className="card stack-md">
              <div>
                <h4 className="text-sm fw-700" style={{ color: 'var(--primary)', marginBottom: 6 }}>
                  Problem Statement
                </h4>
                <p className="text-secondary" style={{ margin: 0, whiteSpace: 'pre-line' }}>
                  {idea.problemStatement}
                </p>
              </div>
              <div style={{ paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                <h4 className="text-sm fw-700" style={{ color: 'var(--primary)', marginBottom: 6 }}>
                  Solution Description
                </h4>
                <p className="text-secondary" style={{ margin: 0, whiteSpace: 'pre-line' }}>
                  {idea.description}
                </p>
              </div>
              <div style={{ paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                <h4 className="text-sm fw-700" style={{ color: 'var(--primary)', marginBottom: 6 }}>
                  Expected Impact
                </h4>
                <p className="text-secondary" style={{ margin: 0, whiteSpace: 'pre-line' }}>
                  {idea.expectedImpact}
                </p>
              </div>
              {(idea.tags || []).length > 0 && (
                <div className="row-wrap" style={{ paddingTop: 12, borderTop: '1px solid var(--border)', gap: 6 }}>
                  {idea.tags.map((tag) => (
                    <span key={tag} className="tag">#{tag}</span>
                  ))}
                </div>
              )}
            </div>

            <div className="grid-3">
              <div className="card card-compact">
                <div className="text-xs text-muted">Team Size Target</div>
                <div className="stat-value" style={{ fontSize: 22 }}>{idea.teamSize || 2}</div>
              </div>
              <div className="card card-compact">
                <div className="text-xs text-muted">Estimated Budget</div>
                <div className="stat-value" style={{ fontSize: 22 }}>${idea.budgetUsd || 0}</div>
              </div>
              <div className="card card-compact">
                <div className="text-xs text-muted">Saved Research Sources</div>
                <div className="stat-value" style={{ fontSize: 22 }}>{idea.savedSources?.length || 0}</div>
              </div>
            </div>
          </div>

          <div className="card stack-md">
            <div className="row-between">
              <h4 className="card-title">Status Timeline</h4>
              {canUpdateStatus && (
                <select
                  className="select"
                  style={{ width: 'auto', padding: '5px 8px', fontSize: 12 }}
                  value={idea.status}
                  disabled={updatingStatus}
                  onChange={(e) => handleStatusChange(e.target.value)}
                >
                  {ALL_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              )}
            </div>
            <StatusTimeline history={idea.statusHistory} />
          </div>
        </div>
      )}

      {activeTab === 'explore' && (
        <IdeaExplorerPanel
          ideaId={idea._id}
          savedLinks={savedLinks}
          onSourceSaved={(savedSources) => setIdea((prev) => ({ ...prev, savedSources }))}
        />
      )}

      {activeTab === 'insights' && (
        <IdeaInsightsTab
          idea={idea}
          canEdit={isOwner}
          onUpdated={setIdea}
          onExportPdf={handleExportPdf}
        />
      )}

      {activeTab === 'evaluate' && <IdeaEvaluationTab idea={idea} onUpdated={setIdea} />}

      {activeTab === 'resources' && <IdeaResourcesTab idea={idea} onUpdated={setIdea} />}

      {activeTab === 'team' && <IdeaCollaborationTab idea={idea} onUpdated={setIdea} />}

      {activeTab === 'chat' && <IdeaChatPanel ideaId={idea._id} />}
    </div>
  );
}
