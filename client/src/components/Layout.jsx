import React, { useState, useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Sidebar from './Sidebar.jsx';
import Navbar from './Navbar.jsx';
import AnnouncementBanner from './AnnouncementBanner.jsx';

const Layout = () => {
  const { isAuthenticated, loading, pendingRolePick } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAuth = isAuthenticated();

  useEffect(() => {
    if (!loading && !isAuth && location.pathname === '/') {
      window.location.replace('/landing.html');
    }
  }, [loading, isAuth, location.pathname]);

  if (loading) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center gap-4" style={{ background: 'var(--bg-base)' }}>
        {/* Logo mark */}
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect width="48" height="48" rx="14" fill="rgba(59,130,246,0.15)" />
          <rect x="10" y="14" width="18" height="22" rx="3" fill="rgba(59,130,246,0.5)" />
          <rect x="14" y="12" width="18" height="22" rx="3" fill="rgba(37,99,235,0.7)" />
          <rect x="18" y="10" width="18" height="22" rx="3" fill="#2563EB" />
          <rect x="22" y="16" width="8" height="1.5" rx="1" fill="rgba(255,255,255,0.7)" />
          <rect x="22" y="20" width="10" height="1.5" rx="1" fill="rgba(255,255,255,0.7)" />
          <rect x="22" y="24" width="6" height="1.5" rx="1" fill="rgba(255,255,255,0.7)" />
        </svg>
        <div className="spinner" />
        <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', letterSpacing: '0.05em', fontWeight: 600 }}>
          SMART LIBRARY
        </span>
      </div>
    );
  }

  if (pendingRolePick) {
    return (
      <div className="fixed inset-0 flex items-center justify-center" style={{ background: 'var(--bg-base)' }}>
        <div className="card flex flex-col items-center gap-3 p-8 max-w-xs w-full text-center">
          <div className="spinner" />
          <p style={{ color: 'var(--text-primary)', fontWeight: 600 }}>Finalizing your account…</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Please complete role selection to continue.</p>
        </div>
      </div>
    );
  }

  if (!isAuth) {
    if (location.pathname === '/') {
      return null;
    }
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex min-h-screen" style={{ background: 'var(--bg-base)' }}>
      {/* Sidebar Navigation */}
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

      {/* Main Panel */}
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar onToggleMobileMenu={() => setMobileOpen(!mobileOpen)} />

        {/* Content Outlet */}
        <main className="flex-1 overflow-y-auto animate-slide-up p-3 sm:p-5 lg:p-8">
          <AnnouncementBanner />
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;
