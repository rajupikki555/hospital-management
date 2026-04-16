# Hospital Management System

A full-stack hospital management system with role-based access for administrators, doctors, receptionists, and patients.

## Tech Stack

- **Backend:** Node.js, Express.js
- **Database:** PostgreSQL
- **Authentication:** JWT (JSON Web Tokens)
- **Frontend:** Vanilla HTML, CSS, JavaScript

## Project Structure

```
hospital-management/
├── backend/
│   ├── config/          # Database configuration
│   ├── controllers/    # Business logic
│   ├── middleware/     # Auth middleware
│   ├── routes/         # API routes
│   ├── index.js        # Main server file
│   ├── seed.js        # Database seeding
│   ├── package.json
│   └── .env           # Environment variables
├── frontend/
│   ├── pages/
│   │   ├── admin/     # Admin dashboard pages
│   │   ├── doctor/    # Doctor dashboard
│   │   ├── patient/   # Patient portal
│   │   └── receptionist/
│   ├── css/           # Stylesheets
│   ├── js/            # JavaScript files
│   └── index.html    # Login page
└── database/
    └── schema.sql     # Database schema
```

## Features

### Admin
- Dashboard with statistics
- Manage departments, doctors, receptionists
- View/manage appointments, patients, bills, rooms

### Doctor
- View today's appointments
- Manage patient records and prescriptions

### Receptionist
- Manage patient registrations
- Schedule appointments
- Handle billing

### Patient
- Book appointments
- View medical records and prescriptions
- View bills

## Database Schema

- **users** - Authentication (admin, receptionist, doctor, patient)
- **departments** - Hospital departments
- **doctors** - Doctor profiles
- **patients** - Patient profiles
- **appointments** - Appointment scheduling
- **rooms** - Room management
- **bills** - Billing system
- **prescriptions** - Doctor prescriptions
- **medical_records** - Patient medical history

## Setup

### Prerequisites
- Node.js
- PostgreSQL

### Backend Setup

```bash
cd backend
npm install
```

Create `.env` file:
```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=hospital
DB_USER=postgres
DB_PASSWORD=your_password
JWT_SECRET=your_secret_key
PORT=3000
```

Import database schema:
```bash
psql -U postgres -d hospital -f ../database/schema.sql
```

Start server:
```bash
npm start
```

### Frontend

Open `frontend/index.html` in a web browser.

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/auth/login` | POST | User login |
| `/auth/me` | GET | Get current user |
| `/admin/dashboard` | GET | Admin statistics |
| `/receptionist/dashboard` | GET | Receptionist statistics |
| `/doctor/dashboard` | GET | Doctor statistics |
| `/patient/dashboard` | GET | Patient statistics |
| `/departments` | GET | List departments |
| `/doctors` | GET | List doctors |
| `/patients` | GET | List patients |
| `/appointments` | GET/POST | Manage appointments |
| `/bills` | GET | List bills |
| `/rooms` | GET | List rooms |
| `/prescriptions` | GET | Patient prescriptions |
| `/medical-records` | GET | Patient medical records |

## Default Credentials

After running seed.js:
- Admin: admin@hospital.com / admin123
- Receptionist: receptionist@hospital.com / receptionist123
- Doctor: doctor@hospital.com / doctor123
- Patient: patient@hospital.com / patient123