import { useCallback, useEffect, useState } from 'react';
import { Calendar, Download, Loader2 } from 'lucide-react';
import { apiRequest } from '../lib/api';

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export default function MonthlyReportPage() {
  const [month, setMonth] = useState(currentMonth());
  const [data, setData] = useState({ days: 30, report: [], summary: { good: 0, average: 0, poor: 0 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async (targetMonth) => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest(`/api/reports/monthly?month=${encodeURIComponent(targetMonth)}`);
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReport(month);
  }, [loadReport, month]);

  const exportCsv = () => {
    const header = 'Name,Roll,Present,Absent,Total Days,Percentage,Grade\n';
    const rows = data.report
      .map(
        (r) =>
          `"${r.name}","${r.roll}",${r.present},${r.absent},${r.total},${r.percentage}%,"${r.grade}"`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `monthly_report_${month}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Monthly Attendance Report
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Report for <span className="text-slate-800 font-semibold">{month}</span> — {data.days}{' '}
            days in month
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="pl-9 pr-3 py-2 rounded-full bg-white border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:border-slate-900"
            />
          </div>
          <button
            onClick={exportCsv}
            disabled={data.report.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-neutral-900 hover:bg-neutral-800 disabled:opacity-40 text-xs font-semibold text-white transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-100 bg-white shadow-[0_8px_25px_rgba(15,23,42,0.05)] p-5 pl-6 relative overflow-hidden">
          <div className="absolute left-0 top-4 bottom-4 w-1 rounded-r-full bg-emerald-500" />
          <p className="text-xs text-slate-500 font-medium">Good Standing (75%+)</p>
          <p className="text-2xl font-extrabold text-emerald-600 mt-1">{data.summary.good}</p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white shadow-[0_8px_25px_rgba(15,23,42,0.05)] p-5 pl-6 relative overflow-hidden">
          <div className="absolute left-0 top-4 bottom-4 w-1 rounded-r-full bg-orange-400" />
          <p className="text-xs text-slate-500 font-medium">Average (50–74%)</p>
          <p className="text-2xl font-extrabold text-orange-600 mt-1">{data.summary.average}</p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white shadow-[0_8px_25px_rgba(15,23,42,0.05)] p-5 pl-6 relative overflow-hidden">
          <div className="absolute left-0 top-4 bottom-4 w-1 rounded-r-full bg-rose-500" />
          <p className="text-xs text-slate-500 font-medium">Needs Attention (&lt;50%)</p>
          <p className="text-2xl font-extrabold text-rose-600 mt-1">{data.summary.poor}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.05)] overflow-hidden">
        {loading ? (
          <div className="p-10 flex items-center justify-center text-slate-500 text-sm gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Generating monthly analytics...
          </div>
        ) : data.report.length === 0 ? (
          <div className="p-10 text-center text-slate-500 text-sm">No students registered yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 text-xs uppercase text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3.5">#</th>
                  <th className="px-5 py-3.5">Student</th>
                  <th className="px-5 py-3.5">Roll No</th>
                  <th className="px-5 py-3.5">Present</th>
                  <th className="px-5 py-3.5">Absent</th>
                  <th className="px-5 py-3.5">Attendance %</th>
                  <th className="px-5 py-3.5">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.report.map((r, i) => {
                  const barColor =
                    r.percentage >= 75
                      ? 'bg-emerald-500'
                      : r.percentage >= 50
                      ? 'bg-orange-400'
                      : 'bg-rose-500';
                  const badgeClass =
                    r.percentage >= 75
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : r.percentage >= 50
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200';
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition">
                      <td className="px-5 py-3.5 text-slate-400 text-xs">{i + 1}</td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900">{r.name}</td>
                      <td className="px-5 py-3.5 text-slate-600 font-mono text-xs">{r.roll}</td>
                      <td className="px-5 py-3.5 text-emerald-600 font-semibold">{r.present}</td>
                      <td className="px-5 py-3.5 text-rose-600 font-semibold">{r.absent}</td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-24 h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full ${barColor}`}
                              style={{ width: `${Math.min(100, r.percentage)}%` }}
                            />
                          </div>
                          <span className="text-xs font-semibold text-slate-800">
                            {r.percentage}%
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${badgeClass}`}
                        >
                          {r.grade}
                        </span>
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
