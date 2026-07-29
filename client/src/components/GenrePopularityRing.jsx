import React, { useState, useEffect } from 'react';
import { apiGet } from '../utils/api.js';
import { Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS, ArcElement, Tooltip, Legend
} from 'chart.js';
import { PieChart } from 'lucide-react';

// Register chart elements once (safe to call multiple times)
ChartJS.register(ArcElement, Tooltip, Legend);

/**
 * GenrePopularityRing — Genre Popularity Doughnut Chart
 *
 * Logic (viva-ready explanation):
 *  - Queries all borrows + wishlist entries site-wide.
 *  - Groups them by the book's category/genre name.
 *  - Counts how many total interactions (borrows + wishlists) each genre has.
 *  - Displays the result as a Doughnut (ring) chart so the relative share of
 *    each genre's popularity is easy to see at a glance.
 *
 * Visible to: ALL roles (student, teacher, librarian, admin)
 */

// Vibrant palette tuned to the app's purple/teal/rose colour scheme
const PALETTE = [
  'rgba(108,  93, 211, 0.80)', // accent purple
  'rgba( 16, 185, 129, 0.80)', // emerald
  'rgba(251, 146,  60, 0.80)', // orange
  'rgba(236,  72, 153, 0.80)', // pink
  'rgba( 56, 189, 248, 0.80)', // sky
  'rgba(167, 139, 250, 0.80)', // violet light
  'rgba(245, 158,  11, 0.80)', // amber
  'rgba( 52, 211, 153, 0.80)', // teal
];

const BORDER_PALETTE = [
  'rgb(108,  93, 211)',
  'rgb( 16, 185, 129)',
  'rgb(251, 146,  60)',
  'rgb(236,  72, 153)',
  'rgb( 56, 189, 248)',
  'rgb(167, 139, 250)',
  'rgb(245, 158,  11)',
  'rgb( 52, 211, 153)',
];

const GenrePopularityRing = () => {
  const [genreData, setGenreData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const fetch = async () => {
      try {
        const data = await apiGet('/genre-stats');
        if (!cancelled) setGenreData(data || []);
      } catch {
        if (!cancelled) setGenreData([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetch();
    return () => { cancelled = true; };
  }, []);

  const totalInteractions = genreData.reduce((s, g) => s + g.count, 0);

  const chartData = {
    labels: genreData.map(g => g.genre),
    datasets: [{
      data: genreData.map(g => g.count),
      backgroundColor: genreData.map((_, i) => PALETTE[i % PALETTE.length]),
      borderColor: genreData.map((_, i) => BORDER_PALETTE[i % BORDER_PALETTE.length]),
      borderWidth: 2,
      hoverOffset: 6,
    }],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '74%', // Wider inner cutout ensures center label never overlaps doughnut ring stroke
    plugins: {
      legend: {
        display: false, // Custom HTML legend handles display cleanly without layout collision
      },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const pct = totalInteractions > 0
              ? ((ctx.parsed / totalInteractions) * 100).toFixed(1)
              : '0';
            return ` ${ctx.label}: ${ctx.parsed} interactions (${pct}%)`;
          },
        },
      },
    },
  };

  return (
    <div style={{
      background: 'var(--bg-surface)',
      border: '1px solid var(--border)',
      borderRadius: '14px',
      overflow: 'hidden',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '0.5rem',
        padding: '0.875rem 1.125rem',
        borderBottom: '1px solid var(--border)',
        background: 'linear-gradient(90deg, rgba(16,185,129,0.07) 0%, transparent 100%)',
      }}>
        <div style={{
          width: '28px', height: '28px', borderRadius: '8px',
          background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <PieChart size={13} style={{ color: 'var(--success)' }} />
        </div>
        <div>
          <h2 style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2 }}>
            Genre Popularity
          </h2>
          <p style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: '1px' }}>
            Borrows + wishlist entries across all genres
          </p>
        </div>
        {!loading && totalInteractions > 0 && (
          <span style={{
            marginLeft: 'auto', fontSize: '0.65rem', fontWeight: 700,
            padding: '2px 8px', borderRadius: '6px',
            background: 'rgba(16,185,129,0.08)', color: 'var(--success)',
            border: '1px solid rgba(16,185,129,0.15)',
          }}>
            {totalInteractions} total
          </span>
        )}
      </div>

      {/* Chart area */}
      <div style={{ padding: '1rem 1.125rem 1.25rem' }}>
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '160px' }}>
            <div className="spinner" />
          </div>
        ) : genreData.length === 0 ? (
          <div style={{
            height: '160px', display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
          }}>
            <PieChart size={32} style={{ color: 'var(--text-muted)', opacity: 0.4 }} />
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              No genre data yet. Borrow some books!
            </p>
          </div>
        ) : (
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            gap: '1.25rem', flexWrap: 'wrap',
          }}>
            {/* Doughnut Wrapper */}
            <div style={{
              position: 'relative', width: '150px', height: '150px',
              flex: '0 0 150px', display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Doughnut data={chartData} options={chartOptions} />
              {/* Perfectly centered inner cutout label */}
              <div style={{
                position: 'absolute', inset: 0,
                display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center',
                pointerEvents: 'none', textAlign: 'center', zIndex: 2,
                padding: '0 8px',
              }}>
                <span style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-primary)', lineHeight: 1 }}>
                  {genreData.length}
                </span>
                <span style={{
                  fontSize: '0.6rem', color: 'var(--text-muted)', fontWeight: 700,
                  textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '2px',
                  whiteSpace: 'nowrap',
                }}>
                  {genreData.length === 1 ? 'GENRE' : 'GENRES'}
                </span>
              </div>
            </div>

            {/* Responsive Legend List (No Truncation) */}
            <div style={{
              flex: '1 1 200px', minWidth: '180px',
              display: 'flex', flexDirection: 'column', gap: '0.5rem',
              maxHeight: '200px', overflowY: 'auto', paddingRight: '4px',
            }}>
              {genreData.map((g, i) => {
                const pct = totalInteractions > 0 ? ((g.count / totalInteractions) * 100).toFixed(0) : '0';
                return (
                  <div key={g.genre} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0, flex: 1 }}>
                      <span style={{
                        width: '9px', height: '9px', borderRadius: '3px', flexShrink: 0,
                        background: PALETTE[i % PALETTE.length],
                      }} />
                      <span style={{
                        fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)',
                        lineHeight: 1.3, wordBreak: 'break-word',
                      }}>
                        {g.genre}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                        ({g.count})
                      </span>
                      <span style={{
                        fontSize: '0.65rem', fontWeight: 800, padding: '1px 6px', borderRadius: '4px',
                        background: 'var(--bg-hover)', color: 'var(--text-primary)', border: '1px solid var(--border)'
                      }}>
                        {pct}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GenrePopularityRing;
