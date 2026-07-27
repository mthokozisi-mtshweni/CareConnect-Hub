import React, { useState, useEffect } from 'react';
import axios from 'axios';

const STATUS_BADGE = {
  scheduled: 'badge-info', completed: 'badge-success',
  cancelled: 'badge-danger', 'walk-in': 'badge-purple'
};
const PRESC_BADGE = {
  pending: 'badge-warning', dispensed: 'badge-success',
  partially_dispensed: 'badge-info', cancelled: 'badge-danger'
};

export default function PatientDashboard() {
  const [profile,        setProfile]       = useState(null);
  const [appointments,   setAppointments]  = useState([]);
  const [prescriptions,  setPrescriptions] = useState([]);
  const [loading,        setLoading]       = useState(true);
  const [error,          setError]         = useState('');

  useEffect(() => {
    axios.get('/api/patients/me/profile')
      .then(r => {
        setProfile(r.data);
        const pid = r.data.patient_id;
        return Promise.all([
          axios.get(`/api/patients/${pid}/appointments`),
          axios.get(`/api/consultations/prescriptions?patient_id=${pid}`),
        ]);
      })
      .then(([a, p]) => {
        setAppointments(a.data);
        setPrescriptions(p.data);
      })
      .catch(err => setError(err.response?.data?.message || 'Could not load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  const upcoming = appointments.filter(a => a.status === 'scheduled' || a.status === 'walk-in');
  const activePrescriptions = prescriptions.filter(p => p.status === 'pending' || p.status === 'partially_dispensed');

  if (loading) return <div className="loading-spinner"><div className="spinner" /></div>;

  if (error) return (
    <div className="page-body">
      <div className="alert alert-danger">{error}</div>
    </div>
  );

  return (
    <div className="page-body">
      {/* Page title — Assessment 3 */}
      <div className="page-title-bar">
        <h2 className="page-title">My Health Dashboard</h2>
        <p className="page-subtitle">CareConnect Hub — Patient Portal | Welcome back{profile ? `, ${profile.full_name?.split(' ')[0]}` : ''}</p>
      </div>

      {/* Patient banner — data-bound image */}
      {profile && (
        <div className="card" style={{
          marginBottom: 20,
          background: 'linear-gradient(135deg, var(--teal), var(--teal-dark))',
          border: 'none', color: 'white'
        }}>
          <div className="card-body">
            <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>

              {/* Data-bound profile image — Assessment 3 requirement */}
              <div style={{ flexShrink: 0 }}>
                {profile.profile_image ? (
                  <img
                    src={profile.profile_image}
                    alt={profile.full_name}
                    style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover',
                             border: '3px solid rgba(255,255,255,0.4)' }}
                    onError={e => { e.target.style.display = 'none'; }}
                  />
                ) : (
                  <div style={{ width: 72, height: 72, borderRadius: '50%',
                                background: 'rgba(255,255,255,0.15)',
                                border: '3px solid rgba(255,255,255,0.3)',
                                display: 'flex', alignItems: 'center',
                                justifyContent: 'center', fontSize: 30 }}>
                    🏥
                  </div>
                )}
              </div>

              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: 'Syne', fontWeight: 800, fontSize: 20 }}>{profile.full_name}</div>
                <div style={{ opacity: 0.85, fontSize: 13, marginTop: 2 }}>
                  {profile.email} · {profile.phone || 'No phone on file'}
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  {profile.blood_type && (
                    <span style={{ background: 'rgba(255,255,255,0.2)', borderRadius: 6,
                                   padding: '3px 10px', fontSize: 12, fontWeight: 700 }}>
                      🩸 {profile.blood_type}
                    </span>
                  )}
                  {profile.gender && (
                    <span style={{ background: 'rgba(255,255,255,0.2)', borderRadius: 6,
                                   padding: '3px 10px', fontSize: 12 }}>
                      {profile.gender}
                    </span>
                  )}
                  {profile.date_of_birth && (
                    <span style={{ background: 'rgba(255,255,255,0.2)', borderRadius: 6,
                                   padding: '3px 10px', fontSize: 12 }}>
                      📅 DOB: {profile.date_of_birth}
                    </span>
                  )}
                </div>
              </div>

              {profile.allergies && profile.allergies !== 'None' && (
                <div style={{ background: 'rgba(239,68,68,0.3)',
                              border: '1px solid rgba(239,68,68,0.5)',
                              borderRadius: 8, padding: '10px 14px', fontSize: 12 }}>
                  <div style={{ fontWeight: 700, marginBottom: 2 }}>⚠️ Allergies on file</div>
                  <div>{profile.allergies}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 20 }}>
        {[
          { label: 'Upcoming Appointments', value: upcoming.length,            icon: '📅', color: '#3b82f6', bg: '#eff6ff' },
          { label: 'Total Appointments',    value: appointments.length,        icon: '🗓️', color: '#0d9488', bg: '#ccfbf1' },
          { label: 'Active Prescriptions',  value: activePrescriptions.length, icon: '💊', color: '#ec4899', bg: '#fdf2f8' },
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

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>

        {/* Upcoming appointments */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">📅 Upcoming Appointments</span>
            <a href="/patient/history" className="btn btn-secondary btn-sm">View All</a>
          </div>
          <div className="table-wrapper">
            {upcoming.length === 0 ? (
              <div className="empty-state" style={{ padding: 30 }}>
                <div className="empty-state-icon">🗓️</div>
                <div className="empty-state-text">No upcoming appointments</div>
                <div className="empty-state-sub">Contact reception to book an appointment</div>
              </div>
            ) : (
              <table>
                <thead>
                  <tr><th>Date</th><th>Time</th><th>Doctor</th><th>Type</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {upcoming.map(a => (
                    <tr key={a.appointment_id}>
                      <td style={{ fontWeight: 600 }}>{a.appointment_date}</td>
                      <td style={{ color: 'var(--teal)', fontWeight: 700 }}>{a.appointment_time?.slice(0,5)}</td>
                      <td>
                        {a.doctor_name}
                        <br />
                        <span style={{ fontSize: 11, color: 'var(--slate)' }}>{a.specialization}</span>
                      </td>
                      <td><span className="badge badge-slate">{a.appointment_type || 'scheduled'}</span></td>
                      <td>
                        <span className={`badge ${STATUS_BADGE[a.status] || 'badge-slate'}`}>
                          {a.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Active prescriptions */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">💊 My Prescriptions</span>
            <a href="/patient/history" className="btn btn-secondary btn-sm">View All</a>
          </div>
          <div className="table-wrapper">
            {prescriptions.length === 0 ? (
              <div className="empty-state" style={{ padding: 30 }}>
                <div className="empty-state-icon">💊</div>
                <div className="empty-state-text">No prescriptions found</div>
              </div>
            ) : (
              <table>
                <thead>
                  <tr><th>Date</th><th>Doctor</th><th>Diagnosis</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {prescriptions.slice(0, 6).map(p => (
                    <tr key={p.prescription_id}>
                      <td style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{p.issue_date?.slice(0,10)}</td>
                      <td style={{ fontSize: 12 }}>{p.doctor_name}</td>
                      <td style={{ fontWeight: 500 }}>{p.diagnosis}</td>
                      <td>
                        <span className={`badge ${PRESC_BADGE[p.status] || 'badge-slate'}`}>
                          {p.status?.replace('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Quick links */}
      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-header"><span className="card-title">Quick Links</span></div>
        <div className="card-body">
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {[
              { href: '/patient/profile', label: '👤 My Profile',      desc: 'View personal & medical details' },
              { href: '/patient/history', label: '📋 Medical History', desc: 'Consultations & prescriptions' },
            ].map(link => (
              <a key={link.href} href={link.href} style={{
                display: 'flex', flexDirection: 'column', gap: 4,
                padding: '12px 18px', background: 'var(--bg)',
                border: '1px solid var(--border)', borderRadius: 10,
                textDecoration: 'none', color: 'var(--navy)', minWidth: 180,
                transition: 'all 0.15s'
              }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--teal)'; e.currentTarget.style.background = 'var(--teal-light)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--bg)'; }}>
                <span style={{ fontWeight: 700, fontSize: 14 }}>{link.label}</span>
                <span style={{ fontSize: 12, color: 'var(--slate)' }}>{link.desc}</span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
