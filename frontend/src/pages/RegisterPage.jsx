/**
 * Registration Page (Module 1)
 */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, UserPlus } from 'lucide-react';
import { useAuth, INTEREST_OPTIONS } from '../context/AuthContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student',
    college: '',
    skillsText: '',
    interests: [],
    bio: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const toggleInterest = (item) => {
    setForm((prev) => ({
      ...prev,
      interests: prev.interests.includes(item)
        ? prev.interests.filter((x) => x !== item)
        : [...prev.interests, item],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) {
      return setError('Password must be at least 6 characters.');
    }
    setSubmitting(true);
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
        college: form.college.trim(),
        skills: form.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        interests: form.interests,
        bio: form.bio.trim(),
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '32px 16px', display: 'grid', placeItems: 'center' }}>
      <div className="card card-lg" style={{ width: '100%', maxWidth: 660 }}>
        <div className="row" style={{ gap: 10, marginBottom: 18 }}>
          <div className="brand-mark">
            <Sparkles size={18} />
          </div>
          <div>
            <h2 style={{ fontSize: 21, fontWeight: 800 }}>Join SparkSphere</h2>
            <p className="text-muted text-sm" style={{ margin: 0 }}>Create your student or mentor innovator profile.</p>
          </div>
        </div>

        {error && <div className="alert alert-error mb-3">{error}</div>}

        <form onSubmit={handleSubmit} className="stack-md">
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input
                className="input"
                placeholder="e.g., Aarav Mehta"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Role *</label>
              <select
                className="select"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="student">Student Innovator</option>
                <option value="mentor">Mentor / Faculty Advisor</option>
              </select>
            </div>
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Email Address *</label>
              <input
                type="email"
                className="input"
                placeholder="you@university.edu"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password *</label>
              <input
                type="password"
                className="input"
                placeholder="Min 6 characters"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">College / Organization</label>
              <input
                className="input"
                placeholder="e.g., National Institute of Technology"
                value={form.college}
                onChange={(e) => setForm({ ...form, college: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Skills (comma-separated)</label>
              <input
                className="input"
                placeholder="React, Python, IoT, Figma"
                value={form.skillsText}
                onChange={(e) => setForm({ ...form, skillsText: e.target.value })}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Areas of Interest (multi-select)</label>
            <div className="row-wrap" style={{ gap: 7 }}>
              {INTEREST_OPTIONS.map((item) => (
                <button
                  type="button"
                  key={item}
                  className={`chip-btn ${form.interests.includes(item) ? 'selected' : ''}`}
                  onClick={() => toggleInterest(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Short Bio</label>
            <textarea
              className="textarea"
              style={{ minHeight: 74 }}
              placeholder="Tell teammates and mentors what you love building..."
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-lg" disabled={submitting} style={{ width: '100%' }}>
            <UserPlus size={16} />
            <span>{submitting ? 'Creating account...' : 'Create SparkSphere Account'}</span>
          </button>
        </form>

        <p className="text-sm text-muted" style={{ textAlign: 'center', marginTop: 18, marginBottom: 0 }}>
          Already registered?{' '}
          <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
