-- ================================================================
-- CareConnect Hub HMS - PostgreSQL Schema v3 (Fixed)
-- Fixes: NULL bed_id in sp_admit_patient, missing vitals columns,
--        added consultations report type, proper constraints
-- ================================================================

DROP TABLE IF EXISTS prescription_items CASCADE;
DROP TABLE IF EXISTS prescriptions CASCADE;
DROP TABLE IF EXISTS vitals CASCADE;
DROP TABLE IF EXISTS admissions CASCADE;
DROP TABLE IF EXISTS consultations CASCADE;
DROP TABLE IF EXISTS appointments CASCADE;
DROP TABLE IF EXISTS beds CASCADE;
DROP TABLE IF EXISTS wards CASCADE;
DROP TABLE IF EXISTS medications CASCADE;
DROP TABLE IF EXISTS doctors CASCADE;
DROP TABLE IF EXISTS patients CASCADE;
DROP TABLE IF EXISTS users CASCADE;

DROP FUNCTION IF EXISTS sp_register_patient(TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,DATE,TEXT,TEXT,TEXT,TEXT,TEXT);
DROP FUNCTION IF EXISTS sp_book_appointment(INT,INT,DATE,TIME,TEXT,TEXT);
DROP FUNCTION IF EXISTS sp_record_consultation(INT,INT,INT,TEXT,TEXT,BOOLEAN,BOOLEAN);
DROP FUNCTION IF EXISTS sp_dispense_prescription_item(INT,INT,TEXT,INT,TEXT);
DROP FUNCTION IF EXISTS sp_admit_patient(INT,INT,INT,INT,TEXT);
DROP FUNCTION IF EXISTS sp_discharge_patient(INT,TEXT);

-- ================================================================
-- TABLES
-- ================================================================

