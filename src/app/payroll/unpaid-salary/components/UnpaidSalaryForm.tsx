'use client';

import React, { useState, memo } from 'react';
import {
  FileText,
  User,
  TableProperties,
  CheckSquare,
  Plus,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import {
  UnpaidSalaryData,
  UnpaidSalaryRow,
  computeUnpaidSalaryTotal,
  formatMonthShort,
  formatTakaInWords,
} from '../types';

export interface UnpaidSalaryFormProps {
  formData: UnpaidSalaryData;
  setFormData: React.Dispatch<React.SetStateAction<UnpaidSalaryData>>;
  onResetDocument: () => void;
}

export const UnpaidSalaryForm = memo(function UnpaidSalaryForm({
  formData,
  setFormData,
  onResetDocument,
}: UnpaidSalaryFormProps) {
  const [activeTab, setActiveTab] = useState<'header' | 'dues' | 'signatories'>('dues');

  const computedTotal = computeUnpaidSalaryTotal(formData.rows);

  const updateField = <K extends keyof UnpaidSalaryData>(key: K, val: UnpaidSalaryData[K]) => {
    setFormData((prev) => ({ ...prev, [key]: val }));
  };

  const handleMonthFullChange = (newMonthFull: string) => {
    const short = formatMonthShort(newMonthFull);
    setFormData((prev) => {
      const nextRows = prev.rows.map((r, i) =>
        i === 0 ? { ...r, label: `${newMonthFull} Salary` } : r
      );
      return {
        ...prev,
        salaryMonthFull: newMonthFull,
        salaryMonth: short,
        title: `Regarding payment of salary for the month of ${short}.`,
        rows: nextRows,
      };
    });
  };

  const updateRow = (index: number, patch: Partial<UnpaidSalaryRow>) => {
    setFormData((prev) => {
      const nextRows = prev.rows.map((r, i) => (i === index ? { ...r, ...patch } : r));
      const newTotal = computeUnpaidSalaryTotal(nextRows);
      return {
        ...prev,
        rows: nextRows,
        inWords: prev.isInWordsManual ? prev.inWords : formatTakaInWords(newTotal),
      };
    });
  };

  const addRow = () => {
    setFormData((prev) => ({
      ...prev,
      rows: [
        ...prev.rows,
        {
          id: `custom-${Date.now()}`,
          label: 'Other Payable / Adjustment',
          count: '',
          amount: 0,
          type: 'addition',
          remarks: '',
        },
      ],
    }));
  };

  const removeRow = (index: number) => {
    setFormData((prev) => {
      if (prev.rows.length <= 1) return prev;
      const nextRows = prev.rows.filter((_, i) => i !== index);
      const newTotal = computeUnpaidSalaryTotal(nextRows);
      return {
        ...prev,
        rows: nextRows,
        inWords: prev.isInWordsManual ? prev.inWords : formatTakaInWords(newTotal),
      };
    });
  };

  const updateApproval = (idx: 0 | 1 | 2 | 3, line: 'line1' | 'line2', val: string) => {
    setFormData((prev) => {
      const next: UnpaidSalaryData['approvals'] = [
        { ...prev.approvals[0] },
        { ...prev.approvals[1] },
        { ...prev.approvals[2] },
        { ...prev.approvals[3] },
      ];
      next[idx][line] = val;
      return { ...prev, approvals: next };
    });
  };

  return (
    <div className="space-y-5 print:hidden">
      {/* Sub-tabs */}
      <div className="flex gap-1.5 p-1.5 bg-slate-100/90 rounded-2xl border border-slate-200/80">
        <button
          type="button"
          onClick={() => setActiveTab('header')}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            activeTab === 'header'
              ? 'bg-white text-blue-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <User size={14} />
          <span>Header &amp; Info</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('dues')}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            activeTab === 'dues'
              ? 'bg-white text-blue-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <TableProperties size={14} />
          <span>Dues Table ({formData.rows.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('signatories')}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            activeTab === 'signatories'
              ? 'bg-white text-blue-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <CheckSquare size={14} />
          <span>Bank &amp; Signs</span>
        </button>
      </div>

      {/* TAB 1: Header & Employee Info */}
      {activeTab === 'header' && (
        <div className="space-y-5 animate-in fade-in duration-150">
          <div className="glass-card rounded-3xl p-5 border border-white/80 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-800 font-extrabold text-sm">
                <FileText size={16} className="text-blue-600" />
                <span>Document Header &amp; Month</span>
              </div>
              <button
                type="button"
                onClick={onResetDocument}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-800"
              >
                <RotateCcw size={12} /> Reset All
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Reference No.
                </label>
                <input
                  type="text"
                  value={formData.refNo}
                  onChange={(e) => updateField('refNo', e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono glass-input rounded-xl outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Date (DD/MM/YYYY)
                </label>
                <input
                  type="text"
                  value={formData.date}
                  onChange={(e) => updateField('date', e.target.value)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Salary Month (Auto-syncs Title &amp; Row 1)
                </label>
                <input
                  type="text"
                  value={formData.salaryMonthFull}
                  onChange={(e) => handleMonthFullChange(e.target.value)}
                  placeholder="e.g. November 2026"
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Short Month Tag
                </label>
                <input
                  type="text"
                  value={formData.salaryMonth}
                  onChange={(e) => updateField('salaryMonth', e.target.value)}
                  placeholder="e.g. November'26"
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Document Subject / Title
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => updateField('title', e.target.value)}
                className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Certification Intro Line
              </label>
              <input
                type="text"
                value={formData.introText}
                onChange={(e) => updateField('introText', e.target.value)}
                className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
              />
            </div>
          </div>

          <div className="glass-card rounded-3xl p-5 border border-white/80 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-slate-800 font-extrabold text-sm">
              <User size={16} className="text-indigo-600" />
              <span>Employee Details (Editable)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Employee Name
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  placeholder="e.g. Soniya Akter"
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  ID No.
                </label>
                <input
                  type="text"
                  value={formData.workerId}
                  onChange={(e) => updateField('workerId', e.target.value)}
                  placeholder="e.g. 18683"
                  className="w-full px-3 py-2 text-xs font-mono glass-input rounded-xl outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Designation
                </label>
                <input
                  type="text"
                  value={formData.designation}
                  onChange={(e) => updateField('designation', e.target.value)}
                  placeholder="e.g. Helper"
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Department
                </label>
                <input
                  type="text"
                  value={formData.department}
                  onChange={(e) => updateField('department', e.target.value)}
                  placeholder="e.g. Production"
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Section
                </label>
                <input
                  type="text"
                  value={formData.section}
                  onChange={(e) => updateField('section', e.target.value)}
                  placeholder="Optional section"
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Sub-Section
                </label>
                <input
                  type="text"
                  value={formData.subSection}
                  onChange={(e) => updateField('subSection', e.target.value)}
                  placeholder="Optional sub-section"
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Salary (Gross)
                </label>
                <input
                  type="text"
                  value={formData.salary}
                  onChange={(e) => updateField('salary', e.target.value)}
                  placeholder="Optional gross salary"
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Basic Salary
                </label>
                <input
                  type="text"
                  value={formData.basicSalary}
                  onChange={(e) => updateField('basicSalary', e.target.value)}
                  placeholder="Optional basic salary"
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Company Name
              </label>
              <input
                type="text"
                value={formData.companyName}
                onChange={(e) => updateField('companyName', e.target.value)}
                className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Dues Statement Suffix
              </label>
              <input
                type="text"
                value={formData.companySuffix}
                onChange={(e) => updateField('companySuffix', e.target.value)}
                className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Dues Table */}
      {activeTab === 'dues' && (
        <div className="glass-card rounded-3xl p-5 border border-white/80 shadow-sm space-y-4 animate-in fade-in duration-150">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-800">Payable &amp; Deduction Rows</h3>
              <p className="text-[11px] text-slate-500">
                Edit every Lagend, Count, Amount, Addition/Deduction mode, and Remarks.
              </p>
            </div>
            <button
              type="button"
              onClick={addRow}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition"
            >
              <Plus size={14} /> Add Row
            </button>
          </div>

          <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
            {formData.rows.map((row, idx) => (
              <div
                key={row.id}
                className="p-3 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-slate-500 w-6">#{idx + 1}</span>
                  <input
                    type="text"
                    value={row.label}
                    onChange={(e) => updateRow(idx, { label: e.target.value })}
                    placeholder="Lagend / Particulars"
                    className="flex-1 px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateRow(idx, {
                        type: row.type === 'addition' ? 'deduction' : 'addition',
                      })
                    }
                    className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border transition shrink-0 ${
                      row.type === 'deduction'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                    title="Toggle Addition (+) or Deduction (-)"
                  >
                    {row.type === 'deduction' ? '(-) Deduct' : '(+) Add'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeRow(idx)}
                    disabled={formData.rows.length <= 1}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 transition"
                    title="Delete Row"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 pl-6">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Count</label>
                    <input
                      type="text"
                      value={row.count}
                      onChange={(e) => updateRow(idx, { count: e.target.value })}
                      placeholder="e.g. 26 Days"
                      className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Amount (BDT)</label>
                    <input
                      type="number"
                      value={row.amount || ''}
                      placeholder="0"
                      onChange={(e) =>
                        updateRow(idx, {
                          amount: Number(e.target.value) || 0,
                          amountText: undefined,
                        })
                      }
                      className="w-full px-2 py-1 text-xs font-bold bg-white border border-slate-200 rounded-lg outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Remarks</label>
                    <input
                      type="text"
                      value={row.remarks}
                      onChange={(e) => updateRow(idx, { remarks: e.target.value })}
                      placeholder="Optional"
                      className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Total & Override */}
          <div className="p-3.5 rounded-2xl bg-blue-50/80 border border-blue-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold text-blue-700 uppercase">Computed Net Total</div>
              <div className="text-lg font-extrabold text-slate-900">
                {computedTotal.toLocaleString('en-US')}/= Taka
              </div>
            </div>
            <div className="sm:w-52">
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                Manual Total Override (Optional)
              </label>
              <input
                type="text"
                value={formData.manualTotal || ''}
                onChange={(e) => updateField('manualTotal', e.target.value)}
                placeholder="Leave blank for auto"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-blue-200 rounded-lg outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Bank, Words & Approval Signatories */}
      {activeTab === 'signatories' && (
        <div className="space-y-5 animate-in fade-in duration-150">
          <div className="glass-card rounded-3xl p-5 border border-white/80 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-800">Amount in Words &amp; Bank Info</h3>
              <button
                type="button"
                onClick={() =>
                  setFormData((prev) => ({
                    ...prev,
                    isInWordsManual: !prev.isInWordsManual,
                    inWords: !prev.isInWordsManual
                      ? prev.inWords
                      : formatTakaInWords(computeUnpaidSalaryTotal(prev.rows)),
                  }))
                }
                className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition ${
                  formData.isInWordsManual
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-blue-50 text-blue-700 border-blue-200'
                }`}
              >
                {formData.isInWordsManual ? 'Manual Text (Switch Auto)' : 'Auto Words (Edit Manual)'}
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                In Words (Taka)
              </label>
              <input
                type="text"
                value={
                  formData.isInWordsManual
                    ? formData.inWords
                    : formatTakaInWords(computedTotal)
                }
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    isInWordsManual: true,
                    inWords: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Bank Account Number
              </label>
              <input
                type="text"
                value={formData.bankAccountNo}
                onChange={(e) => updateField('bankAccountNo', e.target.value)}
                placeholder="Enter bank account number or leave blank for underline"
                className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none font-mono"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Declaration Sentence
                </label>
                <input
                  type="text"
                  value={formData.declarationText}
                  onChange={(e) => updateField('declarationText', e.target.value)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Employee Signature Label
                </label>
                <input
                  type="text"
                  value={formData.employeeSignatureLabel}
                  onChange={(e) => updateField('employeeSignatureLabel', e.target.value)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>
            </div>
          </div>

          <div className="glass-card rounded-3xl p-5 border border-white/80 shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-800">4-Column Approval Signatories</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {([0, 1, 2, 3] as const).map((idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2"
                >
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">
                    Signatory #{idx + 1}
                  </div>
                  <input
                    type="text"
                    value={formData.approvals[idx].line1}
                    onChange={(e) => updateApproval(idx, 'line1', e.target.value)}
                    placeholder="Line 1 (e.g. Executive)"
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg outline-none"
                  />
                  <input
                    type="text"
                    value={formData.approvals[idx].line2}
                    onChange={(e) => updateApproval(idx, 'line2', e.target.value)}
                    placeholder="Line 2 (optional, e.g. HR & Admin)"
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
