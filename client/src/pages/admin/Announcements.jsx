import React, { useState, useEffect } from 'react';
import { apiGet, apiPost, apiDelete } from '../../utils/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Megaphone, Plus, Trash2, X, Clock } from 'lucide-react';

const ROLE_OPTIONS = [
  { value: 'all',       label: 'All Users'       },
  { value: 'student',   label: 'Students Only'   },
  { value: 'teacher',   label: 'Teachers Only'   },
  { value: 'librarian', label: 'Librarians Only' },
  { value: 'admin',     label: 'Admins Only'     },
];

const ROLE_ACCENT = {
  all:       { color: 'var(--accent)', bg: 'var(--accent-glow)',  border: 'var(--border-md)'  },
  student:   { color: 'var(--accent)', bg: 'var(--accent-glow)',  border: 'var(--border-md)'  },
  teacher:   { color: 'var(--violet)', bg: 'var(--violet-bg)',  border: 'var(--violet-border)' },
  librarian: { color: 'var(--success)', bg: 'var(--success-bg)',  border: 'var(--success-border)' },
  admin:     { color: 'var(--warning)', bg: 'var(--warning-bg)',   border: 'var(--warning-border)'  },
};

const labelStyle = { display: 'block', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '0.375rem' };

const AdminAnnouncements = () => {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [message, setMessage] = useState('');
  const [targetRole, setTargetRole] = useState('all');
  const [expiresAt, setExpiresAt] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const fetchAnnouncements = async () => {
    setLoading(true);
    try {
      const data = await apiGet('/announcements/all');
      setAnnouncements(data || []);
    } catch (err) {
      addToast(err.message || 'Failed to load announcements', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAnnouncements(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!message.trim()) { addToast('Message cannot be empty', 'error'); return; }
    setSubmitting(true);
    try {
      await apiPost('/announcements', {
        message: message.trim(),
        target_role: targetRole,
        expires_at: expiresAt || null,
        created_by: user.id
      });
      addToast('Announcement created!', 'success');
      setMessage(''); setTargetRole('all'); setExpiresAt('');
      setShowForm(false);
      fetchAnnouncements();
    } catch (err) {
      addToast(err.message || 'Failed to create announcement', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this announcement?')) return;
    setDeletingId(id);
    try {
      await apiDelete(`/announcements/${id}`);
      addToast('Announcement deleted', 'success');
      setAnnouncements(prev => prev.filter(a => a.id !== id));
    } catch (err) {
      addToast(err.message || 'Failed to delete', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const isExpired = (expiresAt) => expiresAt && new Date(expiresAt) < new Date();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Megaphone size={22} style={{ color: 'var(--accent)' }} />
            In-App Announcements
          </h1>
          <p className="page-subtitle">Broadcast system alerts and updates. Message banners appear on targeted users' dashboards.</p>
        </div>
        <button onClick={() => setShowForm(true)} className="btn btn-primary" style={{ flexShrink: 0 }}>
          <Plus size={15} /> New Announcement
        </button>
      </div>

      {/* Modal: Create Announcement */}
      {showForm && (
        <div className="modal-overlay">
          <div className="modal-card w-full max-w-[440px] mx-4 max-h-[90vh] overflow-y-auto">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Megaphone size={15} style={{ color: 'var(--accent)' }} />
                <span style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text-primary)' }}>Create Announcement</span>
              </div>
              <button onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreate} style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
              <div>
                <label style={labelStyle}>Announcement Message</label>
                <textarea
                  required rows={3} value={message} onChange={e => setMessage(e.target.value)}
                  placeholder="Enter broadcast message details…"
                  className="input-field" style={{ resize: 'none' }}
                />
              </div>

              <div>
                <label style={labelStyle}>Target Audience</label>
                <select value={targetRole} onChange={e => setTargetRole(e.target.value)} className="input-field" style={{ appearance: 'none' }}>
                  {ROLE_OPTIONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </div>

              <div>
                <label style={labelStyle}>Expiration Date &amp; Time (optional)</label>
                <input type="datetime-local" value={expiresAt} onChange={e => setExpiresAt(e.target.value)} className="input-field" />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.625rem', paddingTop: '0.25rem', borderTop: '1px solid var(--border)', marginTop: '0.25rem' }}>
                <button type="button" onClick={() => setShowForm(false)} className="btn btn-ghost">Cancel</button>
                <button type="submit" disabled={submitting} className="btn btn-primary">
                  {submitting ? <span className="spinner-sm" /> : <Plus size={13} />}
                  Publish Alert
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* List */}
      {loading ? (
        <div style={{ minHeight: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="spinner" />
        </div>
      ) : announcements.length === 0 ? (
        <div className="card empty-state" style={{ padding: '3rem' }}>
          <div className="empty-state-icon"><Megaphone size={22} /></div>
          <h3 style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1rem' }}>No announcements</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Publish updates to alert system users on their home dashboards.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {announcements.map(a => {
            const expired = isExpired(a.expires_at);
            const aud = ROLE_OPTIONS.find(r => r.value === a.target_role)?.label || a.target_role;
            const accent = ROLE_ACCENT[a.target_role] || ROLE_ACCENT.all;
            return (
              <div
                key={a.id}
                className="card"
                style={{
                  padding: '1rem',
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  opacity: expired ? 0.5 : 1,
                  borderLeft: `3px solid ${accent.color}`,
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                    <span style={{
                      fontSize: '0.625rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em',
                      padding: '2px 8px', borderRadius: '9999px',
                      background: accent.bg, color: accent.color, border: `1px solid ${accent.border}`,
                    }}>
                      {aud}
                    </span>
                    {expired && (
                      <span style={{ fontSize: '0.625rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', padding: '2px 8px', borderRadius: '9999px', background: 'var(--danger-bg)', color: 'var(--danger)' }}>
                        Expired
                      </span>
                    )}
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-primary)', lineHeight: 1.55 }}>{a.message}</p>
                  <div style={{ display: 'flex', gap: '0.875rem', marginTop: '0.625rem', flexWrap: 'wrap' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.675rem', color: 'var(--text-muted)' }}>
                      <Clock size={11} /> Created: {new Date(a.created_at).toLocaleString()}
                    </span>
                    {a.expires_at && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.675rem', color: 'var(--text-muted)' }}>
                        <Clock size={11} /> Expires: {new Date(a.expires_at).toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(a.id)}
                  disabled={deletingId === a.id}
                  className="btn-danger-ghost"
                  style={{
                    width: '32px', height: '32px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger)', flexShrink: 0, transition: 'all 0.15s'
                  }}
                  onMouseEnter={e => { e.currentTarget.style.color = 'var(--danger)'; e.currentTarget.style.background = 'var(--danger-bg)'; }}
                  onMouseLeave={e => { e.currentTarget.style.color = 'var(--danger)'; e.currentTarget.style.background = 'none'; }}
                >
                  {deletingId === a.id ? <span className="spinner-sm" /> : <Trash2 size={13} />}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdminAnnouncements;
