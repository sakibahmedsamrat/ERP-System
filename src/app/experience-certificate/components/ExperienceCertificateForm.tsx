'use client';

import React, { useState, memo } from 'react';
import {
  FileText,
  User,
  AlignLeft,
  PenTool,
  RotateCcw,
} from 'lucide-react';
import {
  ExperienceCertificateData,
  GenderPronounKey,
  buildExperienceParagraphs,
  formatCertificateBodyDate,
  formatCertificateHeaderDate,
} from '../types';

export interface ExperienceCertificateFormProps {
  formData: ExperienceCertificateData;
  setFormData: React.Dispatch<React.SetStateAction<ExperienceCertificateData>>;
  selectedWorkerCompany?: string | null;
  onResetDocument: () => void;
}

export const ExperienceCertificateForm = memo(function ExperienceCertificateForm({
  formData,
  setFormData,
  selectedWorkerCompany,
  onResetDocument,
}: ExperienceCertificateFormProps) {
  const [activeTab, setActiveTab] = useState<'info' | 'text' | 'signatory'>('info');

  const updateField = <K extends keyof ExperienceCertificateData>(
    key: K,
    val: ExperienceCertificateData[K]
  ) => {
    setFormData((prev) => ({ ...prev, [key]: val }));
  };

  const generated = buildExperienceParagraphs(formData);

  const handleToggleCustomBody = () => {
    setFormData((prev) => {
      if (!prev.useCustomBody) {
        const auto = buildExperienceParagraphs(prev);
        return {
          ...prev,
          useCustomBody: true,
          customParagraph1: prev.customParagraph1?.trim() ? prev.customParagraph1 : auto.p1Text,
          customParagraph2: prev.customParagraph2?.trim() ? prev.customParagraph2 : auto.p2Text,
          customParagraph3: prev.customParagraph3?.trim() ? prev.customParagraph3 : auto.p3Text,
        };
      }
      return {
        ...prev,
        useCustomBody: false,
      };
    });
  };

  return (
    <div className="space-y-5 print:hidden">
      {/* Sub-tabs */}
      <div className="flex gap-1.5 p-1.5 bg-slate-100/90 rounded-2xl border border-slate-200/80">
        <button
          type="button"
          onClick={() => setActiveTab('info')}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            activeTab === 'info'
              ? 'bg-white text-blue-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <User size={14} />
          <span>Header &amp; Info</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('text')}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            activeTab === 'text'
              ? 'bg-white text-blue-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <AlignLeft size={14} />
          <span>Letter Body</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('signatory')}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            activeTab === 'signatory'
              ? 'bg-white text-blue-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <PenTool size={14} />
          <span>Signatory &amp; Pad</span>
        </button>
      </div>

      {/* TAB 1: Header & Employee Info */}
      {activeTab === 'info' && (
        <div className="space-y-5 animate-in fade-in duration-150">
          <div className="glass-card rounded-3xl p-5 border border-white/80 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-800 font-extrabold text-sm">
                <FileText size={16} className="text-blue-600" />
                <span>Reference &amp; Issue Date</span>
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
                  placeholder="MEP/HR/2026/ 411"
                  className="w-full px-3 py-2 text-xs font-mono font-bold glass-input rounded-xl outline-none"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-600 uppercase">
                    Certificate Date
                  </label>
                  <button
                    type="button"
                    onClick={() => updateField('certificateDate', formatCertificateHeaderDate())}
                    className="text-[10px] font-bold text-blue-600 hover:underline"
                  >
                    Today
                  </button>
                </div>
                <input
                  type="text"
                  value={formData.certificateDate}
                  onChange={(e) => updateField('certificateDate', e.target.value)}
                  placeholder="14 December 2026"
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Heading / Title
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => updateField('title', e.target.value)}
                  placeholder="To Whom It May Concern"
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Status
                </label>
                <select
                  value={formData.status}
                  onChange={(e) =>
                    updateField('status', e.target.value === 'DRAFT' ? 'DRAFT' : 'ISSUED')
                  }
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none font-bold"
                >
                  <option value="ISSUED">ISSUED</option>
                  <option value="DRAFT">DRAFT</option>
                </select>
              </div>
            </div>
          </div>

          <div className="glass-card rounded-3xl p-5 border border-white/80 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-slate-800 font-extrabold text-sm">
              <User size={16} className="text-indigo-600" />
              <span>Employee &amp; Tenure Details</span>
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
                  placeholder="e.g. Sakib Ahmed Samrat"
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Employee ID
                </label>
                <input
                  type="text"
                  value={formData.workerId}
                  onChange={(e) => updateField('workerId', e.target.value)}
                  placeholder="e.g. 4917"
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
                  placeholder="e.g. Executive"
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
                  placeholder="e.g. HR & Admin"
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">
                  Company Name (in letter body)
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateField('companyName', 'MEP Group')}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md border transition ${
                      formData.companyName === 'MEP Group'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                    }`}
                  >
                    MEP Group
                  </button>
                  {selectedWorkerCompany && selectedWorkerCompany !== 'MEP Group' && (
                    <button
                      type="button"
                      onClick={() => updateField('companyName', selectedWorkerCompany)}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md border transition truncate max-w-[170px] ${
                        formData.companyName === selectedWorkerCompany
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                      }`}
                      title={selectedWorkerCompany}
                    >
                      Sister Concern
                    </button>
                  )}
                </div>
              </div>
              <input
                type="text"
                value={formData.companyName}
                onChange={(e) => updateField('companyName', e.target.value)}
                placeholder="MEP Group"
                className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-600 uppercase">
                    Joining / Start Date
                  </label>
                  <input
                    type="date"
                    onChange={(e) => {
                      if (e.target.value) {
                        updateField('startDate', formatCertificateBodyDate(e.target.value));
                      }
                    }}
                    className="text-[10px] text-slate-500 bg-transparent outline-none cursor-pointer"
                    title="Pick date"
                  />
                </div>
                <input
                  type="text"
                  value={formData.startDate}
                  onChange={(e) => updateField('startDate', e.target.value)}
                  placeholder="June 14, 2026"
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-600 uppercase">
                    End / Last Working Date
                  </label>
                  <input
                    type="date"
                    onChange={(e) => {
                      if (e.target.value) {
                        updateField('endDate', formatCertificateBodyDate(e.target.value));
                      }
                    }}
                    className="text-[10px] text-slate-500 bg-transparent outline-none cursor-pointer"
                    title="Pick date"
                  />
                </div>
                <input
                  type="text"
                  value={formData.endDate}
                  onChange={(e) => updateField('endDate', e.target.value)}
                  placeholder="December 14, 2026"
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Pronoun / Gender
                </label>
                <select
                  value={formData.gender}
                  onChange={(e) => updateField('gender', e.target.value as GenderPronounKey)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none font-semibold"
                >
                  <option value="male">Male (He / His / Him)</option>
                  <option value="female">Female (She / Her)</option>
                  <option value="neutral">Neutral (They / Their)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Article (a / an)
                </label>
                <select
                  value={formData.articleOverride || ''}
                  onChange={(e) => updateField('articleOverride', e.target.value)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                >
                  <option value="">Auto</option>
                  <option value="a">a</option>
                  <option value="an">an</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Employment Phrase
                </label>
                <input
                  type="text"
                  value={formData.employmentStatusVerb}
                  onChange={(e) => updateField('employmentStatusVerb', e.target.value)}
                  placeholder="was employed"
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Letter Body Paragraphs */}
      {activeTab === 'text' && (
        <div className="glass-card rounded-3xl p-5 border border-white/80 shadow-sm space-y-4 animate-in fade-in duration-150">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-800">Certificate Paragraphs</h3>
              <p className="text-[11px] text-slate-500">
                Auto-syncs with employee fields, or switch to Custom mode to rewrite freely.
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggleCustomBody}
              className={`text-[11px] font-bold px-3 py-1.5 rounded-xl border transition ${
                formData.useCustomBody
                  ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                  : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
              }`}
            >
              {formData.useCustomBody ? 'Custom Mode (Switch to Auto)' : 'Auto Mode (Edit Text Freely)'}
            </button>
          </div>

          {!formData.useCustomBody ? (
            <div className="space-y-3 text-xs text-slate-700 bg-slate-50 rounded-2xl p-4 border border-slate-200/80 leading-relaxed">
              <p>{generated.p1Text}</p>
              <p>{generated.p2Text}</p>
              <p>{generated.p3Text}</p>
              <p className="text-[11px] text-slate-500 pt-1">
                Tip: Switch to <strong>Auto Mode (Edit Text Freely)</strong> above to customize any sentence manually while keeping bold employee names on the auto view.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-600 uppercase">Paragraph 1</label>
                  <button
                    type="button"
                    onClick={() => updateField('customParagraph1', generated.p1Text)}
                    className="text-[10px] font-bold text-blue-600 hover:underline"
                  >
                    Reset from fields
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={formData.customParagraph1 || ''}
                  onChange={(e) => updateField('customParagraph1', e.target.value)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none leading-relaxed"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-600 uppercase">Paragraph 2</label>
                  <button
                    type="button"
                    onClick={() => updateField('customParagraph2', generated.p2Text)}
                    className="text-[10px] font-bold text-blue-600 hover:underline"
                  >
                    Reset from fields
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={formData.customParagraph2 || ''}
                  onChange={(e) => updateField('customParagraph2', e.target.value)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none leading-relaxed"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-600 uppercase">Paragraph 3</label>
                  <button
                    type="button"
                    onClick={() => updateField('customParagraph3', generated.p3Text)}
                    className="text-[10px] font-bold text-blue-600 hover:underline"
                  >
                    Reset from fields
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={formData.customParagraph3 || ''}
                  onChange={(e) => updateField('customParagraph3', e.target.value)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none leading-relaxed"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Signatory & Pad Margins */}
      {activeTab === 'signatory' && (
        <div className="space-y-5 animate-in fade-in duration-150">
          <div className="glass-card rounded-3xl p-5 border border-white/80 shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-800">Authorized Signatory</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Signatory Name
                </label>
                <input
                  type="text"
                  value={formData.signatoryName}
                  onChange={(e) => updateField('signatoryName', e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold glass-input rounded-xl outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Designation
                </label>
                <input
                  type="text"
                  value={formData.signatoryTitle}
                  onChange={(e) => updateField('signatoryTitle', e.target.value)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Department
                </label>
                <input
                  type="text"
                  value={formData.signatoryDepartment}
                  onChange={(e) => updateField('signatoryDepartment', e.target.value)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Organization
                </label>
                <input
                  type="text"
                  value={formData.signatoryOrg}
                  onChange={(e) => updateField('signatoryOrg', e.target.value)}
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none"
                />
              </div>
            </div>
          </div>

          <div className="glass-card rounded-3xl p-5 border border-white/80 shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-800">Official Pad &amp; Letterhead Print Settings</h3>
            <label className="flex items-center gap-2.5 text-xs font-bold text-slate-700 cursor-pointer select-none p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <input
                type="checkbox"
                checked={Boolean(formData.showCompanyHeader)}
                onChange={(e) => updateField('showCompanyHeader', e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>Show MEP Logo &amp; Company Header (for blank plain paper)</span>
            </label>

            {formData.showCompanyHeader && (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Letterhead Company Name
                </label>
                <input
                  type="text"
                  value={formData.headerCompanyName || formData.companyName}
                  onChange={(e) => updateField('headerCompanyName', e.target.value)}
                  placeholder="MEP Group"
                  className="w-full px-3 py-2 text-xs glass-input rounded-xl outline-none uppercase font-bold"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Top Blank Clearance Margin: <span className="text-blue-700">{formData.padTopMargin ?? 34} mm</span>
              </label>
              <input
                type="range"
                min={10}
                max={60}
                value={formData.padTopMargin ?? 34}
                onChange={(e) => updateField('padTopMargin', Number(e.target.value) || 34)}
                className="w-full accent-blue-600"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-semibold mt-1">
                <span>10mm (Tight)</span>
                <span>34mm (Official Pad Default)</span>
                <span>60mm (Large Header)</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
