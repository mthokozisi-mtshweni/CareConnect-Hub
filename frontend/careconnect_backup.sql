--
-- PostgreSQL database dump
--

\restrict XlN1ozhZ1a0Drc2ooIPkF5z1Lojsb0JIhpJA5QVvyDaKcNsZ2j84Mf6AnCOuuUe

-- Dumped from database version 16.13 (Ubuntu 16.13-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.13 (Ubuntu 16.13-0ubuntu0.24.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: careconnect_user
--

-- *not* creating schema, since initdb creates it


ALTER SCHEMA public OWNER TO careconnect_user;

--
-- Name: sp_admit_patient(integer, integer, integer, integer, text); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.sp_admit_patient(p_patient_id integer, p_doctor_id integer, p_ward_id integer, p_bed_id integer, p_reason text) RETURNS integer
    LANGUAGE plpgsql
    AS $$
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
$$;


ALTER FUNCTION public.sp_admit_patient(p_patient_id integer, p_doctor_id integer, p_ward_id integer, p_bed_id integer, p_reason text) OWNER TO postgres;

--
-- Name: sp_book_appointment(integer, integer, date, time without time zone, text, text); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.sp_book_appointment(p_patient_id integer, p_doctor_id integer, p_date date, p_time time without time zone, p_reason text, p_type text) RETURNS integer
    LANGUAGE plpgsql
    AS $$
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
$$;


ALTER FUNCTION public.sp_book_appointment(p_patient_id integer, p_doctor_id integer, p_date date, p_time time without time zone, p_reason text, p_type text) OWNER TO postgres;

--
-- Name: sp_discharge_patient(integer, text); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.sp_discharge_patient(p_admission_id integer, p_summary text) RETURNS void
    LANGUAGE plpgsql
    AS $$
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
$$;


ALTER FUNCTION public.sp_discharge_patient(p_admission_id integer, p_summary text) OWNER TO postgres;

--
-- Name: sp_dispense_prescription_item(integer, integer, text, integer, text); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.sp_dispense_prescription_item(p_item_id integer, p_qty integer, p_status text, p_pharm_id integer, p_notes text) RETURNS void
    LANGUAGE plpgsql
    AS $$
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
$$;


ALTER FUNCTION public.sp_dispense_prescription_item(p_item_id integer, p_qty integer, p_status text, p_pharm_id integer, p_notes text) OWNER TO postgres;

--
-- Name: sp_record_consultation(integer, integer, integer, text, text, boolean, boolean); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.sp_record_consultation(p_appointment_id integer, p_patient_id integer, p_doctor_id integer, p_diagnosis text, p_treatment text, p_follow_up boolean, p_admission boolean) RETURNS integer
    LANGUAGE plpgsql
    AS $$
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
$$;


ALTER FUNCTION public.sp_record_consultation(p_appointment_id integer, p_patient_id integer, p_doctor_id integer, p_diagnosis text, p_treatment text, p_follow_up boolean, p_admission boolean) OWNER TO postgres;

--
-- Name: sp_register_patient(text, text, text, text, text, text, date, text, text, text, text, text); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.sp_register_patient(p_username text, p_password text, p_full_name text, p_email text, p_phone text, p_gender text, p_dob date, p_address text, p_blood_type text, p_allergies text, p_emergency_contact text, p_emergency_phone text) RETURNS integer
    LANGUAGE plpgsql
    AS $$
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
$$;


ALTER FUNCTION public.sp_register_patient(p_username text, p_password text, p_full_name text, p_email text, p_phone text, p_gender text, p_dob date, p_address text, p_blood_type text, p_allergies text, p_emergency_contact text, p_emergency_phone text) OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: admissions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.admissions (
    admission_id integer NOT NULL,
    patient_id integer NOT NULL,
    doctor_id integer NOT NULL,
    ward_id integer,
    bed_id integer,
    admission_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    discharge_date timestamp without time zone,
    status character varying(20) DEFAULT 'waiting'::character varying,
    reason text,
    discharge_summary text,
    CONSTRAINT admissions_status_check CHECK (((status)::text = ANY ((ARRAY['waiting'::character varying, 'admitted'::character varying, 'discharged'::character varying])::text[])))
);


ALTER TABLE public.admissions OWNER TO postgres;

--
-- Name: admissions_admission_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.admissions_admission_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.admissions_admission_id_seq OWNER TO postgres;

--
-- Name: admissions_admission_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.admissions_admission_id_seq OWNED BY public.admissions.admission_id;


--
-- Name: appointments; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.appointments (
    appointment_id integer NOT NULL,
    patient_id integer NOT NULL,
    doctor_id integer NOT NULL,
    appointment_date date NOT NULL,
    appointment_time time without time zone NOT NULL,
    status character varying(20) DEFAULT 'scheduled'::character varying,
    appointment_type character varying(20) DEFAULT 'scheduled'::character varying,
    reason text,
    notes text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT appointments_appointment_type_check CHECK (((appointment_type)::text = ANY ((ARRAY['scheduled'::character varying, 'walk-in'::character varying, 'follow-up'::character varying, 'emergency'::character varying])::text[]))),
    CONSTRAINT appointments_status_check CHECK (((status)::text = ANY ((ARRAY['scheduled'::character varying, 'completed'::character varying, 'cancelled'::character varying, 'walk-in'::character varying])::text[])))
);


ALTER TABLE public.appointments OWNER TO postgres;

--
-- Name: appointments_appointment_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.appointments_appointment_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.appointments_appointment_id_seq OWNER TO postgres;

--
-- Name: appointments_appointment_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.appointments_appointment_id_seq OWNED BY public.appointments.appointment_id;


--
-- Name: beds; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.beds (
    bed_id integer NOT NULL,
    ward_id integer NOT NULL,
    bed_number character varying(10) NOT NULL,
    status character varying(20) DEFAULT 'available'::character varying,
    CONSTRAINT beds_status_check CHECK (((status)::text = ANY ((ARRAY['available'::character varying, 'occupied'::character varying, 'maintenance'::character varying])::text[])))
);


ALTER TABLE public.beds OWNER TO postgres;

--
-- Name: beds_bed_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.beds_bed_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.beds_bed_id_seq OWNER TO postgres;

--
-- Name: beds_bed_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.beds_bed_id_seq OWNED BY public.beds.bed_id;


--
-- Name: consultations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.consultations (
    consultation_id integer NOT NULL,
    appointment_id integer NOT NULL,
    patient_id integer NOT NULL,
    doctor_id integer NOT NULL,
    diagnosis text,
    treatment_notes text,
    follow_up_required boolean DEFAULT false,
    admission_required boolean DEFAULT false,
    consultation_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.consultations OWNER TO postgres;

--
-- Name: consultations_consultation_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.consultations_consultation_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.consultations_consultation_id_seq OWNER TO postgres;

--
-- Name: consultations_consultation_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.consultations_consultation_id_seq OWNED BY public.consultations.consultation_id;


--
-- Name: doctors; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.doctors (
    doctor_id integer NOT NULL,
    user_id integer NOT NULL,
    specialization character varying(100),
    license_number character varying(50),
    department character varying(100)
);


ALTER TABLE public.doctors OWNER TO postgres;

--
-- Name: doctors_doctor_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.doctors_doctor_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.doctors_doctor_id_seq OWNER TO postgres;

--
-- Name: doctors_doctor_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.doctors_doctor_id_seq OWNED BY public.doctors.doctor_id;


--
-- Name: medications; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.medications (
    medication_id integer NOT NULL,
    name character varying(100) NOT NULL,
    generic_name character varying(100),
    category character varying(50),
    unit character varying(20) DEFAULT 'tablet'::character varying,
    stock_quantity integer DEFAULT 0,
    reorder_level integer DEFAULT 10,
    is_available boolean DEFAULT true,
    added_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT medications_stock_quantity_check CHECK ((stock_quantity >= 0))
);


ALTER TABLE public.medications OWNER TO postgres;

--
-- Name: medications_medication_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.medications_medication_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.medications_medication_id_seq OWNER TO postgres;

--
-- Name: medications_medication_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.medications_medication_id_seq OWNED BY public.medications.medication_id;


--
-- Name: patients; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.patients (
    patient_id integer NOT NULL,
    user_id integer,
    date_of_birth date,
    gender character varying(10),
    address text,
    emergency_contact character varying(100),
    emergency_phone character varying(20),
    blood_type character varying(5),
    allergies text,
    registered_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT patients_gender_check CHECK (((gender)::text = ANY ((ARRAY['Male'::character varying, 'Female'::character varying, 'Other'::character varying])::text[])))
);


ALTER TABLE public.patients OWNER TO postgres;

--
-- Name: patients_patient_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.patients_patient_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.patients_patient_id_seq OWNER TO postgres;

--
-- Name: patients_patient_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.patients_patient_id_seq OWNED BY public.patients.patient_id;


--
-- Name: prescription_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.prescription_items (
    item_id integer NOT NULL,
    prescription_id integer NOT NULL,
    medication_id integer NOT NULL,
    dosage character varying(50),
    frequency character varying(50),
    duration character varying(50),
    quantity_prescribed integer DEFAULT 0,
    quantity_dispensed integer DEFAULT 0,
    dispense_status character varying(30) DEFAULT 'pending'::character varying,
    dispensed_at timestamp without time zone,
    dispensed_by integer,
    pharmacist_notes text,
    CONSTRAINT prescription_items_dispense_status_check CHECK (((dispense_status)::text = ANY ((ARRAY['pending'::character varying, 'dispensed'::character varying, 'out_of_stock'::character varying, 'partially_dispensed'::character varying])::text[])))
);


ALTER TABLE public.prescription_items OWNER TO postgres;

--
-- Name: prescription_items_item_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.prescription_items_item_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.prescription_items_item_id_seq OWNER TO postgres;

--
-- Name: prescription_items_item_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.prescription_items_item_id_seq OWNED BY public.prescription_items.item_id;


--
-- Name: prescriptions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.prescriptions (
    prescription_id integer NOT NULL,
    consultation_id integer NOT NULL,
    patient_id integer NOT NULL,
    doctor_id integer NOT NULL,
    issue_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    status character varying(30) DEFAULT 'pending'::character varying,
    notes text,
    CONSTRAINT prescriptions_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'dispensed'::character varying, 'partially_dispensed'::character varying, 'cancelled'::character varying])::text[])))
);


