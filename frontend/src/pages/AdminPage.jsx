/**
 * Admin Control Center (Module 9 — Full Platform Access)
 * Strictly restricted to admin role.
 * Tabs: Users (CRUD + edit profile) | Ideas & Mentors | Moderation | System Monitoring | Audit Log
 */
import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  ShieldCheck,
  Users,
  Lightbulb,
  Flag,
  Activity,
  History,
  Search,
  Ban,
  CheckCircle2,
  Trash2,
  UserPlus,
  Edit3,
  RotateCcw,
  ExternalLink,
  UserCheck,
  RefreshCw,
} from 'lucide-react';
import api from '../api/client';
import { useAuth, INTEREST_OPTIONS } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Avatar, RoleBadge, StatusBadge, LoadingState, Modal, ALL_STATUSES } from '../components/UI';

const TABS = [
  { key: 'active', label: 'Active Users', icon: UserCheck },
  { key: 'users', label: 'User Management', icon: Users },
  { key: 'ideas', label: 'All Ideas & Mentors', icon: Lightbulb },
  { key: 'moderation', label: 'Content Moderation', icon: Flag },
  { key: 'monitoring', label: 'System Monitoring', icon: Activity },
  { key: 'audit', label: 'Audit Log', icon: History },
];

function formatRelativeTime(iso) {
  if (!iso) return 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} min ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} hr ago`;
  return `${Math.floor(diffSec / 86400)} day(s) ago`;
}

function ActivityBadge({ status }) {
  if (status === 'online') return <span className="badge badge-emerald">● Online Now</span>;
  if (status === 'active_24h') return <span className="badge badge-sky">Active Today</span>;
  if (status === 'active_7d') return <span className="badge badge-indigo">Active (7d)</span>;
  if (status === 'blocked') return <span className="badge badge-rose">Blocked</span>;
  return <span className="badge badge-slate">Inactive</span>;
}

const EMPTY_USER_FORM = {
  name: '',
  email: '',
  password: '',
  role: 'student',
  college: '',
  skillsText: '',
  interests: [],
  bio: '',
};

export default function AdminPage() {
  const { user: currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'active';
  const { showToast } = useSocket();

  const [loading, setLoading] = useState(true);
  const [activeData, setActiveData] = useState({ counts: {}, users: [] });
  const [activityFilter, setActivityFilter] = useState('all');
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  // Create / Edit User Modal state
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [userForm, setUserForm] = useState(EMPTY_USER_FORM);
  const [savingUser, setSavingUser] = useState(false);

  // All Ideas & Mentors Control state
  const [allIdeas, setAllIdeas] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [ideaSearch, setIdeaSearch] = useState('');
  const [ideaStatusFilter, setIdeaStatusFilter] = useState('all');

  const [moderation, setModeration] = useState({ flaggedIdeas: [], flaggedComments: [], recentIdeas: [] });
  const [monitoring, setMonitoring] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditFilter, setAuditFilter] = useState('');

  const loadTab = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === 'active') {
        const { data } = await api.get('/admin/active-users');
        setActiveData({ counts: data.counts || {}, users: data.users || [] });
      } else if (activeTab === 'users') {
        const { data } = await api.get('/admin/users', {
          params: {
            ...(userSearch.trim() ? { search: userSearch.trim() } : {}),
            ...(roleFilter !== 'all' ? { role: roleFilter } : {}),
            limit: 100,
          },
        });
        setUsers(data.users || []);
      } else if (activeTab === 'ideas') {
        const { data } = await api.get('/admin/ideas', {
          params: {
            ...(ideaSearch.trim() ? { search: ideaSearch.trim() } : {}),
            ...(ideaStatusFilter !== 'all' ? { status: ideaStatusFilter } : {}),
            includeRemoved: 'true',
          },
        });
        setAllIdeas(data.ideas || []);
        setMentors(data.mentors || []);
      } else if (activeTab === 'moderation') {
        const { data } = await api.get('/admin/moderation');
        setModeration(data);
      } else if (activeTab === 'monitoring') {
        const { data } = await api.get('/admin/monitoring');
        setMonitoring(data);
      } else if (activeTab === 'audit') {
        const { data } = await api.get('/admin/audit-logs', {
          params: { ...(auditFilter.trim() ? { action: auditFilter.trim() } : {}), limit: 50 },
        });
        setAuditLogs(data.logs || []);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [activeTab, userSearch, roleFilter, ideaSearch, ideaStatusFilter, auditFilter, showToast]);

  useEffect(() => {
    const t = setTimeout(loadTab, 180);
    return () => clearTimeout(t);
  }, [loadTab]);

  // Auto-refresh active users every 20 seconds so counts stay live
  useEffect(() => {
    if (activeTab !== 'active' && activeTab !== 'monitoring') return undefined;
    const id = setInterval(loadTab, 20000);
    return () => clearInterval(id);
  }, [activeTab, loadTab]);

  // --- User CRUD Handlers ---
  const openCreateUser = () => {
    setEditingUser(null);
    setUserForm(EMPTY_USER_FORM);
    setUserModalOpen(true);
  };

  const openEditUser = (u) => {
    setEditingUser(u);
    setUserForm({
      name: u.name || '',
      email: u.email || '',
      password: '',
      role: u.role || 'student',
      college: u.college || '',
      skillsText: (u.skills || []).join(', '),
      interests: u.interests || [],
      bio: u.bio || '',
    });
    setUserModalOpen(true);
  };

  const toggleFormInterest = (item) => {
    setUserForm((prev) => ({
      ...prev,
      interests: prev.interests.includes(item)
        ? prev.interests.filter((x) => x !== item)
        : [...prev.interests, item],
    }));
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    setSavingUser(true);
    try {
      const payload = {
        name: userForm.name.trim(),
        role: userForm.role,
        college: userForm.college.trim(),
        skills: userForm.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        interests: userForm.interests,
        bio: userForm.bio.trim(),
      };
      if (editingUser) {
        const { data } = await api.patch(`/admin/users/${editingUser._id}`, payload);
        setUsers((prev) => prev.map((u) => (u._id === editingUser._id ? data.user : u)));
        showToast(`Updated profile for ${data.user.name}.`, 'success');
      } else {
        const { data } = await api.post('/admin/users', {
          ...payload,
          email: userForm.email.trim(),
          password: userForm.password,
        });
        setUsers((prev) => [data.user, ...prev]);
        showToast(`Created ${data.user.role} account for ${data.user.name}.`, 'success');
      }
      setUserModalOpen(false);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingUser(false);
    }
  };

  const handleToggleBlock = async (user) => {
    try {
      const { data } = await api.patch(`/admin/users/${user._id}/block`, { isBlocked: !user.isBlocked });
      setUsers((prev) => prev.map((u) => (u._id === user._id ? data.user : u)));
      showToast(`${user.name} ${data.user.isBlocked ? 'blocked' : 'unblocked'}.`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRoleChange = async (userId, role) => {
    try {
      const { data } = await api.patch(`/admin/users/${userId}/role`, { role });
      setUsers((prev) => prev.map((u) => (u._id === userId ? data.user : u)));
      showToast(`Role updated to ${role}.`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Permanently delete user "${u.name}" (${u.email}) and their associated records?`)) return;
    try {
      await api.delete(`/admin/users/${u._id}`);
      setUsers((prev) => prev.filter((x) => x._id !== u._id));
      showToast(`Deleted user ${u.email}.`, 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // --- All-Access Idea Control Handlers ---
  const handleAdminUpdateIdea = async (ideaId, patch, toastMsg) => {
    try {
      const { data } = await api.patch(`/admin/ideas/${ideaId}`, patch);
      setAllIdeas((prev) => prev.map((i) => (i._id === ideaId ? data.idea : i)));
      showToast(toastMsg || 'Idea updated.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleModerateIdea = async (ideaId, action) => {
    const reason = action === 'flag' ? window.prompt('Moderation flag reason:') || 'Policy review' : '';
    try {
      await api.patch(`/admin/moderation/ideas/${ideaId}`, { action, reason });
      showToast(`Idea ${action} action completed.`, 'success');
      loadTab();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleModerateComment = async (commentId, action) => {
    try {
      await api.patch(`/admin/moderation/comments/${commentId}`, { action });
      showToast(`Comment ${action} action completed.`, 'success');
      loadTab();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <div className="row" style={{ gap: 8 }}>
            <ShieldCheck size={24} color="var(--primary)" />
            <h1 className="page-title">Admin Control Center</h1>
            <span className="badge badge-violet">Full Access</span>
          </div>
          <p className="page-subtitle">
            Manage all users & profiles, assign mentors, override idea statuses, moderate content, monitor API/AI usage, and audit logs.
          </p>
        </div>
        {activeTab === 'users' && (
          <button className="btn btn-primary" onClick={openCreateUser}>
            <UserPlus size={15} /> Create User
          </button>
        )}
      </div>

      <div className="tabs" style={{ marginBottom: 0 }}>
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              className={`tab-btn ${activeTab === t.key ? 'active' : ''}`}
              onClick={() => setSearchParams({ tab: t.key })}
            >
              <Icon size={15} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ACTIVE USERS TAB */}
      {activeTab === 'active' && (
        loading ? (
          <LoadingState label="Checking live user activity..." />
        ) : (
          <div className="stack-lg">
            <div className="grid-4">
              <div className="stat-card">
                <div>
                  <div className="stat-label">Online Now (5 min)</div>
                  <div className="stat-value" style={{ color: 'var(--emerald)' }}>
                    {activeData.counts.onlineNow || 0}
                  </div>
                  <div className="stat-meta">Auto-refreshes every 20s</div>
                </div>
              </div>
              <div className="stat-card">
                <div>
                  <div className="stat-label">Active Today (24h)</div>
                  <div className="stat-value" style={{ color: 'var(--sky)' }}>
                    {activeData.counts.active24h || 0}
                  </div>
                  <div className="stat-meta">Signed in last 24 hours</div>
                </div>
              </div>
              <div className="stat-card">
                <div>
                  <div className="stat-label">Active This Week (7d)</div>
                  <div className="stat-value" style={{ color: 'var(--primary)' }}>
                    {activeData.counts.active7d || 0}
                  </div>
                  <div className="stat-meta">Out of {activeData.counts.totalUsers || 0} total users</div>
                </div>
              </div>
              <div className="stat-card">
                <div>
                  <div className="stat-label">Inactive / Blocked</div>
                  <div className="stat-value">
                    {(activeData.counts.inactive || 0) + (activeData.counts.blocked || 0)}
                  </div>
                  <div className="stat-meta">{activeData.counts.blocked || 0} blocked account(s)</div>
                </div>
              </div>
            </div>

            <div className="card stack-md">
              <div className="row-between">
                <div className="row-wrap" style={{ gap: 6 }}>
                  {[
                    { key: 'all', label: `All (${activeData.users.length})` },
                    { key: 'online', label: `Online Now (${activeData.counts.onlineNow || 0})` },
                    { key: 'active_24h', label: `Today (${activeData.counts.active24h || 0})` },
                    { key: 'active_7d', label: `Last 7d (${activeData.counts.active7d || 0})` },
                    { key: 'inactive', label: `Inactive (${activeData.counts.inactive || 0})` },
                  ].map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      className={`btn btn-sm ${activityFilter === f.key ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setActivityFilter(f.key)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <button className="btn btn-soft btn-sm" onClick={loadTab}>
                  <RefreshCw size={13} /> Refresh Now
                </button>
              </div>

              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Role</th>
                      <th>College</th>
                      <th>Activity Status</th>
                      <th>Last Active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeData.users
                      .filter((u) => {
                        if (activityFilter === 'all') return true;
                        if (activityFilter === 'online') return u.activityStatus === 'online';
                        if (activityFilter === 'active_24h') {
                          return u.activityStatus === 'online' || u.activityStatus === 'active_24h';
                        }
                        if (activityFilter === 'active_7d') {
                          return ['online', 'active_24h', 'active_7d'].includes(u.activityStatus);
                        }
                        return u.activityStatus === 'inactive';
                      })
                      .map((u) => (
                        <tr key={u._id}>
                          <td>
                            <div className="row" style={{ gap: 10 }}>
                              <Avatar name={u.name} color={u.avatarColor} size={32} />
                              <div>
                                <div className="fw-600">
                                  {u.name} {u._id === currentUser?._id && <span className="text-xs text-muted">(you)</span>}
                                </div>
                                <div className="text-xs text-muted">{u.email}</div>
                              </div>
                            </div>
                          </td>
                          <td><RoleBadge role={u.role} /></td>
                          <td className="text-sm text-secondary">{u.college || '—'}</td>
                          <td><ActivityBadge status={u.activityStatus} /></td>
                          <td>
                            <div className="fw-600 text-xs">{formatRelativeTime(u.lastActiveAt)}</div>
                            <div className="text-xs text-muted">
                              {u.lastActiveAt ? new Date(u.lastActiveAt).toLocaleString() : 'Never'}
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )
      )}

      {/* USERS TAB */}
      {activeTab === 'users' && (
        <div className="stack-md">
          <div className="card card-compact row-wrap" style={{ gap: 10 }}>
            <div style={{ position: 'relative', flex: '1 1 240px' }}>
              <Search size={15} color="var(--ink-faint)" style={{ position: 'absolute', left: 11, top: 11 }} />
              <input
                className="input"
                style={{ paddingLeft: 34 }}
                placeholder="Search users by name, email, or college..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
            </div>
            <select className="select" style={{ width: 'auto' }} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="all">All Roles</option>
              <option value="student">Student</option>
              <option value="mentor">Mentor</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          {loading ? (
            <LoadingState label="Loading users..." />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>College</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Last Active</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const isSelf = u._id === currentUser?._id;
                    return (
                      <tr key={u._id}>
                        <td>
                          <div className="row" style={{ gap: 10 }}>
                            <Avatar name={u.name} color={u.avatarColor} size={30} />
                            <div>
                              <div className="fw-600">{u.name} {isSelf && <span className="text-xs text-muted">(you)</span>}</div>
                              <div className="text-xs text-muted">{u.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="text-sm text-secondary">{u.college || '—'}</td>
                        <td>
                          <select
                            className="select"
                            style={{ width: 'auto', padding: '4px 8px', fontSize: 12 }}
                            value={u.role}
                            onChange={(e) => handleRoleChange(u._id, e.target.value)}
                          >
                            <option value="student">student</option>
                            <option value="mentor">mentor</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>
                        <td>
                          <span className={`badge ${u.isBlocked ? 'badge-rose' : 'badge-emerald'}`}>
                            {u.isBlocked ? 'Blocked' : 'Active'}
                          </span>
                        </td>
                        <td className="text-xs text-muted">
                          {u.lastActiveAt ? new Date(u.lastActiveAt).toLocaleDateString() : '—'}
                        </td>
                        <td>
                          <div className="row" style={{ gap: 6 }}>
                            <button className="btn btn-soft btn-sm" onClick={() => openEditUser(u)} title="Edit profile">
                              <Edit3 size={13} /> Edit
                            </button>
                            {!isSelf && (
                              <>
                                <button
                                  className={`btn btn-sm ${u.isBlocked ? 'btn-success' : 'btn-secondary'}`}
                                  onClick={() => handleToggleBlock(u)}
                                >
                                  {u.isBlocked ? <CheckCircle2 size={13} /> : <Ban size={13} />}
                                </button>
                                <button
                                  className="btn btn-danger btn-sm"
                                  onClick={() => handleDeleteUser(u)}
                                  title="Delete user"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ALL IDEAS & MENTORS TAB */}
      {activeTab === 'ideas' && (
        <div className="stack-md">
          <div className="card card-compact row-wrap" style={{ gap: 10 }}>
            <div style={{ position: 'relative', flex: '1 1 240px' }}>
              <Search size={15} color="var(--ink-faint)" style={{ position: 'absolute', left: 11, top: 11 }} />
              <input
                className="input"
                style={{ paddingLeft: 34 }}
                placeholder="Search ideas by title or category..."
                value={ideaSearch}
                onChange={(e) => setIdeaSearch(e.target.value)}
              />
            </div>
            <select
              className="select"
              style={{ width: 'auto' }}
              value={ideaStatusFilter}
              onChange={(e) => setIdeaStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {loading ? (
            <LoadingState label="Loading all platform ideas..." />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Idea</th>
                    <th>Owner</th>
                    <th>Status Override</th>
                    <th>Assigned Mentor</th>
                    <th>State</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {allIdeas.map((idea) => (
                    <tr key={idea._id} style={{ opacity: idea.isRemoved ? 0.65 : 1 }}>
                      <td>
                        <div className="fw-600 text-sm">{idea.title}</div>
                        <div className="text-xs text-muted">{idea.category}</div>
                      </td>
                      <td className="text-sm text-secondary">{idea.owner?.name || '—'}</td>
                      <td>
                        <select
                          className="select"
                          style={{ width: 'auto', padding: '4px 8px', fontSize: 12 }}
                          value={idea.status}
                          onChange={(e) =>
                            handleAdminUpdateIdea(idea._id, { status: e.target.value }, `Status set to ${e.target.value}.`)
                          }
                        >
                          {ALL_STATUSES.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select
                          className="select"
                          style={{ width: 'auto', minWidth: 150, padding: '4px 8px', fontSize: 12 }}
                          value={idea.assignedMentor?._id || ''}
                          onChange={(e) =>
                            handleAdminUpdateIdea(
                              idea._id,
                              { assignedMentor: e.target.value || null },
                              e.target.value ? 'Mentor assigned!' : 'Mentor unassigned.'
                            )
                          }
                        >
                          <option value="">Unassigned</option>
                          {mentors.map((m) => (
                            <option key={m._id} value={m._id}>{m.name}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        {idea.isRemoved ? (
                          <span className="badge badge-slate">Removed</span>
                        ) : idea.isFlagged ? (
                          <span className="badge badge-rose">Flagged</span>
                        ) : (
                          <span className="badge badge-emerald">Active</span>
                        )}
                      </td>
                      <td>
                        <div className="row" style={{ gap: 6 }}>
                          {!idea.isRemoved && (
                            <>
                              <Link to={`/ideas/${idea._id}`} className="btn btn-secondary btn-sm" title="Open idea">
                                <ExternalLink size={13} />
                              </Link>
                              <Link to={`/ideas/${idea._id}/edit`} className="btn btn-soft btn-sm" title="Edit idea">
                                <Edit3 size={13} />
                              </Link>
                            </>
                          )}
                          {idea.isRemoved ? (
                            <button
                              className="btn btn-success btn-sm"
                              onClick={() => handleAdminUpdateIdea(idea._id, { isRemoved: false }, 'Idea restored!')}
                            >
                              <RotateCcw size={13} /> Restore
                            </button>
                          ) : (
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => handleAdminUpdateIdea(idea._id, { isRemoved: true }, 'Idea removed.')}
                              title="Remove idea"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* MODERATION TAB */}
      {activeTab === 'moderation' && (
        loading ? <LoadingState label="Loading moderation queue..." /> : (
          <div className="stack-lg">
            <div className="grid-2">
              <div className="card">
                <h4 className="card-title mb-3">Flagged Ideas ({moderation.flaggedIdeas?.length || 0})</h4>
                {(moderation.flaggedIdeas || []).length === 0 ? (
                  <p className="text-sm text-muted">No reported ideas pending review.</p>
                ) : (
                  <div className="stack-sm">
                    {moderation.flaggedIdeas.map((idea) => (
                      <div key={idea._id} style={{ padding: 12, border: '1px solid #fecdd3', background: 'var(--rose-soft)', borderRadius: 'var(--radius-sm)' }}>
                        <div className="row-between">
                          <Link to={`/ideas/${idea._id}`} className="fw-600 text-sm">{idea.title}</Link>
                          <span className="badge badge-rose">Flagged</span>
                        </div>
                        <p className="text-xs mt-1" style={{ margin: '4px 0 8px' }}>Reason: {idea.flagReason}</p>
                        <div className="row" style={{ gap: 6 }}>
                          <button className="btn btn-success btn-sm" onClick={() => handleModerateIdea(idea._id, 'unflag')}>Approve</button>
                          <button className="btn btn-danger btn-sm" onClick={() => handleModerateIdea(idea._id, 'remove')}>Remove</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="card">
                <h4 className="card-title mb-3">Flagged Comments ({moderation.flaggedComments?.length || 0})</h4>
                {(moderation.flaggedComments || []).length === 0 ? (
                  <p className="text-sm text-muted">No reported comments pending review.</p>
                ) : (
                  <div className="stack-sm">
                    {moderation.flaggedComments.map((c) => (
                      <div key={c._id} style={{ padding: 12, border: '1px solid #fecdd3', background: 'var(--rose-soft)', borderRadius: 'var(--radius-sm)' }}>
                        <div className="text-xs fw-600">{c.author?.name} on "{c.idea?.title}"</div>
                        <p className="text-sm mt-1" style={{ margin: '4px 0 6px' }}>{c.content}</p>
                        <div className="text-xs text-muted mb-2">Reason: {c.flagReason}</div>
                        <div className="row" style={{ gap: 6 }}>
                          <button className="btn btn-success btn-sm" onClick={() => handleModerateComment(c._id, 'unflag')}>Restore</button>
                          <button className="btn btn-danger btn-sm" onClick={() => handleModerateComment(c._id, 'remove')}>Delete</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="card">
              <h4 className="card-title mb-3">Recent Platform Ideas</h4>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Idea Title</th>
                      <th>Owner</th>
                      <th>Status</th>
                      <th>Moderation</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(moderation.recentIdeas || []).map((idea) => (
                      <tr key={idea._id}>
                        <td><Link to={`/ideas/${idea._id}`} className="fw-600" style={{ color: 'var(--primary)' }}>{idea.title}</Link></td>
                        <td className="text-sm text-secondary">{idea.owner?.name}</td>
                        <td><StatusBadge status={idea.status} /></td>
                        <td>
                          {idea.isFlagged ? <span className="badge badge-rose">Flagged</span> : <span className="badge badge-emerald">Clean</span>}
                        </td>
                        <td>
                          <div className="row" style={{ gap: 6 }}>
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleModerateIdea(idea._id, idea.isFlagged ? 'unflag' : 'flag')}
                            >
                              <Flag size={12} /> {idea.isFlagged ? 'Unflag' : 'Flag'}
                            </button>
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => handleModerateIdea(idea._id, 'remove')}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )
      )}

      {/* SYSTEM MONITORING TAB */}
      {activeTab === 'monitoring' && (
        loading || !monitoring ? <LoadingState label="Loading system telemetry..." /> : (
          <div className="stack-lg">
            <div className="grid-4">
              <div className="stat-card">
                <div>
                  <div className="stat-label">API Requests</div>
                  <div className="stat-value">{monitoring.metrics.totalRequests}</div>
                  <div className="stat-meta">{monitoring.metrics.requests24h} in last 24h</div>
                </div>
              </div>
              <div className="stat-card">
                <div>
                  <div className="stat-label">AI Calls</div>
                  <div className="stat-value" style={{ color: 'var(--primary)' }}>{monitoring.metrics.totalAICalls}</div>
                  <div className="stat-meta">{monitoring.metrics.totalEstimatedTokens.toLocaleString()} est. tokens</div>
                </div>
              </div>
              <div
                className="stat-card"
                style={{ cursor: 'pointer' }}
                onClick={() => setSearchParams({ tab: 'active' })}
                title="Click to see who is active"
              >
                <div>
                  <div className="stat-label">Active Users (7d)</div>
                  <div className="stat-value" style={{ color: 'var(--emerald)' }}>{monitoring.metrics.activeUsers7d}</div>
                  <div className="stat-meta">{monitoring.metrics.onlineNow} online now · View who →</div>
                </div>
              </div>
              <div className="stat-card">
                <div>
                  <div className="stat-label">Server Health</div>
                  <div className="stat-value">{monitoring.metrics.memoryMB} MB</div>
                  <div className="stat-meta">Uptime: {monitoring.metrics.uptimeSeconds}s · {monitoring.metrics.errorCount} errs</div>
                </div>
              </div>
            </div>

            <div className="grid-2">
              <div className="card">
                <h4 className="card-title mb-3">AI Calls by Operation</h4>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr><th>Operation</th><th>Calls</th><th>Avg ms</th><th>Fallback</th><th>Tokens</th></tr>
                    </thead>
                    <tbody>
                      {(monitoring.aiByOperation || []).map((row) => (
                        <tr key={row.operation}>
                          <td className="mono text-xs fw-600">{row.operation}</td>
                          <td>{row.count}</td>
                          <td className="mono">{row.avgLatencyMs}ms</td>
                          <td>{row.fallbackCount}</td>
                          <td className="mono">{row.tokens}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card">
                <h4 className="card-title mb-3">Top API Endpoints</h4>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr><th>Method</th><th>Endpoint</th><th>Hits</th><th>Avg ms</th></tr>
                    </thead>
                    <tbody>
                      {(monitoring.topEndpoints || []).map((ep, idx) => (
                        <tr key={idx}>
                          <td><span className="badge badge-indigo mono">{ep.method}</span></td>
                          <td className="mono text-xs">{ep.path}</td>
                          <td>{ep.count}</td>
                          <td className="mono">{ep.avgMs}ms</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="card">
              <h4 className="card-title mb-3">Recent Error Logs</h4>
              {(monitoring.recentErrors || []).length === 0 ? (
                <p className="text-sm text-muted">No errors recorded. System is running cleanly!</p>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr><th>Time</th><th>Status</th><th>Endpoint</th><th>Message</th></tr>
                    </thead>
                    <tbody>
                      {monitoring.recentErrors.map((err) => (
                        <tr key={err._id}>
                          <td className="text-xs text-muted">{new Date(err.createdAt).toLocaleString()}</td>
                          <td><span className="badge badge-rose mono">{err.statusCode}</span></td>
                          <td className="mono text-xs">{err.method} {err.path}</td>
                          <td className="text-sm text-secondary">{err.errorMessage}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )
      )}

      {/* AUDIT LOG TAB */}
      {activeTab === 'audit' && (
        <div className="stack-md">
          <div className="card card-compact row">
            <input
              className="input"
              style={{ maxWidth: 320 }}
              placeholder="Filter by action (e.g., admin, idea, user)..."
              value={auditFilter}
              onChange={(e) => setAuditFilter(e.target.value)}
            />
          </div>

          {loading ? (
            <LoadingState label="Loading activity audit logs..." />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Target</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log._id}>
                      <td className="text-xs text-muted">{new Date(log.createdAt).toLocaleString()}</td>
                      <td>
                        <div className="fw-600 text-sm">{log.actorName}</div>
                        <RoleBadge role={log.actorRole} />
                      </td>
                      <td><span className="badge badge-slate mono">{log.action}</span></td>
                      <td className="text-xs text-muted">{log.targetType || '—'}</td>
                      <td className="text-sm text-secondary">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* CREATE / EDIT USER MODAL */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title={editingUser ? `Edit Profile — ${editingUser.name}` : 'Create New Platform User'}
      >
        <form onSubmit={handleSaveUser} className="stack-md">
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input
                className="input"
                value={userForm.name}
                onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                required
                minLength={2}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Role *</label>
              <select
                className="select"
                value={userForm.role}
                onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
              >
                <option value="student">Student</option>
                <option value="mentor">Mentor</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>

          {!editingUser && (
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Email *</label>
                <input
                  type="email"
                  className="input"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Initial Password *</label>
                <input
                  type="password"
                  className="input"
                  value={userForm.password}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  required
                  minLength={6}
                />
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">College / Organization</label>
            <input
              className="input"
              value={userForm.college}
              onChange={(e) => setUserForm({ ...userForm, college: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Skills / Expertise (comma-separated)</label>
            <input
              className="input"
              value={userForm.skillsText}
              onChange={(e) => setUserForm({ ...userForm, skillsText: e.target.value })}
              placeholder="React, AI Research, Product Strategy"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Areas of Interest</label>
            <div className="row-wrap" style={{ gap: 5 }}>
              {INTEREST_OPTIONS.map((item) => (
                <button
                  type="button"
                  key={item}
                  className={`chip-btn ${userForm.interests.includes(item) ? 'selected' : ''}`}
                  style={{ fontSize: 11.5, padding: '4px 9px' }}
                  onClick={() => toggleFormInterest(item)}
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
              style={{ minHeight: 70 }}
              value={userForm.bio}
              onChange={(e) => setUserForm({ ...userForm, bio: e.target.value })}
            />
          </div>

          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setUserModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={savingUser}>
              {savingUser ? 'Saving...' : editingUser ? 'Save Profile' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
