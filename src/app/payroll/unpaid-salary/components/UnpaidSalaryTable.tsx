'use client';

import React, { memo, useMemo } from 'react';
import {
  Search,
  Plus,
  Calendar,
  Wallet,
  Printer,
  Trash2,
  Edit3,
  X,
  Loader2,
} from 'lucide-react';
import { formatDate } from '@/lib/formatDate';
import { computeUnpaidSalaryTotal, normalizeUnpaidSalaryData } from '../types';

export interface UnpaidSalaryTableProps {
  records: any[];
  statusFilter: 'ALL' | 'PENDING' | 'APPROVED' | 'PAID';
  onStatusFilterChange: (filter: 'ALL' | 'PENDING' | 'APPROVED' | 'PAID') => void;
  tableSearchQuery: string;
  onTableSearchChange: (query: string) => void;
  counts: { all: number; pending: number; approved: number; paid: number };
  onEdit: (recordId: string) => void;
  onPrint: (recordId: string) => void;
  onDelete: (recordId: string, e?: React.MouseEvent) => void;
  onStatusChange: (recordId: string, newStatus: string) => void;
  onNewRecord: () => void;
  loadingRecordId: string | null;
  deleteConfirmId: string | null;
  onSetDeleteConfirmId: (id: string | null) => void;
  deletingId: string | null;
}

