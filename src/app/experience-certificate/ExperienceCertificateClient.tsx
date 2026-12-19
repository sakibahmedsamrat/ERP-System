'use client';

import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
  useTransition,
} from 'react';
import Link from 'next/link';
import {
  Search,
  Printer,
  Award,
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
  ExperienceCertificateData,
  createInitialExperienceCertificateData,
  detectGenderFromWorker,
  formatCertificateBodyDate,
  formatCertificateHeaderDate,
  normalizeExperienceCertificateData,
} from './types';
import { ExperienceCertificateTable } from './components/ExperienceCertificateTable';
import { ExperienceCertificateForm } from './components/ExperienceCertificateForm';
import { ExperienceCertificatePreview } from './components/ExperienceCertificatePreview';

async function safeFetchJson(url: string, init?: RequestInit): Promise<any> {
  try {
    const res = await fetch(url, {
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
      ...init,
    });
    const text = await res.text();
    let data: any = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    if (data && typeof data === 'object') {
      return data;
    }
    if (res.status === 401) {
      return { success: false, error: 'Session expired. Please log in again.' };
    }
    return {
      success: false,
      error: res.ok
        ? 'Unexpected empty response from server.'
        : `Request failed (HTTP ${res.status}).`,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Network error. Please check your connection.',
    };
  }
}

export interface ExperienceCertificateClientProps {
  initialRecordId?: string;
  initialWorkerDbId?: string;
  initialRecords?: any[];
  isExplicitNew?: boolean;
}

