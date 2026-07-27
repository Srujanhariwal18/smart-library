import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { apiGet, apiPost, getCoverUrl } from '../utils/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Search, Filter, BookOpen, Layers, User, ChevronLeft, ChevronRight, Star, X, SlidersHorizontal } from 'lucide-react';
import RecommendationRow from '../components/RecommendationRow.jsx';
import GenrePopularityRing from '../components/GenrePopularityRing.jsx';

const Home = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToast } = useToast();

  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [authors, setAuthors] = useState([]);
  const [loading, setLoading] = useState(true);

  const [ratingsMap, setRatingsMap] = useState({});
  const [ratingModal, setRatingModal] = useState(null);
  const [ratingValue, setRatingValue] = useState(5);
  const [ratingComment, setRatingComment] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);
  const [returnedBookIds, setReturnedBookIds] = useState(new Set());

  const [advFiltersOpen, setAdvFiltersOpen] = useState(false);
  const [minYear, setMinYear] = useState('');
  const [maxYear, setMaxYear] = useState('');
  const [minRating, setMinRating] = useState(0);

  const [pagination, setPagination] = useState({ page: 1, limit: 6, totalItems: 0, totalPages: 1 });

  const searchVal   = searchParams.get('search')   || '';
  const categoryVal = searchParams.get('category') || '';
  const authorVal   = searchParams.get('author')   || '';
  const statusVal   = searchParams.get('status')   || '';
  const pageVal     = parseInt(searchParams.get('page')) || 1;

  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const data = await apiGet('/books/meta');
        setCategories(data.categories);
        setAuthors(data.authors);
      } catch (err) {
        console.error('Failed to load categories/authors:', err.message);
      }
    };
    fetchMetadata();
  }, []);

  useEffect(() => {
    const fetchBooks = async () => {
      setLoading(true);
      try {
        const query = new URLSearchParams();
        if (searchVal)   query.append('search',   searchVal);
        if (categoryVal) query.append('category', categoryVal);
        if (authorVal)   query.append('author',   authorVal);
        if (statusVal)   query.append('status',   statusVal);
        query.append('page',  pageVal.toString());
        query.append('limit', '6');
        const data = await apiGet(`/books?${query.toString()}`);
        setBooks(data.books);
        setPagination(data.pagination);
      } catch (err) {
        console.error('Failed to load books:', err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchBooks();
  }, [searchVal, categoryVal, authorVal, statusVal, pageVal]);

  useEffect(() => {
    const fetchRatings = async () => {
      try {
        const data = await apiGet('/catalog/ratings');
        const map = {};
        for (const r of (data || [])) map[r.book_id] = r;
        setRatingsMap(map);
      } catch { /* silent */ }
    };
    fetchRatings();
  }, []);

  useEffect(() => {
    if (!user || user.role !== 'student') return;
    const fetchReturned = async () => {
      try {
        const history = await apiGet('/borrows/history');
        const ids = new Set(history.filter(b => b.status === 'returned').map(b => b.book_id));
        setReturnedBookIds(ids);
      } catch { /* silent */ }
    };
    fetchReturned();
  }, [user]);

  const handleSubmitRating = async () => {
    if (!ratingModal) return;
    setSubmittingRating(true);
    try {
      await apiPost(`/books/${ratingModal.bookId}/review`, { rating: ratingValue, comment: ratingComment });
      addToast('Review submitted!', 'success');
      setRatingModal(null); setRatingComment(''); setRatingValue(5);
      const data = await apiGet('/catalog/ratings');
      const map = {};
      for (const r of (data || [])) map[r.book_id] = r;
      setRatingsMap(map);
    } catch (err) {
      addToast(err.message || 'Failed to submit review', 'error');
    } finally {
      setSubmittingRating(false);
    }
  };

  const filteredBooks = books.filter(book => {
    if (minYear && book.publication_year && book.publication_year < parseInt(minYear)) return false;
    if (maxYear && book.publication_year && book.publication_year > parseInt(maxYear)) return false;
    if (minRating > 0) {
      const rating = ratingsMap[book.id]?.avg_rating || 0;
      if (rating < minRating) return false;
    }
    return true;
  });

  const hasAdvFilters = minYear || maxYear || minRating > 0;

  const updateFilters = (key, value) => {
    const newParams = new URLSearchParams(searchParams);
    if (value) { newParams.set(key, value); } else { newParams.delete(key); }
    newParams.set('page', '1');
    setSearchParams(newParams);
  };

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > pagination.totalPages) return;
    const newParams = new URLSearchParams(searchParams);
    newParams.set('page', newPage.toString());
    setSearchParams(newParams);
  };

  const renderStars = (avg, size = 13) => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '1px' }}>
      {[1,2,3,4,5].map(n => (
        <Star key={n} size={size} style={{ color: n <= Math.round(avg) ? 'var(--warning)' : 'var(--bg-hover)', fill: n <= Math.round(avg) ? 'var(--warning)' : 'transparent' }} />
      ))}
    </span>
  );

  const selectStyle = {
    padding: '0.45rem 0.75rem',
    borderRadius: '8px',
    background: 'var(--bg-elevated)',
    border: '1px solid var(--border-md)',
    color: 'var(--text-secondary)',
    fontSize: '0.8rem',
    outline: 'none',
    cursor: 'pointer',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Page header */}
      <div>
        <h1 style={{ fontSize: '1.4rem', fontWeight: 800, letterSpacing: '-0.025em', color: 'var(--text-primary)' }}>
          Library Catalog
        </h1>
        <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
          Browse and search academic references, literature, study guides and digital publications.
        </p>
      </div>

      {/* Genre Popularity Ring — visible to ALL roles */}
      <GenrePopularityRing />

      {/* Recommendation Row — Students & Teachers only */}
      <RecommendationRow />

      {/* Filter bar */}
      <div style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        borderRadius: '12px',
        padding: '0.75rem 1rem',
        display: 'flex', flexWrap: 'wrap', gap: '0.625rem', alignItems: 'center',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Layers size={14} style={{ color: 'var(--text-muted)' }} />
          <select value={categoryVal} onChange={e => updateFilters('category', e.target.value)} style={selectStyle}>
            <option value="">All Categories</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <User size={14} style={{ color: 'var(--text-muted)' }} />
          <select value={authorVal} onChange={e => updateFilters('author', e.target.value)} style={selectStyle}>
            <option value="">All Authors</option>
            {categories.map(c => null) /* keep same structure */ && authors.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <BookOpen size={14} style={{ color: 'var(--text-muted)' }} />
          <select value={statusVal} onChange={e => updateFilters('status', e.target.value)} style={selectStyle}>
            <option value="">All Availability</option>
            <option value="available">Available Now</option>
            <option value="unavailable">Reserved / Checked Out</option>
          </select>
        </div>

        {(searchVal || categoryVal || authorVal || statusVal) && (
          <button
            onClick={() => setSearchParams(new URLSearchParams())}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.3rem',
              fontSize: '0.75rem', fontWeight: 700, color: 'var(--danger)',
              background: 'none', border: 'none', cursor: 'pointer', marginLeft: 'auto',
            }}
          >
            <X size={12} /> Clear All
          </button>
        )}

        <button
          onClick={() => setAdvFiltersOpen(v => !v)}
          style={{
            display: 'flex', alignItems: 'center', gap: '0.4rem',
            padding: '0.45rem 0.75rem', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 700,
            background: advFiltersOpen || hasAdvFilters ? 'var(--accent-glow)' : 'var(--bg-elevated)',
            color: advFiltersOpen || hasAdvFilters ? 'var(--accent)' : 'var(--text-muted)',
            border: `1px solid ${advFiltersOpen || hasAdvFilters ? 'var(--accent-hover)' : 'var(--border-md)'}`,
            cursor: 'pointer', transition: 'all 0.15s',
            marginLeft: (searchVal || categoryVal || authorVal || statusVal) ? '0' : 'auto',
          }}
        >
          <SlidersHorizontal size={13} />
          Advanced {hasAdvFilters ? '●' : ''}
        </button>
      </div>

      {/* Advanced Filter Panel */}
      {advFiltersOpen && (
        <div style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-md)',
          borderRadius: '12px',
          padding: '0.875rem 1rem',
          display: 'flex', flexWrap: 'wrap', gap: '0.875rem', alignItems: 'flex-end',
        }}>
          {[
            { label: 'Min Year', val: minYear, set: setMinYear, placeholder: '2000' },
            { label: 'Max Year', val: maxYear, set: setMaxYear, placeholder: String(new Date().getFullYear()) },
          ].map(({ label, val, set, placeholder }) => (
            <div key={label}>
              <label style={{ display: 'block', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '0.3rem' }}>{label}</label>
              <input
                type="number" min="1900" max={new Date().getFullYear()}
                value={val} onChange={e => set(e.target.value)} placeholder={placeholder}
                className="input-field"
                style={{ width: '110px' }}
              />
            </div>
          ))}
          <div>
            <label style={{ display: 'block', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '0.3rem' }}>Min Rating</label>
            <select value={minRating} onChange={e => setMinRating(Number(e.target.value))} className="input-field" style={{ width: '110px' }}>
              <option value={0}>Any Rating</option>
              {[1,2,3,4].map(n => <option key={n} value={n}>{n}+ Stars</option>)}
            </select>
          </div>
          {hasAdvFilters && (
            <button
              onClick={() => { setMinYear(''); setMaxYear(''); setMinRating(0); }}
              style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--danger)', background: 'none', border: 'none', cursor: 'pointer', paddingBottom: '0.35rem' }}
            >
              Clear
            </button>
          )}
        </div>
      )}

      {/* Book Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} style={{ borderRadius: '12px', overflow: 'hidden', background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
              <div className="skeleton" style={{ aspectRatio: '4/5' }} />
              <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div className="skeleton" style={{ height: '12px', width: '40%' }} />
                <div className="skeleton" style={{ height: '16px', width: '80%' }} />
                <div className="skeleton" style={{ height: '12px', width: '55%' }} />
              </div>
            </div>
          ))}
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '5rem 2rem', textAlign: 'center' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: '14px', background: 'var(--bg-surface)', border: '1px solid var(--border-md)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
            <BookOpen size={24} style={{ color: 'var(--text-muted)' }} />
          </div>
          <h3 style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: '0.375rem' }}>No books found</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Try modifying your search queries or filter attributes.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filteredBooks.map((book) => {
            const isAvailable = book.available_copies > 0;
            const coverUrl = getCoverUrl(book.cover_image);
            const bookRating = ratingsMap[book.id];
            const canRate = user?.role === 'student' && returnedBookIds.has(book.id);

            return (
              <div
                key={book.id}
                className="card card-hover"
                style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', cursor: 'pointer' }}
                onClick={() => navigate(`/books/${book.id}`)}
              >
                {/* Cover */}
                <div style={{ position: 'relative', aspectRatio: '3/4', overflow: 'hidden', background: 'var(--bg-hover)' }}>
                  <img
                    src={coverUrl}
                    alt={book.title}
                    onError={e => { e.target.src = getCoverUrl(null); }}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.4s ease' }}
                    onMouseEnter={e => { e.target.style.transform = 'scale(1.06)'; }}
                    onMouseLeave={e => { e.target.style.transform = 'scale(1)'; }}
                  />
                  {/* Availability badge */}
                  <div style={{ position: 'absolute', top: '0.625rem', left: '0.625rem', display: 'flex', gap: '0.375rem', flexWrap: 'wrap' }}>
                    <span style={{
                      padding: '2px 8px', borderRadius: '9999px', fontSize: '0.6rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em',
                      background: isAvailable ? 'var(--success)' : 'var(--danger)', color: '#fff',
                    }}>
                      {isAvailable ? 'Available' : 'Checked Out'}
                    </span>
                    {book.ebook_path && (
                      <span style={{ padding: '2px 8px', borderRadius: '9999px', fontSize: '0.6rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', background: 'var(--accent)', color: '#fff' }}>
                        E-Book
                      </span>
                    )}
                  </div>
                  {/* Location */}
                  <div style={{ position: 'absolute', bottom: '0.5rem', right: '0.5rem', background: 'var(--text-primary)', color: 'var(--bg-surface)', fontSize: '0.625rem', fontWeight: 700, padding: '2px 7px', borderRadius: '5px' }}>
                    {book.location || 'Library Stock'}
                  </div>
                </div>

                {/* Info */}
                <div style={{ padding: '0.875rem', flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '0.625rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--accent)', display: 'block', marginBottom: '0.3rem' }}>
                    {book.category_name || 'General'}
                  </span>
                  <h3 style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text-primary)', marginBottom: '0.2rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {book.title}
                  </h3>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
                    by {book.author_name || 'Unknown Author'}
                  </p>
                  {book.description && (
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.5, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', marginBottom: '0.5rem' }}>
                      {book.description}
                    </p>
                  )}
                  {bookRating && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.5rem' }}>
                      {renderStars(bookRating.avg_rating)}
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        {bookRating.avg_rating.toFixed(1)} ({bookRating.review_count})
                      </span>
                    </div>
                  )}

                  {/* Footer */}
                  <div style={{ marginTop: 'auto', paddingTop: '0.625rem', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      {book.available_copies}/{book.total_copies} copies
                    </span>
                    <div style={{ display: 'flex', gap: '0.375rem' }} onClick={e => e.stopPropagation()}>
                      {canRate && (
                        <button
                          onClick={() => setRatingModal({ bookId: book.id, bookTitle: book.title })}
                          style={{
                            display: 'flex', alignItems: 'center', gap: '0.25rem',
                            padding: '0.3rem 0.6rem', borderRadius: '6px', fontSize: '0.7rem', fontWeight: 700,
                            background: 'var(--warning-bg)', color: 'var(--warning)', border: '1px solid var(--warning-border)',
                            cursor: 'pointer',
                          }}
                        >
                          <Star size={10} style={{ fill: 'var(--warning)' }} /> Rate
                        </button>
                      )}
                      <button
                        onClick={() => navigate(`/books/${book.id}`)}
                        style={{
                          padding: '0.3rem 0.6rem', borderRadius: '6px', fontSize: '0.7rem', fontWeight: 700,
                          background: 'var(--accent-glow)', color: 'var(--accent)', border: '1px solid var(--border-md)',
                          cursor: 'pointer',
                        }}
                      >
                        Details
                      </button>
                    </div>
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
            onClick={() => handlePageChange(pagination.page - 1)}
            disabled={pagination.page === 1}
            className="btn btn-ghost"
            style={{ padding: '0.4rem 0.6rem' }}
          >
            <ChevronLeft size={16} />
          </button>
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', padding: '0 0.75rem' }}>
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            onClick={() => handlePageChange(pagination.page + 1)}
            disabled={pagination.page === pagination.totalPages}
            className="btn btn-ghost"
            style={{ padding: '0.4rem 0.6rem' }}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}

      {/* Rating Modal */}
      {ratingModal && (
        <div className="modal-overlay">
          <div className="modal-card w-full max-w-[380px] mx-4 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Star size={15} style={{ color: 'var(--warning)', fill: 'var(--warning)' }} />
                <span style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text-primary)' }}>Rate Book</span>
              </div>
              <button onClick={() => setRatingModal(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X size={16} />
              </button>
            </div>
            <div style={{ padding: '1.25rem' }}>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '1rem', fontWeight: 600 }}>{ratingModal.bookTitle}</p>
              {/* Star picker */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                {[1,2,3,4,5].map(n => (
                  <button key={n} onClick={() => setRatingValue(n)} style={{ background: 'none', border: 'none', cursor: 'pointer', transition: 'transform 0.1s', padding: 0 }}
                    onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.2)'; }}
                    onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)'; }}
                  >
                    <Star size={30} style={{ color: n <= ratingValue ? 'var(--warning)' : 'var(--bg-hover)', fill: n <= ratingValue ? 'var(--warning)' : 'transparent', transition: 'all 0.1s' }} />
                  </button>
                ))}
              </div>
              <p style={{ textAlign: 'center', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>{ratingValue} / 5 stars</p>
              <textarea
                rows={3}
                value={ratingComment}
                onChange={e => setRatingComment(e.target.value)}
                placeholder="Write a short review (optional)…"
                className="input-field"
                style={{ resize: 'none', marginBottom: '1rem' }}
              />
              <div style={{ display: 'flex', gap: '0.625rem', justifyContent: 'flex-end' }}>
                <button onClick={() => setRatingModal(null)} className="btn btn-ghost">Cancel</button>
                <button onClick={handleSubmitRating} disabled={submittingRating} className="btn btn-primary">
                  {submittingRating ? <span className="spinner-sm" /> : <><Star size={13} style={{ fill: '#fff' }} /> Submit</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Home;
