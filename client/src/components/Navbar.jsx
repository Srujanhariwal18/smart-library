import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext.jsx';
import { useNotifications } from '../context/NotificationContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiGet } from '../utils/api.js';
import { Sun, Moon, Bell, Search, CheckCheck, BookOpen, User, X, Menu } from 'lucide-react';

const Navbar = ({ onToggleMobileMenu }) => {
  const { darkMode, toggleDarkMode, syncUserTheme } = useTheme();
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user?.id && syncUserTheme) {
      syncUserTheme(user.id);
    }
  }, [user?.id, syncUserTheme]);

  // Search autocomplete state
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchRef = useRef(null);

  // Notifications dropdown state
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationRef = useRef(null);

  // Autocomplete hook
  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSuggestions([]);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      try {
        const data = await apiGet(`/books/autocomplete?query=${encodeURIComponent(searchQuery)}`);
        setSuggestions(data);
      } catch (err) {
        console.error(err.message);
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  // Click outside handlers
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setShowSuggestions(false);
      }
      if (notificationRef.current && !notificationRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setShowSuggestions(false);
      navigate(`/?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleSuggestionClick = (item) => {
    setSearchQuery('');
    setShowSuggestions(false);
    if (item.type === 'book') {
      navigate(`/books/${item.id}`);
    } else {
      navigate(`/?search=${encodeURIComponent(item.title)}`);
    }
  };

  return (
    <header className="px-3 sm:px-6" style={{
      position: 'sticky',
      top: 0,
      zIndex: 40,
      height: '60px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      background: 'rgba(255,255,255,0.85)',
      backdropFilter: 'blur(20px)',
      borderBottom: '1px solid var(--border)',
      flexShrink: 0,
    }}>

      {/* Left Section: Mobile Menu Toggle + Search */}
      <div className="flex items-center gap-2 flex-1 max-w-[340px] sm:max-w-md">
        <button
          onClick={onToggleMobileMenu}
          className="lg:hidden p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors shrink-0"
          aria-label="Toggle navigation menu"
        >
          <Menu size={20} />
        </button>

        {/* Search */}
        <form onSubmit={handleSearchSubmit} className="relative w-full" ref={searchRef}>
          <div style={{ position: 'relative' }}>
            <Search size={15} style={{
              position: 'absolute',
              left: '0.75rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
              pointerEvents: 'none',
            }} />
          <input
            type="text"
            placeholder="Search books, authors, ISBN…"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setShowSuggestions(true); }}
            onFocus={() => setShowSuggestions(true)}
            style={{
              width: '100%',
              paddingLeft: '2.25rem',
              paddingRight: searchQuery ? '2.25rem' : '0.875rem',
              paddingTop: '0.475rem',
              paddingBottom: '0.475rem',
              borderRadius: '9999px',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-md)',
              color: 'var(--text-primary)',
              fontSize: '0.8125rem',
              outline: 'none',
              transition: 'border-color 0.15s, box-shadow 0.15s',
            }}
            onFocusCapture={e => {
              e.target.style.borderColor = 'var(--accent)';
              e.target.style.boxShadow = '0 0 0 3px var(--accent-glow)';
            }}
            onBlurCapture={e => {
              e.target.style.borderColor = 'var(--border-md)';
              e.target.style.boxShadow = 'none';
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => { setSearchQuery(''); setSuggestions([]); }}
              style={{
                position: 'absolute', right: '0.625rem', top: '50%', transform: 'translateY(-50%)',
                background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)',
                display: 'flex', alignItems: 'center',
              }}
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* Suggestions dropdown */}
        {showSuggestions && suggestions.length > 0 && (
          <div style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            right: 0,
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-md)',
            borderRadius: '12px',
            boxShadow: 'var(--shadow-modal)',
            overflow: 'hidden',
            zIndex: 50,
          }}>
            {suggestions.map((item) => (
              <button
                key={item.type + item.id}
                type="button"
                onClick={() => handleSuggestionClick(item)}
                style={{
                  width: '100%',
                  padding: '0.65rem 0.875rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  borderBottom: '1px solid var(--border)',
                  transition: 'background 0.1s',
                  textAlign: 'left',
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}
              >
                {item.type === 'book' ? (
                  <BookOpen size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                ) : (
                  <User size={14} style={{ color: 'var(--warning)', flexShrink: 0 }} />
                )}
                <div style={{ minWidth: 0, flex: 1 }}>
                  <p style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.title}
                  </p>
                  <span style={{ fontSize: '0.625rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
                    {item.type}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </form>
      </div>

      {/* Right Actions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>

        {/* Theme Toggle */}
        <button
          onClick={toggleDarkMode}
          title="Toggle Theme"
          style={{
            width: '34px', height: '34px',
            borderRadius: '8px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'none', border: 'none', cursor: 'pointer',
            color: 'var(--text-muted)', transition: 'all 0.15s',
          }}
          onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text-muted)'; }}
        >
          {darkMode ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        {/* Notifications */}
        <div style={{ position: 'relative' }} ref={notificationRef}>
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            title="Notifications"
            style={{
              width: '34px', height: '34px',
              borderRadius: '8px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: showNotifications ? 'var(--bg-hover)' : 'none',
              border: 'none', cursor: 'pointer',
              color: 'var(--text-muted)', transition: 'all 0.15s',
              position: 'relative',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
            onMouseLeave={e => {
              if (!showNotifications) { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text-muted)'; }
            }}
          >
            <Bell size={17} />
            {unreadCount > 0 && (
              <span style={{
                position: 'absolute',
                top: '3px', right: '3px',
                width: '16px', height: '16px',
                borderRadius: '50%',
                background: 'var(--danger)',
                color: 'var(--bg-surface)',
                fontWeight: 800,
                fontSize: '9px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: '2px solid var(--bg-surface)',
              }}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Panel */}
          {showNotifications && (
            <div className="w-[300px] sm:w-[340px] max-w-[calc(100vw-1.5rem)] right-0" style={{
              position: 'absolute',
              top: 'calc(100% + 8px)',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-md)',
              borderRadius: '12px',
              boxShadow: 'var(--shadow-modal)',
              overflow: 'hidden',
              zIndex: 50,
              maxHeight: '420px',
              display: 'flex',
              flexDirection: 'column',
            }}>
              {/* Header */}
              <div style={{
                padding: '0.875rem 1rem',
                borderBottom: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'rgba(108,93,211,0.03)',
                flexShrink: 0,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Bell size={14} style={{ color: 'var(--accent)' }} />
                  <span style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--text-primary)' }}>Notifications</span>
                  {unreadCount > 0 && (
                    <span style={{
                      padding: '1px 6px', borderRadius: '9999px',
                      background: 'var(--accent-glow)', color: 'var(--accent)',
                      fontSize: '0.625rem', fontWeight: 700,
                    }}>
                      {unreadCount}
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllAsRead}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.3rem',
                      fontSize: '0.7rem', fontWeight: 700, color: 'var(--accent)',
                      background: 'none', border: 'none', cursor: 'pointer',
                    }}
                  >
                    <CheckCheck size={12} />
                    Mark all read
                  </button>
                )}
              </div>

              {/* List */}
              <div style={{ overflowY: 'auto', flex: 1 }}>
                {notifications.length === 0 ? (
                  <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                    No notifications yet.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => n.is_read === 0 && markAsRead(n.id)}
                      style={{
                        padding: '0.75rem 1rem',
                        borderBottom: '1px solid var(--border)',
                        cursor: n.is_read === 0 ? 'pointer' : 'default',
                        background: n.is_read === 0 ? 'var(--accent-glow)' : 'transparent',
                        borderLeft: n.is_read === 0 ? '3px solid var(--accent)' : '3px solid transparent',
                        transition: 'background 0.15s',
                      }}
                      onMouseEnter={e => { if (n.is_read === 0) e.currentTarget.style.background = 'var(--accent-glow)'; }}
                      onMouseLeave={e => { if (n.is_read === 0) e.currentTarget.style.background = 'var(--accent-glow)'; }}
                    >
                      <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{n.message}</p>
                      <span style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.25rem' }}>
                        {new Date(n.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
