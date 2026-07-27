import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { ChevronDown, Check, AlertTriangle, Package, RefreshCw, X } from 'lucide-react';

const STATUS_BADGE = {
  pending: 'badge-warning', dispensed: 'badge-success',
  partially_dispensed: 'badge-info', cancelled: 'badge-danger'
};
const ITEM_BADGE = {
  pending: 'badge-warning', dispensed: 'badge-success',
  out_of_stock: 'badge-danger', partially_dispensed: 'badge-info'
};

export default function PharmacistDispense() {
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [expanded,      setExpanded]      = useState(null);
  const [items,         setItems]         = useState({});
  const [dispenseForm,  setDispenseForm]  = useState({});
  const [saving,        setSaving]        = useState({});
  const [filterStatus,  setFilterStatus]  = useState('pending');
  const [search,        setSearch]        = useState('');
  const [toast,         setToast]         = useState('');

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3500); };

  const load = () => {
    setLoading(true);
    const qs = filterStatus ? `?status=${filterStatus}` : '';
    axios.get(`/api/consultations/prescriptions${qs}`)
      .then(r => setPrescriptions(r.data))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [filterStatus]);

  const filtered = prescriptions.filter(p =>
    !search ||
    p.patient_name?.toLowerCase().includes(search.toLowerCase()) ||
    p.doctor_name?.toLowerCase().includes(search.toLowerCase()) ||
    p.diagnosis?.toLowerCase().includes(search.toLowerCase())
  );

  const toggleExpand = async (pid) => {
    if (expanded === pid) { setExpanded(null); return; }
    setExpanded(pid);
    if (!items[pid]) {
      const res = await axios.get(`/api/consultations/prescriptions/${pid}/items`);
      setItems(p => ({ ...p, [pid]: res.data }));
      const init = {};
      res.data.forEach(item => {
        init[item.item_id] = {
          quantity_dispensed: item.dispense_status === 'dispensed' ? item.quantity_dispensed : item.quantity_prescribed,
          dispense_status:    item.dispense_status === 'pending'   ? 'dispensed'              : item.dispense_status,
          pharmacist_notes:   item.pharmacist_notes || '',
        };
      });
      setDispenseForm(p => ({ ...p, [pid]: init }));
    }
  };

  const updateItemForm = (pid, itemId, field, value) =>
    setDispenseForm(p => ({ ...p, [pid]: { ...p[pid], [itemId]: { ...p[pid]?.[itemId], [field]: value } } }));

  // Uses stored procedure sp_dispense_prescription_item via API
  const dispenseItem = async (pid, item) => {
    const fd = dispenseForm[pid]?.[item.item_id];
    if (!fd) return;
    setSaving(p => ({ ...p, [item.item_id]: true }));
    try {
      await axios.put(`/api/consultations/prescription-items/${item.item_id}`, {
        quantity_dispensed: parseInt(fd.quantity_dispensed) || 0,
        dispense_status:    fd.dispense_status,
        pharmacist_notes:   fd.pharmacist_notes,
      });
      const res = await axios.get(`/api/consultations/prescriptions/${pid}/items`);
      setItems(p => ({ ...p, [pid]: res.data }));
      showToast('✅ Item updated on patient file');
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update.');
    } finally { setSaving(p => ({ ...p, [item.item_id]: false })); }
  };

  const autoProcess = async (pid) => {
    const prescItems = items[pid];
    if (!prescItems) return;
    for (const item of prescItems.filter(i => i.dispense_status === 'pending')) {
      try {
        const qty = item.stock_quantity >= item.quantity_prescribed ? item.quantity_prescribed : item.stock_quantity;
        await axios.put(`/api/consultations/prescription-items/${item.item_id}`, {
          quantity_dispensed: qty,
          dispense_status:    item.stock_quantity === 0 ? 'out_of_stock'
                            : qty < item.quantity_prescribed ? 'partially_dispensed' : 'dispensed',
          pharmacist_notes: item.stock_quantity === 0 ? 'Out of stock — patient notified. Alternative required.' : '',
        });
      } catch (e) { console.error(e); }
    }
    const res = await axios.get(`/api/consultations/prescriptions/${pid}/items`);
    setItems(p => ({ ...p, [pid]: res.data }));
    load();
    showToast('✅ All items auto-processed');
  };

  return (
    <div className="page-body">
      {/* Page Title — Assessment 3 */}
      <div className="page-title-bar">
        <h2 className="page-title">Dispense Prescriptions</h2>
        <p className="page-subtitle">CareConnect Hub — Pharmacy Module | Prescription Dispensing</p>
      </div>

      {/* Toast notification */}
      {toast && (
        <div style={{ position: 'fixed', top: 20, right: 20, background: '#065f46', color: 'white', padding: '12px 20px', borderRadius: 10, zIndex: 9999, fontSize: 13, fontWeight: 600, boxShadow: '0 4px 12px rgba(0,0,0,0.2)' }}>
          {toast}
        </div>
      )}

      {/* Filters */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ padding: '12px 20px' }}>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="tabs">
              {[['pending','⏳ Pending'],['partially_dispensed','🔄 Partial'],['dispensed','✅ Dispensed'],['','All']].map(([v, l]) => (
                <button key={v} className={`tab ${filterStatus === v ? 'active' : ''}`}
                  onClick={() => setFilterStatus(v)}>{l}</button>
              ))}
            </div>
            <input className="form-control" placeholder="Search patient, doctor, diagnosis…"
              value={search} onChange={e => setSearch(e.target.value)} style={{ maxWidth: 260 }} />
            <button className="btn btn-secondary btn-sm" onClick={load}><RefreshCw size={13} /> Refresh</button>
          </div>
        </div>
      </div>

      <div className="card">
        {loading ? <div className="loading-spinner"><div className="spinner" /></div>
        : filtered.length === 0 ? (
          <div className="empty-state" style={{ padding: 60 }}>
            <div style={{ fontSize: 48 }}>💊</div>
            <div className="empty-state-text">No prescriptions found</div>
            <div className="empty-state-sub">Queue is clear!</div>
          </div>
        ) : filtered.map(p => (
          <div key={p.prescription_id} style={{ borderBottom: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', padding: '16px 20px', cursor: 'pointer', gap: 14 }}
              onClick={() => toggleExpand(p.prescription_id)}>
              <div style={{ width: 44, height: 44, background: p.status === 'pending' ? 'var(--warning-light)' : p.status === 'dispensed' ? 'var(--success-light)' : 'var(--info-light)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0 }}>
                {p.status === 'pending' ? '💊' : p.status === 'dispensed' ? '✅' : '🔄'}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{p.patient_name}</div>
                <div style={{ fontSize: 12, color: 'var(--slate)', marginTop: 2 }}>
                  Prescribed by Dr. {p.doctor_name} · <strong>{p.diagnosis}</strong> · {p.issue_date?.slice(0, 10)}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className={`badge ${STATUS_BADGE[p.status]}`}>{p.status.replace(/_/g, ' ')}</span>
                {(p.status === 'pending' || p.status === 'partially_dispensed') && expanded === p.prescription_id && (
                  <button className="btn btn-secondary btn-sm"
                    onClick={e => { e.stopPropagation(); autoProcess(p.prescription_id); }}>
                    ⚡ Auto-Process All
                  </button>
                )}
                <ChevronDown size={16} color="var(--slate)"
                  style={{ transform: expanded === p.prescription_id ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
              </div>
            </div>

            {expanded === p.prescription_id && (
              <div style={{ background: 'var(--bg)', borderTop: '1px solid var(--border)', padding: '16px 20px' }}>
                {!items[p.prescription_id] ? (
                  <div className="loading-spinner" style={{ padding: 20 }}><div className="spinner" /></div>
                ) : items[p.prescription_id].map(item => (
                  <div key={item.item_id} style={{
                    background: 'white', borderRadius: 10, marginBottom: 12,
                    border: `1px solid ${item.dispense_status === 'out_of_stock' ? 'var(--danger)' : item.dispense_status === 'dispensed' ? 'var(--success)' : 'var(--border)'}`,
                    padding: '14px 16px',
                  }}>
                    {/* Item header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                      <div>
                        <div style={{ fontWeight: 700 }}>{item.medication_name}</div>
                        <div style={{ fontSize: 12, color: 'var(--slate)' }}>{item.generic_name} · {item.category} · {item.unit}</div>
                        <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                          {[['💊', item.dosage], ['🕐', item.frequency], ['📅', item.duration]].map(([icon, val]) => val && (
                            <span key={icon} style={{ background: 'var(--bg)', padding: '2px 8px', borderRadius: 6, fontSize: 12, fontWeight: 500 }}>{icon} {val}</span>
                          ))}
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                        <span className={`badge ${ITEM_BADGE[item.dispense_status]}`}>{item.dispense_status.replace(/_/g, ' ')}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                          <Package size={12} color="var(--slate)" />
                          <span style={{ color: item.stock_quantity === 0 ? 'var(--danger)' : item.stock_quantity <= item.reorder_level ? 'var(--warning)' : 'var(--success)', fontWeight: 700 }}>
                            {item.stock_quantity === 0 ? '❌ OUT OF STOCK' : `${item.stock_quantity} ${item.unit}s in stock`}
                          </span>
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--slate)' }}>Prescribed: {item.quantity_prescribed} | Given: {item.quantity_dispensed}</div>
                      </div>
                    </div>

                    {item.stock_quantity === 0 && item.dispense_status === 'pending' && (
                      <div style={{ background: 'var(--danger-light)', borderRadius: 8, padding: '8px 12px', marginBottom: 10, display: 'flex', gap: 8, fontSize: 12 }}>
                        <AlertTriangle size={14} color="var(--danger)" style={{ flexShrink: 0, marginTop: 1 }} />
                        <span style={{ color: '#991b1b' }}>This medication is out of stock. Mark as out of stock and add a note — it will be recorded on the patient's file.</span>
                      </div>
                    )}

                    {/* Dispense controls — only for pending/partial */}
                    {['pending', 'partially_dispensed', 'out_of_stock'].includes(item.dispense_status) && (
                      <div style={{ display: 'grid', gridTemplateColumns: '120px 160px 1fr 100px', gap: 10, alignItems: 'flex-end' }}>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label">Qty to Give</label>
                          <input className="form-control" type="number" min="0" max={item.quantity_prescribed}
                            value={dispenseForm[p.prescription_id]?.[item.item_id]?.quantity_dispensed ?? item.quantity_prescribed}
                            onChange={e => updateItemForm(p.prescription_id, item.item_id, 'quantity_dispensed', e.target.value)} />
                        </div>
                        {/* Dispense status dropdown — FK-style dropdown */}
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label">Dispense Status</label>
                          <select className="form-control"
                            value={dispenseForm[p.prescription_id]?.[item.item_id]?.dispense_status ?? 'dispensed'}
                            onChange={e => updateItemForm(p.prescription_id, item.item_id, 'dispense_status', e.target.value)}>
                            <option value="dispensed">✅ Fully Dispensed</option>
                            <option value="partially_dispensed">🔄 Partial</option>
                            <option value="out_of_stock">❌ Out of Stock</option>
                            <option value="pending">⏳ Keep Pending</option>
                          </select>
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label">Pharmacist Notes (added to patient file)</label>
                          <input className="form-control"
                            placeholder="e.g. Generic substituted, partial stock given, patient notified…"
                            value={dispenseForm[p.prescription_id]?.[item.item_id]?.pharmacist_notes ?? ''}
                            onChange={e => updateItemForm(p.prescription_id, item.item_id, 'pharmacist_notes', e.target.value)} />
                        </div>
                        <button className="btn btn-primary" onClick={() => dispenseItem(p.prescription_id, item)}
                          disabled={saving[item.item_id]} style={{ marginBottom: 0 }}>
                          {saving[item.item_id] ? '…' : <><Check size={13} /> Save</>}
                        </button>
                      </div>
                    )}

                    {/* Dispensed summary (read-only) */}
                    {item.dispense_status === 'dispensed' && (
                      <div style={{ background: 'var(--success-light)', borderRadius: 8, padding: '8px 12px', fontSize: 12, color: '#065f46' }}>
                        ✅ <strong>{item.quantity_dispensed} {item.unit}(s)</strong> dispensed on {item.dispensed_at?.slice(0, 10)}
                        {item.dispensed_by_name && ` by ${item.dispensed_by_name}`}
                        {item.pharmacist_notes && <em> — "{item.pharmacist_notes}"</em>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
