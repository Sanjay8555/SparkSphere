/**
 * Resource Optimization Tab Component (Module 6)
 * Weighted scoring: Relevance 40%, Cost 30%, Ease of Use 20%, Community Support 10%.
 * Includes budget filter, max budget input, ranked table, and LLM justification.
 */
import { useState } from 'react';
import { Wrench, ExternalLink, Sparkles } from 'lucide-react';
import api from '../api/client';
import { useSocket } from '../context/SocketContext';
import { EmptyState } from './UI';

export default function IdeaResourcesTab({ idea, onUpdated }) {
  const { showToast } = useSocket();
  const [budgetFilter, setBudgetFilter] = useState(idea.recommendedResources?.budgetFilter || 'all');
  const [teamSize, setTeamSize] = useState(idea.teamSize || 2);
  const [maxBudgetUsd, setMaxBudgetUsd] = useState(idea.budgetUsd ?? 0);
  const [running, setRunning] = useState(false);

  const items = idea.recommendedResources?.items || [];

  const handleOptimize = async (overrideFilter = budgetFilter) => {
    setRunning(true);
    try {
      const { data } = await api.post(`/ideas/${idea._id}/resources`, {
        budgetFilter: overrideFilter,
        teamSize: Number(teamSize) || 2,
        maxBudgetUsd: Number(maxBudgetUsd),
      });
      onUpdated({
        ...idea,
        recommendedResources: {
          items: data.items,
          teamSize: data.teamSize,
          budgetFilter: data.budgetFilter,
          maxBudgetUsd: data.maxBudgetUsd,
          generatedAt: data.generatedAt,
          isFallback: data.isFallback,
        },
      });
      showToast('Resource recommendations updated!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRunning(false);
    }
  };

  const costBadge = (tier) => {
    if (tier === 'free') return 'badge-emerald';
    if (tier === 'freemium') return 'badge-sky';
    return 'badge-amber';
  };

  return (
    <div className="stack-md">
      <div className="card card-compact">
        <div className="row-between" style={{ gap: 14 }}>
          <div>
            <h3 style={{ fontSize: 17 }}>Weighted Resource Optimizer</h3>
            <p className="text-xs text-muted" style={{ margin: '3px 0 0' }}>
              Formula: <strong>Relevance 40%</strong> · <strong>Cost 30%</strong> · <strong>Ease of Use 20%</strong> · <strong>Community 10%</strong>
            </p>
          </div>

          <div className="row-wrap" style={{ gap: 8 }}>
            <select
              className="select"
              style={{ width: 'auto' }}
              value={budgetFilter}
              onChange={(e) => {
                setBudgetFilter(e.target.value);
                handleOptimize(e.target.value);
              }}
            >
              <option value="all">All Budgets</option>
              <option value="free">Free Only</option>
              <option value="freemium">Free & Freemium</option>
              <option value="paid">Paid / Hardware</option>
            </select>

            <input
              type="number"
              className="input"
              style={{ width: 96 }}
              min={1}
              max={20}
              value={teamSize}
              onChange={(e) => setTeamSize(e.target.value)}
              title="Team size"
              placeholder="Team"
            />

            <input
              type="number"
              className="input"
              style={{ width: 112 }}
              min={0}
              value={maxBudgetUsd}
              onChange={(e) => setMaxBudgetUsd(e.target.value)}
              title="Max budget USD"
              placeholder="Budget $"
            />

            <button className="btn btn-primary" onClick={() => handleOptimize()} disabled={running}>
              <Sparkles size={15} />
              <span>{running ? 'Ranking...' : 'Recommend Tools'}</span>
            </button>
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={Wrench}
          title="No resource recommendations yet"
          description="Set your budget filter and team size above, then click Recommend Tools to generate a ranked, justified stack."
        />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Resource</th>
                <th>Type</th>
                <th>Cost</th>
                <th>Weighted Score</th>
                <th>Why it fits</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r, idx) => (
                <tr key={r.name}>
                  <td className="mono fw-600 text-muted">{idx + 1}</td>
                  <td>
                    <a
                      href={r.link}
                      target="_blank"
                      rel="noreferrer"
                      className="fw-600 row"
                      style={{ color: 'var(--primary)', gap: 5 }}
                    >
                      <span>{r.name}</span>
                      <ExternalLink size={12} />
                    </a>
                  </td>
                  <td><span className="tag">{r.type}</span></td>
                  <td>
                    <span className={`badge ${costBadge(r.costTier)}`} style={{ textTransform: 'capitalize' }}>
                      {r.costTier}
                      {r.estimatedCostUsd > 0 ? ` · ~$${r.estimatedCostUsd}` : ''}
                    </span>
                  </td>
                  <td style={{ minWidth: 145 }}>
                    <div className="mono fw-700" style={{ fontSize: 14, color: 'var(--ink)' }}>
                      {r.score}/100
                    </div>
                    <div className="text-xs text-muted">
                      R:{r.breakdown?.relevance} · C:{r.breakdown?.cost} · E:{r.breakdown?.easeOfUse} · S:{r.breakdown?.communitySupport}
                    </div>
                  </td>
                  <td className="text-sm text-secondary" style={{ maxWidth: 340 }}>
                    {r.reason}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
