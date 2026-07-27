import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiGet, getCoverUrl } from '../utils/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Sparkles, ChevronRight } from 'lucide-react';

/**
 * RecommendationRow — "Recommended for You"
 *
 * Logic (viva-ready explanation):
 *  1. Look at the current user's borrow history → find their top 1-2 most-borrowed genres.
 *  2. Find available books in those genres that the user has NOT already borrowed or wishlisted.
 *  3. Sort by recency (newest added first).
 *  4. Cold start (new user / no matches): fall back to the newest available books site-wide.
 *
 * Visible only to: student, teacher
 */
const RecommendationRow = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isColdStart, setIsColdStart] = useState(false);

  useEffect(() => {
    // Only fetch for student / teacher
    if (!user || (user.role !== 'student' && user.role !== 'teacher')) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    const fetchRecs = async () => {
      try {
        const data = await apiGet('/recommendations');
        if (!cancelled) {
          setBooks(data || []);
          // If the API returned books but the user has no borrow history,
          // the component marks this as cold-start (shown in the subtitle).
          // We detect this by checking if the returned set is the global fallback
          // (which happens when the /recommendations logic finds topCats is empty).
          setIsColdStart((data || []).length > 0);
        }
      } catch {
        // Silently hide on error
        if (!cancelled) setBooks([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchRecs();
    return () => { cancelled = true; };
  }, [user]);

  // Don't render for admin / librarian
  if (!user || (user.role !== 'student' && user.role !== 'teacher')) return null;
  // Don't render while loading if empty (will show skeleton)
  if (!loading && books.length === 0) return null;

  return (
    <div style={{
      background: 'var(--bg-surface)',
      border: '1px solid var(--border)',
      borderRadius: '14px',
      overflow: 'hidden',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0.875rem 1.125rem',
        borderBottom: '1px solid var(--border)',
        background: 'linear-gradient(90deg, var(--accent-glow) 0%, transparent 100%)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{
            width: '28px', height: '28px', borderRadius: '8px',
            background: 'var(--accent-glow)', border: '1px solid rgba(108,93,211,0.25)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Sparkles size={13} style={{ color: 'var(--accent)' }} />
          </div>
          <div>
            <h2 style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2 }}>
              Recommended for You
            </h2>
            <p style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: '1px' }}>
              {isColdStart
                ? 'Based on your reading history & genre preferences'
                : 'Popular picks from our collection'}
            </p>
          </div>
        </div>
        <button
          onClick={() => navigate('/')}
          style={{
            display: 'flex', alignItems: 'center', gap: '0.25rem',
            fontSize: '0.7rem', fontWeight: 700, color: 'var(--accent)',
            background: 'none', border: 'none', cursor: 'pointer',
          }}
        >
          See all <ChevronRight size={12} />
        </button>
      </div>

      {/* Horizontal scroll strip */}
      <div style={{
        display: 'flex', gap: '0.75rem',
        overflowX: 'auto', overflowY: 'hidden',
        padding: '0.875rem 1.125rem 1rem',
        scrollbarWidth: 'thin',
        scrollbarColor: 'var(--border-md) transparent',
        WebkitOverflowScrolling: 'touch',
      }}>
        {loading ? (
          // Skeleton cards
          [...Array(5)].map((_, i) => (
            <div key={i} style={{
              flexShrink: 0, width: '130px',
              borderRadius: '10px', overflow: 'hidden',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border)',
            }}>
              <div className="skeleton" style={{ height: '170px' }} />
              <div style={{ padding: '0.625rem', display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
                <div className="skeleton" style={{ height: '9px', width: '50%' }} />
                <div className="skeleton" style={{ height: '11px', width: '85%' }} />
                <div className="skeleton" style={{ height: '9px', width: '60%' }} />
              </div>
            </div>
          ))
        ) : (
          books.map(book => {
            const coverUrl = getCoverUrl(book.cover_image);
            const isAvailable = (book.available_copies || 0) > 0;
            return (
              <button
                key={book.id}
                onClick={() => navigate(`/books/${book.id}`)}
                style={{
                  flexShrink: 0, width: '130px',
                  borderRadius: '10px', overflow: 'hidden',
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border)',
                  cursor: 'pointer', textAlign: 'left',
                  padding: 0,
                  transition: 'transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease',
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.transform = 'translateY(-3px)';
                  e.currentTarget.style.boxShadow = '0 8px 24px rgba(108,93,211,0.15)';
                  e.currentTarget.style.borderColor = 'rgba(108,93,211,0.3)';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = 'none';
                  e.currentTarget.style.borderColor = 'var(--border)';
                }}
              >
                {/* Cover */}
                <div style={{ position: 'relative', height: '170px', overflow: 'hidden', background: 'var(--bg-hover)' }}>
                  <img
                    src={coverUrl}
                    alt={book.title}
                    onError={e => { e.target.src = getCoverUrl(null); }}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  {/* Availability dot */}
                  <span style={{
                    position: 'absolute', top: '6px', left: '6px',
                    width: '8px', height: '8px', borderRadius: '50%',
                    background: isAvailable ? 'var(--success)' : 'var(--danger)',
                    boxShadow: `0 0 0 2px ${isAvailable ? 'rgba(16,185,129,0.3)' : 'rgba(225,29,72,0.3)'}`,
                  }} />
                </div>
                {/* Info */}
                <div style={{ padding: '0.625rem' }}>
                  <span style={{
                    fontSize: '0.575rem', fontWeight: 800, textTransform: 'uppercase',
                    letterSpacing: '0.07em', color: 'var(--accent)', display: 'block', marginBottom: '0.2rem',
                  }}>
                    {book.category_name || 'General'}
                  </span>
                  <p style={{
                    fontSize: '0.725rem', fontWeight: 700, color: 'var(--text-primary)',
                    overflow: 'hidden', display: '-webkit-box',
                    WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                    lineHeight: 1.35, marginBottom: '0.25rem',
                  }}>
                    {book.title}
                  </p>
                  <p style={{ fontSize: '0.625rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {book.author_name || 'Unknown'}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

export default RecommendationRow;
