import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getPool, initDatabase, syncSqlSnapshot } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 5000);
const JWT_SECRET = process.env.JWT_SECRET || 'ai_attendance_jwt_secret_2026';

let dbReady = false;
let dbError = null;

app.use(cors());
app.use(express.json({ limit: '25mb' }));

// Serve legacy/stored student face snapshots for UI preview & descriptor sync
const facesRoot = path.resolve(__dirname, '..', 'faces');
app.use('/uploads/faces', express.static(facesRoot));

function parseJsonField(value, fallback = []) {
  if (!value) return fallback;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }
  return value;
}

function formatStudentRow(row) {
  const descriptors = parseJsonField(row.face_descriptors, []);
  const images = parseJsonField(row.face_images, []);
  return {
    ...row,
    face_descriptors: descriptors,
    face_images: images,
    face_enrolled: Array.isArray(descriptors) && descriptors.length > 0,
  };
}

function getLocalToday() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getLocalTime() {
  const now = new Date();
  return now.toTimeString().slice(0, 8);
}

function requireDb(req, res, next) {
  if (!dbReady) {
    return res.status(503).json({
      success: false,
      message: 'MySQL database is not connected. Check server/.env credentials.',
      error: dbError,
    });
  }
  next();
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }
  try {
    req.admin = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
}

app.get('/api/health', async (req, res) => {
  if (!dbReady) {
    try {
      await initDatabase();
      dbReady = true;
      dbError = null;
    } catch (err) {
      dbError = err.message;
    }
  }
  res.json({
    ok: dbReady,
    database: process.env.MYSQL_DATABASE || 'ai_attendance',
    host: process.env.MYSQL_HOST || 'localhost',
    error: dbError,
  });
});

app.post('/api/auth/login', requireDb, async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ success: false, message: 'Username and password are required' });
  }

  try {
    const pool = getPool();
    const [rows] = await pool.query('SELECT * FROM admins WHERE username = ?', [username.trim()]);
    const admin = rows[0];
    if (!admin) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const stored = admin.password_hash || '';
    const isBcrypt = stored.startsWith('$2');
    const valid = isBcrypt ? await bcrypt.compare(password, stored) : password === stored;

    if (!valid) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Upgrade plaintext seed password on first login
    if (!isBcrypt) {
      const hashed = await bcrypt.hash(password, 10);
      await pool.query('UPDATE admins SET password_hash = ? WHERE id = ?', [hashed, admin.id]);
    }

    const token = jwt.sign({ id: admin.id, username: admin.username }, JWT_SECRET, {
      expiresIn: '12h',
    });

    res.json({ success: true, token, admin: { id: admin.id, username: admin.username } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ success: true, admin: req.admin });
});

