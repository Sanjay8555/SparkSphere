/**
 * Notifications Inbox Page (Module 7)
 */
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import { EmptyState } from '../components/UI';

export default function NotificationsPage() {
  const { notifications, unreadCount, fetchNotifications, markAsRead, markAllRead } = useSocket();
  const navigate = useNavigate();

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  return (
    <div className="stack-lg" style={{ maxWidth: 820, margin: '0 auto' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-subtitle">Real-time updates for team invites, join requests, mentor feedback, and status changes.</p>
        </div>
        {unreadCount > 0 && (
          <button className="btn btn-secondary" onClick={markAllRead}>
            <CheckCheck size={15} /> Mark all as read ({unreadCount})
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description="Real-time notifications will appear here automatically via Socket.io."
        />
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          {notifications.map((n) => (
            <div
              key={n._id}
              className={`notif-item ${!n.isRead ? 'unread' : ''}`}
              onClick={() => {
                if (!n.isRead) markAsRead(n._id);
                if (n.link) navigate(n.link);
              }}
            >
              <div className="row-between">
                <div className="row" style={{ gap: 8 }}>
                  {!n.isRead && (
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--primary)' }} />
                  )}
                  <strong className="text-sm">{n.title}</strong>
                  <span className="badge badge-slate" style={{ textTransform: 'capitalize' }}>
                    {n.type.replace('_', ' ')}
                  </span>
                </div>
                <span className="text-xs text-muted">{new Date(n.createdAt).toLocaleString()}</span>
              </div>
              <p className="text-sm text-secondary" style={{ margin: '5px 0 0' }}>{n.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
