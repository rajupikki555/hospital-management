const bcrypt = require('bcrypt');
const pool = require('./config/db');

async function seed() {
  try {
    const password = await bcrypt.hash('admin123', 10);
    
    await pool.query(`
      INSERT INTO users (email, password, role, first_name, last_name, is_active) 
      VALUES ('admin@hospital.com', $1, 'admin', 'Admin', 'User', true)
      ON CONFLICT (email) DO NOTHING
    `, [password]);

    await pool.query(`
      INSERT INTO users (email, password, role, first_name, last_name, is_active) 
      VALUES ('receptionist@hospital.com', $1, 'receptionist', 'Reception', 'Staff', true)
      ON CONFLICT (email) DO NOTHING
    `, [password]);

    await pool.query(`
      INSERT INTO users (email, password, role, first_name, last_name, is_active) 
      VALUES ('doctor@hospital.com', $1, 'doctor', 'Doctor', 'User', true)
      ON CONFLICT (email) DO NOTHING
    `, [password]);

    console.log('Users created');

    await pool.query(`
      INSERT INTO departments (name, description, is_active) VALUES 
      ('Cardiology', 'Heart and cardiovascular system', true),
      ('General Medicine', 'General health care', true),
      ('Pediatrics', 'Child healthcare', true),
      ('Orthopedics', 'Bone and joint care', true),
      ('Neurology', 'Brain and nervous system', true)
    `);
    console.log('Departments created');

    const deptResult = await pool.query('SELECT id FROM departments WHERE name = $1', ['Cardiology']);
    const deptId = deptResult.rows[0].id;

    const doctorUser = await pool.query("SELECT id FROM users WHERE email = 'doctor@hospital.com'");
    if (doctorUser.rows.length > 0) {
      await pool.query(`
        INSERT INTO doctors (user_id, department_id, license_number, qualification, experience_years, is_available)
        VALUES ($1, $2, 'LIC-001', 'MD', 10, true)
      `, [doctorUser.rows[0].id, deptId]);
    }
    console.log('Doctor created');

    await pool.query(`
      INSERT INTO users (email, password, role, first_name, last_name, is_active) 
      VALUES ('patient@email.com', $1, 'patient', 'John', 'Patient', true)
      ON CONFLICT (email) DO NOTHING
    `, [password]);

    const patientUser = await pool.query("SELECT id FROM users WHERE email = 'patient@email.com'");
    if (patientUser.rows.length > 0) {
      await pool.query(`
        INSERT INTO patients (user_id, blood_group, emergency_contact_name, emergency_contact_phone)
        VALUES ($1, 'O+', 'Jane Doe', '555-9999')
      `, [patientUser.rows[0].id]);
    }
    console.log('Patient created');

    await pool.query(`
      INSERT INTO rooms (room_number, room_type, floor, capacity, current_occupancy, status, charges_per_day)
      VALUES 
      ('101', 'general', 1, 2, 0, 'available', 100),
      ('102', 'private', 1, 1, 1, 'occupied', 200),
      ('201', 'icu', 2, 1, 0, 'available', 500)
    `);
    console.log('Rooms created');

    console.log('\n=== Seed Complete ===');
    console.log('Login credentials:');
    console.log('  Admin: admin@hospital.com / admin123');
    console.log('  Receptionist: receptionist@hospital.com / admin123');
    console.log('  Doctor: doctor@hospital.com / admin123');
    
    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err.message);
    process.exit(1);
  }
}

seed();