ALTER TABLE public.prescriptions OWNER TO postgres;

--
-- Name: prescriptions_prescription_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.prescriptions_prescription_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.prescriptions_prescription_id_seq OWNER TO postgres;

--
-- Name: prescriptions_prescription_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.prescriptions_prescription_id_seq OWNED BY public.prescriptions.prescription_id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    user_id integer NOT NULL,
    username character varying(50) NOT NULL,
    password character varying(255) NOT NULL,
    role character varying(20) NOT NULL,
    full_name character varying(100) NOT NULL,
    email character varying(100) NOT NULL,
    phone character varying(20),
    profile_image text,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT users_role_check CHECK (((role)::text = ANY ((ARRAY['admin'::character varying, 'receptionist'::character varying, 'doctor'::character varying, 'nurse'::character varying, 'patient'::character varying, 'pharmacist'::character varying])::text[])))
);


ALTER TABLE public.users OWNER TO postgres;

--
-- Name: users_user_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.users_user_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.users_user_id_seq OWNER TO postgres;

--
-- Name: users_user_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.users_user_id_seq OWNED BY public.users.user_id;


--
-- Name: vitals; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.vitals (
    vital_id integer NOT NULL,
    patient_id integer NOT NULL,
    admission_id integer,
    recorded_by integer NOT NULL,
    blood_pressure character varying(20),
    temperature numeric(4,1),
    pulse integer,
    oxygen_saturation integer,
    weight numeric(5,1),
    height numeric(5,1),
    pain_level integer DEFAULT 0,
    is_fasting boolean DEFAULT false,
    patient_position character varying(20) DEFAULT 'sitting'::character varying,
    notes text,
    recorded_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT vitals_pain_level_check CHECK (((pain_level >= 0) AND (pain_level <= 10))),
    CONSTRAINT vitals_patient_position_check CHECK (((patient_position)::text = ANY ((ARRAY['sitting'::character varying, 'lying'::character varying, 'standing'::character varying])::text[])))
);


