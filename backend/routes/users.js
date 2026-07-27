const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { query, callProc } = require('../config/db');
const { verifyToken, authorizeRoles } = require('../middleware/auth');
const upload = require('../middleware/upload');

// GET all users
router.get('/', verifyToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const r = await query('SELECT user_id,username,full_name,email,role,phone,profile_image,is_active,created_at FROM users ORDER BY created_at DESC');
    res.json(r.rows);
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// GET single user
router.get('/:id', verifyToken, async (req, res) => {
  try {
    const r = await query('SELECT user_id,username,full_name,email,role,phone,profile_image,is_active FROM users WHERE user_id=$1', [req.params.id]);
    if (!r.rows.length) return res.status(404).json({ message: 'User not found' });
    res.json(r.rows[0]);
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// POST create user — uses sp_register_patient for patients, direct insert for others
router.post('/', verifyToken, authorizeRoles('admin'), async (req, res) => {
  const { username, password, role, full_name, email, phone, specialization, license_number, department,
          date_of_birth, gender, address, blood_type, allergies, emergency_contact, emergency_phone } = req.body;
  if (!username || !password || !role || !full_name || !email)
    return res.status(400).json({ message: 'Required fields missing.' });
  try {
    const hashed = await bcrypt.hash(password, 10);

    if (role === 'patient') {
      // Use stored procedure — affects users + patients
      const r = await callProc('sp_register_patient', [
        username, hashed, full_name, email, phone || null,
        gender || null, date_of_birth || null, address || null,
        blood_type || null, allergies || null,
        emergency_contact || null, emergency_phone || null
      ]);
      return res.status(201).json({ message: 'Patient registered.', patient_id: r.rows[0].sp_register_patient });
    }

    const r = await query(
      'INSERT INTO users(username,password,role,full_name,email,phone) VALUES($1,$2,$3,$4,$5,$6) RETURNING user_id',
      [username, hashed, role, full_name, email, phone || null]
    );
    const newUserId = r.rows[0].user_id;

    if (role === 'doctor') {
      await query('INSERT INTO doctors(user_id,specialization,license_number,department) VALUES($1,$2,$3,$4)',
        [newUserId, specialization || '', license_number || '', department || '']);
    }

    res.status(201).json({ message: 'User created.', user_id: newUserId });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Username or email already exists.' });
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT update user
router.put('/:id', verifyToken, authorizeRoles('admin'), async (req, res) => {
  const { full_name, email, phone, is_active } = req.body;
  try {
    await query('UPDATE users SET full_name=$1,email=$2,phone=$3,is_active=$4 WHERE user_id=$5',
      [full_name, email, phone, is_active !== undefined ? is_active : true, req.params.id]);
    res.json({ message: 'User updated.' });
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// DELETE (soft deactivate)
router.delete('/:id', verifyToken, authorizeRoles('admin'), async (req, res) => {
  try {
    await query('UPDATE users SET is_active=FALSE WHERE user_id=$1', [req.params.id]);
    res.json({ message: 'User deactivated.' });
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

// GET admin dashboard stats
router.get('/admin/stats', verifyToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const [patients, doctors, todayApts, admissions, pendingRx, totalUsers] = await Promise.all([
      query('SELECT COUNT(*) FROM patients'),
      query('SELECT COUNT(*) FROM doctors'),
      query("SELECT COUNT(*) FROM appointments WHERE appointment_date=CURRENT_DATE"),
      query("SELECT COUNT(*) FROM admissions WHERE status='admitted'"),
      query("SELECT COUNT(*) FROM prescriptions WHERE status='pending'"),
      query('SELECT COUNT(*) FROM users WHERE is_active=TRUE')
    ]);
    res.json({
      totalPatients: parseInt(patients.rows[0].count),
      totalDoctors: parseInt(doctors.rows[0].count),
      todayAppointments: parseInt(todayApts.rows[0].count),
      activeAdmissions: parseInt(admissions.rows[0].count),
      pendingPrescriptions: parseInt(pendingRx.rows[0].count),
      totalUsers: parseInt(totalUsers.rows[0].count)
    });
  } catch (err) { 
    res.status(500).json({ message: 'Server error' }); 
  }
});


// ===============================
// UPLOAD PROFILE IMAGE
// ===============================
router.post('/profile-image/:id', verifyToken, upload.single('profile_image'), async (req, res) => {

  try {

    if (!req.file) {
      return res.status(400).json({
        message: 'No image uploaded'
      });
    }


    const imagePath = `uploads/profile/${req.file.filename}`;


    await query(
      'UPDATE users SET profile_image=$1 WHERE user_id=$2',
      [
        imagePath,
        req.params.id
      ]
    );


    res.json({
      message: 'Profile image updated successfully',
      profile_image: imagePath
    });


  } catch (err) {

    console.error(err);

    res.status(500).json({
      message: 'Profile image upload failed'
    });

  }

});


module.exports = router;