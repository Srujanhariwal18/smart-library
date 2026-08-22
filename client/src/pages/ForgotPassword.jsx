import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext.jsx';
import { apiPost } from '../utils/api.js';
import { Mail, ArrowLeft, Send, CheckCircle2, AlertCircle } from 'lucide-react';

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

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { addToast } = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) {
      addToast('Please enter your email address', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await apiPost('/auth/forgot-password', { email });
      setSubmitted(true);
      addToast('Password reset link has been dispatched to your email', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to send reset link', 'error');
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
      <div style={{ position: 'absolute', top: '-10%', left: '20%', width: '600px', height: '600px', borderRadius: '50%', background: 'radial-gradient(circle, var(--accent-glow) 0%, transparent 65%)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', bottom: '-10%', right: '15%', width: '500px', height: '500px', borderRadius: '50%', background: 'radial-gradient(circle, var(--success-bg) 0%, transparent 65%)', pointerEvents: 'none' }} />

      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: '2rem', position: 'relative', zIndex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
          <LogoMark size={52} />
        </div>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 900, letterSpacing: '-0.03em', color: 'var(--text-primary)', marginBottom: '0.375rem' }}>
          Reset your password
        </h1>
        <p style={{ fontSize: '0.8375rem', color: 'var(--text-secondary)' }}>
          Enter your registered email and we'll send a time-limited secure link
        </p>
      </div>

      <div style={{ width: '100%', maxWidth: '420px', position: 'relative', zIndex: 1 }}>
        <div className="p-4 sm:p-7" style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          borderRadius: '14px',
          boxShadow: 'var(--shadow-card)',
        }}>
          {submitted ? (
            <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
              <div style={{
                width: '54px', height: '54px', borderRadius: '50%',
                background: 'var(--success-bg)', border: '1px solid var(--success-border)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--success)'
              }}>
                <CheckCircle2 size={28} />
              </div>
              <div>
                <h3 style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--text-primary)', marginBottom: '0.5rem' }}>Check Your Inbox</h3>
                <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  If an account exists for <strong style={{ color: 'var(--text-primary)' }}>{email}</strong>, we've sent password reset instructions. For security, this link expires in <strong>15 minutes</strong>.
                </p>
              </div>

              <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => { setSubmitted(false); }}
                  className="btn btn-ghost"
                  style={{ justifyContent: 'center', width: '100%', fontSize: '0.8125rem' }}
                >
                  Resend or Try another email
                </button>
                <Link to="/login" className="btn btn-primary" style={{ justifyContent: 'center', width: '100%', fontSize: '0.8125rem' }}>
                  <ArrowLeft size={14} /> Back to Sign In
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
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
                disabled={submitting}
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center', padding: '0.75rem 1rem', fontSize: '0.875rem' }}
              >
                {submitting ? <span className="spinner-sm" /> : <><span>Send Reset Link</span><Send size={14} /></>}
              </button>

              <div style={{ textAlign: 'center', paddingTop: '0.5rem', borderTop: '1px solid var(--border)' }}>
                <Link to="/login" style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.375rem', fontWeight: 600 }}>
                  <ArrowLeft size={13} /> Return to Sign In
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
