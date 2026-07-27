import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import './index.css';

import LoginPage          from './pages/LoginPage';
import Layout             from './components/Layout';

// Admin
import AdminDashboard     from './pages/admin/AdminDashboard';
import ManageUsers        from './pages/admin/ManageUsers';
import Reports            from './pages/admin/Reports';

// Doctor
import DoctorDashboard    from './pages/doctor/DoctorDashboard';
import DoctorAppointments from './pages/doctor/DoctorAppointments';
import DoctorConsultation from './pages/doctor/DoctorConsultation';
import DoctorPrescriptions from './pages/doctor/DoctorPrescriptions';

// Nurse
import NurseDashboard     from './pages/nurse/NurseDashboard';
import NurseVitals        from './pages/nurse/NurseVitals';
import NurseWards         from './pages/nurse/NurseWards';
import NurseAdmissions    from './pages/nurse/NurseAdmissions';

// Patient — FIX: import from correct files (not re-export stubs)
import PatientDashboard   from './pages/patient/PatientDashboard';
import PatientProfile     from './pages/patient/PatientProfile';
import PatientHistory     from './pages/patient/PatientHistory';

// Receptionist
import ReceptionistDashboard from './pages/receptionist/ReceptionistDashboard';
import RegisterPatient    from './pages/receptionist/RegisterPatient';
import BookAppointment    from './pages/receptionist/BookAppointment';

// Pharmacist
import PharmacistDashboard from './pages/pharmacist/PharmacistDashboard';
import PharmacistDispense  from './pages/pharmacist/PharmacistDispense';
import PharmacistInventory from './pages/pharmacist/PharmacistInventory';

// Route guard: requires auth + optional role check
const RoleRoute = ({ element, roles }) => {
  const { user, loading } = useAuth();
  if (loading) return (
    <div className="loading-spinner" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="spinner" />
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return element;
};

// Redirect to role dashboard after login
const HomeRedirect = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  const routes = {
    admin:        '/admin',
    doctor:       '/doctor',
    nurse:        '/nurse',
    patient:      '/patient',
    receptionist: '/receptionist',
    pharmacist:   '/pharmacist',
  };
  return <Navigate to={routes[user.role] || '/login'} replace />;
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/"      element={<HomeRedirect />} />

          {/* Admin */}
          <Route path="/admin" element={<RoleRoute element={<Layout />} roles={['admin']} />}>
            <Route index        element={<AdminDashboard />} />
            <Route path="users"   element={<ManageUsers />} />
            <Route path="reports" element={<Reports />} />
          </Route>

          {/* Doctor */}
          <Route path="/doctor" element={<RoleRoute element={<Layout />} roles={['doctor']} />}>
            <Route index              element={<DoctorDashboard />} />
            <Route path="appointments" element={<DoctorAppointments />} />
            <Route path="consultation/:id" element={<DoctorConsultation />} />
            <Route path="prescriptions"    element={<DoctorPrescriptions />} />
          </Route>

          {/* Nurse */}
          <Route path="/nurse" element={<RoleRoute element={<Layout />} roles={['nurse']} />}>
            <Route index            element={<NurseDashboard />} />
            <Route path="wards"     element={<NurseWards />} />
            <Route path="admissions" element={<NurseAdmissions />} />
            <Route path="vitals"    element={<NurseVitals />} />
          </Route>

          {/* Patient */}
          <Route path="/patient" element={<RoleRoute element={<Layout />} roles={['patient']} />}>
            <Route index           element={<PatientDashboard />} />
            <Route path="profile"  element={<PatientProfile />} />
            <Route path="history"  element={<PatientHistory />} />
          </Route>

          {/* Receptionist */}
          <Route path="/receptionist" element={<RoleRoute element={<Layout />} roles={['receptionist']} />}>
            <Route index                element={<ReceptionistDashboard />} />
            <Route path="register"      element={<RegisterPatient />} />
            <Route path="appointments"  element={<BookAppointment />} />
          </Route>

          {/* Pharmacist */}
          <Route path="/pharmacist" element={<RoleRoute element={<Layout />} roles={['pharmacist']} />}>
            <Route index            element={<PharmacistDashboard />} />
            <Route path="dispense"  element={<PharmacistDispense />} />
            <Route path="inventory" element={<PharmacistInventory />} />
          </Route>

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
