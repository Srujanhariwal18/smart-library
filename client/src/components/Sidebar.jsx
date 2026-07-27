import React, { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import {
  BookOpen, History, Heart, Calendar,
  Settings, Users, BarChart3, ShieldAlert,
  FolderOpen, Bookmark, LogOut, ShieldCheck,
  CreditCard, GraduationCap, Megaphone, ChevronRight, X
} from 'lucide-react';
import { UserButton } from '@clerk/clerk-react';

const ROLE_COLORS = {
  student:   { bg: 'var(--accent-glow)',  text: 'var(--accent)', border: 'var(--border-md)' },
  teacher:   { bg: 'var(--violet-bg)',  text: 'var(--violet)', border: 'var(--violet-border)' },
  librarian: { bg: 'var(--success-bg)',  text: 'var(--success)', border: 'var(--success-border)' },
  admin:     { bg: 'var(--warning-bg)',   text: 'var(--warning)', border: 'var(--warning-border)'  },
};

const NavLink = ({ to, icon: Icon, label, onClick }) => {
  const location = useLocation();
  const active = location.pathname === to;
  return (
    <Link
      to={to}
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.65rem',
        padding: '0.55rem 0.875rem',
        borderRadius: '8px',
        fontSize: '0.8375rem',
        fontWeight: active ? 600 : 500,
        transition: 'all 0.15s ease',
        textDecoration: 'none',
        background: active ? 'var(--accent-glow)' : 'transparent',
        color: active ? 'var(--accent)' : 'var(--text-secondary)',
        boxShadow: active ? 'inset 0 0 0 1px var(--border-md)' : 'none',
        position: 'relative',
      }}
      onMouseEnter={e => {
        if (!active) {
          e.currentTarget.style.background = 'var(--bg-hover)';
          e.currentTarget.style.color = 'var(--text-primary)';
        }
      }}
      onMouseLeave={e => {
        if (!active) {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.color = 'var(--text-secondary)';
        }
      }}
    >
      {active && (
        <span style={{
          position: 'absolute',
          left: 0,
          top: '20%',
          height: '60%',
          width: '3px',
          borderRadius: '0 3px 3px 0',
          background: 'var(--accent)',
          boxShadow: '0 0 8px var(--accent-glow)',
        }} />
      )}
      <Icon size={16} style={{ flexShrink: 0 }} />
      <span style={{ flexGrow: 1, truncate: true }}>{label}</span>
      {active && <ChevronRight size={13} style={{ opacity: 0.5 }} />}
    </Link>
  );
};

const NavSection = ({ label, children }) => (
  <div style={{ marginBottom: '0.25rem' }}>
    {label && (
      <p style={{
        fontSize: '0.625rem',
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: '0.1em',
        color: 'var(--text-muted)',
        padding: '0.5rem 0.875rem 0.25rem',
      }}>
        {label}
      </p>
    )}
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
      {children}
    </div>
  </div>
);

