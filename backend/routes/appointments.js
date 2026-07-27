const express = require('express');
const router = express.Router();
const { query, callProc } = require('../config/db');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const APT_JOIN = `
  SELECT a.*,
    up.full_name AS patient_name,
    ud.full_name AS doctor_name,
    d.specialization,
    d.department
  FROM appointments a
  JOIN patients p ON a.patient_id = p.patient_id
  JOIN users up   ON p.user_id = up.user_id
  JOIN doctors d  ON a.doctor_id = d.doctor_id
  JOIN users ud   ON d.user_id = ud.user_id
`;

// GET /api/appointments/today  — must be before /:id
router.get('/today', verifyToken, async (req, res) => {
  try {
    let sql = APT_JOIN + ' WHERE a.appointment_date = CURRENT_DATE';
    const params = [];
    if (req.user.role === 'doctor') {
      params.push(req.user.user_id);
      sql += ` AND d.user_id = $${params.length}`;
    }
    sql += ' ORDER BY a.appointment_time ASC';
    const r = await query(sql, params);
    res.json(r.rows);
  } catch (err) {
    console.error('GET /appointments/today:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// GET /api/appointments/doctors  — must be before /:id
router.get('/doctors', verifyToken, async (req, res) => {
  try {
    const r = await query(
      `SELECT d.doctor_id, u.full_name, d.specialization, d.department
       FROM doctors d
       JOIN users u ON d.user_id = u.user_id
       WHERE u.is_active = TRUE
       ORDER BY u.full_name`
    );
    res.json(r.rows);
  } catch (err) {
    console.error('GET /appointments/doctors:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// GET /api/appointments  — filtered list
router.get('/', verifyToken, async (req, res) => {
  try {
    const { date, doctor_id, patient_id, status } = req.query;
    let sql = APT_JOIN + ' WHERE 1=1';
    const params = [];

    const add = (col, val) => { params.push(val); sql += ` AND ${col} = $${params.length}`; };
    if (date)      add('a.appointment_date', date);
    if (doctor_id) add('a.doctor_id',        parseInt(doctor_id));
    if (patient_id)add('a.patient_id',       parseInt(patient_id));
    if (status)    add('a.status',           status);

    if (req.user.role === 'doctor') {
      params.push(req.user.user_id);
      sql += ` AND d.user_id = $${params.length}`;
    }
    sql += ' ORDER BY a.appointment_date DESC, a.appointment_time ASC';

    const r = await query(sql, params);
    res.json(r.rows);
  } catch (err) {
    console.error('GET /appointments:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// FIX: GET /api/appointments/:id  — single appointment (was missing, causing DoctorConsultation to fail)
router.get('/:id', verifyToken, async (req, res) => {
  try {
    const r = await query(APT_JOIN + ' WHERE a.appointment_id = $1', [req.params.id]);
    if (!r.rows.length) return res.status(404).json({ message: 'Appointment not found.' });
    res.json(r.rows[0]);
  } catch (err) {
    console.error('GET /appointments/:id:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// POST /api/appointments  — book via stored procedure
router.post('/', verifyToken, authorizeRoles('admin','receptionist','patient'), async (req, res) => {
  const { patient_id, doctor_id, appointment_date, appointment_time, reason, appointment_type } = req.body;
  if (!patient_id || !doctor_id || !appointment_date || !appointment_time)
    return res.status(400).json({ message: 'patient_id, doctor_id, appointment_date and appointment_time are required.' });
  try {
    const r = await callProc('sp_book_appointment', [
      parseInt(patient_id), parseInt(doctor_id),
      appointment_date, appointment_time,
      reason || null, appointment_type || 'scheduled'
    ]);
    res.status(201).json({
      message: 'Appointment booked successfully.',
      appointment_id: r.rows[0].sp_book_appointment
    });
  } catch (err) {
    if (err.message && err.message.includes('already booked'))
      return res.status(409).json({ message: err.message });
    console.error('POST /appointments:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// PUT /api/appointments/:id  — update
router.put('/:id', verifyToken, authorizeRoles('admin','receptionist','doctor'), async (req, res) => {
  const { appointment_date, appointment_time, status, notes, reason, appointment_type } = req.body;
  try {
    const r = await query(
      `UPDATE appointments
       SET appointment_date=$1, appointment_time=$2, status=$3,
           notes=$4, reason=$5, appointment_type=$6
       WHERE appointment_id=$7 RETURNING appointment_id`,
      [appointment_date, appointment_time, status, notes || null,
       reason || null, appointment_type || 'scheduled', req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ message: 'Appointment not found.' });
    res.json({ message: 'Appointment updated.' });
  } catch (err) {
    console.error('PUT /appointments/:id:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// DELETE /api/appointments/:id  — cancel
router.delete('/:id', verifyToken, authorizeRoles('admin','receptionist'), async (req, res) => {
  try {
    const r = await query(
      `UPDATE appointments SET status='cancelled' WHERE appointment_id=$1 RETURNING appointment_id`,
      [req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ message: 'Appointment not found.' });
    res.json({ message: 'Appointment cancelled.' });
  } catch (err) {
    console.error('DELETE /appointments/:id:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

module.exports = router;
