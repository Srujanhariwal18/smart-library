import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import {
  BookOpen, History, Heart, Calendar,
  Settings, Users, BarChart3, ShieldAlert,
  FolderOpen, Bookmark, LogOut, ShieldCheck,
  CreditCard, GraduationCap, Megaphone, ChevronRight
} from 'lucide-react';
import { UserButton } from '@clerk/clerk-react';

const ROLE_COLORS = {
  student:   { bg: 'rgba(99,102,241,0.12)',  text: '#818cf8', border: 'rgba(99,102,241,0.2)'  },
  teacher:   { bg: 'rgba(139,92,246,0.12)',  text: '#a78bfa', border: 'rgba(139,92,246,0.2)'  },
  librarian: { bg: 'rgba(16,185,129,0.12)',  text: '#34d399', border: 'rgba(16,185,129,0.2)'  },
  admin:     { bg: 'rgba(245,158,11,0.12)',  text: '#fbbf24', border: 'rgba(245,158,11,0.2)'  },
};

const NavLink = ({ to, icon: Icon, label }) => {
  const location = useLocation();
  const active = location.pathname === to;
  return (
    <Link
      to={to}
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
        background: active ? 'rgba(99,102,241,0.15)' : 'transparent',
        color: active ? '#818cf8' : 'var(--text-secondary)',
        boxShadow: active ? 'inset 0 0 0 1px rgba(99,102,241,0.25)' : 'none',
        position: 'relative',
      }}
      onMouseEnter={e => {
        if (!active) {
          e.currentTarget.style.background = 'rgba(255,255,255,0.04)';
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
          background: '#6366f1',
          boxShadow: '0 0 8px rgba(99,102,241,0.5)',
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

const Sidebar = () => {
  const { user, logout, isClerk, switchRole } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const roleStyle = ROLE_COLORS[user.role] || ROLE_COLORS.student;

  return (
    <aside style={{
      width: '232px',
      flexShrink: 0,
      background: '#0d1220',
      borderRight: '1px solid var(--border)',
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      position: 'sticky',
      top: 0,
      overflowY: 'auto',
    }}>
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
          <rect width="34" height="34" rx="9" fill="rgba(99,102,241,0.15)" />
          <rect x="6" y="9" width="11" height="15" rx="2.5" fill="rgba(99,102,241,0.4)" />
          <rect x="9" y="7" width="11" height="15" rx="2.5" fill="rgba(99,102,241,0.65)" />
          <rect x="12" y="5" width="11" height="15" rx="2.5" fill="#6366f1" />
          <rect x="15" y="9" width="5" height="1.2" rx="0.6" fill="rgba(255,255,255,0.7)" />
          <rect x="15" y="12" width="6" height="1.2" rx="0.6" fill="rgba(255,255,255,0.7)" />
          <rect x="15" y="15" width="4" height="1.2" rx="0.6" fill="rgba(255,255,255,0.7)" />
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
        background: 'var(--bg-elevated)',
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
              background: 'linear-gradient(135deg, #4f46e5, #6366f1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '0.875rem',
              color: '#fff',
              flexShrink: 0,
              boxShadow: '0 0 0 2px rgba(99,102,241,0.3)',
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
              background: 'rgba(99,102,241,0.08)',
              color: '#818cf8',
              border: '1px solid rgba(99,102,241,0.15)',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(99,102,241,0.15)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(99,102,241,0.08)'; }}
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
            color: '#fb7185',
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            transition: 'background 0.15s ease',
          }}
          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(244,63,94,0.08)'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
        >
          <LogOut size={16} />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
