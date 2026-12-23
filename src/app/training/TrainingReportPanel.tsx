'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Calendar,
  Clock,
  Download,
  Loader2,
  Printer,
  Users,
  GraduationCap,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { formatDate } from '@/lib/formatDate';
import {
  REPORT_MONTH_NAMES,
  formatDhakaTime,
  formatDurationLabel,
  getCurrentDhakaYearMonth,
} from './catalog';

interface ReportByTitleItem {
  title: string;
  sessions: number;
  participants: number;
  uniqueParticipants: number;
  totalHours: number;
  manHours: number;
}

interface ReportMonthlyItem {
  monthIndex: number;
  month: number;
  monthName: string;
  sessions: number;
  participants: number;
  totalHours: number;
  manHours: number;
}

interface ReportSessionItem {
  id: string;
  title: string;
  description: string;
  date: string;
  endDate: string | null;
  durationHours: number;
  participants: number;
  pendingCount?: number;
  manHours: number;
  trainerName: string;
  location: string;
  status: string;
}

interface TrainingReportResponse {
  success: boolean;
  error?: string;
  mode: 'monthly' | 'yearly';
  year: number;
  month: number;
  status: string;
  periodLabel: string;
  summary: {
    totalSessions: number;
    totalParticipants: number;
    uniqueParticipants: number;
    totalHours: number;
    totalManHours: number;
  };
  byTitle: ReportByTitleItem[];
  monthlyBreakdown: ReportMonthlyItem[];
  sessions: ReportSessionItem[];
}

