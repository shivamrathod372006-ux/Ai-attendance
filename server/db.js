import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const dbConfig = {
  host: process.env.MYSQL_HOST || 'localhost',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'ai_attendance',
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
};

let pool = null;

export function getPool() {
  if (!pool) {
    pool = mysql.createPool(dbConfig);
  }
  return pool;
}

/**
 * Formats a JS value into a safe MySQL SQL literal.
 */
function sqlVal(value) {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') return String(value);
  if (value instanceof Date) {
    return `'${value.toISOString().slice(0, 19).replace('T', ' ')}'`;
  }
  const str = typeof value === 'string' ? value : JSON.stringify(value);
  return `'${str.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

/**
 * Writes the live MySQL contents of admins, students, and attendance_logs to server/sql/init.sql.
 */
export async function syncSqlSnapshot() {
  const pool = getPool();
  const sqlPath = path.resolve(__dirname, 'sql', 'init.sql');
  const [admins] = await pool.query('SELECT id, username, password_hash, created_at FROM admins ORDER BY id ASC');
  const [students] = await pool.query(
    'SELECT id, name, roll, created_at, face_descriptors, face_images FROM students ORDER BY id ASC'
  );
  const [logs] = await pool.query(
    'SELECT id, student_id, date, time, status, confidence FROM attendance_logs ORDER BY id ASC'
  );

  const lines = [
    `-- Live snapshot synced from MySQL database: ${dbConfig.database}`,
    `-- Updated at: ${new Date().toISOString()}`,
    '',
    `CREATE DATABASE IF NOT EXISTS ${dbConfig.database};`,
    `USE ${dbConfig.database};`,
    '',
    `CREATE TABLE IF NOT EXISTS admins (`,
    `  id INT AUTO_INCREMENT PRIMARY KEY,`,
    `  username VARCHAR(100) NOT NULL UNIQUE,`,
    `  password_hash VARCHAR(255) NOT NULL,`,
    `  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP`,
    `);`,
    '',
    `CREATE TABLE IF NOT EXISTS students (`,
    `  id INT AUTO_INCREMENT PRIMARY KEY,`,
    `  name VARCHAR(150) NOT NULL,`,
    `  roll VARCHAR(50) NOT NULL UNIQUE,`,
    `  face_descriptors JSON NULL,`,
    `  face_images JSON NULL,`,
    `  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP`,
    `);`,
    '',
    `CREATE TABLE IF NOT EXISTS attendance_logs (`,
    `  id INT AUTO_INCREMENT PRIMARY KEY,`,
    `  student_id INT NOT NULL,`,
    `  date DATE NOT NULL,`,
    `  time TIME NOT NULL,`,
    `  status VARCHAR(20) NOT NULL DEFAULT 'Present',`,
    `  confidence INT NULL,`,
    `  UNIQUE KEY uniq_student_date (student_id, date),`,
    `  CONSTRAINT fk_attendance_logs_student`,
    `    FOREIGN KEY (student_id) REFERENCES students(id)`,
    `    ON DELETE CASCADE`,
    `);`,
    '',
    `-- Admins (${admins.length})`,
  ];

  if (admins.length > 0) {
    lines.push('INSERT IGNORE INTO admins (id, username, password_hash, created_at) VALUES');
    lines.push(
      admins
        .map((a) => `  (${sqlVal(a.id)}, ${sqlVal(a.username)}, ${sqlVal(a.password_hash)}, ${sqlVal(a.created_at)})`)
        .join(',\n') + ';'
    );
  } else {
    lines.push('-- (no admin rows)');
  }

  lines.push('', `-- Students (${students.length})`);
  if (students.length > 0) {
    lines.push('INSERT IGNORE INTO students (id, name, roll, created_at, face_descriptors, face_images) VALUES');
    lines.push(
      students
        .map(
          (s) =>
            `  (${sqlVal(s.id)}, ${sqlVal(s.name)}, ${sqlVal(s.roll)}, ${sqlVal(s.created_at)}, ${sqlVal(
              s.face_descriptors
            )}, ${sqlVal(s.face_images)})`
        )
        .join(',\n') + ';'
    );
  } else {
    lines.push('-- (no student rows)');
  }

  lines.push('', `-- Attendance Logs (${logs.length})`);
  if (logs.length > 0) {
    lines.push('INSERT IGNORE INTO attendance_logs (id, student_id, date, time, status, confidence) VALUES');
    lines.push(
      logs
        .map(
          (l) =>
            `  (${sqlVal(l.id)}, ${sqlVal(l.student_id)}, ${sqlVal(l.date)}, ${sqlVal(l.time)}, ${sqlVal(
              l.status
            )}, ${sqlVal(l.confidence)})`
        )
        .join(',\n') + ';'
    );
  } else {
    lines.push('-- (no attendance rows)');
  }

  lines.push('');
  fs.mkdirSync(path.dirname(sqlPath), { recursive: true });
  fs.writeFileSync(sqlPath, lines.join('\n'), 'utf8');
}

/**
 * Ensures the target database, tables, and default admin accounts exist in MySQL.
 */
export async function initDatabase() {
  const { database, ...serverConfig } = dbConfig;
  const conn = await mysql.createConnection({
    ...serverConfig,
    multipleStatements: true,
  });

  try {
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\``);
    await conn.query(`USE \`${database}\``);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS admins (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(100) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS students (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(150) NOT NULL,
        roll VARCHAR(50) NOT NULL UNIQUE,
        face_descriptors JSON NULL,
        face_images JSON NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS attendance_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        student_id INT NOT NULL,
        date DATE NOT NULL,
        time TIME NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'Present',
        confidence INT NULL,
        UNIQUE KEY uniq_student_date (student_id, date),
        CONSTRAINT fk_attendance_logs_student
          FOREIGN KEY (student_id) REFERENCES students(id)
          ON DELETE CASCADE
      );
    `);

    const adminHash = await bcrypt.hash('admin123', 10);
    const shivamHash = await bcrypt.hash('shivam123', 10);

    await conn.query(
      'INSERT IGNORE INTO admins (id, username, password_hash) VALUES (?, ?, ?), (?, ?, ?)',
      [1, 'admin', adminHash, 21, 'shivam', shivamHash]
    );

    // Ensure uploads/faces directory exists
    const facesDir = path.resolve(__dirname, '..', 'faces');
    if (!fs.existsSync(facesDir)) {
      fs.mkdirSync(facesDir, { recursive: true });
    }
  } finally {
    await conn.end();
  }

  await syncSqlSnapshot();
}