app.get('/api/dashboard', requireDb, requireAuth, async (req, res) => {
  try {
    const pool = getPool();
    const today = getLocalToday();
    const [students] = await pool.query(
      `SELECT s.*, a.date AS attended, a.time AS check_in_time
       FROM students s
       LEFT JOIN attendance_logs a ON s.id = a.student_id AND a.date = ?
       ORDER BY s.id DESC`,
      [today]
    );

    const formatted = students.map(formatStudentRow);
    const totalStudents = formatted.length;
    const todayPresent = formatted.filter((s) => Boolean(s.attended)).length;

    const [recentAttendance] = await pool.query(
      `SELECT a.id, s.name, s.roll, a.date, a.time, a.status, a.confidence
       FROM attendance_logs a
       JOIN students s ON a.student_id = s.id
       ORDER BY a.date DESC, a.time DESC
       LIMIT 8`
    );

    syncSqlSnapshot().catch(() => {});

    res.json({
      success: true,
      today,
      totalStudents,
      todayPresent,
      todayAbsent: totalStudents - todayPresent,
      students: formatted,
      recentAttendance,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/students', requireDb, requireAuth, async (req, res) => {
  try {
    const pool = getPool();
    const today = getLocalToday();
    const [rows] = await pool.query(
      `SELECT s.*, a.date AS attended, a.time AS check_in_time
       FROM students s
       LEFT JOIN attendance_logs a ON s.id = a.student_id AND a.date = ?
       ORDER BY s.id DESC`,
      [today]
    );
    res.json({ success: true, students: rows.map(formatStudentRow) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/students', requireDb, requireAuth, async (req, res) => {
  const { name, roll, descriptors, images } = req.body || {};
  const cleanName = (name || '').trim();
  const cleanRoll = (roll || '').trim();

  if (!cleanName || !cleanRoll) {
    return res.status(400).json({ success: false, message: 'Name and Roll Number are required' });
  }
  if (!Array.isArray(descriptors) || descriptors.length === 0) {
    return res.status(400).json({ success: false, message: 'Face descriptors are required' });
  }

  try {
    const pool = getPool();
    const [result] = await pool.query(
      'INSERT INTO students (name, roll, face_descriptors, face_images) VALUES (?, ?, ?, ?)',
      [
        cleanName,
        cleanRoll,
        JSON.stringify(descriptors),
        JSON.stringify(Array.isArray(images) ? images : []),
      ]
    );

    const [created] = await pool.query('SELECT * FROM students WHERE id = ?', [result.insertId]);
    await syncSqlSnapshot();
    res.status(201).json({
      success: true,
      message: `Student ${cleanName} registered successfully!`,
      student: formatStudentRow(created[0]),
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Roll number already exists' });
    }
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/students/:id/faces', requireDb, requireAuth, async (req, res) => {
  const { descriptors, images } = req.body || {};
  if (!Array.isArray(descriptors) || descriptors.length === 0) {
    return res.status(400).json({ success: false, message: 'At least one face descriptor is required' });
  }

  try {
    const pool = getPool();
    await pool.query(
      'UPDATE students SET face_descriptors = ?, face_images = COALESCE(?, face_images) WHERE id = ?',
      [
        JSON.stringify(descriptors),
        Array.isArray(images) ? JSON.stringify(images) : null,
        req.params.id,
      ]
    );
    const [rows] = await pool.query('SELECT * FROM students WHERE id = ?', [req.params.id]);
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }
    await syncSqlSnapshot();
    res.json({ success: true, student: formatStudentRow(rows[0]) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/students/:id', requireDb, requireAuth, async (req, res) => {
  try {
    const pool = getPool();
    const [result] = await pool.query('DELETE FROM students WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    const legacyDir = path.join(facesRoot, String(req.params.id));
    if (fs.existsSync(legacyDir)) {
      fs.rmSync(legacyDir, { recursive: true, force: true });
    }

    await syncSqlSnapshot();
    res.json({ success: true, message: 'Student deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/recognition/descriptors', requireDb, async (req, res) => {
  try {
    const pool = getPool();
    const [rows] = await pool.query(
      'SELECT id, name, roll, face_descriptors, face_images FROM students ORDER BY id ASC'
    );
    res.json({
      success: true,
      students: rows.map(formatStudentRow),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/attendance/mark', requireDb, async (req, res) => {
  const { studentId, confidence } = req.body || {};
  if (!studentId) {
    return res.status(400).json({ success: false, message: 'studentId is required' });
  }

  try {
    const pool = getPool();
    const [students] = await pool.query('SELECT id, name, roll FROM students WHERE id = ?', [studentId]);
    const student = students[0];
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    const today = getLocalToday();
    const now = getLocalTime();
    const conf = confidence != null ? Math.round(Number(confidence)) : null;

    const [insertRes] = await pool.query(
      'INSERT IGNORE INTO attendance_logs (student_id, date, time, status, confidence) VALUES (?, ?, ?, ?, ?)',
      [student.id, today, now, 'Present', conf]
    );

    const [existing] = await pool.query(
      'SELECT date, time, status, confidence FROM attendance_logs WHERE student_id = ? AND date = ?',
      [student.id, today]
    );

    if (insertRes.affectedRows > 0) {
      await syncSqlSnapshot();
    }

    res.json({
      success: true,
      alreadyMarked: insertRes.affectedRows === 0,
      student,
      record: existing[0],
      message:
        insertRes.affectedRows === 0
          ? `Already marked today at ${existing[0]?.time}`
          : `Attendance marked for ${student.name}`,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/attendance/today', requireDb, async (req, res) => {
  try {
    const pool = getPool();
    const today = getLocalToday();
    const [rows] = await pool.query(
      `SELECT a.id, s.id AS student_id, s.name, s.roll, a.date, a.time, a.status, a.confidence
       FROM attendance_logs a
       JOIN students s ON a.student_id = s.id
       WHERE a.date = ?
       ORDER BY a.time DESC`,
      [today]
    );
    res.json({ success: true, today, records: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/attendance', requireDb, requireAuth, async (req, res) => {
  const month = req.query.month || getLocalToday().slice(0, 7);
  try {
    const pool = getPool();
    const [records] = await pool.query(
      `SELECT a.id, s.name, s.roll, a.date, a.time, a.status, a.confidence
       FROM attendance_logs a
       JOIN students s ON a.student_id = s.id
       WHERE DATE_FORMAT(a.date, '%Y-%m') = ?
       ORDER BY a.date DESC, a.time DESC, s.name ASC`,
      [month]
    );
    res.json({ success: true, month, records });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/reports/monthly', requireDb, requireAuth, async (req, res) => {
  const month = req.query.month || getLocalToday().slice(0, 7);
  const [yearStr, monStr] = month.split('-');
  const year = Number(yearStr);
  const mon = Number(monStr);
  const daysInMonth = new Date(year, mon, 0).getDate();

  try {
    const pool = getPool();
    const [rows] = await pool.query(
      `SELECT s.id, s.name, s.roll,
              COUNT(a.id) AS present_days
       FROM students s
       LEFT JOIN attendance_logs a
         ON s.id = a.student_id AND DATE_FORMAT(a.date, '%Y-%m') = ?
       GROUP BY s.id, s.name, s.roll
       ORDER BY s.name ASC`,
      [month]
    );

    const report = rows.map((r) => {
      const present = Number(r.present_days);
      const absent = Math.max(0, daysInMonth - present);
      const percentage = daysInMonth > 0 ? Number(((present / daysInMonth) * 100).toFixed(1)) : 0;
      const grade = percentage >= 75 ? 'Good' : percentage >= 50 ? 'Average' : 'Poor';
      return {
        id: r.id,
        name: r.name,
        roll: r.roll,
        present,
        absent,
        total: daysInMonth,
        percentage,
        grade,
      };
    });

    const summary = {
      good: report.filter((r) => r.percentage >= 75).length,
      average: report.filter((r) => r.percentage >= 50 && r.percentage < 75).length,
      poor: report.filter((r) => r.percentage < 50).length,
    };

    res.json({ success: true, month, days: daysInMonth, report, summary });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

initDatabase()
  .then(() => {
    dbReady = true;
    dbError = null;
    console.log(`MySQL connected & initialized (${process.env.MYSQL_DATABASE || 'ai_attendance'})`);
  })
  .catch((err) => {
    dbReady = false;
    dbError = err.message;
    console.warn(`MySQL not connected yet: ${err.message}`);
    console.warn('Update MYSQL_PASSWORD / MYSQL_USER in server/.env and restart.');
  });

app.listen(PORT, () => {
  console.log(`API server listening on http://localhost:${PORT}`);
});
