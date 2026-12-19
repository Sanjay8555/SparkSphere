/**
 * Shared reusable UI primitives: Avatar, StatusBadge, StatusTimeline, LoadingState, EmptyState, Modal.
 */
import { X, CheckCircle2 } from 'lucide-react';

export const STATUS_COLORS = {
  Draft: 'badge-slate',
  Submitted: 'badge-sky',
  'Under Review': 'badge-amber',
  'In Progress': 'badge-indigo',
  Completed: 'badge-emerald',
};

export const ALL_STATUSES = ['Draft', 'Submitted', 'Under Review', 'In Progress', 'Completed'];

export function Avatar({ name = '?', color = '#4F46E5', size = 34 }) {
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <div
      className="avatar"
      style={{
        width: size,
        height: size,
        background: color,
        fontSize: Math.max(11, Math.round(size * 0.36)),
      }}
      title={name}
    >
      {initials}
    </div>
  );
}

export function StatusBadge({ status }) {
  return <span className={`badge ${STATUS_COLORS[status] || 'badge-slate'}`}>{status}</span>;
}

export function RoleBadge({ role }) {
  const map = {
    student: 'badge-sky',
    mentor: 'badge-amber',
    admin: 'badge-violet',
  };
  return (
    <span className={`badge ${map[role] || 'badge-slate'}`} style={{ textTransform: 'capitalize' }}>
      {role}
    </span>
  );
}

export function StatusStepper({ currentStatus }) {
  const idx = ALL_STATUSES.indexOf(currentStatus);
  return (
    <div className="status-stepper">
      {ALL_STATUSES.map((st, i) => {
        const cls = i < idx ? 'done' : i === idx ? 'current' : '';
        return (
          <div key={st} className={`step-pill ${cls}`}>
            {i < idx && <CheckCircle2 size={13} />}
            {st}
          </div>
        );
      })}
    </div>
  );
}

export function StatusTimeline({ history = [] }) {
  if (!history.length) {
    return <p className="text-muted text-sm">No status updates recorded yet.</p>;
  }
  const ordered = [...history].reverse();
  return (
    <div className="timeline">
      {ordered.map((entry, idx) => (
        <div key={idx} className="timeline-item">
          <div className="timeline-dot" />
          <div style={{ flex: 1 }}>
            <div className="row-between">
              <StatusBadge status={entry.status} />
              <span className="text-xs text-muted">
                {new Date(entry.changedAt).toLocaleString()}
              </span>
            </div>
            {entry.note && <p className="text-sm text-secondary mt-1" style={{ margin: '4px 0 0' }}>{entry.note}</p>}
            {entry.changedByName && (
              <span className="text-xs text-muted">by {entry.changedByName}</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export function LoadingState({ label = 'Loading...' }) {
  return (
    <div className="center-state">
      <div className="spinner" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="center-state card" style={{ borderStyle: 'dashed' }}>
      {Icon && (
        <div
          className="stat-icon"
          style={{ background: 'var(--primary-soft)', color: 'var(--primary)', marginBottom: 4 }}
        >
          <Icon size={20} />
        </div>
      )}
      <h4 style={{ fontSize: 15.5 }}>{title}</h4>
      {description && <p className="text-sm text-muted" style={{ maxWidth: 420, margin: 0 }}>{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 style={{ fontSize: 16.5 }}>{title}</h3>
          <button className="btn-ghost" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function ScoreBar({ label, value, max = 10, color = 'var(--primary)' }) {
  const pct = Math.max(0, Math.min(100, (Number(value || 0) / max) * 100));
  return (
    <div>
      <div className="row-between text-xs mb-2" style={{ marginBottom: 5 }}>
        <span className="fw-600 text-secondary">{label}</span>
        <span className="mono fw-600">
          {value}/{max}
        </span>
      </div>
      <div className="score-bar-track">
        <div className="score-bar-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}