ALTER TABLE public.vitals OWNER TO postgres;

--
-- Name: vitals_vital_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.vitals_vital_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.vitals_vital_id_seq OWNER TO postgres;

--
-- Name: vitals_vital_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.vitals_vital_id_seq OWNED BY public.vitals.vital_id;


--
-- Name: wards; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.wards (
    ward_id integer NOT NULL,
    ward_name character varying(100) NOT NULL,
    ward_type character varying(50),
    total_beds integer DEFAULT 10,
    available_beds integer DEFAULT 10
);


ALTER TABLE public.wards OWNER TO postgres;

--
-- Name: wards_ward_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.wards_ward_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.wards_ward_id_seq OWNER TO postgres;

--
-- Name: wards_ward_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.wards_ward_id_seq OWNED BY public.wards.ward_id;


--
-- Name: admissions admission_id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.admissions ALTER COLUMN admission_id SET DEFAULT nextval('public.admissions_admission_id_seq'::regclass);


--
-- Name: appointments appointment_id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.appointments ALTER COLUMN appointment_id SET DEFAULT nextval('public.appointments_appointment_id_seq'::regclass);


--
-- Name: beds bed_id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.beds ALTER COLUMN bed_id SET DEFAULT nextval('public.beds_bed_id_seq'::regclass);


--
-- Name: consultations consultation_id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.consultations ALTER COLUMN consultation_id SET DEFAULT nextval('public.consultations_consultation_id_seq'::regclass);


