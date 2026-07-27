import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Edit2, Trash2, Search, X, Check, Package, AlertTriangle } from 'lucide-react';

const emptyForm = { name: '', generic_name: '', category: 'Analgesic', unit: 'tablet', stock_quantity: 0, reorder_level: 10, is_available: 1 };
const CATEGORIES = ['Analgesic', 'Antibiotic', 'Anti-inflammatory', 'Antihypertensive', 'Antidiabetic', 'Bronchodilator', 'Cardiac', 'Antiplatelet', 'Proton Pump Inhibitor', 'Beta Blocker', 'Anticoagulant', 'Antiviral', 'Antihistamine', 'Supplement', 'Other'];

export default function PharmacistInventory() {
  const [medications, setMedications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [filterCategory, setFilterCategory] = useState('');

  const load = () => {
    setLoading(true);
    const params = {};
    if (search) params.search = search;
    if (lowStockOnly) params.low_stock = 'true';
    axios.get('/api/hospital/medications', { params }).then(r => setMedications(r.data)).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [search, lowStockOnly]);

  const filtered = filterCategory ? medications.filter(m => m.category === filterCategory) : medications;

  const openCreate = () => { setForm(emptyForm); setEditId(null); setError(''); setModal('form'); };
  const openEdit = (m) => {
    setForm({ name: m.name, generic_name: m.generic_name || '', category: m.category || 'Other', unit: m.unit || 'tablet', stock_quantity: m.stock_quantity, reorder_level: m.reorder_level, is_available: m.is_available });
    setEditId(m.medication_id); setError(''); setModal('form');
  };
  const openRestock = (m) => {
    setForm({ ...form, stock_quantity: m.stock_quantity });
    setEditId(m.medication_id);
    setModal('restock');
  };

  const save = async () => {
    setSaving(true); setError('');
    try {
      if (editId) await axios.put(`/api/hospital/medications/${editId}`, form);
      else await axios.post('/api/hospital/medications', form);
      setModal(null); load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save.');
    } finally { setSaving(false); }
  };

  const saveRestock = async () => {
    setSaving(true);
    try {
      const med = medications.find(m => m.medication_id === editId);
      await axios.put(`/api/hospital/medications/${editId}`, { ...med, stock_quantity: parseInt(form.stock_quantity) });
      setModal(null); load();
    } catch { alert('Failed.'); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this medication from inventory?')) return;
    try { await axios.delete(`/api/hospital/medications/${id}`); load(); } catch { alert('Failed.'); }
  };

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const stockLevel = (m) => {
    if (m.stock_quantity === 0) return { label: 'Out of Stock', cls: 'med-stock-empty', icon: '❌' };
    if (m.stock_quantity <= m.reorder_level) return { label: 'Low Stock', cls: 'med-stock-low', icon: '⚠️' };
    return { label: 'In Stock', cls: 'med-stock-ok', icon: '✅' };
  };

  const uniqueCategories = [...new Set(medications.map(m => m.category).filter(Boolean))];
  const outOfStockCount = medications.filter(m => m.stock_quantity === 0).length;
  const lowStockCount = medications.filter(m => m.stock_quantity > 0 && m.stock_quantity <= m.reorder_level).length;

  return (
    <div className="page-body">
      <div className="page-header">
        <div className="page-header-row">
          <div>
            <h1>Drug Inventory</h1>
            <p>Manage medication stock levels and availability</p>
          </div>
          <button className="btn btn-primary" onClick={openCreate}><Plus size={14} /> Add Medication</button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 20 }}>
        {[
          { label: 'Total Medications', value: medications.length, color: '#3b82f6', bg: '#eff6ff', icon: '💊' },
          { label: 'In Stock', value: medications.filter(m => m.stock_quantity > m.reorder_level).length, color: '#10b981', bg: '#ecfdf5', icon: '✅' },
          { label: 'Low Stock', value: lowStockCount, color: '#f59e0b', bg: '#fffbeb', icon: '⚠️' },
          { label: 'Out of Stock', value: outOfStockCount, color: '#ef4444', bg: '#fef2f2', icon: '❌' },
        ].map(s => (
          <div className="stat-card" key={s.label}>
            <div className="stat-icon" style={{ background: s.bg, fontSize: 22 }}>{s.icon}</div>
            <div className="stat-info">
              <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
              <div className="stat-label">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-body" style={{ padding: '12px 20px' }}>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="search-bar" style={{ flex: 1, minWidth: 200 }}>
              <Search size={14} className="search-icon" />
              <input className="form-control" placeholder="Search by name, generic name or category…" value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <select className="form-control" value={filterCategory} onChange={e => setFilterCategory(e.target.value)} style={{ maxWidth: 200 }}>
              <option value="">All Categories</option>
              {uniqueCategories.map(c => <option key={c}>{c}</option>)}
            </select>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, fontWeight: 500, whiteSpace: 'nowrap' }}>
              <input type="checkbox" checked={lowStockOnly} onChange={e => setLowStockOnly(e.target.checked)} />
              ⚠️ Show alerts only
            </label>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="table-wrapper">
          {loading ? <div className="loading-spinner"><div className="spinner" /></div> : filtered.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon"><Package size={48} color="var(--slate-light)" /></div>
              <div className="empty-state-text">No medications found</div>
            </div>
          ) : (
            <table>
              <thead>
                <tr><th>Medication Name</th><th>Generic Name</th><th>Category</th><th>Form</th><th>Stock</th><th>Min Level</th><th>Status</th><th>Available</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {filtered.map(m => {
                  const stock = stockLevel(m);
                  return (
                    <tr key={m.medication_id} style={{ background: m.stock_quantity === 0 ? 'rgba(239,68,68,0.03)' : m.stock_quantity <= m.reorder_level ? 'rgba(245,158,11,0.03)' : 'inherit' }}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{m.name}</div>
                      </td>
                      <td style={{ color: 'var(--slate)', fontSize: 13 }}>{m.generic_name || '—'}</td>
                      <td><span className="badge badge-slate">{m.category}</span></td>
                      <td style={{ fontSize: 12 }}>{m.unit}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ width: 50, height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
                            <div style={{ width: `${Math.min(100, (m.stock_quantity / Math.max(m.reorder_level * 3, 1)) * 100)}%`, height: '100%', background: m.stock_quantity === 0 ? 'var(--danger)' : m.stock_quantity <= m.reorder_level ? 'var(--warning)' : 'var(--success)', borderRadius: 3 }} />
                          </div>
                          <span className={stock.cls} style={{ fontSize: 14 }}>{m.stock_quantity}</span>
                        </div>
                      </td>
                      <td style={{ color: 'var(--slate)', fontSize: 13 }}>{m.reorder_level}</td>
                      <td>
                        <span className="badge" style={{ background: m.stock_quantity === 0 ? 'var(--danger-light)' : m.stock_quantity <= m.reorder_level ? 'var(--warning-light)' : 'var(--success-light)', color: m.stock_quantity === 0 ? '#991b1b' : m.stock_quantity <= m.reorder_level ? '#92400e' : '#065f46' }}>
                          {stock.icon} {stock.label}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${m.is_available ? 'badge-success' : 'badge-danger'}`}>
                          {m.is_available ? 'Yes' : 'No'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-secondary btn-sm" onClick={() => openRestock(m)} title="Update stock" style={{ background: 'var(--teal-light)', color: 'var(--teal-dark)', borderColor: 'var(--teal-light)' }}>
                            📦 Restock
                          </button>
                          <button className="btn btn-secondary btn-sm btn-icon" onClick={() => openEdit(m)}><Edit2 size={12} /></button>
                          <button className="btn btn-danger btn-sm btn-icon" onClick={() => handleDelete(m.medication_id)}><Trash2 size={12} /></button>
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

      {/* Add/Edit Modal */}
      {modal === 'form' && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setModal(null)}>
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">{editId ? 'Edit Medication' : 'Add New Medication'}</span>
              <button className="btn btn-secondary btn-sm btn-icon" onClick={() => setModal(null)}><X size={14} /></button>
            </div>
            <div className="modal-body">
              {error && <div className="alert alert-danger">{error}</div>}
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Brand/Trade Name *</label>
                  <input className="form-control" value={form.name} onChange={e => f('name', e.target.value)} placeholder="e.g. Panado" />
                </div>
                <div className="form-group">
                  <label className="form-label">Generic Name</label>
                  <input className="form-control" value={form.generic_name} onChange={e => f('generic_name', e.target.value)} placeholder="e.g. Paracetamol" />
                </div>
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select className="form-control" value={form.category} onChange={e => f('category', e.target.value)}>
                    {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Unit / Form</label>
                  <select className="form-control" value={form.unit} onChange={e => f('unit', e.target.value)}>
                    {['tablet', 'capsule', 'syrup (ml)', 'injection (ml)', 'inhaler', 'cream (g)', 'drops', 'patch', 'sachet'].map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Current Stock Quantity</label>
                  <input className="form-control" type="number" min="0" value={form.stock_quantity} onChange={e => f('stock_quantity', e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Reorder Level (Min)</label>
                  <input className="form-control" type="number" min="0" value={form.reorder_level} onChange={e => f('reorder_level', e.target.value)} />
                </div>
              </div>
              {editId && (
                <div className="form-group">
                  <label className="form-label">Availability</label>
                  <select className="form-control" value={form.is_available} onChange={e => f('is_available', parseInt(e.target.value))}>
                    <option value={1}>Available</option>
                    <option value={0}>Unavailable / Discontinued</option>
                  </select>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={save} disabled={saving || !form.name}>
                {saving ? 'Saving…' : <><Check size={14} /> {editId ? 'Update' : 'Add'} Medication</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Restock Modal */}
      {modal === 'restock' && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setModal(null)}>
          <div className="modal" style={{ maxWidth: 400 }}>
            <div className="modal-header">
              <span className="modal-title">📦 Update Stock Level</span>
              <button className="btn btn-secondary btn-sm btn-icon" onClick={() => setModal(null)}><X size={14} /></button>
            </div>
            <div className="modal-body">
              <div style={{ background: 'var(--bg)', borderRadius: 10, padding: '14px', marginBottom: 16, fontFamily: 'monospace', fontSize: 13 }}>
                <div style={{ fontWeight: 700, fontSize: 15 }}>{medications.find(m => m.medication_id === editId)?.name}</div>
                <div style={{ color: 'var(--slate)', fontSize: 12 }}>{medications.find(m => m.medication_id === editId)?.generic_name}</div>
              </div>
              <div className="form-group">
                <label className="form-label">New Stock Quantity</label>
                <input className="form-control" type="number" min="0" value={form.stock_quantity} onChange={e => f('stock_quantity', e.target.value)} autoFocus />
                <div style={{ fontSize: 11, color: 'var(--slate)', marginTop: 4 }}>
                  Previous: {medications.find(m => m.medication_id === editId)?.stock_quantity} · Min level: {medications.find(m => m.medication_id === editId)?.reorder_level}
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={saveRestock} disabled={saving}>
                {saving ? 'Updating…' : <><Check size={14} /> Update Stock</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
