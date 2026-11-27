# VisionAttend — AI Attendance System (React + Express + MySQL)

A modern face-recognition attendance system built with **React**, **Vite**, **Tailwind CSS**, **Node.js / Express**, **MySQL**, and **@vladmandic/face-api**.

---

## Setup

### 1. Configure MySQL
Ensure MySQL is running and update `server/.env` with your MySQL credentials:

```env
PORT=5000
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=your_mysql_password
MYSQL_DATABASE=ai_attendance
JWT_SECRET=ai_attendance_jwt_secret_2026
```

The Express server automatically creates the `ai_attendance` tables (`admins`, `students`, `attendance`) and seeds the migrated students and attendance records on startup. You can also run `server/sql/init.sql` directly in **MySQL Workbench** if preferred.

### 2. Install dependencies
```bash
npm run install:all
```

### 3. Run the app (Frontend + Backend)
```bash
npm run dev
```

- **React App:** http://localhost:5173
- **Express API:** http://localhost:5000

---

## Default Admin Login
- `admin` / `admin123`
- `shivam` / `shivam123`

---

## Project Structure
```
attendance_system/
├── package.json            # Root scripts (runs API + React app together)
├── client/                 # React + Vite + Tailwind CSS frontend
│   ├── public/models/      # Local face-api neural network weights
│   └── src/
│       ├── components/     # Dark sidebar Layout
│       ├── context/        # Auth & MySQL health context
│       ├── lib/            # API client & face-api helpers
│       └── pages/          # Home, Kiosk, Login, Dashboard, Enroll, Records, Report
├── server/                 # Node.js + Express + mysql2 backend
│   ├── .env                # MySQL connection & JWT settings
│   ├── db.js               # MySQL pool + schema/seed initializer
│   ├── index.js            # REST API routes
│   └── sql/init.sql        # Standalone MySQL schema + migrated data
└── faces/                  # Student face snapshots
```
