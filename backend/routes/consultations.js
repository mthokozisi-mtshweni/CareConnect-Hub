const express = require('express');
const router = express.Router();
const { query, callProc } = require('../config/db');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

// ================================================================
// CONSULTATIONS
// ================================================================

// GET /api/consultations  — list (staff)
router.get('/', verifyToken, authorizeRoles('admin','doctor','nurse','pharmacist'), async (req, res) => {
  try {
    const { patient_id } = req.query;
    let sql = `
      SELECT c.*, a.appointment_date, a.reason AS appointment_reason, a.appointment_type,
             up.full_name AS patient_name, ud.full_name AS doctor_name, d.specialization
      FROM consultations c
      JOIN appointments a ON c.appointment_id = a.appointment_id
      JOIN patients p     ON c.patient_id = p.patient_id
      JOIN users up       ON p.user_id = up.user_id
      JOIN doctors d      ON c.doctor_id = d.doctor_id
      JOIN users ud       ON d.user_id = ud.user_id
      WHERE 1=1`;
    const params = [];
    if (patient_id) { params.push(parseInt(patient_id)); sql += ` AND c.patient_id = $${params.length}`; }
    if (req.user.role === 'doctor') { params.push(req.user.user_id); sql += ` AND d.user_id = $${params.length}`; }
    sql += ' ORDER BY c.consultation_date DESC';
    const r = await query(sql, params);
    res.json(r.rows);
  } catch (err) {
    console.error('GET /consultations:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// POST /api/consultations  — create via stored procedure
router.post('/', verifyToken, authorizeRoles('doctor'), async (req, res) => {
  const { appointment_id, patient_id, diagnosis, treatment_notes, follow_up_required, admission_required } = req.body;
  if (!appointment_id || !patient_id || !diagnosis)
    return res.status(400).json({ message: 'appointment_id, patient_id and diagnosis are required.' });
  try {
    const doc = await query('SELECT doctor_id FROM doctors WHERE user_id = $1', [req.user.user_id]);
    if (!doc.rows.length) return res.status(400).json({ message: 'Doctor record not found.' });

    const r = await callProc('sp_record_consultation', [
      parseInt(appointment_id), parseInt(patient_id), doc.rows[0].doctor_id,
      diagnosis, treatment_notes || null,
      follow_up_required === true || follow_up_required === 'true',
      admission_required  === true || admission_required  === 'true'
    ]);
    res.status(201).json({
      message: 'Consultation recorded.',
      consultation_id: r.rows[0].sp_record_consultation
    });
  } catch (err) {
    if (err.message && err.message.includes('already exists'))
      return res.status(409).json({ message: err.message });
    console.error('POST /consultations:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// PUT /api/consultations/:id  — update (doctor)
router.put('/:id', verifyToken, authorizeRoles('doctor', 'admin'), async (req, res) => {
  const { diagnosis, treatment_notes, follow_up_required, admission_required } = req.body;
  try {
    const r = await query(
      `UPDATE consultations
       SET diagnosis=$1, treatment_notes=$2, follow_up_required=$3, admission_required=$4
       WHERE consultation_id=$5 RETURNING consultation_id`,
      [diagnosis, treatment_notes || null,
       follow_up_required === true || follow_up_required === 'true',
       admission_required  === true || admission_required  === 'true',
       req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ message: 'Consultation not found.' });
    res.json({ message: 'Consultation updated.' });
  } catch (err) {
    console.error('PUT /consultations/:id:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// ================================================================
// PRESCRIPTIONS
// ================================================================

// GET /api/consultations/prescriptions  — list
router.get('/prescriptions', verifyToken, async (req, res) => {
  try {
    const { patient_id, status } = req.query;
    let sql = `
      SELECT pr.*, up.full_name AS patient_name, ud.full_name AS doctor_name,
             c.diagnosis, c.consultation_date
      FROM prescriptions pr
      JOIN patients p     ON pr.patient_id = p.patient_id
      JOIN users up       ON p.user_id = up.user_id
      JOIN doctors d      ON pr.doctor_id = d.doctor_id
      JOIN users ud       ON d.user_id = ud.user_id
      JOIN consultations c ON pr.consultation_id = c.consultation_id
      WHERE 1=1`;
    const params = [];
    if (patient_id) { params.push(parseInt(patient_id)); sql += ` AND pr.patient_id = $${params.length}`; }
    if (status)     { params.push(status);               sql += ` AND pr.status = $${params.length}`; }
    if (req.user.role === 'patient') { params.push(req.user.user_id); sql += ` AND p.user_id = $${params.length}`; }
    sql += ' ORDER BY pr.issue_date DESC';
    const r = await query(sql, params);
    res.json(r.rows);
  } catch (err) {
    console.error('GET /prescriptions:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// GET /api/consultations/prescriptions/:id/items
router.get('/prescriptions/:id/items', verifyToken, async (req, res) => {
  try {
    const r = await query(
      `SELECT pi.*, m.name AS medication_name, m.generic_name, m.category,
              m.unit, m.stock_quantity, m.reorder_level, m.is_available,
              u.full_name AS dispensed_by_name
       FROM prescription_items pi
       JOIN medications m ON pi.medication_id = m.medication_id
       LEFT JOIN users u  ON pi.dispensed_by = u.user_id
       WHERE pi.prescription_id = $1
       ORDER BY pi.item_id`,
      [req.params.id]
    );
    res.json(r.rows);
  } catch (err) {
    console.error('GET /prescriptions/:id/items:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// POST /api/consultations/prescriptions  — create prescription + items (doctor)
router.post('/prescriptions', verifyToken, authorizeRoles('doctor'), async (req, res) => {
  const { consultation_id, patient_id, notes, items } = req.body;
  if (!consultation_id || !patient_id)
    return res.status(400).json({ message: 'consultation_id and patient_id are required.' });
  try {
    const doc = await query('SELECT doctor_id FROM doctors WHERE user_id=$1', [req.user.user_id]);
    if (!doc.rows.length) return res.status(400).json({ message: 'Doctor record not found.' });
    const doctor_id = doc.rows[0].doctor_id;

    const pr = await query(
      'INSERT INTO prescriptions(consultation_id,patient_id,doctor_id,notes) VALUES($1,$2,$3,$4) RETURNING prescription_id',
      [consultation_id, patient_id, doctor_id, notes || null]
    );
    const prescription_id = pr.rows[0].prescription_id;

    if (items && items.length > 0) {
      for (const item of items) {
        if (!item.medication_id) continue;
        await query(
          `INSERT INTO prescription_items(prescription_id,medication_id,dosage,frequency,duration,quantity_prescribed)
           VALUES($1,$2,$3,$4,$5,$6)`,
          [prescription_id, parseInt(item.medication_id),
           item.dosage || null, item.frequency || null,
           item.duration || null, parseInt(item.quantity_prescribed) || 0]
        );
      }
    }
    res.status(201).json({ message: 'Prescription created.', prescription_id });
  } catch (err) {
    console.error('POST /prescriptions:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// PUT /api/consultations/prescriptions/:id  — update prescription header
router.put('/prescriptions/:id', verifyToken, authorizeRoles('pharmacist','admin','doctor'), async (req, res) => {
  const { status, notes } = req.body;
  try {
    const r = await query(
      `UPDATE prescriptions SET status=$1, notes=$2 WHERE prescription_id=$3 RETURNING prescription_id`,
      [status, notes || null, req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ message: 'Prescription not found.' });
    res.json({ message: 'Prescription updated.' });
  } catch (err) {
    console.error('PUT /prescriptions/:id:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// DELETE /api/consultations/prescriptions/:id  — cancel prescription
router.delete('/prescriptions/:id', verifyToken, authorizeRoles('admin','doctor'), async (req, res) => {
  try {
    const r = await query(
      `UPDATE prescriptions SET status='cancelled' WHERE prescription_id=$1 RETURNING prescription_id`,
      [req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ message: 'Prescription not found.' });
    res.json({ message: 'Prescription cancelled.' });
  } catch (err) {
    console.error('DELETE /prescriptions/:id:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// POST /api/consultations/prescription-items  — add item to existing prescription (pharmacist/doctor)
router.post('/prescription-items', verifyToken, authorizeRoles('pharmacist','doctor','admin'), async (req, res) => {
  const { prescription_id, medication_id, dosage, frequency, duration, quantity_prescribed } = req.body;
  if (!prescription_id || !medication_id)
    return res.status(400).json({ message: 'prescription_id and medication_id are required.' });
  try {
    const r = await query(
      `INSERT INTO prescription_items(prescription_id,medication_id,dosage,frequency,duration,quantity_prescribed)
       VALUES($1,$2,$3,$4,$5,$6) RETURNING item_id`,
      [prescription_id, parseInt(medication_id), dosage || null,
       frequency || null, duration || null, parseInt(quantity_prescribed) || 0]
    );
    res.status(201).json({ message: 'Item added to prescription.', item_id: r.rows[0].item_id });
  } catch (err) {
    console.error('POST /prescription-items:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// PUT /api/consultations/prescription-items/:id  — dispense via stored procedure
router.put('/prescription-items/:id', verifyToken, authorizeRoles('pharmacist','admin'), async (req, res) => {
  const { quantity_dispensed, dispense_status, pharmacist_notes } = req.body;
  if (!dispense_status) return res.status(400).json({ message: 'dispense_status is required.' });
  try {
    await callProc('sp_dispense_prescription_item', [
      parseInt(req.params.id),
      parseInt(quantity_dispensed) || 0,
      dispense_status,
      req.user.user_id,
      pharmacist_notes || null
    ]);
    res.json({ message: 'Item dispensed successfully.' });
  } catch (err) {
    console.error('PUT /prescription-items/:id:', err.message);
    res.status(500).json({ message: err.message || 'Server error.' });
  }
});

// DELETE /api/consultations/prescription-items/:id  — remove item (pharmacist/doctor)
router.delete('/prescription-items/:id', verifyToken, authorizeRoles('pharmacist','doctor','admin'), async (req, res) => {
  try {
    const r = await query(
      'DELETE FROM prescription_items WHERE item_id=$1 RETURNING item_id',
      [req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ message: 'Item not found.' });
    res.json({ message: 'Item removed.' });
  } catch (err) {
    console.error('DELETE /prescription-items/:id:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

module.exports = router;
