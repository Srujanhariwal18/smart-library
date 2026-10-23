import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext.jsx';
import { apiPost } from '../utils/api.js';
import { MailCheck, Mail, ArrowRight, AlertCircle, RefreshCw, CheckCircle2 } from 'lucide-react';

const LogoMark = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width={40} height={40} rx="11" fill="rgba(37,99,235,0.15)" />
    <rect x="8"  y="11" width="14" height="18" rx="3" fill="rgba(37,99,235,0.35)" />
    <rect x="11" y="9"  width="14" height="18" rx="3" fill="rgba(37,99,235,0.6)"  />
    <rect x="14" y="7"  width="14" height="18" rx="3" fill="#2563EB" />
    <rect x="18" y="12" width="6"  height="1.5" rx="0.75" fill="rgba(255,255,255,0.7)" />
    <rect x="18" y="15.5" width="7" height="1.5" rx="0.75" fill="rgba(255,255,255,0.7)" />
    <rect x="18" y="19" width="4"  height="1.5" rx="0.75" fill="rgba(255,255,255,0.7)" />
  </svg>
);

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const emailParam = searchParams.get('email') || '';

  const [email, setEmail] = useState(emailParam);
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState(null);
  
  const { addToast } = useToast();

  const handleAutoVerify = useCallback(async () => {
    setVerifying(true);
    setError(null);
    try {
      await apiPost('/auth/verify-email', { token, email });
      setVerified(true);
      addToast('Email verified successfully! You can now log in.', 'success');
    } catch (err) {
      setError(err.message || 'Verification failed or link expired.');
    } finally {
      setVerifying(false);
    }
  }, [token, email, addToast]);

  useEffect(() => {
    if (token) {
      handleAutoVerify();
    }
  }, [token, handleAutoVerify]);

  const handleResend = async (e) => {
    if (e) e.preventDefault();
    if (!email) {
      addToast('Please enter your registered email address', 'error');
      return;
    }

    setResending(true);
    try {
      await apiPost('/auth/resend-verification', { email });
      addToast('Verification email resent. Please check your inbox.', 'success');
      setError(null);
    } catch (err) {
      addToast(err.message || 'Failed to resend verification email', 'error');
    } finally {
      setResending(false);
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
      <div style={{ position: 'absolute', top: '-10%', left: '20%', width: '600px', height: '600px', borderRadius: '50%', background: 'radial-gradient(circle, var(--accent-glow) 0%, transparent 65%)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', bottom: '-10%', right: '15%', width: '500px', height: '500px', borderRadius: '50%', background: 'radial-gradient(circle, var(--success-bg) 0%, transparent 65%)', pointerEvents: 'none' }} />

      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: '2rem', position: 'relative', zIndex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
          <LogoMark size={52} />
        </div>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 900, letterSpacing: '-0.03em', color: 'var(--text-primary)', marginBottom: '0.375rem' }}>
          Email Verification
        </h1>
        <p style={{ fontSize: '0.8375rem', color: 'var(--text-secondary)' }}>
          Confirm your email address to access your library account
        </p>
      </div>

      <div style={{ width: '100%', maxWidth: '440px', position: 'relative', zIndex: 1 }}>
        <div className="p-4 sm:p-7" style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          borderRadius: '14px',
          boxShadow: 'var(--shadow-card)',
        }}>
          {verifying ? (
            <div style={{ textAlign: 'center', padding: '2rem 1rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
              <div className="spinner" />
              <div>
                <h3 style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>Verifying your email...</h3>
                <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>Validating security token with library servers.</p>
              </div>
            </div>
          ) : verified ? (
            <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
              <div style={{
                width: '56px', height: '56px', borderRadius: '50%',
                background: 'var(--success-bg)', border: '1px solid var(--success-border)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--success)'
              }}>
                <CheckCircle2 size={32} />
              </div>
              <div>
                <h3 style={{ fontWeight: 800, fontSize: '1.15rem', color: 'var(--text-primary)', marginBottom: '0.375rem' }}>
                  Verification Complete!
                </h3>
                <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  Your email address has been verified. You now have full access to your library workspace.
                </p>
              </div>

              <Link to="/login" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: '0.5rem', padding: '0.75rem 1rem' }}>
                <span>Proceed to Sign In</span> <ArrowRight size={15} />
              </Link>
            </div>
          ) : error ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{
                padding: '0.875rem', borderRadius: '9px',
                background: 'var(--danger-bg)', border: '1px solid var(--danger-border)',
                display: 'flex', alignItems: 'flex-start', gap: '0.625rem', color: 'var(--danger)'
              }}>
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <div style={{ fontSize: '0.8125rem', lineHeight: 1.5 }}>
                  <strong style={{ display: 'block', marginBottom: '2px' }}>Verification Link Expired or Invalid</strong>
                  {error}
                </div>
              </div>

              <form onSubmit={handleResend} style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem', marginTop: '0.5rem' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Resend to Email Address
                </label>
                <div style={{ position: 'relative' }}>
                  <Mail size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                  <input
                    id="email" name="email" type="email" required
                    value={email} onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@college.edu"
                    className="input-field"
                    style={{ paddingLeft: '2.25rem' }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={resending}
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center', padding: '0.7rem 1rem' }}
                >
                  {resending ? <span className="spinner-sm" /> : <><span>Resend Verification Link</span><RefreshCw size={13} /></>}
                </button>
              </form>

              <div style={{ textAlign: 'center', paddingTop: '0.5rem', borderTop: '1px solid var(--border)' }}>
                <Link to="/login" style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 600 }}>
                  Back to Sign In
                </Link>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--accent-glow)', border: '1px solid var(--border-md)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)' }}>
                  <MailCheck size={20} />
                </div>
                <div>
                  <h3 style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>Verify Your Email</h3>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Check your email or request a verification link.</p>
                </div>
              </div>

              <form onSubmit={handleResend} style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.375rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Email Address
                  </label>
                  <div style={{ position: 'relative' }}>
                    <Mail size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                    <input
                      id="email" name="email" type="email" required
                      value={email} onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@college.edu"
                      className="input-field"
                      style={{ paddingLeft: '2.25rem' }}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={resending}
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center', padding: '0.75rem 1rem' }}
                >
                  {resending ? <span className="spinner-sm" /> : <><span>Send Verification Link</span><RefreshCw size={13} /></>}
                </button>
              </form>

              <div style={{ textAlign: 'center', paddingTop: '0.5rem', borderTop: '1px solid var(--border)' }}>
                <Link to="/login" style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 600 }}>
                  Back to Sign In
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default VerifyEmail;
