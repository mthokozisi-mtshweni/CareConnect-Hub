import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { Calendar, Clock, User, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const STATUS_BADGE = { scheduled: 'badge-info', completed: 'badge-success', cancelled: 'badge-danger', 'walk-in': 'badge-purple' };

export default function DoctorDashboard() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    axios.get('/api/appointments/today').then(r => setAppointments(r.data)).finally(() => setLoading(false));
  }, []);

  const pending = appointments.filter(a => a.status === 'scheduled' || a.status === 'walk-in');
  const done = appointments.filter(a => a.status === 'completed');

  return (
    <div className="page-body">
      <div className="page-header">
        <div className="page-header-row">
          <div>
            <h1>Good day, {user?.full_name?.split(' ')[1] || user?.full_name} 👋</h1>
            <p>Here's your schedule for today — {new Date().toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          </div>
        </div>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        {[
          { label: "Today's Appointments", value: appointments.length, icon: '📅', color: '#3b82f6', bg: '#eff6ff' },
          { label: 'Pending Consultations', value: pending.length, icon: '⏳', color: '#f97316', bg: '#fff7ed' },
          { label: 'Completed Today', value: done.length, icon: '✅', color: '#10b981', bg: '#ecfdf5' },
        ].map(s => (
          <div className="stat-card" key={s.label}>
            <div className="stat-icon" style={{ background: s.bg, fontSize: 22 }}>{s.icon}</div>
            <div className="stat-info">
              <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
              <div className="stat-label">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">Today's Appointment Queue</span>
          <button className="btn btn-secondary btn-sm" onClick={() => navigate('/doctor/appointments')}>
            View All <ArrowRight size={13} />
          </button>
        </div>
        <div className="table-wrapper">
          {loading ? (
            <div className="loading-spinner"><div className="spinner" /></div>
          ) : appointments.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">🗓️</div>
              <div className="empty-state-text">No appointments today</div>
              <div className="empty-state-sub">Enjoy the quiet day, Doctor!</div>
            </div>
          ) : (
            <table>
              <thead>
                <tr><th>Time</th><th>Patient</th><th>Reason</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {appointments.map(a => (
                  <tr key={a.appointment_id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Clock size={13} color="var(--teal)" />
                        <span style={{ fontWeight: 600 }}>{a.appointment_time?.slice(0, 5)}</span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 30, height: 30, background: 'var(--teal-light)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13 }}>
                          <User size={14} color="var(--teal)" />
                        </div>
                        <span style={{ fontWeight: 500 }}>{a.patient_name}</span>
                      </div>
                    </td>
                    <td style={{ color: 'var(--slate)' }}>{a.reason || '—'}</td>
                    <td><span className={`badge ${STATUS_BADGE[a.status] || 'badge-slate'}`}>{a.status}</span></td>
                    <td>
                      {(a.status === 'scheduled' || a.status === 'walk-in') ? (
                        <button className="btn btn-primary btn-sm" onClick={() => navigate(`/doctor/consultation/${a.appointment_id}`)}>
                          Start Consultation
                        </button>
                      ) : (
                        <span style={{ color: 'var(--slate)', fontSize: 12 }}>Completed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
