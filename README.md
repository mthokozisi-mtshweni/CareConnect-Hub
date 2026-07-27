# 🏥 CareConnect Hub — Hospital Management System

A full-stack Hospital Management System built with **React JS**, **Node.js (Express)**, and **MySQL 5.5**.

---

## 👥 System Users & Roles

| Role | Username | Password | Access |
|------|----------|----------|--------|
| Admin | `admin` | `Admin@123` | Full system access, user management, reports |
| Doctor | `dr_smith` | `Admin@123` | Appointments, consultations, prescriptions |
| Doctor | `dr_nkosi` | `Admin@123` | Appointments, consultations, prescriptions |
| Nurse | `nurse_zulu` | `Admin@123` | Wards, admissions, vitals |
| Receptionist | `reception1` | `Admin@123` | Register patients, book appointments |
| Patient | `patient_mokoena` | `Admin@123` | View profile, appointments, history |
| Patient | `patient_sithole` | `Admin@123` | View profile, appointments, history |
| Pharmacist | `pharmacist1` | `Admin@123` | Dispense prescriptions, drug inventory |
| Pharmacist | `pharmacist2` | `Admin@123` | Dispense prescriptions, drug inventory |

---

## 🗂️ Project Structure

```
careconnect/
├── backend/               # Node.js Express API
│   ├── config/
│   │   └── db.js          # MySQL connection
│   ├── middleware/
│   │   └── auth.js        # JWT authentication
│   ├── routes/
│   │   ├── auth.js        # Login, me, change-password
│   │   ├── users.js       # Admin user CRUD + stats
│   │   ├── patients.js    # Patient records & history
│   │   ├── appointments.js # Appointment management
│   │   ├── consultations.js # Consultations & prescriptions
│   │   └── hospital.js    # Wards, admissions, vitals, meds, reports
│   ├── database.sql       # Complete DB schema + sample data
│   ├── server.js          # Express app entry point
│   ├── .env               # Environment config
│   └── package.json
│
└── frontend/              # React JS frontend
    ├── public/
    │   └── index.html
    └── src/
        ├── context/
        │   └── AuthContext.js     # Auth state management
        ├── components/
        │   └── Layout.js          # Sidebar + navigation shell
        ├── pages/
        │   ├── LoginPage.js       # Login + demo quick-login
        │   ├── admin/
        │   │   ├── AdminDashboard.js
        │   │   ├── ManageUsers.js  # Full CRUD for all users
        │   │   └── Reports.js      # CSV-exportable reports
        │   ├── doctor/
        │   │   ├── DoctorDashboard.js
        │   │   ├── DoctorAppointments.js
        │   │   ├── DoctorConsultation.js  # Full consultation + prescription
        │   │   └── DoctorPrescriptions.js
        │   ├── nurse/
        │   │   ├── NurseDashboard.js
        │   │   ├── NurseWards.js    # Ward + bed management
        │   │   ├── NurseAdmissions.js
        │   │   └── NurseVitals.js
        │   ├── receptionist/
        │   │   ├── ReceptionistDashboard.js
        │   │   ├── RegisterPatient.js  # 2-step registration
        │   │   └── BookAppointment.js
        │   ├── patient/
        │   │   ├── PatientDashboard.js
        │   │   ├── PatientProfile.js
        │   │   └── PatientHistory.js
        │   └── pharmacist/
        │       ├── PharmacistDashboard.js
        │       ├── PharmacistDispense.js  # Prescription dispensing with out-of-stock tracking
        │       └── PharmacistInventory.js # Drug stock CRUD
        ├── App.js           # Router + role-based routing
        ├── index.css        # Global design system
        └── index.js
```

---

## ⚙️ Setup Instructions

### 1. Database Setup (MySQL 5.5)

Open MySQL and run:

```sql
-- Option A: MySQL command line
mysql -u root -p < backend/database.sql

-- Option B: Paste into phpMyAdmin or MySQL Workbench
-- Open backend/database.sql and execute it
```

This creates the `careconnect_db` database with all tables and sample data.

---

### 2. Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Configure environment
# Edit .env file — set your MySQL credentials:
# DB_HOST=localhost
# DB_USER=root
# DB_PASSWORD=your_mysql_password
# DB_NAME=careconnect_db
# JWT_SECRET=careconnect_secret_key_2026

# Start the API server
npm start
# or for development with auto-reload:
npm run dev

# API will run on: http://localhost:5000
```

---

### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start the React development server
npm start

# App will open at: http://localhost:3000
```

---

## 🔧 Environment Variables (backend/.env)

```
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=yourpassword
DB_NAME=careconnect_db
JWT_SECRET=careconnect_secret_key_2026
JWT_EXPIRES_IN=8h
```

---

## 📋 API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login — returns JWT token |
| GET | `/api/auth/me` | Get current user profile |
| POST | `/api/auth/change-password` | Change password |

