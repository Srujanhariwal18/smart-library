import React, { useState, useEffect } from 'react';
import { apiGet } from '../../utils/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import AdvancedCharts from '../../components/admin/AdvancedCharts.jsx';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement,
  Title, Tooltip, Legend, ArcElement
} from 'chart.js';
import { BarChart3, BookOpen, Layers, Users, DollarSign, Activity } from 'lucide-react';

ChartJS.register(
  CategoryScale, LinearScale, BarElement,
  ArcElement, Title, Tooltip, Legend
);

const AdminDashboard = () => {
  const [stats, setStats] = useState({
    totalBooks: 0,
    activeBorrows: 0,
    finesCollected: 0.0,
    registeredUsers: 0
  });
  const [charts, setCharts] = useState({
    categories: [],
    statusDist: [],
    popularBooks: []
  });
  const [recentLogs, setRecentLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);
  const { addToast } = useToast();

  const fetchDashboardData = async () => {
    try {
      const data = await apiGet('/admin/dashboard');
      setStats(data.stats);
      setCharts(data.charts);
      setRecentLogs(data.recentLogs);

      try {
        const analyticsData = await apiGet('/admin/analytics');
        setAnalytics(analyticsData);
      } catch {
        // Advanced analytics are optional
      }
    } catch (err) {
      addToast(err.message || 'Failed to load dashboard data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDashboardData(); }, []);

  if (loading) {
    return (
      <div style={{ minHeight: '400px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="spinner" />
      </div>
    );
  }

  // 1. Popular Books
  const popularBooksData = {
    labels: charts.popularBooks.map(b => b.title.length > 20 ? b.title.substring(0, 20) + '…' : b.title),
    datasets: [
      {
        label: 'Borrow Count',
        data: charts.popularBooks.map(b => b.borrow_count),
        backgroundColor: 'rgba(108, 93, 211, 0.75)',
        borderColor: 'rgb(108, 93, 211)',
        borderWidth: 1,
        borderRadius: 5
      }
    ]
  };

  // 2. Categories
  const categoryData = {
    labels: charts.categories.map(c => c.category),
    datasets: [
      {
        label: 'Borrows',
        data: charts.categories.map(c => c.borrow_count),
        backgroundColor: 'rgba(16, 185, 129, 0.75)',
        borderColor: 'rgb(16, 185, 129)',
        borderWidth: 1,
        borderRadius: 5
      }
    ]
  };

  // 3. Status Distribution
  const statusData = {
    labels: charts.statusDist.map(s => s.status.toUpperCase()),
    datasets: [
      {
        data: charts.statusDist.map(s => s.count),
        backgroundColor: [
          'rgba(108, 93, 211, 0.75)', // primary: borrowed
          'rgba(16, 185, 129, 0.75)', // emerald: returned
          'rgba(225, 29, 72, 0.75)'   // rose: overdue
        ],
        borderColor: [
          'rgb(108, 93, 211)',
          'rgb(16, 185, 129)',
          'rgb(225, 29, 72)'
        ],
        borderWidth: 1
      }
    ]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: 'rgba(30,30,45,0.5)', font: { size: 10 } }
      }
    },
    scales: {
      y: {
        ticks: { color: 'rgba(30,30,45,0.5)', stepSize: 1 },
        grid: { color: 'rgba(108,93,211,0.08)' }
      },
      x: {
        ticks: { color: 'rgba(30,30,45,0.5)' },
        grid: { display: false }
      }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Title */}
      <div>
        <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <BarChart3 size={22} style={{ color: 'var(--accent)' }} />
          Live Analytics Dashboard
        </h1>
        <p className="page-subtitle">Real-time metrics, active borrows tracking, library collection value, and recent user actions.</p>
      </div>

      {/* Stats Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        {[
          { label: 'Total Books', value: stats.totalBooks, icon: BookOpen, color: 'var(--accent)', bg: 'var(--accent-glow)', border: 'var(--border-md)' },
          { label: 'Active Checked Out', value: stats.activeBorrows, icon: Layers, color: 'var(--accent)', bg: 'var(--accent-glow)', border: 'var(--border-md)' },
          { label: 'Fines Issued', value: `$${stats.finesCollected.toFixed(2)}`, icon: DollarSign, color: 'var(--danger)', bg: 'var(--danger-bg)', border: 'var(--danger-border)' },
          { label: 'Registered Users', value: stats.registeredUsers, icon: Users, color: 'var(--success)', bg: 'var(--success-bg)', border: 'var(--success-border)' },
        ].map(({ label, value, icon: Icon, color, bg, border }) => (
          <div key={label} className="card" style={{ padding: '1rem', display: 'flex', alignItems: 'center', gap: '0.875rem' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: bg, border: `1px solid ${border}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon size={18} style={{ color }} />
            </div>
            <div>
              <span style={{ display: 'block', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)' }}>{label}</span>
              <span style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-primary)', marginTop: '2px', display: 'block' }}>{value}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Main Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.25rem' }}>
        {/* Popular Books Chart */}
        <div className="card" style={{ padding: '1.25rem', gridColumn: 'span 2' }}>
          <h3 style={{ fontWeight: 700, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-primary)', marginBottom: '1rem' }}>
            Most Popular Books (Borrow Counts)
          </h3>
          <div style={{ height: '240px', position: 'relative' }}>
            {charts.popularBooks.length === 0 ? (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                No borrowing data available yet.
              </div>
            ) : (
              <Bar data={popularBooksData} options={chartOptions} />
            )}
          </div>
        </div>

        {/* Borrow Status Distribution */}
        <div className="card" style={{ padding: '1.25rem' }}>
          <h3 style={{ fontWeight: 700, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-primary)', marginBottom: '1rem' }}>
            Circulation Breakdown
          </h3>
          <div style={{ height: '240px', position: 'relative' }}>
            {charts.statusDist.length === 0 ? (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                No borrow records found.
              </div>
            ) : (
              <Doughnut
                data={statusData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: {
                      position: 'bottom',
                      labels: { color: 'rgba(30,30,45,0.5)', font: { size: 10 } }
                    }
                  }
                }}
              />
            )}
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="card" style={{ padding: '1.25rem', gridColumn: 'span 3' }}>
          <h3 style={{ fontWeight: 700, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-primary)', marginBottom: '1rem' }}>
            Borrows Distributed by Category
          </h3>
          <div style={{ height: '240px', position: 'relative' }}>
            {charts.categories.length === 0 ? (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                No records categorized yet.
              </div>
            ) : (
              <Bar data={categoryData} options={chartOptions} />
            )}
          </div>
        </div>
      </div>

      {/* Recent Activity Log */}
      <div className="card" style={{ overflow: 'hidden' }}>
        <div style={{ padding: '0.875rem 1rem', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Activity size={15} style={{ color: 'var(--accent)' }} />
          <h3 style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text-primary)' }}>Recent User Actions</h3>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {recentLogs.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
              No user activity logs recorded.
            </div>
          ) : (
            recentLogs.map((log) => (
              <div key={log.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.875rem 1rem', borderBottom: '1px solid var(--border)' }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--text-primary)' }}>
                      {log.user_name || 'System Auto'}
                    </span>
                    <span style={{ fontSize: '0.6rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', padding: '1px 5px', borderRadius: '4px', background: 'rgba(255,255,255,0.05)', color: 'var(--text-muted)' }}>
                      {log.action}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.725rem', color: 'var(--text-secondary)', marginTop: '2px' }}>{log.details}</p>
                </div>
                <span style={{ fontSize: '0.625rem', color: 'var(--text-muted)', fontStyle: 'italic', flexShrink: 0 }}>
                  {new Date(log.timestamp).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Advanced Analytics */}
      {analytics && <AdvancedCharts analytics={analytics} />}
    </div>
  );
};

export default AdminDashboard;