--
-- Name: doctors doctor_id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.doctors ALTER COLUMN doctor_id SET DEFAULT nextval('public.doctors_doctor_id_seq'::regclass);


--
-- Name: medications medication_id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.medications ALTER COLUMN medication_id SET DEFAULT nextval('public.medications_medication_id_seq'::regclass);


--
-- Name: patients patient_id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.patients ALTER COLUMN patient_id SET DEFAULT nextval('public.patients_patient_id_seq'::regclass);


--
-- Name: prescription_items item_id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.prescription_items ALTER COLUMN item_id SET DEFAULT nextval('public.prescription_items_item_id_seq'::regclass);


--
-- Name: prescriptions prescription_id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.prescriptions ALTER COLUMN prescription_id SET DEFAULT nextval('public.prescriptions_prescription_id_seq'::regclass);


--
-- Name: users user_id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users ALTER COLUMN user_id SET DEFAULT nextval('public.users_user_id_seq'::regclass);


--
-- Name: vitals vital_id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.vitals ALTER COLUMN vital_id SET DEFAULT nextval('public.vitals_vital_id_seq'::regclass);


--
-- Name: wards ward_id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.wards ALTER COLUMN ward_id SET DEFAULT nextval('public.wards_ward_id_seq'::regclass);


--
-- Data for Name: admissions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.admissions (admission_id, patient_id, doctor_id, ward_id, bed_id, admission_date, discharge_date, status, reason, discharge_summary) FROM stdin;
2	2	2	2	11	2026-04-20 18:01:38.447637	\N	admitted	Cardiac monitoring required	\N
1	1	1	1	1	2026-04-20 18:01:38.447637	2026-05-02 05:10:55.569772	discharged	Severe respiratory distress	\N
3	4	3	3	19	2026-05-02 05:11:18.119765	\N	admitted	very sick	\N
\.


--
-- Data for Name: appointments; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.appointments (appointment_id, patient_id, doctor_id, appointment_date, appointment_time, status, appointment_type, reason, notes, created_at) FROM stdin;
1	1	1	2026-04-20	09:00:00	scheduled	scheduled	Routine checkup	\N	2026-04-20 18:01:38.405492
2	2	2	2026-04-20	10:30:00	scheduled	scheduled	Chest pain evaluation	\N	2026-04-20 18:01:38.405492
3	3	1	2026-04-20	11:00:00	completed	follow-up	Hypertension follow-up	\N	2026-04-20 18:01:38.405492
4	1	1	2026-04-18	09:00:00	completed	scheduled	Flu symptoms	\N	2026-04-20 18:01:38.405492
5	2	2	2026-04-14	14:00:00	completed	follow-up	Cardiac review	\N	2026-04-20 18:01:38.405492
\.


--
-- Data for Name: beds; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.beds (bed_id, ward_id, bed_number, status) FROM stdin;
2	1	A-02	occupied
3	1	A-03	available
4	1	A-04	available
5	1	A-05	available
6	1	A-06	available
7	1	A-07	available
8	1	A-08	available
9	1	A-09	available
10	1	A-10	available
11	2	B-01	occupied
12	2	B-02	occupied
13	2	B-03	available
14	2	B-04	available
15	2	B-05	available
16	2	B-06	available
17	3	ICU-01	occupied
18	3	ICU-02	occupied
20	3	ICU-04	available
21	4	C-01	available
22	4	C-02	available
23	4	C-03	available
24	4	C-04	available
25	4	C-05	available
26	4	C-06	available
27	4	C-07	available
28	4	C-08	available
1	1	A-01	available
19	3	ICU-03	occupied
\.


--
-- Data for Name: consultations; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.consultations (consultation_id, appointment_id, patient_id, doctor_id, diagnosis, treatment_notes, follow_up_required, admission_required, consultation_date) FROM stdin;
1	3	3	1	Hypertension Stage 1	Lifestyle changes, medication adjustment. BP: 145/95	t	f	2026-04-20 18:01:38.413875
2	4	1	1	Upper Respiratory Infection	Prescribed antibiotics and rest for 5 days	f	f	2026-04-20 18:01:38.413875
3	5	2	2	Stable Angina	Adjusted cardiac meds. ECG done - stable.	t	f	2026-04-20 18:01:38.413875
\.


--
-- Data for Name: doctors; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.doctors (doctor_id, user_id, specialization, license_number, department) FROM stdin;
1	3	General Practitioner	MP001234	General Medicine
2	4	Cardiology	MP005678	Cardiology
3	17	Heart		Bones
\.


