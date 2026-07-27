import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useParams, useNavigate } from 'react-router-dom';
import { Plus, Trash2, Check, ArrowLeft, AlertCircle } from 'lucide-react';

export default function DoctorConsultation() {
  const { id } = useParams();       // appointment_id
  const navigate = useNavigate();

  const [appointment,    setAppointment]    = useState(null);
  const [patient,        setPatient]        = useState(null);
  const [history,        setHistory]        = useState([]);
  const [vitals,         setVitals]         = useState([]);
  const [medications,    setMedications]    = useState([]);
  const [tab,            setTab]            = useState('consult');
  const [loading,        setLoading]        = useState(true);
  const [saving,         setSaving]         = useState(false);
  const [consultationId, setConsultationId] = useState(null);
  const [error,          setError]          = useState('');
  const [success,        setSuccess]        = useState('');

  const [form, setForm] = useState({
    diagnosis: '', treatment_notes: '',
    follow_up_required: false, admission_required: false,
  });

  const [prescItems, setPrescItems]  = useState([
    { medication_id: '', dosage: '', frequency: '', duration: '', quantity_prescribed: '' }
  ]);
  const [prescNotes, setPrescNotes]  = useState('');

  useEffect(() => {
    // FIX: single clean GET /api/appointments/:id (the new endpoint we added)
    axios.get(`/api/appointments/${id}`)
      .then(r => {
        const apt = r.data;
        setAppointment(apt);
        return Promise.all([
          axios.get(`/api/patients/${apt.patient_id}`),
          axios.get(`/api/patients/${apt.patient_id}/history`),
          axios.get(`/api/patients/${apt.patient_id}/vitals`),
          axios.get('/api/hospital/medications'),
        ]);
      })
      .then(([patRes, histRes, vitRes, medRes]) => {
        setPatient(patRes.data);
        setHistory(histRes.data);
        setVitals(vitRes.data);
        setMedications(medRes.data);
      })
      .catch(err => {
        setError(err.response?.data?.message || 'Failed to load appointment data.');
      })
      .finally(() => setLoading(false));
  }, [id]);

  const saveConsultation = async () => {
    if (!form.diagnosis.trim()) return setError('Diagnosis is required.');
    setError(''); setSaving(true);
    try {
      const res = await axios.post('/api/consultations', {
        appointment_id:    parseInt(id),
        patient_id:        appointment.patient_id,
        diagnosis:         form.diagnosis,
        treatment_notes:   form.treatment_notes,
        follow_up_required:form.follow_up_required,
        admission_required:form.admission_required,
      });
      setConsultationId(res.data.consultation_id);
      setSuccess('Consultation saved! You can now issue a prescription or finish.');
      setTab('prescription');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save consultation.');
    } finally { setSaving(false); }
  };

  const savePrescription = async () => {
    if (!consultationId) return setError('Save the consultation first.');
    const validItems = prescItems.filter(i => i.medication_id);
    if (!validItems.length) return setError('Add at least one medication.');
    setError(''); setSaving(true);
    try {
      await axios.post('/api/consultations/prescriptions', {
        consultation_id: consultationId,
        patient_id:      appointment.patient_id,
        notes:           prescNotes,
        items:           validItems.map(i => ({
          ...i,
          medication_id:      parseInt(i.medication_id),
          quantity_prescribed: parseInt(i.quantity_prescribed) || 0,
        })),
      });
      setSuccess('Prescription issued successfully! Redirecting…');
      setTimeout(() => navigate('/doctor'), 1800);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to issue prescription.');
    } finally { setSaving(false); }
  };

  const skipPrescription = () => {
    if (!consultationId) return setError('Save the consultation first.');
    setSuccess('Consultation complete — no prescription issued. Redirecting…');
    setTimeout(() => navigate('/doctor'), 1500);
  };

  const addItem = () =>
    setPrescItems(prev => [...prev, { medication_id: '', dosage: '', frequency: '', duration: '', quantity_prescribed: '' }]);

  const removeItem = i =>
    setPrescItems(prev => prev.filter((_, idx) => idx !== i));

  const updateItem = (i, k, v) =>
    setPrescItems(prev => prev.map((item, idx) => idx === i ? { ...item, [k]: v } : item));

  if (loading) return <div className="loading-spinner"><div className="spinner" /></div>;

  if (!appointment) return (
    <div className="page-body">
      <div className="alert alert-danger">
        <AlertCircle size={16} style={{ marginRight: 8 }} />
        Appointment not found or you do not have access.
      </div>
      <button className="btn btn-secondary" onClick={() => navigate('/doctor')} style={{ marginTop: 12 }}>
        <ArrowLeft size={14} /> Back to Dashboard
      </button>
    </div>
  );

  const latestVital = vitals[0];

  return (
    <div className="page-body">
      {/* Page title */}
      <div className="page-title-bar">
        <h2 className="page-title">Patient Consultation</h2>
        <p className="page-subtitle">CareConnect Hub — Doctor Module | {appointment.appointment_date} at {appointment.appointment_time?.slice(0,5)}</p>
      </div>

      <div style={{ marginBottom: 16 }}>
        <button className="btn btn-secondary btn-sm" onClick={() => navigate('/doctor')}>
          <ArrowLeft size={13} /> Back to Dashboard
        </button>
      </div>

      {error   && <div className="alert alert-danger"  style={{ marginBottom: 16 }}><AlertCircle size={14} style={{ marginRight: 6 }} />{error}</div>}
      {success && <div className="alert alert-success" style={{ marginBottom: 16 }}>✅ {success}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 20 }}>

        {/* ── Left panel: patient info ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header"><span className="card-title">👤 Patient Info</span></div>
            <div className="card-body">
              {patient && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {[
                    ['Name',       patient.full_name],
                    ['DOB',        patient.date_of_birth || '—'],
                    ['Gender',     patient.gender || '—'],
                    ['Blood Type', patient.blood_type || '—'],
                    ['Allergies',  patient.allergies || 'None'],
                    ['Phone',      patient.phone || '—'],
                    ['Emergency',  patient.emergency_contact
                                    ? `${patient.emergency_contact} (${patient.emergency_phone})`
                                    : '—'],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <div style={{ fontSize: 10, color: 'var(--slate)', fontWeight: 700,
                                    textTransform: 'uppercase', letterSpacing: '0.06em' }}>{k}</div>
                      <div style={{ fontWeight: 500, marginTop: 1,
                                    color: k === 'Allergies' && v !== 'None' ? 'var(--danger)' : 'inherit' }}>
                        {v}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {latestVital && (
            <div className="card">
              <div className="card-header"><span className="card-title">💓 Latest Vitals</span></div>
              <div className="card-body">
                {[
                  ['Blood Pressure', latestVital.blood_pressure],
                  ['Temperature',    latestVital.temperature ? `${latestVital.temperature}°C` : '—'],
                  ['Pulse',          latestVital.pulse ? `${latestVital.pulse} bpm` : '—'],
                  ['O₂ Saturation',  latestVital.oxygen_saturation ? `${latestVital.oxygen_saturation}%` : '—'],
                  ['Weight',         latestVital.weight ? `${latestVital.weight} kg` : '—'],
                  ['Pain Level',     latestVital.pain_level !== null ? `${latestVital.pain_level}/10` : '—'],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between',
                                        padding: '5px 0', borderBottom: '1px solid var(--border)',
                                        fontSize: 13 }}>
                    <span style={{ color: 'var(--slate)' }}>{k}</span>
                    <span style={{ fontWeight: 600 }}>{v || '—'}</span>
                  </div>
                ))}
                <div style={{ fontSize: 10, color: 'var(--slate)', marginTop: 6 }}>
                  Recorded: {latestVital.recorded_at?.slice(0,16)?.replace('T', ' ')}
                  {latestVital.is_fasting && ' · Fasting'}
                  {latestVital.patient_position && ` · ${latestVital.patient_position}`}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Right panel: tabs ── */}
        <div>
          <div className="tabs" style={{ marginBottom: 16 }}>
            {[
              ['consult',      '🩺 Consultation'],
              ['history',      '📋 Medical History'],
              ['prescription', '💊 Prescription'],
            ].map(([t, label]) => (
              <button key={t} className={`tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
                {label}
              </button>
            ))}
          </div>

          {/* Consultation form */}
          {tab === 'consult' && (
            <div className="card">
              <div className="card-header">
                <span className="card-title">Record Consultation</span>
                {appointment.reason && (
                  <span style={{ fontSize: 12, color: 'var(--slate)' }}>
                    Reason: {appointment.reason}
                  </span>
                )}
              </div>
              <div className="card-body">
                <div className="form-group">
                  <label className="form-label">Diagnosis *</label>
                  <input className="form-control" placeholder="Enter primary diagnosis"
                    value={form.diagnosis}
                    onChange={e => setForm({ ...form, diagnosis: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Treatment Notes / Clinical Findings</label>
                  <textarea className="form-control" rows={5}
                    placeholder="Document symptoms, exam findings, treatment plan…"
                    value={form.treatment_notes}
                    onChange={e => setForm({ ...form, treatment_notes: e.target.value })} />
                </div>
                <div style={{ display: 'flex', gap: 24, marginBottom: 20 }}>
                  <label className="checkbox-label">
                    <input type="checkbox"
                      checked={form.follow_up_required}
                      onChange={e => setForm({ ...form, follow_up_required: e.target.checked })} />
                    <span className="checkbox-custom" />
                    Follow-up required
                  </label>
                  <label className="checkbox-label">
                    <input type="checkbox"
                      checked={form.admission_required}
                      onChange={e => setForm({ ...form, admission_required: e.target.checked })} />
                    <span className="checkbox-custom" />
                    <span style={{ color: form.admission_required ? 'var(--danger)' : 'inherit',
                                   fontWeight: form.admission_required ? 700 : 400 }}>
                      Admission required
                    </span>
                  </label>
                </div>
                <button className="btn btn-primary" onClick={saveConsultation}
                  disabled={saving || !!consultationId || !form.diagnosis.trim()}>
                  {consultationId
                    ? <><Check size={14} /> Consultation Saved</>
                    : saving ? 'Saving…' : 'Save Consultation & Continue'}
                </button>
              </div>
            </div>
          )}

          {/* Medical history */}
          {tab === 'history' && (
            <div className="card">
              <div className="card-header">
                <span className="card-title">Medical History</span>
                <span style={{ fontSize: 12, color: 'var(--slate)' }}>{history.length} previous consultation(s)</span>
              </div>
              <div className="table-wrapper">
                {history.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-state-icon">📋</div>
                    <div className="empty-state-text">No previous consultations on record</div>
                  </div>
                ) : (
                  <table>
                    <thead>
                      <tr><th>Date</th><th>Doctor</th><th>Diagnosis</th><th>Treatment</th><th>Follow-up</th></tr>
                    </thead>
                    <tbody>
                      {history.map(h => (
                        <tr key={h.consultation_id}>
                          <td style={{ whiteSpace: 'nowrap' }}>{h.consultation_date?.slice(0,10)}</td>
                          <td>{h.doctor_name}</td>
                          <td style={{ fontWeight: 600 }}>{h.diagnosis}</td>
                          <td style={{ color: 'var(--slate)', maxWidth: 180, overflow: 'hidden',
                                       textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {h.treatment_notes || '—'}
                          </td>
                          <td>
                            <span className={`badge ${h.follow_up_required ? 'badge-warning' : 'badge-slate'}`}>
                              {h.follow_up_required ? 'Yes' : 'No'}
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

          {/* Prescription */}
          {tab === 'prescription' && (
            <div className="card">
              <div className="card-header">
                <span className="card-title">Issue Prescription</span>
                <button className="btn btn-secondary btn-sm" onClick={addItem}>
                  <Plus size={13} /> Add Medication
                </button>
              </div>
              <div className="card-body">
                {!consultationId && (
                  <div className="alert alert-warning">
                    ⚠️ Please save the consultation first before issuing a prescription.
                  </div>
                )}

                {prescItems.map((item, i) => (
                  <div key={i} className="dispense-row">
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                      <span style={{ fontWeight: 600, fontSize: 13 }}>Medication {i + 1}</span>
                      {prescItems.length > 1 && (
                        <button className="btn btn-danger btn-sm btn-icon" onClick={() => removeItem(i)}>
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>

                    {/* FK dropdown for medication */}
                    <div className="form-group" style={{ marginBottom: 10 }}>
                      <label className="form-label">Medication *</label>
                      <select className="form-control" value={item.medication_id}
                        onChange={e => updateItem(i, 'medication_id', e.target.value)}>
                        <option value="">-- Select Medication --</option>
                        {medications.map(m => (
                          <option key={m.medication_id} value={m.medication_id}>
                            {m.name} ({m.generic_name}) · Stock: {m.stock_quantity} {m.unit}
                            {m.stock_quantity === 0 ? ' ⚠️ OUT OF STOCK' : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10 }}>
                      {[
                        ['dosage',              'Dosage',   '500mg'],
                        ['frequency',           'Frequency','Twice daily'],
                        ['duration',            'Duration', '7 days'],
                        ['quantity_prescribed', 'Qty',      '14'],
                      ].map(([k, label, ph]) => (
                        <div key={k} className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label">{label}</label>
                          <input className="form-control" placeholder={ph}
                            value={item[k]} onChange={e => updateItem(i, k, e.target.value)} />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                <div className="form-group" style={{ marginTop: 14 }}>
                  <label className="form-label">Pharmacist Notes (optional)</label>
                  <textarea className="form-control" rows={2}
                    placeholder="Special instructions for the pharmacist…"
                    value={prescNotes} onChange={e => setPrescNotes(e.target.value)} />
                </div>

                <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
                  <button className="btn btn-primary" onClick={savePrescription}
                    disabled={saving || !consultationId}>
                    {saving ? 'Issuing…' : <><Check size={14} /> Issue Prescription</>}
                  </button>
                  <button className="btn btn-secondary" onClick={skipPrescription}
                    disabled={saving || !consultationId}>
                    Skip — No Prescription Needed
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
