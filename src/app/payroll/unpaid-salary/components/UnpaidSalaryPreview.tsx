'use client';

import React, { useState, memo } from 'react';
import { Sliders, RotateCcw } from 'lucide-react';
import {
  UnpaidSalaryData,
  UnpaidSalaryRow,
  computeUnpaidSalaryTotal,
  formatTakaAmount,
  formatTakaInWords,
} from '../types';

interface InlineTextProps {
  value: string;
  placeholder?: string;
  onChange: (val: string) => void;
  className?: string;
  inputClassName?: string;
  minWidthClass?: string;
  bold?: boolean;
}

const InlineText = memo(function InlineText({
  value,
  placeholder = '',
  onChange,
  className = '',
  inputClassName = '',
  minWidthClass = 'min-w-[40px]',
  bold = false,
}: InlineTextProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  if (editing) {
    return (
      <input
        type="text"
        autoFocus
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          onChange(e.target.value);
        }}
        onBlur={() => setEditing(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') setEditing(false);
          if (e.key === 'Escape') setEditing(false);
        }}
        style={{ fontFamily: 'inherit', fontSize: 'inherit' }}
        className={`bg-blue-50/90 border border-blue-500 rounded px-1 py-0 text-black outline-none inline-block print:border-none print:bg-transparent ${
          bold ? 'font-bold' : ''
        } ${inputClassName}`}
      />
    );
  }

  return (
    <span
      onClick={() => {
        setDraft(value);
        setEditing(true);
      }}
      title="Click to edit inline"
      className={`cursor-pointer hover:bg-blue-50/80 rounded px-0.5 -mx-0.5 transition-colors inline-block print:hover:bg-transparent print:px-0 print:mx-0 ${
        value ? '' : `${minWidthClass} min-h-[1em]`
      } ${bold ? 'font-bold' : ''} ${className}`}
    >
      {value || placeholder}
    </span>
  );
});

interface InlineAmountProps {
  row: UnpaidSalaryRow;
  onChangeAmount: (amount: number, amountText?: string) => void;
}

const InlineAmountCell = memo(function InlineAmountCell({
  row,
  onChangeAmount,
}: InlineAmountProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const displayText =
    row.amountText !== undefined && row.amountText.trim() !== ''
      ? row.amountText
      : formatTakaAmount(row.amount);

  if (editing) {
    return (
      <input
        type="text"
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          setEditing(false);
          const trimmed = draft.trim();
          if (!trimmed) {
            onChangeAmount(0, undefined);
            return;
          }
          if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
            onChangeAmount(Number(trimmed) || 0, undefined);
          } else {
            const parsedNum = Number(trimmed.replace(/[^0-9.-]/g, ''));
            onChangeAmount(Number.isFinite(parsedNum) ? parsedNum : 0, trimmed);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            (e.target as HTMLInputElement).blur();
          } else if (e.key === 'Escape') {
            setEditing(false);
          }
        }}
        style={{ fontFamily: 'inherit', fontSize: 'inherit' }}
        className="w-full bg-blue-50/90 border border-blue-500 rounded px-1 py-0 text-black outline-none"
      />
    );
  }

  return (
    <div
      onClick={() => {
        setDraft(
          row.amountText !== undefined && row.amountText.trim() !== ''
            ? row.amountText
            : String(row.amount || 0)
        );
        setEditing(true);
      }}
      title="Click to edit amount"
      className="cursor-pointer hover:bg-blue-50/80 rounded px-0.5 -mx-0.5 min-h-[1.2em] w-full print:hover:bg-transparent print:px-0 print:mx-0"
    >
      {displayText}
    </div>
  );
});

export interface UnpaidSalaryPreviewProps {
  formData: UnpaidSalaryData;
  setFormData: React.Dispatch<React.SetStateAction<UnpaidSalaryData>>;
  onResetDocument: () => void;
  mainView: 'list' | 'generator';
  viewMode: 'split' | 'form' | 'preview';
  sheetRef: React.RefObject<HTMLDivElement>;
}

