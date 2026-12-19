'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Search, User, ArrowRight, Loader2, X, LayoutGrid } from 'lucide-react';
import { hasModuleAccess, isSuperAdminRole } from '@/lib/permissions';

interface ModuleShortcut {
  label: string;
  href: string;
  keywords: string;
  mod?: string;
  superAdminOnly?: boolean;
}

const MODULE_SHORTCUTS: ModuleShortcut[] = [
  { label: 'Dashboard Overview', href: '/', keywords: 'dashboard home overview' },
  { label: 'Employees Directory', href: '/workers', keywords: 'employees workers staff directory', mod: 'WORKERS' },
  { label: 'Employee Confirmation (6M / 3Y)', href: '/confirmations', keywords: 'confirmations probation 6 months 3 years', mod: 'CONFIRMATIONS' },
  { label: 'Experience Certificate', href: '/experience-certificate', keywords: 'experience certificate service letter to whom it may concern', mod: 'WORKERS' },
  { label: 'ID Cards & Visitor Passes', href: '/id-cards', keywords: 'id card badge visitor pass print', mod: 'IDCARD' },
  { label: 'Attendance & Leave', href: '/attendance', keywords: 'attendance leave holiday daily', mod: 'ATTENDANCE' },
  { label: 'KPI Performance Management', href: '/kpi', keywords: 'kpi target score performance', mod: 'KPI' },
  { label: 'Settlements & Exit Benefits', href: '/settlements', keywords: 'settlements resign termination benefit', mod: 'SETTLEMENTS' },
  { label: 'Salary Statement Generator', href: '/payroll/salary-statement', keywords: 'salary statement certificate bank loan', mod: 'PAYROLL' },
  { label: 'Unpaid Salary Format', href: '/payroll/unpaid-salary', keywords: 'unpaid salary dues payment voucher pending', mod: 'PAYROLL' },
  { label: 'Payroll Hub', href: '/payroll', keywords: 'payroll salary compensation', mod: 'PAYROLL' },
  { label: 'Companies & Org Hierarchy', href: '/companies', keywords: 'companies department section hierarchy', mod: 'COMPANIES' },
  { label: 'Recruitment & Manpower', href: '/recruitment', keywords: 'recruitment hiring manpower jobs', mod: 'RECRUITMENT' },
  { label: 'Training & Compliance', href: '/training', keywords: 'training skills certification', mod: 'TRAINING' },
  { label: 'Task Management', href: '/tasks', keywords: 'tasks todo deadlines', mod: 'TASKS' },
  { label: 'User Management', href: '/users', keywords: 'users accounts roles permissions', superAdminOnly: true },
  { label: 'Activity Audit Logs', href: '/activity-logs', keywords: 'activity logs audit history', superAdminOnly: true },
  { label: 'Account Settings', href: '/settings', keywords: 'settings password profile photo avatar' },
];

export default function GlobalQuickSearch({ user }: { user?: any }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [employees, setEmployees] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const isKpiRestricted =
    user?.role === 'KPI_WORKER' || user?.role === 'KPI_EMPLOYEE' || user?.role === 'KPI_SUPERVISOR';

  const canSearchEmployees = !isKpiRestricted && (hasModuleAccess(user, 'WORKERS') || hasModuleAccess(user, 'PAYROLL') || hasModuleAccess(user, 'IDCARD') || hasModuleAccess(user, 'CONFIRMATIONS'));

  const allowedShortcuts = useMemo(() => {
    if (isKpiRestricted) return [];
    return MODULE_SHORTCUTS.filter((s) => {
      if (s.superAdminOnly) return isSuperAdminRole(user);
      if (s.mod) return hasModuleAccess(user, s.mod);
      return true;
    });
  }, [user, isKpiRestricted]);

  const matchingShortcuts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return allowedShortcuts
      .filter((s) => s.label.toLowerCase().includes(q) || s.keywords.includes(q))
      .slice(0, 4);
  }, [query, allowedShortcuts]);

  // Combined flat list for keyboard navigation
  const allResults = useMemo(() => {
    const items: { type: 'module' | 'employee'; id: string; title: string; subtitle?: string; href: string }[] = [];
    matchingShortcuts.forEach((m) => {
      items.push({ type: 'module', id: `mod:${m.href}`, title: m.label, subtitle: 'Jump to module', href: m.href });
    });
    employees.forEach((w) => {
      items.push({
        type: 'employee',
        id: `emp:${w.id}`,
        title: `${w.name} (${w.workerId})`,
        subtitle: [w.designation, w.department?.name, w.company?.name].filter(Boolean).join(' • '),
        href: hasModuleAccess(user, 'WORKERS') ? `/workers/${w.id}` : `/payroll/salary-statement`,
      });
    });
    return items;
  }, [matchingShortcuts, employees, user]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (!q || !canSearchEmployees) {
      setEmployees([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/workers/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        const data = await res.json();
        setEmployees((data.workers || []).slice(0, 6));
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setEmployees([]);
        }
      } finally {
        setIsSearching(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, canSearchEmployees]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [allResults.length]);

  if (isKpiRestricted) return null;

  const navigateTo = (href: string) => {
    setIsOpen(false);
    setQuery('');
    setEmployees([]);
    router.push(href);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
      return;
    }
    if (allResults.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % allResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + allResults.length) % allResults.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = allResults[highlightedIndex] || allResults[0];
      if (target) navigateTo(target.href);
    }
  };

  return (
    <div className="relative hidden md:block" ref={containerRef}>
      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
      <input
        type="text"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setIsOpen(e.target.value.trim().length > 0);
        }}
        onFocus={() => {
          if (query.trim().length > 0) setIsOpen(true);
        }}
        onKeyDown={handleKeyDown}
        placeholder="Quick search ID, name, or module..."
        className="pl-9 pr-8 py-2 bg-white/60 hover:bg-white/90 border border-slate-200/70 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 rounded-full text-sm outline-none transition-all w-64 focus:w-72 shadow-xs"
      />
      {query && (
        <button
          type="button"
          onClick={() => {
            setQuery('');
            setEmployees([]);
            setIsOpen(false);
          }}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full"
          aria-label="Clear quick search"
        >
          {isSearching ? <Loader2 size={14} className="animate-spin text-blue-600" /> : <X size={14} />}
        </button>
      )}

      {isOpen && query.trim().length > 0 && (
        <div className="absolute right-0 mt-2 w-96 bg-white/95 backdrop-blur-2xl rounded-2xl shadow-2xl border border-slate-200/80 overflow-hidden z-50 divide-y divide-slate-100 max-h-96 overflow-y-auto">
          {allResults.length > 0 ? (
            allResults.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.href)}
                onMouseEnter={() => setHighlightedIndex(idx)}
                className={`w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 transition ${
                  idx === highlightedIndex ? 'bg-blue-50/90' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`p-2 rounded-xl shrink-0 ${
                      item.type === 'module'
                        ? 'bg-indigo-50 text-indigo-600 border border-indigo-100'
                        : 'bg-blue-50 text-blue-600 border border-blue-100'
                    }`}
                  >
                    {item.type === 'module' ? <LayoutGrid size={15} /> : <User size={15} />}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{item.title}</div>
                    {item.subtitle && (
                      <div className="text-[11px] text-slate-500 truncate">{item.subtitle}</div>
                    )}
                  </div>
                </div>
                <ArrowRight size={14} className="text-slate-400 shrink-0" />
              </button>
            ))
          ) : (
            <div className="p-6 text-center text-xs text-slate-500">
              {isSearching ? 'Searching...' : `No modules or employees matched "${query}"`}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
