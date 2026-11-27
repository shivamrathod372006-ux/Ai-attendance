import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { extractDescriptorFromImageUrl } from '../lib/faceApi';

export default function DashboardPage() {
  const [stats, setStats] = useState({
    totalStudents: 0,
    todayPresent: 0,
    todayAbsent: 0,
    today: '',
    students: [],
  });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/api/dashboard');
      setStats(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleDelete = async (student) => {
    if (!window.confirm(`Delete ${student.name} and all their attendance records?`)) return;
    try {
      await apiRequest(`/api/students/${student.id}`, { method: 'DELETE' });
      fetchDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  const pendingSyncStudents = stats.students.filter(
    (s) => !s.face_enrolled && Array.isArray(s.face_images) && s.face_images.length > 0
  );

  const handleSyncLegacyFaces = async () => {
    if (pendingSyncStudents.length === 0) return;
    setSyncing(true);
    setSyncMsg('Loading neural face models and extracting embeddings...');
    let syncedCount = 0;

    try {
      for (const s of pendingSyncStudents) {
        const descriptors = [];
        for (const imgUrl of s.face_images) {
          const desc = await extractDescriptorFromImageUrl(imgUrl);
          if (desc) descriptors.push(desc);
        }
        if (descriptors.length > 0) {
          await apiRequest(`/api/students/${s.id}/faces`, {
            method: 'PUT',
            body: JSON.stringify({ descriptors }),
          });
          syncedCount += 1;
        }
      }
      setSyncMsg(
        syncedCount > 0
          ? `Successfully synced face descriptors for ${syncedCount} migrated student(s) into MySQL.`
          : 'Could not extract faces from legacy thumbnails; please re-enroll via webcam.'
      );
      fetchDashboard();
    } catch (err) {
      setError(err.message);
    } finally {
      setSyncing(false);
    }
  };

  const filtered = stats.students.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return s.name.toLowerCase().includes(q) || s.roll.toLowerCase().includes(q);
  });

  const rate =
    stats.totalStudents > 0 ? Math.round((stats.todayPresent / stats.totalStudents) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Dashboard
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Live overview for{' '}
            <span className="text-slate-800 font-semibold">{stats.today || 'Today'}</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchDashboard}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-slate-200 hover:border-slate-300 text-xs font-semibold text-slate-700 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            to="/add-student"
            className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold shadow-sm transition"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Enroll Student
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {syncMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
          {syncMsg}
        </div>
      )}

      {pendingSyncStudents.length > 0 && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {pendingSyncStudents.length} migrated student(s) ready for face-model sync
              </p>
              <p className="text-xs text-slate-600">
                Extract 128-d face embeddings from migrated photos and store them in MySQL.
              </p>
            </div>
          </div>
          <button
            onClick={handleSyncLegacyFaces}
            disabled={syncing}
            className="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer"
          >
            {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            {syncing ? 'Syncing...' : 'Sync Legacy Faces'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-100 bg-white shadow-[0_8px_25px_rgba(15,23,42,0.05)] p-5 pl-6 relative overflow-hidden">
          <div className="absolute left-0 top-4 bottom-4 w-1 rounded-r-full bg-indigo-500" />
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Total Students</span>
            <Users className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">{stats.totalStudents}</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white shadow-[0_8px_25px_rgba(15,23,42,0.05)] p-5 pl-6 relative overflow-hidden">
          <div className="absolute left-0 top-4 bottom-4 w-1 rounded-r-full bg-emerald-500" />
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Present Today</span>
            <UserCheck className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-3xl font-extrabold text-emerald-600 mt-2">{stats.todayPresent}</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white shadow-[0_8px_25px_rgba(15,23,42,0.05)] p-5 pl-6 relative overflow-hidden">
          <div className="absolute left-0 top-4 bottom-4 w-1 rounded-r-full bg-orange-400" />
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Absent Today</span>
            <UserX className="w-4 h-4 text-orange-500" />
          </div>
          <p className="text-3xl font-extrabold text-orange-600 mt-2">{stats.todayAbsent}</p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white shadow-[0_8px_25px_rgba(15,23,42,0.05)] p-5 pl-6 relative overflow-hidden">
          <div className="absolute left-0 top-4 bottom-4 w-1 rounded-r-full bg-cyan-400" />
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Today&apos;s Rate</span>
            <CheckCircle2 className="w-4 h-4 text-cyan-500" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">{rate}%</p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.05)] overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h3 className="font-bold text-slate-900 text-base">Registered Students</h3>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or roll..."
              className="w-full pl-9 pr-3 py-2 rounded-full bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-slate-900 transition"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-10 flex items-center justify-center text-slate-500 text-sm gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading students from MySQL...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-slate-500 text-sm">
            No students found.{' '}
            <Link to="/add-student" className="text-indigo-600 font-semibold hover:underline">
              Enroll a student
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 text-xs uppercase text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3.5">Student</th>
                  <th className="px-5 py-3.5">Roll No</th>
                  <th className="px-5 py-3.5">Face Model</th>
                  <th className="px-5 py-3.5">Today</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => {
                  const thumb = s.face_images?.[0];
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 transition">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={s.name}
                              className="w-9 h-9 rounded-full object-cover border border-slate-200"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center text-xs font-bold text-indigo-700">
                              {s.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <span className="font-semibold text-slate-900">{s.name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 font-mono text-xs">{s.roll}</td>
                      <td className="px-5 py-3.5">
                        {s.face_enrolled ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                            Enrolled ({s.face_descriptors.length})
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                            Needs Sync
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        {s.attended ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Present {s.check_in_time ? `(${s.check_in_time})` : ''}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">
                            Absent
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => handleDelete(s)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-semibold transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
