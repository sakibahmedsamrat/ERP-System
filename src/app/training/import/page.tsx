'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Download,
  FileSpreadsheet,
  Loader2,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Sparkles,
  BarChart3,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { TRAINING_CATALOG, findCatalogItemByTitle } from '../catalog';

interface ImportResult {
  success: boolean;
  importedCount: number;
  skippedCount: number;
  pendingIdsSavedCount?: number;
  errors: string[];
  unmatchedWorkerIds: string[];
  unmatchedTrainerIds?: string[];
  error?: string;
}

function getPreviewVal(row: Record<string, any>, aliases: string[]): string {
  const keys = Object.keys(row || {});
  for (const alias of aliases) {
    const target = alias.toLowerCase().replace(/[^a-z0-9]/g, '');
    const matched = keys.find(
      (k) => k.toLowerCase().replace(/[^a-z0-9]/g, '') === target
    );
    if (matched && row[matched] !== undefined && row[matched] !== null) {
      return String(row[matched]).trim();
    }
  }
  return '';
}

export default function UploadTrainingPage() {
  const [file, setFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<Record<string, any>[]>([]);
  const [parsing, setParsing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [showCatalogRef, setShowCatalogRef] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    setFile(selected);
    setResult(null);
    setParseError(null);
    setParsedRows([]);
    setParsing(true);

    try {
      const Papa = (await import('papaparse')).default;
      Papa.parse(selected, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const rows = Array.isArray(results.data)
            ? (results.data as Record<string, any>[]).filter((r) =>
                Object.values(r || {}).some((v) => String(v ?? '').trim().length > 0)
              )
            : [];
          if (rows.length === 0) {
            setParseError('The selected CSV file is empty or has no valid rows.');
          } else {
            setParsedRows(rows);
          }
          setParsing(false);
        },
        error: (err: any) => {
          setParseError('Failed to parse CSV file: ' + (err?.message || 'Unknown error'));
          setParsing(false);
        },
      });
    } catch (err: any) {
      setParseError('Could not read file: ' + (err?.message || 'Unknown error'));
      setParsing(false);
    }
  };

  const handleUpload = async () => {
    if (parsedRows.length === 0) return;
    setUploading(true);
    setResult(null);
    setParseError(null);

    try {
      const res = await fetch('/api/training/import', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: parsedRows }),
      });

      const data = await res.json().catch(() => null);
      if (!data || typeof data !== 'object') {
        setResult({
          success: false,
          importedCount: 0,
          skippedCount: parsedRows.length,
          errors: [
            res.status === 401
              ? 'Session expired. Please log in again.'
              : `Upload failed (HTTP ${res.status}).`,
          ],
          unmatchedWorkerIds: [],
          error: 'Upload failed.',
        });
      } else {
        setResult({
          success: Boolean(data.success),
          importedCount: Number(data.importedCount) || 0,
          skippedCount: Number(data.skippedCount) || 0,
          pendingIdsSavedCount: Number(data.pendingIdsSavedCount) || 0,
          errors: Array.isArray(data.errors) ? data.errors : [],
          unmatchedWorkerIds: Array.isArray(data.unmatchedWorkerIds)
            ? data.unmatchedWorkerIds
            : [],
          unmatchedTrainerIds: Array.isArray(data.unmatchedTrainerIds)
            ? data.unmatchedTrainerIds
            : [],
          error: data.error,
        });
      }
    } catch (err: any) {
      setResult({
        success: false,
        importedCount: 0,
        skippedCount: parsedRows.length,
        errors: [err?.message || 'Network error during upload.'],
        unmatchedWorkerIds: [],
        error: 'Network error.',
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="p-4 sm:p-8 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/training"
            className="inline-flex items-center gap-1.5 text-blue-600 hover:text-blue-800 font-semibold text-xs transition mb-2"
          >
            <ArrowLeft size={14} /> Back to Training
          </Link>
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 uppercase tracking-wider mb-1">
            <Sparkles size={13} />
            <span>Bulk CSV Importer</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Upload Training (CSV)
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm mt-0.5">
            Download the CSV template, fill in training sessions (Start/End time &amp; participant IDs), and upload to auto-create records
          </p>
        </div>
      </div>

      {/* Step 1: Template Download Card */}
      <div className="glass-card rounded-3xl p-6 sm:p-7 shadow-sm border border-white/70 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="p-3.5 bg-gradient-to-tr from-emerald-500 to-teal-600 text-white rounded-2xl shadow-md shadow-emerald-600/20 shrink-0">
              <FileSpreadsheet size={26} />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-slate-900">
                1. Download Training CSV Template
              </h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed max-w-xl">
                Columns:{' '}
                <span className="font-mono text-slate-700 bg-white/80 px-1.5 py-0.5 rounded border border-slate-200">
                  Training Title, Date, Start Time, End Time, Location, Trainer ID, Participant IDs, Status, Description
                </span>
              </p>
              <p className="text-[11px] text-emerald-700 font-semibold mt-1.5">
                Tip: Leave <strong>Description</strong> blank for any fixed training title — official topics &amp; objectives will auto-fill automatically. Times use Asia/Dhaka (UTC+6).
              </p>
            </div>
          </div>

          <a
            href="/api/training/template"
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl font-bold text-xs transition shadow-sm flex items-center gap-2 shrink-0"
          >
            <Download size={15} />
            <span>Download CSV Template</span>
          </a>
        </div>

        {/* Collapsible Fixed Catalog Names */}
        <div className="pt-3 border-t border-slate-200/60">
          <button
            type="button"
            onClick={() => setShowCatalogRef((prev) => !prev)}
            className="text-xs font-bold text-blue-700 hover:text-blue-900 inline-flex items-center gap-1.5"
          >
            {showCatalogRef ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            <span>
              {showCatalogRef ? 'Hide' : 'View'} Fixed Training Titles (Auto-Fill Reference)
            </span>
          </button>

          {showCatalogRef && (
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
              {TRAINING_CATALOG.map((item, idx) => (
                <div
                  key={item.title}
                  className="bg-white/75 border border-slate-200/70 rounded-xl p-2.5"
                >
                  <div className="font-bold text-slate-900">
                    {idx + 1}. {item.title}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                    {item.description}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Step 2: Upload & Parse Card */}
      <div className="glass-card rounded-3xl p-6 sm:p-8 shadow-sm border border-white/70 space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-base text-slate-900">
            2. Upload Filled CSV File
          </h3>
          {parsedRows.length > 0 && (
            <span className="text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1 rounded-full">
              {parsedRows.length} row(s) ready
            </span>
          )}
        </div>

        <div className="border-2 border-dashed border-slate-200/90 hover:border-emerald-500/60 rounded-2xl p-8 sm:p-10 text-center bg-white/40 hover:bg-white/60 transition-all flex flex-col items-center justify-center group cursor-pointer relative">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
            {parsing ? (
              <Loader2 size={28} className="animate-spin" />
            ) : (
              <UploadCloud size={28} />
            )}
          </div>
          <span className="font-bold text-sm text-slate-800 mb-1">
            {file ? 'Click to choose a different CSV file' : 'Click or Drag CSV File Here'}
          </span>
          <span className="text-xs text-slate-400">
            Supported format: .csv (max 500 sessions per upload)
          </span>

          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
          />

          {file && (
            <div className="mt-4 px-3.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 font-bold text-xs border border-emerald-200/80 shadow-xs">
              {file.name} ({(file.size / 1024).toFixed(1)} KB)
            </div>
          )}
        </div>

        {parseError && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
            <AlertCircle size={18} className="shrink-0" />
            <span>{parseError}</span>
          </div>
        )}

        {/* Live Preview Table */}
        {parsedRows.length > 0 && (
          <div className="space-y-3">
            <div className="text-xs font-bold text-slate-700">
              Preview (showing first {Math.min(10, parsedRows.length)} of {parsedRows.length} rows)
            </div>
            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white/80">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-bold">
                  <tr>
                    <th className="p-3">#</th>
                    <th className="p-3">Training Title</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Start – End</th>
                    <th className="p-3">Participants</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Topics</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsedRows.slice(0, 10).map((row, i) => {
                    const title = getPreviewVal(row, ['Training Title', 'Title', 'Training Name', 'Name']);
                    const date = getPreviewVal(row, ['Date', 'Training Date', 'Start Date']);
                    const startT = getPreviewVal(row, ['Start Time', 'Start']);
                    const endT = getPreviewVal(row, ['End Time', 'End']);
                    const parts = getPreviewVal(row, ['Participant IDs', 'Participants', 'Employee IDs', 'Worker IDs']);
                    const status = getPreviewVal(row, ['Status']) || 'SCHEDULED';
                    const desc = getPreviewVal(row, ['Description', 'Description & Objectives', 'Topics']);
                    const catalogHit = findCatalogItemByTitle(title);

                    return (
                      <tr key={i} className="hover:bg-slate-50/70">
                        <td className="p-3 font-mono text-slate-400">{i + 1}</td>
                        <td className="p-3 font-bold text-slate-900">{title || <span className="text-rose-500">Missing</span>}</td>
                        <td className="p-3 font-mono text-slate-700 whitespace-nowrap">{date || '—'}</td>
                        <td className="p-3 font-mono text-slate-600 whitespace-nowrap">
                          {startT || '09:00'}{endT ? ` – ${endT}` : ''}
                        </td>
                        <td className="p-3 text-slate-600">{parts || '—'}</td>
                        <td className="p-3 font-semibold uppercase text-[10px]">{status}</td>
                        <td className="p-3">
                          {desc ? (
                            <span className="text-slate-600">Custom</span>
                          ) : catalogHit ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px]">
                              Auto-fill
                            </span>
                          ) : (
                            <span className="text-slate-400">Blank</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <button
              type="button"
              onClick={handleUpload}
              disabled={uploading}
              className="w-full py-3 px-6 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 text-white font-bold text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition"
            >
              {uploading ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  <span>Importing {parsedRows.length} training session(s)...</span>
                </>
              ) : (
                <>
                  <UploadCloud size={17} />
                  <span>Upload &amp; Import {parsedRows.length} Training Session(s)</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Result Summary */}
        {result && (
          <div
            className={`rounded-2xl p-5 border space-y-3 ${
              result.success
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-rose-50 border-rose-200 text-rose-950'
            }`}
          >
            <div className="flex items-start gap-3">
              {result.success ? (
                <CheckCircle2 size={20} className="text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle size={20} className="text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0 space-y-1">
                <h4 className="font-extrabold text-sm">
                  {result.success
                    ? `Successfully imported ${result.importedCount} training session(s)!`
                    : result.error || 'Import failed'}
                </h4>
                {result.skippedCount > 0 && (
                  <p className="text-xs opacity-85">
                    Skipped {result.skippedCount} row(s).
                  </p>
                )}
              </div>
            </div>

            {result.unmatchedWorkerIds.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>
                    {result.unmatchedWorkerIds.length} Employee ID(s) not in ERP yet — saved &amp; counted as Pending IDs:
                  </strong>{' '}
                  <span className="font-mono">{result.unmatchedWorkerIds.join(', ')}</span>
                  <div className="mt-1 text-[11px] text-amber-800">
                    Once these employees are added to the ERP, refresh the Training page or report to auto-link their full details (name, designation &amp; department).
                  </div>
                </div>
              </div>
            )}

            {result.unmatchedTrainerIds && result.unmatchedTrainerIds.length > 0 && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-xs flex items-start gap-2">
                <AlertCircle size={15} className="text-slate-500 shrink-0 mt-0.5" />
                <div>
                  <strong>Trainer ID(s) not found in ERP (left blank):</strong>{' '}
                  <span className="font-mono">{result.unmatchedTrainerIds.join(', ')}</span>
                </div>
              </div>
            )}

            {result.errors.length > 0 && (
              <ul className="list-disc pl-5 space-y-1 text-xs text-rose-800 max-h-40 overflow-y-auto">
                {result.errors.slice(0, 20).map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            )}

            {result.success && (
              <div className="flex flex-wrap gap-2 pt-2">
                <Link
                  href="/training"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
                >
                  View Training Programs
                </Link>
                <Link
                  href="/training?tab=report"
                  className="px-4 py-2 rounded-xl bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 transition"
                >
                  <BarChart3 size={14} /> Open Monthly &amp; Yearly Report
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
