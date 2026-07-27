import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { Calendar, Search, Stethoscope } from 'lucide-react';

const STATUS_BADGE = { scheduled: 'badge-info', completed: 'badge-success', cancelled: 'badge-danger', 'walk-in': 'badge-purple' };

export default function DoctorAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterDate, setFilterDate] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const navigate = useNavigate();

  const load = () => {
    setLoading(true);
    const params = {};
    if (filterDate) params.date = filterDate;
    if (filterStatus) params.status = filterStatus;
    axios.get('/api/appointments', { params }).then(r => setAppointments(r.data)).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [filterDate, filterStatus]);

  return (
    <div className="page-body">
      <div className="page-header">
        <div className="page-header-row">
          <div><h1>My Appointments</h1><p>View and manage your patient appointment schedule</p></div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-body" style={{ padding: '14px 20px' }}>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <input className="form-control" type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <select className="form-control" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="scheduled">Scheduled</option>
                <option value="walk-in">Walk-in</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => { setFilterDate(''); setFilterStatus(''); }}>Clear</button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="table-wrapper">
          {loading ? (
            <div className="loading-spinner"><div className="spinner" /></div>
          ) : appointments.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon"><Calendar size={48} color="var(--slate-light)" /></div>
              <div className="empty-state-text">No appointments found</div>
            </div>
          ) : (
            <table>
              <thead><tr><th>Date</th><th>Time</th><th>Patient</th><th>Reason</th><th>Status</th><th>Notes</th><th>Action</th></tr></thead>
              <tbody>
                {appointments.map(a => (
                  <tr key={a.appointment_id}>
                    <td style={{ fontWeight: 500 }}>{a.appointment_date}</td>
                    <td>{a.appointment_time?.slice(0, 5)}</td>
                    <td style={{ fontWeight: 500 }}>{a.patient_name}</td>
                    <td style={{ color: 'var(--slate)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.reason || '—'}</td>
                    <td><span className={`badge ${STATUS_BADGE[a.status] || 'badge-slate'}`}>{a.status}</span></td>
                    <td style={{ color: 'var(--slate)', fontSize: 12 }}>{a.notes || '—'}</td>
                    <td>
                      {(a.status === 'scheduled' || a.status === 'walk-in') ? (
                        <button className="btn btn-primary btn-sm" onClick={() => navigate(`/doctor/consultation/${a.appointment_id}`)}>
                          <Stethoscope size={12} /> Consult
                        </button>
                      ) : <span style={{ fontSize: 12, color: 'var(--slate)' }}>Done</span>}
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
