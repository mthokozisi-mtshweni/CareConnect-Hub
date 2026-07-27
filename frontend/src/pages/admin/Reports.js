import React, { useState } from 'react';
import axios from 'axios';
import { FileText, Download, Search } from 'lucide-react';

const REPORT_TYPES = [
  { value: 'appointments',  label: 'Appointments Report',  icon: '📅', color: '#3b82f6' },
  { value: 'admissions',    label: 'Admissions Report',    icon: '🏥', color: '#10b981' },
  { value: 'prescriptions', label: 'Prescriptions Report', icon: '💊', color: '#ec4899' },
  { value: 'consultations', label: 'Consultations Report', icon: '🩺', color: '#8b5cf6' },
];

const STATUS_BADGE = {
  scheduled: 'badge-info', completed: 'badge-success', cancelled: 'badge-danger',
  admitted: 'badge-success', discharged: 'badge-slate', waiting: 'badge-warning',
  pending: 'badge-warning', dispensed: 'badge-success', partially_dispensed: 'badge-warning',
  'walk-in': 'badge-purple'
};

export default function Reports() {
  const [type, setType] = useState('appointments');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [generated, setGenerated] = useState(false);

  const generate = async () => {
    setLoading(true);
    try {
      const params = { type };
      if (fromDate) params.from_date = fromDate;
      if (toDate) params.to_date = toDate;
      const res = await axios.get('/api/hospital/reports', { params });
      setData(res.data);
      setGenerated(true);
    } catch (err) {
      alert('Failed to generate report');
    } finally { setLoading(false); }
  };

  const downloadCSV = () => {
    if (!data.length) return;
    const headers = Object.keys(data[0]);
    const rows = data.map(r => headers.map(h => `"${r[h] ?? ''}"`).join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${type}_report_${new Date().toISOString().split('T')[0]}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  const renderTable = () => {
    if (!data.length) return <div className="empty-state"><div className="empty-state-icon">📋</div><div className="empty-state-text">No data for selected filters</div></div>;

    if (type === 'appointments') {
      return (
        <table>
          <thead><tr><th>#</th><th>Date</th><th>Time</th><th>Patient</th><th>Doctor</th><th>Specialization</th><th>Reason</th><th>Status</th></tr></thead>
          <tbody>
            {data.map((r, i) => (
              <tr key={r.appointment_id}>
                <td style={{ color: 'var(--slate)', fontSize: 12 }}>{i + 1}</td>
                <td>{r.appointment_date}</td>
                <td>{r.appointment_time?.slice(0, 5)}</td>
                <td style={{ fontWeight: 500 }}>{r.patient_name}</td>
                <td>{r.doctor_name}</td>
                <td style={{ color: 'var(--slate)' }}>{r.specialization}</td>
                <td style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.reason || '—'}</td>
                <td><span className={`badge ${STATUS_BADGE[r.status] || 'badge-slate'}`}>{r.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    }

    if (type === 'admissions') {
      return (
        <table>
          <thead><tr><th>#</th><th>Admission Date</th><th>Patient</th><th>Doctor</th><th>Ward</th><th>Bed</th><th>Reason</th><th>Status</th><th>Discharge</th></tr></thead>
          <tbody>
            {data.map((r, i) => (
              <tr key={r.admission_id}>
                <td style={{ color: 'var(--slate)', fontSize: 12 }}>{i + 1}</td>
                <td>{r.admission_date?.slice(0, 10)}</td>
                <td style={{ fontWeight: 500 }}>{r.patient_name}</td>
                <td>{r.doctor_name}</td>
                <td>{r.ward_name || '—'}</td>
                <td>{r.bed_number || '—'}</td>
                <td style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.reason || '—'}</td>
                <td><span className={`badge ${STATUS_BADGE[r.status] || 'badge-slate'}`}>{r.status}</span></td>
                <td>{r.discharge_date ? r.discharge_date.slice(0, 10) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    }

    if (type === 'prescriptions') {
      return (
        <table>
          <thead><tr><th>#</th><th>Issue Date</th><th>Patient</th><th>Doctor</th><th>Diagnosis</th><th>Status</th></tr></thead>
          <tbody>
            {data.map((r, i) => (
              <tr key={r.prescription_id}>
                <td style={{ color: 'var(--slate)', fontSize: 12 }}>{i + 1}</td>
                <td>{r.issue_date?.slice(0, 10)}</td>
                <td style={{ fontWeight: 500 }}>{r.patient_name}</td>
                <td>{r.doctor_name}</td>
                <td>{r.diagnosis}</td>
                <td><span className={`badge ${STATUS_BADGE[r.status] || 'badge-slate'}`}>{r.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    }
    if (type === 'consultations') {
      return (
        <table>
          <thead><tr><th>#</th><th>Date</th><th>Patient</th><th>Doctor</th><th>Specialization</th><th>Diagnosis</th><th>Follow-up</th><th>Admission</th></tr></thead>
          <tbody>
            {data.map((r, i) => (
              <tr key={r.consultation_id}>
                <td style={{ color: 'var(--slate)', fontSize: 12 }}>{i + 1}</td>
                <td style={{ whiteSpace: 'nowrap' }}>{r.consultation_date?.slice(0, 10)}</td>
                <td style={{ fontWeight: 500 }}>{r.patient_name}</td>
                <td>{r.doctor_name}</td>
                <td style={{ color: 'var(--slate)', fontSize: 12 }}>{r.specialization}</td>
                <td style={{ fontWeight: 600, color: 'var(--teal)' }}>{r.diagnosis}</td>
                <td><span className={`badge ${r.follow_up_required ? 'badge-warning' : 'badge-slate'}`}>{r.follow_up_required ? 'Yes' : 'No'}</span></td>
                <td><span className={`badge ${r.admission_required ? 'badge-danger' : 'badge-slate'}`}>{r.admission_required ? 'Yes' : 'No'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    }
  };

  return (
    <div className="page-body">
      <div className="page-header">
        <div className="page-header-row">
          <div>
            <h1>Reports</h1>
            <p>Generate and export hospital data reports</p>
          </div>
        </div>
      </div>

      {/* Report Type Selector */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 20 }}>
        {REPORT_TYPES.map(r => (
          <div key={r.value}
            onClick={() => { setType(r.value); setGenerated(false); setData([]); }}
            style={{ background: 'white', border: `2px solid ${type === r.value ? r.color : 'var(--border)'}`, borderRadius: 12, padding: '16px 18px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12, transition: 'all 0.15s' }}>
            <span style={{ fontSize: 28 }}>{r.icon}</span>
            <div>
              <div style={{ fontWeight: 700, fontFamily: 'Syne', fontSize: 14, color: type === r.value ? r.color : 'var(--navy)' }}>{r.label}</div>
              <div style={{ fontSize: 12, color: 'var(--slate)' }}>{type === r.value ? 'Selected' : 'Click to select'}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-body" style={{ padding: '16px 20px' }}>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">From Date</label>
              <input className="form-control" type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">To Date</label>
              <input className="form-control" type="date" value={toDate} onChange={e => setToDate(e.target.value)} />
            </div>
            <button className="btn btn-primary" onClick={generate} disabled={loading}>
              {loading ? 'Generating…' : <><Search size={14} /> Generate Report</>}
            </button>
            {generated && data.length > 0 && (
              <button className="btn btn-secondary" onClick={downloadCSV}><Download size={14} /> Export CSV</button>
            )}
          </div>
        </div>
      </div>

      {/* Results */}
      {generated && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              {REPORT_TYPES.find(r => r.value === type)?.label} — {data.length} record{data.length !== 1 ? 's' : ''}
            </span>
            {data.length > 0 && (
              <button className="btn btn-secondary btn-sm" onClick={downloadCSV}><Download size={13} /> CSV</button>
            )}
          </div>
          <div className="table-wrapper">
            {loading ? <div className="loading-spinner"><div className="spinner" /></div> : renderTable()}
          </div>
        </div>
      )}

      {!generated && (
        <div className="card">
          <div className="card-body">
            <div className="empty-state">
              <div className="empty-state-icon"><FileText size={48} color="var(--slate-light)" /></div>
              <div className="empty-state-text">Select a report type and click Generate</div>
              <div className="empty-state-sub">You can filter by date range before generating</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
