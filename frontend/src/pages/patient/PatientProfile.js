import React, { useState, useEffect } from 'react';
import axios from 'axios';

export default function PatientProfile() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');

  useEffect(() => {
    axios.get('/api/patients/me/profile')
      .then(r => setProfile(r.data))
      .catch(err => setError(err.response?.data?.message || 'Could not load profile.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading-spinner"><div className="spinner" /></div>;

  if (error) return (
    <div className="page-body">
      <div className="alert alert-danger">{error}</div>
    </div>
  );

  if (!profile) return (
    <div className="page-body">
      <div className="empty-state">
        <div className="empty-state-icon">❌</div>
        <div className="empty-state-text">Profile not found</div>
        <div className="empty-state-sub">Please contact reception to register your medical profile.</div>
      </div>
    </div>
  );

  return (
    <div className="page-body">
      {/* Page title — Assessment 3 requirement */}
      <div className="page-title-bar">
        <h2 className="page-title">My Personal Profile</h2>
        <p className="page-subtitle">CareConnect Hub — Patient Portal | Personal &amp; Medical Information</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: 20 }}>
        {/* Profile photo card */}
        <div className="card" style={{ textAlign: 'center' }}>
          <div className="card-body">
            {profile.profile_image ? (
              <img
                src={profile.profile_image}
                alt={profile.full_name}
                style={{ width: 120, height: 120, borderRadius: '50%', objectFit: 'cover',
                         border: '4px solid var(--teal)', margin: '0 auto 16px', display: 'block' }}
                onError={e => { e.target.style.display = 'none'; }}
              />
            ) : (
              <div style={{ width: 120, height: 120, borderRadius: '50%', background: 'var(--teal-light)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            margin: '0 auto 16px', fontSize: 48 }}>
                🏥
              </div>
            )}
            <div style={{ fontWeight: 800, fontFamily: 'Syne', fontSize: 16 }}>{profile.full_name}</div>
            <div style={{ color: 'var(--slate)', fontSize: 13, marginTop: 4 }}>Patient</div>
            {profile.blood_type && (
              <div style={{ marginTop: 12, background: 'var(--danger-light)', borderRadius: 8,
                            padding: '6px 12px', display: 'inline-block', color: '#991b1b', fontWeight: 700 }}>
                🩸 Blood Type: {profile.blood_type}
              </div>
            )}
            {profile.allergies && profile.allergies !== 'None' && (
              <div style={{ marginTop: 8, background: 'var(--warning-light)', borderRadius: 8,
                            padding: '6px 12px', color: '#92400e', fontSize: 12, fontWeight: 600 }}>
                ⚠️ Allergies on file
              </div>
            )}
          </div>
        </div>

        {/* Details card */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Personal &amp; Medical Details</span>
          </div>
          <div className="card-body">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
              {[
                ['Full Name',         profile.full_name],
                ['Email Address',     profile.email],
                ['Phone Number',      profile.phone || '—'],
                ['Date of Birth',     profile.date_of_birth || '—'],
                ['Gender',            profile.gender || '—'],
                ['Blood Type',        profile.blood_type || 'Unknown'],
                ['Address / Province',profile.address || '—'],
                ['Known Allergies',   profile.allergies || 'None'],
                ['Emergency Contact', profile.emergency_contact || '—'],
                ['Emergency Phone',   profile.emergency_phone || '—'],
                ['Patient Since',     profile.registered_at?.slice(0, 10) || '—'],
              ].map(([label, value]) => (
                <div key={label}>
                  <div style={{ fontSize: 11, color: 'var(--slate)', fontWeight: 600,
                                textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 3 }}>
                    {label}
                  </div>
                  <div style={{ fontWeight: 500,
                                color: (label === 'Known Allergies' && value !== 'None') ? 'var(--danger)'
                                     : label === 'Blood Type' ? 'var(--danger)'
                                     : 'var(--navy)' }}>
                    {value}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 24, padding: 12, background: 'var(--info-light)',
                          borderRadius: 8, fontSize: 12, color: '#1e40af',
                          border: '1px solid #bfdbfe' }}>
              ℹ️ To update your personal information, please visit the reception desk or
              contact the hospital administration.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
