import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard, Users, Calendar, ClipboardList, Bed,
  Pill, Package, FileText, UserPlus, LogOut, Activity,
  Building2, ChevronRight, Bell, Settings
} from 'lucide-react';

const NAV_CONFIG = {
  admin: [
    { section: 'Overview' },
    { to: '/admin', icon: LayoutDashboard, label: 'Dashboard', end: true },
    { section: 'Management' },
    { to: '/admin/users', icon: Users, label: 'Manage Users' },
    { to: '/admin/reports', icon: FileText, label: 'Reports & Analytics' },
  ],
  doctor: [
    { section: 'Overview' },
    { to: '/doctor', icon: LayoutDashboard, label: 'Dashboard', end: true },
    { section: 'Clinical' },
    { to: '/doctor/appointments', icon: Calendar, label: 'Appointments' },
    { to: '/doctor/prescriptions', icon: Pill, label: 'Prescriptions Issued' },
  ],
  nurse: [
    { section: 'Overview' },
    { to: '/nurse', icon: LayoutDashboard, label: 'Dashboard', end: true },
    { section: 'Ward Management' },
    { to: '/nurse/wards', icon: Building2, label: 'Wards & Beds' },
    { to: '/nurse/admissions', icon: Bed, label: 'Admissions' },
    { to: '/nurse/vitals', icon: Activity, label: 'Record Vitals' },
  ],
  patient: [
    { section: 'My Health' },
    { to: '/patient', icon: LayoutDashboard, label: 'Dashboard', end: true },
    { to: '/patient/profile', icon: Users, label: 'My Profile' },
    { to: '/patient/history', icon: ClipboardList, label: 'Medical History' },
  ],
  receptionist: [
    { section: 'Overview' },
    { to: '/receptionist', icon: LayoutDashboard, label: 'Dashboard', end: true },
    { section: 'Patient Services' },
    { to: '/receptionist/register', icon: UserPlus, label: 'Register Patient' },
    { to: '/receptionist/appointments', icon: Calendar, label: 'Appointments' },
  ],
  pharmacist: [
    { section: 'Overview' },
    { to: '/pharmacist', icon: LayoutDashboard, label: 'Dashboard', end: true },
    { section: 'Pharmacy' },
    { to: '/pharmacist/dispense', icon: Pill, label: 'Dispense Prescriptions' },
    { to: '/pharmacist/inventory', icon: Package, label: 'Drug Inventory' },
  ],
};

const ROLE_COLOR = {
  admin: '#8b5cf6', doctor: '#3b82f6', nurse: '#10b981',
  patient: '#0d9488', receptionist: '#f97316', pharmacist: '#ec4899'
};

const PAGE_TITLES = {
  '/admin': 'Dashboard',
  '/admin/users': 'Manage Users',
  '/admin/reports': 'Reports & Analytics',
  '/doctor': 'My Dashboard',
  '/doctor/appointments': 'Appointments',
  '/doctor/prescriptions': 'Prescriptions Issued',
  '/nurse': 'Ward Dashboard',
  '/nurse/wards': 'Wards & Beds',
  '/nurse/admissions': 'Patient Admissions',
  '/nurse/vitals': 'Record Vitals',
  '/patient': 'My Health Dashboard',
  '/patient/profile': 'My Profile',
  '/patient/history': 'Medical History',
  '/receptionist': 'Reception Dashboard',
  '/receptionist/register': 'Register New Patient',
  '/receptionist/appointments': 'Appointments',
  '/pharmacist': 'Pharmacy Dashboard',
  '/pharmacist/dispense': 'Dispense Prescriptions',
  '/pharmacist/inventory': 'Drug Inventory',
};

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const navItems = NAV_CONFIG[user?.role] || [];
  const handleLogout = () => { logout(); navigate('/login'); };
  const initials = user?.full_name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  const roleColor = ROLE_COLOR[user?.role] || '#0d9488';

  // Get current page title
  const currentPath = Object.keys(PAGE_TITLES)
    .sort((a, b) => b.length - a.length)
    .find(p => location.pathname.startsWith(p));
  const pageTitle = PAGE_TITLES[currentPath] || 'CareConnect Hub';

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside className="sidebar">
        {/* Logo */}
        <div className="sidebar-logo">
          <div className="logo-mark">
            <div className="logo-icon">🏥</div>
            <div>
              <div className="logo-text">CareConnect</div>
              <div className="logo-sub">Hub HMS v2</div>
            </div>
          </div>
        </div>

        {/* Role badge */}
        <div style={{ margin: '0 12px 8px', background: `${roleColor}22`, border: `1px solid ${roleColor}44`, borderRadius: 8, padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: roleColor, flexShrink: 0 }} />
          <span style={{ color: roleColor, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {user?.role} Portal
          </span>
        </div>

        {/* Navigation */}
        <nav className="sidebar-nav">
          {navItems.map((item, i) =>
            item.section ? (
              <div key={i} className="nav-section">{item.section}</div>
            ) : (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <item.icon className="icon" size={16} />
                <span style={{ flex: 1 }}>{item.label}</span>
                <ChevronRight size={12} style={{ opacity: 0.3 }} />
              </NavLink>
            )
          )}
        </nav>

        {/* User footer */}
        <div className="sidebar-footer">
          <div className="user-pill">
            {user?.profile_image ? (
              <img
                src={user.profile_image}
                alt={user.full_name}
                style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, border: `2px solid ${roleColor}` }}
                onError={e => { e.target.style.display = 'none'; }}
              />
            ) : (
              <div className="user-avatar" style={{ background: `linear-gradient(135deg, ${roleColor}, ${roleColor}99)` }}>
                {initials}
              </div>
            )}
            <div className="user-info">
              <div className="user-name">{user?.full_name}</div>
              <div className="user-role">{user?.email}</div>
            </div>
            <button className="logout-btn" onClick={handleLogout} title="Sign out">
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <div className="main-content">
        {/* Top bar — always shows page title */}
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 4, height: 24, background: roleColor, borderRadius: 2 }} />
            <h1 className="topbar-title">{pageTitle}</h1>
          </div>
          <div className="topbar-right">
            <div style={{ fontSize: 12, color: 'var(--slate)', background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '5px 12px' }}>
              {new Date().toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '5px 10px' }}>
              {user?.profile_image ? (
                <img src={user.profile_image} alt="" style={{ width: 22, height: 22, borderRadius: '50%', objectFit: 'cover' }} />
              ) : (
                <div style={{ width: 22, height: 22, borderRadius: '50%', background: roleColor, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: 10, fontWeight: 700 }}>{initials}</div>
              )}
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--navy)' }}>{user?.full_name?.split(' ')[0]}</span>
              <span className="badge" style={{ background: `${roleColor}22`, color: roleColor, fontSize: 10 }}>{user?.role}</span>
            </div>
          </div>
        </header>

        <Outlet />
      </div>
    </div>
  );
}