CREATE TABLE users (
    user_id       SERIAL PRIMARY KEY,
    username      VARCHAR(50)  NOT NULL UNIQUE,
    password      VARCHAR(255) NOT NULL,
    role          VARCHAR(20)  NOT NULL CHECK (role IN ('admin','receptionist','doctor','nurse','patient','pharmacist')),
    full_name     VARCHAR(100) NOT NULL,
    email         VARCHAR(100) NOT NULL UNIQUE,
    phone         VARCHAR(20),
    profile_image TEXT DEFAULT NULL,
    is_active     BOOLEAN DEFAULT TRUE,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE patients (
    patient_id        SERIAL PRIMARY KEY,
    user_id           INT REFERENCES users(user_id) ON DELETE SET NULL,
    date_of_birth     DATE,
    gender            VARCHAR(10) CHECK (gender IN ('Male','Female','Other')),
    address           TEXT,
    emergency_contact VARCHAR(100),
    emergency_phone   VARCHAR(20),
    blood_type        VARCHAR(5),
    allergies         TEXT,
    registered_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE doctors (
    doctor_id      SERIAL PRIMARY KEY,
    user_id        INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    specialization VARCHAR(100),
    license_number VARCHAR(50),
    department     VARCHAR(100)
);

CREATE TABLE wards (
    ward_id        SERIAL PRIMARY KEY,
    ward_name      VARCHAR(100) NOT NULL,
    ward_type      VARCHAR(50),
    total_beds     INT DEFAULT 10,
    available_beds INT DEFAULT 10
);

CREATE TABLE beds (
    bed_id     SERIAL PRIMARY KEY,
    ward_id    INT NOT NULL REFERENCES wards(ward_id) ON DELETE CASCADE,
    bed_number VARCHAR(10) NOT NULL,
    status     VARCHAR(20) DEFAULT 'available' CHECK (status IN ('available','occupied','maintenance'))
);

CREATE TABLE appointments (
    appointment_id   SERIAL PRIMARY KEY,
    patient_id       INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    doctor_id        INT NOT NULL REFERENCES doctors(doctor_id) ON DELETE CASCADE,
    appointment_date DATE NOT NULL,
    appointment_time TIME NOT NULL,
    status           VARCHAR(20) DEFAULT 'scheduled' CHECK (status IN ('scheduled','completed','cancelled','walk-in')),
    appointment_type VARCHAR(20) DEFAULT 'scheduled' CHECK (appointment_type IN ('scheduled','walk-in','follow-up','emergency')),
    reason           TEXT,
    notes            TEXT,
    created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE consultations (
    consultation_id    SERIAL PRIMARY KEY,
    appointment_id     INT NOT NULL REFERENCES appointments(appointment_id) ON DELETE CASCADE,
    patient_id         INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    doctor_id          INT NOT NULL REFERENCES doctors(doctor_id) ON DELETE CASCADE,
    diagnosis          TEXT,
    treatment_notes    TEXT,
    follow_up_required BOOLEAN DEFAULT FALSE,
    admission_required BOOLEAN DEFAULT FALSE,
    consultation_date  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE medications (
    medication_id  SERIAL PRIMARY KEY,
    name           VARCHAR(100) NOT NULL,
    generic_name   VARCHAR(100),
    category       VARCHAR(50),
    unit           VARCHAR(20) DEFAULT 'tablet',
    stock_quantity INT DEFAULT 0 CHECK (stock_quantity >= 0),
    reorder_level  INT DEFAULT 10,
    is_available   BOOLEAN DEFAULT TRUE,
    added_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE prescriptions (
    prescription_id SERIAL PRIMARY KEY,
    consultation_id INT NOT NULL REFERENCES consultations(consultation_id) ON DELETE CASCADE,
    patient_id      INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    doctor_id       INT NOT NULL REFERENCES doctors(doctor_id) ON DELETE CASCADE,
    issue_date      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status          VARCHAR(30) DEFAULT 'pending' CHECK (status IN ('pending','dispensed','partially_dispensed','cancelled')),
    notes           TEXT
);

CREATE TABLE prescription_items (
    item_id             SERIAL PRIMARY KEY,
    prescription_id     INT NOT NULL REFERENCES prescriptions(prescription_id) ON DELETE CASCADE,
    medication_id       INT NOT NULL REFERENCES medications(medication_id) ON DELETE RESTRICT,
    dosage              VARCHAR(50),
    frequency           VARCHAR(50),
    duration            VARCHAR(50),
    quantity_prescribed INT DEFAULT 0,
    quantity_dispensed  INT DEFAULT 0,
    dispense_status     VARCHAR(30) DEFAULT 'pending' CHECK (dispense_status IN ('pending','dispensed','out_of_stock','partially_dispensed')),
    dispensed_at        TIMESTAMP,
    dispensed_by        INT REFERENCES users(user_id) ON DELETE SET NULL,
    pharmacist_notes    TEXT
);

CREATE TABLE admissions (
    admission_id      SERIAL PRIMARY KEY,
    patient_id        INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    doctor_id         INT NOT NULL REFERENCES doctors(doctor_id) ON DELETE CASCADE,
    ward_id           INT REFERENCES wards(ward_id) ON DELETE SET NULL,
    bed_id            INT REFERENCES beds(bed_id) ON DELETE SET NULL,
    admission_date    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    discharge_date    TIMESTAMP,
    status            VARCHAR(20) DEFAULT 'waiting' CHECK (status IN ('waiting','admitted','discharged')),
    reason            TEXT,
    discharge_summary TEXT
);

-- FIX: Added pain_level, is_fasting, patient_position as proper typed columns
CREATE TABLE vitals (
    vital_id          SERIAL PRIMARY KEY,
    patient_id        INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    admission_id      INT REFERENCES admissions(admission_id) ON DELETE SET NULL,
    recorded_by       INT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
    blood_pressure    VARCHAR(20),
    temperature       DECIMAL(4,1),
    pulse             INT,
    oxygen_saturation INT,
    weight            DECIMAL(5,1),
    height            DECIMAL(5,1),
    pain_level        INT DEFAULT 0 CHECK (pain_level >= 0 AND pain_level <= 10),
    is_fasting        BOOLEAN DEFAULT FALSE,
    patient_position  VARCHAR(20) DEFAULT 'sitting' CHECK (patient_position IN ('sitting','lying','standing')),
    notes             TEXT,
    recorded_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ================================================================
-- INDEXES
-- ================================================================
CREATE INDEX idx_apts_date        ON appointments(appointment_date);
CREATE INDEX idx_apts_doctor      ON appointments(doctor_id);
CREATE INDEX idx_apts_patient     ON appointments(patient_id);
CREATE INDEX idx_vitals_patient   ON vitals(patient_id);
CREATE INDEX idx_presc_patient    ON prescriptions(patient_id);
CREATE INDEX idx_presc_items      ON prescription_items(prescription_id);
CREATE INDEX idx_admissions_pat   ON admissions(patient_id);
CREATE INDEX idx_admissions_stat  ON admissions(status);

-- ================================================================
-- STORED PROCEDURES
-- ================================================================

-- SP1: Register patient (users + patients) - 2 tables
CREATE OR REPLACE FUNCTION sp_register_patient(
    p_username TEXT, p_password TEXT, p_full_name TEXT, p_email TEXT, p_phone TEXT,
    p_gender TEXT, p_dob DATE, p_address TEXT, p_blood_type TEXT, p_allergies TEXT,
    p_emergency_contact TEXT, p_emergency_phone TEXT
) RETURNS INT AS $$
DECLARE
    v_uid INT;
    v_pid INT;
BEGIN
    INSERT INTO users(username, password, role, full_name, email, phone)
    VALUES(p_username, p_password, 'patient', p_full_name, p_email, p_phone)
    RETURNING user_id INTO v_uid;

    INSERT INTO patients(user_id, date_of_birth, gender, address, blood_type, allergies, emergency_contact, emergency_phone)
    VALUES(v_uid, p_dob, p_gender, p_address, p_blood_type, p_allergies, p_emergency_contact, p_emergency_phone)
    RETURNING patient_id INTO v_pid;

    RETURN v_pid;
EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Username or email already exists';
END;
$$ LANGUAGE plpgsql;

-- SP2: Book appointment with conflict check (appointments table)
CREATE OR REPLACE FUNCTION sp_book_appointment(
    p_patient_id INT, p_doctor_id INT, p_date DATE,
    p_time TIME, p_reason TEXT, p_type TEXT
) RETURNS INT AS $$
DECLARE
    v_conflict INT;
    v_id       INT;
BEGIN
    SELECT COUNT(*) INTO v_conflict
    FROM appointments
    WHERE doctor_id = p_doctor_id
      AND appointment_date = p_date
      AND appointment_time = p_time
      AND status != 'cancelled';

    IF v_conflict > 0 THEN
        RAISE EXCEPTION 'Time slot % % is already booked for this doctor', p_date, p_time;
    END IF;

    INSERT INTO appointments(patient_id, doctor_id, appointment_date, appointment_time, reason, appointment_type, status)
    VALUES(p_patient_id, p_doctor_id, p_date, p_time, p_reason,
           COALESCE(p_type,'scheduled'), COALESCE(p_type,'scheduled'))
    RETURNING appointment_id INTO v_id;

    RETURN v_id;
END;
$$ LANGUAGE plpgsql;

-- SP3: Record consultation + update appointment (consultations + appointments)
CREATE OR REPLACE FUNCTION sp_record_consultation(
    p_appointment_id INT, p_patient_id INT, p_doctor_id INT,
    p_diagnosis TEXT, p_treatment TEXT, p_follow_up BOOLEAN, p_admission BOOLEAN
) RETURNS INT AS $$
DECLARE
    v_id INT;
BEGIN
    -- Prevent duplicate consultations for same appointment
    IF EXISTS (SELECT 1 FROM consultations WHERE appointment_id = p_appointment_id) THEN
        RAISE EXCEPTION 'Consultation already exists for this appointment';
    END IF;

    INSERT INTO consultations(appointment_id, patient_id, doctor_id, diagnosis, treatment_notes, follow_up_required, admission_required)
    VALUES(p_appointment_id, p_patient_id, p_doctor_id, p_diagnosis, p_treatment, p_follow_up, p_admission)
    RETURNING consultation_id INTO v_id;

    UPDATE appointments SET status = 'completed' WHERE appointment_id = p_appointment_id;

    RETURN v_id;
END;
$$ LANGUAGE plpgsql;

-- SP4: Admit patient (admissions + beds + wards) - FIX: handles NULL bed_id safely
CREATE OR REPLACE FUNCTION sp_admit_patient(
    p_patient_id INT, p_doctor_id INT, p_ward_id INT, p_bed_id INT, p_reason TEXT
) RETURNS INT AS $$
DECLARE
    v_avail INT;
    v_id    INT;
BEGIN
    -- Only check bed availability if a bed was selected
    IF p_bed_id IS NOT NULL THEN
        SELECT COUNT(*) INTO v_avail
        FROM beds WHERE bed_id = p_bed_id AND status = 'available';

        IF v_avail = 0 THEN
            RAISE EXCEPTION 'Selected bed is no longer available';
        END IF;
    END IF;

    INSERT INTO admissions(patient_id, doctor_id, ward_id, bed_id, reason, status)
    VALUES(p_patient_id, p_doctor_id, p_ward_id, p_bed_id, p_reason, 'admitted')
    RETURNING admission_id INTO v_id;

    -- Only update bed/ward if bed was assigned
    IF p_bed_id IS NOT NULL THEN
        UPDATE beds SET status = 'occupied' WHERE bed_id = p_bed_id;
    END IF;

    IF p_ward_id IS NOT NULL THEN
        UPDATE wards SET available_beds = GREATEST(0, available_beds - 1) WHERE ward_id = p_ward_id;
    END IF;

    RETURN v_id;
END;
$$ LANGUAGE plpgsql;

-- SP5: Discharge patient (admissions + beds + wards)
CREATE OR REPLACE FUNCTION sp_discharge_patient(p_admission_id INT, p_summary TEXT)
RETURNS VOID AS $$
DECLARE
    v_bed  INT;
    v_ward INT;
BEGIN
    SELECT bed_id, ward_id INTO v_bed, v_ward
    FROM admissions WHERE admission_id = p_admission_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Admission % not found', p_admission_id;
    END IF;

    UPDATE admissions
    SET status           = 'discharged',
        discharge_date   = NOW(),
        discharge_summary = p_summary
    WHERE admission_id = p_admission_id;

    IF v_bed IS NOT NULL THEN
        UPDATE beds SET status = 'available' WHERE bed_id = v_bed;
    END IF;
    IF v_ward IS NOT NULL THEN
        UPDATE wards SET available_beds = available_beds + 1 WHERE ward_id = v_ward;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- SP6: Dispense prescription item (prescription_items + medications + prescriptions)
CREATE OR REPLACE FUNCTION sp_dispense_prescription_item(
    p_item_id   INT,
    p_qty       INT,
    p_status    TEXT,
    p_pharm_id  INT,
    p_notes     TEXT
) RETURNS VOID AS $$
DECLARE
    v_med_id   INT;
    v_presc_id INT;
    v_d INT; v_o INT; v_t INT;
    v_ns TEXT;
BEGIN
    SELECT medication_id, prescription_id
    INTO v_med_id, v_presc_id
    FROM prescription_items WHERE item_id = p_item_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Prescription item % not found', p_item_id;
    END IF;

    UPDATE prescription_items
    SET quantity_dispensed = p_qty,
        dispense_status    = p_status,
        pharmacist_notes   = p_notes,
        dispensed_at       = CASE WHEN p_status != 'pending' THEN NOW() ELSE NULL END,
        dispensed_by       = p_pharm_id
    WHERE item_id = p_item_id;

    -- Deduct stock only when actually dispensing
    IF p_status IN ('dispensed', 'partially_dispensed') AND p_qty > 0 THEN
        UPDATE medications
        SET stock_quantity = GREATEST(0, stock_quantity - p_qty)
        WHERE medication_id = v_med_id;
    END IF;

    -- Recalculate overall prescription status
    SELECT
        COUNT(*) FILTER (WHERE dispense_status = 'dispensed'),
        COUNT(*) FILTER (WHERE dispense_status = 'out_of_stock'),
        COUNT(*)
    INTO v_d, v_o, v_t
    FROM prescription_items WHERE prescription_id = v_presc_id;

    v_ns := CASE
        WHEN v_d = v_t                THEN 'dispensed'
        WHEN v_d > 0 OR v_o > 0      THEN 'partially_dispensed'
        ELSE 'pending'
    END;

    UPDATE prescriptions SET status = v_ns WHERE prescription_id = v_presc_id;
END;
$$ LANGUAGE plpgsql;

-- ================================================================
-- SAMPLE DATA
-- ================================================================

-- All passwords = 'Admin@123'
INSERT INTO users(username,password,role,full_name,email,phone) VALUES
('admin',           '$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO','admin',        'System Administrator', 'admin@careconnect.co.za',    '011-000-0001'),
('reception1',      '$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO','receptionist', 'Thandi Dlamini',       'thandi@careconnect.co.za',   '011-000-0002'),
('dr_smith',        '$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO','doctor',       'Dr. James Smith',      'jsmith@careconnect.co.za',   '011-000-0003'),
('dr_nkosi',        '$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO','doctor',       'Dr. Nomsa Nkosi',      'nnkosi@careconnect.co.za',   '011-000-0004'),
('nurse_zulu',      '$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO','nurse',        'Zanele Zulu',          'zzulu@careconnect.co.za',    '011-000-0005'),
('nurse_khumalo',   '$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO','nurse',        'Sipho Khumalo',        'skhumalo@careconnect.co.za', '011-000-0006'),
('patient_mokoena', '$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO','patient',      'Sipho Mokoena',        'smokoena@gmail.com',         '072-111-2222'),
('patient_sithole', '$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO','patient',      'Bongani Sithole',      'bsithole@gmail.com',         '073-333-4444'),
('patient_van',     '$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO','patient',      'Maria van der Merwe',  'mvandermerwe@gmail.com',     '082-555-6666'),
('pharmacist1',     '$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO','pharmacist',   'Lerato Molefe',        'lmolefe@careconnect.co.za',  '011-000-0009'),
('pharmacist2',     '$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO','pharmacist',   'Kwena Sithole',        'ksithole@careconnect.co.za', '011-000-0010');

INSERT INTO doctors(user_id,specialization,license_number,department) VALUES
(3,'General Practitioner','MP001234','General Medicine'),
(4,'Cardiology','MP005678','Cardiology');

INSERT INTO patients(user_id,date_of_birth,gender,address,emergency_contact,emergency_phone,blood_type,allergies) VALUES
(7,'1985-03-15','Male',  '12 Soweto Ave, Johannesburg','Nomsa Mokoena',       '072-999-8888','O+','Penicillin'),
(8,'1990-07-22','Male',  '45 Pretoria Rd, Tshwane',   'Thandi Sithole',      '073-777-6666','A+','None'),
(9,'1975-11-30','Female','78 Main Rd, Cape Town',      'Pieter van der Merwe','082-333-2222','B-','Sulfa drugs');

INSERT INTO wards(ward_name,ward_type,total_beds,available_beds) VALUES
('Ward A - General','General',10,8),
('Ward B - Cardiology','Cardiac',6,4),
('ICU','Intensive Care',4,2),
('Ward C - Surgical','Surgical',8,6);

INSERT INTO beds(ward_id,bed_number,status) VALUES
(1,'A-01','occupied'),(1,'A-02','occupied'),(1,'A-03','available'),(1,'A-04','available'),
(1,'A-05','available'),(1,'A-06','available'),(1,'A-07','available'),(1,'A-08','available'),
(1,'A-09','available'),(1,'A-10','available'),
(2,'B-01','occupied'),(2,'B-02','occupied'),(2,'B-03','available'),(2,'B-04','available'),
(2,'B-05','available'),(2,'B-06','available'),
(3,'ICU-01','occupied'),(3,'ICU-02','occupied'),(3,'ICU-03','available'),(3,'ICU-04','available'),
(4,'C-01','available'),(4,'C-02','available'),(4,'C-03','available'),(4,'C-04','available'),
(4,'C-05','available'),(4,'C-06','available'),(4,'C-07','available'),(4,'C-08','available');

INSERT INTO medications(name,generic_name,category,unit,stock_quantity,reorder_level) VALUES
('Panado 500mg','Paracetamol','Analgesic','tablet',500,50),
('Augmentin 625mg','Amoxicillin/Clavulanate','Antibiotic','tablet',200,30),
('Voltaren 50mg','Diclofenac','Anti-inflammatory','tablet',150,20),
('Losartan 50mg','Losartan','Antihypertensive','tablet',0,30),
('Metformin 500mg','Metformin','Antidiabetic','tablet',80,20),
('Ventolin Inhaler','Salbutamol','Bronchodilator','inhaler',5,10),
('Amoxicillin 250mg','Amoxicillin','Antibiotic','capsule',0,30),
('Omeprazole 20mg','Omeprazole','Proton Pump Inhibitor','capsule',120,20),
('Atenolol 50mg','Atenolol','Beta Blocker','tablet',90,20),
('Clopidogrel 75mg','Clopidogrel','Antiplatelet','tablet',60,15),
('Aspirin 100mg','Aspirin','Antiplatelet','tablet',300,30),
('Lisinopril 10mg','Lisinopril','Antihypertensive','tablet',110,20);

INSERT INTO appointments(patient_id,doctor_id,appointment_date,appointment_time,status,appointment_type,reason) VALUES
(1,1,CURRENT_DATE,'09:00:00','scheduled','scheduled','Routine checkup'),
(2,2,CURRENT_DATE,'10:30:00','scheduled','scheduled','Chest pain evaluation'),
(3,1,CURRENT_DATE,'11:00:00','completed','follow-up','Hypertension follow-up'),
(1,1,CURRENT_DATE-2,'09:00:00','completed','scheduled','Flu symptoms'),
(2,2,CURRENT_DATE-6,'14:00:00','completed','follow-up','Cardiac review');

INSERT INTO consultations(appointment_id,patient_id,doctor_id,diagnosis,treatment_notes,follow_up_required,admission_required) VALUES
(3,3,1,'Hypertension Stage 1','Lifestyle changes, medication adjustment. BP: 145/95',TRUE,FALSE),
(4,1,1,'Upper Respiratory Infection','Prescribed antibiotics and rest for 5 days',FALSE,FALSE),
(5,2,2,'Stable Angina','Adjusted cardiac meds. ECG done - stable.',TRUE,FALSE);

INSERT INTO prescriptions(consultation_id,patient_id,doctor_id,status) VALUES
(1,3,1,'dispensed'),
(2,1,1,'pending'),
(3,2,2,'partially_dispensed');

INSERT INTO prescription_items(prescription_id,medication_id,dosage,frequency,duration,quantity_prescribed,quantity_dispensed,dispense_status) VALUES
(1,1,'500mg','Twice daily','7 days',14,14,'dispensed'),
(1,9,'50mg','Once daily','30 days',30,30,'dispensed'),
(2,2,'625mg','Three times daily','5 days',15,0,'pending'),
(2,1,'500mg','As needed','5 days',10,0,'pending'),
(3,10,'75mg','Once daily','30 days',30,30,'dispensed'),
(3,4,'50mg','Once daily','30 days',30,0,'out_of_stock');

INSERT INTO admissions(patient_id,doctor_id,ward_id,bed_id,status,reason) VALUES
(1,1,1,1,'admitted','Severe respiratory distress'),
(2,2,2,11,'admitted','Cardiac monitoring required');

INSERT INTO vitals(patient_id,admission_id,recorded_by,blood_pressure,temperature,pulse,oxygen_saturation,weight,height,pain_level,is_fasting,patient_position) VALUES
(1,1,5,'120/80',37.2,78,98,75.5,175.0,2,FALSE,'sitting'),
(1,1,5,'125/82',37.5,82,97,75.5,175.0,3,FALSE,'lying'),
(2,2,5,'138/90',36.8,88,95,82.0,180.0,5,TRUE,'sitting'),
(2,2,5,'135/88',37.0,85,96,82.0,180.0,4,FALSE,'sitting'),
(3,NULL,5,'145/95',36.9,76,99,68.0,165.0,1,FALSE,'sitting');
