import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { apiPut, apiGet } from '../utils/api.js';
import {
  User, Mail, Shield, Award,
  Calendar, Edit3, Settings2, Save, Sparkles, Lock,
  BookOpen, TrendingUp, Layers, DollarSign
} from 'lucide-react';

// -------------------------------------------------------
// ClerkSecuritySection: Only rendered when isClerk = true
// -------------------------------------------------------
const ClerkSecuritySection = React.lazy(async () => {
  const { useClerk } = await import('@clerk/clerk-react');

  const Component = () => {
    const clerk = useClerk();
    const handleOpenClerkProfile = () => { if (clerk) clerk.openUserProfile(); };
    return (
      <div className="card" style={{ padding: '1.25rem', position: 'relative', overflow: 'hidden', borderColor: 'var(--border)' }}>
        <div style={{ position: 'absolute', right: 0, bottom: 0, width: '120px', height: '120px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(108,93,211,0.08) 0%, transparent 70%)', pointerEvents: 'none' }} />
        <h3 style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
          <Sparkles size={15} style={{ color: 'var(--accent)' }} /> Account Security
        </h3>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '0.875rem' }}>
          Your credentials are secured through Clerk. Update password, link accounts, set up 2FA, or check session history.
        </p>
        <button onClick={handleOpenClerkProfile} className="btn btn-ghost" style={{ fontSize: '0.78rem' }}>
          <Settings2 size={13} /> Manage Clerk Security Dashboard
        </button>
      </div>
    );
  };
  return { default: Component };
});

