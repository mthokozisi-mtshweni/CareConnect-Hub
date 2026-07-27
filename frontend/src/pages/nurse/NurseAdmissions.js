import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Edit2, X, Check } from 'lucide-react';

const STATUS_BADGE = { waiting: 'badge-warning', admitted: 'badge-success', discharged: 'badge-slate' };

export default function NurseAdmissions() {
  const [admissions, setAdmissions] = useState([]);
  const [wards, setWards] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [beds, setBeds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ patient_id: '', doctor_id: '', ward_id: '', bed_id: '', reason: '' });
  const [dischargeForm, setDischargeForm] = useState({ discharge_summary: '' });
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [filterStatus, setFilterStatus] = useState('admitted');

  const load = () => {
    setLoading(true);
    const params = filterStatus ? `?status=${filterStatus}` : '';
    Promise.all([
      axios.get(`/api/hospital/admissions${params}`),
      axios.get('/api/hospital/wards'),
      axios.get('/api/patients'),
      axios.get('/api/appointments/doctors')
    ]).then(([a, w, p, d]) => {
      setAdmissions(a.data); setWards(w.data); setPatients(p.data); setDoctors(d.data);
    }).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [filterStatus]);

  const loadBeds = async (wardId) => {
    if (!wardId) { setBeds([]); return; }
    const res = await axios.get(`/api/hospital/wards/${wardId}/beds`);
    setBeds(res.data.filter(b => b.status === 'available'));
  };

  const openAdmit = () => { setForm({ patient_id: '', doctor_id: '', ward_id: '', bed_id: '', reason: '' }); setEditId(null); setModal('admit'); };
  const openDischarge = (a) => { setEditId(a.admission_id); setDischargeForm({ discharge_summary: '' }); setModal('discharge'); };

  const saveAdmission = async () => {
    setSaving(true);
    try {
      await axios.post('/api/hospital/admissions', form);
      setModal(null); load();
    } catch (err) { alert(err.response?.data?.message || 'Failed.'); }
    finally { setSaving(false); }
  };

  const saveDischarge = async () => {
    setSaving(true);
    try {
      await axios.put(`/api/hospital/admissions/${editId}`, { status: 'discharged', discharge_summary: dischargeForm.discharge_summary });
      setModal(null); load();
    } catch { alert('Failed.'); }
    finally { setSaving(false); }
  };

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));

  return (
    <div className="page-body">
      <div className="page-header">
        <div className="page-header-row">
          <div><h1>Patient Admissions</h1><p>Manage ward admissions and discharges</p></div>
          <button className="btn btn-primary" onClick={openAdmit}><Plus size={14} /> Admit Patient</button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-body" style={{ padding: '12px 20px' }}>
          <div className="tabs">
            {['admitted', 'waiting', 'discharged', ''].map(s => (
              <button key={s} className={`tab ${filterStatus === s ? 'active' : ''}`} onClick={() => setFilterStatus(s)}>
                {s === '' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="table-wrapper">
          {loading ? <div className="loading-spinner"><div className="spinner" /></div> : admissions.length === 0 ? (
            <div className="empty-state"><div className="empty-state-icon">🛏️</div><div className="empty-state-text">No admissions found</div></div>
          ) : (
            <table>
              <thead><tr><th>Patient</th><th>Doctor</th><th>Ward</th><th>Bed</th><th>Admitted</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {admissions.map(a => (
                  <tr key={a.admission_id}>
                    <td style={{ fontWeight: 600 }}>{a.patient_name}</td>
                    <td>{a.doctor_name}</td>
                    <td>{a.ward_name || '—'}</td>
                    <td>{a.bed_number ? <span className="badge badge-info">{a.bed_number}</span> : '—'}</td>
                    <td style={{ fontSize: 12 }}>{a.admission_date?.slice(0, 10)}</td>
                    <td style={{ color: 'var(--slate)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.reason || '—'}</td>
                    <td><span className={`badge ${STATUS_BADGE[a.status]}`}>{a.status}</span></td>
                    <td>
                      {a.status === 'admitted' && (
                        <button className="btn btn-warning btn-sm" onClick={() => openDischarge(a)}>Discharge</button>
                      )}
                      {a.status === 'discharged' && (
                        <span style={{ fontSize: 12, color: 'var(--slate)' }}>{a.discharge_date?.slice(0, 10)}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Admit Modal */}
      {modal === 'admit' && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setModal(null)}>
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">Admit Patient</span>
              <button className="btn btn-secondary btn-sm btn-icon" onClick={() => setModal(null)}><X size={14} /></button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Patient *</label>
                <select className="form-control" value={form.patient_id} onChange={e => f('patient_id', e.target.value)}>
                  <option value="">Select patient…</option>
                  {patients.map(p => <option key={p.patient_id} value={p.patient_id}>{p.full_name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Admitting Doctor *</label>
                <select className="form-control" value={form.doctor_id} onChange={e => f('doctor_id', e.target.value)}>
                  <option value="">Select doctor…</option>
                  {doctors.map(d => <option key={d.doctor_id} value={d.doctor_id}>{d.full_name} — {d.specialization}</option>)}
                </select>
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Ward</label>
                  <select className="form-control" value={form.ward_id} onChange={e => { f('ward_id', e.target.value); f('bed_id', ''); loadBeds(e.target.value); }}>
                    <option value="">Select ward…</option>
                    {wards.map(w => <option key={w.ward_id} value={w.ward_id} disabled={w.available_beds === 0}>{w.ward_name} ({w.available_beds} available)</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Bed</label>
                  <select className="form-control" value={form.bed_id} onChange={e => f('bed_id', e.target.value)} disabled={!form.ward_id}>
                    <option value="">Select bed…</option>
                    {beds.map(b => <option key={b.bed_id} value={b.bed_id}>{b.bed_number}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Admission Reason</label>
                <textarea className="form-control" rows={3} value={form.reason} onChange={e => f('reason', e.target.value)} placeholder="Reason for admission…" />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={saveAdmission} disabled={saving}>{saving ? 'Admitting…' : <><Check size={14} /> Admit Patient</>}</button>
            </div>
          </div>
        </div>
      )}

      {/* Discharge Modal */}
      {modal === 'discharge' && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setModal(null)}>
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">Discharge Patient</span>
              <button className="btn btn-secondary btn-sm btn-icon" onClick={() => setModal(null)}><X size={14} /></button>
            </div>
            <div className="modal-body">
              <div className="alert alert-warning">⚠️ This will free up the bed and mark the patient as discharged.</div>
              <div className="form-group">
                <label className="form-label">Discharge Summary</label>
                <textarea className="form-control" rows={4} value={dischargeForm.discharge_summary} onChange={e => setDischargeForm({ discharge_summary: e.target.value })} placeholder="Condition at discharge, follow-up instructions…" />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={saveDischarge} disabled={saving}>{saving ? 'Processing…' : 'Confirm Discharge'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
