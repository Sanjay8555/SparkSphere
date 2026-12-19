/**
 * Dedicated Administrator Login Portal (/admin/login)
 * Strictly restricted to accounts with role === 'admin'.
 */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Lock, ArrowLeft, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AdminLoginPage() {
  const { adminLogin } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await adminLogin(email.trim(), password);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(145deg, #090d1a 0%, #1e1b4b 55%, #0f172a 100%)',
        display: 'grid',
        placeItems: 'center',
        padding: 24,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 440,
          background: '#0f172a',
          border: '1px solid rgba(148, 163, 184, 0.22)',
          borderRadius: 20,
          padding: 34,
          boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
          color: '#f8fafc',
        }}
      >
        <div className="row" style={{ gap: 12, marginBottom: 22 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: 'linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)',
              display: 'grid',
              placeItems: 'center',
              boxShadow: '0 8px 20px rgba(124, 58, 237, 0.35)',
              flexShrink: 0,
            }}
          >
            <ShieldCheck size={22} color="#fff" />
          </div>
          <div>
            <h1 style={{ color: '#fff', fontSize: 21, fontWeight: 800, margin: 0 }}>
              Admin Control Portal
            </h1>
            <p style={{ color: '#94a3b8', fontSize: 12.5, margin: '2px 0 0' }}>
              SparkSphere · Restricted Administrator Sign-In
            </p>
          </div>
        </div>

        <div
          className="row"
          style={{
            gap: 8,
            padding: '10px 12px',
            background: 'rgba(124, 58, 237, 0.14)',
            border: '1px solid rgba(124, 58, 237, 0.35)',
            borderRadius: 10,
            fontSize: 12,
            color: '#ddd6fe',
            marginBottom: 18,
          }}
        >
          <Lock size={14} style={{ flexShrink: 0 }} />
          <span>Only authorized administrator accounts are permitted here. All login attempts are logged.</span>
        </div>

        {error && (
          <div
            className="alert alert-error mb-3"
            style={{ background: 'rgba(225, 29, 72, 0.15)', borderColor: 'rgba(244, 63, 94, 0.4)', color: '#fecdd3' }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="stack-md">
          <div className="form-group">
            <label className="form-label" style={{ color: '#e2e8f0' }}>
              Administrator Email
            </label>
            <input
              type="email"
              className="input"
              style={{
                background: '#1e293b',
                borderColor: 'rgba(148, 163, 184, 0.28)',
                color: '#f8fafc',
              }}
              placeholder="admin@sparksphere.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" style={{ color: '#e2e8f0' }}>
              Password
            </label>
            <input
              type="password"
              className="input"
              style={{
                background: '#1e293b',
                borderColor: 'rgba(148, 163, 184, 0.28)',
                color: '#f8fafc',
              }}
              placeholder="Enter administrator password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-lg"
            disabled={submitting}
            style={{
              width: '100%',
              background: 'linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)',
              color: '#fff',
              boxShadow: '0 6px 18px rgba(79, 70, 229, 0.35)',
            }}
          >
            <span>{submitting ? 'Verifying...' : 'Sign in to Admin Portal'}</span>
            <ArrowRight size={16} />
          </button>
        </form>

        <div
          className="row-between"
          style={{
            marginTop: 22,
            paddingTop: 16,
            borderTop: '1px solid rgba(148, 163, 184, 0.18)',
            fontSize: 12.5,
          }}
        >
          <Link to="/login" className="row" style={{ color: '#94a3b8', gap: 5 }}>
            <ArrowLeft size={14} /> Student / Mentor Login
          </Link>
          <button
            type="button"
            onClick={() => {
              setEmail('admin@sparksphere.edu');
              setPassword('Password123!');
            }}
            style={{
              background: 'none',
              border: 'none',
              color: '#a78bfa',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              padding: 0,
            }}
          >
            Demo admin
          </button>
        </div>
      </div>
    </div>
  );
}
