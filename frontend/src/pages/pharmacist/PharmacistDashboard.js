import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Package, AlertTriangle, CheckCircle, Clock } from 'lucide-react';

export default function PharmacistDashboard() {
  const [prescriptions, setPrescriptions] = useState([]);
  const [medications, setMedications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      axios.get('/api/consultations/prescriptions'),
      axios.get('/api/hospital/medications')
    ]).then(([p, m]) => { setPrescriptions(p.data); setMedications(m.data); }).finally(() => setLoading(false));
  }, []);

  const pending = prescriptions.filter(p => p.status === 'pending' || p.status === 'partially_dispensed');
  const dispensed = prescriptions.filter(p => p.status === 'dispensed');
  const lowStock = medications.filter(m => m.stock_quantity <= m.reorder_level);
  const outOfStock = medications.filter(m => m.stock_quantity === 0);

  if (loading) return <div className="loading-spinner"><div className="spinner" /></div>;

  return (
    <div className="page-body">
      <div className="page-header">
        <div><h1>Pharmacy Dashboard</h1><p>Prescription queue and drug inventory overview</p></div>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        {[
          { label: 'Pending Dispense', value: pending.length, icon: Clock, color: '#f59e0b', bg: '#fffbeb' },
          { label: 'Dispensed Today', value: dispensed.length, icon: CheckCircle, color: '#10b981', bg: '#ecfdf5' },
          { label: 'Low Stock Items', value: lowStock.length, icon: AlertTriangle, color: '#f97316', bg: '#fff7ed' },
          { label: 'Out of Stock', value: outOfStock.length, icon: Package, color: '#ef4444', bg: '#fef2f2' },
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

      <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: 20 }}>
        {/* Pending Prescriptions */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Prescription Queue</span>
            <a href="/pharmacist/dispense" className="btn btn-primary btn-sm">Dispense →</a>
          </div>
          <div className="table-wrapper">
            {pending.length === 0 ? (
              <div className="empty-state" style={{ padding: 30 }}>
                <div style={{ fontSize: 36 }}>✅</div>
                <div className="empty-state-text">Queue is clear!</div>
                <div className="empty-state-sub">No pending prescriptions</div>
              </div>
            ) : (
              <table>
                <thead><tr><th>Patient</th><th>Doctor</th><th>Diagnosis</th><th>Date</th><th>Status</th></tr></thead>
                <tbody>
                  {pending.map(p => (
                    <tr key={p.prescription_id}>
                      <td style={{ fontWeight: 600 }}>{p.patient_name}</td>
                      <td style={{ fontSize: 12 }}>{p.doctor_name}</td>
                      <td style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.diagnosis}</td>
                      <td style={{ fontSize: 12, color: 'var(--slate)' }}>{p.issue_date?.slice(0, 10)}</td>
                      <td><span className={`badge ${p.status === 'pending' ? 'badge-warning' : 'badge-info'}`}>{p.status.replace('_', ' ')}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Stock Alerts */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">⚠️ Stock Alerts</span>
            <a href="/pharmacist/inventory" className="btn btn-secondary btn-sm">Inventory</a>
          </div>
          <div style={{ maxHeight: 340, overflowY: 'auto' }}>
            {lowStock.length === 0 ? (
              <div className="empty-state" style={{ padding: 24 }}><div className="empty-state-text">All stock levels OK</div></div>
            ) : lowStock.map(m => (
              <div key={m.medication_id} style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{m.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--slate)' }}>{m.generic_name} · {m.category}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className={m.stock_quantity === 0 ? 'med-stock-empty' : 'med-stock-low'} style={{ fontSize: 16, fontWeight: 800 }}>
                    {m.stock_quantity === 0 ? '0' : m.stock_quantity}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--slate)' }}>/ {m.reorder_level} min</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
