import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { CreditCard, Download, Printer, QrCode, User, Hash } from 'lucide-react';
import QRCode from 'qrcode';

const LibraryCard = () => {
  const { user } = useAuth();
  const canvasRef = useRef(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [cardId] = useState(() => {
    const storedId = localStorage.getItem(`lib_card_id_${user?.id}`);
    if (storedId) return storedId;
    const newId = user?.id
      ? `SMLIB-${String(user.id).padStart(6, '0')}`
      : `SMLIB-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    if (user?.id) localStorage.setItem(`lib_card_id_${user.id}`, newId);
    return newId;
  });

  useEffect(() => {
    if (!user) return;
    const qrPayload = JSON.stringify({
      id: user.id, name: user.name, email: user.email,
      role: user.role, cardId, issued: new Date().toISOString().split('T')[0]
    });
    QRCode.toDataURL(qrPayload, {
      width: 200, margin: 2,
      color: { dark: 'var(--text-primary)', light: 'var(--bg-surface)' }
    }).then(setQrDataUrl).catch(console.error);
  }, [user, cardId]);

  if (!user) return null;

  const handlePrint = () => window.print();
  const joinYear = new Date(user.created_at || Date.now()).getFullYear();
  const expiryYear = joinYear + 4;

  const ROLE_GRAD = {
    student:   'linear-gradient(135deg, var(--accent) 0%, var(--accent-hover) 50%, var(--bg-base) 100%)',
    teacher:   'linear-gradient(135deg, var(--success) 0%, var(--success-border) 50%, var(--success-bg) 100%)',
    librarian: 'linear-gradient(135deg, var(--warning) 0%, var(--warning-border) 50%, var(--warning-bg) 100%)',
    admin:     'linear-gradient(135deg, var(--violet) 0%, var(--violet-border) 50%, var(--violet-bg) 100%)',
  };
  const cardGradient = ROLE_GRAD[user.role] || ROLE_GRAD.student;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CreditCard size={22} style={{ color: 'var(--accent)' }} />
          Digital Library Card
        </h1>
        <p className="page-subtitle">Your personal smart library identification card with QR code for in-campus access.</p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'row', gap: '2rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {/* The Card (Printable) */}
        <div id="library-card-print" className="w-full max-w-[380px] flex-shrink-0 mx-auto sm:mx-0">
          <div style={{
            position: 'relative',
            width: '100%',
            height: '220px',
            borderRadius: '18px',
            background: cardGradient,
            boxShadow: 'var(--shadow-modal)',
            overflow: 'hidden',
            userSelect: 'none',
            fontFamily: "'Inter', sans-serif",
          }}>
            {/* Decorative circles */}
            <div style={{ position: 'absolute', top: '-40px', right: '-40px', width: '200px', height: '200px', borderRadius: '50%', background: 'rgba(255,255,255,0.08)', pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', bottom: '-60px', left: '-30px', width: '180px', height: '180px', borderRadius: '50%', background: 'rgba(255,255,255,0.05)', pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', top: '16px', right: '16px', width: '80px', height: '80px', borderRadius: '50%', background: 'rgba(255,255,255,0.08)', pointerEvents: 'none' }} />

            {/* Content */}
            <div style={{ position: 'absolute', inset: 0, padding: '1.25rem 1.375rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              {/* Top row */}
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div>
                  <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '9px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.2em' }}>Smart Library</p>
                  <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '9px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.2em' }}>Smart Library</p>
                  <p style={{ color: 'var(--bg-surface)', fontWeight: 900, fontSize: '13px', letterSpacing: '0.04em', lineHeight: 1.2 }}>College Management System</p>
                  <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '8px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.15em', marginTop: '2px' }}>
                    {user.role} Identification Card
                  </p>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(8px)', borderRadius: '10px', padding: '7px' }}>
                  <QrCode size={20} style={{ color: 'var(--bg-surface)' }} />
                </div>
              </div>

              {/* Bottom row */}
              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '8px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.15em', marginBottom: '2px' }}>Card Holder</p>
                  <p style={{ color: 'var(--bg-surface)', fontWeight: 900, fontSize: '17px', lineHeight: 1.15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.name}</p>
                  <p style={{ color: 'rgba(255,255,255,0.65)', fontSize: '9px', fontWeight: 600, marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.email}</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '10px' }}>
                    {[
                      { lbl: 'Card ID', val: cardId },
                      { lbl: 'Valid Until', val: String(expiryYear) },
                      { lbl: 'Role', val: user.role.toUpperCase() },
                    ].map(({ lbl, val }, i) => (
                      <React.Fragment key={lbl}>
                        {i > 0 && <div style={{ width: '1px', height: '22px', background: 'rgba(255,255,255,0.25)' }} />}
                        <div>
                          <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '7px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.12em' }}>{lbl}</p>
                          <p style={{ color: 'var(--bg-surface)', fontWeight: 900, fontSize: '9px', letterSpacing: '0.06em' }}>{val}</p>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                {qrDataUrl && (
                  <div style={{ marginLeft: '1rem', background: 'var(--bg-surface)', padding: '5px', borderRadius: '10px', boxShadow: '0 4px 12px rgba(0,0,0,0.3)', flexShrink: 0 }}>
                    <img src={qrDataUrl} alt="Library Card QR Code" style={{ width: '64px', height: '64px', borderRadius: '6px' }} />
                  </div>
                )}
              </div>
            </div>

            {/* Bottom stripe */}
            <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '3px', background: 'rgba(255,255,255,0.3)' }} />
          </div>
          <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'center', marginTop: '0.5rem' }}>
            This card is digitally verified and bound to your account.
          </p>
        </div>

        {/* Info panel */}
        <div style={{ flex: 1, minWidth: '260px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Details card */}
          <div className="card" style={{ padding: '1.25rem' }}>
            <h3 style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.875rem' }}>
              <User size={14} style={{ color: 'var(--accent)' }} /> Card Details
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.875rem' }}>
              {[
                { label: 'Full Name', value: user.name },
                { label: 'Role', value: user.role, badge: true },
                { label: 'Card ID', value: cardId, mono: true },
                { label: 'Valid Until', value: `Dec 31, ${expiryYear}` },
                { label: 'Registered Email', value: user.email, span2: true },
              ].map(({ label, value, badge, mono, span2 }) => (
                <div key={label} style={{ gridColumn: span2 ? '1 / -1' : undefined }}>
                  <p style={{ fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>{label}</p>
                  {badge ? (
                    <span className="badge badge-indigo">{value}</span>
                  ) : (
                    <p style={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--text-primary)', fontFamily: mono ? 'monospace' : undefined }}>{value}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* QR info */}
          <div style={{ padding: '0.875rem', borderRadius: '10px', background: 'var(--accent-glow)', border: '1px solid var(--border-md)' }}>
            <p style={{ fontWeight: 700, fontSize: '0.75rem', color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.4rem' }}>
              <Hash size={12} /> About Your QR Code
            </p>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              Your QR code encodes your unique library identity — name, email, role, and card ID. Librarians can scan it at the circulation desk.
            </p>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button onClick={handlePrint} className="btn btn-primary">
              <Printer size={14} /> Print Card
            </button>
            {qrDataUrl && (
              <a href={qrDataUrl} download={`library-card-${cardId}.png`} className="btn btn-ghost">
                <Download size={14} /> Download QR
              </a>
            )}
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          body > * { display: none !important; }
          #library-card-print { display: block !important; position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); }
        }
      `}</style>
    </div>
  );
};

export default LibraryCard;
