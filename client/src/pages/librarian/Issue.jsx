import React, { useState, useEffect } from 'react';
import { apiGet, apiPost } from '../../utils/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Bookmark, ClipboardList, Send, RotateCcw, CheckCircle, UserCheck, XCircle, ScanLine } from 'lucide-react';
import BarcodeScannerModal from '../../components/BarcodeScannerModal.jsx';

const BorrowStatusBadge = ({ status }) => {
  const map = {
    returned:        { label: 'Returned',  cls: 'badge-emerald' },
    borrowed:        { label: 'Borrowed',  cls: 'badge-indigo'  },
    overdue:         { label: 'Overdue',   cls: 'badge-rose'    },
    pending_borrow:  { label: 'Pending',   cls: 'badge-amber'   },
    pending_renewal: { label: 'Renewal',   cls: 'badge-amber'   },
    pending_return:  { label: 'Return Req',cls: 'badge-slate'   },
  };
  const c = map[status] || { label: status, cls: 'badge-slate' };
  return <span className={`badge ${c.cls}`}>{c.label}</span>;
};

const RequestTypeBadge = ({ status }) => {
  const map = {
    pending_borrow:  { label: 'Borrow Request',  cls: 'badge-indigo' },
    pending_renewal: { label: 'Renewal Request', cls: 'badge-amber'  },
    pending_return:  { label: 'Return Request',  cls: 'badge-slate'  },
  };
  const c = map[status] || { label: status, cls: 'badge-slate' };
  return <span className={`badge ${c.cls}`}>{c.label}</span>;
};

const TABS = [
  { key: 'issue',    label: 'Issue Book',         icon: Send          },
  { key: 'history',  label: 'Active Borrows',      icon: ClipboardList },
  { key: 'requests', label: 'Teacher Requests',    icon: UserCheck     },
];

const labelStyle = { display: 'block', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '0.375rem' };

