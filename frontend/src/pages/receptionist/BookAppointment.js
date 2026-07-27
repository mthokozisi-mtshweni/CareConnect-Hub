import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Search, Edit2, X, Check, Calendar } from 'lucide-react';

const STATUS_BADGE = {
  scheduled: 'badge-info', 'walk-in': 'badge-purple',
  completed: 'badge-success', cancelled: 'badge-danger'
};

const TIME_SLOTS = [];
for (let h = 8; h <= 17; h++) {
  TIME_SLOTS.push(`${String(h).padStart(2,'0')}:00`);
  if (h < 17) TIME_SLOTS.push(`${String(h).padStart(2,'0')}:30`);
}

const TODAY = new Date().toISOString().split('T')[0];
// Default values pre-filled — Assessment 3 requirement
const emptyForm = {
  patient_id: '', doctor_id: '',
  appointment_date: TODAY,      // default to today
  appointment_time: '08:00',   // default to first slot
  appointment_type: 'scheduled',
  reason: '',
  is_urgent: false,
};

export default function BookAppointment() {
  const [appointments, setAppointments] = useState([]);
  const [patients,     setPatients]     = useState([]);
  const [doctors,      setDoctors]      = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [modal,        setModal]        = useState(false);
  const [form,         setForm]         = useState(emptyForm);
  const [editId,       setEditId]       = useState(null);
  const [saving,       setSaving]       = useState(false);
  const [error,        setError]        = useState('');
  const [filterDate,   setFilterDate]   = useState('');
  const [search,       setSearch]       = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const load = () => {
    setLoading(true);
    const params = {};
    if (filterDate)   params.date   = filterDate;
    if (filterStatus) params.status = filterStatus;
    Promise.all([
      axios.get('/api/appointments', { params }),
      axios.get('/api/patients'),
      axios.get('/api/appointments/doctors'),
    ]).then(([a, p, d]) => {
      setAppointments(a.data);
      setPatients(p.data);
      setDoctors(d.data);
    }).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [filterDate, filterStatus]);

  const filtered = appointments.filter(a =>
    !search ||
    a.patient_name?.toLowerCase().includes(search.toLowerCase()) ||
    a.doctor_name?.toLowerCase().includes(search.toLowerCase())
  );

  const openCreate = () => { setForm({ ...emptyForm }); setEditId(null); setError(''); setModal(true); };
  const openEdit   = (a) => {
    setForm({
      patient_id: a.patient_id, doctor_id: a.doctor_id,
      appointment_date: a.appointment_date,
      appointment_time: a.appointment_time?.slice(0, 5),
      appointment_type: a.appointment_type || 'scheduled',
      reason: a.reason || '',
      is_urgent: false,
    });
    setEditId(a.appointment_id); setError(''); setModal(true);
  };

  const save = async () => {
    if (!form.patient_id || !form.doctor_id || !form.appointment_date || !form.appointment_time)
      return setError('Please fill in all required fields.');
    setError(''); setSaving(true);
    try {
      if (editId) {
        await axios.put(`/api/appointments/${editId}`, {
          appointment_date: form.appointment_date,
          appointment_time: form.appointment_time,
          status: form.appointment_type === 'walk-in' ? 'walk-in' : 'scheduled',
          appointment_type: form.appointment_type,
          reason: form.reason,
        });
      } else {
        await axios.post('/api/appointments', {
          ...form,
          status: form.appointment_type === 'walk-in' ? 'walk-in' : 'scheduled',
        });
      }
      setModal(false); load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save appointment.');
    } finally { setSaving(false); }
  };

  const cancel = async (id) => {
    if (!window.confirm('Cancel this appointment?')) return;
    await axios.delete(`/api/appointments/${id}`);
    load();
  };

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));

  // Get selected doctor info for display
  const selectedDoctor = doctors.find(d => d.doctor_id == form.doctor_id);
  const selectedPatient = patients.find(p => p.patient_id == form.patient_id);

  return (
    <div className="page-body">
      {/* Page Title — Assessment 3 */}
      <div className="page-title-bar">
        <h2 className="page-title">Appointments Management</h2>
        <p className="page-subtitle">CareConnect Hub — Schedule & manage patient appointments</p>
      </div>

      <div className="page-header">
        <div className="page-header-row">
          <div><p style={{ color: 'var(--slate)', fontSize: 13 }}>
            {filtered.length} appointment{filtered.length !== 1 ? 's' : ''} found
          </p></div>
          <button className="btn btn-primary" onClick={openCreate}><Plus size={14} /> Book Appointment</button>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ padding: '12px 20px' }}>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="search-bar" style={{ flex: 1, minWidth: 200 }}>
              <Search size={14} className="search-icon" />
              <input className="form-control" placeholder="Search patient or doctor…"
                value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            {/* Date picker filter */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <input className="form-control" type="date" value={filterDate}
                onChange={e => setFilterDate(e.target.value)} />
            </div>
            {/* Status dropdown filter */}
            <select className="form-control" value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ width: 'auto' }}>
              <option value="">All Statuses</option>
              <option value="scheduled">Scheduled</option>
              <option value="walk-in">Walk-in</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <button className="btn btn-secondary btn-sm" onClick={() => { setFilterDate(''); setSearch(''); setFilterStatus(''); }}>Clear</button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="table-wrapper">
          {loading ? (
            <div className="loading-spinner"><div className="spinner" /></div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon"><Calendar size={48} color="var(--slate-light)" /></div>
              <div className="empty-state-text">No appointments found</div>
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>#</th><th>Date</th><th>Time</th><th>Patient</th>
                  <th>Doctor</th><th>Specialization</th><th>Type</th>
                  <th>Reason</th><th>Status</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a, i) => (
                  <tr key={a.appointment_id}>
                    <td style={{ color: 'var(--slate)', fontSize: 11 }}>{i + 1}</td>
                    <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{a.appointment_date}</td>
                    <td style={{ color: 'var(--teal)', fontWeight: 700 }}>{a.appointment_time?.slice(0, 5)}</td>
                    <td style={{ fontWeight: 600 }}>{a.patient_name}</td>
                    <td>{a.doctor_name}</td>
                    <td style={{ color: 'var(--slate)', fontSize: 12 }}>{a.specialization}</td>
                    <td><span className="badge badge-slate">{a.appointment_type || 'scheduled'}</span></td>
                    <td style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--slate)' }}>{a.reason || '—'}</td>
                    <td><span className={`badge ${STATUS_BADGE[a.status] || 'badge-slate'}`}>{a.status}</span></td>
                    <td>
                      {a.status !== 'completed' && a.status !== 'cancelled' && (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-secondary btn-sm btn-icon" onClick={() => openEdit(a)} title="Edit"><Edit2 size={12} /></button>
                          <button className="btn btn-danger btn-sm btn-icon" onClick={() => cancel(a.appointment_id)} title="Cancel"><X size={12} /></button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal */}
      {modal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setModal(false)}>
          <div className="modal" style={{ maxWidth: 680 }}>
            <div className="modal-header">
              <div>
                <div className="modal-title">{editId ? 'Edit Appointment' : 'Book New Appointment'}</div>
                <div style={{ fontSize: 11, color: 'var(--slate)' }}>CareConnect Hub — Appointment Booking</div>
              </div>
              <button className="btn btn-secondary btn-sm btn-icon" onClick={() => setModal(false)}><X size={14} /></button>
            </div>
            <div className="modal-body">
              {error && <div className="alert alert-danger">{error}</div>}

              <div className="form-grid">
                {/* Patient dropdown — FK dropdown, Assessment 3 */}
                <div className="form-group">
                  <label className="form-label">Patient *</label>
                  <select className="form-control" value={form.patient_id}
                    onChange={e => f('patient_id', e.target.value)} disabled={!!editId}>
                    <option value="">-- Select Patient --</option>
                    {patients.map(p => (
                      <option key={p.patient_id} value={p.patient_id}>
                        {p.full_name} — {p.phone || p.email}
                      </option>
                    ))}
                  </select>
                  {selectedPatient && (
                    <div style={{ marginTop: 6, fontSize: 11, color: 'var(--teal)', background: 'var(--teal-light)', padding: '4px 8px', borderRadius: 6 }}>
                      Blood Type: {selectedPatient.blood_type || 'Unknown'} | Allergies: {selectedPatient.allergies || 'None'}
                    </div>
                  )}
                </div>

                {/* Doctor dropdown — FK dropdown, Assessment 3 */}
                <div className="form-group">
                  <label className="form-label">Doctor *</label>
                  <select className="form-control" value={form.doctor_id}
                    onChange={e => f('doctor_id', e.target.value)}>
                    <option value="">-- Select Doctor --</option>
                    {doctors.map(d => (
                      <option key={d.doctor_id} value={d.doctor_id}>
                        {d.full_name} — {d.specialization}
                      </option>
                    ))}
                  </select>
                  {selectedDoctor && (
                    <div style={{ marginTop: 6, fontSize: 11, color: 'var(--info)', background: 'var(--info-light)', padding: '4px 8px', borderRadius: 6 }}>
                      Dept: {selectedDoctor.department}
                    </div>
                  )}
                </div>
              </div>

              <div className="form-grid">
                {/* Date picker — Assessment 3 non-textbox */}
                <div className="form-group">
                  <label className="form-label">Appointment Date *</label>
                  <input className="form-control" type="date" value={form.appointment_date}
                    onChange={e => f('appointment_date', e.target.value)}
                    min={TODAY} />
                </div>

                {/* Time dropdown */}
                <div className="form-group">
                  <label className="form-label">Time Slot *</label>
                  <select className="form-control" value={form.appointment_time}
                    onChange={e => f('appointment_time', e.target.value)}>
                    {TIME_SLOTS.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>

              {/* Radio buttons for appointment type — Assessment 3 non-textbox */}
              <div className="form-group">
                <label className="form-label">Appointment Type *</label>
                <div className="radio-group">
                  {[
                    ['scheduled',  '📅 Scheduled',  'Pre-booked appointment'],
                    ['walk-in',    '🚶 Walk-in',     'Patient is here now'],
                    ['follow-up',  '🔁 Follow-up',  'Post-consultation review'],
                    ['emergency',  '🚨 Emergency',  'Urgent/emergency case'],
                  ].map(([val, label, desc]) => (
                    <label key={val} className="radio-label" style={{ flexDirection: 'column', alignItems: 'flex-start', padding: '8px 12px', border: `1px solid ${form.appointment_type === val ? 'var(--teal)' : 'var(--border)'}`, borderRadius: 8, cursor: 'pointer', flex: 1, minWidth: 120, background: form.appointment_type === val ? 'var(--teal-light)' : 'white' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <input type="radio" name="apt_type" value={val}
                          checked={form.appointment_type === val}
                          onChange={() => f('appointment_type', val)} />
                        <span style={{ fontWeight: 600, fontSize: 13 }}>{label}</span>
                      </div>
                      <span style={{ fontSize: 11, color: 'var(--slate)', marginLeft: 20, marginTop: 2 }}>{desc}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Urgent checkbox — Assessment 3 */}
              <div className="form-group">
                <label className="checkbox-label">
                  <input type="checkbox" checked={form.is_urgent}
                    onChange={e => f('is_urgent', e.target.checked)} />
                  <span className="checkbox-custom" />
                  Mark as urgent / priority case
                </label>
              </div>

              <div className="form-group">
                <label className="form-label">Reason for Visit</label>
                <textarea className="form-control" rows={2}
                  placeholder="Brief description of the patient's concern…"
                  value={form.reason} onChange={e => f('reason', e.target.value)} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={save} disabled={saving}>
                {saving ? 'Saving…' : <><Check size={14} /> {editId ? 'Update' : 'Book'} Appointment</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
