/**
 * Login Page (Module 1)
 */
import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Sparkles, ArrowRight, Compass, BrainCircuit, Users, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('Password123!');
  };

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div className="row" style={{ gap: 10 }}>
          <div className="brand-mark">
            <Sparkles size={19} />
          </div>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 800 }}>
            Spark<span style={{ color: '#fbbf24' }}>Sphere</span>
          </span>
        </div>

        <div className="stack-lg" style={{ maxWidth: 460 }}>
          <h1 style={{ color: '#fff', fontSize: 38, lineHeight: 1.15, fontWeight: 800 }}>
            Turn student sparks into validated, research-backed innovations.
          </h1>
          <p style={{ color: 'rgba(226,232,240,0.85)', fontSize: 15, margin: 0 }}>
            Explore arXiv papers, Semantic Scholar, GitHub repos, and patents — then generate AI insights, similarity scorecards, weighted resource plans, and real-time mentor feedback.
          </p>

          <div className="stack-sm">
            {[
              { icon: Compass, text: 'Multi-source research explorer with caching & tabs' },
              { icon: BrainCircuit, text: 'AI synthesis, rubric evaluation & cosine similarity' },
              { icon: Users, text: 'Real-time team formation, chat & mentor reviews' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="row" style={{ color: 'rgba(241,245,249,0.92)', fontSize: 13.5 }}>
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 8,
                    background: 'rgba(255,255,255,0.12)',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <Icon size={15} color="#fbbf24" />
                </div>
                <span>{text}</span>
              </div>
            ))}
          </div>
        </div>

        <span style={{ color: 'rgba(148,163,184,0.8)', fontSize: 12 }}>
          SparkSphere · Student Innovation & Research Platform
        </span>
      </section>

      <section className="auth-form-side">
        <div className="auth-card">
          <div style={{ marginBottom: 22 }}>
            <h2 style={{ fontSize: 23, fontWeight: 800 }}>Welcome back</h2>
            <p className="text-muted text-sm mt-1">Sign in to continue to your SparkSphere workspace.</p>
          </div>

          {error && <div className="alert alert-error mb-3">{error}</div>}

          <form onSubmit={handleSubmit} className="stack-md">
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input
                type="email"
                className="input"
                placeholder="you@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                type="password"
                className="input"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary btn-lg" disabled={submitting} style={{ width: '100%' }}>
              <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
              <ArrowRight size={16} />
            </button>
          </form>

          <div
            style={{
              marginTop: 20,
              padding: 12,
              background: 'var(--surface-subtle)',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border)',
            }}
          >
            <div className="text-xs fw-600 text-muted mb-2">Demo Accounts (after running seed)</div>
            <div className="row-wrap" style={{ gap: 6 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => quickFill('student@sparksphere.edu')}>
                Student
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => quickFill('mentor@sparksphere.edu')}>
                Mentor
              </button>
            </div>
          </div>

          <div className="row-between" style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
            <span className="text-sm text-muted">
              New here?{' '}
              <Link to="/register" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                Create account
              </Link>
            </span>
            <Link
              to="/admin/login"
              className="row text-xs fw-600"
              style={{ color: 'var(--violet)', gap: 4 }}
            >
              <ShieldCheck size={14} /> Admin Portal
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