--
-- Data for Name: medications; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.medications (medication_id, name, generic_name, category, unit, stock_quantity, reorder_level, is_available, added_at) FROM stdin;
3	Voltaren 50mg	Diclofenac	Anti-inflammatory	tablet	150	20	t	2026-04-20 18:01:38.397767
4	Losartan 50mg	Losartan	Antihypertensive	tablet	0	30	t	2026-04-20 18:01:38.397767
5	Metformin 500mg	Metformin	Antidiabetic	tablet	80	20	t	2026-04-20 18:01:38.397767
6	Ventolin Inhaler	Salbutamol	Bronchodilator	inhaler	5	10	t	2026-04-20 18:01:38.397767
8	Omeprazole 20mg	Omeprazole	Proton Pump Inhibitor	capsule	120	20	t	2026-04-20 18:01:38.397767
10	Clopidogrel 75mg	Clopidogrel	Antiplatelet	tablet	60	15	t	2026-04-20 18:01:38.397767
11	Aspirin 100mg	Aspirin	Antiplatelet	tablet	300	30	t	2026-04-20 18:01:38.397767
12	Lisinopril 10mg	Lisinopril	Antihypertensive	tablet	110	20	t	2026-04-20 18:01:38.397767
7	Amoxicillin 250mg	Amoxicillin	Antibiotic	capsule	6	30	t	2026-04-20 18:01:38.397767
13	panado	paracemol	Analgesic	tablet	0	10	t	2026-05-02 05:08:33.518852
9	Atenolol 50mg	Atenolol	Beta Blocker	tablet	90	20	t	2026-04-20 18:01:38.397767
2	Augmentin 625mg	Amoxicillin/Clavulanate	Antibiotic	tablet	185	30	t	2026-04-20 18:01:38.397767
1	Panado 500mg	Paracetamol	Analgesic	tablet	490	50	t	2026-04-20 18:01:38.397767
\.


--
-- Data for Name: patients; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.patients (patient_id, user_id, date_of_birth, gender, address, emergency_contact, emergency_phone, blood_type, allergies, registered_at) FROM stdin;
1	7	1985-03-15	Male	12 Soweto Ave, Johannesburg	Nomsa Mokoena	072-999-8888	O+	Penicillin	2026-04-20 18:01:38.372116
2	8	1990-07-22	Male	45 Pretoria Rd, Tshwane	Thandi Sithole	073-777-6666	A+	None	2026-04-20 18:01:38.372116
3	9	1975-11-30	Female	78 Main Rd, Cape Town	Pieter van der Merwe	082-333-2222	B-	Sulfa drugs	2026-04-20 18:01:38.372116
4	16	2002-07-11	Male	\N	\N	\N	B+	\N	2026-05-02 04:52:08.346171
\.


--
-- Data for Name: prescription_items; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.prescription_items (item_id, prescription_id, medication_id, dosage, frequency, duration, quantity_prescribed, quantity_dispensed, dispense_status, dispensed_at, dispensed_by, pharmacist_notes) FROM stdin;
1	1	1	500mg	Twice daily	7 days	14	14	dispensed	\N	\N	\N
2	1	9	50mg	Once daily	30 days	30	30	dispensed	\N	\N	\N
5	3	10	75mg	Once daily	30 days	30	30	dispensed	\N	\N	\N
6	3	4	50mg	Once daily	30 days	30	0	out_of_stock	\N	\N	\N
3	2	2	625mg	Three times daily	5 days	15	15	dispensed	2026-05-02 05:27:26.256291	13	\N
4	2	1	500mg	As needed	5 days	10	10	dispensed	2026-05-02 05:27:26.293816	13	\N
\.


