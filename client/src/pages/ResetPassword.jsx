import React, { useState } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext.jsx';
import { apiPost } from '../utils/api.js';
import { Lock, Check, X, ArrowRight, ShieldCheck, AlertCircle } from 'lucide-react';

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

const ResetPassword = () => {
  const { token: routeToken } = useParams();
  const [searchParams] = useSearchParams();
  const token = routeToken || searchParams.get('token') || '';
  
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { addToast } = useToast();
  const navigate = useNavigate();

  // Password criteria
  const hasMinLength = newPassword.length >= 8;
  const hasUpperCase = /[A-Z]/.test(newPassword);
  const hasLowerCase = /[a-z]/.test(newPassword);
  const hasNumber = /\d/.test(newPassword);
  const hasSpecial = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPassword);
  const isStrong = hasMinLength && hasUpperCase && hasLowerCase && hasNumber && hasSpecial;

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!token) {
      addToast('Password reset token is missing. Please use the link sent to your email.', 'error');
      return;
    }

    if (!isStrong) {
      addToast('Please ensure your password meets all security requirements', 'error');
      return;
    }

    if (newPassword !== confirmPassword) {
      addToast('Passwords do not match', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await apiPost('/auth/reset-password', { token, newPassword });
      addToast('Password reset successful! You can now sign in with your new password.', 'success');
      navigate('/login');
    } catch (err) {
      addToast(err.message || 'Password reset failed. Link may be expired.', 'error');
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
          Create new password
        </h1>
        <p style={{ fontSize: '0.8375rem', color: 'var(--text-secondary)' }}>
          Please choose a strong, unique password for your account
        </p>
      </div>

      <div style={{ width: '100%', maxWidth: '420px', position: 'relative', zIndex: 1 }}>
        <div className="p-4 sm:p-7" style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          borderRadius: '14px',
          boxShadow: 'var(--shadow-card)',
        }}>
          {!token ? (
            <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{
                padding: '0.75rem', borderRadius: '9px',
                background: 'var(--danger-bg)', border: '1px solid var(--danger-border)',
                display: 'flex', alignItems: 'center', gap: '0.625rem', color: 'var(--danger)'
              }}>
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span style={{ fontSize: '0.8125rem', textAlign: 'left' }}>
                  Missing or invalid reset token. Please check your reset email link.
                </span>
              </div>
              <Link to="/forgot-password" className="btn btn-primary" style={{ justifyContent: 'center' }}>
                Request New Reset Link
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.125rem' }}>
              {/* New Password */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.375rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  New Password
                </label>
                <div style={{ position: 'relative' }}>
                  <Lock size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                  <input
                    id="newPassword" name="newPassword" type="password" required
                    value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input-field"
                    style={{ paddingLeft: '2.25rem' }}
                  />
                </div>
              </div>

              {/* Password criteria checklist */}
              <div style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                padding: '0.625rem 0.75rem',
                fontSize: '0.72rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.3rem',
                color: 'var(--text-muted)'
              }}>
                <span style={{ fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.1rem' }}>Password Requirements:</span>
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
                  {hasSpecial ? <Check size={12} /> : <X size={12} />} At least 1 special character (!@#$%^&*...)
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
                {submitting ? <span className="spinner-sm" /> : <><span>Update Password</span><ShieldCheck size={15} /></>}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