export const UnpaidSalaryTable = memo(function UnpaidSalaryTable({
  records,
  statusFilter,
  onStatusFilterChange,
  tableSearchQuery,
  onTableSearchChange,
  counts,
  onEdit,
  onPrint,
  onDelete,
  onStatusChange,
  onNewRecord,
  loadingRecordId,
  deleteConfirmId,
  onSetDeleteConfirmId,
  deletingId,
}: UnpaidSalaryTableProps) {
  const processedRecords = useMemo(() => {
    return (records || [])
      .map((rec) => {
        if (!rec) return null;
        const fd = normalizeUnpaidSalaryData(rec.data);
        const currentStatus = (rec.status || fd.status || 'PENDING').toUpperCase();

        const workerName = rec.name || rec.worker?.name || fd.name || 'Unnamed Employee';
        const workerId = rec.workerId || rec.worker?.workerId || fd.workerId || 'N/A';
        const designationName = rec.designation || rec.worker?.designation || fd.designation || '';
        const deptName = rec.department || rec.worker?.department?.name || fd.department || 'Administration';
        const refNo = rec.refNo || fd.refNo || 'N/A';
        const salaryMonth = rec.salaryMonth || fd.salaryMonth || fd.salaryMonthFull || 'N/A';
        const formattedDate = rec.statementDate || fd.date || formatDate(rec.createdAt);

        const computedTotal =
          typeof rec.totalAmount === 'number' && !Number.isNaN(rec.totalAmount)
            ? rec.totalAmount
            : computeUnpaidSalaryTotal(fd.rows);

        const searchCorpus = `${workerName} ${workerId} ${refNo} ${salaryMonth} ${deptName} ${designationName}`.toLowerCase();

        return {
          rec,
          currentStatus,
          workerName,
          workerId,
          designationName,
          deptName,
          refNo,
          salaryMonth,
          formattedDate,
          totalAmount: computedTotal,
          searchCorpus,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = tableSearchQuery.trim().toLowerCase();
    return processedRecords.filter((item) => {
      if (statusFilter !== 'ALL' && item.currentStatus !== statusFilter) {
        return false;
      }
      if (q && !item.searchCorpus.includes(q)) {
        return false;
      }
      return true;
    });
  }, [processedRecords, statusFilter, tableSearchQuery]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200 print:hidden">
      <div className="glass-card rounded-3xl border border-white/80 shadow-sm overflow-hidden">
        {/* Filter Pills and Search Bar Header */}
        <div className="p-4 sm:p-6 border-b border-slate-100/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100/90 p-1.5 rounded-2xl border border-slate-200/70">
            <button
              type="button"
              onClick={() => onStatusFilterChange('ALL')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                statusFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>All Formats</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-200/80 text-slate-700 font-extrabold">
                {counts.all}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onStatusFilterChange('PENDING')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                statusFilter === 'PENDING'
                  ? 'bg-white text-amber-800 shadow-xs'
                  : 'text-slate-600 hover:text-amber-700'
              }`}
            >
              <span>Pending</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-100 text-amber-700 font-extrabold">
                {counts.pending}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onStatusFilterChange('APPROVED')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                statusFilter === 'APPROVED'
                  ? 'bg-white text-emerald-800 shadow-xs'
                  : 'text-slate-600 hover:text-emerald-700'
              }`}
            >
              <span>Approved</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-emerald-100 text-emerald-700 font-extrabold">
                {counts.approved}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onStatusFilterChange('PAID')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                statusFilter === 'PAID'
                  ? 'bg-white text-blue-800 shadow-xs'
                  : 'text-slate-600 hover:text-blue-700'
              }`}
            >
              <span>Paid</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-blue-100 text-blue-700 font-extrabold">
                {counts.paid}
              </span>
            </button>
          </div>

          <div className="relative flex-1 max-w-sm">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={tableSearchQuery}
              onChange={(e) => onTableSearchChange(e.target.value)}
              placeholder="Filter by name, ID, ref no, or month..."
              className="w-full pl-10 pr-8 py-2.5 text-xs sm:text-sm glass-input rounded-2xl text-slate-800 placeholder:text-slate-400 outline-none"
            />
            {tableSearchQuery && (
              <button
                type="button"
                onClick={() => onTableSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Table Content */}
        {filteredRecords.length === 0 ? (
          <div className="p-12 sm:p-16 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <Wallet size={28} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">No unpaid salary formats found</h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {tableSearchQuery || statusFilter !== 'ALL'
                  ? 'No records match your current search or status filter.'
                  : 'Create your first Unpaid Salary format by clicking New Format above.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onNewRecord}
              className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-sm transition"
            >
              <Plus size={16} /> Create Unpaid Salary Format
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto touch-scroll">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-5">Employee</th>
                  <th className="py-3.5 px-4">Reference &amp; Dept</th>
                  <th className="py-3.5 px-4">Salary Month</th>
                  <th className="py-3.5 px-4">Total Payable</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100/80 text-xs sm:text-sm">
                {filteredRecords.map((item) => {
                  const {
                    rec,
                    currentStatus,
                    workerName,
                    workerId,
                    deptName,
                    refNo,
                    salaryMonth,
                    formattedDate,
                    totalAmount,
                  } = item;

                  return (
                    <tr key={rec.id} className="hover:bg-blue-50/30 transition-colors group">
                      <td className="py-4 px-5">
                        <div className="font-bold text-slate-900">{workerName}</div>
                        <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                          <span className="font-mono font-semibold text-slate-600">ID: {workerId}</span>
                          <span>&bull;</span>
                          <span>{deptName}</span>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="font-mono text-xs font-bold text-slate-700 truncate max-w-[230px]">
                          {refNo}
                        </div>
                        {item.designationName && (
                          <div className="text-[11px] text-slate-500 mt-0.5">{item.designationName}</div>
                        )}
                      </td>

                      <td className="py-4 px-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200/70 text-xs font-bold">
                          <Calendar size={12} />
                          <span>{salaryMonth}</span>
                        </span>
                      </td>

                      <td className="py-4 px-4 font-extrabold text-slate-900">
                        {Math.round(totalAmount).toLocaleString('en-US')}.00 BDT
                      </td>

                      <td className="py-4 px-4">
                        <select
                          value={currentStatus}
                          onChange={(e) => onStatusChange(rec.id, e.target.value)}
                          className={`text-xs font-extrabold px-3 py-1.5 rounded-full border outline-none cursor-pointer transition ${
                            currentStatus === 'PAID'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : currentStatus === 'APPROVED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          <option value="PENDING">PENDING</option>
                          <option value="APPROVED">APPROVED</option>
                          <option value="PAID">PAID</option>
                        </select>
                      </td>

                      <td className="py-4 px-4 text-xs text-slate-600 font-medium whitespace-nowrap">
                        {formattedDate}
                      </td>

                      <td className="py-4 px-5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEdit(rec.id)}
                            disabled={loadingRecordId === rec.id}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition"
                          >
                            {loadingRecordId === rec.id ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <Edit3 size={13} />
                            )}
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onPrint(rec.id)}
                            disabled={loadingRecordId === rec.id}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/70 font-bold text-xs transition"
                          >
                            <Printer size={13} />
                            <span>Print</span>
                          </button>

                          {deleteConfirmId === rec.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => onDelete(rec.id, e)}
                                disabled={deletingId === rec.id}
                                className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition"
                              >
                                {deletingId === rec.id ? '...' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => onSetDeleteConfirmId(null)}
                                className="px-2 py-1.5 rounded-xl bg-slate-100 text-slate-600 font-bold text-xs hover:bg-slate-200 transition"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onSetDeleteConfirmId(rec.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 font-bold text-xs transition"
                            >
                              <Trash2 size={13} />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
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
});
