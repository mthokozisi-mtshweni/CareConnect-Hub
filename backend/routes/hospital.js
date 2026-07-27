const express = require('express');
const router = express.Router();
const path   = require('path');
const multer = require('multer');
const { query, callProc } = require('../config/db');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

// ================================================================
// PROFILE IMAGE UPLOAD
// FIX: admin uploading for another user passes target_user_id in body
// ================================================================
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '../../uploads')),
  filename:    (req, file, cb) => {
    const uid = req.body.target_user_id || req.user.user_id;
    cb(null, `user_${uid}_${Date.now()}${path.extname(file.originalname)}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/^image\/(jpeg|png|gif|webp)$/.test(file.mimetype)) cb(null, true);
    else cb(new Error('Only JPEG, PNG, GIF or WebP images are allowed.'));
  }
});

router.post('/upload-image', verifyToken, upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded.' });
  const targetId = req.body.target_user_id
    ? parseInt(req.body.target_user_id)
    : req.user.user_id;
  const imageUrl = `/uploads/${req.file.filename}`;
  try {
    await query('UPDATE users SET profile_image=$1 WHERE user_id=$2', [imageUrl, targetId]);
    res.json({ message: 'Profile image updated.', url: imageUrl });
  } catch (err) {
    console.error('POST /upload-image:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

// ================================================================
// WARDS
// ================================================================
router.get('/wards', verifyToken, async (req, res) => {
  try {
    const r = await query('SELECT * FROM wards ORDER BY ward_name');
    res.json(r.rows);
  } catch (err) { res.status(500).json({ message: 'Server error.' }); }
});

router.post('/wards', verifyToken, authorizeRoles('admin','nurse'), async (req, res) => {
  const { ward_name, ward_type, total_beds } = req.body;
  if (!ward_name) return res.status(400).json({ message: 'ward_name is required.' });
  const beds = parseInt(total_beds) || 10;
  try {
    const r = await query(
      'INSERT INTO wards(ward_name,ward_type,total_beds,available_beds) VALUES($1,$2,$3,$3) RETURNING ward_id',
      [ward_name, ward_type || 'General', beds]
    );
    const ward_id = r.rows[0].ward_id;
    // Auto-create beds
    const prefix = ward_name.charAt(0).toUpperCase();
    for (let i = 1; i <= beds; i++) {
      await query('INSERT INTO beds(ward_id,bed_number,status) VALUES($1,$2,$3)',
        [ward_id, `${prefix}-${String(i).padStart(2,'0')}`, 'available']);
    }
    res.status(201).json({ message: 'Ward created.', ward_id });
  } catch (err) {
    console.error('POST /wards:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

router.put('/wards/:id', verifyToken, authorizeRoles('admin','nurse'), async (req, res) => {
  const { ward_name, ward_type, total_beds, available_beds } = req.body;
  try {
    const r = await query(
      'UPDATE wards SET ward_name=$1,ward_type=$2,total_beds=$3,available_beds=$4 WHERE ward_id=$5 RETURNING ward_id',
      [ward_name, ward_type, parseInt(total_beds), parseInt(available_beds), req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ message: 'Ward not found.' });
    res.json({ message: 'Ward updated.' });
  } catch (err) { res.status(500).json({ message: 'Server error.' }); }
});

router.delete('/wards/:id', verifyToken, authorizeRoles('admin'), async (req, res) => {
  try {
    await query('DELETE FROM beds WHERE ward_id=$1', [req.params.id]);
    await query('DELETE FROM wards WHERE ward_id=$1', [req.params.id]);
    res.json({ message: 'Ward deleted.' });
  } catch (err) { res.status(500).json({ message: 'Server error.' }); }
});

router.get('/wards/:id/beds', verifyToken, async (req, res) => {
  try {
    const r = await query('SELECT * FROM beds WHERE ward_id=$1 ORDER BY bed_number', [req.params.id]);
    res.json(r.rows);
  } catch (err) { res.status(500).json({ message: 'Server error.' }); }
});

router.put('/beds/:id', verifyToken, authorizeRoles('admin','nurse'), async (req, res) => {
  const { status } = req.body;
  try {
    await query('UPDATE beds SET status=$1 WHERE bed_id=$2', [status, req.params.id]);
    res.json({ message: 'Bed updated.' });
  } catch (err) { res.status(500).json({ message: 'Server error.' }); }
});

// ================================================================
// ADMISSIONS — uses stored procedures
// ================================================================
router.get('/admissions', verifyToken, authorizeRoles('admin','doctor','nurse'), async (req, res) => {
  try {
    const { status } = req.query;
    let sql = `
      SELECT a.*, up.full_name AS patient_name, ud.full_name AS doctor_name,
             w.ward_name, b.bed_number
      FROM admissions a
      JOIN patients p ON a.patient_id = p.patient_id
      JOIN users up   ON p.user_id = up.user_id
      JOIN doctors d  ON a.doctor_id = d.doctor_id
      JOIN users ud   ON d.user_id = ud.user_id
      LEFT JOIN wards w ON a.ward_id = w.ward_id
      LEFT JOIN beds b  ON a.bed_id  = b.bed_id
      WHERE 1=1`;
    const params = [];
    if (status) { params.push(status); sql += ` AND a.status = $${params.length}`; }
    sql += ' ORDER BY a.admission_date DESC';
    const r = await query(sql, params);
    res.json(r.rows);
  } catch (err) { res.status(500).json({ message: 'Server error.' }); }
});

router.post('/admissions', verifyToken, authorizeRoles('nurse','doctor','admin'), async (req, res) => {
  const { patient_id, doctor_id, ward_id, bed_id, reason } = req.body;
  if (!patient_id || !doctor_id) return res.status(400).json({ message: 'patient_id and doctor_id are required.' });
  try {
    const r = await callProc('sp_admit_patient', [
      parseInt(patient_id), parseInt(doctor_id),
      ward_id ? parseInt(ward_id) : null,
      bed_id  ? parseInt(bed_id)  : null,
      reason  || null
    ]);
    res.status(201).json({ message: 'Patient admitted.', admission_id: r.rows[0].sp_admit_patient });
  } catch (err) {
    if (err.message && err.message.includes('no longer available'))
      return res.status(409).json({ message: err.message });
    console.error('POST /admissions:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

router.put('/admissions/:id', verifyToken, authorizeRoles('nurse','admin','doctor'), async (req, res) => {
  const { status, discharge_summary } = req.body;
  try {
    if (status === 'discharged') {
      await callProc('sp_discharge_patient', [parseInt(req.params.id), discharge_summary || null]);
    } else {
      await query('UPDATE admissions SET status=$1 WHERE admission_id=$2', [status, req.params.id]);
    }
    res.json({ message: 'Admission updated.' });
  } catch (err) {
    console.error('PUT /admissions/:id:', err.message);
    res.status(500).json({ message: err.message || 'Server error.' });
  }
});

// ================================================================
// VITALS — FIX: now saves pain_level, is_fasting, patient_position
// ================================================================
router.get('/vitals', verifyToken, authorizeRoles('admin','nurse','doctor'), async (req, res) => {
  try {
    const { patient_id } = req.query;
    let sql = `
      SELECT v.*, u.full_name AS recorded_by_name, up.full_name AS patient_name
      FROM vitals v
      JOIN users u    ON v.recorded_by = u.user_id
      JOIN patients p ON v.patient_id  = p.patient_id
      JOIN users up   ON p.user_id     = up.user_id
      WHERE 1=1`;
    const params = [];
    if (patient_id) { params.push(parseInt(patient_id)); sql += ` AND v.patient_id = $${params.length}`; }
    sql += ' ORDER BY v.recorded_at DESC LIMIT 200';
    const r = await query(sql, params);
    res.json(r.rows);
  } catch (err) { res.status(500).json({ message: 'Server error.' }); }
});

router.post('/vitals', verifyToken, authorizeRoles('nurse','admin'), async (req, res) => {
  const {
    patient_id, admission_id, blood_pressure, temperature, pulse,
    oxygen_saturation, weight, height,
    pain_level, is_fasting, patient_position, notes
  } = req.body;
  if (!patient_id) return res.status(400).json({ message: 'patient_id is required.' });
  try {
    const r = await query(
      `INSERT INTO vitals
         (patient_id, admission_id, recorded_by, blood_pressure, temperature, pulse,
          oxygen_saturation, weight, height, pain_level, is_fasting, patient_position, notes)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       RETURNING vital_id`,
      [
        parseInt(patient_id), admission_id ? parseInt(admission_id) : null,
        req.user.user_id,
        blood_pressure    || null,
        temperature       ? parseFloat(temperature)       : null,
        pulse             ? parseInt(pulse)               : null,
        oxygen_saturation ? parseInt(oxygen_saturation)   : null,
        weight            ? parseFloat(weight)            : null,
        height            ? parseFloat(height)            : null,
        pain_level        !== undefined ? parseInt(pain_level) : 0,
        is_fasting        === true || is_fasting === 'true',
        patient_position  || 'sitting',
        notes             || null
      ]
    );
    res.status(201).json({ message: 'Vitals recorded.', vital_id: r.rows[0].vital_id });
  } catch (err) {
    console.error('POST /vitals:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

router.put('/vitals/:id', verifyToken, authorizeRoles('nurse','admin'), async (req, res) => {
  const {
    blood_pressure, temperature, pulse, oxygen_saturation,
    weight, height, pain_level, is_fasting, patient_position, notes
  } = req.body;
  try {
    const r = await query(
      `UPDATE vitals
       SET blood_pressure=$1, temperature=$2, pulse=$3, oxygen_saturation=$4,
           weight=$5, height=$6, pain_level=$7, is_fasting=$8, patient_position=$9, notes=$10
       WHERE vital_id=$11 RETURNING vital_id`,
      [
        blood_pressure || null,
        temperature    ? parseFloat(temperature)     : null,
        pulse          ? parseInt(pulse)             : null,
        oxygen_saturation ? parseInt(oxygen_saturation) : null,
        weight         ? parseFloat(weight)          : null,
        height         ? parseFloat(height)          : null,
        pain_level !== undefined ? parseInt(pain_level) : 0,
        is_fasting === true || is_fasting === 'true',
        patient_position || 'sitting',
        notes || null,
        req.params.id
      ]
    );
    if (!r.rows.length) return res.status(404).json({ message: 'Vital record not found.' });
    res.json({ message: 'Vitals updated.' });
  } catch (err) {
    console.error('PUT /vitals/:id:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

router.delete('/vitals/:id', verifyToken, authorizeRoles('admin','nurse'), async (req, res) => {
  try {
    const r = await query('DELETE FROM vitals WHERE vital_id=$1 RETURNING vital_id', [req.params.id]);
    if (!r.rows.length) return res.status(404).json({ message: 'Vital record not found.' });
    res.json({ message: 'Vital record deleted.' });
  } catch (err) { res.status(500).json({ message: 'Server error.' }); }
});

// ================================================================
// MEDICATIONS
// ================================================================
router.get('/medications', verifyToken, async (req, res) => {
  try {
    const { search, low_stock } = req.query;
    let sql = 'SELECT * FROM medications WHERE 1=1';
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      sql += ` AND (name ILIKE $${params.length} OR generic_name ILIKE $${params.length} OR category ILIKE $${params.length})`;
    }
    if (low_stock === 'true') sql += ' AND stock_quantity <= reorder_level';
    sql += ' ORDER BY name';
    const r = await query(sql, params);
    res.json(r.rows);
  } catch (err) { res.status(500).json({ message: 'Server error.' }); }
});

router.post('/medications', verifyToken, authorizeRoles('pharmacist','admin'), async (req, res) => {
  const { name, generic_name, category, unit, stock_quantity, reorder_level } = req.body;
  if (!name) return res.status(400).json({ message: 'Medication name is required.' });
  try {
    const r = await query(
      'INSERT INTO medications(name,generic_name,category,unit,stock_quantity,reorder_level) VALUES($1,$2,$3,$4,$5,$6) RETURNING medication_id',
      [name, generic_name || null, category || null, unit || 'tablet',
       parseInt(stock_quantity) || 0, parseInt(reorder_level) || 10]
    );
    res.status(201).json({ message: 'Medication added.', medication_id: r.rows[0].medication_id });
  } catch (err) { res.status(500).json({ message: 'Server error.' }); }
});

router.put('/medications/:id', verifyToken, authorizeRoles('pharmacist','admin'), async (req, res) => {
  const { name, generic_name, category, unit, stock_quantity, reorder_level, is_available } = req.body;
  try {
    const r = await query(
      'UPDATE medications SET name=$1,generic_name=$2,category=$3,unit=$4,stock_quantity=$5,reorder_level=$6,is_available=$7 WHERE medication_id=$8 RETURNING medication_id',
      [name, generic_name || null, category || null, unit || 'tablet',
       parseInt(stock_quantity) || 0, parseInt(reorder_level) || 10,
       is_available !== false, req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ message: 'Medication not found.' });
    res.json({ message: 'Medication updated.' });
  } catch (err) { res.status(500).json({ message: 'Server error.' }); }
});

router.delete('/medications/:id', verifyToken, authorizeRoles('admin','pharmacist'), async (req, res) => {
  try {
    const r = await query('DELETE FROM medications WHERE medication_id=$1 RETURNING medication_id', [req.params.id]);
    if (!r.rows.length) return res.status(404).json({ message: 'Medication not found.' });
    res.json({ message: 'Medication deleted.' });
  } catch (err) { res.status(500).json({ message: 'Server error.' }); }
});

// ================================================================
// REPORTS — FIX: added consultations report type
// ================================================================
router.get('/reports', verifyToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const { type, from_date, to_date } = req.query;
    if (!type) return res.status(400).json({ message: 'Report type is required.' });

    let sql = '';
    const params = [];
    const addDate = (col) => {
      if (from_date) { params.push(from_date); sql += ` AND ${col} >= $${params.length}`; }
      if (to_date)   { params.push(to_date);   sql += ` AND ${col} <= $${params.length}`; }
    };

    if (type === 'appointments') {
      sql = `SELECT a.appointment_id, a.appointment_date, a.appointment_time, a.status,
                    a.appointment_type, a.reason, up.full_name AS patient_name,
                    ud.full_name AS doctor_name, d.specialization
             FROM appointments a
             JOIN patients p ON a.patient_id=p.patient_id JOIN users up ON p.user_id=up.user_id
             JOIN doctors d  ON a.doctor_id=d.doctor_id   JOIN users ud ON d.user_id=ud.user_id
             WHERE 1=1`;
      addDate('a.appointment_date');
      sql += ' ORDER BY a.appointment_date DESC';

    } else if (type === 'admissions') {
      sql = `SELECT a.admission_id, a.admission_date, a.discharge_date, a.status, a.reason,
                    up.full_name AS patient_name, ud.full_name AS doctor_name,
                    w.ward_name, b.bed_number
             FROM admissions a
             JOIN patients p ON a.patient_id=p.patient_id JOIN users up ON p.user_id=up.user_id
             JOIN doctors d  ON a.doctor_id=d.doctor_id   JOIN users ud ON d.user_id=ud.user_id
             LEFT JOIN wards w ON a.ward_id=w.ward_id LEFT JOIN beds b ON a.bed_id=b.bed_id
             WHERE 1=1`;
      addDate('a.admission_date');
      sql += ' ORDER BY a.admission_date DESC';

    } else if (type === 'prescriptions') {
      sql = `SELECT pr.prescription_id, pr.issue_date, pr.status, pr.notes,
                    up.full_name AS patient_name, ud.full_name AS doctor_name, c.diagnosis
             FROM prescriptions pr
             JOIN patients p     ON pr.patient_id=p.patient_id JOIN users up ON p.user_id=up.user_id
             JOIN doctors d      ON pr.doctor_id=d.doctor_id   JOIN users ud ON d.user_id=ud.user_id
             JOIN consultations c ON pr.consultation_id=c.consultation_id
             WHERE 1=1`;
      addDate('pr.issue_date');
      sql += ' ORDER BY pr.issue_date DESC';

    } else if (type === 'consultations') {
      // FIX: Added missing consultations report
      sql = `SELECT c.consultation_id, c.consultation_date, c.diagnosis, c.treatment_notes,
                    c.follow_up_required, c.admission_required,
                    up.full_name AS patient_name, ud.full_name AS doctor_name, d.specialization
             FROM consultations c
             JOIN patients p ON c.patient_id=p.patient_id JOIN users up ON p.user_id=up.user_id
             JOIN doctors d  ON c.doctor_id=d.doctor_id   JOIN users ud ON d.user_id=ud.user_id
             WHERE 1=1`;
      addDate('c.consultation_date');
      sql += ' ORDER BY c.consultation_date DESC';

    } else {
      return res.status(400).json({ message: 'Invalid report type. Use: appointments, admissions, prescriptions, or consultations.' });
    }

    const r = await query(sql, params);
    res.json(r.rows);
  } catch (err) {
    console.error('GET /reports:', err.message);
    res.status(500).json({ message: 'Server error.' });
  }
});

module.exports = router;
