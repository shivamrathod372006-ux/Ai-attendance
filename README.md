# 🎓 AI Attendance System

A face-recognition based attendance system built with Python, Flask, and OpenCV.

---

## 📦 SETUP (Windows)

### Step 1: Install Python packages
Open Command Prompt in the project folder and run:

```
pip install flask opencv-python opencv-contrib-python numpy
```

> ⚠️ IMPORTANT: You MUST install `opencv-contrib-python` (not just opencv-python)
> because the face recognizer (LBPH) is in the contrib package.

### Step 2: Run the app

```
python app.py
```

### Step 3: Open in browser

```
http://localhost:5000
```

---

## 🔐 Admin Login
- **Username:** admin
- **Password:** admin123

---

## 📁 Project Structure

```
attendance_system/
├── app.py                  ← Main Flask application
├── requirements.txt        ← Python dependencies
├── attendance.db           ← SQLite database (auto-created)
├── recognizer.yml          ← Trained face model (auto-created)
├── face_model.pkl          ← Model metadata (auto-created)
├── faces/                  ← Face images folder (auto-created)
│   └── {student_id}/
│       └── face_0.jpg ...
└── templates/
    ├── base.html
    ├── index.html
    ├── login.html
    ├── dashboard.html
    ├── add_student.html
    ├── mark_attendance.html
    ├── attendance.html
    └── monthly_report.html
```

---

## 🚀 Features
- 📸 Face detection & recognition (OpenCV LBPH)
- 👥 Add / Delete students with face capture
- ✅ One-click attendance marking via webcam
- 📊 Admin dashboard with live stats
- 📋 Attendance records with month filter
- 📈 Monthly report with attendance percentage & grade

---

## ⚠️ Tips
- Capture faces in **good lighting**
- Take **5 photos** with slightly different angles for better accuracy
- If recognition is poor, delete and re-register the student
- The system prevents **duplicate attendance** per day