// -------------------------------------------------------
// Profile Page
// -------------------------------------------------------
const Profile = () => {
  const { user, isClerk, login } = useAuth();
  const { addToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [role, setRole] = useState(user?.role || 'student');
  const [saving, setSaving] = useState(false);
  const [readingStats, setReadingStats] = useState(null);

  useEffect(() => {
    if (!user || !['student', 'teacher'].includes(user.role)) return;
    const fetchStats = async () => {
      try {
        const history = await apiGet('/borrows/history');
        const returned = history.filter(b => b.status === 'returned');
        const totalRead = returned.length;
        const totalFines = returned.reduce((sum, b) => sum + (b.fine_amount || 0), 0);
        const catCount = {};
        for (const b of history) {
          const cat = b.category_name || b.books?.category_name;
          if (cat) catCount[cat] = (catCount[cat] || 0) + 1;
        }
        const favoriteGenre = Object.keys(catCount).length > 0
          ? Object.keys(catCount).reduce((a, b) => catCount[a] > catCount[b] ? a : b)
          : 'N/A';
        setReadingStats({ totalRead, totalFines, favoriteGenre });
      } catch { /* Silent fail */ }
    };
    fetchStats();
  }, [user]);

  if (!user) return null;

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    if (!name.trim()) { addToast('Name cannot be empty', 'error'); return; }
    setSaving(true);
    try {
      const data = await apiPut('/auth/profile', { name: name.trim(), role });
      if (!isClerk) { login(localStorage.getItem('lib_token'), data.user); }
      else { window.location.reload(); }
      addToast('Profile updated successfully!', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  const canChangeRole = ['student', 'teacher'].includes(user.role);

  const ROLE_COLORS = {
    admin:     { bg: 'var(--warning-bg)',  color: 'var(--warning)', border: 'var(--warning-border)'  },
    librarian: { bg: 'var(--success-bg)', color: 'var(--success)', border: 'var(--success-border)' },
    teacher:   { bg: 'var(--violet-bg)',  color: 'var(--violet)', border: 'var(--violet-border)' },
    student:   { bg: 'var(--accent-glow)',  color: 'var(--accent)', border: 'var(--border-md)' },
  };
  const roleStyle = ROLE_COLORS[user.role] || ROLE_COLORS.student;

  const labelStyle = { display: 'block', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '0.375rem' };
  const fieldWrap = { position: 'relative' };
  const iconStyle = { position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '860px', margin: '0 auto' }}>
      {/* Header */}
      <div>
        <h1 style={{ fontSize: '1.4rem', fontWeight: 800, letterSpacing: '-0.025em', color: 'var(--text-primary)' }}>My Profile</h1>
        <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>Manage your personal details, role, and account security.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1.25rem', alignItems: 'start' }}>
        {/* Identity card */}
        <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
          {/* Gradient top strip */}
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: 'linear-gradient(90deg, var(--accent), var(--violet), var(--accent))' }} />

          {/* Avatar */}
          <div style={{
            width: '72px', height: '72px', borderRadius: '50%',
            background: 'linear-gradient(135deg, var(--accent-hover), var(--accent))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 900, fontSize: '1.75rem', color: 'var(--bg-surface)',
            boxShadow: '0 0 0 3px var(--bg-surface), 0 0 0 5px var(--accent-glow)',
            marginBottom: '0.875rem', marginTop: '0.625rem',
          }}>
            {user.name.charAt(0).toUpperCase()}
          </div>

          <h2 style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: '0.25rem' }}>{user.name}</h2>
          <p style={{ fontSize: '0.725rem', color: 'var(--text-muted)', marginBottom: '0.625rem', fontWeight: 500 }}>{user.email}</p>

          <span style={{
            padding: '3px 10px', borderRadius: '9999px', fontSize: '0.625rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em',
            background: roleStyle.bg, color: roleStyle.color, border: `1px solid ${roleStyle.border}`,
          }}>
            {user.role}
          </span>

          {/* Meta rows */}
          <div style={{ width: '100%', borderTop: '1px solid var(--border)', marginTop: '1rem', paddingTop: '0.875rem', display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
            {[
              { icon: Calendar, label: 'Registered', value: new Date(user.created_at || Date.now()).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) },
              { icon: Shield, label: 'Status', value: user.status || 'Active', valueColor: 'var(--success)' },
              { icon: Lock, label: 'Auth', value: isClerk ? 'Clerk SSO' : 'Local', valueColor: 'var(--accent)' },
            ].map(({ icon: Icon, label, value, valueColor }) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.725rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                  <Icon size={12} /> {label}
                </span>
                <span style={{ fontSize: '0.725rem', fontWeight: 700, color: valueColor || 'var(--text-primary)', textTransform: 'uppercase' }}>{value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Edit form */}
          <div className="card" style={{ padding: '1.25rem' }}>
            <h3 style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
              <Edit3 size={15} style={{ color: 'var(--accent)' }} /> General Details
            </h3>
            <form onSubmit={handleUpdateProfile} style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
              {/* Name */}
              <div>
                <label style={labelStyle}>Full Name</label>
                <div style={fieldWrap}>
                  <User size={13} style={iconStyle} />
                  <input type="text" required value={name} onChange={e => setName(e.target.value)}
                    placeholder="John Doe" className="input-field" style={{ paddingLeft: '2.25rem' }} />
                </div>
              </div>
              {/* Email */}
              <div>
                <label style={labelStyle}>Email Address</label>
                <div style={fieldWrap}>
                  <Mail size={13} style={iconStyle} />
                  <input type="email" disabled value={user.email} className="input-field"
                    style={{ paddingLeft: '2.25rem', opacity: 0.5, cursor: 'not-allowed' }} />
                </div>
              </div>
              {/* Role */}
              {canChangeRole ? (
                <div>
                  <label style={labelStyle}>System Role</label>
                  <div style={fieldWrap}>
                    <Award size={13} style={iconStyle} />
                    <select value={role} onChange={e => setRole(e.target.value)}
                      className="input-field" style={{ paddingLeft: '2.25rem', appearance: 'none' }}>
                      <option value="student">Student</option>
                      <option value="teacher">Teacher</option>
                    </select>
                  </div>
                </div>
              ) : (
                <div>
                  <label style={labelStyle}>System Role (Staff — restricted)</label>
                  <div style={fieldWrap}>
                    <Award size={13} style={iconStyle} />
                    <input type="text" disabled value={user.role.toUpperCase()} className="input-field"
                      style={{ paddingLeft: '2.25rem', opacity: 0.5, cursor: 'not-allowed' }} />
                  </div>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" disabled={saving} className="btn btn-primary">
                  {saving ? <><span className="spinner-sm" /> Saving…</> : <><Save size={14} /> Save Changes</>}
                </button>
              </div>
            </form>
          </div>

          {/* Clerk Security */}
          {isClerk && (
            <React.Suspense fallback={<div className="card" style={{ padding: '1.25rem', animation: 'pulseRing 1.5s ease-in-out infinite', color: 'var(--text-muted)', fontSize: '0.8rem' }}>Loading security settings…</div>}>
              <ClerkSecuritySection />
            </React.Suspense>
          )}
        </div>
      </div>

      {/* Reading Stats */}
      {readingStats && ['student', 'teacher'].includes(user.role) && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <h3 style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)' }}>
            <TrendingUp size={15} style={{ color: 'var(--accent)' }} /> Reading Statistics
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.875rem' }}>
            {[
              { icon: BookOpen, label: 'Books Completed', value: readingStats.totalRead, bg: 'var(--accent-glow)', color: 'var(--accent)', border: 'var(--border-md)' },
              { icon: Layers, label: 'Favorite Genre', value: readingStats.favoriteGenre, bg: 'var(--violet-bg)', color: 'var(--violet)', border: 'var(--violet-border)', small: true },
              { icon: DollarSign, label: 'Total Fines Paid', value: `$${readingStats.totalFines.toFixed(2)}`, bg: 'var(--danger-bg)', color: 'var(--danger)', border: 'var(--danger-border)' },
            ].map(({ icon: Icon, label, value, bg, color, border, small }) => (
              <div key={label} style={{ padding: '1rem', borderRadius: '10px', background: bg, border: `1px solid ${border}`, textAlign: 'center' }}>
                <Icon size={20} style={{ color, margin: '0 auto 0.5rem' }} />
                <p style={{ fontWeight: 900, fontSize: small ? '1rem' : '1.5rem', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</p>
                <p style={{ fontSize: '0.625rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: '0.25rem' }}>{label}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Profile;
