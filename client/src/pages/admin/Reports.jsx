import React, { useState, useEffect } from 'react';
import { apiGet } from '../../utils/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { BarChart3, Calendar, ClipboardList, DollarSign, Download, Filter, FileText } from 'lucide-react';
import Papa from 'papaparse';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const AdminReports = () => {
  const [activeTab, setActiveTab] = useState('borrows');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reportData, setReportData] = useState([]);
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();

  const fetchReport = async () => {
    setLoading(true);
    try {
      const endpoint = activeTab === 'borrows'
        ? `/admin/reports/borrows?startDate=${startDate}&endDate=${endDate}`
        : `/admin/reports/fines?startDate=${startDate}&endDate=${endDate}`;

      const data = await apiGet(endpoint);
      setReportData(data);
    } catch (err) {
      addToast(err.message || 'Failed to fetch reports data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchReport(); }, [activeTab]);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    fetchReport();
  };

  const handleExportCSV = () => {
    if (reportData.length === 0) { addToast('No data to export', 'warning'); return; }
    const csv = Papa.unparse(reportData.map(row => ({
      'Book Title': row.title || '',
      'ISBN': row.isbn || '',
      'User Name': row.user_name || '',
      'User Email': row.user_email || '',
      'Borrow Date': row.borrow_date ? new Date(row.borrow_date).toLocaleDateString() : '',
      'Due Date': row.due_date ? new Date(row.due_date).toLocaleDateString() : '',
      'Return Date': row.return_date ? new Date(row.return_date).toLocaleDateString() : '',
      'Status': row.status || '',
      'Fine ($)': (row.fine_amount || 0).toFixed(2),
    })));
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `library-${activeTab}-report-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    addToast('CSV exported successfully!', 'success');
  };

  const handleExportPDF = () => {
    if (reportData.length === 0) { addToast('No data to export', 'warning'); return; }
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(16);
    doc.text(`Smart Library — ${activeTab === 'borrows' ? 'Borrow' : 'Fine'} Report`, 14, 20);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 28);

    autoTable(doc, {
      startY: 34,
      head: [['Book Title', 'User', 'Borrow Date', 'Due Date', 'Return Date', 'Status', 'Fine ($)']],
      body: reportData.map(row => [
        row.title || '',
        `${row.user_name || ''} (${row.user_email || ''})`,
        row.borrow_date ? new Date(row.borrow_date).toLocaleDateString() : '',
        row.due_date ? new Date(row.due_date).toLocaleDateString() : '',
        row.return_date ? new Date(row.return_date).toLocaleDateString() : 'Active',
        row.status || '',
        (row.fine_amount || 0).toFixed(2),
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [99, 102, 241] }
    });

    doc.save(`library-${activeTab}-report-${new Date().toISOString().split('T')[0]}.pdf`);
    addToast('PDF exported successfully!', 'success');
  };

  const totalFineCollected = reportData.reduce((acc, row) => acc + (row.fine_amount || 0), 0);

  const filterInputStyle = {
    padding: '0.45rem 0.75rem', borderRadius: '8px',
    background: 'var(--bg-elevated)', border: '1px solid var(--border-md)',
    color: 'var(--text-secondary)', fontSize: '0.8rem', outline: 'none',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-start', justify: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <BarChart3 size={22} style={{ color: 'var(--accent)' }} />
            Reports Manager
          </h1>
          <p className="page-subtitle">Analyze checkout frequencies, fine collections, and custom parameters logs.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
          <button onClick={handleExportCSV} className="btn" style={{ background: 'var(--success-bg)', color: 'var(--success)', border: '1px solid var(--success-border)' }}>
            <FileText size={14} /> Export CSV
          </button>
          <button onClick={handleExportPDF} className="btn" style={{ background: 'var(--danger-bg)', color: 'var(--danger)', border: '1px solid var(--danger-border)' }}>
            <Download size={14} /> Export PDF
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--border)' }}>
        {[
          { key: 'borrows', label: 'Borrowing Reports', icon: ClipboardList },
          { key: 'fines',   label: 'Fine Collection Reports', icon: DollarSign   },
        ].map(({ key, label, icon: Icon }) => {
          const isActive = activeTab === key;
          return (
            <button
              key={key}
              onClick={() => { setActiveTab(key); setReportData([]); }}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.5rem',
                padding: '0.75rem 1.25rem',
                fontSize: '0.8rem', fontWeight: 700,
                color: isActive ? 'var(--accent)' : 'var(--text-muted)',
                borderBottom: `2px solid ${isActive ? 'var(--accent)' : 'transparent'}`,
                background: 'none', border: 'none',
                cursor: 'pointer', transition: 'all 0.15s',
                marginBottom: '-1px',
              }}
            >
              <Icon size={14} /> {label}
            </button>
          );
        })}
      </div>

      {/* Date filters */}
      <form onSubmit={handleFilterSubmit} className="card" style={{ padding: '1rem', display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'flex-end' }}>
        <div>
          <label style={{ display: 'block', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '0.375rem' }}>Start Date</label>
          <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} style={filterInputStyle} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '0.375rem' }}>End Date</label>
          <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} style={filterInputStyle} />
        </div>
        <button type="submit" className="btn btn-primary">
          <Filter size={13} /> Apply Filter
        </button>
      </form>

      {/* Summary Cards */}
      {!loading && reportData.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', maxWidth: '480px' }}>
          <div className="card" style={{ padding: '0.875rem 1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: 'var(--accent-glow)', border: '1px solid var(--border-md)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ClipboardList size={16} style={{ color: 'var(--accent)' }} />
            </div>
            <div>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Total Records</span>
              <span style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)' }}>{reportData.length} records</span>
            </div>
          </div>
          <div className="card" style={{ padding: '0.875rem 1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: 'var(--danger-bg)', border: '1px solid var(--danger-border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <DollarSign size={16} style={{ color: 'var(--danger)' }} />
            </div>
            <div>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Total Fines</span>
              <span style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)' }}>${totalFineCollected.toFixed(2)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Reports Table */}
      {loading ? (
        <div style={{ minHeight: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="spinner" />
        </div>
      ) : reportData.length === 0 ? (
        <div className="card empty-state" style={{ padding: '3rem' }}>
          <div className="empty-state-icon"><Calendar size={22} /></div>
          <h3 style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1rem' }}>No records found</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Select dates and click "Apply Filter" to retrieve logs.</p>
        </div>
      ) : activeTab === 'borrows' ? (
        <div className="card" style={{ overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Book Title</th>
                  <th>ISBN</th>
                  <th>Borrow Date</th>
                  <th>Due Date</th>
                  <th>Return Date</th>
                  <th>Status</th>
                  <th>Fine</th>
                </tr>
              </thead>
              <tbody>
                {reportData.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <p style={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--text-primary)' }}>{row.user_name}</p>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{row.user_email}</span>
                    </td>
                    <td style={{ fontWeight: 600, maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.title}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{row.isbn}</td>
                    <td>{new Date(row.borrow_date).toLocaleDateString()}</td>
                    <td>{new Date(row.due_date).toLocaleDateString()}</td>
                    <td style={{ color: row.return_date ? undefined : 'var(--accent)', fontWeight: row.return_date ? undefined : 600 }}>
                      {row.return_date ? new Date(row.return_date).toLocaleDateString() : 'Active'}
                    </td>
                    <td>
                      <span className={`badge ${row.status === 'returned' ? 'badge-emerald' : row.status === 'overdue' ? 'badge-rose' : 'badge-indigo'}`}>
                        {row.status}
                      </span>
                    </td>
                    <td style={{ fontWeight: 700, color: row.fine_amount > 0 ? 'var(--danger)' : 'var(--text-muted)' }}>
                      {row.fine_amount > 0 ? `$${row.fine_amount.toFixed(2)}` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Book Title</th>
                  <th>Return Date</th>
                  <th>Fine Amount</th>
                </tr>
              </thead>
              <tbody>
                {reportData.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <p style={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--text-primary)' }}>{row.user_name}</p>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{row.user_email}</span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{row.title}</td>
                    <td>{new Date(row.return_date).toLocaleDateString()}</td>
                    <td style={{ fontWeight: 900, color: 'var(--danger)' }}>
                      ${row.fine_amount.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminReports;
