import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext.jsx';
import { apiPost } from '../utils/api.js';
import { User, Mail, Lock, UserPlus, AlertCircle } from 'lucide-react';
import { SignUp } from '@clerk/clerk-react';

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

const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('student');
  const [submitting, setSubmitting] = useState(false);
  const { addToast } = useToast();
  const navigate = useNavigate();

  const isClerkEnabled = !!import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!name || !email || !password) {
      addToast('All fields are required', 'error');
      return;
    }

    if (password !== confirmPassword) {
      addToast('Passwords do not match', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await apiPost('/auth/register', { name, email, password, role });
      addToast('Registration successful! Please log in.', 'success');
      navigate('/login');
    } catch (err) {
      addToast(err.message || 'Registration failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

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
      <div style={{ position: 'absolute', top: '-10%', right: '20%', width: '550px', height: '550px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(99,102,241,0.05) 0%, transparent 65%)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', bottom: '-5%', left: '15%', width: '450px', height: '450px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(16,185,129,0.04) 0%, transparent 65%)', pointerEvents: 'none' }} />

      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: '2rem', position: 'relative', zIndex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
          <LogoMark size={52} />
        </div>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 900, letterSpacing: '-0.03em', color: 'var(--text-primary)', marginBottom: '0.375rem' }}>
          Create your account
        </h1>
        {!isClerkEnabled && (
          <p style={{ fontSize: '0.8375rem', color: 'var(--text-secondary)' }}>
            Or{' '}
            <Link to="/login" style={{ color: '#818cf8', fontWeight: 600, textDecoration: 'none' }}>
              sign in to your existing account
            </Link>
          </p>
        )}
      </div>

      {/* Content Area */}
      <div style={{ width: '100%', maxWidth: '420px', position: 'relative', zIndex: 1 }}>
        {isClerkEnabled ? (
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <SignUp
              signInUrl="/login"
              fallbackRedirectUrl="/"
              appearance={{
                layout: {
                  socialButtonsVariant: 'blockButton',
                  socialButtonsPlacement: 'top',
                },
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
        ) : (
          <div style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            borderRadius: '14px',
            padding: '1.75rem',
            boxShadow: 'var(--shadow-card)',
          }}>
            {/* Dev notice */}
            <div style={{
              display: 'flex', gap: '0.625rem', alignItems: 'flex-start',
              padding: '0.75rem', borderRadius: '9px', marginBottom: '1.5rem',
              background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.15)',
            }}>
              <AlertCircle size={15} style={{ color: '#fbbf24', flexShrink: 0, marginTop: '1px' }} />
              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                <strong style={{ color: '#fbbf24' }}>Developer Mode:</strong> Add <code style={{ background: 'rgba(255,255,255,0.06)', padding: '1px 4px', borderRadius: '4px' }}>VITE_CLERK_PUBLISHABLE_KEY</code> to enable Clerk auth.
              </p>
            </div>

            <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Role */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.375rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  I am a
                </label>
                <div style={{ position: 'relative' }}>
                  <User size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                  <select
                    id="role" value={role} onChange={(e) => setRole(e.target.value)}
                    className="input-field"
                    style={{ paddingLeft: '2.25rem', appearance: 'none' }}
                  >
                    <option value="student">Student</option>
                    <option value="teacher">Teacher</option>
                  </select>
                </div>
              </div>

              {/* Name */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.375rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Full Name
                </label>
                <div style={{ position: 'relative' }}>
                  <User size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                  <input
                    id="name" type="text" required
                    value={name} onChange={(e) => setName(e.target.value)}
                    placeholder="John Smith"
                    className="input-field"
                    style={{ paddingLeft: '2.25rem' }}
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.375rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Email Address
                </label>
                <div style={{ position: 'relative' }}>
                  <Mail size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                  <input
                    id="email" type="email" required
                    value={email} onChange={(e) => setEmail(e.target.value)}
                    placeholder="john@college.edu"
                    className="input-field"
                    style={{ paddingLeft: '2.25rem' }}
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.375rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Password
                </label>
                <div style={{ position: 'relative' }}>
                  <Lock size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                  <input
                    id="password" type="password" required
                    value={password} onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input-field"
                    style={{ paddingLeft: '2.25rem' }}
                  />
                </div>
              </div>

              {/* Confirm Password */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.375rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Confirm Password
                </label>
                <div style={{ position: 'relative' }}>
                  <Lock size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                  <input
                    id="confirmPassword" type="password" required
                    value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input-field"
                    style={{ paddingLeft: '2.25rem' }}
                  />
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '0.7rem 1rem', fontSize: '0.875rem', marginTop: '0.25rem' }}>
                {submitting ? <span className="spinner-sm" /> : <><span>Create Account</span><UserPlus size={15} /></>}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

export default Register;
