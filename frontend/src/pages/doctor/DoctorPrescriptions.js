import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Pill, ChevronDown } from 'lucide-react';

const STATUS_BADGE = { pending: 'badge-warning', dispensed: 'badge-success', partially_dispensed: 'badge-info', cancelled: 'badge-danger' };
const ITEM_BADGE = { pending: 'badge-warning', dispensed: 'badge-success', out_of_stock: 'badge-danger', partially_dispensed: 'badge-info' };

export default function DoctorPrescriptions() {
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [items, setItems] = useState({});

  useEffect(() => {
    axios.get('/api/consultations/prescriptions').then(r => setPrescriptions(r.data)).finally(() => setLoading(false));
  }, []);

  const toggleExpand = async (pid) => {
    if (expanded === pid) { setExpanded(null); return; }
    setExpanded(pid);
    if (!items[pid]) {
      const res = await axios.get(`/api/consultations/prescriptions/${pid}/items`);
      setItems(p => ({ ...p, [pid]: res.data }));
    }
  };

  return (
    <div className="page-body">
      <div className="page-header">
        <div><h1>Prescriptions Issued</h1><p>All prescriptions you have issued to patients</p></div>
      </div>

      <div className="card">
        <div className="table-wrapper">
          {loading ? (
            <div className="loading-spinner"><div className="spinner" /></div>
          ) : prescriptions.length === 0 ? (
            <div className="empty-state"><div className="empty-state-icon"><Pill size={48} color="var(--slate-light)" /></div><div className="empty-state-text">No prescriptions found</div></div>
          ) : prescriptions.map(p => (
            <div key={p.prescription_id} style={{ borderBottom: '1px solid var(--border)' }}>
              <div
                style={{ display: 'flex', alignItems: 'center', padding: '14px 20px', cursor: 'pointer', gap: 16 }}
                onClick={() => toggleExpand(p.prescription_id)}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, marginBottom: 2 }}>{p.patient_name}</div>
                  <div style={{ fontSize: 12, color: 'var(--slate)' }}>{p.diagnosis} · {p.issue_date?.slice(0, 10)}</div>
                </div>
                <span className={`badge ${STATUS_BADGE[p.status]}`}>{p.status.replace('_', ' ')}</span>
                <ChevronDown size={16} color="var(--slate)" style={{ transform: expanded === p.prescription_id ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
              </div>
              {expanded === p.prescription_id && (
                <div style={{ padding: '0 20px 16px', background: 'var(--bg)', borderTop: '1px solid var(--border)' }}>
                  {items[p.prescription_id] ? (
                    <table style={{ marginTop: 10 }}>
                      <thead><tr><th>Medication</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th>Qty Rx</th><th>Qty Given</th><th>Status</th><th>Pharmacist Notes</th></tr></thead>
                      <tbody>
                        {items[p.prescription_id].map(i => (
                          <tr key={i.item_id}>
                            <td style={{ fontWeight: 500 }}>{i.medication_name}<br /><span style={{ fontSize: 11, color: 'var(--slate)' }}>{i.generic_name}</span></td>
                            <td>{i.dosage}</td>
                            <td>{i.frequency}</td>
                            <td>{i.duration}</td>
                            <td>{i.quantity_prescribed}</td>
                            <td>{i.quantity_dispensed}</td>
                            <td><span className={`badge ${ITEM_BADGE[i.dispense_status]}`}>{i.dispense_status.replace('_', ' ')}</span></td>
                            <td style={{ color: 'var(--slate)', fontSize: 12 }}>{i.pharmacist_notes || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : <div className="loading-spinner" style={{ padding: 20 }}><div className="spinner" /></div>}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
