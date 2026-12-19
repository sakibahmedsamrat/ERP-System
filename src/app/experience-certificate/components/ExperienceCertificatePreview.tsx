'use client';

import React, { useState, memo } from 'react';
import { Sliders, RotateCcw } from 'lucide-react';
import {
  ExperienceCertificateData,
  cleanCompanyDisplayName,
  cleanDepartmentName,
  getIndefiniteArticle,
  getPronouns,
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
  minWidthClass = 'min-w-[36px]',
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
          if (e.key === 'Enter' || e.key === 'Escape') setEditing(false);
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
      className={`cursor-pointer hover:bg-blue-50/80 rounded px-0.5 -mx-0.5 transition-colors inline print:hover:bg-transparent print:px-0 print:mx-0 ${
        value ? '' : `inline-block ${minWidthClass} min-h-[1em]`
      } ${bold ? 'font-bold' : ''} ${className}`}
    >
      {value || placeholder}
    </span>
  );
});

export interface ExperienceCertificatePreviewProps {
  formData: ExperienceCertificateData;
  setFormData: React.Dispatch<React.SetStateAction<ExperienceCertificateData>>;
  onResetDocument: () => void;
  mainView: 'list' | 'generator';
  viewMode: 'split' | 'form' | 'preview';
  sheetRef: React.RefObject<HTMLDivElement>;
}

/**
 * Renders text with every occurrence of `highlightName` bolded cleanly.
 */
function renderWithBoldName(text: string, highlightName: string): React.ReactNode {
  const cleanName = (highlightName || '').trim();
  if (!cleanName || !text.includes(cleanName)) return text;
  const parts = text.split(cleanName);
  return parts.map((part, idx) => (
    <React.Fragment key={idx}>
      {part}
      {idx < parts.length - 1 && <strong className="font-bold">{cleanName}</strong>}
    </React.Fragment>
  ));
}

