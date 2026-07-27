import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Users, Calendar, Bed, Pill, Activity, UserCheck } from 'lucide-react';

export default function AdminDashboard() {
  const [stats, setStats] = useState({});
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      axios.get('/api/users/admin/stats'),
      axios.get('/api/users?limit=5')
    ]).then(([statsRes, usersRes]) => {
      setStats(statsRes.data);
      setUsers(usersRes.data.slice(0, 5));
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  const statCards = [
    { label: 'Total Patients', value: stats.totalPatients ?? '—', icon: Users, color: '#0d9488', bg: '#ccfbf1' },
    { label: 'Doctors', value: stats.totalDoctors ?? '—', icon: Activity, color: '#3b82f6', bg: '#eff6ff' },
    { label: "Today's Appointments", value: stats.todayAppointments ?? '—', icon: Calendar, color: '#f97316', bg: '#fff7ed' },
    { label: 'Active Admissions', value: stats.activeAdmissions ?? '—', icon: Bed, color: '#8b5cf6', bg: '#f5f3ff' },
    { label: 'Pending Prescriptions', value: stats.pendingPrescriptions ?? '—', icon: Pill, color: '#ec4899', bg: '#fdf2f8' },
    { label: 'Active Users', value: stats.totalUsers ?? '—', icon: UserCheck, color: '#10b981', bg: '#ecfdf5' },
  ];

  const roleBadge = (role) => {
    const map = {
      admin: 'badge-purple', doctor: 'badge-info', nurse: 'badge-success',
      receptionist: 'badge-warning', patient: 'badge-slate', pharmacist: 'badge-danger'
    };
    return <span className={`badge ${map[role] || 'badge-slate'}`}>{role}</span>;
  };

  if (loading) return <div className="loading-spinner"><div className="spinner" /></div>;

  return (
    <div className="page-body">
      <div className="page-header">
        <div className="page-header-row">
          <div>
            <h1>Admin Dashboard</h1>
            <p>Hospital overview — {new Date().toLocaleDateString('en-ZA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
          </div>
        </div>
      </div>

      <div className="stats-grid">
        {statCards.map(({ label, value, icon: Icon, color, bg }) => (
          <div className="stat-card" key={label}>
            <div className="stat-icon" style={{ background: bg }}>
              <Icon size={22} color={color} />
            </div>
            <div className="stat-info">
              <div className="stat-value" style={{ color }}>{value}</div>
              <div className="stat-label">{label}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        <div className="card">
          <div className="card-header">
            <span className="card-title">Recent Users</span>
            <a href="/admin/users" className="btn btn-secondary btn-sm">View All</a>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Username</th>
                  <th>Role</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.user_id}>
                    <td style={{ fontWeight: 500 }}>{u.full_name}</td>
                    <td style={{ color: 'var(--slate)' }}>{u.username}</td>
                    <td>{roleBadge(u.role)}</td>
                    <td>
                      <span className={`badge ${u.is_active ? 'badge-success' : 'badge-danger'}`}>
                        {u.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <span className="card-title">Quick Actions</span>
          </div>
          <div className="card-body">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                { label: 'Add New User', href: '/admin/users', icon: '👤', color: '#8b5cf6' },
                { label: 'View Reports', href: '/admin/reports', icon: '📊', color: '#3b82f6' },
                { label: 'Appointments Report', href: '/admin/reports', icon: '📅', color: '#f97316' },
                { label: 'Admission Report', href: '/admin/reports', icon: '🏥', color: '#10b981' },
              ].map(a => (
                <a key={a.label} href={a.href}
                  style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: 'var(--bg)', borderRadius: 10, textDecoration: 'none', color: 'var(--navy)', border: '1px solid var(--border)', transition: 'all 0.15s', fontWeight: 500 }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = a.color}
                  onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}>
                  <span style={{ fontSize: 20 }}>{a.icon}</span>
                  {a.label}
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
