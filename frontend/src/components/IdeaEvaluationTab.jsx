/**
 * Idea Evaluation Tab Component (Module 5)
 * Scorecards (Novelty, Feasibility, Impact 0-10), Recharts Radar Chart,
 * Top 5 similar ideas via cosine similarity, and 5 concrete improvement suggestions.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Tooltip,
} from 'recharts';
import { Sparkles, Lightbulb, CheckCircle2, Layers } from 'lucide-react';
import api from '../api/client';
import { useSocket } from '../context/SocketContext';
import { ScoreBar, EmptyState } from './UI';

export default function IdeaEvaluationTab({ idea, onUpdated }) {
  const { showToast } = useSocket();
  const [running, setRunning] = useState(false);

  const evalData = idea.evaluation;
  const hasEval = evalData && evalData.overallScore !== null && evalData.overallScore !== undefined;

  const handleEvaluate = async () => {
    setRunning(true);
    try {
      const { data } = await api.post(`/ideas/${idea._id}/evaluate`);
      onUpdated({ ...idea, evaluation: data.evaluation });
      showToast('AI Evaluation & similarity search completed!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRunning(false);
    }
  };

  const radarData = hasEval
    ? [
        { metric: 'Novelty', score: evalData.noveltyScore || 0, fullMark: 10 },
        { metric: 'Feasibility', score: evalData.feasibilityScore || 0, fullMark: 10 },
        { metric: 'Impact', score: evalData.impactScore || 0, fullMark: 10 },
        { metric: 'Overall', score: evalData.overallScore || 0, fullMark: 10 },
        {
          metric: 'Originality',
          score: Number(
            Math.max(0, 10 - ((evalData.similarIdeas?.[0]?.similarity || 0) / 100) * 6).toFixed(1)
          ),
          fullMark: 10,
        },
      ]
    : [];

  return (
    <div className="stack-md">
      <div className="row-between">
        <div>
          <h3 style={{ fontSize: 18 }}>AI Evaluation & Similarity Search</h3>
          <p className="text-sm text-muted" style={{ margin: '2px 0 0' }}>
            Rubric-based 0–10 scoring across Novelty, Feasibility, and Impact plus embedding cosine similarity.
          </p>
        </div>
        <button className="btn btn-primary" onClick={handleEvaluate} disabled={running}>
          <Sparkles size={15} />
          <span>{running ? 'Evaluating...' : hasEval ? 'Re-run Evaluation' : 'Run AI Evaluation'}</span>
        </button>
      </div>

      {!hasEval ? (
        <EmptyState
          icon={Sparkles}
          title="No evaluation scorecard yet"
          description="Click Run AI Evaluation to compute Novelty, Feasibility, and Impact scores along with the top 5 most similar ideas in SparkSphere."
        />
      ) : (
        <>
          {evalData.isFallback && (
            <div className="alert alert-info text-xs">
              Scored with SparkSphere's local rubric heuristic + embedding similarity engine. Add <code>OPENAI_API_KEY</code> or <code>GEMINI_API_KEY</code> in <code>backend/.env</code> to use live LLM evaluation.
            </div>
          )}

          {/* Scorecards */}
          <div className="grid-4">
            <div className="stat-card" style={{ background: 'linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)', color: '#fff', border: 'none' }}>
              <div>
                <div className="stat-label" style={{ color: 'rgba(255,255,255,0.8)' }}>Overall Score</div>
                <div className="stat-value" style={{ color: '#fff' }}>{evalData.overallScore}/10</div>
                <div className="stat-meta" style={{ color: 'rgba(255,255,255,0.75)' }}>Average of 3 rubric dimensions</div>
              </div>
            </div>
            <div className="stat-card">
              <div style={{ width: '100%' }}>
                <div className="stat-label">Novelty</div>
                <div className="stat-value" style={{ color: 'var(--primary)' }}>{evalData.noveltyScore}/10</div>
                <div className="mt-2"><ScoreBar label="Rubric" value={evalData.noveltyScore} color="var(--primary)" /></div>
              </div>
            </div>
            <div className="stat-card">
              <div style={{ width: '100%' }}>
                <div className="stat-label">Feasibility</div>
                <div className="stat-value" style={{ color: 'var(--emerald)' }}>{evalData.feasibilityScore}/10</div>
                <div className="mt-2"><ScoreBar label="Rubric" value={evalData.feasibilityScore} color="var(--emerald)" /></div>
              </div>
            </div>
            <div className="stat-card">
              <div style={{ width: '100%' }}>
                <div className="stat-label">Impact</div>
                <div className="stat-value" style={{ color: '#b45309' }}>{evalData.impactScore}/10</div>
                <div className="mt-2"><ScoreBar label="Rubric" value={evalData.impactScore} color="var(--spark)" /></div>
              </div>
            </div>
          </div>

          <div className="grid-2">
            {/* Radar Chart */}
            <div className="card">
              <h4 className="card-title mb-2">Evaluation Radar Profile</h4>
              <div style={{ width: '100%', height: 290 }}>
                <ResponsiveContainer>
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#e2e8f0" />
                    <PolarAngleAxis dataKey="metric" tick={{ fill: '#475569', fontSize: 12 }} />
                    <PolarRadiusAxis angle={90} domain={[0, 10]} tick={{ fill: '#94a3b8', fontSize: 10 }} />
                    <Radar
                      name="Score"
                      dataKey="score"
                      stroke="#4f46e5"
                      fill="#4f46e5"
                      fillOpacity={0.28}
                    />
                    <Tooltip />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Reasoning */}
            <div className="card stack-md">
              <h4 className="card-title">Rubric Reasoning</h4>
              <div>
                <span className="badge badge-indigo mb-2">Novelty · {evalData.noveltyScore}/10</span>
                <p className="text-sm text-secondary" style={{ margin: '4px 0 0' }}>{evalData.reasoning?.novelty}</p>
              </div>
              <div>
                <span className="badge badge-emerald mb-2">Feasibility · {evalData.feasibilityScore}/10</span>
                <p className="text-sm text-secondary" style={{ margin: '4px 0 0' }}>{evalData.reasoning?.feasibility}</p>
              </div>
              <div>
                <span className="badge badge-amber mb-2">Impact · {evalData.impactScore}/10</span>
                <p className="text-sm text-secondary" style={{ margin: '4px 0 0' }}>{evalData.reasoning?.impact}</p>
              </div>
            </div>
          </div>

          <div className="grid-2">
            {/* Top 5 Similar Ideas */}
            <div className="card">
              <div className="row mb-3">
                <Layers size={17} color="var(--primary)" />
                <h4 className="card-title">Top Similar Ideas (Cosine Similarity)</h4>
              </div>
              {(evalData.similarIdeas || []).length === 0 ? (
                <p className="text-sm text-muted">No other ideas stored yet to compare against.</p>
              ) : (
                <div className="stack-sm">
                  {evalData.similarIdeas.map((sim, idx) => (
                    <div
                      key={sim.ideaId || idx}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border)',
                        background: 'var(--surface-subtle)',
                      }}
                    >
                      <div className="row-between">
                        {sim.ideaId ? (
                          <Link to={`/ideas/${sim.ideaId}`} className="fw-600 text-sm" style={{ color: 'var(--primary)' }}>
                            {sim.title}
                          </Link>
                        ) : (
                          <span className="fw-600 text-sm">{sim.title}</span>
                        )}
                        <span className="badge badge-indigo mono">{sim.similarity}%</span>
                      </div>
                      <div className="text-xs text-muted mt-1">{sim.category}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 5 Concrete Suggestions */}
            <div className="card">
              <div className="row mb-3">
                <Lightbulb size={17} color="var(--spark)" />
                <h4 className="card-title">5 Concrete Improvement Suggestions</h4>
              </div>
              <div className="stack-sm">
                {(evalData.suggestions || []).map((sug, idx) => (
                  <div key={idx} className="row" style={{ alignItems: 'flex-start', gap: 10 }}>
                    <CheckCircle2 size={16} color="var(--emerald)" style={{ marginTop: 2, flexShrink: 0 }} />
                    <span className="text-sm text-secondary">{sug}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
