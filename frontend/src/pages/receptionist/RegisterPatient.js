import React, { useState } from 'react';
import axios from 'axios';
import { UserPlus, Check, Camera, AlertCircle } from 'lucide-react';

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const PROVINCES = ['Gauteng', 'Western Cape', 'KwaZulu-Natal', 'Eastern Cape', 'Limpopo', 'Mpumalanga', 'North West', 'Free State', 'Northern Cape'];

// Default values pre-filled as per Assessment 3 requirement
const defaultUser = { full_name: '', email: '', phone: '', username: '', password: '' };
const defaultPatient = {
  date_of_birth: '', gender: 'Male',              // radio default
  province: 'Mpumalanga',                          // dropdown default
  address: '', blood_type: 'O+',                   // dropdown default
  allergies: '', has_allergies: false,             // checkbox default
  emergency_contact: '', emergency_phone: '',
  consent_given: false,
};

export default function RegisterPatient() {
  const [step, setStep]         = useState(1);
  const [userForm, setUserForm] = useState(defaultUser);
  const [patForm, setPatForm]   = useState(defaultPatient);
  const [newUserId, setNewUserId] = useState(null);
  const [saving, setSaving]     = useState(false);
  const [error, setError]       = useState('');
  const [done, setDone]         = useState(false);
  const [patientName, setPatientName] = useState('');

  const uf = (k, v) => setUserForm(p => ({ ...p, [k]: v }));
  const pf = (k, v) => setPatForm(p => ({ ...p, [k]: v }));

  // Step 1: create user account
  const createUser = async () => {
    if (!userForm.full_name || !userForm.email || !userForm.username || !userForm.password)
      return setError('Please fill in all required fields.');
    setError(''); setSaving(true);
    try {
      const res = await axios.post('/api/users', {
        ...userForm, role: 'patient',
        gender: patForm.gender,
        date_of_birth: patForm.date_of_birth || null,
        blood_type: patForm.blood_type,
        allergies: patForm.has_allergies ? patForm.allergies : 'None',
        address: `${patForm.address}, ${patForm.province}`,
        emergency_contact: patForm.emergency_contact,
        emergency_phone: patForm.emergency_phone,
      });
      setNewUserId(res.data.patient_id);
      setPatientName(userForm.full_name);
      setDone(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.');
    } finally { setSaving(false); }
  };

  if (done) return (
    <div className="page-body">
      <div className="page-title-bar">
        <h2 className="page-title">✅ Patient Registration Complete</h2>
        <p className="page-subtitle">CareConnect Hub — Patient Registration</p>
      </div>
      <div style={{ maxWidth: 500, margin: '40px auto', textAlign: 'center' }}>
        <div style={{ width: 80, height: 80, background: 'var(--success-light)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px', fontSize: 40 }}>✅</div>
        <h2 style={{ marginBottom: 8 }}>Patient Registered!</h2>
        <p style={{ color: 'var(--slate)', marginBottom: 24 }}>
          <strong>{patientName}</strong> has been successfully registered in the system.
        </p>
        <div style={{ background: 'var(--success-light)', borderRadius: 10, padding: '14px 18px', marginBottom: 24, fontSize: 13, color: '#065f46', textAlign: 'left' }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Registration Summary</div>
          <div>Username: <strong>{userForm.username}</strong></div>
          <div>Blood Type: <strong>{patForm.blood_type}</strong></div>
          <div>Gender: <strong>{patForm.gender}</strong></div>
          <div>Province: <strong>{patForm.province}</strong></div>
          <div>Allergies: <strong>{patForm.has_allergies ? patForm.allergies : 'None'}</strong></div>
        </div>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          <button className="btn btn-primary" onClick={() => { setStep(1); setUserForm(defaultUser); setPatForm(defaultPatient); setNewUserId(null); setDone(false); }}>
            <UserPlus size={14} /> Register Another
          </button>
          <a href="/receptionist/appointments" className="btn btn-secondary">Book Appointment →</a>
        </div>
      </div>
    </div>
  );

  return (
    <div className="page-body">
      {/* Page Title — Assessment 3 requirement */}
      <div className="page-title-bar">
        <h2 className="page-title">Register New Patient</h2>
        <p className="page-subtitle">CareConnect Hub — Patient Registration Module | Step {step} of 2</p>
      </div>

      {/* Step indicator */}
      <div className="step-bar">
        {[{ n: 1, label: 'Account & Personal Details' }, { n: 2, label: 'Medical Information' }].map((s, i, arr) => (
          <React.Fragment key={s.n}>
            <div className={`step-item ${step >= s.n ? 'active' : ''} ${step > s.n ? 'done' : ''}`}>
              <div className="step-circle">{step > s.n ? '✓' : s.n}</div>
              <span className="step-label">{s.label}</span>
            </div>
            {i < arr.length - 1 && <div className="step-line" style={{ flex: 1, height: 2, background: step > s.n ? 'var(--success)' : 'var(--border)', margin: '0 12px' }} />}
          </React.Fragment>
        ))}
      </div>

      {error && <div className="alert alert-danger"><AlertCircle size={14} /> {error}</div>}

      {step === 1 && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          {/* Account Details Card */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">👤 Account Details</span>
            </div>
            <div className="card-body">
              {[
                ['full_name', 'Full Name *', 'text', 'e.g. Sipho Mokoena'],
                ['email',     'Email Address *', 'email', 'patient@email.com'],
                ['phone',     'Phone Number', 'tel', '072-000-0000'],
                ['username',  'Username *', 'text', 'smokoena'],
                ['password',  'Temporary Password *', 'password', 'Min 6 characters'],
              ].map(([k, label, type, ph]) => (
                <div className="form-group" key={k}>
                  <label className="form-label">{label}</label>
                  <input className="form-control" type={type} placeholder={ph}
                    value={userForm[k]} onChange={e => uf(k, e.target.value)} />
                </div>
              ))}
            </div>
          </div>

          {/* Personal Details Card */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">📋 Personal Details</span>
            </div>
            <div className="card-body">
              {/* Date picker — Assessment 3 non-textbox control */}
              <div className="form-group">
                <label className="form-label">Date of Birth</label>
                <input className="form-control" type="date" value={patForm.date_of_birth}
                  onChange={e => pf('date_of_birth', e.target.value)}
                  max={new Date().toISOString().split('T')[0]} />
              </div>

              {/* Radio buttons for gender — Assessment 3 non-textbox control */}
              <div className="form-group">
                <label className="form-label">Gender *</label>
                <div className="radio-group">
                  {['Male', 'Female', 'Other'].map(g => (
                    <label key={g} className="radio-label">
                      <input type="radio" name="gender" value={g}
                        checked={patForm.gender === g}
                        onChange={() => pf('gender', g)} />
                      <span className="radio-custom" />
                      {g}
                    </label>
                  ))}
                </div>
              </div>

              {/* Dropdown for blood type — FK-style dropdown, Assessment 3 */}
              <div className="form-group">
                <label className="form-label">Blood Type</label>
                <select className="form-control" value={patForm.blood_type} onChange={e => pf('blood_type', e.target.value)}>
                  <option value="">-- Unknown --</option>
                  {BLOOD_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>

              {/* Dropdown for province */}
              <div className="form-group">
                <label className="form-label">Province</label>
                <select className="form-control" value={patForm.province} onChange={e => pf('province', e.target.value)}>
                  {PROVINCES.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Street Address</label>
                <textarea className="form-control" rows={2} placeholder="Street, suburb, city"
                  value={patForm.address} onChange={e => pf('address', e.target.value)} />
              </div>

              <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
                <button className="btn btn-secondary" disabled>← Back</button>
                <button className="btn btn-primary" onClick={() => setStep(2)} disabled={!userForm.full_name || !userForm.email || !userForm.username || !userForm.password}>
                  Next: Medical Info →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          <div className="card">
            <div className="card-header"><span className="card-title">🏥 Medical Information</span></div>
            <div className="card-body">
              {/* Checkbox for allergies — Assessment 3 non-textbox control */}
              <div className="form-group">
                <label className="checkbox-label">
                  <input type="checkbox" checked={patForm.has_allergies}
                    onChange={e => pf('has_allergies', e.target.checked)} />
                  <span className="checkbox-custom" />
                  Patient has known allergies
                </label>
              </div>
              {patForm.has_allergies && (
                <div className="form-group">
                  <label className="form-label">Allergy Details *</label>
                  <textarea className="form-control" rows={2} placeholder="e.g. Penicillin, Sulfa drugs…"
                    value={patForm.allergies} onChange={e => pf('allergies', e.target.value)} />
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Emergency Contact Name</label>
                <input className="form-control" placeholder="Next of kin full name"
                  value={patForm.emergency_contact} onChange={e => pf('emergency_contact', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Emergency Contact Phone</label>
                <input className="form-control" type="tel" placeholder="072-000-0000"
                  value={patForm.emergency_phone} onChange={e => pf('emergency_phone', e.target.value)} />
              </div>

              {/* Consent checkbox — Assessment 3 non-textbox control */}
              <div className="form-group">
                <label className="checkbox-label" style={{ alignItems: 'flex-start', gap: 10 }}>
                  <input type="checkbox" checked={patForm.consent_given}
                    onChange={e => pf('consent_given', e.target.checked)} style={{ marginTop: 3 }} />
                  <span className="checkbox-custom" style={{ marginTop: 3 }} />
                  <span style={{ fontSize: 12, color: 'var(--slate)', lineHeight: 1.5 }}>
                    I confirm that the patient has given consent for their information to be stored and processed by CareConnect Hub Hospital Management System in accordance with POPIA.
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* Summary panel */}
          <div className="card">
            <div className="card-header"><span className="card-title">📝 Registration Summary</span></div>
            <div className="card-body">
              {/* Data-bound summary display — Assessment 3 */}
              <div style={{ background: 'var(--bg)', borderRadius: 10, padding: 16, marginBottom: 16 }}>
                <div style={{ fontWeight: 700, marginBottom: 12, color: 'var(--teal)', fontSize: 14 }}>Patient Profile Preview</div>
                {[
                  ['Full Name',    userForm.full_name  || '—'],
                  ['Username',     userForm.username   || '—'],
                  ['Email',        userForm.email      || '—'],
                  ['Phone',        userForm.phone      || '—'],
                  ['Date of Birth',patForm.date_of_birth || '—'],
                  ['Gender',       patForm.gender],
                  ['Blood Type',   patForm.blood_type  || 'Unknown'],
                  ['Province',     patForm.province],
                  ['Allergies',    patForm.has_allergies ? patForm.allergies || 'Not specified' : 'None'],
                  ['Emergency',    patForm.emergency_contact || '—'],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                    <span style={{ color: 'var(--slate)' }}>{k}</span>
                    <span style={{ fontWeight: 600, maxWidth: 180, textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v}</span>
                  </div>
                ))}
              </div>

              {!patForm.consent_given && (
                <div className="alert alert-warning" style={{ fontSize: 12 }}>
                  ⚠️ Patient consent is required to complete registration.
                </div>
              )}

              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn btn-secondary" onClick={() => setStep(1)}>← Back</button>
                <button className="btn btn-primary" onClick={createUser}
                  disabled={saving || !patForm.consent_given}
                  style={{ flex: 1, justifyContent: 'center' }}>
                  {saving ? 'Registering…' : <><Check size={14} /> Complete Registration</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