--
-- Data for Name: prescriptions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.prescriptions (prescription_id, consultation_id, patient_id, doctor_id, issue_date, status, notes) FROM stdin;
1	1	3	1	2026-04-20 18:01:38.430786	dispensed	\N
3	3	2	2	2026-04-20 18:01:38.430786	partially_dispensed	\N
2	2	1	1	2026-04-20 18:01:38.430786	dispensed	\N
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.users (user_id, username, password, role, full_name, email, phone, profile_image, is_active, created_at) FROM stdin;
2	reception1	$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO	receptionist	Thandi Dlamini	thandi@careconnect.co.za	011-000-0002	\N	t	2026-04-20 18:01:38.355418
3	dr_smith	$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO	doctor	Dr. James Smith	jsmith@careconnect.co.za	011-000-0003	\N	t	2026-04-20 18:01:38.355418
4	dr_nkosi	$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO	doctor	Dr. Nomsa Nkosi	nnkosi@careconnect.co.za	011-000-0004	\N	t	2026-04-20 18:01:38.355418
5	nurse_zulu	$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO	nurse	Zanele Zulu	zzulu@careconnect.co.za	011-000-0005	\N	t	2026-04-20 18:01:38.355418
6	nurse_khumalo	$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO	nurse	Sipho Khumalo	skhumalo@careconnect.co.za	011-000-0006	\N	t	2026-04-20 18:01:38.355418
7	patient_mokoena	$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO	patient	Sipho Mokoena	smokoena@gmail.com	072-111-2222	\N	t	2026-04-20 18:01:38.355418
8	patient_sithole	$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO	patient	Bongani Sithole	bsithole@gmail.com	073-333-4444	\N	t	2026-04-20 18:01:38.355418
9	patient_van	$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO	patient	Maria van der Merwe	mvandermerwe@gmail.com	082-555-6666	\N	t	2026-04-20 18:01:38.355418
10	pharmacist1	$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO	pharmacist	Lerato Molefe	lmolefe@careconnect.co.za	011-000-0009	\N	t	2026-04-20 18:01:38.355418
11	pharmacist2	$2b$10$rQ8pFmKdFNMNLW5OFW/3J.wJE8gHvFvGAFy.sYHqMuNGnS6CUJ6kO	pharmacist	Kwena Sithole	ksithole@careconnect.co.za	011-000-0010	\N	t	2026-04-20 18:01:38.355418
1	admin	$2a$10$HLApcpVZqdaMkXf/2BueOOX7W9nOtvWE4qNG.pqAZ0r3MYkl6PFuW	admin	System Administrator	admin@careconnect.com	011-000-0001	\N	t	2026-04-20 18:01:38.355418
13	Rambo	$2a$10$CqffIOv04Ef27AdGePzOYOwYmwitObCkDrd3siZNGvNRdvLm.Ymqa	pharmacist	Rambo	Rambo@gmail.com	\N	\N	t	2026-05-02 04:29:20.792337
14	Kamogelo	$2a$10$MkAaY5BYx/Ls.NpBfN0Vx.NM7I8Q9xkS7mNxLoEq9GqyT9boMUn/.	nurse	Kamogelo	Kamagelo@gmail.com	0813034766	\N	t	2026-05-02 04:49:04.456772
15	Thato	$2a$10$3jYlIPw7Ry4wPGySsZ3HuOYrxMvvIryE3hSly8duqzVbld8y2Z0OO	receptionist	Thato	123@gmail.com	00000000000	\N	t	2026-05-02 04:50:26.837689
16	Bafana	$2a$10$V6qLm55dB1Sl2CYRkJIyKeMcAWqM7sAXNV0.SlAzdY5dW.F80/fSy	patient	Bafana	B@gmail.com	12334456778	\N	t	2026-05-02 04:52:08.346171
17	Skhanda	$2a$10$Anga3gXDWzRk2WJ1fS9Q3eksMz1zgn3Z9ldPT8Cl9UrD9pL8wgOii	doctor	Skhanda	s@gmail.com	\N	\N	t	2026-05-02 04:53:58.428902
\.


--
-- Data for Name: vitals; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.vitals (vital_id, patient_id, admission_id, recorded_by, blood_pressure, temperature, pulse, oxygen_saturation, weight, height, pain_level, is_fasting, patient_position, notes, recorded_at) FROM stdin;
1	1	1	5	120/80	37.2	78	98	75.5	175.0	2	f	sitting	\N	2026-04-20 18:01:38.472179
2	1	1	5	125/82	37.5	82	97	75.5	175.0	3	f	lying	\N	2026-04-20 18:01:38.472179
3	2	2	5	138/90	36.8	88	95	82.0	180.0	5	t	sitting	\N	2026-04-20 18:01:38.472179
4	2	2	5	135/88	37.0	85	96	82.0	180.0	4	f	sitting	\N	2026-04-20 18:01:38.472179
5	3	\N	5	145/95	36.9	76	99	68.0	165.0	1	f	sitting	\N	2026-04-20 18:01:38.472179
\.


--
-- Data for Name: wards; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.wards (ward_id, ward_name, ward_type, total_beds, available_beds) FROM stdin;
2	Ward B - Cardiology	Cardiac	6	4
4	Ward C - Surgical	Surgical	8	6
1	Ward A - General	General	10	9
3	ICU	Surgical	4	3
\.


--
-- Name: admissions_admission_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.admissions_admission_id_seq', 3, true);


--
-- Name: appointments_appointment_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.appointments_appointment_id_seq', 5, true);


--
-- Name: beds_bed_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.beds_bed_id_seq', 28, true);


--
-- Name: consultations_consultation_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.consultations_consultation_id_seq', 3, true);


--
-- Name: doctors_doctor_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.doctors_doctor_id_seq', 3, true);


