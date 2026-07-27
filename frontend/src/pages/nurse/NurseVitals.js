import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Edit2, Trash2, X, Check, Activity, AlertTriangle } from 'lucide-react';

const emptyForm = {
  patient_id: '', admission_id: '',
  blood_pressure: '', temperature: '', pulse: '',
  oxygen_saturation: '', weight: '', height: '',
  notes: '',
  vitals_time: new Date().toISOString().slice(0, 16), // date+time default
  patient_position: 'sitting',  // radio default
  is_fasting: false,            // checkbox default
  pain_level: 0,                // range slider default
};

export default function NurseVitals() {
  const [vitals,       setVitals]       = useState([]);
  const [patients,     setPatients]     = useState([]);
  const [admissions,   setAdmissions]   = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [modal,        setModal]        = useState(false);
  const [form,         setForm]         = useState(emptyForm);
  const [editId,       setEditId]       = useState(null);
  const [saving,       setSaving]       = useState(false);
  const [filterPatient,setFilterPatient]= useState('');

  const load = () => {
    setLoading(true);
    const params = {};
    if (filterPatient) params.patient_id = filterPatient;
    Promise.all([
      axios.get('/api/hospital/vitals', { params }),
      axios.get('/api/patients'),
      axios.get('/api/hospital/admissions?status=admitted'),
    ]).then(([v, p, a]) => { setVitals(v.data); setPatients(p.data); setAdmissions(a.data); })
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [filterPatient]);

  const openCreate = () => {
    setForm({ ...emptyForm, vitals_time: new Date().toISOString().slice(0, 16) });
    setEditId(null); setModal(true);
  };
  const openEdit = (v) => {
    setForm({
      patient_id: v.patient_id, admission_id: v.admission_id || '',
      blood_pressure: v.blood_pressure || '', temperature: v.temperature || '',
      pulse: v.pulse || '', oxygen_saturation: v.oxygen_saturation || '',
      weight: v.weight || '', height: v.height || '',
      notes: v.notes || '', vitals_time: new Date().toISOString().slice(0, 16),
      patient_position: 'sitting', is_fasting: false, pain_level: 0,
    });
    setEditId(v.vital_id); setModal(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      // FIX: send pain_level, is_fasting, patient_position as proper typed fields
      const payload = {
        patient_id:       form.patient_id,
        admission_id:     form.admission_id || null,
        blood_pressure:   form.blood_pressure,
        temperature:      form.temperature,
        pulse:            form.pulse,
        oxygen_saturation:form.oxygen_saturation,
        weight:           form.weight,
        height:           form.height,
        pain_level:       parseInt(form.pain_level) || 0,
        is_fasting:       !!form.is_fasting,
        patient_position: form.patient_position || 'sitting',
        notes:            form.notes || null,
      };
      if (editId) await axios.put(`/api/hospital/vitals/${editId}`, payload);
      else        await axios.post('/api/hospital/vitals', payload);
      setModal(false); load();
    } catch { alert('Failed to save.'); }
    finally { setSaving(false); }
  };

  const del = async (id) => {
    if (!window.confirm('Delete this vital record?')) return;
    await axios.delete(`/api/hospital/vitals/${id}`); load();
  };

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const isAbnormal = (v) =>
    (v.pulse && (v.pulse < 60 || v.pulse > 100)) ||
    (v.oxygen_saturation && v.oxygen_saturation < 95) ||
    (v.temperature && (v.temperature < 36.1 || v.temperature > 37.9));

  return (
    <div className="page-body">
      {/* Page Title — Assessment 3 */}
      <div className="page-title-bar">
        <h2 className="page-title">Record Patient Vitals</h2>
        <p className="page-subtitle">CareConnect Hub — Nursing Module | Vital Signs Monitoring</p>
      </div>

      <div className="page-header">
        <div className="page-header-row">
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <label className="form-label" style={{ marginBottom: 0 }}>Filter:</label>
            <select className="form-control" value={filterPatient}
              onChange={e => setFilterPatient(e.target.value)} style={{ width: 220 }}>
              <option value="">All Patients</option>
              {patients.map(p => <option key={p.patient_id} value={p.patient_id}>{p.full_name}</option>)}
            </select>
            {filterPatient && <button className="btn btn-secondary btn-sm" onClick={() => setFilterPatient('')}>Clear</button>}
          </div>
          <button className="btn btn-primary" onClick={openCreate}><Plus size={14} /> Record Vitals</button>
        </div>
      </div>

      {/* Abnormal alert summary */}
      {vitals.filter(isAbnormal).length > 0 && (
        <div className="alert alert-danger" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <AlertTriangle size={16} />
          <strong>{vitals.filter(isAbnormal).length} abnormal reading(s)</strong> detected — please review highlighted rows.
        </div>
      )}

      <div className="card">
        <div className="table-wrapper">
          {loading ? <div className="loading-spinner"><div className="spinner" /></div>
          : vitals.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon"><Activity size={48} color="var(--slate-light)" /></div>
              <div className="empty-state-text">No vitals recorded yet</div>
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Patient</th><th>BP</th><th>Temp °C</th><th>Pulse</th>
                  <th>O₂ Sat%</th><th>Weight kg</th><th>Height cm</th>
                  <th>Recorded By</th><th>Date/Time</th><th>Alert</th><th>Notes</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {vitals.map(v => {
                  const abnormal = isAbnormal(v);
                  return (
                    <tr key={v.vital_id} style={{ background: abnormal ? 'rgba(239,68,68,0.05)' : 'inherit' }}>
                      <td style={{ fontWeight: 600 }}>{v.patient_name}</td>
                      <td style={{ fontWeight: 500 }}>{v.blood_pressure || '—'}</td>
                      <td style={{ color: v.temperature > 37.9 ? 'var(--danger)' : v.temperature < 36.1 ? 'var(--info)' : 'inherit', fontWeight: (v.temperature > 37.9 || v.temperature < 36.1) ? 700 : 400 }}>
                        {v.temperature || '—'}
                      </td>
                      <td style={{ color: (v.pulse < 60 || v.pulse > 100) ? 'var(--danger)' : 'inherit', fontWeight: (v.pulse < 60 || v.pulse > 100) ? 700 : 400 }}>
                        {v.pulse || '—'}
                      </td>
                      <td style={{ color: v.oxygen_saturation < 95 ? 'var(--danger)' : 'var(--success)', fontWeight: 600 }}>
                        {v.oxygen_saturation || '—'}
                      </td>
                      <td>{v.weight || '—'}</td>
                      <td>{v.height || '—'}</td>
                      <td style={{ fontSize: 12 }}>{v.recorded_by_name}</td>
                      <td style={{ fontSize: 11, whiteSpace: 'nowrap' }}>{v.recorded_at?.slice(0, 16)?.replace('T', ' ')}</td>
                      <td>
                        {abnormal
                          ? <span className="badge badge-danger">⚠️ Abnormal</span>
                          : <span className="badge badge-success">✓ Normal</span>}
                      </td>
                      <td style={{ fontSize: 11, color: 'var(--slate)', maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.notes || '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-secondary btn-sm btn-icon" onClick={() => openEdit(v)}><Edit2 size={12} /></button>
                          <button className="btn btn-danger btn-sm btn-icon" onClick={() => del(v.vital_id)}><Trash2 size={12} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Vitals Modal */}
      {modal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setModal(false)}>
          <div className="modal" style={{ maxWidth: 720 }}>
            <div className="modal-header">
              <div>
                <div className="modal-title">{editId ? 'Edit Vital Signs' : 'Record Vital Signs'}</div>
                <div style={{ fontSize: 11, color: 'var(--slate)' }}>CareConnect Hub — Nursing Module</div>
              </div>
              <button className="btn btn-secondary btn-sm btn-icon" onClick={() => setModal(false)}><X size={14} /></button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                {/* Patient dropdown — FK dropdown, Assessment 3 */}
                <div className="form-group">
                  <label className="form-label">Patient *</label>
                  <select className="form-control" value={form.patient_id}
                    onChange={e => f('patient_id', e.target.value)} disabled={!!editId}>
                    <option value="">-- Select Patient --</option>
                    {patients.map(p => <option key={p.patient_id} value={p.patient_id}>{p.full_name}</option>)}
                  </select>
                </div>
                {/* Admission dropdown — FK dropdown */}
                <div className="form-group">
                  <label className="form-label">Linked Admission</label>
                  <select className="form-control" value={form.admission_id}
                    onChange={e => f('admission_id', e.target.value)}>
                    <option value="">-- None (Outpatient) --</option>
                    {admissions
                      .filter(a => !form.patient_id || a.patient_id == form.patient_id)
                      .map(a => (
                        <option key={a.admission_id} value={a.admission_id}>
                          {a.ward_name} — Bed {a.bed_number}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* Date/Time picker — Assessment 3 non-textbox */}
              <div className="form-group">
                <label className="form-label">Reading Date & Time</label>
                <input className="form-control" type="datetime-local"
                  value={form.vitals_time} onChange={e => f('vitals_time', e.target.value)} />
              </div>

              {/* Vital signs grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 16 }}>
                {[
                  ['blood_pressure',    'Blood Pressure',     'e.g. 120/80'],
                  ['temperature',       'Temperature (°C)',   'e.g. 37.0'],
                  ['pulse',             'Pulse (bpm)',        'e.g. 72'],
                  ['oxygen_saturation', 'O₂ Saturation (%)', 'e.g. 98'],
                  ['weight',            'Weight (kg)',        'e.g. 70.0'],
                  ['height',            'Height (cm)',        'e.g. 175'],
                ].map(([k, label, ph]) => (
                  <div key={k} className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">{label}</label>
                    <input className="form-control" placeholder={ph}
                      value={form[k]} onChange={e => f(k, e.target.value)} />
                  </div>
                ))}
              </div>

              {/* Pain level range slider — Assessment 3 non-textbox control */}
              <div className="form-group">
                <label className="form-label">Pain Level: <strong style={{ color: form.pain_level > 7 ? 'var(--danger)' : form.pain_level > 4 ? 'var(--warning)' : 'var(--success)' }}>{form.pain_level}/10</strong></label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 11, color: 'var(--slate)' }}>No pain (0)</span>
                  <input type="range" min="0" max="10" step="1"
                    value={form.pain_level} onChange={e => f('pain_level', parseInt(e.target.value))}
                    style={{ flex: 1, accentColor: form.pain_level > 7 ? 'var(--danger)' : form.pain_level > 4 ? 'var(--warning)' : 'var(--success)' }} />
                  <span style={{ fontSize: 11, color: 'var(--slate)' }}>Worst (10)</span>
                </div>
              </div>

              {/* Radio buttons for patient position — Assessment 3 non-textbox */}
              <div className="form-group">
                <label className="form-label">Patient Position During Reading</label>
                <div className="radio-group">
                  {[['sitting', '🪑 Sitting'], ['lying', '🛏️ Lying'], ['standing', '🧍 Standing']].map(([v, l]) => (
                    <label key={v} className="radio-label">
                      <input type="radio" name="position" value={v}
                        checked={form.patient_position === v}
                        onChange={() => f('patient_position', v)} />
                      <span className="radio-custom" />{l}
                    </label>
                  ))}
                </div>
              </div>

              {/* Fasting checkbox */}
              <div className="form-group">
                <label className="checkbox-label">
                  <input type="checkbox" checked={form.is_fasting}
                    onChange={e => f('is_fasting', e.target.checked)} />
                  <span className="checkbox-custom" />
                  Patient is fasting
                </label>
              </div>

              <div className="form-group">
                <label className="form-label">Clinical Notes</label>
                <textarea className="form-control" rows={2}
                  placeholder="Any observations or clinical notes…"
                  value={form.notes} onChange={e => f('notes', e.target.value)} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={save} disabled={saving || !form.patient_id}>
                {saving ? 'Saving…' : <><Check size={14} /> Save Vitals</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
