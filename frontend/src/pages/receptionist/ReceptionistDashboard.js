import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Search, Users, Calendar, Check, X } from 'lucide-react';

// ============= DASHBOARD =============
export function ReceptionistDashboard() {
  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      axios.get('/api/patients'),
      axios.get('/api/appointments/today')
    ]).then(([p, a]) => { setPatients(p.data); setAppointments(a.data); }).finally(() => setLoading(false));
  }, []);

  const filtered = patients.filter(p =>
    !search || p.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    p.email?.toLowerCase().includes(search.toLowerCase()) || p.phone?.includes(search)
  );

  const STATUS_BADGE = { scheduled: 'badge-info', 'walk-in': 'badge-purple', completed: 'badge-success', cancelled: 'badge-danger' };

  return (
    <div className="page-body">
      <div className="page-header">
        <div className="page-header-row">
          <div><h1>Reception Dashboard</h1><p>Manage patient registrations and appointments</p></div>
          <div style={{ display: 'flex', gap: 10 }}>
            <a href="/receptionist/register" className="btn btn-secondary"><Plus size={14} /> New Patient</a>
            <a href="/receptionist/appointments" className="btn btn-primary"><Calendar size={14} /> Book Appointment</a>
          </div>
        </div>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        {[
          { label: 'Total Patients', value: patients.length, icon: '👥', color: '#0d9488', bg: '#ccfbf1' },
          { label: "Today's Appointments", value: appointments.length, icon: '📅', color: '#3b82f6', bg: '#eff6ff' },
          { label: 'Scheduled Today', value: appointments.filter(a => a.status === 'scheduled').length, icon: '⏰', color: '#8b5cf6', bg: '#f5f3ff' },
        ].map(s => (
          <div className="stat-card" key={s.label}>
            <div className="stat-icon" style={{ background: s.bg, fontSize: 22 }}>{s.icon}</div>
            <div className="stat-info"><div className="stat-value" style={{ color: s.color }}>{s.value}</div><div className="stat-label">{s.label}</div></div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: 20 }}>
        <div className="card">
          <div className="card-header">
            <span className="card-title">Patient Search</span>
          </div>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
            <div className="search-bar">
              <Search size={14} className="search-icon" />
              <input className="form-control" placeholder="Search by name, email or phone…" value={search} onChange={e => setSearch(e.target.value)} />
            </div>
          </div>
          <div className="table-wrapper" style={{ maxHeight: 320, overflowY: 'auto' }}>
            {loading ? <div className="loading-spinner"><div className="spinner" /></div> : filtered.length === 0 ? (
              <div className="empty-state" style={{ padding: 30 }}><div className="empty-state-text">No patients found</div></div>
            ) : (
              <table>
                <thead><tr><th>Name</th><th>Phone</th><th>Blood Type</th><th>Registered</th></tr></thead>
                <tbody>
                  {filtered.slice(0, 20).map(p => (
                    <tr key={p.patient_id}>
                      <td style={{ fontWeight: 600 }}>{p.full_name}</td>
                      <td>{p.phone || '—'}</td>
                      <td>{p.blood_type ? <span className="badge badge-danger">{p.blood_type}</span> : '—'}</td>
                      <td style={{ fontSize: 12, color: 'var(--slate)' }}>{p.registered_at?.slice(0, 10)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header"><span className="card-title">Today's Schedule</span></div>
          <div className="table-wrapper" style={{ maxHeight: 360, overflowY: 'auto' }}>
            {appointments.length === 0 ? (
              <div className="empty-state" style={{ padding: 30 }}><div className="empty-state-text">No appointments today</div></div>
            ) : (
              <table>
                <thead><tr><th>Time</th><th>Patient</th><th>Doctor</th><th>Status</th></tr></thead>
                <tbody>
                  {appointments.map(a => (
                    <tr key={a.appointment_id}>
                      <td style={{ fontWeight: 600 }}>{a.appointment_time?.slice(0, 5)}</td>
                      <td style={{ fontSize: 12 }}>{a.patient_name}</td>
                      <td style={{ fontSize: 12 }}>{a.doctor_name}</td>
                      <td><span className={`badge ${STATUS_BADGE[a.status] || 'badge-slate'}`}>{a.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ReceptionistDashboard;
