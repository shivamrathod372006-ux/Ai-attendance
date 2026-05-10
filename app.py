from flask import Flask, render_template, request, redirect, url_for, session, jsonify, Response
import sqlite3
import os
import cv2
import numpy as np
import base64
import pickle
from datetime import datetime, date
import calendar
from functools import wraps

app = Flask(__name__)
app.secret_key = 'attendance_secret_key_2024'

DB_PATH = 'attendance.db'
FACES_DIR = 'faces'
MODEL_PATH = 'face_model.pkl'

os.makedirs(FACES_DIR, exist_ok=True)

# ─── DB SETUP ──────────────────────────────────────────────────────────────────
def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS students (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        roll TEXT UNIQUE NOT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS attendance (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_id INTEGER,
        date TEXT,
        time TEXT,
        status TEXT DEFAULT "Present",
        FOREIGN KEY(student_id) REFERENCES students(id),
        UNIQUE(student_id, date)
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS admin (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE,
        password TEXT
    )''')
    # Default admin: admin / admin123
    c.execute("INSERT OR IGNORE INTO admin(username,password) VALUES('shivam','shivam123')")
    conn.commit()
    conn.close()

init_db()

# ─── FACE MODEL ────────────────────────────────────────────────────────────────
face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')

def load_model():
    if os.path.exists(MODEL_PATH):
        with open(MODEL_PATH, 'rb') as f:
            return pickle.load(f)
    return {'labels': [], 'ids': [], 'trained': False}

def save_model(data):
    with open(MODEL_PATH, 'wb') as f:
        pickle.dump(data, f)

def train_model():
    conn = get_db()
    students = conn.execute("SELECT id, name FROM students").fetchall()
    conn.close()
    faces, ids = [], []
    recognizer = cv2.face.LBPHFaceRecognizer_create()
    for s in students:
        face_path = os.path.join(FACES_DIR, str(s['id']))
        if os.path.exists(face_path):
            for img_file in os.listdir(face_path):
                img = cv2.imread(os.path.join(face_path, img_file), cv2.IMREAD_GRAYSCALE)
                if img is not None:
                    faces.append(img)
                    ids.append(s['id'])
    if faces:
        recognizer.train(faces, np.array(ids))
        recognizer.save('recognizer.yml')
        data = {'trained': True, 'ids': list(set(ids))}
        save_model(data)
        return True
    return False

def recognize_face(frame_b64):
    try:
        img_data = base64.b64decode(frame_b64.split(',')[1])
        nparr = np.frombuffer(img_data, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        faces = face_cascade.detectMultiScale(gray, 1.3, 5, minSize=(80,80))
        if len(faces) == 0:
            return None, "No face detected"
        if not os.path.exists('recognizer.yml'):
            return None, "Model not trained"
        recognizer = cv2.face.LBPHFaceRecognizer_create()
        recognizer.read('recognizer.yml')
        for (x,y,w,h) in faces:
            face_roi = gray[y:y+h, x:x+w]
            face_roi = cv2.resize(face_roi, (200, 200))
            label, confidence = recognizer.predict(face_roi)
            if confidence < 80:
                conn = get_db()
                student = conn.execute("SELECT * FROM students WHERE id=?", (label,)).fetchone()
                conn.close()
                if student:
                    return dict(student), f"Recognized: {student['name']} (confidence: {100-int(confidence)}%)"
        return None, "Face not recognized (try again or re-register)"
    except Exception as e:
        return None, f"Error: {str(e)}"

# ─── AUTH ──────────────────────────────────────────────────────────────────────
def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if 'admin' not in session:
            return redirect(url_for('login'))
        return f(*args, **kwargs)
    return decorated

# ─── ROUTES ───────────────────────────────────────────────────────────────────
@app.route('/')
def index():
    return render_template('index.html')

@app.route('/login', methods=['GET','POST'])
def login():
    error = None
    if request.method == 'POST':
        username = request.form['username']
        password = request.form['password']
        conn = get_db()
        admin = conn.execute("SELECT * FROM admin WHERE username=? AND password=?", (username, password)).fetchone()
        conn.close()
        if admin:
            session['admin'] = username
            return redirect(url_for('dashboard'))
        error = "Invalid credentials"
    return render_template('login.html', error=error)

@app.route('/logout')
def logout():
    session.pop('admin', None)
    return redirect(url_for('login'))

@app.route('/dashboard')
@login_required
def dashboard():
    conn = get_db()
    total_students = conn.execute("SELECT COUNT(*) as c FROM students").fetchone()['c']
    today = date.today().isoformat()
    today_present = conn.execute("SELECT COUNT(*) as c FROM attendance WHERE date=?", (today,)).fetchone()['c']
    students = conn.execute("SELECT s.*, a.date as attended FROM students s LEFT JOIN attendance a ON s.id=a.student_id AND a.date=? ORDER BY s.id DESC", (today,)).fetchall()
    conn.close()
    return render_template('dashboard.html', total_students=total_students, today_present=today_present, students=students, today=today)

@app.route('/add_student', methods=['GET','POST'])
@login_required
def add_student():
    if request.method == 'POST':
        name = request.form['name'].strip()
        roll = request.form['roll'].strip()
        faces_data = request.form.get('faces', '')
        if not name or not roll:
            return jsonify({'success': False, 'message': 'Name and Roll are required'})
        try:
            conn = get_db()
            conn.execute("INSERT INTO students(name,roll) VALUES(?,?)", (name, roll))
            student_id = conn.execute("SELECT id FROM students WHERE roll=?", (roll,)).fetchone()['id']
            conn.commit()
            conn.close()
            # Save face images
            if faces_data:
                face_dir = os.path.join(FACES_DIR, str(student_id))
                os.makedirs(face_dir, exist_ok=True)
                for i, fd in enumerate(faces_data.split('|')):
                    if fd:
                        try:
                            img_data = base64.b64decode(fd.split(',')[1])
                            nparr = np.frombuffer(img_data, np.uint8)
                            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
                            gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
                            f_detect = face_cascade.detectMultiScale(gray, 1.3, 5)
                            for (x,y,w,h) in f_detect:
                                face = cv2.resize(gray[y:y+h, x:x+w], (200,200))
                                cv2.imwrite(os.path.join(face_dir, f'face_{i}.jpg'), face)
                        except: pass
                train_model()
            return jsonify({'success': True, 'message': f'Student {name} added successfully!'})
        except sqlite3.IntegrityError:
            return jsonify({'success': False, 'message': 'Roll number already exists'})
    return render_template('add_student.html')

@app.route('/delete_student/<int:sid>', methods=['POST'])
@login_required
def delete_student(sid):
    conn = get_db()
    conn.execute("DELETE FROM attendance WHERE student_id=?", (sid,))
    conn.execute("DELETE FROM students WHERE id=?", (sid,))
    conn.commit()
    conn.close()
    face_dir = os.path.join(FACES_DIR, str(sid))
    if os.path.exists(face_dir):
        import shutil
        shutil.rmtree(face_dir)
    train_model()
    return redirect(url_for('dashboard'))

@app.route('/mark_attendance')
def mark_attendance():
    return render_template('mark_attendance.html')

@app.route('/api/recognize', methods=['POST'])
def api_recognize():
    data = request.json
    frame = data.get('frame', '')
    student, msg = recognize_face(frame)
    if student:
        today = date.today().isoformat()
        now = datetime.now().strftime('%H:%M:%S')
        conn = get_db()
        try:
            conn.execute("INSERT OR IGNORE INTO attendance(student_id,date,time) VALUES(?,?,?)",
                         (student['id'], today, now))
            conn.commit()
            already = conn.execute("SELECT COUNT(*) as c FROM attendance WHERE student_id=? AND date=?",
                                   (student['id'], today)).fetchone()['c']
        except: already = 1
        conn.close()
        return jsonify({'success': True, 'student': student, 'message': msg})
    return jsonify({'success': False, 'message': msg})

@app.route('/attendance')
@login_required
def attendance():
    conn = get_db()
    month = request.args.get('month', date.today().strftime('%Y-%m'))
    records = conn.execute('''
        SELECT s.name, s.roll, a.date, a.time, a.status
        FROM attendance a JOIN students s ON a.student_id=s.id
        WHERE strftime('%Y-%m', a.date)=?
        ORDER BY a.date DESC, s.name
    ''', (month,)).fetchall()
    conn.close()
    return render_template('attendance.html', records=records, month=month)

@app.route('/monthly_report')
@login_required
def monthly_report():
    month = request.args.get('month', date.today().strftime('%Y-%m'))
    year, mon = map(int, month.split('-'))
    days_in_month = calendar.monthrange(year, mon)[1]
    conn = get_db()
    students = conn.execute("SELECT * FROM students ORDER BY name").fetchall()
    report = []
    for s in students:
        present_days = conn.execute(
            "SELECT COUNT(*) as c FROM attendance WHERE student_id=? AND strftime('%Y-%m',date)=?",
            (s['id'], month)).fetchone()['c']
        pct = round((present_days / days_in_month) * 100, 1)
        report.append({
            'name': s['name'], 'roll': s['roll'],
            'present': present_days, 'absent': days_in_month - present_days,
            'total': days_in_month, 'percentage': pct
        })
    conn.close()
    return render_template('monthly_report.html', report=report, month=month, days=days_in_month)

if __name__ == '__main__':
    app.run(debug=True, port=5000)
