import React, { useState, useEffect } from 'react';
import { apiGet } from '../../utils/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Activity, ShieldAlert, Search, Download, FileText } from 'lucide-react';
import Papa from 'papaparse';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const ROLE_BADGE = {
  student:   'badge-indigo',
  teacher:   'badge-purple',
  librarian: 'badge-emerald',
  admin:     'badge-amber',
};

const AdminLogs = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const { addToast } = useToast();

  const fetchLogs = async () => {
    try {
      const data = await apiGet('/admin/logs');
      setLogs(data);
    } catch (err) {
      addToast(err.message || 'Failed to load activity logs', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchLogs(); }, []);

  const filteredLogs = logs.filter((log) => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return true;
    return (
      (log.user_name && log.user_name.toLowerCase().includes(term)) ||
      (log.user_email && log.user_email.toLowerCase().includes(term)) ||
      (log.action && log.action.toLowerCase().includes(term)) ||
      (log.details && log.details.toLowerCase().includes(term))
    );
  });

  const handleExportCSV = () => {
    if (filteredLogs.length === 0) { addToast('No logs to export', 'warning'); return; }
    const csv = Papa.unparse(filteredLogs.map(log => ({
      'User Name': log.user_name || 'System Auto',
      'User Email': log.user_email || '',
      'Role': log.user_role || 'Guest',
      'Action': log.action,
      'Details': log.details || '',
      'Timestamp': new Date(log.timestamp).toLocaleString(),
    })));
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `library-activity-logs-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    addToast('Logs CSV exported successfully!', 'success');
  };

  const handleExportPDF = () => {
    if (filteredLogs.length === 0) { addToast('No logs to export', 'warning'); return; }
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(16);
    doc.text('Smart Library — Full System Activity Logs', 14, 20);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 28);

    autoTable(doc, {
      startY: 34,
      head: [['User Account', 'Role', 'Action', 'Description', 'Timestamp']],
      body: filteredLogs.map(log => [
        `${log.user_name || 'System Auto'} (${log.user_email || ''})`,
        log.user_role || 'Guest',
        log.action,
        log.details || '',
        new Date(log.timestamp).toLocaleString(),
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [108, 93, 211] }
    });

    doc.save(`library-activity-logs-${new Date().toISOString().split('T')[0]}.pdf`);
    addToast('Logs PDF exported successfully!', 'success');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Activity size={22} style={{ color: 'var(--accent)' }} />
            Full System Activity Logs
          </h1>
          <p className="page-subtitle">Audit database modifications, check user logins, and track actions taken by students and staff.</p>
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

      {/* Filter bar */}
      <div className="card" style={{ padding: '0.875rem', display: 'flex', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
          <input
            type="text" placeholder="Filter logs by user name, action, or details…"
            value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
            className="input-field" style={{ paddingLeft: '2.25rem' }}
          />
        </div>
      </div>

      {/* Logs Table */}
      {loading ? (
        <div style={{ minHeight: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="spinner" />
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-state-icon"><ShieldAlert size={22} /></div>
          <h3 style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1rem' }}>No logs found</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No activities match your filtering keywords.</p>
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>User Account</th>
                  <th>System Role</th>
                  <th>Action Triggered</th>
                  <th>Detailed Description</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log) => {
                  const roleCls = ROLE_BADGE[log.user_role] || 'badge-slate';
                  return (
                    <tr key={log.id}>
                      <td style={{ minWidth: '160px' }}>
                        <p style={{ fontWeight: 650, color: 'var(--text-primary)', fontSize: '0.8rem' }}>{log.user_name || 'System Auto'}</p>
                        {log.user_email && <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{log.user_email}</span>}
                      </td>
                      <td>
                        <span className={`badge ${roleCls}`}>{log.user_role || 'Guest'}</span>
                      </td>
                      <td>
                        <span style={{ fontSize: '0.625rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', padding: '2px 6px', borderRadius: '4px', background: 'var(--accent-glow)', color: 'var(--accent)' }}>
                          {log.action}
                        </span>
                      </td>
                      <td style={{ minWidth: '220px', maxWidth: '380px', whiteSpace: 'normal', fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                        {log.details}
                      </td>
                      <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                        {new Date(log.timestamp).toLocaleString()}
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

export default AdminLogs;
