import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Plus, Search, Edit2, Trash2, X, Check, Camera, Upload } from 'lucide-react';

const ROLES = ['admin', 'receptionist', 'doctor', 'nurse', 'patient', 'pharmacist'];
const ROLE_BADGE = {
  admin: 'badge-purple', doctor: 'badge-info', nurse: 'badge-success',
  receptionist: 'badge-warning', patient: 'badge-slate', pharmacist: 'badge-danger'
};
const ROLE_ICON = { admin: '🛡️', doctor: '🩺', nurse: '💊', receptionist: '📋', patient: '🏥', pharmacist: '⚗️' };

const emptyForm = {
  username: '', password: '', role: 'patient', full_name: '', email: '', phone: '',
  specialization: '', license_number: '', department: '',
  date_of_birth: '', gender: 'Male', blood_type: 'O+', is_active: true,
};

export default function ManageUsers() {
  const [users,       setUsers]       = useState([]);
  const [search,      setSearch]      = useState('');
  const [loading,     setLoading]     = useState(true);
  const [modal,       setModal]       = useState(null);
  const [form,        setForm]        = useState(emptyForm);
  const [editId,      setEditId]      = useState(null);
  const [saving,      setSaving]      = useState(false);
  const [error,       setError]       = useState('');
  const [filterRole,  setFilterRole]  = useState('all');
  const [imageModal,  setImageModal]  = useState(null);
  const [imageFile,   setImageFile]   = useState(null);
  const [imagePreview,setImagePreview]= useState(null);
  const fileRef = useRef();

  const load = () => {
    setLoading(true);
    axios.get('/api/users').then(r => setUsers(r.data)).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const filtered = users.filter(u => {
    const ms = !search || u.full_name.toLowerCase().includes(search.toLowerCase()) ||
      u.username.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase());
    const mr = filterRole === 'all' || u.role === filterRole;
    return ms && mr;
  });

  const openCreate = () => { setForm({ ...emptyForm }); setEditId(null); setError(''); setModal('create'); };
  const openEdit   = (u) => {
    setForm({ ...emptyForm, full_name: u.full_name, email: u.email, phone: u.phone || '', is_active: u.is_active });
    setEditId(u.user_id); setError(''); setModal('edit');
  };
  const openImage  = (u) => { setImageModal(u); setImageFile(null); setImagePreview(u.profile_image || null); };

  const handleSave = async () => {
    setError(''); setSaving(true);
    try {
      if (modal === 'create') await axios.post('/api/users', form);
      else await axios.put(`/api/users/${editId}`, { full_name: form.full_name, email: form.email, phone: form.phone, is_active: form.is_active });
      setModal(null); load();
    } catch (err) { setError(err.response?.data?.message || 'Failed to save.'); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Deactivate this user?')) return;
    await axios.delete(`/api/users/${id}`); load();
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = ev => setImagePreview(ev.target.result);
    reader.readAsDataURL(file);
  };

const uploadImage = async () => {
  if (!imageFile || !imageModal) return;

  setSaving(true);

  try {

    const formData = new FormData();

    formData.append('profile_image', imageFile);


    await axios.post(
      `/api/users/profile-image/${imageModal.user_id}`,
      formData,
      {
        headers:{
          'Content-Type':'multipart/form-data'
        }
      }
    );


    setImageModal(null);
    load();


  } catch(err){

    console.error(err);
    alert(err.response?.data?.message || 'Image upload failed');

  } finally {

    setSaving(false);

  }
};

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));

  return (
    <div className="page-body">
      {/* Page Title — Assessment 3 */}
      <div className="page-title-bar">
        <h2 className="page-title">Manage System Users</h2>
        <p className="page-subtitle">CareConnect Hub — Administration Module | User Management</p>
      </div>

      <div className="page-header">
        <div className="page-header-row">
          <p style={{ color: 'var(--slate)', fontSize: 13 }}>{filtered.length} user{filtered.length !== 1 ? 's' : ''} found</p>
          <button className="btn btn-primary" onClick={openCreate}><Plus size={14} /> Add User</button>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ padding: '12px 20px' }}>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="search-bar" style={{ flex: 1, minWidth: 220 }}>
              <Search size={14} className="search-icon" />
              <input className="form-control" placeholder="Search name, username or email…"
                value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <div className="tabs">
              {['all', ...ROLES].map(r => (
                <button key={r} className={`tab ${filterRole === r ? 'active' : ''}`}
                  onClick={() => setFilterRole(r)}>
                  {r === 'all' ? 'All' : ROLE_ICON[r] + ' ' + r.charAt(0).toUpperCase() + r.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="table-wrapper">
          {loading ? <div className="loading-spinner"><div className="spinner" /></div>
          : filtered.length === 0 ? (
            <div className="empty-state"><div className="empty-state-icon">👥</div><div className="empty-state-text">No users found</div></div>
          ) : (
            <table>
              <thead>
                <tr><th>#</th><th>Profile</th><th>Full Name</th><th>Username</th><th>Email</th><th>Phone</th><th>Role</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {filtered.map((u, i) => (
                  <tr key={u.user_id}>
                    <td style={{ color: 'var(--slate)', fontSize: 11 }}>{i + 1}</td>
                    {/* Data-bound profile image — Assessment 3 */}
                    <td>
                      <div style={{ position: 'relative', display: 'inline-block', cursor: 'pointer' }} onClick={() => openImage(u)}>
                        {u.profile_image ? (
                          <img 
src={`http://localhost:5000${u.profile_image}`} 
alt={u.full_name}
                            style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--border)' }}
                            onError={e => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }} />
                        ) : null}
                        <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--bg)', border: '2px dashed var(--border)', display: u.profile_image ? 'none' : 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>
                          {ROLE_ICON[u.role]}
                        </div>
                        <div style={{ position: 'absolute', bottom: 0, right: 0, width: 14, height: 14, background: 'var(--teal)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Camera size={8} color="white" />
                        </div>
                      </div>
                    </td>
                    <td style={{ fontWeight: 600 }}>{u.full_name}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--slate)' }}>{u.username}</td>
                    <td>{u.email}</td>
                    <td>{u.phone || '—'}</td>
                    <td><span className={`badge ${ROLE_BADGE[u.role]}`}>{ROLE_ICON[u.role]} {u.role}</span></td>
                    <td><span className={`badge ${u.is_active ? 'badge-success' : 'badge-danger'}`}>{u.is_active ? 'Active' : 'Inactive'}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-secondary btn-sm btn-icon" onClick={() => openEdit(u)} title="Edit"><Edit2 size={12} /></button>
                        {u.is_active && <button className="btn btn-danger btn-sm btn-icon" onClick={() => handleDelete(u.user_id)} title="Deactivate"><Trash2 size={12} /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Create/Edit Modal */}
      {modal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setModal(null)}>
          <div className="modal">
            <div className="modal-header">
              <div>
                <div className="modal-title">{modal === 'create' ? 'Add New User' : 'Edit User'}</div>
                <div style={{ fontSize: 11, color: 'var(--slate)' }}>CareConnect Hub — User Management</div>
              </div>
              <button className="btn btn-secondary btn-sm btn-icon" onClick={() => setModal(null)}><X size={14} /></button>
            </div>
            <div className="modal-body">
              {error && <div className="alert alert-danger">{error}</div>}
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Full Name *</label>
                  <input className="form-control" value={form.full_name} onChange={e => f('full_name', e.target.value)} placeholder="Dr. John Doe" />
                </div>
                <div className="form-group">
                  <label className="form-label">Email Address *</label>
                  <input className="form-control" type="email" value={form.email} onChange={e => f('email', e.target.value)} />
                </div>
              </div>
              {modal === 'create' && (
                <>
                  <div className="form-grid">
                    <div className="form-group">
                      <label className="form-label">Username *</label>
                      <input className="form-control" value={form.username} onChange={e => f('username', e.target.value)} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Password *</label>
                      <input className="form-control" type="password" value={form.password} onChange={e => f('password', e.target.value)} placeholder="Min 6 characters" />
                    </div>
                  </div>
                  <div className="form-grid">
                    {/* Role dropdown — FK dropdown Assessment 3 */}
                    <div className="form-group">
                      <label className="form-label">Role *</label>
                      <select className="form-control" value={form.role} onChange={e => f('role', e.target.value)}>
                        {ROLES.map(r => <option key={r} value={r}>{ROLE_ICON[r]} {r.charAt(0).toUpperCase() + r.slice(1)}</option>)}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Phone</label>
                      <input className="form-control" value={form.phone} onChange={e => f('phone', e.target.value)} placeholder="011-000-0000" />
                    </div>
                  </div>
                  {form.role === 'doctor' && (
                    <div className="form-grid">
                      <div className="form-group">
                        <label className="form-label">Specialization</label>
                        <input className="form-control" value={form.specialization} onChange={e => f('specialization', e.target.value)} placeholder="e.g. Cardiology" />
                      </div>
                      <div className="form-group">
                        <label className="form-label">License Number</label>
                        <input className="form-control" value={form.license_number} onChange={e => f('license_number', e.target.value)} />
                      </div>
                      <div className="form-group" style={{ gridColumn: 'span 2' }}>
                        <label className="form-label">Department</label>
                        <input className="form-control" value={form.department} onChange={e => f('department', e.target.value)} placeholder="e.g. General Medicine" />
                      </div>
                    </div>
                  )}
                  {form.role === 'patient' && (
                    <>
                      {/* Radio for gender */}
                      <div className="form-group">
                        <label className="form-label">Gender</label>
                        <div className="radio-group">
                          {['Male', 'Female', 'Other'].map(g => (
                            <label key={g} className="radio-label">
                              <input type="radio" name="gender_new" value={g} checked={form.gender === g} onChange={() => f('gender', g)} />
                              <span className="radio-custom" />{g}
                            </label>
                          ))}
                        </div>
                      </div>
                      <div className="form-grid">
                        <div className="form-group">
                          <label className="form-label">Date of Birth</label>
                          <input className="form-control" type="date" value={form.date_of_birth} onChange={e => f('date_of_birth', e.target.value)} />
                        </div>
                        <div className="form-group">
                          <label className="form-label">Blood Type</label>
                          <select className="form-control" value={form.blood_type} onChange={e => f('blood_type', e.target.value)}>
                            {['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(t => <option key={t}>{t}</option>)}
                          </select>
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}
              {modal === 'edit' && (
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Phone</label>
                    <input className="form-control" value={form.phone} onChange={e => f('phone', e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Account Status</label>
                    <select className="form-control" value={form.is_active ? '1' : '0'} onChange={e => f('is_active', e.target.value === '1')}>
                      <option value="1">✅ Active</option>
                      <option value="0">❌ Deactivated</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving…' : <><Check size={14} /> Save User</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Profile Image Upload Modal — data-bound image, Assessment 3 */}
      {imageModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setImageModal(null)}>
          <div className="modal" style={{ maxWidth: 400 }}>
            <div className="modal-header">
              <div className="modal-title">📷 Update Profile Photo</div>
              <button className="btn btn-secondary btn-sm btn-icon" onClick={() => setImageModal(null)}><X size={14} /></button>
            </div>
            <div className="modal-body" style={{ textAlign: 'center' }}>
              <div style={{ marginBottom: 20 }}>
                {imagePreview ? (
                  <img 
src={
  imagePreview?.startsWith('http') 
  ? imagePreview 
  : `http://localhost:5000${imagePreview}`
}
alt="Preview"
                    style={{ width: 120, height: 120, borderRadius: '50%', objectFit: 'cover', border: '3px solid var(--teal)', margin: '0 auto' }} />
                ) : (
                  <div style={{ width: 120, height: 120, borderRadius: '50%', background: 'var(--bg)', border: '3px dashed var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto', fontSize: 36 }}>
                    {ROLE_ICON[imageModal.role]}
                  </div>
                )}
                <div style={{ marginTop: 8, fontWeight: 600 }}>{imageModal.full_name}</div>
                <div style={{ fontSize: 12, color: 'var(--slate)' }}>{imageModal.role}</div>
              </div>
              <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleImageChange} />
              <button className="btn btn-secondary" style={{ width: '100%', justifyContent: 'center', marginBottom: 8 }}
                onClick={() => fileRef.current.click()}>
                <Upload size={14} /> Choose Photo
              </button>
              {imageFile && <div style={{ fontSize: 12, color: 'var(--slate)', marginBottom: 12 }}>Selected: {imageFile.name}</div>}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setImageModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={uploadImage} disabled={!imageFile || saving}>
                {saving ? 'Uploading…' : <><Check size={14} /> Upload Photo</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
