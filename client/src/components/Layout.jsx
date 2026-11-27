import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Camera,
  Database,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  Menu,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Layout() {
  const { admin, health, checkHealth, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const navItems = [
    { to: '/', label: 'Home', end: true },
    { to: '/mark-attendance', label: 'Face Kiosk', icon: Camera },
    ...(admin
      ? [
          { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/add-student', label: 'Enroll', icon: UserPlus },
          { to: '/records', label: 'Records', icon: Users },
          { to: '/monthly-report', label: 'Report', icon: FileBarChart2 },
        ]
      : []),
  ];

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/login');
  };

  const linkClass = ({ isActive }) =>
    `px-3.5 py-1.5 rounded-full text-sm font-medium transition ${
      isActive
        ? 'bg-slate-900 text-white'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
    }`;

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <span className="h-7 w-7 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-sm">
              <span className="h-2.5 w-2.5 rounded-full bg-white" />
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900">VisionAttend</span>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <button
              onClick={checkHealth}
              title="Click to re-check MySQL connection"
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                health.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-amber-50 border-amber-200 text-amber-700'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>{health.database || 'ai_attendance'}</span>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  health.ok ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
            </button>

            {admin ? (
              <div className="flex items-center gap-2 pl-1">
                <span className="text-xs font-semibold text-slate-700 px-2.5 py-1 rounded-full bg-slate-100">
                  {admin.username}
                </span>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-slate-200 hover:border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Logout
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="px-4 py-1.5 rounded-full border border-slate-900 text-slate-900 hover:bg-slate-900 hover:text-white text-xs font-semibold transition"
              >
                Admin Login
              </Link>
            )}
          </div>

          <button
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-xl border border-slate-200 text-slate-700"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-slate-100 bg-white px-4 py-4 space-y-2">
            <div className="flex flex-wrap gap-2">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={linkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <button
                onClick={checkHealth}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${
                  health.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-amber-50 border-amber-200 text-amber-700'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                MySQL: {health.ok ? 'Connected' : 'Pending'}
              </button>
              {admin ? (
                <button
                  onClick={handleLogout}
                  className="px-3.5 py-1.5 rounded-full border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  Logout ({admin.username})
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="px-4 py-1.5 rounded-full bg-slate-900 text-white text-xs font-semibold"
                >
                  Admin Login
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      {health.checked && !health.ok && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-8 pt-4">
          <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs sm:text-sm text-amber-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <strong className="font-semibold">MySQL connection pending:</strong> Set{' '}
              <code className="px-1.5 py-0.5 rounded bg-white border border-amber-200 text-amber-800">
                MYSQL_PASSWORD
              </code>{' '}
              in{' '}
              <code className="px-1.5 py-0.5 rounded bg-white border border-amber-200 text-amber-800">
                server/.env
              </code>{' '}
              and restart the server.
              {health.error ? ` (${health.error})` : ''}
            </div>
            <button
              onClick={checkHealth}
              className="shrink-0 px-3.5 py-1.5 rounded-full bg-amber-900 text-white text-xs font-semibold hover:bg-amber-800 transition cursor-pointer"
            >
              Retry Connection
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-10">
        <Outlet />
      </main>
    </div>
  );
}