const LibrarianIssue = () => {
  const [activeTab, setActiveTab] = useState('issue');
  const [books, setBooks] = useState([]);
  const [borrows, setBorrows] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [processingId, setProcessingId] = useState(null);
  const { addToast } = useToast();

  const [studentEmail, setStudentEmail] = useState('');
  const [selectedBookId, setSelectedBookId] = useState('');
  const [submittingIssue, setSubmittingIssue] = useState(false);
  const [returningId, setReturningId] = useState(null);
  const [scannerMode, setScannerMode] = useState(null);
  const [showScanner, setShowScanner] = useState(false);

  const openScanner = (mode) => { setScannerMode(mode); setShowScanner(true); };

  const handleScanResult = (result) => {
    if (scannerMode === 'student') {
      try {
        const parsed = JSON.parse(result);
        if (parsed.email) { setStudentEmail(parsed.email); addToast(`Scanned card: ${parsed.name}`, 'success'); }
        else setStudentEmail(result);
      } catch { setStudentEmail(result); }
    } else if (scannerMode === 'book') {
      const cleanIsbn = result.trim().replace(/[-\s]/g, '');
      const matched = books.find(b => b.isbn.trim().replace(/[-\s]/g, '') === cleanIsbn);
      if (matched) {
        if (matched.available_copies <= 0) addToast(`"${matched.title}" is out of stock`, 'warning');
        else { setSelectedBookId(matched.id.toString()); addToast(`Auto-selected: ${matched.title}`, 'success'); }
      } else {
        addToast(`ISBN "${result}" not found in inventory`, 'error');
      }
    }
  };

  const fetchBooks = async () => {
    try { const data = await apiGet('/books?limit=100'); setBooks(data.books); }
    catch (err) { console.error(err.message); }
  };

  const fetchActiveBorrows = async () => {
    setLoading(true);
    try { const data = await apiGet('/borrows/history'); setBorrows(data); }
    catch (err) { addToast(err.message || 'Failed to load borrows', 'error'); }
    finally { setLoading(false); }
  };

  const fetchRequests = async () => {
    setRequestsLoading(true);
    try { const data = await apiGet('/borrows/requests'); setRequests(data); }
    catch (err) { addToast(err.message || 'Failed to load requests', 'error'); }
    finally { setRequestsLoading(false); }
  };

  useEffect(() => { fetchBooks(); fetchActiveBorrows(); fetchRequests(); }, []);

  const handleApprove = async (id) => {
    setProcessingId(id);
    try { const data = await apiPost(`/borrows/approve/${id}`); addToast(data.message || 'Approved', 'success'); fetchRequests(); fetchActiveBorrows(); fetchBooks(); }
    catch (err) { addToast(err.message || 'Failed to approve', 'error'); }
    finally { setProcessingId(null); }
  };

  const handleReject = async (id) => {
    setProcessingId(id);
    try { const data = await apiPost(`/borrows/reject/${id}`); addToast(data.message || 'Rejected', 'success'); fetchRequests(); fetchActiveBorrows(); fetchBooks(); }
    catch (err) { addToast(err.message || 'Failed to reject', 'error'); }
    finally { setProcessingId(null); }
  };

  const handleIssueSubmit = async (e) => {
    e.preventDefault();
    if (!studentEmail || !selectedBookId) { addToast('Provide student email and book', 'error'); return; }
    setSubmittingIssue(true);
    try {
      await apiPost('/borrows/issue', { email: studentEmail, bookId: selectedBookId });
      addToast('Book issued successfully!', 'success');
      setStudentEmail(''); setSelectedBookId('');
      fetchActiveBorrows(); fetchBooks();
    } catch (err) { addToast(err.message || 'Failed to issue book', 'error'); }
    finally { setSubmittingIssue(false); }
  };

  const handleReturn = async (borrowId) => {
    setReturningId(borrowId);
    try {
      const data = await apiPost(`/borrows/return/${borrowId}`);
      if (data.fineAmount > 0) addToast(`Returned. Fine: $${data.fineAmount.toFixed(2)}`, 'warning');
      else addToast('Returned successfully (no fines)', 'success');
      fetchActiveBorrows(); fetchBooks();
    } catch (err) { addToast(err.message || 'Return failed', 'error'); }
    finally { setReturningId(null); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Bookmark size={22} style={{ color: '#818cf8' }} />
          Book Circulation Manager
        </h1>
        <p className="page-subtitle">Issue academic books to students and process returns with auto-fine calculations.</p>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--border)' }}>
        {TABS.map(({ key, label, icon: Icon }) => {
          const isActive = activeTab === key;
          return (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.5rem',
                padding: '0.75rem 1.25rem',
                fontSize: '0.8rem', fontWeight: 700,
                color: isActive ? '#818cf8' : 'var(--text-muted)',
                borderBottom: `2px solid ${isActive ? '#6366f1' : 'transparent'}`,
                background: 'none', border: 'none',
                borderBottom: `2px solid ${isActive ? '#6366f1' : 'transparent'}`,
                cursor: 'pointer', transition: 'all 0.15s',
                marginBottom: '-1px',
              }}
              onMouseEnter={e => { if (!isActive) e.currentTarget.style.color = 'var(--text-secondary)'; }}
              onMouseLeave={e => { if (!isActive) e.currentTarget.style.color = 'var(--text-muted)'; }}
            >
              <Icon size={14} /> {label}
            </button>
          );
        })}
      </div>

      {/* Issue Book */}
      {activeTab === 'issue' && (
        <div className="card" style={{ maxWidth: '520px', padding: '1.5rem' }}>
          <h2 style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
            Issue Book to Student
          </h2>
          <form onSubmit={handleIssueSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label htmlFor="issue-email" style={labelStyle}>Student Email Address</label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input id="issue-email" type="email" required value={studentEmail} onChange={e => setStudentEmail(e.target.value)}
                  placeholder="student@library.com" className="input-field" style={{ flex: 1 }} />
                <button type="button" onClick={() => openScanner('student')} title="Scan Student Card"
                  className="btn btn-ghost" style={{ padding: '0.5rem 0.75rem', flexShrink: 0 }}>
                  <ScanLine size={15} />
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="issue-book" style={labelStyle}>Select Book</label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <select id="issue-book" required value={selectedBookId} onChange={e => setSelectedBookId(e.target.value)}
                  className="input-field" style={{ flex: 1, appearance: 'none' }}>
                  <option value="">Choose a book from inventory…</option>
                  {books.map(b => (
                    <option key={b.id} value={b.id} disabled={b.available_copies <= 0}>
                      {b.title} ({b.available_copies}/{b.total_copies} available)
                    </option>
                  ))}
                </select>
                <button type="button" onClick={() => openScanner('book')} title="Scan Book ISBN"
                  className="btn btn-ghost" style={{ padding: '0.5rem 0.75rem', flexShrink: 0 }}>
                  <ScanLine size={15} />
                </button>
              </div>
            </div>
            <button type="submit" disabled={submittingIssue} className="btn btn-primary" style={{ justifyContent: 'center', width: '100%', padding: '0.7rem' }}>
              {submittingIssue ? <span className="spinner-sm" /> : <><Send size={14} /> Issue Book Copy</>}
            </button>
          </form>
        </div>
      )}

      {/* Active Borrows */}
      {activeTab === 'history' && (
        loading ? (
          <div style={{ minHeight: '250px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div className="spinner" />
          </div>
        ) : borrows.length === 0 ? (
          <div className="card empty-state"><div className="empty-state-icon"><ClipboardList size={20} /></div><p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No borrow logs recorded.</p></div>
        ) : (
          <div className="card" style={{ overflow: 'hidden' }}>
            <div style={{ padding: '0.875rem 1rem', borderBottom: '1px solid var(--border)' }}>
              <h3 style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text-primary)' }}>Active Borrow Log</h3>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Book Title</th>
                    <th>Borrow Date</th>
                    <th>Due Date</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'center' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {borrows.map(b => {
                    const isReturned = b.status === 'returned';
                    return (
                      <tr key={b.id}>
                        <td>
                          <p style={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--text-primary)' }}>{b.user_name}</p>
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{b.user_email}</span>
                        </td>
                        <td style={{ fontWeight: 600, maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.title}</td>
                        <td>{new Date(b.borrow_date).toLocaleDateString()}</td>
                        <td>{new Date(b.due_date).toLocaleDateString()}</td>
                        <td><BorrowStatusBadge status={b.status} /></td>
                        <td style={{ textAlign: 'center' }}>
                          {!isReturned ? (
                            <button onClick={() => handleReturn(b.id)} disabled={returningId === b.id} className="btn btn-ghost" style={{ fontSize: '0.75rem', padding: '0.3rem 0.625rem' }}>
                              <RotateCcw size={11} style={{ animation: returningId === b.id ? 'spin 1s linear infinite' : 'none' }} /> Mark Return
                            </button>
                          ) : (
                            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem', fontSize: '0.75rem', color: '#34d399', fontWeight: 700 }}>
                              <CheckCircle size={12} /> Processed
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {/* Teacher Requests */}
      {activeTab === 'requests' && (
        requestsLoading ? (
          <div style={{ minHeight: '250px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div className="spinner" />
          </div>
        ) : requests.length === 0 ? (
          <div className="card empty-state"><div className="empty-state-icon"><UserCheck size={20} /></div><p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No pending teacher requests.</p></div>
        ) : (
          <div className="card" style={{ overflow: 'hidden' }}>
            <div style={{ padding: '0.875rem 1rem', borderBottom: '1px solid var(--border)' }}>
              <h3 style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text-primary)' }}>Pending Teacher Requests</h3>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Teacher</th>
                    <th>Book Title</th>
                    <th>Request Type</th>
                    <th>Date</th>
                    <th style={{ textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map(r => (
                    <tr key={r.id}>
                      <td>
                        <p style={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--text-primary)' }}>{r.user_name}</p>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{r.user_email}</span>
                      </td>
                      <td style={{ fontWeight: 600, maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.title}</td>
                      <td><RequestTypeBadge status={r.status} /></td>
                      <td>{new Date(r.borrow_date).toLocaleDateString()}</td>
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                          <button onClick={() => handleApprove(r.id)} disabled={processingId === r.id} className="btn" style={{ fontSize: '0.75rem', padding: '0.3rem 0.625rem', background: 'rgba(16,185,129,0.1)', color: '#34d399', border: '1px solid rgba(16,185,129,0.2)', cursor: 'pointer' }}>
                            <UserCheck size={11} /> Approve
                          </button>
                          <button onClick={() => handleReject(r.id)} disabled={processingId === r.id} className="btn btn-danger" style={{ fontSize: '0.75rem', padding: '0.3rem 0.625rem' }}>
                            <XCircle size={11} /> Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {showScanner && <BarcodeScannerModal onScan={handleScanResult} onClose={() => setShowScanner(false)} />}
    </div>
  );
};

export default LibrarianIssue;
