import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Eye, EyeOff, LogIn } from 'lucide-react';

const roleRoutes = { 
  admin: '/admin', 
  doctor: '/doctor', 
  nurse: '/nurse', 
  patient: '/patient', 
  receptionist: '/receptionist', 
  pharmacist: '/pharmacist' 
};

export default function LoginPage() {
  const [form, setForm] = useState({ username: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); 
    setLoading(true);
    try {
      const user = await login(form.username, form.password);
      navigate(roleRoutes[user.role] || '/');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Check credentials.');
    } finally { 
      setLoading(false); 
    }
  };

  return (
    <div className="login-page">
      {/* Left Section: Login Form */}
      <div className="login-left">
        <div className="login-logo">
          <div className="login-logo-icon">🏥</div>
          <div>
            <div style={{ fontFamily: 'Syne', fontWeight: 800, fontSize: 20 }}>CareConnect Hub</div>
            <div style={{ color: 'var(--slate)', fontSize: 12 }}>Hospital Management System</div>
          </div>
        </div>

        <h1 className="login-heading">Welcome back</h1>
        <p className="login-sub">Please enter your details to sign in.</p>

        {error && <div className="alert alert-danger">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Username</label>
            <input
              className="form-control"
              placeholder="Enter your username"
              value={form.username}
              onChange={e => setForm({ ...form, username: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <div style={{ position: 'relative' }}>
              <input
                className="form-control"
                type={showPw ? 'text' : 'password'}
                placeholder="Enter your password"
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                style={{ paddingRight: 40 }}
                required
              />
              <button 
                type="button" 
                onClick={() => setShowPw(!showPw)}
                style={{ 
                  position: 'absolute', 
                  right: 10, 
                  top: '50%', 
                  transform: 'translateY(-50%)', 
                  background: 'none', 
                  border: 'none', 
                  color: 'var(--slate)', 
                  cursor: 'pointer' 
                }}
              >
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <button 
            className="btn btn-primary" 
            type="submit" 
            disabled={loading} 
            style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '11px' }}
          >
            {loading ? 'Signing in...' : <><LogIn size={15} /> Sign In</>}
          </button>
        </form>
      </div>

      {/* Right Section: Branding & Pattern */}
      <div className="login-right" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px' }}>
        <div className="login-bg-pattern" />
        <div style={{ 
          position: 'relative', 
          textAlign: 'center', 
          color: 'white', 
          display: 'flex', 
          flexDirection: 'column', 
          alignItems: 'center',
          zIndex: 1 
        }}>
          <div style={{ fontSize: 80, marginBottom: 24 }}>🏥</div>
          
          <h2 style={{ 
            fontFamily: 'Syne', 
            fontSize: 32, 
            fontWeight: 800, 
            marginBottom: 16, 
            lineHeight: 1.2 
          }}>
            Connecting Care,<br />Digitally
          </h2>

          <p style={{ 
            color: 'rgba(255,255,255,0.8)', 
            fontSize: 16, 
            lineHeight: '1.6',
            margin: '0 auto',
            maxWidth: '440px' // Increased width for better alignment with the heading
          }}>
            A unified platform for a hospital that integrates a hospital system into one, 
            bringing Patients, Doctors, Nurses, Receptionists, Pharmacists & Administrators together.
          </p>

          <div style={{ 
            display: 'flex', 
            gap: 12, 
            justifyContent: 'center', 
            marginTop: 40, 
            flexWrap: 'wrap',
            maxWidth: '500px'
          }}>
            {['👤 Patients', '🩺 Doctors', '💊 Nurses', '📋 Receptionists', '⚗️ Pharmacists', '🛡️ Admin'].map(r => (
              <div key={r} style={{ 
                background: 'rgba(255,255,255,0.1)', 
                borderRadius: 99, 
                padding: '8px 16px', 
                fontSize: 13, 
                backdropFilter: 'blur(12px)',
                border: '1px solid rgba(255,255,255,0.1)'
              }}>
                {r}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}