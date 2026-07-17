import React, { useState, useEffect } from 'react';
import { apiGet, apiPost, getCoverUrl } from '../../utils/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { History, Calendar, RefreshCw, AlertCircle, BookOpen, RotateCcw } from 'lucide-react';

const StatusBadge = ({ status }) => {
  const configs = {
    returned:        { label: 'Returned',        cls: 'badge-emerald' },
    borrowed:        { label: 'Borrowed',         cls: 'badge-indigo'  },
    overdue:         { label: 'Overdue',          cls: 'badge-rose'    },
    pending_borrow:  { label: 'Pending Borrow',   cls: 'badge-amber'   },
    pending_renewal: { label: 'Pending Renewal',  cls: 'badge-amber'   },
    pending_return:  { label: 'Pending Return',   cls: 'badge-amber'   },
    rejected:        { label: 'Rejected',         cls: 'badge-slate'   },
  };
  const c = configs[status] || { label: status, cls: 'badge-slate' };
  return <span className={`badge ${c.cls}`}>{c.label}</span>;
};

const StudentHistory = () => {
  const [borrows, setBorrows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [renewingId, setRenewingId] = useState(null);
  const [returningId, setReturningId] = useState(null);
  const { user } = useAuth();
  const { addToast } = useToast();

  const fetchHistory = async () => {
    try {
      const data = await apiGet('/borrows/history');
      setBorrows(data);
    } catch (err) {
      addToast(err.message || 'Failed to load borrowing history', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchHistory(); }, []);

  const handleRequestRenewal = async (borrowId) => {
    setRenewingId(borrowId);
    try {
      const res = await apiPost(`/borrows/request-renewal/${borrowId}`);
      addToast(res.message, 'success');
      fetchHistory();
    } catch (err) {
      addToast(err.message || 'Renewal request failed', 'error');
    } finally {
      setRenewingId(null);
    }
  };

  const handleRequestReturn = async (borrowId) => {
    setReturningId(borrowId);
    try {
      const res = await apiPost(`/borrows/request-return/${borrowId}`);
      addToast(res.message, 'success');
      fetchHistory();
    } catch (err) {
      addToast(err.message || 'Return request failed', 'error');
    } finally {
      setReturningId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <History size={22} style={{ color: 'var(--accent)' }} />
          Borrowing History
        </h1>
        <p className="page-subtitle">Track your borrowed books, upcoming due dates, fines, and renew items.</p>
      </div>

      {loading ? (
        <div style={{ minHeight: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="spinner" />
        </div>
      ) : borrows.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-state-icon"><BookOpen size={22} /></div>
          <h3 style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1rem' }}>No borrows recorded</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>You haven't checked out any books yet.</p>
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Book Details</th>
                  <th>Borrow Date</th>
                  <th>Due Date</th>
                  <th>Return Date</th>
                  <th>Status</th>
                  <th>Fine</th>
                  <th style={{ textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {borrows.map((b) => {
                  const coverUrl = getCoverUrl(b.cover_image);
                  return (
                    <tr key={b.id}>
                      <td style={{ minWidth: '220px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <img
                            src={coverUrl} alt={b.title}
                            onError={e => { e.target.src = getCoverUrl(null); }}
                            style={{ width: '38px', height: '48px', objectFit: 'cover', borderRadius: '5px', background: 'var(--bg-hover)', flexShrink: 0, border: '1px solid var(--border)' }}
                          />
                          <div style={{ minWidth: 0 }}>
                            <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.8rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.title}</p>
                            <span style={{ fontSize: '0.625rem', color: 'var(--text-muted)' }}>Renewals: {b.renewal_count}/2</span>
                          </div>
                        </div>
                      </td>
                      <td>{new Date(b.borrow_date).toLocaleDateString()}</td>
                      <td>{b.status === 'pending_borrow' ? '—' : new Date(b.due_date).toLocaleDateString()}</td>
                      <td>{b.return_date ? new Date(b.return_date).toLocaleDateString() : '—'}</td>
                      <td><StatusBadge status={b.status} /></td>
                      <td style={{ fontWeight: 700, color: b.fine_amount > 0 ? 'var(--danger)' : 'var(--text-muted)' }}>
                        {b.fine_amount > 0 ? `$${b.fine_amount.toFixed(2)}` : '—'}
                      </td>
                      <td style={{ textAlign: 'center', minWidth: '140px' }}>
                        {user && user.role === 'teacher' ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'center' }}>
                            {['borrowed', 'overdue', 'pending_renewal'].includes(b.status) && (
                              <button
                                onClick={() => handleRequestReturn(b.id)}
                                disabled={returningId === b.id}
                                className="btn btn-ghost"
                                style={{ fontSize: '0.7rem', padding: '0.25rem 0.625rem', width: '130px', justifyContent: 'center' }}
                              >
                                <RotateCcw size={11} className={returningId === b.id ? 'animate-spin' : ''} />
                                Initiate Return
                              </button>
                            )}
                            {['borrowed', 'overdue'].includes(b.status) && b.renewal_count < 2 && (
                              <button
                                onClick={() => handleRequestRenewal(b.id)}
                                disabled={renewingId === b.id}
                                className="btn btn-primary"
                                style={{ fontSize: '0.7rem', padding: '0.25rem 0.625rem', width: '130px', justifyContent: 'center' }}
                              >
                                <RefreshCw size={11} className={renewingId === b.id ? 'animate-spin' : ''} />
                                Request Renewal
                              </button>
                            )}
                            {['borrowed', 'overdue'].includes(b.status) && b.renewal_count >= 2 && (
                              <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.7rem', color: 'var(--danger)', fontWeight: 700 }}>
                                <AlertCircle size={11} /> Max Renewals
                              </span>
                            )}
                            {!['borrowed', 'overdue', 'pending_renewal'].includes(b.status) && (
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>—</span>
                            )}
                          </div>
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

export default StudentHistory;
