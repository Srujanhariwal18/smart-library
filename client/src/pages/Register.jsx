import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext.jsx';
import { apiPost } from '../utils/api.js';
import { User, Mail, Lock, UserPlus, AlertCircle, Check, X, MailCheck, ArrowRight } from 'lucide-react';
import { SignUp } from '@clerk/clerk-react';

const LogoMark = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width={40} height={40} rx="11" fill="rgba(108,93,211,0.15)" />
    <rect x="8"  y="11" width="14" height="18" rx="3" fill="rgba(108,93,211,0.35)" />
    <rect x="11" y="9"  width="14" height="18" rx="3" fill="rgba(108,93,211,0.6)"  />
    <rect x="14" y="7"  width="14" height="18" rx="3" fill="#6C5DD3" />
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
  const [submitting, setSubmitting] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState(null);
  
  const { addToast } = useToast();
  const navigate = useNavigate();

  const isClerkEnabled = !!import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

  // Password requirements criteria
  const hasMinLength = password.length >= 8;
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecial = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password);
  const isStrong = hasMinLength && hasUpperCase && hasLowerCase && hasNumber && hasSpecial;

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!name || !email || !password) {
      addToast('All fields are required', 'error');
      return;
    }

    if (!isStrong) {
      addToast('Please ensure your password satisfies all security criteria', 'error');
      return;
    }

    if (password !== confirmPassword) {
      addToast('Passwords do not match', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiPost('/auth/register', { name, email, password });
      addToast('Registration successful! Please verify your email.', 'success');
      setRegisteredEmail(email);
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
      <div style={{ position: 'absolute', top: '-10%', right: '20%', width: '550px', height: '550px', borderRadius: '50%', background: 'radial-gradient(circle, var(--accent-glow) 0%, transparent 65%)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', bottom: '-5%', left: '15%', width: '450px', height: '450px', borderRadius: '50%', background: 'radial-gradient(circle, var(--success-bg) 0%, transparent 65%)', pointerEvents: 'none' }} />

      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: '2rem', position: 'relative', zIndex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
          <LogoMark size={52} />
        </div>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 900, letterSpacing: '-0.03em', color: 'var(--text-primary)', marginBottom: '0.375rem' }}>
          Create your account
        </h1>
        {!isClerkEnabled && !registeredEmail && (
          <p style={{ fontSize: '0.8375rem', color: 'var(--text-secondary)' }}>
            Or{' '}
            <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}>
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
                  colorPrimary: '#6C5DD3',
                  colorBackground: '#FFFFFF',
                  colorText: '#1E1E2D',
                  colorInputBackground: '#FFFFFF',
                  colorInputText: '#1E1E2D',
                  colorTextSecondary: '#6E7191',
                  borderRadius: '10px',
                  fontFamily: 'Inter, system-ui, sans-serif',
                },
                elements: {
                  card: 'shadow-card-lg rounded-2xl',
                  headerTitle: 'font-extrabold',
                  socialButtonsBlockButton: 'border-black/10 hover:bg-black/5',
                  formFieldInput: 'focus:ring-primary-500/30',
                  footerActionLink: 'font-bold',
                },
              }}
            />
          </div>
        ) : registeredEmail ? (
          /* Verification prompt after registration */
          <div className="p-4 sm:p-7" style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            borderRadius: '14px',
            boxShadow: 'var(--shadow-card)',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '1rem'
          }}>
            <div style={{
              width: '54px', height: '54px', borderRadius: '50%',
              background: 'var(--accent-glow)', border: '1px solid var(--border-md)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)'
            }}>
              <MailCheck size={28} />
            </div>

            <div>
              <h3 style={{ fontWeight: 800, fontSize: '1.15rem', color: 'var(--text-primary)', marginBottom: '0.375rem' }}>
                Verify Your Email
              </h3>
              <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                We've sent a verification link to <strong style={{ color: 'var(--text-primary)' }}>{registeredEmail}</strong>. Please check your inbox and click the link to activate your library account.
              </p>
            </div>

            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem' }}>
              <Link to={`/verify-email?email=${encodeURIComponent(registeredEmail)}`} className="btn btn-primary" style={{ justifyContent: 'center', width: '100%', fontSize: '0.8125rem' }}>
                <span>Enter Verification Code / Token</span> <ArrowRight size={14} />
              </Link>
              <Link to="/login" className="btn btn-ghost" style={{ justifyContent: 'center', width: '100%', fontSize: '0.8125rem' }}>
                Proceed to Sign In
              </Link>
            </div>
          </div>
        ) : (
          <div className="p-4 sm:p-7" style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            borderRadius: '14px',
            boxShadow: 'var(--shadow-card)',
          }}>
            <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Name */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.375rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Full Name
                </label>
                <div style={{ position: 'relative' }}>
                  <User size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                  <input
                    id="name" name="name" type="text" required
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
                    id="email" name="email" type="email" required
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
                    id="password" name="password" type="password" required
                    value={password} onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input-field"
                    style={{ paddingLeft: '2.25rem' }}
                  />
                </div>
              </div>

              {/* Password criteria indicator */}
              {password.length > 0 && (
                <div style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  padding: '0.625rem 0.75rem',
                  fontSize: '0.72rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.25rem',
                  color: 'var(--text-muted)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: hasMinLength ? 'var(--success)' : 'inherit' }}>
                    {hasMinLength ? <Check size={12} /> : <X size={12} />} At least 8 characters
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: (hasUpperCase && hasLowerCase) ? 'var(--success)' : 'inherit' }}>
                    {(hasUpperCase && hasLowerCase) ? <Check size={12} /> : <X size={12} />} Upper & lowercase letters
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: hasNumber ? 'var(--success)' : 'inherit' }}>
                    {hasNumber ? <Check size={12} /> : <X size={12} />} At least 1 number
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: hasSpecial ? 'var(--success)' : 'inherit' }}>
                    {hasSpecial ? <Check size={12} /> : <X size={12} />} At least 1 special character (!@#$...)
                  </div>
                </div>
              )}

              {/* Confirm Password */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.375rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Confirm Password
                </label>
                <div style={{ position: 'relative' }}>
                  <Lock size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                  <input
                    id="confirmPassword" name="confirmPassword" type="password" required
                    value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input-field"
                    style={{ paddingLeft: '2.25rem' }}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !isStrong}
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center', padding: '0.75rem 1rem', fontSize: '0.875rem', marginTop: '0.25rem' }}
              >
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
