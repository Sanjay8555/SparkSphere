/**
 * Main Application Shell (Sidebar + Topbar + Notification Bell)
 */
import { useState, useRef, useEffect } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  LayoutDashboard,
  Lightbulb,
  PlusCircle,
  Compass,
  Bell,
  UserCircle2,
  ShieldCheck,
  LogOut,
  Menu,
  CheckCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Avatar, RoleBadge } from './UI';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const { notifications, unreadCount, markAsRead, markAllRead } = useSocket();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const bellRef = useRef(null);

  useEffect(() => {
    const close = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const handleLogout = async () => {
    const wasAdmin = user?.role === 'admin';
    await logout();
    navigate(wasAdmin ? '/admin/login' : '/login');
  };

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/ideas', label: 'Innovation Ideas', icon: Lightbulb },
    { to: '/ideas/new', label: 'Submit Idea', icon: PlusCircle },
    { to: '/explore', label: 'Source Explorer', icon: Compass },
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { to: '/profile', label: 'My Profile', icon: UserCircle2 },
  ];

  return (
    <div className="app-shell">
      <div
        className={`sidebar-overlay ${mobileOpen ? 'open' : ''}`}
        onClick={() => setMobileOpen(false)}
      />

      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <Link to="/dashboard" className="sidebar-brand" onClick={() => setMobileOpen(false)}>
          <div className="brand-mark">
            <Sparkles size={18} />
          </div>
          <div className="brand-text">
            Spark<span>Sphere</span>
          </div>
        </Link>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Workspace</div>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/ideas'}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setMobileOpen(false)}
              >
                <Icon size={17} />
                <span>{item.label}</span>
                {item.badge > 0 && <span className="nav-badge">{item.badge}</span>}
              </NavLink>
            );
          })}

          {user?.role === 'admin' && (
            <>
              <div className="nav-section-label">Administration</div>
              <NavLink
                to="/admin"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setMobileOpen(false)}
              >
                <ShieldCheck size={17} />
                <span>Admin Panel</span>
              </NavLink>
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <div
            className="row"
            style={{
              padding: '8px 10px',
              background: 'var(--surface-subtle)',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border)',
              marginBottom: 8,
            }}
          >
            <Avatar name={user?.name} color={user?.avatarColor} size={32} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="fw-600 text-sm" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user?.name}
              </div>
              <div style={{ marginTop: 2 }}>
                <RoleBadge role={user?.role} />
              </div>
            </div>
          </div>
          <button
            className="btn btn-ghost"
            style={{ width: '100%', justifyContent: 'flex-start', color: 'var(--rose)' }}
            onClick={handleLogout}
          >
            <LogOut size={16} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <span className="text-sm text-muted">
              AI-Powered Student Innovation & Research Hub
            </span>
          </div>

          <div className="topbar-right">
            <Link to="/ideas/new" className="btn btn-primary btn-sm">
              <PlusCircle size={15} />
              <span>New Idea</span>
            </Link>

            <div style={{ position: 'relative' }} ref={bellRef}>
              <button
                className="icon-btn"
                onClick={() => setBellOpen((o) => !o)}
                aria-label="Notifications"
              >
                <Bell size={17} />
                {unreadCount > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -4,
                      right: -4,
                      minWidth: 18,
                      height: 18,
                      padding: '0 4px',
                      borderRadius: 999,
                      background: 'var(--rose)',
                      color: '#fff',
                      fontSize: 10.5,
                      fontWeight: 700,
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="notif-dropdown">
                  <div
                    className="row-between"
                    style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)' }}
                  >
                    <strong className="text-sm">Notifications</strong>
                    {unreadCount > 0 && (
                      <button
                        className="btn-ghost text-xs"
                        style={{ padding: '2px 6px', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        onClick={markAllRead}
                      >
                        <CheckCheck size={13} /> Mark all read
                      </button>
                    )}
                  </div>
                  <div style={{ maxHeight: 320, overflowY: 'auto' }}>
                    {notifications.length === 0 ? (
                      <div className="center-state" style={{ padding: 24 }}>
                        <span className="text-xs text-muted">You're all caught up!</span>
                      </div>
                    ) : (
                      notifications.slice(0, 8).map((n) => (
                        <div
                          key={n._id}
                          className={`notif-item ${!n.isRead ? 'unread' : ''}`}
                          onClick={() => {
                            if (!n.isRead) markAsRead(n._id);
                            setBellOpen(false);
                            if (n.link) navigate(n.link);
                          }}
                        >
                          <div className="fw-600 text-xs">{n.title}</div>
                          <div className="text-xs text-secondary" style={{ marginTop: 2 }}>{n.message}</div>
                          <div className="text-xs text-muted" style={{ marginTop: 4 }}>
                            {new Date(n.createdAt).toLocaleString()}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  <Link
                    to="/notifications"
                    onClick={() => setBellOpen(false)}
                    style={{
                      display: 'block',
                      textAlign: 'center',
                      padding: 10,
                      fontSize: 12.5,
                      fontWeight: 600,
                      color: 'var(--primary)',
                      borderTop: '1px solid var(--border)',
                    }}
                  >
                    View all notifications
                  </Link>
                </div>
              )}
            </div>

            <Link to="/profile" title="Profile settings">
              <Avatar name={user?.name} color={user?.avatarColor} size={34} />
            </Link>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
