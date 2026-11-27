import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Check, Loader2, RotateCcw, UserPlus } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { detectFaceDescriptor, loadFaceModels } from '../lib/faceApi';

export default function AddStudentPage() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const navigate = useNavigate();

  const [cameraActive, setCameraActive] = useState(false);
  const [modelsReady, setModelsReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [samples, setSamples] = useState([]);
  const [name, setName] = useState('');
  const [roll, setRoll] = useState('');
  const [status, setStatus] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadFaceModels()
      .then(() => setModelsReady(true))
      .catch((err) => setFeedback({ ok: false, text: `Model error: ${err.message}` }));

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraActive(true);
      setStatus('Camera ready. Center the face and capture 5 samples.');
    } catch (err) {
      setStatus(`Cannot access camera: ${err.message}`);
    }
  };

  const captureSample = async () => {
    if (!videoRef.current || !cameraActive || !modelsReady || capturing) return;
    if (samples.length >= 5) return;

    setCapturing(true);
    setStatus('Analyzing face frame...');
    try {
      const detected = await detectFaceDescriptor(videoRef.current);
      if (!detected) {
        setStatus('No face detected in frame. Adjust lighting and face the camera.');
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = 200;
      canvas.height = 200;
      const ctx = canvas.getContext('2d');
      const { x, y, width, height } = detected.box;
      const pad = 20;
      ctx.drawImage(
        videoRef.current,
        Math.max(0, x - pad),
        Math.max(0, y - pad),
        width + pad * 2,
        height + pad * 2,
        0,
        0,
        200,
        200
      );
      const preview = canvas.toDataURL('image/jpeg', 0.8);

      const next = [...samples, { descriptor: detected.descriptor, preview }];
      setSamples(next);
      setStatus(
        next.length < 5
          ? `Captured ${next.length}/5 samples. Slightly tilt head for next sample.`
          : 'All 5 face samples captured. Enter details and register!'
      );
    } catch (err) {
      setStatus(`Capture error: ${err.message}`);
    } finally {
      setCapturing(false);
    }
  };

  const resetSamples = () => {
    setSamples([]);
    setStatus('Samples cleared.');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    if (!name.trim() || !roll.trim()) {
      setFeedback({ ok: false, text: 'Please enter both name and roll number.' });
      return;
    }
    if (samples.length < 3) {
      setFeedback({ ok: false, text: 'Please capture at least 3 valid face samples.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest('/api/students', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          roll: roll.trim(),
          descriptors: samples.map((s) => s.descriptor),
          images: [samples[0].preview],
        }),
      });
      setFeedback({ ok: true, text: res.message });
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
      setTimeout(() => navigate('/dashboard'), 1200);
    } catch (err) {
      setFeedback({ ok: false, text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Enroll New Student
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Capture 3–5 facial embeddings and save the student profile directly to MySQL.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.06)] p-5 pl-6 relative overflow-hidden space-y-4">
          <div className="absolute left-0 top-5 bottom-5 w-1 rounded-r-full bg-orange-400" />
          <div className="relative rounded-xl overflow-hidden bg-slate-100 border border-slate-200 aspect-video flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover -scale-x-100"
            />
            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500 gap-2">
                <Camera className="w-10 h-10 text-slate-400" />
                <span className="text-sm font-medium">Start camera to capture face samples</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={startCamera}
              disabled={cameraActive}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-neutral-900 hover:bg-neutral-800 disabled:opacity-40 text-white text-xs font-semibold transition cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              {cameraActive ? 'Camera Active' : 'Start Camera'}
            </button>

            <button
              type="button"
              onClick={captureSample}
              disabled={!cameraActive || !modelsReady || capturing || samples.length >= 5}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold transition cursor-pointer"
            >
              {capturing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              Capture Sample ({samples.length}/5)
            </button>

            <button
              type="button"
              onClick={resetSamples}
              disabled={samples.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-slate-300 hover:bg-slate-100 disabled:opacity-40 text-slate-700 text-xs font-semibold transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </button>
          </div>

          {samples.length > 0 && (
            <div className="flex flex-wrap gap-2.5 pt-1">
              {samples.map((s, idx) => (
                <img
                  key={idx}
                  src={s.preview}
                  alt={`Sample ${idx + 1}`}
                  className="w-16 h-16 rounded-xl object-cover border-2 border-emerald-500"
                />
              ))}
            </div>
          )}

          {status && <p className="text-xs text-slate-600 font-medium">{status}</p>}
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-slate-200/80 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.06)] p-6 pl-7 relative overflow-hidden space-y-5 h-fit"
        >
          <div className="absolute left-0 top-6 bottom-6 w-1 rounded-r-full bg-indigo-500" />
          <h3 className="font-bold text-slate-900 text-base">Student Details</h3>

          {feedback && (
            <div
              className={`rounded-xl px-4 py-3 text-xs border ${
                feedback.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Arjun Sharma"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-slate-900 transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Roll Number
            </label>
            <input
              type="text"
              value={roll}
              onChange={(e) => setRoll(e.target.value)}
              placeholder="e.g. CS2026001"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-slate-900 transition"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 text-white font-semibold text-sm shadow-lg shadow-slate-900/15 transition cursor-pointer"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
            {submitting ? 'Saving to MySQL...' : 'Register Student'}
          </button>
        </form>
      </div>
    </div>
  );
}
