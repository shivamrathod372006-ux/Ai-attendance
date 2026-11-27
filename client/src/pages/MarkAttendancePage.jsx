import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Loader2, Scan, VideoOff, XCircle } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { buildFaceMatcher, detectFaceDescriptor, loadFaceModels } from '../lib/faceApi';

export default function MarkAttendancePage() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const autoTimerRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [modelsReady, setModelsReady] = useState(false);
  const [students, setStudents] = useState([]);
  const [matcher, setMatcher] = useState(null);
  const [autoScan, setAutoScan] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const [todayLog, setTodayLog] = useState([]);

  const loadData = useCallback(async () => {
    try {
      const [descRes, todayRes] = await Promise.all([
        apiRequest('/api/recognition/descriptors'),
        apiRequest('/api/attendance/today'),
      ]);
      const list = descRes.students || [];
      setStudents(list);
      setMatcher(buildFaceMatcher(list));
      setTodayLog(todayRes.records || []);
    } catch (err) {
      setResult({
        success: false,
        title: 'Database Unavailable',
        message: err.message,
      });
    }
  }, []);

  useEffect(() => {
    loadFaceModels()
      .then(() => setModelsReady(true))
      .catch((err) =>
        setResult({
          success: false,
          title: 'Model Load Error',
          message: err.message,
        })
      );
    loadData();

    return () => {
      if (autoTimerRef.current) clearInterval(autoTimerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [loadData]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
    } catch (err) {
      setResult({
        success: false,
        title: 'Camera Error',
        message: err.message,
      });
    }
  };

  const stopCamera = () => {
    setAutoScan(false);
    if (autoTimerRef.current) clearInterval(autoTimerRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx && canvasRef.current) {
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    setCameraActive(false);
  };

  const drawBox = (box, label, matched) => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!box) return;

    // Mirror the X coordinate to match the horizontally flipped (-scale-x-100) video feed
    const drawX = canvas.width - box.x - box.width;

    ctx.strokeStyle = matched ? '#10b981' : '#f43f5e';
    ctx.lineWidth = 3;
    ctx.strokeRect(drawX, box.y, box.width, box.height);

    ctx.fillStyle = matched ? 'rgba(16, 185, 129, 0.92)' : 'rgba(244, 63, 94, 0.92)';
    const textWidth = ctx.measureText(label).width + 20;
    ctx.fillRect(drawX, Math.max(0, box.y - 28), Math.max(textWidth, 120), 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px Inter, sans-serif';
    ctx.fillText(label, drawX + 8, Math.max(17, box.y - 10));
  };

  const scanFace = useCallback(async () => {
    if (!videoRef.current || !cameraActive || scanning || !modelsReady) return;

    setScanning(true);
    try {
      const detected = await detectFaceDescriptor(videoRef.current);
      if (!detected) {
        drawBox(null);
        setResult({
          success: false,
          title: 'No Face Detected',
          message: 'Center your face clearly in front of the camera.',
        });
        return;
      }

      if (!matcher) {
        drawBox(detected.box, 'No Enrolled Faces', false);
        setResult({
          success: false,
          title: 'No Enrolled Faces',
          message: 'Enroll or sync student faces in the Admin Dashboard first.',
        });
        return;
      }

      const bestMatch = matcher.findBestMatch(new Float32Array(detected.descriptor));
      if (bestMatch.label === 'unknown') {
        drawBox(detected.box, 'Unknown Face', false);
        setResult({
          success: false,
          title: 'Not Recognized',
          message: 'Face did not match any enrolled student.',
        });
        return;
      }

      const matchedStudent = students.find((s) => String(s.id) === bestMatch.label);
      const confidence = Math.max(50, Math.min(99, Math.round((1 - bestMatch.distance) * 100)));
      drawBox(detected.box, `${matchedStudent?.name || 'Matched'} (${confidence}%)`, true);

      const markRes = await apiRequest('/api/attendance/mark', {
        method: 'POST',
        body: JSON.stringify({
          studentId: Number(bestMatch.label),
          confidence,
        }),
      });

      setResult({
        success: true,
        title: markRes.student.name,
        roll: markRes.student.roll,
        confidence,
        alreadyMarked: markRes.alreadyMarked,
        message: markRes.message,
      });

      const todayRes = await apiRequest('/api/attendance/today');
      setTodayLog(todayRes.records || []);
    } catch (err) {
      setResult({
        success: false,
        title: 'Scan Failed',
        message: err.message,
      });
    } finally {
      setScanning(false);
    }
  }, [cameraActive, matcher, modelsReady, scanning, students]);

  useEffect(() => {
    if (autoTimerRef.current) clearInterval(autoTimerRef.current);
    if (autoScan && cameraActive) {
      autoTimerRef.current = setInterval(() => {
        scanFace();
      }, 2200);
    }
    return () => {
      if (autoTimerRef.current) clearInterval(autoTimerRef.current);
    };
  }, [autoScan, cameraActive, scanFace]);

  const enrolledCount = students.filter((s) => s.face_enrolled).length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Face Attendance Kiosk
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          {modelsReady
            ? `Recognition ready • ${enrolledCount} enrolled student(s)`
            : 'Loading facial recognition models...'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.06)] p-5 pl-6 relative overflow-hidden space-y-4">
          <div className="absolute left-0 top-5 bottom-5 w-1 rounded-r-full bg-cyan-400" />
          <div className="relative rounded-xl overflow-hidden bg-slate-950 border border-slate-200 aspect-video flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover -scale-x-100"
            />
            <canvas
              ref={canvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none object-cover"
            />
            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 gap-2 bg-slate-100">
                <Camera className="w-10 h-10 text-slate-400" />
                <span className="text-sm font-medium text-slate-600">Camera is off</span>
              </div>
            )}
            <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-white/90 backdrop-blur-sm border border-slate-200 text-xs font-semibold text-slate-800 flex items-center gap-2 shadow-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  cameraActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                }`}
              />
              {scanning ? 'Scanning...' : cameraActive ? 'Camera Live' : 'Standby'}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!cameraActive ? (
              <button
                onClick={startCamera}
                className="flex-1 min-w-36 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white font-semibold text-sm transition cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                Start Camera
              </button>
            ) : (
              <button
                onClick={stopCamera}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold text-sm transition cursor-pointer"
              >
                <VideoOff className="w-4 h-4" />
                Stop
              </button>
            )}

            <button
              onClick={scanFace}
              disabled={!cameraActive || !modelsReady || scanning}
              className="flex-1 min-w-36 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-semibold text-sm transition cursor-pointer"
            >
              {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Scan className="w-4 h-4" />}
              Scan Face
            </button>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-full cursor-pointer">
              <input
                type="checkbox"
                checked={autoScan}
                disabled={!cameraActive}
                onChange={(e) => setAutoScan(e.target.checked)}
                className="accent-slate-900"
              />
              Auto-scan (2.2s)
            </label>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div
            className={`rounded-2xl border p-6 text-center shadow-[0_10px_30px_rgba(15,23,42,0.05)] transition-all ${
              !result
                ? 'border-slate-200/80 bg-white'
                : result.success
                ? 'border-emerald-200 bg-emerald-50/70'
                : 'border-rose-200 bg-rose-50/70'
            }`}
          >
            {!result ? (
              <div className="py-6 space-y-2">
                <Scan className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">Ready to recognize</p>
                <p className="text-xs text-slate-400">Start camera and click Scan Face</p>
              </div>
            ) : result.success ? (
              <div className="py-2 space-y-2">
                <CheckCircle2 className="w-11 h-11 text-emerald-600 mx-auto" />
                <h3 className="text-xl font-bold text-slate-900">{result.title}</h3>
                <p className="text-xs text-emerald-700 font-medium">
                  Roll #{result.roll} • Confidence {result.confidence}%
                </p>
                <span className="inline-block mt-1 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                  {result.alreadyMarked ? 'Already Marked Today' : 'Attendance Marked'}
                </span>
              </div>
            ) : (
              <div className="py-2 space-y-2">
                <XCircle className="w-11 h-11 text-rose-500 mx-auto" />
                <h3 className="text-lg font-bold text-rose-900">{result.title}</h3>
                <p className="text-xs text-rose-700">{result.message}</p>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.06)] p-5 pl-6 relative overflow-hidden">
            <div className="absolute left-0 top-5 bottom-5 w-1 rounded-r-full bg-violet-500" />
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-sm text-slate-900">Today&apos;s Check-Ins</h3>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {todayLog.length}
              </span>
            </div>

            {todayLog.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No check-ins recorded today.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {todayLog.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{item.name}</p>
                      <p className="text-slate-500">Roll: {item.roll}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-emerald-600 font-semibold">{item.time}</span>
                      {item.confidence != null && (
                        <p className="text-[11px] text-slate-400">{item.confidence}% match</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
