/**
 * Real-time Socket.io Discussion Thread Panel (Module 7)
 */
import { useEffect, useState, useRef } from 'react';
import { Send, Flag, MessageSquare } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Avatar, RoleBadge, LoadingState } from './UI';

export default function IdeaChatPanel({ ideaId }) {
  const { user } = useAuth();
  const { socket, showToast } = useSocket();
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [typingUser, setTypingUser] = useState('');
  const typingTimer = useRef(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const { data } = await api.get(`/ideas/${ideaId}/comments`);
        if (mounted) setComments(data.comments || []);
      } catch (_err) {
        // ignore
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();

    if (socket) {
      socket.emit('idea:join', ideaId);
      const onNewComment = (c) => {
        setComments((prev) => (prev.some((x) => x._id === c._id) ? prev : [...prev, c]));
      };
      const onTyping = ({ userId, userName, isTyping }) => {
        if (userId === user?._id) return;
        setTypingUser(isTyping ? userName : '');
      };
      socket.on('comment:new', onNewComment);
      socket.on('idea:typing', onTyping);

      return () => {
        mounted = false;
        socket.emit('idea:leave', ideaId);
        socket.off('comment:new', onNewComment);
        socket.off('idea:typing', onTyping);
      };
    }

    // Serverless fallback: poll comments every 8s when Socket.io is unavailable
    const pollId = setInterval(load, 8000);
    return () => {
      mounted = false;
      clearInterval(pollId);
    };
  }, [ideaId, socket, user?._id]);

  const handleTyping = (val) => {
    setText(val);
    if (!socket) return;
    socket.emit('idea:typing', { ideaId, isTyping: val.length > 0 });
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      socket.emit('idea:typing', { ideaId, isTyping: false });
    }, 1500);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      const { data } = await api.post(`/ideas/${ideaId}/comments`, { content: text.trim() });
      setComments((prev) => (prev.some((x) => x._id === data.comment._id) ? prev : [...prev, data.comment]));
      setText('');
      socket?.emit('idea:typing', { ideaId, isTyping: false });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleReport = async (commentId) => {
    const reason = window.prompt('Reason for reporting this comment:');
    if (!reason) return;
    try {
      await api.post(`/ideas/comments/${commentId}/report`, { reason });
      showToast('Comment reported for moderator review.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="card">
      <div className="card-header">
        <div className="row">
          <MessageSquare size={18} color="var(--primary)" />
          <h3 className="card-title">Live Discussion Thread</h3>
          <span className={`badge ${socket ? 'badge-emerald' : 'badge-sky'}`}>
            {socket ? 'Real-time Socket.io' : 'Auto-sync'}
          </span>
        </div>
        <span className="text-xs text-muted">{comments.length} message(s)</span>
      </div>

      {loading ? (
        <LoadingState label="Loading discussion..." />
      ) : (
        <div className="stack-md" style={{ maxHeight: 420, overflowY: 'auto', paddingRight: 4, marginBottom: 16 }}>
          {comments.length === 0 ? (
            <p className="text-sm text-muted" style={{ textAlign: 'center', padding: '24px 0' }}>
              No messages yet. Start a discussion with teammates and mentors!
            </p>
          ) : (
            comments.map((c) => (
              <div
                key={c._id}
                style={{
                  display: 'flex',
                  gap: 12,
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-md)',
                  background: c.author?._id === user?._id ? 'var(--primary-soft)' : 'var(--surface-subtle)',
                  border: '1px solid var(--border)',
                }}
              >
                <Avatar name={c.author?.name} color={c.author?.avatarColor} size={32} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row-between">
                    <div className="row" style={{ gap: 8 }}>
                      <strong className="text-sm">{c.author?.name || 'User'}</strong>
                      <RoleBadge role={c.author?.role || 'student'} />
                    </div>
                    <div className="row" style={{ gap: 6 }}>
                      <span className="text-xs text-muted">
                        {new Date(c.createdAt).toLocaleString()}
                      </span>
                      {c.author?._id !== user?._id && (
                        <button
                          className="btn-ghost"
                          style={{ padding: 4 }}
                          title="Report comment"
                          onClick={() => handleReport(c._id)}
                        >
                          <Flag size={13} color="var(--ink-faint)" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-sm" style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>
                    {c.content}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {typingUser && (
        <div className="text-xs text-muted mb-2">{typingUser} is typing...</div>
      )}

      <form onSubmit={handleSend} className="row">
        <input
          className="input"
          placeholder="Share an update, ask a question, or give quick feedback..."
          value={text}
          onChange={(e) => handleTyping(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={sending || !text.trim()}>
          <Send size={15} />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
}
