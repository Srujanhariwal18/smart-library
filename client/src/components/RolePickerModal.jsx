import React, { useState, useContext } from 'react';
import { Shield, BookMarked, ChevronRight, Sparkles } from 'lucide-react';
import { AuthContext } from '../context/AuthContext.jsx';

/**
 * RolePickerModal
 * Shown to srujanhariwal464@gmail.com after Clerk authentication
 * so they can choose between Admin and Librarian before entering the app.
 */
const RolePickerModal = () => {
  // Use context directly (not the hook) so we can safely handle null during
  // provider initialization / HMR reloads without throwing.
  const ctx = useContext(AuthContext);
  const [selected, setSelected]   = useState(null);
  const [confirming, setConfirming] = useState(false);

  // Not mounted inside provider yet, or role pick not needed
  if (!ctx || !ctx.pendingRolePick || !ctx.pendingClerkData) return null;

  const { pendingClerkData, confirmRolePick } = ctx;

  const roles = [
    {
      key: 'admin',
      label: 'Administrator',
      tagline: 'Full system access',
      description: 'Manage users, view reports, configure the library system, and oversee all operations.',
      icon: Shield,
      accentColor: 'var(--warning)',
      accentBg: 'var(--warning-bg)',
      accentBorder: 'var(--warning-border)',
    },
    {
      key: 'librarian',
      label: 'Librarian',
      tagline: 'Library operations',
      description: 'Issue books, manage reservations, add new titles, and maintain the library catalog.',
      icon: BookMarked,
      accentColor: 'var(--success)',
      accentBg: 'var(--success-bg)',
      accentBorder: 'var(--success-border)',
    },
  ];

  const handleConfirm = async () => {
    if (!selected) return;
    setConfirming(true);
    await confirmRolePick(selected);
    setConfirming(false);
  };

  const selectedRole = roles.find(r => r.key === selected);

  return (
    <div className="modal-overlay" style={{ zIndex: 9999 }}>
      {/* Ambient glows */}
      <div style={{ position: 'absolute', top: '20%', left: '20%', width: '400px', height: '400px', borderRadius: '50%', background: 'radial-gradient(circle, var(--warning-bg) 0%, transparent 70%)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', bottom: '20%', right: '20%', width: '400px', height: '400px', borderRadius: '50%', background: 'radial-gradient(circle, var(--success-bg) 0%, transparent 70%)', pointerEvents: 'none' }} />

      <div className="modal-card" style={{ maxWidth: '520px', position: 'relative', overflow: 'hidden' }}>
        {/* Top gradient strip */}
        <div style={{ height: '3px', background: 'linear-gradient(90deg, var(--warning), var(--accent), var(--success))' }} />

        <div style={{ padding: '2rem' }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <div style={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              width: '52px', height: '52px', borderRadius: '14px',
              background: 'var(--accent-glow)', border: '1px solid var(--border-md)',
              marginBottom: '1rem',
            }}>
              <Sparkles size={24} style={{ color: 'var(--accent)' }} />
            </div>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.5rem', letterSpacing: '-0.02em' }}>
              Welcome, {pendingClerkData.name}!
            </h2>
            <p style={{ fontSize: '0.8375rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              Your account{' '}
              <span style={{ color: 'var(--accent)', fontWeight: 600 }}>{pendingClerkData.email}</span>
              {' '}has elevated access.
              <br />Choose the role you want to continue with.
            </p>
          </div>

          {/* Role Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.875rem', marginBottom: '1.5rem' }}>
            {roles.map((r) => {
              const Icon = r.icon;
              const isSelected = selected === r.key;
              return (
                <button
                  key={r.key}
                  onClick={() => setSelected(r.key)}
                  style={{
                    position: 'relative',
                    textAlign: 'left',
                    padding: '1.125rem',
                    borderRadius: '12px',
                    background: isSelected ? r.accentBg : 'rgba(108,93,211,0.02)',
                    border: `1px solid ${isSelected ? r.accentBorder : 'var(--border-md)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    boxShadow: isSelected ? `0 0 0 1px ${r.accentBorder}, 0 4px 16px ${r.accentBg}` : 'none',
                    transform: isSelected ? 'scale(1.01)' : 'scale(1)',
                  }}
                  onMouseEnter={e => {
                    if (!isSelected) {
                      e.currentTarget.style.background = 'var(--bg-hover)';
                      e.currentTarget.style.borderColor = 'var(--border-strong)';
                    }
                  }}
                  onMouseLeave={e => {
                    if (!isSelected) {
                      e.currentTarget.style.background = 'rgba(108,93,211,0.02)';
                      e.currentTarget.style.borderColor = 'var(--border-md)';
                    }
                  }}
                >
                  {isSelected && (
                    <div style={{
                      position: 'absolute', top: '0.6rem', right: '0.6rem',
                      width: '18px', height: '18px', borderRadius: '50%',
                      background: r.accentBg, border: `1px solid ${r.accentBorder}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <svg width="10" height="10" viewBox="0 0 20 20" fill={r.accentColor}>
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                  )}

                  <div style={{
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    width: '36px', height: '36px', borderRadius: '10px',
                    background: r.accentBg, border: `1px solid ${r.accentBorder}`,
                    marginBottom: '0.75rem',
                  }}>
                    <Icon size={17} style={{ color: r.accentColor }} />
                  </div>

                  <div style={{ marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text-primary)' }}>{r.label}</span>
                    <span style={{
                      fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em',
                      padding: '1px 6px', borderRadius: '9999px',
                      background: r.accentBg, color: r.accentColor, border: `1px solid ${r.accentBorder}`,
                    }}>
                      {r.tagline}
                    </span>
                  </div>

                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>{r.description}</p>
                </button>
              );
            })}
          </div>

          {/* Confirm Button */}
          <button
            onClick={handleConfirm}
            disabled={!selected || confirming}
            style={{
              width: '100%',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
              padding: '0.75rem 1rem',
              borderRadius: '10px',
              fontWeight: 700, fontSize: '0.875rem',
              cursor: selected && !confirming ? 'pointer' : 'not-allowed',
              border: 'none',
              transition: 'all 0.15s ease',
              background: selected ? 'var(--accent)' : 'var(--bg-hover)',
              color: selected ? 'var(--bg-surface)' : 'var(--text-muted)',
              boxShadow: selected ? '0 4px 12px var(--accent-glow)' : 'none',
              opacity: confirming ? 0.7 : 1,
            }}
          >
            {confirming ? (
              <span className="spinner-sm" />
            ) : (
              <>
                <span>{selected ? `Continue as ${selectedRole?.label}` : 'Select a role to continue'}</span>
                {selected && <ChevronRight size={16} />}
              </>
            )}
          </button>

          <p style={{ textAlign: 'center', fontSize: '0.6875rem', color: 'var(--text-muted)', marginTop: '1rem' }}>
            This choice is permanently saved to your account.
          </p>
        </div>
      </div>
    </div>
  );
};

export default RolePickerModal;
