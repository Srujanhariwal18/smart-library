import React, { useState, useEffect } from 'react';
import { apiGet, apiPost, getCoverUrl } from '../../utils/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Calendar, Trash2, BookOpen } from 'lucide-react';

const ResvStatusBadge = ({ status }) => {
  const map = {
    pending:   { label: 'In Queue',          cls: 'badge-amber'   },
    fulfilled: { label: 'Ready',             cls: 'badge-emerald' },
    cancelled: { label: 'Cancelled',         cls: 'badge-slate'   },
  };
  const c = map[status] || { label: status, cls: 'badge-slate' };
  return <span className={`badge ${c.cls}`}>{c.label}</span>;
};

const StudentReservations = () => {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);
  const { addToast } = useToast();

  const fetchReservations = async () => {
    try {
      const data = await apiGet('/reservations');
      setReservations(data);
    } catch (err) {
      addToast(err.message || 'Failed to load reservations', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchReservations(); }, []);

  const handleCancel = async (id) => {
    setCancellingId(id);
    try {
      const res = await apiPost(`/reservations/cancel/${id}`);
      addToast(res.message, 'success');
      fetchReservations();
    } catch (err) {
      addToast(err.message || 'Failed to cancel reservation', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Calendar size={22} style={{ color: 'var(--accent)' }} />
          Reservations Queue
        </h1>
        <p className="page-subtitle">Track books you reserved while they were unavailable and monitor your waitlist position.</p>
      </div>

      {loading ? (
        <div style={{ minHeight: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="spinner" />
        </div>
      ) : reservations.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-state-icon"><Calendar size={22} /></div>
          <h3 style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1rem' }}>No reservations found</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Browse the catalog to reserve books that are currently checked out.</p>
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Book Details</th>
                  <th>Reserved On</th>
                  <th>Queue Position</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {reservations.map((r) => {
                  const coverUrl = getCoverUrl(r.cover_image);
                  const canCancel = r.status === 'pending';
                  return (
                    <tr key={r.id}>
                      <td style={{ minWidth: '220px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <img
                            src={coverUrl} alt={r.title}
                            onError={e => { e.target.src = getCoverUrl(null); }}
                            style={{ width: '38px', height: '48px', objectFit: 'cover', borderRadius: '5px', background: 'var(--bg-hover)', flexShrink: 0, border: '1px solid var(--border)' }}
                          />
                          <p style={{ fontWeight: 650, color: 'var(--text-primary)', fontSize: '0.8rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.title}</p>
                        </div>
                      </td>
                      <td>{new Date(r.reservation_date).toLocaleDateString()}</td>
                      <td style={{ fontWeight: 700, color: r.status === 'pending' ? 'var(--warning)' : 'var(--text-muted)' }}>
                        {r.status === 'pending' ? `#${r.waitlist_position}` : '—'}
                      </td>
                      <td><ResvStatusBadge status={r.status} /></td>
                      <td style={{ textAlign: 'center' }}>
                        {canCancel ? (
                          <button
                            onClick={() => handleCancel(r.id)}
                            disabled={cancellingId === r.id}
                            className="btn btn-danger"
                            style={{ fontSize: '0.75rem', padding: '0.3rem 0.625rem' }}
                          >
                            {cancellingId === r.id ? <span className="spinner-sm" /> : <><Trash2 size={11} /> Cancel</>}
                          </button>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentReservations;