### Users (Admin)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/users` | List all users |
| POST | `/api/users` | Create user |
| PUT | `/api/users/:id` | Update user |
| DELETE | `/api/users/:id` | Deactivate user |
| GET | `/api/users/admin/stats` | Dashboard statistics |

### Patients
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/patients` | List patients (with search) |
| GET | `/api/patients/:id` | Get patient details |
| GET | `/api/patients/me/profile` | Current patient's profile |
| POST | `/api/patients` | Register patient |
| PUT | `/api/patients/:id` | Update patient |
| GET | `/api/patients/:id/history` | Consultation history |
| GET | `/api/patients/:id/appointments` | Patient appointments |
| GET | `/api/patients/:id/prescriptions` | Patient prescriptions |
| GET | `/api/patients/:id/vitals` | Patient vitals |

### Appointments
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/appointments` | List (with filters) |
| GET | `/api/appointments/today` | Today's appointments |
| GET | `/api/appointments/doctors` | Doctor list |
| POST | `/api/appointments` | Book appointment |
| PUT | `/api/appointments/:id` | Update appointment |
| DELETE | `/api/appointments/:id` | Cancel appointment |

### Consultations & Prescriptions
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/consultations` | List consultations |
| POST | `/api/consultations` | Create consultation |
| PUT | `/api/consultations/:id` | Update consultation |
| GET | `/api/consultations/prescriptions` | List prescriptions |
| POST | `/api/consultations/prescriptions` | Create prescription |
| GET | `/api/consultations/prescriptions/:id/items` | Get prescription items |
| PUT | `/api/consultations/prescriptions/:id` | Update prescription |
| PUT | `/api/consultations/prescription-items/:id` | Dispense item (pharmacist) |

### Hospital Operations
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET/POST/PUT | `/api/hospital/wards` | Ward management |
| GET | `/api/hospital/wards/:id/beds` | Beds in a ward |
| GET/POST/PUT | `/api/hospital/admissions` | Admission management |
| GET/POST/PUT/DELETE | `/api/hospital/vitals` | Vitals management |
| GET/POST/PUT/DELETE | `/api/hospital/medications` | Drug inventory |
| GET | `/api/hospital/reports` | Generate reports |

---

## 💊 Pharmacist Features (New Role)

The Pharmacist role includes:

1. **Dashboard** — Live prescription queue, stock alerts, low/out-of-stock counters
2. **Dispense Prescriptions**
   - View all pending prescriptions with patient & doctor details
   - Expand each prescription to see individual medication items
   - Set quantity dispensed per item
   - Mark items as: ✅ Dispensed / 🔄 Partially Dispensed / ❌ Out of Stock
   - Add pharmacist notes (visible on patient file)
   - Auto-Process All: one-click smart dispensing that checks stock
   - Stock is automatically deducted when items are dispensed
3. **Drug Inventory**
   - Full CRUD for medications
   - Stock level indicators with visual progress bars
   - Low stock / out of stock alerts
   - Quick Restock modal
   - Filter by category, search by name
   - Mark medications as unavailable/discontinued

---

## 🎨 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React JS 18, React Router v6 |
| Styling | Custom CSS Design System (Syne + DM Sans fonts) |
| HTTP Client | Axios |
| Backend | Node.js, Express.js |
| Authentication | JWT (jsonwebtoken) |
| Password Hashing | bcryptjs |
| Database | MySQL 5.5 |
| Database Driver | mysql (npm) |

---

## 🚀 Features by Role

### 👑 Admin
- Dashboard with live hospital metrics
- Full CRUD for all system users (doctors, nurses, receptionists, patients, pharmacists)
- Role-based access, activate/deactivate accounts
- Generate reports: Appointments, Admissions, Prescriptions
- Export reports to CSV

### 📋 Receptionist
- Register new patients (2-step: account + medical profile)
- Search existing patient records
- Book, edit and cancel appointments
- View daily appointment schedule

### 🩺 Doctor
- View today's appointment queue
- Conduct consultations — record diagnosis + treatment notes
- Review patient medical history before consultation
- Issue prescriptions with multiple medications
- View prescription dispensing status from pharmacist

### 💊 Nurse
- Ward and bed management (occupancy tracking)
- Admit patients to specific wards/beds
- Discharge patients (bed auto-freed)
- Record patient vitals (BP, temp, pulse, O₂ saturation, weight, height)
- Abnormal vital alerts highlighted automatically

### 🏥 Patient
- View personal profile
- View upcoming and past appointments
- Access full medical history (consultations, prescriptions)

### ⚗️ Pharmacist
- Process prescription queue
- Dispense medications and record quantities given
- Mark out-of-stock items with pharmacist notes added to patient file
- Manage full drug inventory with stock alerts
- Restock medications

---

## 📝 Notes

- All passwords in demo data use bcrypt hash of `Admin@123`
- JWT tokens expire after 8 hours
- The system uses MySQL 5.5 compatible SQL (no JSON columns, no window functions)
- Bed availability is automatically updated on admission/discharge
- Stock quantity is automatically deducted when pharmacist dispenses medications
