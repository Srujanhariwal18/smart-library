import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiGet } from '../utils/api.js';
import { X, Megaphone, Volume2 } from 'lucide-react';

const DISMISS_KEY = 'lib_dismissed_announcements';

const getDismissed = () => {
  try {
    return JSON.parse(localStorage.getItem(DISMISS_KEY) || '[]');
  } catch {
    return [];
  }
};

const addDismissed = (id) => {
  const dismissed = getDismissed();
  if (!dismissed.includes(id)) {
    dismissed.push(id);
    localStorage.setItem(DISMISS_KEY, JSON.stringify(dismissed));
  }
};

const ROLE_ACCENT = {
  all:       { color: 'var(--accent)', bg: 'var(--accent-glow)',  border: 'var(--border-md)',  stripe: 'var(--accent)' },
  student:   { color: 'var(--accent)', bg: 'var(--accent-glow)',  border: 'var(--border-md)',  stripe: 'var(--accent)' },
  teacher:   { color: 'var(--violet)', bg: 'var(--violet-bg)',  border: 'var(--violet-border)',  stripe: 'var(--violet)' },
  librarian: { color: 'var(--success)', bg: 'var(--success-bg)',  border: 'var(--success-border)',  stripe: 'var(--success)' },
  admin:     { color: 'var(--warning)', bg: 'var(--warning-bg)',   border: 'var(--warning-border)',   stripe: 'var(--warning)' },
};

const AnnouncementBanner = () => {
  const { user } = useAuth();
  const [banners, setBanners] = useState([]);

  useEffect(() => {
    if (!user) return;
    const userDismissKey = `lib_dismissed_announcements_${user.id || user.email || 'guest'}`;
    const getDismissed = () => {
      try {
        return JSON.parse(localStorage.getItem(userDismissKey) || '[]');
      } catch {
        return [];
      }
    };

    const fetchAnnouncements = async () => {
      try {
        const data = await apiGet('/announcements');
        const now = new Date();
        const dismissed = getDismissed();
        const visible = (data || []).filter(a => {
          if (dismissed.includes(a.id) || dismissed.includes(a.id?.toString())) return false;
          if (a.expires_at && new Date(a.expires_at) < now) return false;
          const target = (a.target_role || 'all').toLowerCase();
          const userRole = (user.role || '').toLowerCase();
          return target === 'all' || target === userRole;
        });
        setBanners(visible);
      } catch {
        // Silently fail — non-critical UI
      }
    };
    fetchAnnouncements();
  }, [user]);

  const handleDismiss = (id) => {
    if (!user) return;
    const userDismissKey = `lib_dismissed_announcements_${user.id || user.email || 'guest'}`;
    try {
      const current = JSON.parse(localStorage.getItem(userDismissKey) || '[]');
      if (!current.includes(id)) {
        current.push(id);
        localStorage.setItem(userDismissKey, JSON.stringify(current));
      }
    } catch { /* ignore storage error */ }
    setBanners(prev => prev.filter(b => b.id !== id));
  };

  if (!banners.length) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1.25rem' }}>
      {banners.map(banner => {
        const accent = ROLE_ACCENT[banner.target_role] || ROLE_ACCENT.all;
        return (
          <div
            key={banner.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              padding: '0.75rem 1rem',
              borderRadius: '10px',
              background: accent.bg,
              border: `1px solid ${accent.border}`,
              borderLeft: `3px solid ${accent.stripe}`,
              backdropFilter: 'blur(12px)',
            }}
          >
            <Volume2 size={15} style={{ color: accent.color, flexShrink: 0 }} />
            <p style={{ flex: 1, fontSize: '0.8rem', color: 'var(--text-primary)', fontWeight: 500, lineHeight: 1.4 }}>
              {banner.message}
            </p>
            <button
              onClick={() => handleDismiss(banner.id)}
              title="Dismiss"
              style={{
                flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                width: '22px', height: '22px', borderRadius: '6px',
                background: 'none', border: 'none', cursor: 'pointer',
                color: accent.color, opacity: 0.7, transition: 'opacity 0.15s, background 0.15s',
              }}
              onMouseEnter={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; }}
              onMouseLeave={e => { e.currentTarget.style.opacity = '0.7'; e.currentTarget.style.background = 'none'; }}
            >
              <X size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export default AnnouncementBanner;
