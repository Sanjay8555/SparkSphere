/**
 * Create / Edit Innovation Idea Form Page (Module 2)
 */
import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Save, ArrowLeft } from 'lucide-react';
import api from '../api/client';
import { useSocket } from '../context/SocketContext';
import { LoadingState, ALL_STATUSES } from '../components/UI';

export default function IdeaFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useSocket();

  const [categories, setCategories] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    title: '',
    category: 'AI / Machine Learning',
    status: 'Draft',
    tagsText: '',
    problemStatement: '',
    description: '',
    expectedImpact: '',
    teamSize: 2,
    budgetUsd: 0,
    assignedMentor: '',
    statusNote: '',
  });

  useEffect(() => {
    Promise.all([api.get('/ideas/meta'), api.get('/auth/mentors')])
      .then(([metaRes, mentorRes]) => {
        setCategories(metaRes.data.categories || []);
        setMentors(mentorRes.data.mentors || []);
      })
      .catch(() => {});

    if (isEdit) {
      api
        .get(`/ideas/${id}`)
        .then(({ data }) => {
          const idea = data.idea;
          setForm({
            title: idea.title || '',
            category: idea.category || 'AI / Machine Learning',
            status: idea.status || 'Draft',
            tagsText: (idea.tags || []).join(', '),
            problemStatement: idea.problemStatement || '',
            description: idea.description || '',
            expectedImpact: idea.expectedImpact || '',
            teamSize: idea.teamSize || 2,
            budgetUsd: idea.budgetUsd || 0,
            assignedMentor: idea.assignedMentor?._id || '',
            statusNote: '',
          });
        })
        .catch((err) => setError(err.message))
        .finally(() => setLoading(false));
    }
  }, [id, isEdit]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    const payload = {
      title: form.title.trim(),
      category: form.category,
      status: form.status,
      tags: form.tagsText.split(',').map((t) => t.trim()).filter(Boolean),
      problemStatement: form.problemStatement.trim(),
      description: form.description.trim(),
      expectedImpact: form.expectedImpact.trim(),
      teamSize: Number(form.teamSize) || 2,
      budgetUsd: Number(form.budgetUsd) || 0,
      assignedMentor: form.assignedMentor || null,
      ...(form.statusNote.trim() ? { statusNote: form.statusNote.trim() } : {}),
    };

    try {
      if (isEdit) {
        await api.put(`/ideas/${id}`, payload);
        showToast('Idea updated successfully!', 'success');
        navigate(`/ideas/${id}`);
      } else {
        const { data } = await api.post('/ideas', payload);
        showToast('Innovation idea submitted!', 'success');
        navigate(`/ideas/${data.idea._id}`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading idea details..." />;

  return (
    <div className="stack-lg" style={{ maxWidth: 880, margin: '0 auto' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <Link to={isEdit ? `/ideas/${id}` : '/ideas'} className="row text-sm text-muted mb-2" style={{ gap: 6 }}>
            <ArrowLeft size={15} /> Back
          </Link>
          <h1 className="page-title">{isEdit ? 'Edit Innovation Idea' : 'Submit Innovation Idea'}</h1>
          <p className="page-subtitle">
            Provide clear problem framing so our research explorer and AI evaluator produce richer insights.
          </p>
        </div>
      </div>

      <div className="card card-lg">
        {error && <div className="alert alert-error mb-3">{error}</div>}

        <form onSubmit={handleSubmit} className="stack-md">
          <div className="form-group">
            <label className="form-label">Idea Title *</label>
            <input
              className="input"
              placeholder="e.g., SolarGrid Micro — AI Campus Energy Optimizer"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
              minLength={5}
            />
          </div>

          <div className="grid-3">
            <div className="form-group">
              <label className="form-label">Category / Domain *</label>
              <select
                className="select"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Status</label>
              <select
                className="select"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {ALL_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Assign Mentor (Optional)</label>
              <select
                className="select"
                value={form.assignedMentor}
                onChange={(e) => setForm({ ...form, assignedMentor: e.target.value })}
              >
                <option value="">No mentor assigned yet</option>
                {mentors.map((m) => (
                  <option key={m._id} value={m._id}>{m.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Problem Statement *</label>
            <textarea
              className="textarea"
              placeholder="What specific pain point or gap are you solving, and who experiences it?"
              value={form.problemStatement}
              onChange={(e) => setForm({ ...form, problemStatement: e.target.value })}
              required
              minLength={10}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Proposed Solution / Description *</label>
            <textarea
              className="textarea"
              style={{ minHeight: 130 }}
              placeholder="Describe how your solution works, key features, technical approach, and target architecture..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
              minLength={20}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Expected Impact *</label>
            <textarea
              className="textarea"
              placeholder="Quantify the expected social, academic, environmental, or economic outcomes..."
              value={form.expectedImpact}
              onChange={(e) => setForm({ ...form, expectedImpact: e.target.value })}
              required
              minLength={10}
            />
          </div>

          <div className="grid-3">
            <div className="form-group">
              <label className="form-label">Tags (comma-separated)</label>
              <input
                className="input"
                placeholder="ai, iot, solar, sustainability"
                value={form.tagsText}
                onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Team Size</label>
              <input
                type="number"
                min={1}
                max={20}
                className="input"
                value={form.teamSize}
                onChange={(e) => setForm({ ...form, teamSize: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Estimated Budget (USD)</label>
              <input
                type="number"
                min={0}
                className="input"
                value={form.budgetUsd}
                onChange={(e) => setForm({ ...form, budgetUsd: e.target.value })}
              />
            </div>
          </div>

          {isEdit && (
            <div className="form-group">
              <label className="form-label">Timeline Note (Optional)</label>
              <input
                className="input"
                placeholder="Add a brief note if you are updating the idea status..."
                value={form.statusNote}
                onChange={(e) => setForm({ ...form, statusNote: e.target.value })}
              />
            </div>
          )}

          <div className="row" style={{ justifyContent: 'flex-end', paddingTop: 10 }}>
            <Link to={isEdit ? `/ideas/${id}` : '/ideas'} className="btn btn-secondary">
              Cancel
            </Link>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={15} />
              <span>{saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Innovation Idea'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
