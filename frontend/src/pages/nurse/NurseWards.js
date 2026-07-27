import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Edit2, X, Check, Building2 } from 'lucide-react';

const emptyForm = { ward_name: '', ward_type: 'General', total_beds: 10, available_beds: 10 };

export default function NurseWards() {
  const [wards, setWards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [beds, setBeds] = useState({});

  const load = () => {
    setLoading(true);
    axios.get('/api/hospital/wards').then(r => setWards(r.data)).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => { setForm(emptyForm); setEditId(null); setModal('form'); };
  const openEdit = (w) => { setForm({ ward_name: w.ward_name, ward_type: w.ward_type, total_beds: w.total_beds, available_beds: w.available_beds }); setEditId(w.ward_id); setModal('form'); };

  const loadBeds = async (wardId) => {
    if (beds[wardId]) { setBeds(p => ({ ...p, [wardId]: null })); return; }
    const res = await axios.get(`/api/hospital/wards/${wardId}/beds`);
    setBeds(p => ({ ...p, [wardId]: res.data }));
  };

  const save = async () => {
    setSaving(true);
    try {
      if (editId) await axios.put(`/api/hospital/wards/${editId}`, form);
      else await axios.post('/api/hospital/wards', form);
      setModal(null); load();
    } catch { alert('Failed to save.'); }
    finally { setSaving(false); }
  };

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const bedStatusColor = { available: '#10b981', occupied: '#ef4444', maintenance: '#f59e0b' };

  return (
    <div className="page-body">
      <div className="page-header">
        <div className="page-header-row">
          <div><h1>Wards & Beds</h1><p>Manage ward availability and bed assignments</p></div>
          <button className="btn btn-primary" onClick={openCreate}><Plus size={14} /> Add Ward</button>
        </div>
      </div>

      {loading ? <div className="loading-spinner"><div className="spinner" /></div> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {wards.map(w => {
            const occ = Math.round(((w.total_beds - w.available_beds) / w.total_beds) * 100);
            return (
              <div className="card" key={w.ward_id}>
                <div className="card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 40, height: 40, background: 'var(--teal-light)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>🏥</div>
                    <div>
                      <div className="card-title">{w.ward_name}</div>
                      <div style={{ fontSize: 12, color: 'var(--slate)' }}>{w.ward_type} · {w.available_beds}/{w.total_beds} beds available</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => loadBeds(w.ward_id)}>
                      {beds[w.ward_id] ? 'Hide Beds' : 'View Beds'}
                    </button>
                    <button className="btn btn-secondary btn-sm btn-icon" onClick={() => openEdit(w)}><Edit2 size={13} /></button>
                  </div>
                </div>
                <div style={{ padding: '12px 20px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
                    <div style={{ flex: 1, height: 8, background: 'var(--border)', borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ width: `${occ}%`, height: '100%', background: occ > 80 ? 'var(--danger)' : occ > 60 ? 'var(--warning)' : 'var(--success)', borderRadius: 4, transition: 'width 0.5s' }} />
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 600, color: occ > 80 ? 'var(--danger)' : 'var(--slate)' }}>{occ}% occupied</span>
                  </div>
                  {beds[w.ward_id] && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                      {beds[w.ward_id].map(b => (
                        <div key={b.bed_id} style={{
                          padding: '6px 10px', borderRadius: 8, fontSize: 12, fontWeight: 600,
                          background: `${bedStatusColor[b.status]}22`, color: bedStatusColor[b.status],
                          border: `1px solid ${bedStatusColor[b.status]}44`
                        }}>
                          {b.bed_number}
                          <span style={{ fontWeight: 400, marginLeft: 4, opacity: 0.7 }}>({b.status})</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setModal(null)}>
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">{editId ? 'Edit Ward' : 'Add New Ward'}</span>
              <button className="btn btn-secondary btn-sm btn-icon" onClick={() => setModal(null)}><X size={14} /></button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Ward Name *</label>
                <input className="form-control" value={form.ward_name} onChange={e => f('ward_name', e.target.value)} placeholder="Ward A - General" />
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Ward Type</label>
                  <select className="form-control" value={form.ward_type} onChange={e => f('ward_type', e.target.value)}>
                    {['General', 'Cardiac', 'Surgical', 'Intensive Care', 'Maternity', 'Paediatric', 'Orthopaedic'].map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Total Beds</label>
                  <input className="form-control" type="number" min="1" value={form.total_beds} onChange={e => f('total_beds', e.target.value)} />
                </div>
              </div>
              {editId && (
                <div className="form-group">
                  <label className="form-label">Available Beds</label>
                  <input className="form-control" type="number" min="0" max={form.total_beds} value={form.available_beds} onChange={e => f('available_beds', e.target.value)} />
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : <><Check size={14} /> Save Ward</>}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