export default function ExperienceCertificateClient({
  initialRecordId,
  initialWorkerDbId,
  initialRecords = [],
  isExplicitNew = false,
}: ExperienceCertificateClientProps = {}) {
  const [, startTransition] = useTransition();

  const [formData, setFormData] = useState<ExperienceCertificateData>(() =>
    createInitialExperienceCertificateData()
  );

  // List vs Generator workspace
  const [mainView, setMainView] = useState<'list' | 'generator'>(() => {
    if (initialRecordId || initialWorkerDbId || isExplicitNew) return 'generator';
    return 'generator'; // Open straight into the auto-fill generator so user can immediately search ID/name!
  });
  const [viewMode, setViewMode] = useState<'split' | 'form' | 'preview'>('split');

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setViewMode('form');
    }
  }, []);

  // Saved records state
  const [savedRecords, setSavedRecords] = useState<any[]>(initialRecords || []);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(
    initialRecordId || null
  );
  const [activeRefNo, setActiveRefNo] = useState<string | null>(null);
  const [loadingRecordId, setLoadingRecordId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ISSUED' | 'DRAFT'>('ALL');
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

  // Click outside autocomplete dropdown
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const applyWorkerToCertificate = useCallback(
    async (worker: any, asFreshRecord = false) => {
      if (!worker) return;

      setSelectedWorker(worker);
      setSearchQuery('');
      setShowSearchDropdown(false);

      const joinFormatted = worker.joinDate
        ? formatCertificateBodyDate(worker.joinDate)
        : '';
      const todayBodyFormatted = formatCertificateBodyDate();
      const todayHeaderFormatted = formatCertificateHeaderDate();
      const detectedGender = detectGenderFromWorker(worker.gender);

      setFormData((prev) => {
        const base = asFreshRecord
          ? createInitialExperienceCertificateData()
          : prev;
        return {
          ...base,
          name: worker.name || '',
          workerId: worker.workerId || '',
          designation: worker.designation || '',
          articleOverride: '',
          department: worker.department?.name || '',
          companyName: 'MEP Group',
          headerCompanyName: worker.company?.name || 'MEP Group',
          startDate: joinFormatted || base.startDate,
          endDate: todayBodyFormatted,
          certificateDate: asFreshRecord
            ? todayHeaderFormatted
            : base.certificateDate || todayHeaderFormatted,
          gender: detectedGender,
          useCustomBody: false,
        };
      });

      if (asFreshRecord) {
        setActiveRecordId(null);
        setActiveRefNo(null);
      }

      showToast(
        `Auto-filled certificate for ${worker.name} (${worker.workerId})`,
        'success'
      );

      // Asynchronously check latest settlement lastWorkingDay (if employee has resigned/left)
      if (worker.id) {
        try {
          const settlementRes = await safeFetchJson(
            `/api/experience-certificate?latestSettlementFor=${encodeURIComponent(worker.id)}`
          );
          if (settlementRes?.success && settlementRes?.lastWorkingDay) {
            const lastDayFormatted = formatCertificateBodyDate(
              settlementRes.lastWorkingDay
            );
            setFormData((prev) => {
              if (prev.workerId !== worker.workerId) return prev;
              return { ...prev, endDate: lastDayFormatted };
            });
          }
        } catch {
          // Silently ignore optional settlement lookup errors
        }
      }
    },
    [showToast]
  );

  // Load initialRecordId if provided via query param
  useEffect(() => {
    if (!initialRecordId) return;
    let active = true;
    (async () => {
      setLoadingRecordId(initialRecordId);
      const res = await safeFetchJson(
        `/api/experience-certificate/${encodeURIComponent(initialRecordId)}`
      );
      if (!active) return;
      if (res?.success && res?.record) {
        setFormData(normalizeExperienceCertificateData(res.record.data));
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

  // Load initialWorkerDbId if provided via query param
  useEffect(() => {
    if (!initialWorkerDbId || initialRecordId) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(
          `/api/workers/search?id=${encodeURIComponent(initialWorkerDbId)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (active && data.worker) {
          await applyWorkerToCertificate(data.worker, true);
        }
      } catch {
        // Ignore gracefully
      }
    })();
    return () => {
      active = false;
    };
  }, [initialWorkerDbId, initialRecordId, applyWorkerToCertificate]);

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
        const res = await fetch(
          `/api/workers/search?q=${encodeURIComponent(q)}`,
          { signal: controller.signal }
        );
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
      applyWorkerToCertificate(worker, false);
    },
    [applyWorkerToCertificate]
  );

  const handleCreateForWorker = useCallback(
    (worker: any) => {
      applyWorkerToCertificate(worker, true);
      startTransition(() => {
        setMainView('generator');
      });
    },
    [applyWorkerToCertificate]
  );

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSearchDropdown || searchResults.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % searchResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(
        (prev) => (prev - 1 + searchResults.length) % searchResults.length
      );
    } else if (
      e.key === 'Enter' &&
      highlightedIndex >= 0 &&
      searchResults[highlightedIndex]
    ) {
      e.preventDefault();
      handleSelectWorker(searchResults[highlightedIndex]);
    } else if (e.key === 'Escape') {
      setShowSearchDropdown(false);
    }
  };

  const refreshSavedRecords = useCallback(async () => {
    const res = await safeFetchJson('/api/experience-certificate?limit=50');
    if (res?.success && Array.isArray(res.records)) {
      setSavedRecords(res.records);
    }
  }, []);

  const handleSaveRecord = useCallback(
    async (asNewCopy = false) => {
      const cleanName = formData.name.trim();
      const cleanRef = formData.refNo.trim();
      if (!cleanName) {
        showToast(
          'Please search & select an employee or enter Employee Name before saving.',
          'error'
        );
        return;
      }
      if (!cleanRef) {
        showToast('Please enter a Reference No. before saving.', 'error');
        return;
      }

      setIsSaving(true);
      try {
        const res = await safeFetchJson('/api/experience-certificate', {
          method: 'POST',
          body: JSON.stringify({
            id: asNewCopy ? undefined : activeRecordId || undefined,
            refNo: cleanRef,
            workerId: formData.workerId || undefined,
            name: cleanName,
            designation: formData.designation || undefined,
            department: formData.department || undefined,
            companyName: formData.companyName || undefined,
            startDate: formData.startDate || undefined,
            endDate: formData.endDate || undefined,
            certificateDate: formData.certificateDate || undefined,
            status: formData.status || 'ISSUED',
            data: formData,
          }),
        });

        if (res?.success && res?.record) {
          const saved = res.record;
          setActiveRecordId(saved.id);
          setActiveRefNo(saved.refNo);
          setSavedRecords((prev) => {
            const summary = {
              id: saved.id,
              refNo: saved.refNo,
              workerId: saved.workerId,
              workerDbId: saved.workerDbId,
              name: saved.name,
              designation: saved.designation,
              department: saved.department,
              companyName: saved.companyName,
              startDate: saved.startDate,
              endDate: saved.endDate,
              certificateDate: saved.certificateDate,
              status: saved.status,
              createdAt: saved.createdAt,
              updatedAt: saved.updatedAt,
              worker: saved.worker || null,
            };
            const exists = prev.some((r) => r.id === saved.id);
            if (exists) {
              return prev.map((r) => (r.id === saved.id ? summary : r));
            }
            return [summary, ...prev];
          });
          showToast(
            asNewCopy
              ? 'Saved as a new Experience Certificate!'
              : activeRecordId
              ? 'Updated Experience Certificate!'
              : 'Saved Experience Certificate!',
            'success'
          );
        } else {
          showToast(
            res?.error || 'Failed to save experience certificate.',
            'error'
          );
        }
      } catch (err: any) {
        showToast(err?.message || 'Unexpected error while saving.', 'error');
      } finally {
        setIsSaving(false);
      }
    },
    [formData, activeRecordId, showToast]
  );

  const handleStartNew = useCallback(() => {
    setActiveRecordId(null);
    setActiveRefNo(null);
    setSelectedWorker(null);
    setFormData(createInitialExperienceCertificateData());
    startTransition(() => {
      setMainView('generator');
    });
  }, []);

  const handleResetDocument = useCallback(() => {
    const fresh = createInitialExperienceCertificateData();
    if (selectedWorker) {
      fresh.name = selectedWorker.name || '';
      fresh.workerId = selectedWorker.workerId || '';
      fresh.designation = selectedWorker.designation || '';
      fresh.department = selectedWorker.department?.name || '';
      fresh.companyName = 'MEP Group';
      fresh.headerCompanyName = selectedWorker.company?.name || 'MEP Group';
      fresh.startDate = selectedWorker.joinDate
        ? formatCertificateBodyDate(selectedWorker.joinDate)
        : '';
      fresh.endDate = formatCertificateBodyDate();
      fresh.gender = detectGenderFromWorker(selectedWorker.gender);
    }
    setFormData(fresh);
    showToast('Reset Experience Certificate to default format.', 'info');
  }, [selectedWorker, showToast]);

  const handleEditFromTable = useCallback(
    async (recordId: string) => {
      setLoadingRecordId(recordId);
      const res = await safeFetchJson(
        `/api/experience-certificate/${encodeURIComponent(recordId)}`
      );
      if (res?.success && res?.record) {
        setFormData(normalizeExperienceCertificateData(res.record.data));
        setActiveRecordId(res.record.id);
        setActiveRefNo(res.record.refNo);
        setSelectedWorker(res.record.worker || null);
        startTransition(() => setMainView('generator'));
      } else {
        showToast(res?.error || 'Could not load certificate.', 'error');
      }
      setLoadingRecordId(null);
    },
    [showToast]
  );

  const handlePrintFromTable = useCallback(
    async (recordId: string) => {
      setLoadingRecordId(recordId);
      const res = await safeFetchJson(
        `/api/experience-certificate/${encodeURIComponent(recordId)}`
      );
      if (!res?.success || !res?.record) {
        setLoadingRecordId(null);
        showToast(res?.error || 'Could not load certificate for printing.', 'error');
        return;
      }

      setFormData(normalizeExperienceCertificateData(res.record.data));
      setActiveRecordId(res.record.id);
      setActiveRefNo(res.record.refNo);
      setSelectedWorker(res.record.worker || null);
      setTimeout(() => {
        window.print();
        setLoadingRecordId(null);
      }, 200);
    },
    [showToast]
  );

  const handleDeleteRecord = useCallback(
    async (recordId: string, e?: React.MouseEvent) => {
      e?.stopPropagation();
      setDeletingId(recordId);
      const res = await safeFetchJson(
        `/api/experience-certificate/${encodeURIComponent(recordId)}`,
        { method: 'DELETE' }
      );
      if (res?.success) {
        setSavedRecords((prev) => prev.filter((r) => r.id !== recordId));
        if (activeRecordId === recordId) {
          setActiveRecordId(null);
          setActiveRefNo(null);
        }
        setDeleteConfirmId(null);
        showToast('Experience certificate deleted.', 'success');
      } else {
        showToast(res?.error || 'Failed to delete certificate.', 'error');
      }
      setDeletingId(null);
    },
    [activeRecordId, showToast]
  );

  const handleStatusChange = useCallback(
    async (recordId: string, newStatus: string) => {
      const normalized =
        newStatus.trim().toUpperCase() === 'DRAFT' ? 'DRAFT' : 'ISSUED';
      setSavedRecords((prev) =>
        prev.map((r) => (r.id === recordId ? { ...r, status: normalized } : r))
      );
      const res = await safeFetchJson(
        `/api/experience-certificate/${encodeURIComponent(recordId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: normalized }),
        }
      );
      if (!res?.success) {
        showToast(res?.error || 'Failed to update status.', 'error');
        await refreshSavedRecords();
      } else {
        showToast(`Status updated to ${normalized}`, 'success');
      }
    },
    [refreshSavedRecords, showToast]
  );

  const counts = useMemo(() => {
    let issued = 0;
    let draft = 0;
    for (const r of savedRecords) {
      const s = (r?.status || 'ISSUED').toUpperCase();
      if (s === 'DRAFT') draft += 1;
      else issued += 1;
    }
    return { all: savedRecords.length, issued, draft };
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
              #exp-cert-printable-container,
              #exp-cert-printable-container * {
                visibility: visible !important;
              }
              #exp-cert-printable-container {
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
              #exp-cert-printable-container .print\\:hidden {
                display: none !important;
                visibility: hidden !important;
              }
              .exp-cert-container {
                max-width: none !important;
                width: 100% !important;
                padding: 0 !important;
                margin: 0 !important;
              }
              #exp-cert-printable-sheet {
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
              href="/workers"
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
              title="Back to Employees"
            >
              <ArrowLeft size={18} />
            </Link>
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-600 uppercase tracking-wider">
                <Sparkles size={12} />
                <span>HR Certificates</span>
                <span>&bull;</span>
                <span>Auto-Fill &amp; A4 Print</span>
              </div>
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                Experience Certificate
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Generator / Saved List Toggle */}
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
                <Award size={14} />
                <span>All Certificates</span>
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
                <span>Certificate Editor</span>
              </button>
            </div>

            {mainView === 'list' ? (
              <button
                type="button"
                onClick={handleStartNew}
                className="inline-flex items-center gap-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-bold shadow-sm transition"
              >
                <Plus size={15} />
                <span>New Certificate</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleSaveRecord(false)}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-bold shadow-sm transition"
                >
                  {isSaving ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Save size={15} />
                  )}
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
                Editing saved certificate:{' '}
                <strong className="font-mono">{activeRefNo}</strong>{' '}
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
                <Plus size={13} /> New Blank Certificate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="exp-cert-container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 print:p-0 print:m-0 print:max-w-none print:w-full space-y-6">
        {mainView === 'list' && (
          <ExperienceCertificateTable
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
                    <span>Saved Certificates ({counts.all})</span>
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
                          onFocus={() =>
                            searchResults.length > 0 && setShowSearchDropdown(true)
                          }
                          onKeyDown={handleSearchKeyDown}
                          placeholder="Type Employee ID (e.g. 4917) or Name (e.g. Sakib)..."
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
                                idx === highlightedIndex
                                  ? 'bg-blue-50'
                                  : 'hover:bg-slate-50'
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
                                  {[
                                    w.designation,
                                    w.department?.name,
                                    w.company?.name,
                                  ]
                                    .filter(Boolean)
                                    .join(' • ')}
                                </div>
                              </div>
                              {w.joinDate && (
                                <span className="text-[11px] font-bold text-blue-700 shrink-0">
                                  Joined: {formatCertificateBodyDate(w.joinDate)}
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                      {showSearchDropdown &&
                        !isSearching &&
                        searchQuery.trim().length > 0 &&
                        searchResults.length === 0 && (
                          <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-slate-200 px-4 py-3 text-xs text-slate-500 z-50">
                            No employee found matching &quot;{searchQuery.trim()}&quot;. You can also type details directly into the form or certificate below.
                          </div>
                        )}
                    </div>

                    {selectedWorker && (
                      <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-blue-50 border border-blue-200/70 text-xs text-blue-900 shrink-0">
                        <CheckCircle2
                          size={15}
                          className="text-blue-600 shrink-0"
                        />
                        <span>
                          Loaded <strong>{selectedWorker.name}</strong> (
                          {selectedWorker.workerId})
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

            {/* Split Workspace */}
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
                  <ExperienceCertificateForm
                    formData={formData}
                    setFormData={setFormData}
                    selectedWorkerCompany={selectedWorker?.company?.name || null}
                    onResetDocument={handleResetDocument}
                  />
                </div>
              )}

              <ExperienceCertificatePreview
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
