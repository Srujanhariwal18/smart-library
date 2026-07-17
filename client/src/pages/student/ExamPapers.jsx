import React, { useState, useEffect } from 'react';
import { apiGet } from '../../utils/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Download, Search, FileText, GraduationCap, Calendar, BookOpen, X } from 'lucide-react';

const BRANCHES = ['All Branches', 'Computer Science', 'Electronics', 'Mechanical', 'Civil', 'Information Technology', 'Electrical', 'Chemical'];
const SUBJECTS = ['All Subjects', 'Mathematics', 'Physics', 'Chemistry', 'Programming', 'Data Structures', 'Networks', 'DBMS', 'OS', 'English'];
const YEARS_LIST = ['All Years', ...Array.from({ length: 10 }, (_, i) => String(new Date().getFullYear() - i))];

const ExamPapers = () => {
  const [papers, setPapers] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  const [search, setSearch] = useState('');
  const [branch, setBranch] = useState('All Branches');
  const [subject, setSubject] = useState('All Subjects');
  const [year, setYear] = useState('All Years');

  useEffect(() => {
    const fetchPapers = async () => {
      setLoading(true);
      try {
        const data = await apiGet('/exam-papers');
        setPapers(data || []);
      } catch (err) {
        addToast(err.message || 'Failed to load exam papers', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchPapers();
  }, []);

  const filtered = papers.filter(p => {
    const matchSearch = !search || p.title.toLowerCase().includes(search.toLowerCase()) || p.subject.toLowerCase().includes(search.toLowerCase());
    const matchBranch = branch === 'All Branches' || p.branch === branch;
    const matchSubject = subject === 'All Subjects' || p.subject === subject;
    const matchYear = year === 'All Years' || String(p.year) === year;
    return matchSearch && matchBranch && matchSubject && matchYear;
  });

  const hasFilters = branch !== 'All Branches' || subject !== 'All Subjects' || year !== 'All Years' || search;
  const selectStyle = {
    padding: '0.45rem 0.75rem', borderRadius: '8px',
    background: 'var(--bg-elevated)', border: '1px solid var(--border-md)',
    color: 'var(--text-secondary)', fontSize: '0.8rem', outline: 'none',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <GraduationCap size={22} style={{ color: 'var(--accent)' }} />
          Past Exam Paper Archive
        </h1>
        <p className="page-subtitle">Browse, filter, and download previous year question papers across all branches and subjects.</p>
      </div>

      {/* Filter bar */}
      <div className="card" style={{ padding: '0.875rem', display: 'flex', flexWrap: 'wrap', gap: '0.625rem', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 200px', minWidth: '180px' }}>
          <Search size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
          <input
            type="text" placeholder="Search by title or subject…"
            value={search} onChange={e => setSearch(e.target.value)}
            className="input-field" style={{ paddingLeft: '2.25rem' }}
          />
        </div>
        <select value={branch} onChange={e => setBranch(e.target.value)} style={selectStyle}>
          {BRANCHES.map(b => <option key={b} value={b}>{b}</option>)}
        </select>
        <select value={subject} onChange={e => setSubject(e.target.value)} style={selectStyle}>
          {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={year} onChange={e => setYear(e.target.value)} style={selectStyle}>
          {YEARS_LIST.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
        {hasFilters && (
          <button
            onClick={() => { setSearch(''); setBranch('All Branches'); setSubject('All Subjects'); setYear('All Years'); }}
            style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem', fontWeight: 700, color: 'var(--danger)', background: 'none', border: 'none', cursor: 'pointer' }}
          >
            <X size={12} /> Clear
          </button>
        )}
      </div>

      {/* Count */}
      {!loading && (
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
          {filtered.length} paper{filtered.length !== 1 ? 's' : ''} found
        </p>
      )}

      {/* Grid */}
      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '0.875rem' }}>
          {[...Array(6)].map((_, i) => (
            <div key={i} className="card skeleton" style={{ height: '160px' }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-state-icon"><FileText size={22} /></div>
          <h3 style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1rem' }}>No papers found</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Try adjusting your filters or search query.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '0.875rem' }}>
          {filtered.map(paper => (
            <div key={paper.id} className="card card-hover" style={{ padding: '1.125rem', display: 'flex', flexDirection: 'column' }}>
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '0.875rem' }}>
                <div style={{
                  width: '40px', height: '40px', borderRadius: '10px', flexShrink: 0,
                  background: 'var(--accent-glow)', border: '1px solid var(--border-md)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <FileText size={18} style={{ color: 'var(--accent)' }} />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h3 style={{ fontWeight: 700, fontSize: '0.8375rem', color: 'var(--text-primary)', lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {paper.title}
                  </h3>
                  <p style={{ fontSize: '0.7rem', color: 'var(--accent)', fontWeight: 700, marginTop: '2px' }}>{paper.subject}</p>
                </div>
              </div>

              {/* Meta */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', marginBottom: '0.875rem', flex: 1 }}>
                {[
                  { icon: BookOpen, label: paper.branch },
                  { icon: Calendar, label: `Year ${paper.year}` },
                ].map(({ icon: Icon, label }) => (
                  <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Icon size={11} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{label}</span>
                  </div>
                ))}
              </div>

              {/* Download */}
              <a
                href={paper.file_url} target="_blank" rel="noopener noreferrer" download
                className="btn btn-primary"
                style={{ justifyContent: 'center', width: '100%', textDecoration: 'none' }}
              >
                <Download size={13} /> Download PDF
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ExamPapers;
