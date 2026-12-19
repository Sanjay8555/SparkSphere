/**
 * AI Insight Engine Report Tab (Module 4)
 * Displays structured { summaries, keyPoints, trends, gaps } plus saved sources manager.
 */
import { useState } from 'react';
import { BrainCircuit, Sparkles, TrendingUp, Target, ListChecks, Trash2, ExternalLink, FileDown } from 'lucide-react';
import api from '../api/client';
import { useSocket } from '../context/SocketContext';
import { EmptyState } from './UI';

export default function IdeaInsightsTab({ idea, canEdit, onUpdated, onExportPdf }) {
  const { showToast } = useSocket();
  const [generating, setGenerating] = useState(false);

  const insights = idea.aiInsights;
  const hasInsights = Boolean(insights?.generatedAt);
  const sources = idea.savedSources || [];

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const { data } = await api.post(`/ideas/${idea._id}/insights`);
      onUpdated({ ...idea, aiInsights: data.aiInsights });
      showToast('AI Insight Report generated!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleRemoveSource = async (sourceId) => {
    try {
      const { data } = await api.delete(`/ideas/${idea._id}/sources/${sourceId}`);
      onUpdated({ ...idea, savedSources: data.savedSources });
      showToast('Removed source from idea.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="stack-md">
      <div className="row-between">
        <div>
          <h3 style={{ fontSize: 18 }}>AI Research Insight Engine</h3>
          <p className="text-sm text-muted" style={{ margin: '2px 0 0' }}>
            Synthesizes {sources.length} saved source(s) into 3-line summaries, key points, trends, and research gaps.
          </p>
        </div>
        <div className="row">
          <button className="btn btn-secondary" onClick={onExportPdf}>
            <FileDown size={15} />
            <span>Export PDF</span>
          </button>
          <button
            className="btn btn-primary"
            onClick={handleGenerate}
            disabled={generating || sources.length === 0}
          >
            <Sparkles size={15} />
            <span>{generating ? 'Synthesizing...' : hasInsights ? 'Regenerate Insights' : 'Generate AI Insights'}</span>
          </button>
        </div>
      </div>

      {/* Saved Sources Summary Strip */}
      <div className="card card-compact">
        <div className="row-between mb-2">
          <strong className="text-sm">Collected Sources ({sources.length})</strong>
          <span className="text-xs text-muted">Use the Research Explorer tab to add more sources</span>
        </div>
        {sources.length === 0 ? (
          <p className="text-sm text-muted" style={{ margin: 0 }}>
            No sources saved yet. Open the <strong>Explore Sources</strong> tab and click "Save to idea" on relevant papers, patents, or repos.
          </p>
        ) : (
          <div className="stack-sm">
            {sources.map((src) => (
              <div
                key={src._id || src.externalId}
                className="row-between"
                style={{
                  padding: '8px 12px',
                  background: 'var(--surface-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border)',
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <span className="badge badge-indigo" style={{ textTransform: 'capitalize' }}>
                      {src.sourceType}
                    </span>
                    <a
                      href={src.link}
                      target="_blank"
                      rel="noreferrer"
                      className="fw-600 text-sm"
                      style={{ color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                    >
                      {src.title}
                    </a>
                    <ExternalLink size={12} color="var(--ink-faint)" />
                  </div>
                </div>
                {canEdit && src._id && (
                  <button
                    className="btn-ghost"
                    style={{ padding: 4, color: 'var(--rose)' }}
                    title="Remove source"
                    onClick={() => handleRemoveSource(src._id)}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {!hasInsights ? (
        <EmptyState
          icon={BrainCircuit}
          title="No AI insight report generated yet"
          description="Save at least one research source, then click Generate AI Insights to produce structured 3-line summaries, trends, and research gaps."
        />
      ) : (
        <div className="stack-md">
          {insights.isFallback && (
            <div className="alert alert-info text-xs">
              Generated with SparkSphere's structured synthesis fallback. Set <code>OPENAI_API_KEY</code> or <code>GEMINI_API_KEY</code> in <code>backend/.env</code> for live LLM synthesis.
            </div>
          )}

          <div className="grid-3">
            <div className="card">
              <div className="row mb-3">
                <ListChecks size={17} color="var(--primary)" />
                <h4 className="card-title">Key Points</h4>
              </div>
              <ul style={{ margin: 0, paddingLeft: 18 }} className="stack-sm text-sm text-secondary">
                {(insights.keyPoints || []).map((kp, i) => (
                  <li key={i}>{kp}</li>
                ))}
              </ul>
            </div>

            <div className="card">
              <div className="row mb-3">
                <TrendingUp size={17} color="var(--emerald)" />
                <h4 className="card-title">Common Trends</h4>
              </div>
              <ul style={{ margin: 0, paddingLeft: 18 }} className="stack-sm text-sm text-secondary">
                {(insights.trends || []).map((tr, i) => (
                  <li key={i}>{tr}</li>
                ))}
              </ul>
            </div>

            <div className="card">
              <div className="row mb-3">
                <Target size={17} color="var(--spark)" />
                <h4 className="card-title">Research Gaps & Opportunities</h4>
              </div>
              <ul style={{ margin: 0, paddingLeft: 18 }} className="stack-sm text-sm text-secondary">
                {(insights.gaps || []).map((gap, i) => (
                  <li key={i}>{gap}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h4 className="card-title">3-Line Source Summaries</h4>
              <span className="text-xs text-muted">
                Updated {new Date(insights.generatedAt).toLocaleString()}
              </span>
            </div>
            <div className="grid-2">
              {(insights.summaries || []).map((s, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: 14,
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border)',
                    background: 'var(--surface-subtle)',
                  }}
                >
                  <div className="row-between mb-2">
                    <span className="badge badge-indigo" style={{ textTransform: 'capitalize' }}>
                      {s.sourceType}
                    </span>
                    {s.link && (
                      <a href={s.link} target="_blank" rel="noreferrer" className="text-xs" style={{ color: 'var(--primary)' }}>
                        Source <ExternalLink size={11} style={{ display: 'inline' }} />
                      </a>
                    )}
                  </div>
                  <h5 style={{ margin: '0 0 6px', fontSize: 14 }}>{s.title}</h5>
                  <p className="text-sm text-secondary" style={{ margin: 0, whiteSpace: 'pre-line' }}>
                    {s.summary}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