interface Props {
  availableYears?: number[];
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function TrainingReportPanel({ availableYears = [] }: Props) {
  const nowDhaka = useMemo(() => getCurrentDhakaYearMonth(), []);
  const [mode, setMode] = useState<'monthly' | 'yearly'>('monthly');
  const [year, setYear] = useState<number>(nowDhaka.year);
  const [month, setMonth] = useState<number>(nowDhaka.month);
  const [statusFilter, setStatusFilter] = useState<string>('ALL_ACTIVE');
  const [report, setReport] = useState<TrainingReportResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const yearOptions = useMemo(() => {
    const set = new Set<number>([
      nowDhaka.year - 2,
      nowDhaka.year - 1,
      nowDhaka.year,
      nowDhaka.year + 1,
      ...availableYears,
    ]);
    return Array.from(set).sort((a, b) => b - a);
  }, [availableYears, nowDhaka.year]);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        mode,
        year: String(year),
        month: String(month),
        status: statusFilter,
      });
      const res = await fetch(`/api/training/report?${qs.toString()}`, {
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Could not generate training report.');
        setReport(null);
      } else {
        setReport(data as TrainingReportResponse);
      }
    } catch (err: any) {
      setError(err?.message || 'Network error while loading report.');
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [mode, year, month, statusFilter]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleExportCsv = () => {
    if (!report) return;
    const lines: string[] = [];
    lines.push(`MEP Group - ${mode === 'monthly' ? 'Monthly' : 'Yearly'} Training Report`);
    lines.push(`Period,${escapeCsvCell(report.periodLabel)}`);
    lines.push(`Status Filter,${escapeCsvCell(report.status)}`);
    lines.push('');
    lines.push('Summary');
    lines.push(
      'Total Sessions,Total Participants,Unique Employees,Total Training Hours,Total Man-Hours'
    );
    lines.push(
      [
        report.summary.totalSessions,
        report.summary.totalParticipants,
        report.summary.uniqueParticipants,
        report.summary.totalHours,
        report.summary.totalManHours,
      ].join(',')
    );
    lines.push('');
    lines.push('Summary by Training Topic');
    lines.push('SL,Training Name,Sessions,Total Participants,Total Hours,Man-Hours');
    report.byTitle.forEach((row, idx) => {
      lines.push(
        [
          idx + 1,
          escapeCsvCell(row.title),
          row.sessions,
          row.participants,
          row.totalHours,
          row.manHours,
        ].join(',')
      );
    });

    if (mode === 'yearly') {
      lines.push('');
      lines.push('Month-by-Month Breakdown');
      lines.push('Month,Sessions,Total Participants,Total Hours,Man-Hours');
      report.monthlyBreakdown.forEach((m) => {
        lines.push(
          [
            escapeCsvCell(m.monthName),
            m.sessions,
            m.participants,
            m.totalHours,
            m.manHours,
          ].join(',')
        );
      });
    }

    lines.push('');
    lines.push('Detailed Training Sessions');
    lines.push(
      'Date,Training Title,Start Time,End Time,Duration (Hours),Participants,Man-Hours,Trainer,Location,Status'
    );
    report.sessions.forEach((s) => {
      lines.push(
        [
          escapeCsvCell(formatDate(s.date)),
          escapeCsvCell(s.title),
          escapeCsvCell(formatDhakaTime(s.date)),
          escapeCsvCell(s.endDate ? formatDhakaTime(s.endDate) : '-'),
          s.durationHours,
          s.participants,
          s.manHours,
          escapeCsvCell(s.trainerName || '-'),
          escapeCsvCell(s.location || '-'),
          escapeCsvCell(s.status),
        ].join(',')
      );
    });

    const blob = new Blob([`\uFEFF${lines.join('\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const fileTag =
      mode === 'monthly'
        ? `${REPORT_MONTH_NAMES[month - 1]}_${year}`
        : `Year_${year}`;
    a.download = `Training_Report_${fileTag}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div id="training-report-printable-container" className="space-y-6">
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @media print {
              @page {
                size: A4 portrait;
                margin: 12mm;
              }
              body * {
                visibility: hidden !important;
              }
              #training-report-printable-container,
              #training-report-printable-container * {
                visibility: visible !important;
              }
              #training-report-printable-container {
                position: absolute !important;
                left: 0 !important;
                top: 0 !important;
                width: 100% !important;
                background: #ffffff !important;
              }
              #training-report-printable-container .print\\:hidden {
                display: none !important;
                visibility: hidden !important;
              }
            }
          `,
        }}
      />

      {/* Filter & Actions Bar (hidden in print) */}
      <div className="print:hidden glass-card rounded-3xl p-5 border border-white/80 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Monthly / Yearly Toggle */}
          <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/80">
            <button
              type="button"
              onClick={() => setMode('monthly')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                mode === 'monthly'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Monthly Report
            </button>
            <button
              type="button"
              onClick={() => setMode('yearly')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                mode === 'yearly'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Yearly Report
            </button>
          </div>

          {mode === 'monthly' && (
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="text-xs font-bold px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-800 outline-none focus:border-blue-500"
            >
              {REPORT_MONTH_NAMES.map((name, idx) => (
                <option key={name} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>
          )}

          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="text-xs font-bold px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-800 outline-none focus:border-blue-500"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs font-bold px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-800 outline-none focus:border-blue-500"
          >
            <option value="ALL_ACTIVE">Active (Excl. Cancelled)</option>
            <option value="COMPLETED">Completed Only</option>
            <option value="SCHEDULED">Scheduled Only</option>
            <option value="ALL">All Statuses</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchReport}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!report || loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm transition"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!report || loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm transition"
          >
            <Printer size={14} />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Print-Only Official Report Letterhead */}
      <div className="hidden print:flex items-center justify-between border-b-2 border-slate-900 pb-3 mb-4">
        <div className="w-24">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="MEP Logo" className="h-12 object-contain" />
        </div>
        <div className="flex-1 text-center">
          <h2 className="text-lg font-extrabold uppercase text-slate-900">
            MEP Group — HR &amp; Admin
          </h2>
          <p className="text-sm font-bold text-slate-800">
            {mode === 'monthly' ? 'Monthly Training Report' : 'Yearly Training Report'} ({report?.periodLabel || `${year}`})
          </p>
        </div>
        <div className="w-24 text-right text-[10px] text-slate-600">
          Printed: {formatDate(new Date())}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
          <AlertCircle size={18} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !report ? (
        <div className="glass-card rounded-3xl p-12 text-center border border-white/80 flex flex-col items-center justify-center gap-3">
          <Loader2 size={28} className="animate-spin text-blue-600" />
          <span className="text-xs font-bold text-slate-500">
            Generating {mode === 'monthly' ? 'Monthly' : 'Yearly'} Training Report from database...
          </span>
        </div>
      ) : report ? (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 print:grid-cols-4 print:gap-2">
            <div className="glass-card rounded-2xl p-5 border border-white/80 shadow-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Total Sessions
                </span>
                <GraduationCap size={18} className="text-blue-600 print:hidden" />
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                {report.summary.totalSessions}
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-0.5">
                {report.periodLabel}
              </div>
            </div>

            <div className="glass-card rounded-2xl p-5 border border-white/80 shadow-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Total Participants
                </span>
                <Users size={18} className="text-indigo-600 print:hidden" />
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                {report.summary.totalParticipants}
              </div>
              <div className="text-[11px] text-indigo-700 font-semibold mt-0.5">
                {report.summary.uniqueParticipants} unique employees
              </div>
            </div>

            <div className="glass-card rounded-2xl p-5 border border-white/80 shadow-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Total Training Hours
                </span>
                <Clock size={18} className="text-emerald-600 print:hidden" />
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-emerald-700">
                {report.summary.totalHours} <span className="text-sm font-bold">hrs</span>
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-0.5">
                {formatDurationLabel(report.summary.totalHours)}
              </div>
            </div>

            <div className="glass-card rounded-2xl p-5 border border-white/80 shadow-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Total Man-Hours
                </span>
                <BarChart3 size={18} className="text-amber-600 print:hidden" />
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-amber-700">
                {report.summary.totalManHours} <span className="text-sm font-bold">hrs</span>
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-0.5">
                Participants × Duration
              </div>
            </div>
          </div>

          {/* Summary by Training Topic */}
          <div className="glass-table-container rounded-3xl border border-white/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200/70 bg-slate-50/80 flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <GraduationCap size={16} className="text-blue-600" />
                <span>Training Summary by Topic ({report.periodLabel})</span>
              </h3>
              <span className="text-[11px] font-bold text-slate-500">
                {report.byTitle.length} Topics
              </span>
            </div>

            {report.byTitle.length === 0 ? (
              <div className="p-10 text-center text-slate-400 text-xs font-medium">
                No training sessions found for {report.periodLabel}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50/90 border-b border-slate-200 text-slate-600 uppercase font-bold tracking-wider">
                    <tr>
                      <th className="p-3.5 text-center w-12">SL</th>
                      <th className="p-3.5">Training Name</th>
                      <th className="p-3.5 text-center">Sessions</th>
                      <th className="p-3.5 text-center">Participants</th>
                      <th className="p-3.5 text-center">Total Hours</th>
                      <th className="p-3.5 text-center">Man-Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white/60">
                    {report.byTitle.map((row, idx) => (
                      <tr key={row.title} className="hover:bg-blue-50/40">
                        <td className="p-3.5 text-center font-mono text-slate-500">{idx + 1}</td>
                        <td className="p-3.5 font-bold text-slate-900">{row.title}</td>
                        <td className="p-3.5 text-center font-bold text-slate-700">{row.sessions}</td>
                        <td className="p-3.5 text-center">
                          <span className="font-bold text-indigo-700">{row.participants}</span>
                          {row.uniqueParticipants !== row.participants && (
                            <span className="text-[10px] text-slate-400 block">
                              ({row.uniqueParticipants} unique)
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 text-center font-bold text-emerald-700">
                          {row.totalHours} hrs
                        </td>
                        <td className="p-3.5 text-center font-bold text-amber-700">
                          {row.manHours} hrs
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-100/90 border-t-2 border-slate-300 font-extrabold text-slate-900">
                    <tr>
                      <td className="p-3.5" />
                      <td className="p-3.5">Total ({report.periodLabel})</td>
                      <td className="p-3.5 text-center">{report.summary.totalSessions}</td>
                      <td className="p-3.5 text-center">{report.summary.totalParticipants}</td>
                      <td className="p-3.5 text-center">{report.summary.totalHours} hrs</td>
                      <td className="p-3.5 text-center">{report.summary.totalManHours} hrs</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>

          {/* Yearly Month-by-Month Breakdown */}
          {mode === 'yearly' && (
            <div className="glass-table-container rounded-3xl border border-white/80 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200/70 bg-slate-50/80 flex items-center justify-between">
                <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                  <Calendar size={16} className="text-indigo-600" />
                  <span>Month-by-Month Breakdown ({year})</span>
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50/90 border-b border-slate-200 text-slate-600 uppercase font-bold tracking-wider">
                    <tr>
                      <th className="p-3.5">Month</th>
                      <th className="p-3.5 text-center">Sessions</th>
                      <th className="p-3.5 text-center">Participants</th>
                      <th className="p-3.5 text-center">Total Hours</th>
                      <th className="p-3.5 text-center">Man-Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white/60">
                    {report.monthlyBreakdown.map((m) => (
                      <tr
                        key={m.month}
                        className={m.sessions > 0 ? 'bg-blue-50/25 hover:bg-blue-50/50' : 'text-slate-400'}
                      >
                        <td className="p-3 font-bold">{m.monthName}</td>
                        <td className="p-3 text-center font-semibold">{m.sessions}</td>
                        <td className="p-3 text-center font-semibold">{m.participants}</td>
                        <td className="p-3 text-center font-semibold">{m.totalHours} hrs</td>
                        <td className="p-3 text-center font-semibold">{m.manHours} hrs</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Detailed Session Log */}
          <div className="glass-table-container rounded-3xl border border-white/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200/70 bg-slate-50/80 flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <Clock size={16} className="text-emerald-600" />
                <span>Detailed Session Log ({report.sessions.length})</span>
              </h3>
            </div>

            {report.sessions.length === 0 ? (
              <div className="p-10 text-center text-slate-400 text-xs font-medium">
                No individual sessions recorded for {report.periodLabel}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
                  <thead className="bg-slate-50/90 border-b border-slate-200 text-slate-600 uppercase font-bold tracking-wider">
                    <tr>
                      <th className="p-3.5">Date</th>
                      <th className="p-3.5">Training Title</th>
                      <th className="p-3.5">Time (Start – End)</th>
                      <th className="p-3.5 text-center">Duration</th>
                      <th className="p-3.5 text-center">Participants</th>
                      <th className="p-3.5">Trainer</th>
                      <th className="p-3.5">Location</th>
                      <th className="p-3.5 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white/60">
                    {report.sessions.map((s) => (
                      <tr key={s.id} className="hover:bg-blue-50/40">
                        <td className="p-3.5 font-mono text-slate-700">{formatDate(s.date)}</td>
                        <td className="p-3.5 font-bold text-slate-900 whitespace-normal max-w-[260px]">
                          <Link
                            href={`/training/${s.id}`}
                            className="hover:text-blue-600 hover:underline print:no-underline print:text-slate-900"
                          >
                            {s.title}
                          </Link>
                        </td>
                        <td className="p-3.5 font-mono text-slate-600">
                          {formatDhakaTime(s.date)}
                          {s.endDate ? ` – ${formatDhakaTime(s.endDate)}` : ''}
                        </td>
                        <td className="p-3.5 text-center font-bold text-emerald-700">
                          {s.durationHours > 0 ? `${s.durationHours} hrs` : '—'}
                        </td>
                        <td className="p-3.5 text-center font-bold text-indigo-700">
                          <span>{s.participants}</span>
                          {typeof s.pendingCount === 'number' && s.pendingCount > 0 && (
                            <span className="block text-[10px] font-bold text-amber-700">
                              ({s.pendingCount} pending)
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 text-slate-700">{s.trainerName || '—'}</td>
                        <td className="p-3.5 text-slate-600">{s.location || '—'}</td>
                        <td className="p-3.5 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              s.status === 'COMPLETED'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : s.status === 'CANCELLED'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-blue-50 text-blue-800 border-blue-200'
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
