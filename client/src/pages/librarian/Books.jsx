import React, { useState, useEffect } from 'react';
import { apiGet, apiDelete, apiUpload, apiPost, getCoverUrl } from '../../utils/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import {
  FolderOpen, Plus, Edit3, Trash2, FileText, UploadCloud,
  X, Check, ChevronLeft, ChevronRight, BookOpen, Search, ScanLine, Sparkles
} from 'lucide-react';
import BarcodeScannerModal from '../../components/BarcodeScannerModal.jsx';

const labelStyle = { display: 'block', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '0.375rem' };

const LibrarianBooks = () => {
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [authors, setAuthors] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  // Search/Pagination
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ totalPages: 1 });

  // Modal states
  const [showBookModal, setShowBookModal] = useState(false);
  const [showEbookModal, setShowEbookModal] = useState(false);
  const [selectedBook, setSelectedBook] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form states (Book)
  const [title, setTitle] = useState('');
  const [isbn, setIsbn] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [authorId, setAuthorId] = useState('');
  const [publicationYear, setPublicationYear] = useState('');
  const [description, setDescription] = useState('');
  const [totalCopies, setTotalCopies] = useState(1);
  const [location, setLocation] = useState('');
  const [coverFile, setCoverFile] = useState(null);
  const [coverUrl, setCoverUrl] = useState('');
  const [showScannerModal, setShowScannerModal] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);

  // Form states (Ebook)
  const [pdfFile, setPdfFile] = useState(null);

  const fetchBooks = async () => {
    setLoading(true);
    try {
      const data = await apiGet(`/books?search=${encodeURIComponent(searchTerm)}&page=${page}&limit=6`);
      setBooks(data.books);
      setPagination(data.pagination);
    } catch (err) {
      addToast(err.message || 'Failed to load books', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchMetadata = async () => {
    try {
      const data = await apiGet('/books/meta');
      setCategories(data.categories);
      setAuthors(data.authors);
    } catch (err) {
      console.error(err.message);
    }
  };

  useEffect(() => {
    fetchBooks();
  }, [page, searchTerm]);

  useEffect(() => {
    fetchMetadata();
  }, []);

  const handleOpenAddModal = () => {
    setSelectedBook(null);
    setTitle('');
    setIsbn('');
    setCategoryId('');
    setAuthorId('');
    setPublicationYear('');
    setDescription('');
    setTotalCopies(1);
    setLocation('');
    setCoverFile(null);
    setCoverUrl('');
    setShowBookModal(true);
  };

  const handleOpenEditModal = (book) => {
    setSelectedBook(book);
    setTitle(book.title);
    setIsbn(book.isbn);
    setCategoryId(book.category_id || '');
    setAuthorId(book.author_id || '');
    setPublicationYear(book.publication_year || '');
    setDescription(book.description || '');
    setTotalCopies(book.total_copies);
    setLocation(book.location || '');
    setCoverFile(null);
    setCoverUrl(book.cover_image || '');
    setShowBookModal(true);
  };

  const handleIsbnLookup = async (isbnToLookup) => {
    const code = (isbnToLookup || isbn).trim().replace(/[-\s]/g, '');
    if (!code) {
      addToast('Please enter an ISBN code first', 'warning');
      return;
    }
    setLookingUp(true);
    try {
      const res = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${code}&format=json&jscmd=data`);
      if (!res.ok) throw new Error('Network response was not ok');
      const data = await res.json();
      const bookKey = `ISBN:${code}`;
      const info = data[bookKey];
      if (!info) {
        addToast('No books found for this ISBN in OpenLibrary database', 'warning');
        return;
      }

      setTitle(info.title + (info.subtitle ? `: ${info.subtitle}` : ''));

      const yearMatch = info.publish_date?.match(/\d{4}/);
      if (yearMatch) setPublicationYear(yearMatch[0]);

      setDescription(info.notes || (info.excerpts?.[0]?.text) || info.description || 'Auto-filled synopsis.');

      const largeCover = info.cover?.large || info.cover?.medium || info.cover?.small || '';
      if (largeCover) setCoverUrl(largeCover);

      const authorName = info.authors?.[0]?.name;
      if (authorName) {
        const matched = authors.find(a => a.name.toLowerCase() === authorName.toLowerCase());
        if (matched) {
          setAuthorId(matched.id.toString());
        } else {
          addToast(`Author "${authorName}" matches OpenLibrary, but not present in local database.`, 'info');
        }
      }

      const subjects = info.subjects || [];
      let matchedCat = null;
      for (const sub of subjects) {
        matchedCat = categories.find(c => c.name.toLowerCase().includes(sub.name.toLowerCase()) || sub.name.toLowerCase().includes(c.name.toLowerCase()));
        if (matchedCat) break;
      }
      if (matchedCat) setCategoryId(matchedCat.id.toString());

      addToast('Book details auto-filled successfully!', 'success');
    } catch (err) {
      console.error(err);
      addToast('ISBN metadata lookup failed. Please enter details manually.', 'error');
    } finally {
      setLookingUp(false);
    }
  };

  const handleOpenEbookModal = (book) => {
    setSelectedBook(book);
    setPdfFile(null);
    setShowEbookModal(true);
  };

  const handleDelete = async (bookId) => {
    if (!window.confirm('Are you sure you want to delete this book? This will clear all borrow records, wishlist items, and reviews.')) return;
    try {
      await apiDelete(`/books/${bookId}`);
      addToast('Book deleted successfully', 'success');
      fetchBooks();
    } catch (err) {
      addToast(err.message || 'Deletion failed', 'error');
    }
  };

  const handleBookSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (!title.trim()) {
      addToast('Please enter a book title', 'warning');
      return;
    }
    if (!isbn.trim()) {
      addToast('Please enter an ISBN number', 'warning');
      return;
    }

    setSubmitting(true);
    const formData = new FormData();
    formData.append('title', title.trim());
    formData.append('isbn', isbn.trim());
    formData.append('category_id', categoryId);
    formData.append('author_id', authorId);
    formData.append('publication_year', publicationYear);
    formData.append('description', description);
    formData.append('total_copies', totalCopies.toString());
    formData.append('location', location);
    if (coverFile) {
      formData.append('cover', coverFile);
    } else if (coverUrl) {
      formData.append('cover', coverUrl);
    }

    try {
      if (selectedBook) {
        await apiUpload(`/books/${selectedBook.id}`, formData, 'PUT');
        addToast('Book updated successfully', 'success');
      } else {
        await apiUpload('/books', formData, 'POST');
        addToast('Book added successfully', 'success');
      }
      setShowBookModal(false);
      // Reset search and return to page 1 so newly cataloged book is immediately visible
      setSearchTerm('');
      setPage(1);
      await fetchBooks();
    } catch (err) {
      addToast(err.message || 'Saving book details failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEbookSubmit = async (e) => {
    e.preventDefault();
    if (!pdfFile) return;

    const formData = new FormData();
    formData.append('pdf', pdfFile);

    try {
      await apiUpload(`/books/${selectedBook.id}/ebook`, formData, 'POST');
      addToast('E-book PDF uploaded successfully', 'success');
      setShowEbookModal(false);
      fetchBooks();
    } catch (err) {
      addToast(err.message || 'E-book upload failed', 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FolderOpen size={22} style={{ color: 'var(--accent)' }} />
            Book Inventory Manager
          </h1>
          <p className="page-subtitle">Catalog new additions, edit publication details, upload PDFs, and check stock count.</p>
        </div>
        <button onClick={handleOpenAddModal} className="btn btn-primary" style={{ flexShrink: 0 }}>
          <Plus size={15} /> Add New Book
        </button>
      </div>

      {/* Filter bar */}
      <div className="card" style={{ padding: '0.875rem', display: 'flex', gap: '0.625rem', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
          <input
            type="text" placeholder="Search by title or ISBN…"
            value={searchTerm} onChange={e => { setSearchTerm(e.target.value); setPage(1); }}
            className="input-field" style={{ paddingLeft: '2.25rem' }}
          />
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="card skeleton" style={{ height: '160px' }} />
          ))}
        </div>
      ) : books.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-state-icon"><BookOpen size={22} /></div>
          <h3 style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1rem' }}>No catalog books</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Get started by clicking the "Add New Book" button.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {books.map((book) => {
            const hasEbook = !!book.ebook_path;
            const coverUrl = getCoverUrl(book.cover_image);

            return (
              <div
                key={book.id}
                className="card card-hover"
                style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', padding: '0.875rem' }}
              >
                <img
                  src={coverUrl} alt={book.title}
                  onError={e => { e.target.src = getCoverUrl(null); }}
                  style={{ width: '56px', height: '72px', objectFit: 'cover', borderRadius: '7px', background: 'var(--bg-hover)', flexShrink: 0, border: '1px solid var(--border)' }}
                />

                <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
                  <div>
                    <h3 style={{ fontWeight: 700, fontSize: '0.8375rem', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: '0.15rem' }}>{book.title}</h3>
                    <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>ISBN: {book.isbn}</p>
                    <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '1px' }}>Location: {book.location || 'N/A'}</p>
                    <p style={{ fontSize: '0.725rem', color: 'var(--accent)', fontWeight: 700, marginTop: '4px' }}>
                      {book.available_copies} / {book.total_copies} Copies Available
                    </p>
                  </div>

                  <div style={{ display: 'flex', itemsCenter: 'center', gap: '0.375rem', marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border)' }}>
                    <button
                      onClick={() => handleOpenEditModal(book)}
                      className="btn btn-ghost"
                      style={{ padding: '0.3rem 0.5rem', fontSize: '0.7rem' }}
                      title="Edit Book Details"
                    >
                      <Edit3 size={12} /> Edit
                    </button>                    <button
                      onClick={() => handleOpenEbookModal(book)}
                      className="btn btn-ghost"
                      style={{ padding: '0.3rem 0.5rem', fontSize: '0.7rem', color: hasEbook ? 'var(--success)' : undefined }}
                      title={hasEbook ? 'Update PDF E-book' : 'Upload PDF E-book'}
                    >
                      <FileText size={12} /> {hasEbook ? 'E-Book ✓' : 'E-Book +'}
                    </button>
 
                    <button
                      onClick={() => handleDelete(book.id)}
                      className="btn-danger-ghost"
                      style={{
                        padding: '0.3rem 0.5rem', fontSize: '0.7rem', borderRadius: '6px', background: 'none', border: 'none', cursor: 'pointer',
                        color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '0.2rem', transition: 'all 0.15s'
                      }}
                      onMouseEnter={e => { e.currentTarget.style.color = 'var(--danger)'; e.currentTarget.style.background = 'var(--danger-bg)'; }}
                      onMouseLeave={e => { e.currentTarget.style.color = 'var(--danger)'; e.currentTarget.style.background = 'none'; }}
                      title="Delete Book"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {!loading && pagination.totalPages > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
          <button
            onClick={() => setPage(page - 1)} disabled={page === 1}
            className="btn btn-ghost" style={{ padding: '0.4rem 0.6rem' }}
          >
            <ChevronLeft size={16} />
          </button>
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', padding: '0 0.75rem' }}>
            Page {page} of {pagination.totalPages}
          </span>
          <button
            onClick={() => setPage(page + 1)} disabled={page === pagination.totalPages}
            className="btn btn-ghost" style={{ padding: '0.4rem 0.6rem' }}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}

      {/* Modal: Add/Edit Book */}
      {showBookModal && (
        <div className="modal-overlay">
          <div className="modal-card w-full max-w-[560px] mx-4 max-h-[90vh] overflow-y-auto">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)' }}>
              <span style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                {selectedBook ? 'Edit Book Details' : 'Catalog New Book Addition'}
              </span>
              <button onClick={() => setShowBookModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleBookSubmit} style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
              <div>
                <label style={labelStyle}>Book Title</label>
                <input
                  type="text" required value={title} onChange={e => setTitle(e.target.value)}
                  className="input-field" placeholder="E.g. A Brief History of Time"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="col-span-1 sm:col-span-2">
                  <label style={labelStyle}>ISBN Number</label>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      type="text" required value={isbn} onChange={e => setIsbn(e.target.value)}
                      className="input-field" style={{ flex: 1 }} placeholder="9780553380163"
                    />
                    <button
                      type="button" onClick={() => setShowScannerModal(true)}
                      className="btn btn-ghost" style={{ padding: '0.5rem 0.75rem', flexShrink: 0 }}
                    >
                      <ScanLine size={15} />
                    </button>
                    <button
                      type="button" disabled={lookingUp} onClick={() => handleIsbnLookup(isbn)}
                      className="btn"
                      style={{
                        padding: '0.5rem 0.75rem', flexShrink: 0,
                        background: 'var(--accent-glow)', color: 'var(--accent)', border: '1px solid var(--border-md)',
                        cursor: lookingUp ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', fontWeight: 700
                      }}
                    >
                      {lookingUp ? <span className="spinner-sm" /> : <><Sparkles size={12} /> Lookup</>}
                    </button>
                  </div>
                </div>

                <div>
                  <label style={labelStyle}>Publication Year</label>
                  <input
                    type="number" value={publicationYear} onChange={e => setPublicationYear(e.target.value)}
                    className="input-field" placeholder="1998"
                  />
                </div>

                <div>
                  <label style={labelStyle}>Shelf Location</label>
                  <input
                    type="text" value={location} onChange={e => setLocation(e.target.value)}
                    className="input-field" placeholder="Rack A-3"
                  />
                </div>

                <div>
                  <label style={labelStyle}>Category</label>
                  <select value={categoryId} onChange={e => setCategoryId(e.target.value)} className="input-field" style={{ appearance: 'none' }}>
                    <option value="">Select Category (Optional)</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Author</label>
                  <select value={authorId} onChange={e => setAuthorId(e.target.value)} className="input-field" style={{ appearance: 'none' }}>
                    <option value="">Select Author (Optional)</option>
                    {authors.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Total Stock Count</label>
                  <input
                    type="number" min="0" required value={totalCopies} onChange={e => setTotalCopies(parseInt(e.target.value) || 1)}
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label style={labelStyle}>Description / Summary</label>
                <textarea
                  rows="3" value={description} onChange={e => setDescription(e.target.value)}
                  className="input-field" style={{ resize: 'none' }} placeholder="Enter book synopsis or summary details..."
                />
              </div>

              <div>
                <label style={labelStyle}>Book Cover Image (File or URL)</label>
                <input
                  type="file" accept="image/*" onChange={e => setCoverFile(e.target.files[0])}
                  className="input-field" style={{ padding: '0.45rem' }}
                />
                {coverUrl && !coverFile && (
                  <p style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    Current Cover: {coverUrl.substring(0, 50)}...
                  </p>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.625rem', paddingTop: '0.25rem', borderTop: '1px solid var(--border)', marginTop: '0.25rem' }}>
                <button type="button" disabled={submitting} onClick={() => setShowBookModal(false)} className="btn btn-ghost">Cancel</button>
                <button type="submit" disabled={submitting} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  {submitting ? <><span className="spinner-sm" /> Saving…</> : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Upload E-book */}
      {showEbookModal && (
        <div className="modal-overlay">
          <div className="modal-card w-full max-w-[420px] mx-4 max-h-[90vh] overflow-y-auto">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)' }}>
              <span style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text-primary)' }}>Upload PDF E-Book</span>
              <button onClick={() => setShowEbookModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleEbookSubmit} style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                Attach a digital PDF copy for <strong>"{selectedBook?.title}"</strong>.
              </p>
              <div>
                <input
                  type="file" accept="application/pdf" required onChange={e => setPdfFile(e.target.files[0])}
                  className="input-field" style={{ padding: '0.45rem' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.625rem', paddingTop: '0.25rem', borderTop: '1px solid var(--border)', marginTop: '0.25rem' }}>
                <button type="button" onClick={() => setShowEbookModal(false)} className="btn btn-ghost">Cancel</button>
                <button type="submit" disabled={!pdfFile} className="btn btn-primary">Upload PDF</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showScannerModal && (
        <BarcodeScannerModal
          onScan={(text) => { setIsbn(text); handleIsbnLookup(text); }}
          onClose={() => setShowScannerModal(false)}
        />
      )}
    </div>
  );
};

export default LibrarianBooks;
