import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { CreditCard, Download, Printer, QrCode, User, Hash, CheckCircle2 } from 'lucide-react';
import QRCode from 'qrcode';

const LibraryCard = () => {
  const { user } = useAuth();
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [downloading, setDownloading] = useState(false);
  const cardRef = useRef(null);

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
      cardId,
      name: user.name,
      email: user.email,
      role: user.role,
      issued: new Date().toISOString().split('T')[0]
    });

    // FIX 1: Pass valid hex color values (dark & light) to qrcode library.
    // Passing CSS variables like 'var(--text-primary)' caused qrcode to throw an error,
    // which prevented qrDataUrl from generating and left the QR area blank.
    QRCode.toDataURL(qrPayload, {
      width: 250,
      margin: 1,
      color: {
        dark: '#1e1b4b',
        light: '#ffffff'
      }
    })
      .then(setQrDataUrl)
      .catch((err) => console.error('QR code generation failed:', err));
  }, [user, cardId]);

  if (!user) return null;

  const joinYear = user.created_at ? new Date(user.created_at).getFullYear() : 2026;
  const expiryYear = joinYear + 4;

  const ROLE_GRADIENTS = {
    student:   { bg: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 50%, #1e1b4b 100%)', stop1: '#4f46e5', stop2: '#1e1b4b' },
    teacher:   { bg: 'linear-gradient(135deg, #10b981 0%, #047857 50%, #064e3b 100%)', stop1: '#10b981', stop2: '#064e3b' },
    librarian: { bg: 'linear-gradient(135deg, #f59e0b 0%, #d97706 50%, #78350f 100%)', stop1: '#f59e0b', stop2: '#78350f' },
    admin:     { bg: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 50%, #4c1d95 100%)', stop1: '#8b5cf6', stop2: '#4c1d95' },
  };

  const currentGrad = ROLE_GRADIENTS[user.role] || ROLE_GRADIENTS.student;

  const handlePrint = () => {
    window.print();
  };

  // FIX 3: Native Canvas export for downloading crisp 2x resolution Digital Card PNG image
  const handleDownloadCardImage = async () => {
    if (downloading) return;
    setDownloading(true);

    try {
      const canvas = document.createElement('canvas');
      const scale = 2; // 2x crisp retina resolution
      const width = 380 * scale;
      const height = 220 * scale;
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');

      // Rounded rectangle path helper
      const roundRect = (x, y, w, h, r) => {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
      };

      // Draw card background gradient
      roundRect(0, 0, width, height, 18 * scale);
      ctx.clip();

      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, currentGrad.stop1);
      grad.addColorStop(1, currentGrad.stop2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Decorative circles
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      ctx.arc(width - 20 * scale, -20 * scale, 100 * scale, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.beginPath();
      ctx.arc(-20 * scale, height + 20 * scale, 90 * scale, 0, Math.PI * 2);
      ctx.fill();

      // Header Text
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.font = '800 18px Inter, sans-serif';
      ctx.fillText('SMART LIBRARY', 24 * scale, 34 * scale);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 24px Inter, sans-serif';
      ctx.fillText('College Management System', 24 * scale, 58 * scale);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.font = '700 16px Inter, sans-serif';
      ctx.fillText(`${user.role.toUpperCase()} IDENTIFICATION CARD`, 24 * scale, 78 * scale);

      // Card Holder Details
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.font = '800 14px Inter, sans-serif';
      ctx.fillText('CARD HOLDER', 24 * scale, 126 * scale);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 32px Inter, sans-serif';
      ctx.fillText(user.name, 24 * scale, 156 * scale);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.font = '600 18px Inter, sans-serif';
      ctx.fillText(user.email, 24 * scale, 178 * scale);

      // Meta Footer (Card ID, Expiry, Role)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.font = '800 12px Inter, sans-serif';
      ctx.fillText('CARD ID', 24 * scale, 202 * scale);
      ctx.fillText('VALID UNTIL', 120 * scale, 202 * scale);
      ctx.fillText('ROLE', 210 * scale, 202 * scale);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 16px monospace';
      ctx.fillText(cardId, 24 * scale, 215 * scale);
      ctx.fillText(String(expiryYear), 120 * scale, 215 * scale);
      ctx.fillText(user.role.toUpperCase(), 210 * scale, 215 * scale);

      // Draw QR Code onto canvas if available
      if (qrDataUrl) {
        const qrImg = new Image();
        qrImg.crossOrigin = 'anonymous';
        await new Promise((resolve, reject) => {
          qrImg.onload = resolve;
          qrImg.onerror = reject;
          qrImg.src = qrDataUrl;
        });

        const qrSize = 68 * scale;
        const qrX = width - qrSize - 20 * scale;
        const qrY = height - qrSize - 20 * scale;

        // White background box for QR code
        ctx.fillStyle = '#ffffff';
        roundRect(qrX - 4 * scale, qrY - 4 * scale, qrSize + 8 * scale, qrSize + 8 * scale, 8 * scale);
        ctx.fill();

        ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
      }

      // Download triggered PNG file
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `digital-library-card-${cardId}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      console.error('Card export failed:', err);
    } finally {
      setDownloading(false);
    }
  };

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
        {/* Printable Library Card Container */}
        <div id="library-card-print-container" className="w-full max-w-[380px] flex-shrink-0 mx-auto sm:mx-0">
          <div
            id="library-card-inner"
            ref={cardRef}
            style={{
              position: 'relative',
              width: '100%',
              height: '220px',
              borderRadius: '18px',
              background: currentGrad.bg,
              boxShadow: '0 12px 32px rgba(0,0,0,0.25)',
              overflow: 'hidden',
              userSelect: 'none',
              fontFamily: "'Inter', sans-serif",
            }}
          >
            {/* Decorative overlay graphics */}
            <div style={{ position: 'absolute', top: '-40px', right: '-40px', width: '200px', height: '200px', borderRadius: '50%', background: 'rgba(255,255,255,0.08)', pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', bottom: '-60px', left: '-30px', width: '180px', height: '180px', borderRadius: '50%', background: 'rgba(255,255,255,0.05)', pointerEvents: 'none' }} />

            {/* Card Content */}
            <div style={{ position: 'absolute', inset: 0, padding: '1.25rem 1.375rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              {/* Top row */}
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div>
                  <p style={{ color: 'rgba(255,255,255,0.65)', fontSize: '9px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.2em' }}>Smart Library</p>
                  <p style={{ color: '#ffffff', fontWeight: 900, fontSize: '13px', letterSpacing: '0.04em', lineHeight: 1.2 }}>College Management System</p>
                  <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '8px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.15em', marginTop: '2px' }}>
                    {user.role} Identification Card
                  </p>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(8px)', borderRadius: '10px', padding: '6px' }}>
                  <QrCode size={18} style={{ color: '#ffffff' }} />
                </div>
              </div>

              {/* Bottom row */}
              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ color: 'rgba(255,255,255,0.55)', fontSize: '8px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.15em', marginBottom: '2px' }}>Card Holder</p>
                  <p style={{ color: '#ffffff', fontWeight: 900, fontSize: '17px', lineHeight: 1.15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.name}</p>
                  <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: '9px', fontWeight: 600, marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.email}</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '10px' }}>
                    {[
                      { lbl: 'Card ID', val: cardId },
                      { lbl: 'Valid Until', val: String(expiryYear) },
                      { lbl: 'Role', val: user.role.toUpperCase() },
                    ].map(({ lbl, val }, i) => (
                      <React.Fragment key={lbl}>
                        {i > 0 && <div style={{ width: '1px', height: '22px', background: 'rgba(255,255,255,0.25)' }} />}
                        <div>
                          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '7px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.12em' }}>{lbl}</p>
                          <p style={{ color: '#ffffff', fontWeight: 900, fontSize: '9px', letterSpacing: '0.06em' }}>{val}</p>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                {/* FIX 2: Render live generated QR code Data URL image inside white badge */}
                {qrDataUrl ? (
                  <div style={{ marginLeft: '0.75rem', background: '#ffffff', padding: '4px', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.3)', flexShrink: 0 }}>
                    <img id="library-card-qr-img" src={qrDataUrl} alt="Library Card QR Code" style={{ width: '64px', height: '64px', borderRadius: '4px', display: 'block' }} />
                  </div>
                ) : (
                  <div style={{ marginLeft: '0.75rem', width: '72px', height: '72px', background: 'rgba(255,255,255,0.2)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <span className="spinner-sm" />
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Accent Line */}
            <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '3px', background: 'rgba(255,255,255,0.35)' }} />
          </div>

          <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'center', marginTop: '0.625rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem' }}>
            <CheckCircle2 size={12} style={{ color: 'var(--success)' }} /> Digitally verified identity card
          </p>
        </div>

        {/* Details & Actions Panel */}
        <div style={{ flex: 1, minWidth: '260px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Card Details */}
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

          {/* QR Code Scannability info */}
          <div style={{ padding: '0.875rem', borderRadius: '10px', background: 'var(--accent-glow)', border: '1px solid var(--border-md)' }}>
            <p style={{ fontWeight: 700, fontSize: '0.75rem', color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.4rem' }}>
              <Hash size={12} /> Encoded Security Payload
            </p>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              Your QR code encodes your identity payload (Card ID, Name, Email, Role, Issued Date). Present it to library staff or automated check-in scanners.
            </p>
          </div>

          {/* Export Action Buttons */}
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button onClick={handlePrint} className="btn btn-primary">
              <Printer size={14} /> Print Card / Save PDF
            </button>

            <button onClick={handleDownloadCardImage} disabled={downloading} className="btn btn-ghost">
              <Download size={14} /> {downloading ? 'Exporting…' : 'Download Digital Card (PNG)'}
            </button>

            {qrDataUrl && (
              <a href={qrDataUrl} download={`qr-code-${cardId}.png`} className="btn btn-ghost" style={{ fontSize: '0.75rem' }}>
                <Download size={13} /> QR Only
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Print Specific CSS Rules */}
      <style>{`
        @media print {
          /* Hide non-printable app components */
          nav, header, sidebar, .sidebar, .navbar, button, .page-title, .page-subtitle, .card, .btn {
            display: none !important;
          }

          body, html, #root {
            background: #ffffff !important;
            color: #000000 !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            height: 100% !important;
          }

          /* Display printable card container centered on printed page */
          #library-card-print-container {
            display: block !important;
            position: fixed !important;
            top: 40% !important;
            left: 50% !important;
            transform: translate(-50%, -40%) !important;
            width: 380px !important;
            margin: 0 auto !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            color-adjust: exact !important;
          }

          #library-card-inner {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            color-adjust: exact !important;
            box-shadow: none !important;
            border: 1px solid #d1d5db !important;
          }

          #library-card-qr-img {
            display: block !important;
            visibility: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>
    </div>
  );
};

export default LibraryCard;

