import React, { useState } from 'react';
import { apiUpload, apiGet } from '../../utils/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { GraduationCap, UploadCloud, X, ExternalLink, FileText } from 'lucide-react';

const BRANCHES = ['Computer Science', 'Electronics', 'Mechanical', 'Civil', 'Information Technology', 'Electrical', 'Chemical'];
const SUBJECTS = ['Mathematics', 'Physics', 'Chemistry', 'Programming', 'Data Structures', 'Networks', 'DBMS', 'OS', 'English'];

const labelStyle = { display: 'block', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '0.375rem' };

const ExamPaperUpload = () => {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [showForm, setShowForm] = useState(false);
  const [papers, setPapers] = useState([]);
  const [loadingPapers, setLoadingPapers] = useState(false);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [branch, setBranch] = useState(BRANCHES[0]);
  const [year, setYear] = useState(new Date().getFullYear());
  const [pdfFile, setPdfFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchPapers = async () => {
    setLoadingPapers(true);
    try {
      const data = await apiGet('/exam-papers');
      setPapers(data || []);
    } catch (err) {
      addToast(err.message || 'Failed to load papers', 'error');
    } finally {
      setLoadingPapers(false);
    }
  };

  React.useEffect(() => { fetchPapers(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!pdfFile) { addToast('Please select a PDF file', 'error'); return; }
    const formData = new FormData();
    formData.append('title', title);
    formData.append('subject', subject);
    formData.append('branch', branch);
    formData.append('year', year);
    formData.append('uploaded_by', user.id);
    formData.append('paper', pdfFile);
    setSubmitting(true);
    try {
      await apiUpload('/exam-papers', formData, 'POST');
      addToast('Exam paper uploaded successfully!', 'success');
      setTitle(''); setSubject(SUBJECTS[0]); setBranch(BRANCHES[0]);
      setYear(new Date().getFullYear()); setPdfFile(null);
      setShowForm(false);
      fetchPapers();
    } catch (err) {
      addToast(err.message || 'Upload failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <GraduationCap size={22} style={{ color: 'var(--accent)' }} />
            Exam Paper Archive
          </h1>
          <p className="page-subtitle">Upload past exam papers for students to browse and download.</p>
        </div>
        <button onClick={() => setShowForm(true)} className="btn btn-primary" style={{ flexShrink: 0 }}>
          <UploadCloud size={14} /> Upload Paper
        </button>
      </div>

      {/* Upload Modal */}
      {showForm && (
        <div className="modal-overlay">
          <div className="modal-card w-full max-w-[460px] mx-4 max-h-[90vh] overflow-y-auto">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <UploadCloud size={15} style={{ color: 'var(--accent)' }} />
                <span style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text-primary)' }}>Upload Exam Paper</span>
              </div>
              <button onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSubmit} style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
              <div>
                <label style={labelStyle}>Paper Title</label>
                <input type="text" required value={title} onChange={e => setTitle(e.target.value)}
                  placeholder="e.g. B.Tech CS Sem 5 — Data Structures 2024"
                  className="input-field" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label style={labelStyle}>Branch</label>
                  <select value={branch} onChange={e => setBranch(e.target.value)} className="input-field" style={{ appearance: 'none' }}>
                    {BRANCHES.map(b => <option key={b} value={b}>{b}</option>)}
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Subject</label>
                  <select value={subject} onChange={e => setSubject(e.target.value)} className="input-field" style={{ appearance: 'none' }}>
                    {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label style={labelStyle}>Year</label>
                <input type="number" required min="2000" max={new Date().getFullYear()} value={year}
                  onChange={e => setYear(parseInt(e.target.value))} className="input-field" />
              </div>
              <div>
                <label style={labelStyle}>PDF File</label>
                <div style={{
                  border: `1px dashed ${pdfFile ? 'var(--accent)' : 'var(--border-md)'}`,
                  borderRadius: '8px', padding: '0.875rem',
                  background: pdfFile ? 'var(--accent-glow)' : 'var(--bg-hover)',
                  display: 'flex', alignItems: 'center', gap: '0.625rem', transition: 'all 0.15s',
                }}>
                  <FileText size={16} style={{ color: pdfFile ? 'var(--accent)' : 'var(--text-muted)', flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <input type="file" accept="application/pdf" required id="pdf-upload"
                      onChange={e => setPdfFile(e.target.files[0])} style={{ display: 'none' }} />
                    <label htmlFor="pdf-upload" style={{ cursor: 'pointer', fontSize: '0.8rem', color: pdfFile ? 'var(--accent)' : 'var(--text-muted)', fontWeight: 600 }}>
                      {pdfFile ? pdfFile.name : 'Click to select PDF…'}
                    </label>
                    {pdfFile && (
                      <p style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {(pdfFile.size / 1024).toFixed(0)} KB
                      </p>
                    )}
                  </div>
                  {pdfFile && (
                    <button type="button" onClick={() => setPdfFile(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.625rem', paddingTop: '0.25rem', borderTop: '1px solid var(--border)', marginTop: '0.25rem' }}>
                <button type="button" onClick={() => setShowForm(false)} className="btn btn-ghost">Cancel</button>
                <button type="submit" disabled={submitting} className="btn btn-primary">
                  {submitting ? <span className="spinner-sm" /> : <UploadCloud size={13} />}
                  Upload
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Papers table */}
      {loadingPapers ? (
        <div style={{ minHeight: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="spinner" />
        </div>
      ) : papers.length === 0 ? (
        <div className="card empty-state" style={{ padding: '3rem' }}>
          <div className="empty-state-icon"><GraduationCap size={22} /></div>
          <h3 style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1rem' }}>No exam papers uploaded yet</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Click "Upload Paper" to add the first one.</p>
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Branch</th>
                  <th>Subject</th>
                  <th>Year</th>
                  <th style={{ textAlign: 'center' }}>View</th>
                </tr>
              </thead>
              <tbody>
                {papers.map(p => (
                  <tr key={p.id}>
                    <td style={{ maxWidth: '250px' }}>
                      <p style={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title}</p>
                    </td>
                    <td>{p.branch}</td>
                    <td>{p.subject}</td>
                    <td style={{ fontWeight: 600 }}>{p.year}</td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        onClick={() => window.open(p.file_url, '_blank', 'noopener,noreferrer')}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                          fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent)',
                          padding: '0.25rem 0.625rem', borderRadius: '6px',
                          background: 'var(--accent-glow)', border: '1px solid var(--border-md)',
                          cursor: 'pointer', transition: 'all 0.15s',
                        }}
                      >
                        <ExternalLink size={11} /> View PDF
                      </button>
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

export default ExamPaperUpload;
