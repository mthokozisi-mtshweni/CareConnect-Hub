const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const PATIENT_JOIN = `
  SELECT p.*, u.full_name, u.email, u.phone, u.username, u.profile_image
  FROM patients p
  JOIN users u ON p.user_id = u.user_id
`;

// FIX: /me/profile MUST come before /:id or Express matches 'me' as an id
// GET /api/patients/me/profile  — patient portal own profile
router.get('/me/profile', verifyToken, authorizeRoles('patient'), async (req, res) => {
  try {
    const r = await query(PATIENT_JOIN + ' WHERE u.user_id = $1', [req.user.user_id]);
    if (!r.rows.length) return res.status(404).json({ message: 'Patient profile not found.' });
    res.json(r.rows[0]);
  } catch (err) {
    console.error('GET /me/profile:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// GET /api/patients  — list all (staff only)
router.get('/', verifyToken, authorizeRoles('admin','receptionist','doctor','nurse','pharmacist'), async (req, res) => {
  try {
    const { search } = req.query;
    let sql = PATIENT_JOIN + ' WHERE 1=1';
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      sql += ` AND (u.full_name ILIKE $1 OR u.email ILIKE $1 OR u.phone ILIKE $1)`;
    }
    sql += ' ORDER BY p.registered_at DESC';
    const r = await query(sql, params);
    res.json(r.rows);
  } catch (err) {
    console.error('GET /patients:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// GET /api/patients/:id  — single patient
router.get('/:id', verifyToken, async (req, res) => {
  try {
    const r = await query(PATIENT_JOIN + ' WHERE p.patient_id = $1', [req.params.id]);
    if (!r.rows.length) return res.status(404).json({ message: 'Patient not found.' });
    res.json(r.rows[0]);
  } catch (err) {
    console.error('GET /patients/:id:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// POST /api/patients  — create patient record (after user already created)
router.post('/', verifyToken, authorizeRoles('admin','receptionist'), async (req, res) => {
  const { user_id, date_of_birth, gender, address, emergency_contact, emergency_phone, blood_type, allergies } = req.body;
  if (!user_id) return res.status(400).json({ message: 'user_id is required.' });
  try {
    const r = await query(
      `INSERT INTO patients(user_id,date_of_birth,gender,address,emergency_contact,emergency_phone,blood_type,allergies)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING patient_id`,
      [user_id, date_of_birth || null, gender || null, address || null,
       emergency_contact || null, emergency_phone || null, blood_type || null, allergies || null]
    );
    res.status(201).json({ message: 'Patient registered.', patient_id: r.rows[0].patient_id });
  } catch (err) {
    console.error('POST /patients:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// PUT /api/patients/:id  — update patient details
router.put('/:id', verifyToken, authorizeRoles('admin','receptionist','doctor'), async (req, res) => {
  const { date_of_birth, gender, address, emergency_contact, emergency_phone, blood_type, allergies } = req.body;
  try {
    const r = await query(
      `UPDATE patients
       SET date_of_birth=$1, gender=$2, address=$3, emergency_contact=$4,
           emergency_phone=$5, blood_type=$6, allergies=$7
       WHERE patient_id=$8 RETURNING patient_id`,
      [date_of_birth || null, gender || null, address || null, emergency_contact || null,
       emergency_phone || null, blood_type || null, allergies || null, req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ message: 'Patient not found.' });
    res.json({ message: 'Patient updated.' });
  } catch (err) {
    console.error('PUT /patients/:id:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// DELETE /api/patients/:id  — delete patient (admin only)
router.delete('/:id', verifyToken, authorizeRoles('admin'), async (req, res) => {
  try {
    // Soft delete by deactivating their user account
    const pat = await query('SELECT user_id FROM patients WHERE patient_id=$1', [req.params.id]);
    if (!pat.rows.length) return res.status(404).json({ message: 'Patient not found.' });
    await query('UPDATE users SET is_active=FALSE WHERE user_id=$1', [pat.rows[0].user_id]);
    res.json({ message: 'Patient deactivated.' });
  } catch (err) {
    console.error('DELETE /patients/:id:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// GET /api/patients/:id/history
router.get('/:id/history', verifyToken, async (req, res) => {
  try {
    const r = await query(
      `SELECT c.*, a.appointment_date, a.reason AS appointment_reason,
              a.appointment_type, u.full_name AS doctor_name, d.specialization
       FROM consultations c
       JOIN appointments a ON c.appointment_id = a.appointment_id
       JOIN doctors d      ON c.doctor_id = d.doctor_id
       JOIN users u        ON d.user_id = u.user_id
       WHERE c.patient_id = $1
       ORDER BY c.consultation_date DESC`,
      [req.params.id]
    );
    res.json(r.rows);
  } catch (err) {
    console.error('GET /patients/:id/history:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// GET /api/patients/:id/appointments
router.get('/:id/appointments', verifyToken, async (req, res) => {
  try {
    const r = await query(
      `SELECT a.*, u.full_name AS doctor_name, d.specialization, d.department
       FROM appointments a
       JOIN doctors d ON a.doctor_id = d.doctor_id
       JOIN users u   ON d.user_id = u.user_id
       WHERE a.patient_id = $1
       ORDER BY a.appointment_date DESC, a.appointment_time DESC`,
      [req.params.id]
    );
    res.json(r.rows);
  } catch (err) {
    console.error('GET /patients/:id/appointments:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// GET /api/patients/:id/prescriptions
router.get('/:id/prescriptions', verifyToken, async (req, res) => {
  try {
    const r = await query(
      `SELECT pr.*, u.full_name AS doctor_name, c.diagnosis, c.consultation_date
       FROM prescriptions pr
       JOIN doctors d      ON pr.doctor_id = d.doctor_id
       JOIN users u        ON d.user_id = u.user_id
       JOIN consultations c ON pr.consultation_id = c.consultation_id
       WHERE pr.patient_id = $1
       ORDER BY pr.issue_date DESC`,
      [req.params.id]
    );
    res.json(r.rows);
  } catch (err) {
    console.error('GET /patients/:id/prescriptions:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// GET /api/patients/:id/vitals
router.get('/:id/vitals', verifyToken, async (req, res) => {
  try {
    const r = await query(
      `SELECT v.*, u.full_name AS recorded_by_name
       FROM vitals v
       JOIN users u ON v.recorded_by = u.user_id
       WHERE v.patient_id = $1
       ORDER BY v.recorded_at DESC`,
      [req.params.id]
    );
    res.json(r.rows);
  } catch (err) {
    console.error('GET /patients/:id/vitals:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

module.exports = router;
