/**
 * Role-Based Dashboard & Analytics Page (Module 8)
 * - Student: my ideas, progress, AI scores, notifications
 * - Mentor: assigned ideas, pending feedback queue
 * - Admin: platform stats, active users, AI calls, flagged queue
 * Charts (Recharts): Ideas per domain, Trending domains over time, Status distribution, Avg novelty/feasibility/impact.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import {
  Lightbulb,
  Sparkles,
  CheckCircle2,
  BookOpen,
  Bell,
  Users,
  AlertTriangle,
  Activity,
  GraduationCap,
  PlusCircle,
  ArrowRight,
  FileDown,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge, LoadingState, Avatar } from '../components/UI';

const CHART_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6'];

function StatCard({ label, value, meta, icon: Icon, color, bg }) {
  return (
    <div className="stat-card">
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {meta && <div className="stat-meta">{meta}</div>}
      </div>
      <div className="stat-icon" style={{ background: bg, color }}>
        <Icon size={20} />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/dashboard')
      .then((res) => setData(res.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState label="Loading your SparkSphere dashboard..." />;
  if (!data) return <div className="alert alert-error">Unable to load dashboard analytics.</div>;

  const { role, summary, analytics, notifications = [] } = data;
  const domainData = analytics?.ideasPerDomain || [];
  const statusData = analytics?.statusDistribution || [];
  const trendData = analytics?.trendingOverTime || [];
  const topDomains = analytics?.topDomains || [];
  const domainScores = analytics?.domainScores || [];
  const scoreAvg = analytics?.scoreAverages || {};

  return (
    <div className="stack-lg">
      {/* Header */}
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Welcome back, {user?.name?.split(' ')[0]}</h1>
          <p className="page-subtitle" style={{ textTransform: 'capitalize' }}>
            {role} dashboard · Real-time Supabase PostgreSQL & innovation analytics
          </p>
        </div>
        <div className="row">
          <Link to="/explore" className="btn btn-secondary">
            <BookOpen size={15} /> Explore Research
          </Link>
          <Link to="/ideas/new" className="btn btn-primary">
            <PlusCircle size={15} /> Submit Idea
          </Link>
        </div>
      </div>

      {/* Role-Specific KPI Cards */}
      {role === 'student' && (
        <div className="grid-4">
          <StatCard label="My Ideas" value={summary.myIdeasCount} meta={`${summary.completedCount} completed`} icon={Lightbulb} color="#4f46e5" bg="#eef2ff" />
          <StatCard label="Average AI Score" value={summary.avgScore ? `${summary.avgScore}/10` : '—'} meta={`${summary.evaluatedCount} evaluated`} icon={Sparkles} color="#059669" bg="#ecfdf5" />
          <StatCard label="Saved Sources" value={summary.totalSources} meta={`${summary.pendingRequests} pending join reqs`} icon={BookOpen} color="#0284c7" bg="#f0f9ff" />
          <StatCard label="Unread Alerts" value={summary.unreadNotifications} meta="Invites, feedback & updates" icon={Bell} color="#b45309" bg="#fffbeb" />
        </div>
      )}

      {role === 'mentor' && (
        <div className="grid-4">
          <StatCard label="Assigned Ideas" value={summary.assignedCount} meta="Active mentorship queue" icon={GraduationCap} color="#4f46e5" bg="#eef2ff" />
          <StatCard label="Pending Feedback" value={summary.pendingFeedbackCount} meta="Awaiting your review" icon={AlertTriangle} color="#b45309" bg="#fffbeb" />
          <StatCard label="Reviews Completed" value={summary.reviewsCompleted} meta={`Avg rating: ${summary.avgGivenRating || '—'}/5`} icon={CheckCircle2} color="#059669" bg="#ecfdf5" />
          <StatCard label="Unread Alerts" value={summary.unreadNotifications} meta="Mentorship updates" icon={Bell} color="#0284c7" bg="#f0f9ff" />
        </div>
      )}

      {role === 'admin' && (
        <div className="grid-4">
          <StatCard label="Total Users" value={summary.totalUsers} meta={`${summary.activeUsers} active (7d)`} icon={Users} color="#4f46e5" bg="#eef2ff" />
          <StatCard label="Innovation Ideas" value={summary.totalIdeas} meta={`${scoreAvg.evaluatedCount} AI evaluated`} icon={Lightbulb} color="#0284c7" bg="#f0f9ff" />
          <StatCard label="AI Calls Logged" value={summary.aiCallsCount} meta={`${summary.errorCount} errors (7d)`} icon={Activity} color="#059669" bg="#ecfdf5" />
          <StatCard label="Flagged Content" value={summary.flaggedIdeas} meta="Open moderation queue" icon={AlertTriangle} color="#e11d48" bg="#fff1f2" />
        </div>
      )}

      {/* Platform Score Banner */}
      <div className="card card-compact">
        <div className="row-between" style={{ gap: 16 }}>
          <div>
            <strong className="text-sm">Platform Average Evaluation Scores</strong>
            <span className="text-xs text-muted" style={{ marginLeft: 8 }}>
              ({scoreAvg.evaluatedCount || 0} evaluated idea(s))
            </span>
          </div>
          <div className="row-wrap" style={{ gap: 16 }}>
            <span className="text-sm">Novelty: <strong className="mono" style={{ color: 'var(--primary)' }}>{scoreAvg.avgNovelty}/10</strong></span>
            <span className="text-sm">Feasibility: <strong className="mono" style={{ color: 'var(--emerald)' }}>{scoreAvg.avgFeasibility}/10</strong></span>
            <span className="text-sm">Impact: <strong className="mono" style={{ color: '#b45309' }}>{scoreAvg.avgImpact}/10</strong></span>
            <span className="badge badge-indigo mono">Overall {scoreAvg.avgOverall}/10</span>
          </div>
        </div>
      </div>

      {/* Charts Grid (Recharts) */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Ideas per Domain</h3>
            <span className="text-xs text-muted">Aggregation</span>
          </div>
          <div style={{ width: '100%', height: 270 }}>
            <ResponsiveContainer>
              <BarChart data={domainData} margin={{ top: 5, right: 12, left: -12, bottom: 25 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="domain" tick={{ fontSize: 10.5, fill: '#64748b' }} interval={0} angle={-18} textAnchor="end" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="count" name="Ideas" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Status Distribution</h3>
            <span className="text-xs text-muted">Lifecycle</span>
          </div>
          <div style={{ width: '100%', height: 270 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={94}
                  paddingAngle={3}
                  label={({ status, count }) => `${status} (${count})`}
                >
                  {statusData.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Trending Domains Over Time</h3>
            <span className="text-xs text-muted">Monthly</span>
          </div>
          <div style={{ width: '100%', height: 270 }}>
            <ResponsiveContainer>
              <LineChart data={trendData} margin={{ top: 5, right: 16, left: -12, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11.5 }} />
                <Line type="monotone" dataKey="total" name="Total" stroke="#0f172a" strokeWidth={2.5} dot={{ r: 3 }} />
                {topDomains.slice(0, 3).map((dom, idx) => (
                  <Line
                    key={dom}
                    type="monotone"
                    dataKey={dom}
                    stroke={CHART_COLORS[idx]}
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Avg Novelty, Feasibility & Impact</h3>
            <span className="text-xs text-muted">By Domain</span>
          </div>
          <div style={{ width: '100%', height: 270 }}>
            <ResponsiveContainer>
              <BarChart data={domainScores} margin={{ top: 5, right: 12, left: -12, bottom: 25 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="domain" tick={{ fontSize: 10.5, fill: '#64748b' }} interval={0} angle={-18} textAnchor="end" />
                <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11.5 }} />
                <Bar dataKey="novelty" name="Novelty" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="feasibility" name="Feasibility" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="impact" name="Impact" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Role-Specific Action Lists */}
      <div className="grid-3" style={{ alignItems: 'start' }}>
        <div className="card" style={{ gridColumn: 'span 2' }}>
          <div className="card-header">
            <h3 className="card-title">
              {role === 'student'
                ? 'My Recent Innovation Ideas'
                : role === 'mentor'
                ? 'Assigned Ideas Queue'
                : 'Quick Administration'}
            </h3>
            <Link to={role === 'admin' ? '/admin' : '/ideas'} className="row text-xs fw-600" style={{ color: 'var(--primary)', gap: 4 }}>
              View all <ArrowRight size={13} />
            </Link>
          </div>

          {role === 'student' && (
            <div className="stack-sm">
              {(data.myIdeas || []).length === 0 ? (
                <p className="text-sm text-muted">You haven't submitted an idea yet. Start your first innovation!</p>
              ) : (
                data.myIdeas.slice(0, 6).map((idea) => (
                  <Link
                    key={idea._id}
                    to={`/ideas/${idea._id}`}
                    className="row-between"
                    style={{ padding: '10px 12px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)' }}
                  >
                    <div>
                      <div className="fw-600 text-sm">{idea.title}</div>
                      <div className="text-xs text-muted">{idea.category} · {idea.savedSources?.length || 0} sources</div>
                    </div>
                    <div className="row" style={{ gap: 8 }}>
                      {idea.evaluation?.overallScore != null && (
                        <span className="badge badge-indigo mono">{idea.evaluation.overallScore}/10</span>
                      )}
                      <StatusBadge status={idea.status} />
                      <FileDown size={14} color="var(--ink-faint)" title="Open to export PDF" />
                    </div>
                  </Link>
                ))
              )}
            </div>
          )}

          {role === 'mentor' && (
            <div className="stack-sm">
              {(data.assignedIdeas || []).length === 0 ? (
                <p className="text-sm text-muted">No ideas are assigned to you yet.</p>
              ) : (
                data.assignedIdeas.slice(0, 6).map((idea) => {
                  const needsReview = (data.pendingIdeas || []).some((p) => p._id === idea._id);
                  return (
                    <Link
                      key={idea._id}
                      to={`/ideas/${idea._id}`}
                      className="row-between"
                      style={{ padding: '10px 12px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)' }}
                    >
                      <div className="row" style={{ gap: 10 }}>
                        <Avatar name={idea.owner?.name} color={idea.owner?.avatarColor} size={30} />
                        <div>
                          <div className="fw-600 text-sm">{idea.title}</div>
                          <div className="text-xs text-muted">{idea.owner?.name} · {idea.category}</div>
                        </div>
                      </div>
                      <div className="row" style={{ gap: 6 }}>
                        {needsReview && <span className="badge badge-amber">Feedback Pending</span>}
                        <StatusBadge status={idea.status} />
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          )}

          {role === 'admin' && (
            <div className="grid-2">
              <Link to="/admin" className="card card-compact card-interactive">
                <strong className="text-sm">User Management</strong>
                <p className="text-xs text-muted mt-1" style={{ margin: '4px 0 0' }}>Search, block/unblock, and change roles.</p>
              </Link>
              <Link to="/admin?tab=moderation" className="card card-compact card-interactive">
                <strong className="text-sm">Content Moderation</strong>
                <p className="text-xs text-muted mt-1" style={{ margin: '4px 0 0' }}>Review flagged ideas & comments.</p>
              </Link>
              <Link to="/admin?tab=monitoring" className="card card-compact card-interactive">
                <strong className="text-sm">System Monitoring</strong>
                <p className="text-xs text-muted mt-1" style={{ margin: '4px 0 0' }}>Inspect API latency, AI usage & error logs.</p>
              </Link>
              <Link to="/admin?tab=audit" className="card card-compact card-interactive">
                <strong className="text-sm">Activity Audit Log</strong>
                <p className="text-xs text-muted mt-1" style={{ margin: '4px 0 0' }}>Trace all platform actions & security events.</p>
              </Link>
            </div>
          )}
        </div>

        {/* Recent Notifications */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Recent Notifications</h3>
            <Link to="/notifications" className="text-xs fw-600" style={{ color: 'var(--primary)' }}>All</Link>
          </div>
          {notifications.length === 0 ? (
            <p className="text-sm text-muted">No recent notifications.</p>
          ) : (
            <div className="stack-sm">
              {notifications.slice(0, 5).map((n) => (
                <Link
                  key={n._id}
                  to={n.link || '/notifications'}
                  style={{
                    padding: '9px 11px',
                    borderRadius: 'var(--radius-sm)',
                    background: n.isRead ? 'var(--surface-subtle)' : 'var(--primary-soft)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div className="fw-600 text-xs">{n.title}</div>
                  <div className="text-xs text-secondary" style={{ marginTop: 2 }}>{n.message}</div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