--
-- Name: medications_medication_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.medications_medication_id_seq', 13, true);


--
-- Name: patients_patient_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.patients_patient_id_seq', 4, true);


--
-- Name: prescription_items_item_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.prescription_items_item_id_seq', 6, true);


--
-- Name: prescriptions_prescription_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.prescriptions_prescription_id_seq', 3, true);


--
-- Name: users_user_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.users_user_id_seq', 17, true);


--
-- Name: vitals_vital_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.vitals_vital_id_seq', 5, true);


--
-- Name: wards_ward_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.wards_ward_id_seq', 4, true);


--
-- Name: admissions admissions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.admissions
    ADD CONSTRAINT admissions_pkey PRIMARY KEY (admission_id);


--
-- Name: appointments appointments_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_pkey PRIMARY KEY (appointment_id);


--
-- Name: beds beds_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.beds
    ADD CONSTRAINT beds_pkey PRIMARY KEY (bed_id);


--
-- Name: consultations consultations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.consultations
    ADD CONSTRAINT consultations_pkey PRIMARY KEY (consultation_id);


--
-- Name: doctors doctors_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.doctors
    ADD CONSTRAINT doctors_pkey PRIMARY KEY (doctor_id);


--
-- Name: medications medications_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.medications
    ADD CONSTRAINT medications_pkey PRIMARY KEY (medication_id);


--
-- Name: patients patients_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_pkey PRIMARY KEY (patient_id);


--
-- Name: prescription_items prescription_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.prescription_items
    ADD CONSTRAINT prescription_items_pkey PRIMARY KEY (item_id);