export const ExperienceCertificatePreview = memo(function ExperienceCertificatePreview({
  formData,
  setFormData,
  onResetDocument,
  mainView,
  viewMode,
  sheetRef,
}: ExperienceCertificatePreviewProps) {
  const updateField = <K extends keyof ExperienceCertificateData>(
    key: K,
    val: ExperienceCertificateData[K]
  ) => {
    setFormData((prev) => ({ ...prev, [key]: val }));
  };

  const topPaddingPx = Math.round((formData.padTopMargin ?? 34) * 3.7795);
  const pronouns = getPronouns(formData.gender || 'male');
  const displayName = (formData.name || '').trim() || '[Employee Name]';
  const company = cleanCompanyDisplayName(formData.companyName);
  const designation = (formData.designation || '').trim() || '[Designation]';
  const article = getIndefiniteArticle(designation, formData.articleOverride);
  const dept = cleanDepartmentName(formData.department) || '[Department]';
  const verb = (formData.employmentStatusVerb || '').trim() || 'was employed';
  const start = (formData.startDate || '').trim() || '[Start Date]';
  const end = (formData.endDate || '').trim() || '[End Date]';
  const empId = (formData.workerId || '').trim() || '[ID]';

  return (
    <div
      id="exp-cert-printable-container"
      className={
        mainView === 'list' || viewMode === 'form'
          ? 'fixed -left-[99999px] top-0 pointer-events-none opacity-0 print:static print:block print:opacity-100 print:left-auto print:w-full print:m-0 print:p-0'
          : viewMode === 'preview'
          ? 'max-w-4xl mx-auto space-y-5 w-full print:block print:m-0 print:p-0 print:max-w-none print:w-full print:space-y-0'
          : 'hidden lg:block print:block lg:col-span-7 space-y-5 print:w-full print:m-0 print:p-0 print:space-y-0'
      }
    >
      {/* Screen-only Preview Controls */}
      {mainView === 'generator' && (
        <div className="print:hidden bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-50 text-amber-700 border border-amber-200/70 shrink-0">
              <Sliders size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  Live A4 Experience Certificate
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                  OFFICIAL PAD DEFAULT
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Click any text on the certificate to edit inline. Matches the official A4 PDF layout.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="text-[11px] font-bold text-slate-700 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={Boolean(formData.showCompanyHeader)}
                onChange={(e) => updateField('showCompanyHeader', e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>Show Logo Header</span>
            </label>
            <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
              <span>Top Pad:</span>
              <input
                type="number"
                min={10}
                max={60}
                value={formData.padTopMargin ?? 34}
                onChange={(e) =>
                  updateField(
                    'padTopMargin',
                    Math.max(10, Math.min(60, Number(e.target.value) || 34))
                  )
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
              <span>Reset</span>
            </button>
          </div>
        </div>
      )}

      {/* A4 Document Sheet Wrapper */}
      <div className="overflow-x-auto pb-4 print:overflow-visible print:pb-0">
        <div
          ref={sheetRef}
          id="exp-cert-printable-sheet"
          style={{
            fontFamily: '"Times New Roman", Times, serif',
            fontSize: '15.5px',
            lineHeight: 1.48,
            color: '#000000',
            paddingTop: `${topPaddingPx}px`,
            paddingBottom: '64px',
            paddingLeft: '96px',
            paddingRight: '96px',
          }}
          className="w-[794px] min-h-[1123px] mx-auto bg-white shadow-xl border border-slate-200 print:w-full print:min-h-[297mm] print:shadow-none print:border-none print:m-0 box-border select-text"
        >
          {/* Optional Logo & Company Header (off by default to match Official Pad PDF) */}
          {formData.showCompanyHeader && (
            <div className="flex items-center justify-between gap-3 mb-8 pb-3 border-b border-black/80">
              <div className="w-[96px] shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.png" alt="MEP Logo" className="h-14 print:h-12 object-contain" />
              </div>
              <div className="flex-1 text-center px-2">
                <div className="text-[19px] leading-snug font-bold uppercase text-black">
                  <InlineText
                    value={formData.headerCompanyName || formData.companyName}
                    placeholder="MEP GROUP"
                    onChange={(v) => updateField('headerCompanyName', v)}
                    bold
                    inputClassName="w-full text-center uppercase"
                  />
                </div>
              </div>
              <div className="w-[96px] shrink-0" />
            </div>
          )}

          {/* Ref & Date Top Row */}
          <div className="flex items-baseline justify-between gap-4 text-[15.5px]">
            <div className="font-bold whitespace-nowrap">
              <InlineText
                value={formData.refLabel}
                onChange={(v) => updateField('refLabel', v)}
                bold
              />{' '}
              <InlineText
                value={formData.refNo}
                placeholder="MEP/HR/2026/ 411"
                onChange={(v) => updateField('refNo', v)}
                bold
                inputClassName="w-56"
              />
            </div>
            <div className="whitespace-nowrap text-right">
              <InlineText
                value={formData.dateLabel}
                onChange={(v) => updateField('dateLabel', v)}
              />{' '}
              <InlineText
                value={formData.certificateDate}
                placeholder="14 December 2026"
                onChange={(v) => updateField('certificateDate', v)}
                inputClassName="w-40 text-right"
              />
            </div>
          </div>

          {/* Centered Title — border-bottom prevents Chrome print/PDF strikethrough artifact */}
          <div className="text-center mt-[46px]">
            <span
              className="inline-block font-bold text-[20px] leading-[1.3] pb-[3px] text-black"
              style={{ borderBottom: '1.8px solid #000000' }}
            >
              <InlineText
                value={formData.title}
                placeholder="To Whom It May Concern"
                onChange={(v) => updateField('title', v)}
                bold
                inputClassName="w-72 text-center"
              />
            </span>
          </div>

          {/* Certificate Body Paragraphs */}
          <div className="mt-[48px] space-y-[22px] text-[15.5px] leading-[1.52] text-justify text-black">
            {formData.useCustomBody ? (
              <>
                <p>{renderWithBoldName(formData.customParagraph1 || '', formData.name)}</p>
                <p>{renderWithBoldName(formData.customParagraph2 || '', formData.name)}</p>
                <p className="text-left">{renderWithBoldName(formData.customParagraph3 || '', formData.name)}</p>
              </>
            ) : (
              <>
                {/* Paragraph 1 */}
                <p>
                  <span>This is to certify that </span>
                  <strong className="font-bold">
                    <InlineText
                      value={formData.name}
                      placeholder="[Employee Name]"
                      onChange={(v) => updateField('name', v)}
                      bold
                      inputClassName="w-48"
                    />
                  </strong>
                  <span> </span>
                  <InlineText
                    value={verb}
                    onChange={(v) => updateField('employmentStatusVerb', v)}
                    inputClassName="w-32"
                  />
                  <span> at </span>
                  <InlineText
                    value={company}
                    onChange={(v) => updateField('companyName', v)}
                    inputClassName="w-44"
                  />
                  <span> as {article} </span>
                  <InlineText
                    value={designation}
                    onChange={(v) => updateField('designation', v)}
                    inputClassName="w-36"
                  />
                  <span> in the </span>
                  <InlineText
                    value={dept}
                    onChange={(v) => updateField('department', v)}
                    inputClassName="w-36"
                  />
                  <span> Department since </span>
                  <InlineText
                    value={start}
                    onChange={(v) => updateField('startDate', v)}
                    inputClassName="w-36"
                  />
                  <span>, till </span>
                  <InlineText
                    value={end}
                    onChange={(v) => updateField('endDate', v)}
                    inputClassName="w-36"
                  />
                  <span>. {pronouns.possessiveCap} Employee ID is </span>
                  <InlineText
                    value={empId}
                    onChange={(v) => updateField('workerId', v)}
                    inputClassName="w-20"
                  />
                  <span>.</span>
                </p>

                {/* Paragraph 2 */}
                <p>
                  <span>Throughout {pronouns.possessive} tenure with us, </span>
                  <strong className="font-bold">{displayName}</strong>
                  <span>
                    {' '}
                    demonstrated professionalism, extensive knowledge in {pronouns.possessive} field, and a strong work ethic.{' '}
                    {pronouns.subject} maintained a good rapport with {pronouns.possessive} colleagues, consistently displaying politeness and friendliness toward all members of the company.
                  </span>
                </p>

                {/* Paragraph 3 */}
                <p className="text-left">
                  <span>
                    We wish {pronouns.object} continued success in all {pronouns.possessive} future endeavors.
                  </span>
                </p>
              </>
            )}
          </div>

          {/* Left-Aligned Authorized Signatory Block */}
          <div className="mt-[92px] text-[15.5px] leading-[1.38] text-black">
            <div className="w-[225px] border-t border-black pt-[6px]">
              <div className="font-bold">
                <InlineText
                  value={formData.signatoryName}
                  placeholder="Sajjad Hossen"
                  onChange={(v) => updateField('signatoryName', v)}
                  bold
                  inputClassName="w-52"
                />
              </div>
              <div>
                <InlineText
                  value={formData.signatoryTitle}
                  placeholder="Sr. Deputy Manager"
                  onChange={(v) => updateField('signatoryTitle', v)}
                  inputClassName="w-52"
                />
              </div>
              <div>
                <InlineText
                  value={formData.signatoryDepartment}
                  placeholder="HR & Admin"
                  onChange={(v) => updateField('signatoryDepartment', v)}
                  inputClassName="w-52"
                />
              </div>
              <div>
                <InlineText
                  value={formData.signatoryOrg}
                  placeholder="MEP Group."
                  onChange={(v) => updateField('signatoryOrg', v)}
                  inputClassName="w-52"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