const Sidebar = ({ mobileOpen, setMobileOpen }) => {
  const { user, logout, isClerk, switchRole } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (setMobileOpen) {
      setMobileOpen(false);
    }
  }, [location.pathname]);

  if (!user) return null;

  const roleStyle = ROLE_COLORS[user.role] || ROLE_COLORS.student;

  const closeMobile = () => {
    if (setMobileOpen) setMobileOpen(false);
  };

  return (
    <>
      {/* Mobile Drawer Overlay Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden transition-opacity duration-200"
          onClick={closeMobile}
        />
      )}

      <aside
        className={`
          fixed inset-y-0 left-0 z-50 w-[240px] lg:w-[232px] flex-shrink-0 flex flex-col h-screen
          bg-[var(--bg-surface)] border-r border-[var(--border)] overflow-y-auto
          transition-transform duration-200 ease-in-out
          lg:static lg:top-0 lg:z-auto lg:sticky
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
      {/* Brand Header */}
      <div style={{
        padding: '1.25rem 1.25rem 1rem',
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        flexShrink: 0,
      }}>
        {/* SVG Logo Mark */}
        <svg width="34" height="34" viewBox="0 0 34 34" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ flexShrink: 0 }}>
          <rect width="34" height="34" rx="9" fill="var(--accent-glow)" />
          <rect x="6" y="9" width="11" height="15" rx="2.5" fill="var(--accent)" fillOpacity={0.35} />
          <rect x="9" y="7" width="11" height="15" rx="2.5" fill="var(--accent)" fillOpacity={0.6} />
          <rect x="12" y="5" width="11" height="15" rx="2.5" fill="var(--accent)" />
          <rect x="15" y="9" width="5" height="1.2" rx="0.6" fill="var(--bg-surface)" fillOpacity={0.7} />
          <rect x="15" y="12" width="6" height="1.2" rx="0.6" fill="var(--bg-surface)" fillOpacity={0.7} />
          <rect x="15" y="15" width="4" height="1.2" rx="0.6" fill="var(--bg-surface)" fillOpacity={0.7} />
        </svg>
        <div>
          <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--text-primary)', lineHeight: 1.2 }}>
            SmartLib
          </div>
          <div style={{ fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
            College System
          </div>
        </div>
      </div>

      {/* User Profile Summary */}
      <div style={{
        padding: '0.875rem 1rem',
        margin: '0.75rem',
        background: 'var(--bg-hover)',
        borderRadius: '10px',
        border: '1px solid var(--border)',
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          {isClerk ? (
            <UserButton afterSignOutUrl="/login" />
          ) : (
            <div style={{
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, var(--accent-hover), var(--accent))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '0.875rem',
              color: 'var(--bg-surface)',
              flexShrink: 0,
              boxShadow: '0 0 0 2px var(--accent-glow)',
            }}>
              {user.name?.charAt(0)?.toUpperCase()}
            </div>
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{
              fontWeight: 600,
              fontSize: '0.8rem',
              color: 'var(--text-primary)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}>
              {user.name}
            </div>
            <span style={{
              display: 'inline-block',
              marginTop: '2px',
              fontSize: '0.625rem',
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              padding: '1px 7px',
              borderRadius: '9999px',
              background: roleStyle.bg,
              color: roleStyle.text,
              border: `1px solid ${roleStyle.border}`,
            }}>
              {user.role}
            </span>
          </div>
        </div>

        {/* Role Switcher for Admin Email */}
        {user.email?.toLowerCase() === 'srujanhariwal464@gmail.com' && (
          <button
            onClick={async () => {
              const targetRole = user.role === 'admin' ? 'librarian' : 'admin';
              await switchRole(targetRole);
              navigate(targetRole === 'admin' ? '/admin/dashboard' : '/librarian/dashboard');
            }}
            style={{
              marginTop: '0.6rem',
              width: '100%',
              padding: '0.35rem 0.5rem',
              borderRadius: '7px',
              fontSize: '0.7rem',
              fontWeight: 700,
              textAlign: 'center',
              background: 'var(--accent-glow)',
              color: 'var(--accent)',
              border: '1px solid var(--border-md)',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'var(--accent-glow)'; }}
          >
            {user.role === 'admin' ? '⇄ Switch to Librarian' : '⇄ Switch to Admin'}
          </button>
        )}
      </div>

      {/* Nav Links */}
      <nav style={{ flex: 1, padding: '0.25rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', overflowY: 'auto' }}>

        {/* STUDENT / TEACHER */}
        {(user.role === 'student' || user.role === 'teacher') && (
          <>
            <NavSection label="Library">
              <NavLink to="/"                     icon={BookOpen}      label="Catalog & Search" />
              <NavLink to="/history"              icon={History}       label="Borrow History" />
              <NavLink to="/wishlist"             icon={Heart}         label="My Wishlist" />
              <NavLink to="/reservations"         icon={Calendar}      label="Reservations" />
            </NavSection>
            <NavSection label="Account">
              <NavLink to="/student/library-card" icon={CreditCard}    label="My Library Card" />
              <NavLink to="/student/papers"       icon={GraduationCap} label="Exam Papers" />
              <NavLink to="/profile"              icon={Settings}      label="My Profile" />
            </NavSection>
          </>
        )}

        {/* LIBRARIAN */}
        {user.role === 'librarian' && (
          <>
            <NavSection label="Library Desk">
              <NavLink to="/"                        icon={BookOpen}      label="Catalog Browser" />
              <NavLink to="/librarian/books"         icon={FolderOpen}    label="Manage Inventory" />
              <NavLink to="/librarian/issue"         icon={Bookmark}      label="Issue & Return" />
              <NavLink to="/librarian/reservations"  icon={Calendar}      label="Reservations Queue" />
              <NavLink to="/librarian/exam-papers"   icon={GraduationCap} label="Exam Papers" />
            </NavSection>
            <NavSection label="Account">
              <NavLink to="/profile" icon={Settings} label="My Profile" />
            </NavSection>
          </>
        )}

        {/* ADMIN */}
        {user.role === 'admin' && (
          <>
            <NavSection label="Administration">
              <NavLink to="/admin"               icon={BarChart3}   label="Dashboard" />
              <NavLink to="/"                    icon={BookOpen}    label="Catalog Browser" />
              <NavLink to="/admin/users"         icon={Users}       label="Manage Users" />
              <NavLink to="/admin/reports"       icon={ShieldCheck} label="Borrow Reports" />
              <NavLink to="/admin/logs"          icon={ShieldAlert} label="Activity Logs" />
              <NavLink to="/admin/announcements" icon={Megaphone}   label="Announcements" />
            </NavSection>
            <NavSection label="Account">
              <NavLink to="/profile" icon={Settings} label="My Profile" />
            </NavSection>
          </>
        )}
      </nav>

      {/* Logout Footer */}
      <div style={{ padding: '0.75rem', borderTop: '1px solid var(--border)', flexShrink: 0 }}>
        <button
          onClick={logout}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem',
            padding: '0.55rem 0.875rem',
            width: '100%',
            borderRadius: '8px',
            fontSize: '0.8375rem',
            fontWeight: 600,
            color: 'var(--danger)',
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            transition: 'background 0.15s ease',
          }}
          onMouseEnter={e => { e.currentTarget.style.background = 'var(--danger-bg)'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
        >
          <LogOut size={16} />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  </>
);
};

export default Sidebar;
