import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Bed, Activity, Users, Building2 } from 'lucide-react';

export default function NurseDashboard() {
  const [wards, setWards] = useState([]);
  const [admissions, setAdmissions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      axios.get('/api/hospital/wards'),
      axios.get('/api/hospital/admissions?status=admitted')
    ]).then(([w, a]) => { setWards(w.data); setAdmissions(a.data); }).finally(() => setLoading(false));
  }, []);

  const totalBeds = wards.reduce((s, w) => s + w.total_beds, 0);
  const availableBeds = wards.reduce((s, w) => s + w.available_beds, 0);
  const occupancy = totalBeds > 0 ? Math.round(((totalBeds - availableBeds) / totalBeds) * 100) : 0;

  const STATUS_BADGE = { admitted: 'badge-success', waiting: 'badge-warning', discharged: 'badge-slate' };

  if (loading) return <div className="loading-spinner"><div className="spinner" /></div>;

  return (
    <div className="page-body">
      <div className="page-header">
        <div><h1>Nurse Dashboard</h1><p>Ward overview and patient management</p></div>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        {[
          { label: 'Total Beds', value: totalBeds, icon: Bed, color: '#3b82f6', bg: '#eff6ff' },
          { label: 'Available Beds', value: availableBeds, icon: Bed, color: '#10b981', bg: '#ecfdf5' },
          { label: 'Active Patients', value: admissions.length, icon: Users, color: '#f97316', bg: '#fff7ed' },
          { label: 'Occupancy Rate', value: `${occupancy}%`, icon: Activity, color: '#8b5cf6', bg: '#f5f3ff' },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <div className="stat-card" key={label}>
            <div className="stat-icon" style={{ background: bg }}><Icon size={22} color={color} /></div>
            <div className="stat-info">
              <div className="stat-value" style={{ color }}>{value}</div>
              <div className="stat-label">{label}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        {/* Ward Summary */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Ward Summary</span>
            <a href="/nurse/wards" className="btn btn-secondary btn-sm">Manage</a>
          </div>
          <div className="table-wrapper">
            <table>
              <thead><tr><th>Ward</th><th>Type</th><th>Available</th><th>Total</th><th>Occupancy</th></tr></thead>
              <tbody>
                {wards.map(w => {
                  const occ = Math.round(((w.total_beds - w.available_beds) / w.total_beds) * 100);
                  return (
                    <tr key={w.ward_id}>
                      <td style={{ fontWeight: 500 }}>{w.ward_name}</td>
                      <td><span className="badge badge-slate">{w.ward_type}</span></td>
                      <td><span style={{ color: w.available_beds === 0 ? 'var(--danger)' : 'var(--success)', fontWeight: 600 }}>{w.available_beds}</span></td>
                      <td>{w.total_beds}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ flex: 1, height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
                            <div style={{ width: `${occ}%`, height: '100%', background: occ > 80 ? 'var(--danger)' : occ > 60 ? 'var(--warning)' : 'var(--success)', borderRadius: 3 }} />
                          </div>
                          <span style={{ fontSize: 11, fontWeight: 600 }}>{occ}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Active Admissions */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Active Patients</span>
            <a href="/nurse/admissions" className="btn btn-secondary btn-sm">All Admissions</a>
          </div>
          <div className="table-wrapper">
            {admissions.length === 0 ? (
              <div className="empty-state"><div className="empty-state-icon">🛏️</div><div className="empty-state-text">No active admissions</div></div>
            ) : (
              <table>
                <thead><tr><th>Patient</th><th>Ward</th><th>Bed</th><th>Doctor</th><th>Since</th></tr></thead>
                <tbody>
                  {admissions.slice(0, 8).map(a => (
                    <tr key={a.admission_id}>
                      <td style={{ fontWeight: 500 }}>{a.patient_name}</td>
                      <td style={{ fontSize: 12 }}>{a.ward_name || '—'}</td>
                      <td><span className="badge badge-info">{a.bed_number || '—'}</span></td>
                      <td style={{ fontSize: 12 }}>{a.doctor_name}</td>
                      <td style={{ fontSize: 12, color: 'var(--slate)' }}>{a.admission_date?.slice(0, 10)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
