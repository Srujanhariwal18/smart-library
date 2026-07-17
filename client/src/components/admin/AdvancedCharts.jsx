import React, { useEffect, useRef } from 'react';
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement,
  LineElement, PointElement, Title, Tooltip, Legend, Filler
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
import { TrendingUp, BookMarked, Clock } from 'lucide-react';

ChartJS.register(
  CategoryScale, LinearScale, BarElement,
  LineElement, PointElement, Title, Tooltip, Legend, Filler
);

// ─── Monthly Borrow Trend (Line Chart) ─────────────────────────────────────
const MonthlyBorrowTrend = ({ data }) => {
  const chartData = {
    labels: data.map(d => d.month),
    datasets: [
      {
        label: 'Borrows',
        data: data.map(d => d.count),
        borderColor: '#6C5DD3',
        backgroundColor: 'rgba(108, 93, 211, 0.05)',
        fill: true,
        tension: 0.4,
        borderWidth: 2,
        pointBackgroundColor: '#6C5DD3',
        pointRadius: 4,
        pointHoverRadius: 6,
      }
    ]
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: { mode: 'index', intersect: false }
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: { color: 'rgba(30, 30, 45, 0.5)', stepSize: 1 },
        grid: { color: 'rgba(108, 93, 211, 0.08)' }
      },
      x: {
        ticks: { color: 'rgba(30, 30, 45, 0.5)' },
        grid: { display: false }
      }
    }
  };

  return (
    <div className="card" style={{ padding: '1.25rem', gridColumn: 'span 2' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
        <TrendingUp size={15} style={{ color: 'var(--accent)' }} />
        <h3 style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Monthly Borrow Trend (Last 12 Months)
        </h3>
      </div>
      <div style={{ height: '240px', position: 'relative' }}>
        {data.length === 0 ? (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
            No trend data available yet.
          </div>
        ) : (
          <Line data={chartData} options={options} />
        )}
      </div>
    </div>
  );
};

// ─── Top 10 Borrowed Books (Horizontal Bar) ─────────────────────────────────
const TopBorrowedBooks = ({ data }) => {
  const colors = [
    'rgba(108, 93, 211, 0.65)', 'rgba(124, 58, 237, 0.65)', 'rgba(236, 72, 153, 0.65)',
    'rgba(239, 68, 68, 0.65)',  'rgba(249, 115, 22, 0.65)', 'rgba(217, 119, 6, 0.65)',
    'rgba(16, 185, 129, 0.65)', 'rgba(20, 184, 166, 0.65)', 'rgba(59, 130, 246, 0.65)',
    'rgba(14, 165, 233, 0.65)'
  ];

  const top10 = data.slice(0, 10);
  const chartData = {
    labels: top10.map(b => b.title.length > 25 ? b.title.substring(0, 25) + '…' : b.title),
    datasets: [{
      label: 'Borrows',
      data: top10.map(b => b.borrow_count),
      backgroundColor: top10.map((_, i) => colors[i % colors.length]),
      borderRadius: 5,
      borderWidth: 0,
    }]
  };

  const options = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
    },
    scales: {
      x: {
        beginAtZero: true,
        ticks: { color: 'rgba(30, 30, 45, 0.5)', stepSize: 1 },
        grid: { color: 'rgba(108, 93, 211, 0.08)' }
      },
      y: {
        ticks: { color: 'rgba(30, 30, 45, 0.5)', font: { size: 10 } },
        grid: { display: false }
      }
    }
  };

  return (
    <div className="card" style={{ padding: '1.25rem', gridColumn: 'span 3' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
        <BookMarked size={15} style={{ color: 'var(--violet)' }} />
        <h3 style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Top 10 Most Borrowed Books
        </h3>
      </div>
      <div style={{ height: '260px', position: 'relative' }}>
        {top10.length === 0 ? (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
            No borrowing data available yet.
          </div>
        ) : (
          <Bar data={chartData} options={options} />
        )}
      </div>
    </div>
  );
};

// ─── Peak Hour Heatmap (Custom CSS Grid) ────────────────────────────────────
const PeakHourHeatmap = ({ data }) => {
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const HOURS = Array.from({ length: 24 }, (_, i) => i);

  const lookup = {};
  for (const entry of data) {
    if (!lookup[entry.day]) lookup[entry.day] = {};
    lookup[entry.day][entry.hour] = entry.count;
  }

  const maxCount = Math.max(1, ...data.map(d => d.count));

  const getColor = (count) => {
    if (!count) return 'rgba(108, 93, 211, 0.02)';
    const intensity = count / maxCount;
    if (intensity < 0.2) return 'rgba(108, 93, 211, 0.15)';
    if (intensity < 0.4) return 'rgba(108, 93, 211, 0.35)';
    if (intensity < 0.6) return 'rgba(108, 93, 211, 0.55)';
    if (intensity < 0.8) return 'rgba(108, 93, 211, 0.75)';
    return 'rgba(108, 93, 211, 0.95)';
  };

  return (
    <div className="card" style={{ padding: '1.25rem', gridColumn: 'span 3' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
        <Clock size={15} style={{ color: 'var(--success)' }} />
        <h3 style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Peak Borrow Hours Heatmap (Day × Hour)
        </h3>
      </div>

      {data.length === 0 ? (
        <div style={{ height: '160px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
          No peak hour data available yet.
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: '700px' }}>
            {/* Hour labels */}
            <div style={{ display: 'flex', marginBottom: '4px', marginLeft: '36px' }}>
              {HOURS.map(h => (
                <div key={h} style={{ flex: 1, textAlign: 'center', fontSize: '9px', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {h % 3 === 0 ? `${h}h` : ''}
                </div>
              ))}
            </div>

            {/* Rows */}
            {DAYS.map((day, dayIdx) => (
              <div key={day} style={{ display: 'flex', alignItems: 'center', gap: '2px', marginBottom: '2px' }}>
                <span style={{ width: '32px', fontSize: '10px', color: 'var(--text-muted)', fontWeight: 700, flexShrink: 0 }}>{day}</span>
                {HOURS.map(hour => {
                  const count = lookup[dayIdx]?.[hour] || 0;
                  return (
                    <div
                      key={hour}
                      style={{
                        flex: 1, aspectRatio: '1/1', borderRadius: '2px',
                        background: getColor(count),
                        border: '1px solid var(--border)',
                        transition: 'background 0.15s',
                      }}
                      title={`${day} ${hour}:00 — ${count} borrows`}
                    />
                  );
                })}
              </div>
            ))}

            {/* Legend */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '12px', justifyContent: 'flex-end' }}>
              <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600 }}>Less</span>
              {['rgba(108, 93, 211, 0.02)', 'rgba(108, 93, 211, 0.15)', 'rgba(108, 93, 211, 0.35)', 'rgba(108, 93, 211, 0.55)', 'rgba(108, 93, 211, 0.75)', 'rgba(108, 93, 211, 0.95)'].map(bg => (
                <div key={bg} style={{ width: '12px', height: '12px', borderRadius: '2px', background: bg, border: '1px solid var(--border)' }} />
              ))}
              <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600 }}>More</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Wrapper Component ───────────────────────────────────────────────────────
const AdvancedCharts = ({ analytics }) => {
  if (!analytics) return null;
  const { monthlyTrend = [], topBooks = [], peakHours = [] } = analytics;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: '1.25rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border)' }}>
      <h2 style={{ fontSize: '0.725rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--text-muted)' }}>
        Advanced Analytics
      </h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.25rem' }}>
        <MonthlyBorrowTrend data={monthlyTrend} />

        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.875rem' }}>
            <TrendingUp size={15} style={{ color: 'var(--success)' }} />
            <h3 style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Quick Stats</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {[
              { label: 'Peak Month', color: 'var(--accent)', bg: 'var(--accent-glow)', value: monthlyTrend.length > 0 ? monthlyTrend.reduce((a, b) => a.count > b.count ? a : b, { month: 'N/A' }).month : 'No data' },
              { label: 'Most Borrowed', color: 'var(--violet)', bg: 'var(--violet-bg)', value: topBooks[0]?.title || 'No data', truncate: true },
              { label: 'Avg Monthly Borrows', color: 'var(--success)', bg: 'var(--success-bg)', value: monthlyTrend.length > 0 ? Math.round(monthlyTrend.reduce((sum, d) => sum + d.count, 0) / monthlyTrend.length) : 0 },
            ].map(({ label, color, bg, value, truncate }) => (
              <div key={label} style={{ padding: '0.75rem', background: bg, borderRadius: '8px', border: `1px solid ${bg}` }}>
                <p style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color }}>{label}</p>
                <p style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--text-primary)', marginTop: '2px', overflow: truncate ? 'hidden' : undefined, textOverflow: truncate ? 'ellipsis' : undefined, whiteSpace: truncate ? 'nowrap' : undefined }}>
                  {value}
                </p>
              </div>
            ))}
          </div>
        </div>

        <TopBorrowedBooks data={topBooks} />
        <PeakHourHeatmap data={peakHours} />
      </div>
    </div>
  );
};

export default AdvancedCharts;
