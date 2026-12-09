'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback, useTransition } from 'react';
import Link from 'next/link';
import {
  Search,
  Printer,
  Wallet,
  ArrowLeft,
  Loader2,
  Sparkles,
  Save,
  Copy,
  Plus,
  X,
  AlertCircle,
  CheckCircle2,
  Eye,
  FileText,
} from 'lucide-react';
import {
  UnpaidSalaryData,
  computeUnpaidSalaryTotal,
  createInitialUnpaidSalaryData,
  normalizeUnpaidSalaryData,
} from './types';
import {
  saveUnpaidSalary,
  getSavedUnpaidSalaries,
  getUnpaidSalaryById,
  updateUnpaidSalaryStatus,
  deleteUnpaidSalary,
} from './actions';
import { UnpaidSalaryTable } from './components/UnpaidSalaryTable';
import { UnpaidSalaryForm } from './components/UnpaidSalaryForm';
import { UnpaidSalaryPreview } from './components/UnpaidSalaryPreview';

export interface UnpaidSalaryClientProps {
  initialRecordId?: string;
  initialRecords?: any[];
  isExplicitNew?: boolean;
}

export default function UnpaidSalaryClient({
  initialRecordId,
  initialRecords = [],
  isExplicitNew = false,
}: UnpaidSalaryClientProps = {}) {
  const [, startTransition] = useTransition();

  const [formData, setFormData] = useState<UnpaidSalaryData>(() =>
    createInitialUnpaidSalaryData()
  );

  // List vs Generator workspace
  const [mainView, setMainView] = useState<'list' | 'generator'>(() => {
    if (initialRecordId || isExplicitNew) return 'generator';
    return 'list';
  });
  const [viewMode, setViewMode] = useState<'split' | 'form' | 'preview'>('split');

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setViewMode('form');
    }
  }, []);

  // Saved records state
  const [savedRecords, setSavedRecords] = useState<any[]>(initialRecords || []);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(initialRecordId || null);
  const [activeRefNo, setActiveRefNo] = useState<string | null>(null);
  const [loadingRecordId, setLoadingRecordId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'PAID'>('ALL');
  const [tableSearchQuery, setTableSearchQuery] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Employee quick search autocomplete
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [selectedWorker, setSelectedWorker] = useState<any | null>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchCacheRef = useRef<Map<string, any[]>>(new Map());
  const sheetRef = useRef<HTMLDivElement>(null);

  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'info') => {
      setToast({ message, type });
      setTimeout(() => setToast(null), 4000);
    },
    []
  );

  // Click outside employee autocomplete
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Load initialRecordId if provided via query param
  useEffect(() => {
    if (!initialRecordId) return;
    let active = true;
    (async () => {
      setLoadingRecordId(initialRecordId);
      const res = await getUnpaidSalaryById(initialRecordId);
      if (!active) return;
      if (res.success && res.record) {
        setFormData(normalizeUnpaidSalaryData(res.record.data));
        setActiveRecordId(res.record.id);
        setActiveRefNo(res.record.refNo);
        setSelectedWorker(res.record.worker || null);
      }
      setLoadingRecordId(null);
    })();
    return () => {
      active = false;
    };
  }, [initialRecordId]);

  // Debounced employee search against /api/workers/search with local cache, AbortController & 8s timeout
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      setIsSearching(false);
      setShowSearchDropdown(false);
      return;
    }

    const cacheKey = q.toLowerCase();
    const cached = searchCacheRef.current.get(cacheKey);
    if (cached) {
      setSearchResults(cached);
      setIsSearching(false);
      setShowSearchDropdown(true);
      setHighlightedIndex(0);
      return;
    }

    let superseded = false;
    const controller = new AbortController();
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const timer = setTimeout(async () => {
      setIsSearching(true);
      timeoutId = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(`/api/workers/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('Search request failed');
        const data = await res.json();
        if (!superseded) {
          const results = Array.isArray(data.workers) ? data.workers : [];
          searchCacheRef.current.set(cacheKey, results);
          setSearchResults(results);
          setShowSearchDropdown(true);
          setHighlightedIndex(0);
        }
      } catch {
        if (!superseded) {
          setSearchResults([]);
          setShowSearchDropdown(true);
        }
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
        if (!superseded) setIsSearching(false);
      }
    }, 250);

    return () => {
      superseded = true;
      controller.abort();
      if (timeoutId) clearTimeout(timeoutId);
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const handleSelectWorker = useCallback(
    (worker: any) => {
      if (!worker) return;
      setSelectedWorker(worker);
      setSearchQuery('');
      setShowSearchDropdown(false);

      setFormData((prev) => ({
        ...prev,
        name: worker.name || prev.name,
        workerId: worker.workerId || prev.workerId,
        designation: worker.designation || '',
        department: worker.department?.name || '',
        section: worker.section?.name || '',
        subSection: worker.subSection?.name || '',
        salary:
          typeof worker.grossSalary === 'number' && worker.grossSalary > 0
            ? String(Math.round(worker.grossSalary))
            : '',
        basicSalary:
          typeof worker.basicSalary === 'number' && worker.basicSalary > 0
            ? String(Math.round(worker.basicSalary))
            : '',
        companyName: worker.company?.name || prev.companyName,
      }));

      showToast(`Loaded employee ${worker.name} (${worker.workerId})`, 'success');
    },
    [showToast]
  );

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSearchDropdown || searchResults.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % searchResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + searchResults.length) % searchResults.length);
    } else if (e.key === 'Enter' && highlightedIndex >= 0 && searchResults[highlightedIndex]) {
      e.preventDefault();
      handleSelectWorker(searchResults[highlightedIndex]);
    } else if (e.key === 'Escape') {
      setShowSearchDropdown(false);
    }
  };

  const refreshSavedRecords = useCallback(async () => {
    const res = await getSavedUnpaidSalaries({ limit: 50 });
    if (res.success && Array.isArray(res.records)) {
      setSavedRecords(res.records);
    }
  }, []);

  const handleSaveRecord = useCallback(
    async (asNewCopy = false) => {
      const cleanName = formData.name.trim();
      const cleanRef = formData.refNo.trim();
      if (!cleanName) {
        showToast('Please enter or select an Employee Name before saving.', 'error');
        return;
      }
      if (!cleanRef) {
        showToast('Please enter a Reference No. before saving.', 'error');
        return;
      }

      setIsSaving(true);
      try {
        const computedTotal = computeUnpaidSalaryTotal(formData.rows);
        const res = await saveUnpaidSalary({
          id: asNewCopy ? undefined : activeRecordId || undefined,
          refNo: cleanRef,
          workerId: formData.workerId || undefined,
          name: cleanName,
          designation: formData.designation || undefined,
          department: formData.department || undefined,
          salaryMonth: formData.salaryMonth || formData.salaryMonthFull || undefined,
          statementDate: formData.date || undefined,
          totalAmount: computedTotal,
          status: formData.status || 'PENDING',
          data: formData,
        });

        if (res.success && res.record) {
          setActiveRecordId(res.record.id);
          setActiveRefNo(res.record.refNo);
          showToast(
            asNewCopy
              ? 'Saved as a new Unpaid Salary record!'
              : activeRecordId
              ? 'Updated Unpaid Salary record!'
              : 'Saved Unpaid Salary record!',
            'success'
          );
          await refreshSavedRecords();
        } else {
          showToast(res.error || 'Failed to save unpaid salary record.', 'error');
        }
      } catch (err: any) {
        showToast(err?.message || 'Unexpected error while saving.', 'error');
      } finally {
        setIsSaving(false);
      }
    },
    [formData, activeRecordId, refreshSavedRecords, showToast]
  );

  const handleStartNew = useCallback(() => {
    setActiveRecordId(null);
    setActiveRefNo(null);
    setSelectedWorker(null);
    setFormData(createInitialUnpaidSalaryData());
    startTransition(() => {
      setMainView('generator');
    });
  }, []);

  const handleCreateForWorker = useCallback(
    (worker: any) => {
      if (!worker) return;
      const fresh = createInitialUnpaidSalaryData();
      fresh.name = worker.name || '';
      fresh.workerId = worker.workerId || '';
      fresh.designation = worker.designation || '';
      fresh.department = worker.department?.name || '';
      fresh.section = worker.section?.name || '';
      fresh.subSection = worker.subSection?.name || '';
      fresh.salary =
        typeof worker.grossSalary === 'number' && worker.grossSalary > 0
          ? String(Math.round(worker.grossSalary))
          : '';
      fresh.basicSalary =
        typeof worker.basicSalary === 'number' && worker.basicSalary > 0
          ? String(Math.round(worker.basicSalary))
          : '';
      fresh.companyName = worker.company?.name || fresh.companyName;

      setActiveRecordId(null);
      setActiveRefNo(null);
      setSelectedWorker(worker);
      setFormData(fresh);
      startTransition(() => {
        setMainView('generator');
      });
      showToast(`Loaded employee ${worker.name} (${worker.workerId})`, 'success');
    },
    [showToast]
  );

  const handleResetDocument = useCallback(() => {
    const fresh = createInitialUnpaidSalaryData();
    if (selectedWorker) {
      fresh.name = selectedWorker.name || '';
      fresh.workerId = selectedWorker.workerId || '';
      fresh.designation = selectedWorker.designation || '';
      fresh.department = selectedWorker.department?.name || '';
      fresh.section = selectedWorker.section?.name || '';
      fresh.subSection = selectedWorker.subSection?.name || '';
      fresh.salary =
        typeof selectedWorker.grossSalary === 'number' && selectedWorker.grossSalary > 0
          ? String(Math.round(selectedWorker.grossSalary))
          : '';
      fresh.basicSalary =
        typeof selectedWorker.basicSalary === 'number' && selectedWorker.basicSalary > 0
          ? String(Math.round(selectedWorker.basicSalary))
          : '';
      fresh.companyName = selectedWorker.company?.name || fresh.companyName;
    }
    setFormData(fresh);
    showToast('Reset Unpaid Salary format to default template.', 'info');
  }, [selectedWorker, showToast]);

  const handleEditFromTable = useCallback(
    async (recordId: string) => {
      setLoadingRecordId(recordId);
      const localMatch = savedRecords.find((r) => r.id === recordId);
      if (localMatch?.data) {
        setFormData(normalizeUnpaidSalaryData(localMatch.data));
        setActiveRecordId(localMatch.id);
        setActiveRefNo(localMatch.refNo);
        setSelectedWorker(localMatch.worker || null);
        setLoadingRecordId(null);
        startTransition(() => setMainView('generator'));
        return;
      }

      const res = await getUnpaidSalaryById(recordId);
      if (res.success && res.record) {
        setFormData(normalizeUnpaidSalaryData(res.record.data));
        setActiveRecordId(res.record.id);
        setActiveRefNo(res.record.refNo);
        setSelectedWorker(res.record.worker || null);
        startTransition(() => setMainView('generator'));
      } else {
        showToast(res.error || 'Could not load record.', 'error');
      }
      setLoadingRecordId(null);
    },
    [savedRecords, showToast]
  );

  const handlePrintFromTable = useCallback(
    async (recordId: string) => {
      setLoadingRecordId(recordId);
      let loadedRecord = savedRecords.find((r) => r.id === recordId);
      if (!loadedRecord?.data) {
        const res = await getUnpaidSalaryById(recordId);
        if (res.success && res.record) {
          loadedRecord = res.record;
        }
      }
      if (!loadedRecord) {
        setLoadingRecordId(null);
        showToast('Could not load record for printing.', 'error');
        return;
      }

      setFormData(normalizeUnpaidSalaryData(loadedRecord.data));
      setActiveRecordId(loadedRecord.id);
      setActiveRefNo(loadedRecord.refNo);
      setTimeout(() => {
        window.print();
        setLoadingRecordId(null);
      }, 200);
    },
    [savedRecords, showToast]
  );

  const handleDeleteRecord = useCallback(
    async (recordId: string, e?: React.MouseEvent) => {
      e?.stopPropagation();
      setDeletingId(recordId);
      const res = await deleteUnpaidSalary(recordId);
      if (res.success) {
        setSavedRecords((prev) => prev.filter((r) => r.id !== recordId));
        if (activeRecordId === recordId) {
          setActiveRecordId(null);
          setActiveRefNo(null);
        }
        setDeleteConfirmId(null);
        showToast('Unpaid salary record deleted.', 'success');
      } else {
        showToast(res.error || 'Failed to delete record.', 'error');
      }
      setDeletingId(null);
    },
    [activeRecordId, showToast]
  );

  const handleStatusChange = useCallback(
    async (recordId: string, newStatus: string) => {
      const normalized =
        newStatus === 'APPROVED' || newStatus === 'PAID' ? newStatus : 'PENDING';
      setSavedRecords((prev) =>
        prev.map((r) =>
          r.id === recordId
            ? {
                ...r,
                status: normalized,
                data: typeof r.data === 'object' ? { ...r.data, status: normalized } : r.data,
              }
            : r
        )
      );
      const res = await updateUnpaidSalaryStatus(recordId, normalized);
      if (!res.success) {
        showToast(res.error || 'Failed to update status.', 'error');
        await refreshSavedRecords();
      } else {
        showToast(`Status updated to ${normalized}`, 'success');
      }
    },
    [refreshSavedRecords, showToast]
  );

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let paid = 0;
    for (const r of savedRecords) {
      const s = (r?.status || r?.data?.status || 'PENDING').toUpperCase();
      if (s === 'APPROVED') approved += 1;
      else if (s === 'PAID') paid += 1;
      else pending += 1;
    }
    return { all: savedRecords.length, pending, approved, paid };
  }, [savedRecords]);

  return (
    <div className="min-h-screen pb-16 print:min-h-0 print:pb-0">
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @media print {
              @page {
                size: A4 portrait;
                margin: 0;
              }
              *, *::before, *::after {
                box-sizing: border-box !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }
              html, body {
                margin: 0 !important;
                padding: 0 !important;
                width: 210mm !important;
                height: auto !important;
                background: #ffffff !important;
                color: #000000 !important;
              }
              body * {
                visibility: hidden !important;
              }
              #unpaid-salary-printable-container,
              #unpaid-salary-printable-container * {
                visibility: visible !important;
              }
              #unpaid-salary-printable-container {
                position: absolute !important;
                left: 0 !important;
                top: 0 !important;
                width: 210mm !important;
                margin: 0 !important;
                padding: 0 !important;
                display: block !important;
                opacity: 1 !important;
                pointer-events: auto !important;
              }
              #unpaid-salary-printable-container .print\\:hidden {
                display: none !important;
                visibility: hidden !important;
              }
              .unpaid-salary-container {
                max-width: none !important;
                width: 100% !important;
                padding: 0 !important;
                margin: 0 !important;
              }
              #unpaid-salary-printable-sheet {
                width: 210mm !important;
                min-height: 297mm !important;
                margin: 0 !important;
                box-shadow: none !important;
                border: none !important;
                page-break-after: auto !important;
                break-after: auto !important;
              }
            }
          `,
        }}
      />

      {/* Top Sticky Action Bar */}
      <div className="sticky top-0 z-20 bg-white/85 backdrop-blur-xl border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3.5 shadow-xs print:hidden">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/payroll"
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
              title="Back to Payroll Hub"
            >
              <ArrowLeft size={18} />
            </Link>
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-600 uppercase tracking-wider">
                <Sparkles size={12} />
                <span>Payroll Module</span>
                <span>&bull;</span>
                <span>Single-Page A4 Voucher</span>
              </div>
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                Unpaid Salary Format
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* List / Editor Segmented Toggle */}
            <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/80">
              <button
                type="button"
                onClick={() => startTransition(() => setMainView('list'))}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  mainView === 'list'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Wallet size={14} />
                <span>All Formats</span>
                <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-200 text-slate-700 font-extrabold">
                  {counts.all}
                </span>
              </button>
              <button
                type="button"
                onClick={() => startTransition(() => setMainView('generator'))}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  mainView === 'generator'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText size={14} />
                <span>Format Editor</span>
              </button>
            </div>

            {mainView === 'list' ? (
              <button
                type="button"
                onClick={handleStartNew}
                className="inline-flex items-center gap-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-bold shadow-sm transition"
              >
                <Plus size={15} />
                <span>New Format</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleSaveRecord(false)}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-bold shadow-sm transition"
                >
                  {isSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                  <span>{activeRecordId ? 'Update' : 'Save'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-bold shadow-sm transition"
                >
                  <Printer size={15} />
                  <span>Print A4</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Active Record Banner */}
      {mainView === 'generator' && activeRecordId && activeRefNo && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 print:hidden">
          <div className="bg-blue-50/90 border border-blue-200 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs shadow-2xs">
            <div className="flex items-center gap-2 text-blue-950 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0" />
              <span className="truncate">
                Editing saved format: <strong className="font-mono">{activeRefNo}</strong>{' '}
                {formData.name ? `(${formData.name})` : ''}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleSaveRecord(true)}
                disabled={isSaving}
                className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 font-bold bg-white px-2.5 py-1 rounded-lg border border-blue-200 shadow-xs hover:bg-blue-50 transition"
              >
                <Copy size={13} /> Save as New Copy
              </button>
              <button
                type="button"
                onClick={handleStartNew}
                className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 font-semibold bg-white/80 px-2.5 py-1 rounded-lg border border-slate-200 shadow-xs hover:bg-white transition"
              >
                <Plus size={13} /> New Blank Format
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="unpaid-salary-container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 print:p-0 print:m-0 print:max-w-none print:w-full space-y-6">
        {mainView === 'list' && (
          <UnpaidSalaryTable
            records={savedRecords}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            tableSearchQuery={tableSearchQuery}
            onTableSearchChange={setTableSearchQuery}
            counts={counts}
            onEdit={handleEditFromTable}
            onPrint={handlePrintFromTable}
            onDelete={handleDeleteRecord}
            onStatusChange={handleStatusChange}
            onNewRecord={handleStartNew}
            onCreateForWorker={handleCreateForWorker}
            loadingRecordId={loadingRecordId}
            deleteConfirmId={deleteConfirmId}
            onSetDeleteConfirmId={setDeleteConfirmId}
            deletingId={deletingId}
          />
        )}

        {(mainView === 'generator' || Boolean(loadingRecordId)) && (
          <div className="space-y-6 print:space-y-0">
            {mainView === 'generator' && (
              <>
                {/* Navigation + View Mode Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
                  <button
                    type="button"
                    onClick={() => startTransition(() => setMainView('list'))}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-blue-600 bg-white hover:bg-slate-50 border border-slate-200/90 px-3.5 py-2 rounded-xl transition shadow-xs"
                  >
                    <ArrowLeft size={14} />
                    <span>Back to Formats List ({counts.all})</span>
                  </button>

                  <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/80">
                    <button
                      type="button"
                      onClick={() => setViewMode('split')}
                      className={`hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        viewMode === 'split'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Split View
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('form')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        viewMode === 'form'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Form Editor
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('preview')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        viewMode === 'preview'
                          ? 'bg-white text-blue-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Eye size={13} />
                      <span>Full Preview</span>
                    </button>
                  </div>
                </div>

                {/* Auto-Fill Employee Search Bar */}
                <div
                  ref={searchContainerRef}
                  className="glass-card p-4 rounded-3xl shadow-sm border border-white/70 print:hidden relative z-30"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex-1 relative">
                      <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider mb-1.5">
                        Auto-Fill From Employee Record (Search by ID or Name)
                      </label>
                      <div className="relative">
                        <Search
                          size={18}
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                        />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          onFocus={() => searchResults.length > 0 && setShowSearchDropdown(true)}
                          onKeyDown={handleSearchKeyDown}
                          placeholder="Type Employee ID (e.g. 18683) or Name..."
                          className="w-full pl-10 pr-10 py-2.5 text-sm glass-input rounded-2xl text-slate-800 placeholder:text-slate-400 outline-none"
                        />
                        {isSearching ? (
                          <Loader2
                            size={16}
                            className="animate-spin text-blue-600 absolute right-3.5 top-1/2 -translate-y-1/2"
                          />
                        ) : (
                          searchQuery && (
                            <button
                              type="button"
                              onClick={() => {
                                setSearchQuery('');
                                setSearchResults([]);
                                setShowSearchDropdown(false);
                              }}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                            >
                              <X size={16} />
                            </button>
                          )
                        )}
                      </div>

                      {showSearchDropdown && searchResults.length > 0 && (
                        <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-slate-200 max-h-72 overflow-y-auto z-50 divide-y divide-slate-100">
                          {searchResults.map((w, idx) => (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() => handleSelectWorker(w)}
                              className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition ${
                                idx === highlightedIndex ? 'bg-blue-50' : 'hover:bg-slate-50'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-sm text-slate-900 truncate">
                                    {w.name}
                                  </span>
                                  <span className="px-2 py-0.5 text-[11px] font-mono font-bold rounded-md bg-slate-100 text-slate-700">
                                    {w.workerId}
                                  </span>
                                </div>
                                <div className="text-xs text-slate-500 truncate mt-0.5">
                                  {[w.designation, w.department?.name, w.company?.name]
                                    .filter(Boolean)
                                    .join(' • ')}
                                </div>
                              </div>
                              <span className="text-xs font-bold text-emerald-700 shrink-0">
                                Gross: {Math.round(Number(w.grossSalary) || 0).toLocaleString('en-US')} BDT
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {showSearchDropdown && !isSearching && searchQuery.trim().length > 0 && searchResults.length === 0 && (
                        <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-slate-200 px-4 py-3 text-xs text-slate-500 z-50">
                          No employee found matching &quot;{searchQuery.trim()}&quot;. You can also type details directly into the form or sheet below.
                        </div>
                      )}
                    </div>

                    {selectedWorker && (
                      <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-blue-50 border border-blue-200/70 text-xs text-blue-900 shrink-0">
                        <CheckCircle2 size={15} className="text-blue-600 shrink-0" />
                        <span>
                          Loaded <strong>{selectedWorker.name}</strong> ({selectedWorker.workerId})
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedWorker(null)}
                          className="text-blue-700 hover:underline font-bold ml-1"
                        >
                          Clear
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* Split Workspace: Side Editor + Live Printable A4 Sheet */}
            <div
              className={
                mainView === 'list' || viewMode === 'preview'
                  ? 'block'
                  : 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start print:block'
              }
            >
              {mainView === 'generator' && viewMode !== 'preview' && (
                <div
                  className={
                    viewMode === 'form'
                      ? 'max-w-3xl mx-auto w-full print:hidden'
                      : 'lg:col-span-5 print:hidden'
                  }
                >
                  <UnpaidSalaryForm
                    formData={formData}
                    setFormData={setFormData}
                    onResetDocument={handleResetDocument}
                  />
                </div>
              )}

              <UnpaidSalaryPreview
                formData={formData}
                setFormData={setFormData}
                onResetDocument={handleResetDocument}
                mainView={mainView}
                viewMode={viewMode}
                sheetRef={sheetRef}
              />
            </div>
          </div>
        )}
      </div>

      {/* Floating Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 print:hidden flex items-center gap-3 px-4 py-3 rounded-2xl shadow-xl border text-xs sm:text-sm font-semibold ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white border-rose-700 shadow-rose-600/25'
              : toast.type === 'info'
              ? 'bg-blue-600 text-white border-blue-700 shadow-blue-600/25'
              : 'bg-emerald-600 text-white border-emerald-700 shadow-emerald-600/25'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle size={18} className="shrink-0" />
          ) : (
            <CheckCircle2 size={18} className="shrink-0" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-2 text-white/80 hover:text-white p-0.5 rounded transition"
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
