import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { apiGet, apiPost, getCoverUrl } from '../utils/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  Heart, Download, Star, Calendar, MessageSquare,
  MapPin, BookOpen, Layers, User, Award, ArrowLeft
} from 'lucide-react';

const BookDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToast } = useToast();

  const [book, setBook] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  const [inWishlist, setInWishlist] = useState(false);
  const [reserving, setReserving] = useState(false);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [borrowStatus, setBorrowStatus] = useState(null);
  const [hasActiveReservation, setHasActiveReservation] = useState(false);
  const [borrowRequestLoading, setBorrowRequestLoading] = useState(false);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const fetchBookDetails = async () => {
    try {
      const data = await apiGet(`/books/${id}`);
      setBook(data.book);
      setReviews(data.reviews);

      if (user && (user.role === 'student' || user.role === 'teacher')) {
        const wishlist = await apiGet('/wishlist');
        const isSaved = wishlist.some((item) => item.id === data.book.id);
        setInWishlist(isSaved);

        const history = await apiGet('/borrows/history');
        const record = history.find(b => b.book_id === data.book.id && ['pending_borrow', 'borrowed', 'overdue', 'pending_renewal', 'pending_return'].includes(b.status));
        setBorrowStatus(record ? record.status : null);

        // Check if user already has a pending reservation for this book
        const reservations = await apiGet('/reservations');
        const pendingRes = reservations.find(r => r.book_id === data.book.id && r.status === 'pending');
        setHasActiveReservation(!!pendingRes);
      }
    } catch (err) {
      addToast(err.message || 'Failed to load book details', 'error');
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchBookDetails(); }, [id, user]);

  const handleWishlistToggle = async () => {
    if (wishlistLoading) return;
    setWishlistLoading(true);
    try {
      const res = await apiPost('/wishlist/toggle', { bookId: book.id });
      setInWishlist(res.inWishlist);
      addToast(res.message, 'success');
    } catch (err) {
      addToast(err.message || 'Wishlist update failed', 'error');
    } finally {
      setWishlistLoading(false);
    }
  };

  const handleReserve = async () => {
    setReserving(true);
    try {
      const res = await apiPost('/reservations/reserve', { bookId: book.id });
      addToast(res.message, 'success');
      fetchBookDetails();
    } catch (err) {
      addToast(err.message || 'Reservation failed', 'error');
    } finally {
      setReserving(false);
    }
  };

  const handleRequestBorrow = async () => {
    setBorrowRequestLoading(true);
    try {
      const res = await apiPost('/borrows/request-borrow', { bookId: book.id });
      addToast(res.message, 'success');
      fetchBookDetails();
    } catch (err) {
      addToast(err.message || 'Borrow request failed', 'error');
    } finally {
      setBorrowRequestLoading(false);
    }
  };

  const handleDownloadEbook = async () => {
    try {
      const isSupabaseEnabled = !!import.meta.env.VITE_SUPABASE_URL;
      if (isSupabaseEnabled) {
        if (!book.ebook_path) throw new Error('E-book is missing.');
        // Supabase Storage URLs are cross-origin — 'download' attribute is blocked by browsers.
        // Open the PDF in a new tab so it renders correctly.
        window.open(book.ebook_path, '_blank', 'noopener,noreferrer');
        addToast('E-book opened in a new tab', 'success');
        return;
      }
      // Local Express mode: stream the file from our backend
      const token = localStorage.getItem('lib_token');
      const res = await fetch(`/api/books/${book.id}/ebook/download`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('E-book file download failed');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${book.title.replace(/\s+/g, '_')}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      addToast('E-book downloaded successfully', 'success');
    } catch (err) {
      addToast(err.message || 'Download failed. E-book might be missing.', 'error');
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (rating < 1 || rating > 5) return;
    setSubmittingReview(true);
    try {
      const res = await apiPost(`/books/${book.id}/review`, { rating, comment });
      addToast(res.message, 'success');
      setComment('');
      fetchBookDetails();
    } catch (err) {
      addToast(err.message || 'Failed to submit review', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: '400px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="spinner" />
      </div>
    );
  }

  const isAvailable = book.available_copies > 0;
  const coverUrl = getCoverUrl(book.cover_image);

  const MetaRow = ({ label, value, icon: Icon, valueStyle = {} }) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
      <span style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)' }}>{label}</span>
      <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.3rem', ...valueStyle }}>
        {Icon && <Icon size={13} />}
        {value}
      </span>
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '860px', margin: '0 auto' }}>
      {/* Back button */}
      <button
        onClick={() => navigate(-1)}
        style={{
          display: 'flex', alignItems: 'center', gap: '0.4rem',
          fontSize: '0.8rem', fontWeight: 700,
          color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer',
          transition: 'color 0.15s', padding: 0, width: 'fit-content',
        }}
        onMouseEnter={e => { e.currentTarget.style.color = 'var(--text-primary)'; }}
        onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-muted)'; }}
      >
        <ArrowLeft size={15} />
        Back to Catalog
      </button>

      {/* Hero: Cover + Info */}
      <div className="card flex flex-col sm:flex-row gap-6 p-4 sm:p-7">
        {/* Cover */}
        <div className="w-full sm:w-[200px] flex-shrink-0 mx-auto sm:mx-0 max-w-[200px]">
          <div style={{ aspectRatio: '3/4', borderRadius: '10px', overflow: 'hidden', background: 'var(--bg-hover)', border: '1px solid var(--border-md)', boxShadow: 'var(--shadow-card)' }}>
            <img
              src={coverUrl}
              alt={book.title}
              onError={e => { e.target.src = getCoverUrl(null); }}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>
        </div>

        {/* Info panel */}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            {/* Category + Wishlist */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.875rem' }}>
              <span className="badge badge-indigo">{book.category_name || 'General'}</span>
              {user && (user.role === 'student' || user.role === 'teacher') && (
                <button
                  onClick={handleWishlistToggle}
                  disabled={wishlistLoading}
                  title={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
                  style={{
                    width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: inWishlist ? 'var(--danger-bg)' : 'var(--bg-elevated)',
                    border: `1px solid ${inWishlist ? 'var(--danger-border)' : 'var(--border-md)'}`,
                    color: inWishlist ? 'var(--danger)' : 'var(--text-muted)',
                    cursor: 'pointer', transition: 'all 0.15s',
                  }}
                >
                  <Heart size={16} fill={inWishlist ? 'currentColor' : 'none'} />
                </button>
              )}
            </div>

            <h1 style={{ fontSize: '1.5rem', fontWeight: 800, letterSpacing: '-0.025em', color: 'var(--text-primary)', lineHeight: 1.25, marginBottom: '0.375rem' }}>
              {book.title}
            </h1>
            <p style={{ fontSize: '0.8375rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '1.25rem', fontWeight: 500 }}>
              <User size={14} />
              by {book.author_name || 'Unknown Author'}
            </p>

            {/* Metadata grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-5 p-3.5 bg-[var(--bg-hover)] rounded-xl border border-[var(--border)] mb-5">
              <MetaRow label="ISBN" value={book.isbn || 'N/A'} />
              <MetaRow label="Published" value={book.publication_year || 'N/A'} icon={Calendar} />
              <MetaRow label="Location" value={book.location || 'Shelf Stock'} icon={MapPin} valueStyle={{ color: 'var(--danger)' }} />
              <MetaRow
                label="Availability"
                value={`${book.available_copies} / ${book.total_copies} available`}
                valueStyle={{ color: isAvailable ? 'var(--success)' : 'var(--danger)' }}
              />
            </div>

            {book.description && (
              <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                {book.description}
              </p>
            )}
          </div>

          {/* Action buttons */}
          <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--border)', display: 'flex', flexWrap: 'wrap', gap: '0.625rem' }}>
            {book.ebook_path && (
              <button onClick={handleDownloadEbook} className="btn btn-primary">
                <Download size={14} /> Download E-Book (PDF)
              </button>
            )}

            {user && (user.role === 'student' || user.role === 'teacher') && !isAvailable && (
              hasActiveReservation ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 0.875rem', borderRadius: '8px', background: 'var(--warning-bg)', border: '1px solid var(--warning-border)', fontSize: '0.8rem', fontWeight: 600, color: 'var(--warning)' }}>
                  <Calendar size={14} />
                  Already in Waitlist
                </div>
              ) : (
                <button onClick={handleReserve} disabled={reserving} className="btn" style={{ background: 'var(--warning-bg)', color: 'var(--warning)', border: '1px solid var(--warning-border)', cursor: reserving ? 'not-allowed' : 'pointer', opacity: reserving ? 0.6 : 1 }}>
                  <Calendar size={14} />
                  {reserving ? 'Reserving…' : 'Reserve (Join Waitlist)'}
                </button>
              )
            )}

            {user && user.role === 'teacher' && isAvailable && (
              <>
                {borrowStatus === 'pending_borrow' && (
                  <button disabled className="btn btn-ghost" style={{ cursor: 'not-allowed' }}>
                    <span className="spinner-sm" /> Pending Borrow Approval
                  </button>
                )}
                {['borrowed', 'overdue', 'pending_renewal', 'pending_return'].includes(borrowStatus) && (
                  <button disabled className="btn btn-ghost" style={{ cursor: 'not-allowed' }}>Already Checked Out</button>
                )}
                {!borrowStatus && (
                  <button onClick={handleRequestBorrow} disabled={borrowRequestLoading} className="btn btn-primary">
                    {borrowRequestLoading ? <span className="spinner-sm" /> : <><Layers size={14} /> Request to Borrow Online</>}
                  </button>
                )}
              </>
            )}

            {isAvailable && (!user || user.role !== 'teacher') && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 0.875rem', borderRadius: '8px', background: 'var(--success-bg)', border: '1px solid var(--success-border)', fontSize: '0.8rem', fontWeight: 600, color: 'var(--success)' }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--success)', boxShadow: '0 0 6px var(--success-border)' }} />
                In Stock: Visit librarian to check out
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reviews section */}
      <div className={`grid grid-cols-1 ${user && (user.role === 'student' || user.role === 'teacher') ? 'lg:grid-cols-3' : ''} gap-5 items-start`}>

        {/* Review form */}
        {user && (user.role === 'student' || user.role === 'teacher') && (
          <div className="card" style={{ padding: '1.25rem' }}>
            <h3 style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
              <MessageSquare size={15} style={{ color: 'var(--accent)' }} />
              Write a Review
            </h3>
            <form onSubmit={handleReviewSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>Rating</label>
                <div style={{ display: 'flex', gap: '0.375rem' }}>
                  {[1,2,3,4,5].map(star => (
                    <button key={star} type="button" onClick={() => setRating(star)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.5rem', color: star <= rating ? 'var(--warning)' : 'var(--bg-hover)', transition: 'all 0.1s', padding: 0 }}
                      onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.2)'; }}
                      onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)'; }}
                    >★</button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="review-comment" style={{ display: 'block', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>Comment</label>
                <textarea
                  id="review-comment" rows={4} value={comment} onChange={e => setComment(e.target.value)}
                  placeholder="Share your thoughts on this book…" required
                  className="input-field" style={{ resize: 'none' }}
                />
              </div>
              <button type="submit" disabled={submittingReview} className="btn btn-primary" style={{ justifyContent: 'center' }}>
                {submittingReview ? <span className="spinner-sm" /> : 'Submit Review'}
              </button>
            </form>
          </div>
        )}

        {/* Reviews list */}
        <div className="card" style={{ padding: '1.25rem' }}>
          <h3 style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
            <Star size={14} style={{ color: 'var(--warning)', fill: 'var(--warning)' }} />
            User Reviews ({reviews.length})
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
            {reviews.length === 0 ? (
              <div className="empty-state" style={{ padding: '2rem' }}>
                <div className="empty-state-icon"><Star size={20} /></div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No reviews yet — be the first!</p>
              </div>
            ) : (
              reviews.map((rev) => (
                <div key={rev.id} style={{ padding: '0.875rem 0', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--text-primary)' }}>{rev.user_name}</span>
                    <span style={{ fontSize: '0.625rem', color: 'var(--text-muted)' }}>{new Date(rev.created_at).toLocaleDateString()}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '2px', marginBottom: '0.375rem' }}>
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <span key={idx} style={{ fontSize: '0.875rem', color: idx < rev.rating ? 'var(--warning)' : 'var(--bg-hover)' }}>★</span>
                    ))}
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>{rev.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookDetail;