export const UnpaidSalaryPreview = memo(function UnpaidSalaryPreview({
  formData,
  setFormData,
  onResetDocument,
  mainView,
  viewMode,
  sheetRef,
}: UnpaidSalaryPreviewProps) {
  const computedTotal = computeUnpaidSalaryTotal(formData.rows);
  const totalDisplay =
    formData.manualTotal && formData.manualTotal.trim() !== ''
      ? formData.manualTotal
      : formatTakaAmount(computedTotal);

  const inWordsDisplay = formData.isInWordsManual
    ? formData.inWords
    : formatTakaInWords(computedTotal);

  const topPaddingPx = Math.round((formData.padTopMargin ?? 14) * 3.7795);

  const updateField = <K extends keyof UnpaidSalaryData>(key: K, val: UnpaidSalaryData[K]) => {
    setFormData((prev) => ({ ...prev, [key]: val }));
  };

  const updateRowField = (
    index: number,
    patch: Partial<UnpaidSalaryRow>
  ) => {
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
    <div
      id="unpaid-salary-printable-container"
      className={
        mainView === 'list' || viewMode === 'form'
          ? 'fixed -left-[99999px] top-0 pointer-events-none opacity-0 print:static print:block print:opacity-100 print:left-auto print:w-full print:m-0 print:p-0'
          : viewMode === 'preview'
          ? 'max-w-4xl mx-auto space-y-5 w-full print:block print:m-0 print:p-0 print:max-w-none print:w-full print:space-y-0'
          : 'hidden lg:block print:block lg:col-span-7 space-y-5 print:w-full print:m-0 print:p-0 print:space-y-0'
      }
    >
      {/* Top Preview Controls (Screen only) */}
      {mainView === 'generator' && (
        <div className="print:hidden bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-50 text-amber-700 border border-amber-200/70 shrink-0">
              <Sliders size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  Live A4 Unpaid Salary Format
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                  CLICK ANY FIELD TO EDIT
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Exact A4 voucher layout — click any text, table cell, bank line, or signature directly below.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="text-[11px] font-bold text-slate-700 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={formData.showCompanyHeader !== false}
                onChange={(e) => updateField('showCompanyHeader', e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>Show Logo &amp; Company Header</span>
            </label>
            <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
              <span>Top Margin:</span>
              <input
                type="number"
                min={8}
                max={55}
                value={formData.padTopMargin ?? 14}
                onChange={(e) =>
                  updateField('padTopMargin', Math.max(8, Math.min(55, Number(e.target.value) || 14)))
                }
                className="w-14 px-2 py-1 text-xs font-bold border border-slate-200 rounded-lg bg-slate-50 text-slate-800"
              />
              <span className="text-slate-400">mm</span>
            </label>
            <button
              type="button"
              onClick={onResetDocument}
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl transition"
            >
              <RotateCcw size={13} />
              <span>Reset Format</span>
            </button>
          </div>
        </div>
      )}

      {/* A4 Document Sheet Wrapper */}
      <div className="overflow-x-auto pb-4 print:overflow-visible print:pb-0">
        <div
          ref={sheetRef}
          id="unpaid-salary-printable-sheet"
          style={{
            fontFamily: '"Times New Roman", Times, serif',
            fontSize: '15px',
            lineHeight: 1.4,
            color: '#000000',
            paddingTop: `${topPaddingPx}px`,
            paddingBottom: '48px',
            paddingLeft: '90px',
            paddingRight: '90px',
          }}
          className="w-[794px] min-h-[1123px] mx-auto bg-white shadow-xl border border-slate-200 print:w-full print:min-h-0 print:shadow-none print:border-none print:m-0 box-border select-text"
        >
          {/* Settlements-Style Company Logo & Name Header */}
          {formData.showCompanyHeader !== false && (
            <div className="flex items-center justify-between gap-3 mb-5 pb-3 border-b border-black/80">
              <div className="w-[100px] shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.png" alt="MEP Logo" className="h-14 print:h-12 object-contain" />
              </div>
              <div className="flex-1 text-center px-2">
                <div className="text-[18px] leading-snug font-bold uppercase text-black">
                  <InlineText
                    value={formData.companyName}
                    placeholder="MOHAMMADI ELECTRIC WORKS AND MULTI PRODUCTS (MEP) LTD."
                    onChange={(v) => updateField('companyName', v)}
                    bold
                    inputClassName="w-full text-center uppercase"
                  />
                </div>
              </div>
              <div className="w-[100px] shrink-0" />
            </div>
          )}

          {/* Ref & Date Top Row */}
          <div className="flex items-baseline justify-between gap-4">
            <div className="whitespace-nowrap">
              <InlineText
                value={formData.refLabel}
                onChange={(v) => updateField('refLabel', v)}
              />{' '}
              <InlineText
                value={formData.refNo}
                placeholder="MEP/HR&Admin/Settlement/_____"
                onChange={(v) => updateField('refNo', v)}
                inputClassName="w-60"
              />
            </div>
            <div className="whitespace-nowrap text-right">
              <InlineText
                value={formData.dateLabel}
                onChange={(v) => updateField('dateLabel', v)}
              />{' '}
              <InlineText
                value={formData.date}
                placeholder="DD/MM/YYYY"
                onChange={(v) => updateField('date', v)}
                inputClassName="w-28"
              />
            </div>
          </div>

          {/* Centered Title (Regular weight, no underline) */}
          <div className="text-center mt-[20px]">
            <InlineText
              value={formData.title}
              placeholder="Regarding payment of salary for the month of November'26."
              onChange={(v) => updateField('title', v)}
              inputClassName="w-[520px] text-center"
            />
          </div>

          {/* Intro Line */}
          <div className="mt-[22px]">
            <InlineText
              value={formData.introText}
              placeholder="It is hereby certified that,"
              onChange={(v) => updateField('introText', v)}
              inputClassName="w-72"
            />
          </div>

          {/* Employee Information 2-Column Grid */}
          <div className="mt-[20px] grid grid-cols-[59%_41%] gap-x-2">
            <div>
              <span>Name: </span>
              <InlineText
                value={formData.name}
                placeholder=" "
                onChange={(v) => updateField('name', v)}
                minWidthClass="min-w-[140px]"
                inputClassName="w-56"
              />
              {formData.name?.trim() ? ',' : ''}
            </div>
            <div>
              <span>ID No: </span>
              <InlineText
                value={formData.workerId}
                placeholder=" "
                onChange={(v) => updateField('workerId', v)}
                minWidthClass="min-w-[90px]"
                inputClassName="w-28"
              />
            </div>

            <div>
              <span>Designation: </span>
              <InlineText
                value={formData.designation}
                placeholder=" "
                onChange={(v) => updateField('designation', v)}
                minWidthClass="min-w-[120px]"
                inputClassName="w-52"
              />
            </div>
            <div>
              <span>Department: </span>
              <InlineText
                value={formData.department}
                placeholder=" "
                onChange={(v) => updateField('department', v)}
                minWidthClass="min-w-[100px]"
                inputClassName="w-36"
              />
            </div>

            <div>
              <span>Section: </span>
              <InlineText
                value={formData.section}
                placeholder=" "
                onChange={(v) => updateField('section', v)}
                minWidthClass="min-w-[120px]"
                inputClassName="w-52"
              />
            </div>
            <div>
              <span>Sub-Section: </span>
              <InlineText
                value={formData.subSection}
                placeholder=" "
                onChange={(v) => updateField('subSection', v)}
                minWidthClass="min-w-[90px]"
                inputClassName="w-36"
              />
            </div>

            <div>
              <span>Salary: </span>
              <InlineText
                value={formData.salary}
                placeholder=" "
                onChange={(v) => updateField('salary', v)}
                minWidthClass="min-w-[120px]"
                inputClassName="w-40"
              />
            </div>
            <div>
              <span>Basic Salary: </span>
              <InlineText
                value={formData.basicSalary}
                placeholder=" "
                onChange={(v) => updateField('basicSalary', v)}
                minWidthClass="min-w-[90px]"
                inputClassName="w-32"
              />
            </div>
          </div>

          {/* Company & Dues Sentence */}
          <div className="mt-[2px] leading-[1.42]">
            <InlineText
              value={formData.companyPrefix}
              onChange={(v) => updateField('companyPrefix', v)}
              inputClassName="w-24"
            />{' '}
            <InlineText
              value={formData.companyName}
              onChange={(v) => updateField('companyName', v)}
              inputClassName="w-[410px]"
            />
            {', '}
            <InlineText
              value={formData.companySuffix}
              onChange={(v) => updateField('companySuffix', v)}
              inputClassName="w-[440px]"
            />
          </div>

          {/* 5-Column Bordered Table */}
          <table
            className="w-full mt-[14px] border-collapse text-black"
            style={{ tableLayout: 'fixed' }}
          >
            <colgroup>
              <col style={{ width: '7.5%' }} />
              <col style={{ width: '34.5%' }} />
              <col style={{ width: '16.5%' }} />
              <col style={{ width: '21%' }} />
              <col style={{ width: '20.5%' }} />
            </colgroup>
            <thead>
              <tr>
                <th className="border border-black px-1.5 py-[2px] text-center font-bold">
                  <InlineText
                    value={formData.colSl}
                    onChange={(v) => updateField('colSl', v)}
                    bold
                    inputClassName="w-8 text-center"
                  />
                </th>
                <th className="border border-black px-2 py-[2px] text-center font-bold">
                  <InlineText
                    value={formData.colLegend}
                    onChange={(v) => updateField('colLegend', v)}
                    bold
                    inputClassName="w-28 text-center"
                  />
                </th>
                <th className="border border-black px-2 py-[2px] text-center font-bold">
                  <InlineText
                    value={formData.colCount}
                    onChange={(v) => updateField('colCount', v)}
                    bold
                    inputClassName="w-20 text-center"
                  />
                </th>
                <th className="border border-black px-2 py-[2px] text-center font-bold">
                  <InlineText
                    value={formData.colAmount}
                    onChange={(v) => updateField('colAmount', v)}
                    bold
                    inputClassName="w-24 text-center"
                  />
                </th>
                <th className="border border-black px-2 py-[2px] text-center font-bold">
                  <InlineText
                    value={formData.colRemarks}
                    onChange={(v) => updateField('colRemarks', v)}
                    bold
                    inputClassName="w-24 text-center"
                  />
                </th>
              </tr>
            </thead>
            <tbody>
              {formData.rows.map((row, idx) => (
                <tr key={row.id}>
                  <td className="border border-black px-1.5 py-[2px] text-center align-top">
                    {idx + 1}
                  </td>
                  <td className="border border-black px-2 py-[2px] text-left align-top">
                    <InlineText
                      value={row.label}
                      placeholder="Row label"
                      onChange={(v) => updateRowField(idx, { label: v })}
                      minWidthClass="min-w-[100px]"
                      inputClassName="w-full"
                    />
                  </td>
                  <td className="border border-black px-2 py-[2px] text-left align-top">
                    <InlineText
                      value={row.count}
                      placeholder=" "
                      onChange={(v) => updateRowField(idx, { count: v })}
                      minWidthClass="min-w-[60px]"
                      inputClassName="w-full"
                    />
                  </td>
                  <td className="border border-black px-2 py-[2px] text-left align-top">
                    <InlineAmountCell
                      row={row}
                      onChangeAmount={(amount, amountText) =>
                        updateRowField(idx, { amount, amountText })
                      }
                    />
                  </td>
                  <td className="border border-black px-2 py-[2px] text-left align-top">
                    <InlineText
                      value={row.remarks}
                      placeholder=" "
                      onChange={(v) => updateRowField(idx, { remarks: v })}
                      minWidthClass="min-w-[70px]"
                      inputClassName="w-full"
                    />
                  </td>
                </tr>
              ))}
              {/* Total Row */}
              <tr>
                <td className="border border-black px-1.5 py-[2px]">&nbsp;</td>
                <td className="border border-black px-2 py-[2px] text-left">
                  <InlineText
                    value={formData.totalLabel}
                    onChange={(v) => updateField('totalLabel', v)}
                    inputClassName="w-24"
                  />
                </td>
                <td className="border border-black px-2 py-[2px]">&nbsp;</td>
                <td className="border border-black px-2 py-[2px] text-left">
                  <InlineText
                    value={totalDisplay}
                    onChange={(v) => updateField('manualTotal', v)}
                    inputClassName="w-full"
                  />
                </td>
                <td className="border border-black px-2 py-[2px]">&nbsp;</td>
              </tr>
            </tbody>
          </table>

          {/* In words & Bank Account Number */}
          <div className="mt-[26px] grid grid-cols-[175px_14px_1fr] gap-y-[10px] items-baseline">
            <div>
              <InlineText
                value={formData.inWordsLabel}
                onChange={(v) => updateField('inWordsLabel', v)}
                inputClassName="w-40"
              />
            </div>
            <div>:</div>
            <div>
              <InlineText
                value={inWordsDisplay}
                placeholder="Zero Taka only."
                onChange={(v) =>
                  setFormData((prev) => ({
                    ...prev,
                    isInWordsManual: true,
                    inWords: v,
                  }))
                }
                minWidthClass="min-w-[260px]"
                inputClassName="w-full"
              />
            </div>

            <div>
              <InlineText
                value={formData.bankAccountLabel}
                onChange={(v) => updateField('bankAccountLabel', v)}
                inputClassName="w-40"
              />
            </div>
            <div>:</div>
            <div>
              <span className="inline-block min-w-[265px] border-b border-black leading-[1.2] pb-[1px]">
                <InlineText
                  value={formData.bankAccountNo}
                  placeholder=" "
                  onChange={(v) => updateField('bankAccountNo', v)}
                  minWidthClass="min-w-[255px]"
                  inputClassName="w-64"
                />
              </span>
            </div>
          </div>

          {/* Receipt Declaration */}
          <div className="mt-[34px]">
            <InlineText
              value={formData.declarationText}
              onChange={(v) => updateField('declarationText', v)}
              inputClassName="w-[420px]"
            />
          </div>

          {/* Employee Signature */}
          <div className="mt-[44px]">
            <div className="w-[140px] border-t border-black pt-[4px]">
              <InlineText
                value={formData.employeeSignatureLabel}
                onChange={(v) => updateField('employeeSignatureLabel', v)}
                inputClassName="w-32"
              />
            </div>
          </div>

          {/* 4-Column Approval Signatures */}
          <div className="mt-[60px] grid grid-cols-[1.05fr_0.95fr_1.35fr_0.9fr] gap-6 items-start">
            {([0, 1, 2, 3] as const).map((idx) => {
              const block = formData.approvals[idx];
              const lineWidthClass =
                idx === 2 ? 'w-[148px]' : idx === 0 ? 'w-[92px]' : idx === 1 ? 'w-[92px]' : 'w-[86px]';
              return (
                <div key={idx}>
                  <div className={`${lineWidthClass} border-t border-black pt-[4px]`}>
                    <div>
                      <InlineText
                        value={block.line1}
                        placeholder="Title"
                        onChange={(v) => updateApproval(idx, 'line1', v)}
                        minWidthClass="min-w-[70px]"
                        inputClassName="w-full"
                      />
                    </div>
                    {(block.line2 || idx === 0 || idx === 2) && (
                      <div>
                        <InlineText
                          value={block.line2}
                          placeholder=" "
                          onChange={(v) => updateApproval(idx, 'line2', v)}
                          minWidthClass="min-w-[70px]"
                          inputClassName="w-full"
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
});
