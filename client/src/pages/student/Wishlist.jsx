import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiGet, apiPost, getCoverUrl } from '../../utils/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Heart, Trash2, BookOpen, ArrowRight } from 'lucide-react';

const StudentWishlist = () => {
  const [wishlist, setWishlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();
  const navigate = useNavigate();

  const fetchWishlist = async () => {
    try {
      const data = await apiGet('/wishlist');
      setWishlist(data);
    } catch (err) {
      addToast(err.message || 'Failed to load wishlist', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchWishlist(); }, []);

  const handleRemove = async (e, bookId) => {
    e.stopPropagation();
    try {
      const res = await apiPost('/wishlist/toggle', { bookId });
      addToast(res.message, 'success');
      fetchWishlist();
    } catch (err) {
      addToast(err.message || 'Failed to remove item', 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Heart size={22} style={{ color: 'var(--danger)', fill: 'var(--danger)' }} />
          My Wishlist
        </h1>
        <p className="page-subtitle">Your saved library catalog entries for quick access and tracking.</p>
      </div>

      {loading ? (
        <div style={{ minHeight: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="spinner" />
        </div>
      ) : wishlist.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-state-icon"><Heart size={24} /></div>
          <h3 style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1rem' }}>Wishlist is empty</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Browse the catalog to save books you want to read.</p>
          <button onClick={() => navigate('/')} className="btn btn-primary" style={{ marginTop: '0.5rem' }}>
            Browse Catalog
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '0.875rem' }}>
          {wishlist.map((book) => {
            const coverUrl = getCoverUrl(book.cover_image);
            return (
              <div
                key={book.id}
                onClick={() => navigate(`/books/${book.id}`)}
                className="card card-hover"
                style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', padding: '0.875rem', cursor: 'pointer' }}
              >
                <img
                  src={coverUrl} alt={book.title}
                  onError={e => { e.target.src = getCoverUrl(null); }}
                  style={{ width: '54px', height: '68px', objectFit: 'cover', borderRadius: '7px', background: 'var(--bg-hover)', flexShrink: 0, border: '1px solid var(--border)' }}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <span style={{ fontSize: '0.6rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--accent)', display: 'block', marginBottom: '0.2rem' }}>
                    {book.category_name}
                  </span>
                  <h3 style={{ fontWeight: 700, fontSize: '0.8375rem', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: '0.15rem' }}>
                    {book.title}
                  </h3>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: '0.5rem' }}>
                    by {book.author_name}
                  </p>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <button
                      onClick={e => handleRemove(e, book.id)}
                      className="btn-danger"
                      style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', padding: '0.2rem 0.5rem', borderRadius: '5px', fontSize: '0.7rem', fontWeight: 700, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger)', transition: 'all 0.15s' }}
                      onMouseEnter={e => { e.currentTarget.style.background = 'var(--danger-bg)'; }}
                      onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}
                    >
                      <Trash2 size={11} /> Remove
                    </button>
                    <span style={{ fontSize: '0.625rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      View details <ArrowRight size={10} />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default StudentWishlist;
