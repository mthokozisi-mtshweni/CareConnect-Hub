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

export default function PatientHistory() {
  const [profile,      setProfile]      = useState(null);
  const [history,      setHistory]      = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [prescriptions,setPrescriptions]= useState([]);
  const [tab,          setTab]          = useState('history');
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState('');

  useEffect(() => {
    axios.get('/api/patients/me/profile')
      .then(r => {
        setProfile(r.data);
        const pid = r.data.patient_id;
        return Promise.all([
          axios.get(`/api/patients/${pid}/history`),
          axios.get(`/api/patients/${pid}/appointments`),
          axios.get(`/api/consultations/prescriptions?patient_id=${pid}`),
        ]);
      })
      .then(([h, a, p]) => {
        setHistory(h.data);
        setAppointments(a.data);
        setPrescriptions(p.data);
      })
      .catch(err => setError(err.response?.data?.message || 'Could not load records.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading-spinner"><div className="spinner" /></div>;

  if (error) return (
    <div className="page-body">
      <div className="alert alert-danger">{error}</div>
    </div>
  );

  return (
    <div className="page-body">
      {/* Page title — Assessment 3 requirement */}
      <div className="page-title-bar">
        <h2 className="page-title">Medical History</h2>
        <p className="page-subtitle">CareConnect Hub — Patient Portal | Complete Health Records</p>
      </div>

      <div className="tabs" style={{ marginBottom: 20 }}>
        {[
          ['history',      `📋 Consultations (${history.length})`],
          ['appointments', `📅 Appointments (${appointments.length})`],
          ['prescriptions',`💊 Prescriptions (${prescriptions.length})`],
        ].map(([t, label]) => (
          <button key={t} className={`tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {label}
          </button>
        ))}
      </div>

      {/* Consultations */}
      {tab === 'history' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Consultation History</span>
            <span style={{ fontSize: 12, color: 'var(--slate)' }}>{history.length} record(s)</span>
          </div>
          <div className="table-wrapper">
            {history.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">📋</div>
                <div className="empty-state-text">No consultations yet</div>
                <div className="empty-state-sub">Your consultation history will appear here after your first appointment.</div>
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Date</th><th>Doctor</th><th>Specialization</th>
                    <th>Diagnosis</th><th>Treatment Notes</th><th>Follow-up</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map(h => (
                    <tr key={h.consultation_id}>
                      <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{h.consultation_date?.slice(0,10)}</td>
                      <td>{h.doctor_name}</td>
                      <td style={{ color: 'var(--slate)', fontSize: 12 }}>{h.specialization}</td>
                      <td style={{ fontWeight: 600, color: 'var(--teal)' }}>{h.diagnosis}</td>
                      <td style={{ color: 'var(--slate)', maxWidth: 200, overflow: 'hidden',
                                   textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {h.treatment_notes || '—'}
                      </td>
                      <td>
                        <span className={`badge ${h.follow_up_required ? 'badge-warning' : 'badge-slate'}`}>
                          {h.follow_up_required ? '⏰ Required' : 'No'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Appointments */}
      {tab === 'appointments' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Appointment History</span>
            <span style={{ fontSize: 12, color: 'var(--slate)' }}>{appointments.length} record(s)</span>
          </div>
          <div className="table-wrapper">
            {appointments.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">📅</div>
                <div className="empty-state-text">No appointments found</div>
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Date</th><th>Time</th><th>Doctor</th>
                    <th>Type</th><th>Reason</th><th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.map(a => (
                    <tr key={a.appointment_id}>
                      <td style={{ fontWeight: 600 }}>{a.appointment_date}</td>
                      <td style={{ color: 'var(--teal)', fontWeight: 700 }}>{a.appointment_time?.slice(0,5)}</td>
                      <td>
                        {a.doctor_name}
                        <br />
                        <span style={{ fontSize: 11, color: 'var(--slate)' }}>{a.specialization}</span>
                      </td>
                      <td><span className="badge badge-slate">{a.appointment_type || 'scheduled'}</span></td>
                      <td style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis',
                                   whiteSpace: 'nowrap', color: 'var(--slate)' }}>
                        {a.reason || '—'}
                      </td>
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
      )}

      {/* Prescriptions */}
      {tab === 'prescriptions' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Prescription History</span>
            <span style={{ fontSize: 12, color: 'var(--slate)' }}>{prescriptions.length} record(s)</span>
          </div>
          <div className="table-wrapper">
            {prescriptions.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">💊</div>
                <div className="empty-state-text">No prescriptions found</div>
              </div>
            ) : (
              <table>
                <thead>
                  <tr><th>Date Issued</th><th>Doctor</th><th>Diagnosis</th><th>Notes</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {prescriptions.map(p => (
                    <tr key={p.prescription_id}>
                      <td style={{ whiteSpace: 'nowrap' }}>{p.issue_date?.slice(0,10)}</td>
                      <td>{p.doctor_name}</td>
                      <td style={{ fontWeight: 600 }}>{p.diagnosis}</td>
                      <td style={{ color: 'var(--slate)', fontSize: 12 }}>{p.notes || '—'}</td>
                      <td>
                        <span className={`badge ${PRESC_BADGE[p.status] || 'badge-slate'}`}>
                          {p.status?.replace(/_/g, ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