--
-- Name: prescriptions prescriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_pkey PRIMARY KEY (prescription_id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (user_id);


--
-- Name: users users_username_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_username_key UNIQUE (username);


--
-- Name: vitals vitals_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.vitals
    ADD CONSTRAINT vitals_pkey PRIMARY KEY (vital_id);


--
-- Name: wards wards_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.wards
    ADD CONSTRAINT wards_pkey PRIMARY KEY (ward_id);


--
-- Name: idx_admissions_pat; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_admissions_pat ON public.admissions USING btree (patient_id);


--
-- Name: idx_admissions_stat; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_admissions_stat ON public.admissions USING btree (status);


--
-- Name: idx_apts_date; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_apts_date ON public.appointments USING btree (appointment_date);


--
-- Name: idx_apts_doctor; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_apts_doctor ON public.appointments USING btree (doctor_id);


--
-- Name: idx_apts_patient; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_apts_patient ON public.appointments USING btree (patient_id);


--
-- Name: idx_presc_items; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_presc_items ON public.prescription_items USING btree (prescription_id);


--
-- Name: idx_presc_patient; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_presc_patient ON public.prescriptions USING btree (patient_id);


--
-- Name: idx_vitals_patient; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_vitals_patient ON public.vitals USING btree (patient_id);


--
-- Name: admissions admissions_bed_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.admissions
    ADD CONSTRAINT admissions_bed_id_fkey FOREIGN KEY (bed_id) REFERENCES public.beds(bed_id) ON DELETE SET NULL;


--
-- Name: admissions admissions_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.admissions
    ADD CONSTRAINT admissions_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.doctors(doctor_id) ON DELETE CASCADE;


--
-- Name: admissions admissions_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.admissions
    ADD CONSTRAINT admissions_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(patient_id) ON DELETE CASCADE;


--
-- Name: admissions admissions_ward_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.admissions
    ADD CONSTRAINT admissions_ward_id_fkey FOREIGN KEY (ward_id) REFERENCES public.wards(ward_id) ON DELETE SET NULL;


--
-- Name: appointments appointments_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.doctors(doctor_id) ON DELETE CASCADE;


--
-- Name: appointments appointments_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(patient_id) ON DELETE CASCADE;


--
-- Name: beds beds_ward_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.beds
    ADD CONSTRAINT beds_ward_id_fkey FOREIGN KEY (ward_id) REFERENCES public.wards(ward_id) ON DELETE CASCADE;


--
-- Name: consultations consultations_appointment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.consultations
    ADD CONSTRAINT consultations_appointment_id_fkey FOREIGN KEY (appointment_id) REFERENCES public.appointments(appointment_id) ON DELETE CASCADE;


--
-- Name: consultations consultations_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.consultations
    ADD CONSTRAINT consultations_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.doctors(doctor_id) ON DELETE CASCADE;


--
-- Name: consultations consultations_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.consultations
    ADD CONSTRAINT consultations_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(patient_id) ON DELETE CASCADE;


--
-- Name: doctors doctors_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.doctors
    ADD CONSTRAINT doctors_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: patients patients_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(user_id) ON DELETE SET NULL;


--
-- Name: prescription_items prescription_items_dispensed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.prescription_items
    ADD CONSTRAINT prescription_items_dispensed_by_fkey FOREIGN KEY (dispensed_by) REFERENCES public.users(user_id) ON DELETE SET NULL;


--
-- Name: prescription_items prescription_items_medication_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.prescription_items
    ADD CONSTRAINT prescription_items_medication_id_fkey FOREIGN KEY (medication_id) REFERENCES public.medications(medication_id) ON DELETE RESTRICT;


--
-- Name: prescription_items prescription_items_prescription_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.prescription_items
    ADD CONSTRAINT prescription_items_prescription_id_fkey FOREIGN KEY (prescription_id) REFERENCES public.prescriptions(prescription_id) ON DELETE CASCADE;


--
-- Name: prescriptions prescriptions_consultation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_consultation_id_fkey FOREIGN KEY (consultation_id) REFERENCES public.consultations(consultation_id) ON DELETE CASCADE;


--
-- Name: prescriptions prescriptions_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.doctors(doctor_id) ON DELETE CASCADE;


--
-- Name: prescriptions prescriptions_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(patient_id) ON DELETE CASCADE;


--
-- Name: vitals vitals_admission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.vitals
    ADD CONSTRAINT vitals_admission_id_fkey FOREIGN KEY (admission_id) REFERENCES public.admissions(admission_id) ON DELETE SET NULL;


--
-- Name: vitals vitals_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.vitals
    ADD CONSTRAINT vitals_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(patient_id) ON DELETE CASCADE;


--
-- Name: vitals vitals_recorded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.vitals
    ADD CONSTRAINT vitals_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES public.users(user_id) ON DELETE RESTRICT;


--
-- Name: TABLE admissions; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.admissions TO careconnect_user;


--
-- Name: SEQUENCE admissions_admission_id_seq; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON SEQUENCE public.admissions_admission_id_seq TO careconnect_user;


--
-- Name: TABLE appointments; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.appointments TO careconnect_user;


--
-- Name: SEQUENCE appointments_appointment_id_seq; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON SEQUENCE public.appointments_appointment_id_seq TO careconnect_user;


--
-- Name: TABLE beds; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.beds TO careconnect_user;


--
-- Name: SEQUENCE beds_bed_id_seq; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON SEQUENCE public.beds_bed_id_seq TO careconnect_user;


--
-- Name: TABLE consultations; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.consultations TO careconnect_user;


--
-- Name: SEQUENCE consultations_consultation_id_seq; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON SEQUENCE public.consultations_consultation_id_seq TO careconnect_user;


--
-- Name: TABLE doctors; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.doctors TO careconnect_user;


--
-- Name: SEQUENCE doctors_doctor_id_seq; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON SEQUENCE public.doctors_doctor_id_seq TO careconnect_user;


--
-- Name: TABLE medications; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.medications TO careconnect_user;


--
-- Name: SEQUENCE medications_medication_id_seq; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON SEQUENCE public.medications_medication_id_seq TO careconnect_user;


--
-- Name: TABLE patients; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.patients TO careconnect_user;


--
-- Name: SEQUENCE patients_patient_id_seq; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON SEQUENCE public.patients_patient_id_seq TO careconnect_user;


--
-- Name: TABLE prescription_items; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.prescription_items TO careconnect_user;


--
-- Name: SEQUENCE prescription_items_item_id_seq; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON SEQUENCE public.prescription_items_item_id_seq TO careconnect_user;


--
-- Name: TABLE prescriptions; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.prescriptions TO careconnect_user;


--
-- Name: SEQUENCE prescriptions_prescription_id_seq; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON SEQUENCE public.prescriptions_prescription_id_seq TO careconnect_user;


--
-- Name: TABLE users; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.users TO careconnect_user;


--
-- Name: SEQUENCE users_user_id_seq; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON SEQUENCE public.users_user_id_seq TO careconnect_user;


--
-- Name: TABLE vitals; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.vitals TO careconnect_user;


--
-- Name: SEQUENCE vitals_vital_id_seq; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON SEQUENCE public.vitals_vital_id_seq TO careconnect_user;


--
-- Name: TABLE wards; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.wards TO careconnect_user;


--
-- Name: SEQUENCE wards_ward_id_seq; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON SEQUENCE public.wards_ward_id_seq TO careconnect_user;


--
-- PostgreSQL database dump complete
--

\unrestrict XlN1ozhZ1a0Drc2ooIPkF5z1Lojsb0JIhpJA5QVvyDaKcNsZ2j84Mf6AnCOuuUe

