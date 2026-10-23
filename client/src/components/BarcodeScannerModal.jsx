import React, { useEffect, useRef, useState } from 'react';
import { X, ScanLine, AlertCircle, Camera } from 'lucide-react';

let BrowserMultiFormatReader;

const BarcodeScannerModal = ({ onScan, onClose }) => {
  const videoRef = useRef(null);
  const readerRef = useRef(null);
  const [error, setError] = useState('');
  const [scanning, setScanning] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const initScanner = async () => {
      try {
        // Lazy import to avoid SSR / bundle issues
        const zxing = await import('@zxing/browser');
        BrowserMultiFormatReader = zxing.BrowserMultiFormatReader;

        if (cancelled) return;

        const codeReader = new BrowserMultiFormatReader();
        readerRef.current = codeReader;

        const devices = await BrowserMultiFormatReader.listVideoInputDevices();
        if (devices.length === 0) {
          setError('No camera found on this device.');
          setLoading(false);
          return;
        }

        setLoading(false);
        setScanning(true);

        const selectedDeviceId = devices[devices.length - 1]?.deviceId;

        codeReader.decodeFromVideoDevice(selectedDeviceId, videoRef.current, (result, err) => {
          if (result) {
            const text = result.getText();
            onScan(text);
            onClose();
          }
        });
      } catch (err) {
        if (!cancelled) {
          console.error('Barcode scanner error:', err);
          setError('Failed to access camera. Please check permissions.');
          setLoading(false);
        }
      }
    };

    initScanner();

    return () => {
      cancelled = true;
      if (readerRef.current) {
        try { readerRef.current.reset(); } catch (_) {
          // ignore reader reset error during unmount
        }
      }
    };
  }, []);

  return (
    <div className="modal-overlay">
      <div className="modal-card w-full max-w-[380px] mx-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '1rem 1.25rem',
          borderBottom: '1px solid var(--border)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div style={{
              width: '32px', height: '32px', borderRadius: '8px',
              background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <ScanLine size={16} style={{ color: 'var(--accent)' }} />
            </div>
            <div>
              <h3 style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text-primary)' }}>ISBN Barcode Scanner</h3>
              <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Point camera at barcode to auto-fill</p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              width: '28px', height: '28px', borderRadius: '7px',
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center',
              transition: 'all 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text-muted)'; }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Camera view */}
        <div style={{ padding: '1rem 1.25rem' }}>
          <div style={{
            position: 'relative',
            borderRadius: '12px',
            overflow: 'hidden',
            background: 'var(--text-primary)',
            aspectRatio: '16/9',
            marginBottom: '1rem',
            border: '1px solid var(--border-md)',
          }}>
            {loading && (
              <div style={{
                position: 'absolute', inset: 0,
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContents: 'center',
                gap: '0.75rem', background: 'var(--bg-base)',
              }}>
                <div className="spinner" />
                <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Starting camera…</p>
              </div>
            )}

            {error && (
              <div style={{
                position: 'absolute', inset: 0,
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                gap: '0.5rem', padding: '1.5rem', background: 'var(--bg-base)', textAlign: 'center',
              }}>
                <AlertCircle size={28} style={{ color: 'var(--danger)' }} />
                <p style={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--text-primary)' }}>{error}</p>
                <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Try granting camera access in browser settings.</p>
              </div>
            )}

            <video
              ref={videoRef}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: loading || error ? 'none' : 'block' }}
            />

            {/* Scanner overlay */}
            {scanning && !error && (
              <div style={{
                position: 'absolute', inset: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                pointerEvents: 'none',
              }}>
                <div style={{ position: 'relative', width: '180px', height: '80px' }}>
                  {/* Corner brackets */}
                  {[
                    { top: 0, left: 0, borderTop: true, borderLeft: true },
                    { top: 0, right: 0, borderTop: true, borderRight: true },
                    { bottom: 0, left: 0, borderBottom: true, borderLeft: true },
                    { bottom: 0, right: 0, borderBottom: true, borderRight: true },
                  ].map((corner, i) => (
                    <div key={i} style={{
                      position: 'absolute',
                      width: '16px', height: '16px',
                      ...corner,
                      borderTopWidth: corner.borderTop ? '2px' : 0,
                      borderBottomWidth: corner.borderBottom ? '2px' : 0,
                      borderLeftWidth: corner.borderLeft ? '2px' : 0,
                      borderRightWidth: corner.borderRight ? '2px' : 0,
                      borderStyle: 'solid',
                      borderColor: 'var(--accent)',
                      borderRadius: corner.borderTop && corner.borderLeft ? '4px 0 0 0'
                        : corner.borderTop && corner.borderRight ? '0 4px 0 0'
                        : corner.borderBottom && corner.borderLeft ? '0 0 0 4px'
                        : '0 0 4px 0',
                    }} />
                  ))}
                  {/* Scan line */}
                  <div style={{
                    position: 'absolute', left: '4px', right: '4px', top: '50%',
                    height: '1.5px', background: 'var(--accent)',
                    boxShadow: '0 0 8px var(--accent-glow)',
                    animation: 'pulseRing 1.5s ease-in-out infinite',
                  }} />
                </div>
              </div>
            )}
          </div>

          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center', marginBottom: '1rem' }}>
            Hold the ISBN barcode steady within the frame. Scan happens automatically.
          </p>

          <button
            onClick={onClose}
            className="btn btn-ghost"
            style={{ width: '100%', justifyContent: 'center' }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default BarcodeScannerModal;
