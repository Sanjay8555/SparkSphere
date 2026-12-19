/**
 * Collaboration & Mentorship Tab Component (Module 7)
 * Team members, join requests, AI-suggested teammates, and Mentor Feedback with rating & remarks.
 */
import { useEffect, useState, useCallback } from 'react';
import { Users, UserPlus, Star, Check, X, Sparkles, GraduationCap } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Avatar, LoadingState } from './UI';

export default function IdeaCollaborationTab({ idea, onUpdated }) {
  const { user } = useAuth();
  const { showToast } = useSocket();

  const [suggestions, setSuggestions] = useState([]);
  const [requests, setRequests] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [joinMsg, setJoinMsg] = useState('');
  const [fbForm, setFbForm] = useState({ rating: 5, remarks: '', strengthsText: '', improvementsText: '' });
  const [submitting, setSubmitting] = useState(false);

  const isOwner = idea.owner?._id === user?._id || user?.role === 'admin';
  const isMember = (idea.teamMembers || []).some((m) => m._id === user?._id);
  const canLeaveFeedback = user?.role === 'mentor' || user?.role === 'admin';

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sugRes, reqRes, fbRes] = await Promise.all([
        api.get(`/ideas/${idea._id}/teammates/suggestions`),
        api.get(`/ideas/${idea._id}/requests`),
        api.get(`/ideas/${idea._id}/feedback`),
      ]);
      setSuggestions(sugRes.data.suggestions || []);
      setRequests(reqRes.data.requests || []);
      setFeedbacks(fbRes.data.feedbacks || []);
    } catch (_err) {
      // ignore partial failure
    } finally {
      setLoading(false);
    }
  }, [idea._id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const sendJoinRequest = async (targetUserId = null) => {
    try {
      await api.post(`/ideas/${idea._id}/requests`, {
        ...(targetUserId ? { targetUserId, message: 'Would love to collaborate on this SparkSphere idea!' } : { message: joinMsg }),
      });
      setJoinMsg('');
      showToast(targetUserId ? 'Team invitation sent!' : 'Join request sent to the idea owner!', 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const respondRequest = async (requestId, status) => {
    try {
      await api.patch(`/ideas/requests/${requestId}`, { status });
      showToast(`Request ${status}!`, 'success');
      const { data } = await api.get(`/ideas/${idea._id}`);
      onUpdated(data.idea);
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const submitFeedback = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await api.post(`/ideas/${idea._id}/feedback`, {
        rating: Number(fbForm.rating),
        remarks: fbForm.remarks.trim(),
        strengths: fbForm.strengthsText.split(',').map((s) => s.trim()).filter(Boolean),
        improvements: fbForm.improvementsText.split(',').map((s) => s.trim()).filter(Boolean),
      });
      setFeedbacks((prev) => [data.feedback, ...prev]);
      onUpdated({
        ...idea,
        mentorRatingAvg: data.mentorRatingAvg,
        mentorFeedbackCount: data.mentorFeedbackCount,
      });
      setFbForm({ rating: 5, remarks: '', strengthsText: '', improvementsText: '' });
      showToast('Mentor feedback submitted!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Loading team & mentorship details..." />;

  const pendingRequests = requests.filter((r) => r.status === 'pending');

  return (
    <div className="stack-lg">
      {/* Team Members & Join Action */}
      <div className="grid-2">
        <div className="card stack-md">
          <div className="row-between">
            <div className="row">
              <Users size={17} color="var(--primary)" />
              <h4 className="card-title">Project Team</h4>
            </div>
            <span className="badge badge-indigo">
              {(idea.teamMembers?.length || 0) + 1} member(s)
            </span>
          </div>

          <div className="stack-sm">
            <div className="row-between" style={{ padding: '10px 12px', background: 'var(--surface-subtle)', borderRadius: 'var(--radius-sm)' }}>
              <div className="row">
                <Avatar name={idea.owner?.name} color={idea.owner?.avatarColor} size={34} />
                <div>
                  <div className="fw-600 text-sm">{idea.owner?.name}</div>
                  <div className="text-xs text-muted">{idea.owner?.college || 'Owner'}</div>
                </div>
              </div>
              <span className="badge badge-indigo">Owner</span>
            </div>

            {(idea.teamMembers || []).map((m) => (
              <div key={m._id} className="row-between" style={{ padding: '10px 12px', background: 'var(--surface-subtle)', borderRadius: 'var(--radius-sm)' }}>
                <div className="row">
                  <Avatar name={m.name} color={m.avatarColor} size={34} />
                  <div>
                    <div className="fw-600 text-sm">{m.name}</div>
                    <div className="text-xs text-muted">{(m.skills || []).slice(0, 3).join(', ') || 'Collaborator'}</div>
                  </div>
                </div>
                <span className="badge badge-emerald">Member</span>
              </div>
            ))}

            {idea.assignedMentor && (
              <div className="row-between" style={{ padding: '10px 12px', background: 'var(--spark-soft)', borderRadius: 'var(--radius-sm)', border: '1px solid #fde68a' }}>
                <div className="row">
                  <Avatar name={idea.assignedMentor.name} color={idea.assignedMentor.avatarColor} size={34} />
                  <div>
                    <div className="fw-600 text-sm">{idea.assignedMentor.name}</div>
                    <div className="text-xs text-muted">Assigned Mentor</div>
                  </div>
                </div>
                <GraduationCap size={18} color="#b45309" />
              </div>
            )}
          </div>

          {!isOwner && !isMember && user?.role === 'student' && (
            <div className="stack-sm" style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
              <input
                className="input"
                placeholder="Introduce your skills & how you'd like to contribute..."
                value={joinMsg}
                onChange={(e) => setJoinMsg(e.target.value)}
              />
              <button className="btn btn-primary btn-sm" onClick={() => sendJoinRequest(null)}>
                <UserPlus size={14} /> Request to Join Team
              </button>
            </div>
          )}

          {/* Pending Requests */}
          {pendingRequests.length > 0 && (
            <div className="stack-sm" style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
              <div className="text-xs fw-600 text-muted">Pending Requests & Invites</div>
              {pendingRequests.map((req) => {
                const canRespond = isOwner || (req.type === 'invite' && req.requester?._id === user?._id);
                return (
                  <div key={req._id} style={{ padding: '10px 12px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)' }}>
                    <div className="row-between">
                      <div className="row" style={{ gap: 8 }}>
                        <Avatar name={req.requester?.name} color={req.requester?.avatarColor} size={28} />
                        <div>
                          <div className="text-sm fw-600">{req.requester?.name}</div>
                          <div className="text-xs text-muted">{req.type === 'invite' ? 'Invited by owner' : 'Requested to join'}</div>
                        </div>
                      </div>
                      {canRespond && (
                        <div className="row" style={{ gap: 6 }}>
                          <button className="btn btn-success btn-sm" onClick={() => respondRequest(req._id, 'accepted')}>
                            <Check size={13} /> Accept
                          </button>
                          <button className="btn btn-danger btn-sm" onClick={() => respondRequest(req._id, 'rejected')}>
                            <X size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                    {req.message && <p className="text-xs text-secondary mt-1" style={{ margin: '6px 0 0' }}>{req.message}</p>}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* AI-Suggested Teammates */}
        <div className="card stack-md">
          <div className="row">
            <Sparkles size={17} color="var(--primary)" />
            <h4 className="card-title">AI-Suggested Teammates</h4>
          </div>
          {suggestions.length === 0 ? (
            <p className="text-sm text-muted">No additional student candidates available right now.</p>
          ) : (
            <div className="stack-sm">
              {suggestions.map((sug) => (
                <div
                  key={sug.user._id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--surface-subtle)',
                  }}
                >
                  <div className="row-between">
                    <div className="row" style={{ gap: 9 }}>
                      <Avatar name={sug.user.name} color={sug.user.avatarColor} size={32} />
                      <div>
                        <div className="fw-600 text-sm">{sug.user.name}</div>
                        <div className="text-xs text-muted">{sug.reason}</div>
                      </div>
                    </div>
                    <span className="badge badge-indigo mono">{sug.matchScore}%</span>
                  </div>
                  <div className="row-between mt-2">
                    <div className="row-wrap" style={{ gap: 4 }}>
                      {(sug.user.skills || []).slice(0, 4).map((sk) => (
                        <span key={sk} className="tag">{sk}</span>
                      ))}
                    </div>
                    {isOwner && (
                      <button
                        className="btn btn-soft btn-sm"
                        onClick={() => sendJoinRequest(sug.user._id)}
                      >
                        <UserPlus size={13} /> Invite
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mentor Feedback */}
      <div className="card stack-md">
        <div className="row-between">
          <div className="row">
            <GraduationCap size={18} color="#b45309" />
            <h4 className="card-title">Mentor Feedback</h4>
          </div>
          {idea.mentorRatingAvg > 0 && (
            <span className="badge badge-amber">
              <Star size={12} fill="#f59e0b" color="#f59e0b" /> {idea.mentorRatingAvg}/5 ({idea.mentorFeedbackCount} review(s))
            </span>
          )}
        </div>

        {canLeaveFeedback && (
          <form onSubmit={submitFeedback} className="stack-sm" style={{ padding: 14, background: 'var(--surface-subtle)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
            <div className="row-between">
              <strong className="text-sm">Submit Mentor Review</strong>
              <select
                className="select"
                style={{ width: 'auto' }}
                value={fbForm.rating}
                onChange={(e) => setFbForm({ ...fbForm, rating: e.target.value })}
              >
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>{r} / 5 Stars</option>
                ))}
              </select>
            </div>
            <textarea
              className="textarea"
              placeholder="Write constructive feedback on problem clarity, architecture, feasibility, and next milestones..."
              value={fbForm.remarks}
              onChange={(e) => setFbForm({ ...fbForm, remarks: e.target.value })}
              required
              minLength={5}
            />
            <div className="grid-2">
              <input
                className="input"
                placeholder="Key strengths (comma-separated)"
                value={fbForm.strengthsText}
                onChange={(e) => setFbForm({ ...fbForm, strengthsText: e.target.value })}
              />
              <input
                className="input"
                placeholder="Suggested improvements (comma-separated)"
                value={fbForm.improvementsText}
                onChange={(e) => setFbForm({ ...fbForm, improvementsText: e.target.value })}
              />
            </div>
            <div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Post Mentor Feedback'}
              </button>
            </div>
          </form>
        )}

        {feedbacks.length === 0 ? (
          <p className="text-sm text-muted">No mentor feedback yet.</p>
        ) : (
          <div className="stack-sm">
            {feedbacks.map((fb) => (
              <div key={fb._id} style={{ padding: 14, borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                <div className="row-between mb-2">
                  <div className="row" style={{ gap: 9 }}>
                    <Avatar name={fb.mentor?.name} color={fb.mentor?.avatarColor} size={30} />
                    <div>
                      <div className="fw-600 text-sm">{fb.mentor?.name}</div>
                      <div className="text-xs text-muted">{new Date(fb.createdAt).toLocaleString()}</div>
                    </div>
                  </div>
                  <div className="row" style={{ gap: 2 }}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        size={14}
                        fill={s <= fb.rating ? '#f59e0b' : 'none'}
                        color={s <= fb.rating ? '#f59e0b' : '#cbd5e1'}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-sm text-secondary" style={{ margin: 0 }}>{fb.remarks}</p>
                {(fb.strengths?.length > 0 || fb.improvements?.length > 0) && (
                  <div className="row-wrap mt-2" style={{ gap: 6 }}>
                    {(fb.strengths || []).map((st, i) => (
                      <span key={`s-${i}`} className="badge badge-emerald">✓ {st}</span>
                    ))}
                    {(fb.improvements || []).map((im, i) => (
                      <span key={`i-${i}`} className="badge badge-amber">→ {im}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
