import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { apiPost } from '../utils/api.js';
import { Mail, Lock, LogIn, AlertCircle, Shield, GraduationCap, User, Info, RefreshCw, LogOut } from 'lucide-react';
import { SignIn } from '@clerk/clerk-react';

const LogoMark = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="40" height="40" rx="11" fill="rgba(99,102,241,0.15)" />
    <rect x="8"  y="11" width="14" height="18" rx="3" fill="rgba(99,102,241,0.35)" />
    <rect x="11" y="9"  width="14" height="18" rx="3" fill="rgba(99,102,241,0.6)"  />
    <rect x="14" y="7"  width="14" height="18" rx="3" fill="#6366f1" />
    <rect x="18" y="12" width="6"  height="1.5" rx="0.75" fill="rgba(255,255,255,0.7)" />
    <rect x="18" y="15.5" width="7" height="1.5" rx="0.75" fill="rgba(255,255,255,0.7)" />
    <rect x="18" y="19" width="4"  height="1.5" rx="0.75" fill="rgba(255,255,255,0.7)" />
  </svg>
);

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login, isSignedIn, syncError, retrySync, logout } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const isClerkEnabled = !!import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

  // If already signed in via Clerk, and no sync error, redirect to home page
  React.useEffect(() => {
    if (isClerkEnabled && isSignedIn && !syncError) {
      navigate('/', { replace: true });
    }
  }, [isSignedIn, syncError, isClerkEnabled, navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      addToast('Please enter both email and password', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiPost('/auth/login', { email, password });
      login(data.token, data.user);
      addToast(`Welcome back, ${data.user.name}!`, 'success');

      if (data.user.role === 'admin') navigate('/admin');
      else if (data.user.role === 'librarian') navigate('/librarian/books');
      else navigate('/');
    } catch (err) {
      addToast(err.message || 'Login failed. Please check credentials.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const fillCredentials = (roleEmail, rolePass) => {
    setEmail(roleEmail);
    setPassword(rolePass);
  };

  const roleHints = [
    {
      icon: Shield,
      label: 'Admin / Librarian',
      email: 'srujanhariwal464@gmail.com',
      note: "You'll pick your role after sign-in",
      accentColor: '#fbbf24',
      accentBg: 'rgba(245,158,11,0.08)',
      accentBorder: 'rgba(245,158,11,0.2)',
    },
    {
      icon: GraduationCap,
      label: 'Teacher',
      email: 'srujanhariwal18@gmail.com',
      note: 'Automatically assigned Teacher role',
      accentColor: '#c084fc',
      accentBg: 'rgba(168,85,247,0.08)',
      accentBorder: 'rgba(168,85,247,0.2)',
    },
    {
      icon: User,
      label: 'Student',
      email: 'Any other Gmail',
      note: 'Open registration for all students',
      accentColor: '#818cf8',
      accentBg: 'rgba(99,102,241,0.08)',
      accentBorder: 'rgba(99,102,241,0.2)',
    },
  ];

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--bg-base)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '2rem 1rem',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Background radial glows */}
      <div style={{ position: 'absolute', top: '-10%', left: '20%', width: '600px', height: '600px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(99,102,241,0.06) 0%, transparent 65%)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', bottom: '-10%', right: '15%', width: '500px', height: '500px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(16,185,129,0.04) 0%, transparent 65%)', pointerEvents: 'none' }} />

      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: '2rem', position: 'relative', zIndex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
          <LogoMark size={52} />
        </div>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 900, letterSpacing: '-0.03em', color: 'var(--text-primary)', marginBottom: '0.375rem' }}>
          Smart Library
        </h1>
        <p style={{ fontSize: '0.8375rem', color: 'var(--text-secondary)' }}>
          {isClerkEnabled
            ? 'Use your Google account or email to access the system'
            : <>Or{' '}<Link to="/register" style={{ color: '#818cf8', fontWeight: 600, textDecoration: 'none' }}>register a new account</Link></>}
        </p>
      </div>

      {/* Content Area */}
      <div style={{ width: '100%', maxWidth: isClerkEnabled ? '460px' : '400px', position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: '1rem' }}>

        {isClerkEnabled ? (
          syncError ? (
            /* Sync Error Card */
            <div style={{
              background: 'var(--bg-surface)',
              border: '1px solid rgba(244,63,94,0.2)',
              borderRadius: '14px',
              padding: '1.5rem',
              boxShadow: 'var(--shadow-card)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', borderBottom: '1px solid rgba(244,63,94,0.12)', paddingBottom: '0.875rem', marginBottom: '1rem' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '9px', background: 'rgba(244,63,94,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <AlertCircle size={18} style={{ color: '#fb7185' }} />
                </div>
                <div>
                  <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.9rem' }}>Database Sync Failed</div>
                  <div style={{ fontSize: '0.625rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#fb7185' }}>Authentication Error</div>
                </div>
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '0.875rem' }}>
                We successfully authenticated your Clerk account, but failed to synchronize your details with our college database.
              </p>
              <div style={{
                padding: '0.75rem', borderRadius: '8px',
                background: 'rgba(244,63,94,0.06)', border: '1px solid rgba(244,63,94,0.12)',
                fontFamily: 'monospace', fontSize: '0.75rem', color: '#fb7185',
                wordBreak: 'break-words', marginBottom: '1.125rem',
              }}>
                {syncError}
              </div>
              <div style={{ display: 'flex', gap: '0.625rem' }}>
                <button onClick={retrySync} className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }}>
                  <RefreshCw size={13} /> Retry Connection
                </button>
                <button onClick={logout} className="btn btn-ghost" style={{ flex: 1, justifyContent: 'center' }}>
                  <LogOut size={13} /> Sign Out & Reset
                </button>
              </div>
            </div>
          ) : isSignedIn ? (
            /* Finalizing spinner */
            <div style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border)',
              borderRadius: '14px',
              padding: '2.5rem 1.5rem',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem',
              boxShadow: 'var(--shadow-card)',
            }}>
              <div className="spinner" />
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>Finalizing Authentication…</div>
                <div style={{ fontSize: '0.775rem', color: 'var(--text-muted)' }}>Connecting your Google account to your library workspace.</div>
              </div>
            </div>
          ) : (
            <>
              {/* Role Access Guide */}
              <div style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border)',
                borderRadius: '12px',
                padding: '1rem',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                  <Info size={13} style={{ color: 'var(--text-muted)' }} />
                  <span style={{ fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)' }}>
                    Account Access Guide
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {roleHints.map((hint) => {
                    const Icon = hint.icon;
                    return (
                      <div key={hint.label} style={{
                        display: 'flex', alignItems: 'center', gap: '0.75rem',
                        padding: '0.625rem 0.75rem', borderRadius: '9px',
                        background: hint.accentBg, border: `1px solid ${hint.accentBorder}`,
                      }}>
                        <div style={{
                          width: '30px', height: '30px', borderRadius: '8px', flexShrink: 0,
                          background: `${hint.accentBg}`, border: `1px solid ${hint.accentBorder}`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                          <Icon size={14} style={{ color: hint.accentColor }} />
                        </div>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--text-primary)' }}>{hint.label}</span>
                            <span style={{ fontFamily: 'monospace', fontSize: '0.7rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{hint.email}</span>
                          </div>
                          <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '1px' }}>{hint.note}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Clerk Sign In */}
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <SignIn
                  signUpUrl="/register"
                  fallbackRedirectUrl="/"
                  appearance={{
                    variables: {
                      colorPrimary: '#6366f1',
                      colorBackground: '#111726',
                      colorText: '#f1f5f9',
                      colorInputBackground: '#171f35',
                      colorInputText: '#ffffff',
                      colorTextSecondary: '#94a3b8',
                      borderRadius: '10px',
                      fontFamily: 'Inter, system-ui, sans-serif',
                    },
                    elements: {
                      card: 'shadow-card-lg rounded-2xl',
                      headerTitle: 'font-extrabold',
                      socialButtonsBlockButton: 'border-white/10 hover:bg-white/5',
                      formFieldInput: 'focus:ring-primary-500/30',
                      footerActionLink: 'font-bold',
                    },
                  }}
                />
              </div>
            </>
          )
        ) : (
          /* Dev mode — Local login form */
          <div style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            borderRadius: '14px',
            padding: '1.75rem',
            boxShadow: 'var(--shadow-card)',
          }}>
            {/* Dev mode notice */}
            <div style={{
              display: 'flex', gap: '0.625rem', alignItems: 'flex-start',
              padding: '0.75rem', borderRadius: '9px', marginBottom: '1.5rem',
              background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.15)',
            }}>
              <AlertCircle size={15} style={{ color: '#fbbf24', flexShrink: 0, marginTop: '1px' }} />
              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                <strong style={{ color: '#fbbf24' }}>Developer Mode:</strong> Add <code style={{ background: 'rgba(255,255,255,0.06)', padding: '1px 4px', borderRadius: '4px' }}>VITE_CLERK_PUBLISHABLE_KEY</code> to <code style={{ background: 'rgba(255,255,255,0.06)', padding: '1px 4px', borderRadius: '4px' }}>client/.env</code> to enable Clerk auth.
              </p>
            </div>

            <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.375rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Email Address
                </label>
                <div style={{ position: 'relative' }}>
                  <Mail size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                  <input
                    id="email" name="email" type="email" autoComplete="email" required
                    value={email} onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@college.edu"
                    className="input-field"
                    style={{ paddingLeft: '2.25rem' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.375rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Password
                </label>
                <div style={{ position: 'relative' }}>
                  <Lock size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                  <input
                    id="password" name="password" type="password" autoComplete="current-password" required
                    value={password} onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input-field"
                    style={{ paddingLeft: '2.25rem' }}
                  />
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '0.7rem 1rem', fontSize: '0.875rem', marginTop: '0.25rem' }}>
                {submitting ? <span className="spinner-sm" /> : <><span>Sign In</span><LogIn size={15} /></>}
              </button>
            </form>

            {/* Quick-fill demo accounts */}
            <div style={{ marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border)' }}>
              <p style={{ fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '0.625rem' }}>
                Developer Demo Accounts
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
                {[
                  { label: 'Student',   email: 'student@library.com',   pass: 'studentpassword',   color: '#818cf8' },
                  { label: 'Teacher',   email: 'teacher@library.com',   pass: 'teacherpassword',   color: '#c084fc' },
                  { label: 'Librarian', email: 'librarian@library.com', pass: 'librarianpassword', color: '#34d399' },
                  { label: 'Admin',     email: 'admin@library.com',     pass: 'adminpassword',     color: '#fbbf24' },
                ].map((a) => (
                  <button
                    key={a.label}
                    type="button"
                    onClick={() => fillCredentials(a.email, a.pass)}
                    style={{
                      padding: '0.5rem 0.5rem',
                      fontSize: '0.75rem', fontWeight: 700,
                      borderRadius: '8px',
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--border-md)',
                      cursor: 'pointer', color: a.color,
                      transition: 'all 0.15s',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; }}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Login;
