import { Link } from 'react-router-dom';
import { BarChart3, Camera, CheckCircle2, Clock, Database, ScanFace, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function HomePage() {
  const { admin, health } = useAuth();

  return (
    <div className="relative overflow-hidden">
      <div className="dot-pattern absolute left-0 top-16 w-24 h-48 opacity-40 pointer-events-none" />

      <section className="relative grid grid-cols-1 lg:grid-cols-12 gap-12 items-center py-6 sm:py-12">
        <div className="lg:col-span-5 space-y-6 z-10">
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-900 leading-[1.05]">
            Mark attendance
            <br />
            effortlessly
          </h1>

          <p className="text-slate-500 text-base sm:text-lg leading-relaxed max-w-md">
            VisionAttend is a smart face-recognition attendance assistant connected directly to your{' '}
            <span className="text-slate-800 font-medium">{health.database || 'ai_attendance'}</span>{' '}
            MySQL database.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to="/mark-attendance"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white font-semibold text-sm shadow-lg shadow-slate-900/15 transition"
            >
              Get Started Now
            </Link>

            <Link
              to={admin ? '/dashboard' : '/login'}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-slate-300 hover:border-slate-900 text-slate-700 hover:text-slate-900 font-semibold text-sm transition"
            >
              {admin ? 'Open Dashboard' : 'Admin Login'}
            </Link>
          </div>
        </div>

        <div className="lg:col-span-7 relative min-h-[420px] flex items-center justify-center">
          <div className="absolute right-6 top-6 w-80 h-80 rounded-full bg-gradient-to-tr from-cyan-100/80 via-sky-50 to-violet-100/80 blur-2xl pointer-events-none" />
          <div className="dot-pattern absolute left-10 bottom-10 w-36 h-36 opacity-50 pointer-events-none" />

          <svg
            className="hidden sm:block absolute left-12 top-6 w-36 h-28 text-slate-400 pointer-events-none z-0"
            viewBox="0 0 180 120"
            fill="none"
          >
            <path
              d="M12 95 C 40 15, 115 20, 95 65 C 82 90, 52 72, 72 44 C 92 18, 138 24, 165 38"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M158 31 L167 39 L157 44"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          <div className="relative w-full max-w-xl grid grid-cols-1 sm:grid-cols-2 gap-4 z-10">
            <div className="sm:translate-y-6 rounded-2xl bg-white border border-slate-100 shadow-[0_14px_40px_rgba(15,23,42,0.08)] p-4 pl-5 relative overflow-hidden">
              <div className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full bg-cyan-400" />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-900">Face Scan Verified</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Live Webcam Recognition</p>
                </div>
                <span className="p-1.5 rounded-lg bg-cyan-50 text-cyan-600">
                  <ScanFace className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-3 rounded-xl bg-slate-50 border border-slate-100 p-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span className="text-xs font-semibold text-slate-800">Present Marked</span>
                </div>
                <span className="text-[11px] font-semibold text-cyan-600">98% match</span>
              </div>
              <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                <Clock className="w-3 h-3" />
                <span>Auto-deduplicated daily</span>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-100 shadow-[0_14px_40px_rgba(15,23,42,0.08)] p-4 pl-5 relative overflow-hidden">
              <div className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full bg-orange-400" />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-900">Student Enrollment</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">5-angle neural capture</p>
                </div>
                <span className="p-1.5 rounded-lg bg-orange-50 text-orange-500">
                  <Camera className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-3 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">128-d Face Embedding</span>
                  <span className="font-semibold text-slate-800">Ready</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full w-4/5 rounded-full bg-orange-400" />
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-100 shadow-[0_14px_40px_rgba(15,23,42,0.08)] p-4 pl-5 relative overflow-hidden">
              <div className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full bg-indigo-500" />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-900">MySQL Connected</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Schema: {health.database || 'ai_attendance'}
                  </p>
                </div>
                <span className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
                  <Database className="w-4 h-4" />
                </span>
              </div>
              <p className="mt-3 text-[11px] text-slate-500 leading-relaxed">
                Students, check-in timestamps, and facial vectors synced cleanly in real time.
              </p>
            </div>

            <div className="sm:-translate-y-4 rounded-2xl bg-white border border-slate-100 shadow-[0_14px_40px_rgba(15,23,42,0.08)] p-4 pl-5 relative overflow-hidden">
              <div className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full bg-violet-500" />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-900">Monthly Analytics</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Attendance % & CSV export</p>
                </div>
                <span className="p-1.5 rounded-lg bg-violet-50 text-violet-600">
                  <BarChart3 className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                  75%+ Good
                </span>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-medium">
                  CSV Ready
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-10 pt-8 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-2xl bg-slate-50/70 border border-slate-100 p-5 flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-800 shadow-xs">
            <ScanFace className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900">Instant Kiosk Mode</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Launch the webcam scanner with live bounding-box tracking and auto-scan.
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-50/70 border border-slate-100 p-5 flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-800 shadow-xs">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900">MySQL Persistence</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Backed by Express and MySQL tables for students, admins, and daily logs.
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-50/70 border border-slate-100 p-5 flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-800 shadow-xs">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900">Role-Protected Admin</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Manage enrollments, inspect daily records, and download monthly reports.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
