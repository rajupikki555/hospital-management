require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const pool = require('./config/db');

const app = express();

app.use(cors());
app.use(bodyParser.json());

app.get('/health', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.json({ status: 'ok', time: result.rows[0].now });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const result = await pool.query(
      'SELECT id, email, password, role, first_name, last_name FROM users WHERE email = $1',
      [email]
    );
    
    if (result.rows.length === 0) {
      return res.json({ success: false, message: 'Invalid credentials' });
    }
    
    const user = result.rows[0];
    const bcrypt = require('bcrypt');
    const validPassword = await bcrypt.compare(password, user.password);
    
    if (!validPassword) {
      return res.json({ success: false, message: 'Invalid credentials' });
    }
    
    const jwt = require('jsonwebtoken');
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET || 'hospital_secret_key',
      { expiresIn: '24h' }
    );
    
    res.json({
      success: true,
      token,
      user: { id: user.id, email: user.email, name: `${user.first_name} ${user.last_name}`, role: user.role }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/admin/dashboard', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    const patients = await pool.query('SELECT COUNT(*) FROM patients');
    const doctors = await pool.query('SELECT COUNT(*) FROM doctors');
    const today = new Date().toISOString().split('T')[0];
    const appointments = await pool.query(
      "SELECT COUNT(*) FROM appointments WHERE DATE(appointment_date) = $1",
      [today]
    );
    const revenue = await pool.query(
      "SELECT COALESCE(SUM(total_amount), 0) FROM bills WHERE status = 'paid'"
    );
    
    const recentAppointments = await pool.query(
      `SELECT a.id, a.appointment_date, a.status, p.name as patient_name, d.name as doctor_name
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       JOIN doctors d ON a.doctor_id = d.id
       ORDER BY a.appointment_date DESC LIMIT 5`
    );
    
    res.json({
      success: true,
      data: {
        totalPatients: parseInt(patients.rows[0].count),
        totalDoctors: parseInt(doctors.rows[0].count),
        todayAppointments: parseInt(appointments.rows[0].count),
        totalRevenue: parseFloat(revenue.rows[0].coalesce),
        recentAppointments: recentAppointments.rows
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/receptionist/dashboard', async (req, res) => {
  try {
    const patients = await pool.query('SELECT COUNT(*) FROM patients');
    const appointments = await pool.query("SELECT COUNT(*) FROM appointments WHERE status = 'scheduled'");
    const revenue = await pool.query("SELECT COALESCE(SUM(total_amount), 0) FROM bills WHERE status = 'pending'");
    
    const todayAppointments = await pool.query(
      `SELECT a.id, a.appointment_date, p.name as patient_name, d.name as doctor_name
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       JOIN doctors d ON a.doctor_id = d.id
       WHERE DATE(a.appointment_date) = CURRENT_DATE
       ORDER BY a.appointment_date LIMIT 10`
    );
    
    res.json({
      success: true,
      data: {
        totalPatients: parseInt(patients.rows[0].count),
        pendingAppointments: parseInt(appointments.rows[0].count),
        pendingBills: parseFloat(revenue.rows[0].coalesce),
        todayAppointments: todayAppointments.rows
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/doctor/dashboard', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    const token = authHeader.split(' ')[1];
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'hospital_secret_key');
    
    const doctor = await pool.query('SELECT * FROM doctors WHERE user_id = $1', [decoded.id]);
    
    if (doctor.rows.length === 0) {
      return res.json({ success: false, message: 'Doctor not found' });
    }
    
    const doctorId = doctor.rows[0].id;
    const today = new Date().toISOString().split('T')[0];
    
    const todayAppointments = await pool.query(
      `SELECT a.id, a.appointment_date, a.status, p.name as patient_name, p.phone
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       WHERE a.doctor_id = $1 AND DATE(a.appointment_date) = $2
       ORDER BY a.appointment_date`,
      [doctorId, today]
    );
    
    const totalPatients = await pool.query(
      'SELECT COUNT(DISTINCT patient_id) FROM appointments WHERE doctor_id = $1',
      [doctorId]
    );
    
    res.json({
      success: true,
      data: {
        doctor: doctor.rows[0],
        todayAppointments: todayAppointments.rows,
        totalPatients: parseInt(totalPatients.rows[0].count)
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/doctors/my-appointments', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    const token = authHeader.split(' ')[1];
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'hospital_secret_key');
    
    const doctor = await pool.query('SELECT id FROM doctors WHERE user_id = $1', [decoded.id]);
    if (doctor.rows.length === 0) {
      return res.json({ success: false, message: 'Doctor not found' });
    }
    
    const doctorId = doctor.rows[0].id;
    const appointments = await pool.query(
      `SELECT a.*, p.first_name as patient_first_name, p.last_name as patient_last_name
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       WHERE a.doctor_id = $1
       ORDER BY a.appointment_date DESC`,
      [doctorId]
    );
    
    res.json({ success: true, data: appointments.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/appointments', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    const token = authHeader.split(' ')[1];
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'hospital_secret_key');
    
    let appointments;
    if (decoded.role === 'patient') {
      const patient = await pool.query('SELECT id FROM patients WHERE user_id = $1', [decoded.id]);
      if (patient.rows.length === 0) {
        return res.json({ success: true, data: [] });
      }
      appointments = await pool.query(
        `SELECT a.*, d.first_name as doctor_first_name, d.last_name as doctor_last_name, d.specialization as doctor_specialization
         FROM appointments a
         JOIN doctors d ON a.doctor_id = d.id
         WHERE a.patient_id = $1
         ORDER BY a.appointment_date DESC`,
        [patient.rows[0].id]
      );
    } else {
      appointments = await pool.query(
        `SELECT a.*, 
                p.first_name as patient_first_name, p.last_name as patient_last_name,
                d.first_name as doctor_first_name, d.last_name as doctor_last_name
         FROM appointments a
         JOIN patients p ON a.patient_id = p.id
         JOIN doctors d ON a.doctor_id = d.id
         ORDER BY a.appointment_date DESC`
      );
    }
    
    res.json({ success: true, data: appointments.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/patients', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    const patients = await pool.query('SELECT * FROM patients ORDER BY created_at DESC');
    res.json({ success: true, data: patients.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/bills', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    const bills = await pool.query(
      `SELECT b.*, p.name as patient_name 
       FROM bills b 
       JOIN patients p ON b.patient_id = p.id 
       ORDER BY b.created_at DESC`
    );
    res.json({ success: true, data: bills.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/admin/doctors', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    const doctors = await pool.query(
      `SELECT d.*, dep.name as department_name, u.email as user_email
       FROM doctors d 
       JOIN departments dep ON d.department_id = dep.id
       LEFT JOIN users u ON d.user_id = u.id
       ORDER BY d.name`
    );
    res.json({ success: true, data: doctors.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/admin/receptionists', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    const staff = await pool.query(
      "SELECT * FROM users WHERE role = 'receptionist' ORDER BY first_name"
    );
    res.json({ success: true, data: staff.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/admin/receptionists', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    const { firstName, lastName, email, password, phone } = req.body;
    const bcrypt = require('bcrypt');
    const hashedPassword = await bcrypt.hash(password, 10);
    
    const result = await pool.query(
      'INSERT INTO users (email, password, role, first_name, last_name, phone) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, email, role, first_name, last_name',
      [email, hashedPassword, 'receptionist', firstName, lastName, phone]
    );
    
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/admin/doctors', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    const { firstName, lastName, email, password, specialization, departmentId } = req.body;
    const bcrypt = require('bcrypt');
    const hashedPassword = await bcrypt.hash(password, 10);
    
    const userResult = await pool.query(
      'INSERT INTO users (email, password, role, first_name, last_name) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [email, hashedPassword, 'doctor', firstName, lastName]
    );
    
    const doctorResult = await pool.query(
      'INSERT INTO doctors (user_id, name, specialization, department_id) VALUES ($1, $2, $3, $4) RETURNING *',
      [userResult.rows[0].id, `${firstName} ${lastName}`, specialization, departmentId]
    );
    
    res.json({ success: true, data: doctorResult.rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/admin/doctors/:id', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    await pool.query('DELETE FROM doctors WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/doctors', async (req, res) => {
  try {
    const doctors = await pool.query(
      `SELECT d.id, d.name, d.specialization, dep.name as department_name
       FROM doctors d 
       JOIN departments dep ON d.department_id = dep.id
       WHERE d.is_active = true
       ORDER BY d.name`
    );
    res.json({ success: true, data: doctors.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/auth/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    const token = authHeader.split(' ')[1];
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'hospital_secret_key');
    
    const user = await pool.query(
      'SELECT id, email, role, first_name, last_name FROM users WHERE id = $1',
      [decoded.id]
    );
    
    if (user.rows.length === 0) {
      return res.json({ success: false, message: 'User not found' });
    }
    
    res.json({ success: true, data: user.rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/appointments', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    const token = authHeader.split(' ')[1];
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'hospital_secret_key');
    
    const patient = await pool.query('SELECT id FROM patients WHERE user_id = $1', [decoded.id]);
    if (patient.rows.length === 0) {
      return res.json({ success: false, message: 'Patient not found' });
    }
    
    const { doctorId, appointmentDate, appointmentTime, reason } = req.body;
    
    const result = await pool.query(
      'INSERT INTO appointments (patient_id, doctor_id, appointment_date, appointment_time, reason, status) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [patient.rows[0].id, doctorId, appointmentDate, appointmentTime, reason, 'pending']
    );
    
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/departments', async (req, res) => {
  try {
    const departments = await pool.query('SELECT * FROM departments ORDER BY name');
    res.json({ success: true, data: departments.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/doctors', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    const doctors = await pool.query(
      `SELECT d.*, dep.name as department_name 
       FROM doctors d 
       JOIN departments dep ON d.department_id = dep.id 
       ORDER BY d.name`
    );
    res.json({ success: true, data: doctors.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/rooms', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    const rooms = await pool.query('SELECT * FROM rooms ORDER BY room_number');
    res.json({ success: true, data: rooms.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/receptionists', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    const staff = await pool.query(
      "SELECT * FROM users WHERE role = 'receptionist' ORDER BY first_name"
    );
    res.json({ success: true, data: staff.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/prescriptions', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    const token = authHeader.split(' ')[1];
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'hospital_secret_key');
    
    const patient = await pool.query('SELECT id FROM patients WHERE user_id = $1', [decoded.id]);
    if (patient.rows.length === 0) {
      return res.json({ success: true, data: [] });
    }
    
    const prescriptions = await pool.query(
      'SELECT * FROM prescriptions WHERE patient_id = $1 ORDER BY created_at DESC',
      [patient.rows[0].id]
    );
    res.json({ success: true, data: prescriptions.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/medical-records', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    const token = authHeader.split(' ')[1];
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'hospital_secret_key');
    
    const patient = await pool.query('SELECT id FROM patients WHERE user_id = $1', [decoded.id]);
    if (patient.rows.length === 0) {
      return res.json({ success: true, data: [] });
    }
    
    const records = await pool.query(
      'SELECT * FROM medical_records WHERE patient_id = $1 ORDER BY created_at DESC',
      [patient.rows[0].id]
    );
    res.json({ success: true, data: records.rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/patient/dashboard', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.json({ success: false, message: 'Unauthorized' });
    
    const token = authHeader.split(' ')[1];
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'hospital_secret_key');
    
    const patient = await pool.query('SELECT * FROM patients WHERE user_id = $1', [decoded.id]);
    
    if (patient.rows.length === 0) {
      return res.json({ success: false, message: 'Patient not found' });
    }
    
    const patientId = patient.rows[0].id;
    
    const appointments = await pool.query(
      `SELECT a.id, a.appointment_date, a.status, d.name as doctor_name, dep.name as department
       FROM appointments a
       JOIN doctors d ON a.doctor_id = d.id
       JOIN departments dep ON d.department_id = dep.id
       WHERE a.patient_id = $1
       ORDER BY a.appointment_date DESC LIMIT 5`,
      [patientId]
    );
    
    const prescriptions = await pool.query(
      'SELECT * FROM prescriptions WHERE patient_id = $1 ORDER BY created_at DESC LIMIT 5',
      [patientId]
    );
    
    const bills = await pool.query(
      'SELECT * FROM bills WHERE patient_id = $1 ORDER BY created_at DESC LIMIT 5',
      [patientId]
    );
    
    res.json({
      success: true,
      data: {
        patient: patient.rows[0],
        appointments: appointments.rows,
        prescriptions: prescriptions.rows,
        bills: bills.rows
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));