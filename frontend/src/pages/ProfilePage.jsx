/**
 * Profile View, Edit & Security Page (Module 1)
 * Accessible to ALL roles: Student, Mentor, and Admin can edit their own profile and password.
 */
import { useState, useEffect } from 'react';
import { Save, GraduationCap, Mail, Sparkles, Lock } from 'lucide-react';
import api from '../api/client';
import { useAuth, INTEREST_OPTIONS } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Avatar, RoleBadge } from '../components/UI';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { showToast } = useSocket();

  const [form, setForm] = useState({
    name: '',
    college: '',
    skillsText: '',
    interests: [],
    bio: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdError, setPwdError] = useState('');

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        college: user.college || '',
        skillsText: (user.skills || []).join(', '),
        interests: user.interests || [],
        bio: user.bio || '',
      });
    }
  }, [user]);

  const isMentor = user?.role === 'mentor';
  const isAdmin = user?.role === 'admin';

  const toggleInterest = (item) => {
    setForm((prev) => ({
      ...prev,
      interests: prev.interests.includes(item)
        ? prev.interests.filter((x) => x !== item)
        : [...prev.interests, item],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await updateProfile({
        name: form.name.trim(),
        college: form.college.trim(),
        skills: form.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        interests: form.interests,
        bio: form.bio.trim(),
      });
      showToast('Profile updated successfully!', 'success');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwdError('');
    if (pwdForm.newPassword.length < 6) {
      return setPwdError('New password must be at least 6 characters.');
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      return setPwdError('New password and confirmation do not match.');
    }
    setSavingPwd(true);
    try {
      await api.put('/auth/password', {
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showToast('Password updated successfully!', 'success');
    } catch (err) {
      setPwdError(err.message);
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Profile & Account Settings</h1>
          <p className="page-subtitle">
            {isMentor
              ? 'Update your mentorship expertise, focus areas, and bio so student teams can find the right guidance.'
              : isAdmin
              ? 'Manage your administrator profile and account security.'
              : "Your skills and interests power SparkSphere's AI teammate matching."}
          </p>
        </div>
      </div>

      <div className="grid-3" style={{ alignItems: 'start' }}>
        <div className="card stack-md">
          <div className="row" style={{ gap: 14 }}>
            <Avatar name={user?.name} color={user?.avatarColor} size={58} />
            <div>
              <h3 style={{ fontSize: 18 }}>{user?.name}</h3>
              <div className="mt-1">
                <RoleBadge role={user?.role} />
              </div>
            </div>
          </div>

          <div className="stack-sm text-sm text-secondary">
            <div className="row">
              <Mail size={15} color="var(--ink-muted)" />
              <span>{user?.email}</span>
            </div>
            <div className="row">
              <GraduationCap size={15} color="var(--ink-muted)" />
              <span>{user?.college || 'College / Organization not set'}</span>
            </div>
          </div>

          {user?.bio && (
            <p className="text-sm text-secondary" style={{ margin: 0, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
              {user.bio}
            </p>
          )}

          <div>
            <div className="text-xs fw-600 text-muted mb-2">{isMentor ? 'Mentorship Expertise' : 'Skills'}</div>
            <div className="row-wrap" style={{ gap: 6 }}>
              {(user?.skills || []).length ? (
                user.skills.map((s) => (
                  <span key={s} className="tag">{s}</span>
                ))
              ) : (
                <span className="text-xs text-muted">Add {isMentor ? 'expertise areas' : 'skills'} on the right.</span>
              )}
            </div>
          </div>

          <div>
            <div className="text-xs fw-600 text-muted mb-2">{isMentor ? 'Mentoring Domains' : 'Areas of Interest'}</div>
            <div className="row-wrap" style={{ gap: 6 }}>
              {(user?.interests || []).length ? (
                user.interests.map((i) => (
                  <span key={i} className="badge badge-indigo">
                    <Sparkles size={11} /> {i}
                  </span>
                ))
              ) : (
                <span className="text-xs text-muted">Select domains on the right.</span>
              )}
            </div>
          </div>
        </div>

        <div className="stack-md" style={{ gridColumn: 'span 2' }}>
          <div className="card">
            <h3 className="card-title mb-3">Edit Profile</h3>
            {error && <div className="alert alert-error mb-3">{error}</div>}

            <form onSubmit={handleSave} className="stack-md">
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Full Name</label>
                  <input
                    className="input"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    minLength={2}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">College / Organization</label>
                  <input
                    className="input"
                    value={form.college}
                    onChange={(e) => setForm({ ...form, college: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">
                  {isMentor ? 'Expertise & Mentorship Areas' : 'Skills'}
                </label>
                <input
                  className="input"
                  placeholder={isMentor ? 'System Architecture, AI Research, Grant Writing' : 'React, Node.js, Python, Machine Learning, Figma'}
                  value={form.skillsText}
                  onChange={(e) => setForm({ ...form, skillsText: e.target.value })}
                />
                <span className="form-hint">Separate items with commas.</span>
              </div>

              <div className="form-group">
                <label className="form-label">
                  {isMentor ? 'Domains You Mentor (Multi-select)' : 'Areas of Interest (Multi-select)'}
                </label>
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
                <label className="form-label">Bio</label>
                <textarea
                  className="textarea"
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  maxLength={600}
                />
                <span className="form-hint">{form.bio.length}/600 characters</span>
              </div>

              <div>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  <Save size={15} />
                  <span>{saving ? 'Saving changes...' : 'Save Profile'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Password Update Card (Available to All Roles) */}
          <div className="card">
            <div className="row mb-3">
              <Lock size={17} color="var(--primary)" />
              <h3 className="card-title">Change Password</h3>
            </div>
            {pwdError && <div className="alert alert-error mb-3">{pwdError}</div>}
            <form onSubmit={handlePasswordChange} className="stack-md">
              <div className="grid-3">
                <div className="form-group">
                  <label className="form-label">Current Password</label>
                  <input
                    type="password"
                    className="input"
                    value={pwdForm.currentPassword}
                    onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">New Password</label>
                  <input
                    type="password"
                    className="input"
                    value={pwdForm.newPassword}
                    onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                    required
                    minLength={6}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Confirm New Password</label>
                  <input
                    type="password"
                    className="input"
                    value={pwdForm.confirmPassword}
                    onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                    required
                    minLength={6}
                  />
                </div>
              </div>
              <div>
                <button type="submit" className="btn btn-secondary" disabled={savingPwd}>
                  {savingPwd ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
