'use client';

import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Clock,
  GraduationCap,
  MapPin,
  User,
  Users,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import EmployeeSelect from '@/components/EmployeeSelect';
import {
  CUSTOM_TRAINING_VALUE,
  TRAINING_CATALOG,
  calculateDurationHours,
  findCatalogItemByTitle,
  formatDurationLabel,
  parsePendingWorkerIdList,
} from './catalog';

export interface TrainingFormWorker {
  id: string;
  name: string;
  workerId: string;
  designation?: string | null;
}

export interface TrainingFormProps {
  mode: 'create' | 'edit';
  action: (formData: FormData) => Promise<void>;
  initialValues?: {
    title?: string;
    description?: string | null;
    startDateInput?: string;
    endDateInput?: string;
    location?: string | null;
    status?: string;
    trainer?: TrainingFormWorker | null;
    workers?: TrainingFormWorker[];
    pendingWorkerIds?: string[];
  };
}

export default function TrainingForm({
  mode,
  action,
  initialValues,
}: TrainingFormProps) {
  const initialTitle = initialValues?.title || '';
  const matchedInitial = findCatalogItemByTitle(initialTitle);

  const [selectedOption, setSelectedOption] = useState<string>(() => {
    if (!initialTitle) return '';
    return matchedInitial ? matchedInitial.title : CUSTOM_TRAINING_VALUE;
  });
  const [customTitle, setCustomTitle] = useState<string>(() => {
    if (!initialTitle || matchedInitial) return '';
    return initialTitle;
  });
  const [description, setDescription] = useState<string>(
    initialValues?.description || ''
  );
  const [startDateTime, setStartDateTime] = useState<string>(
    initialValues?.startDateInput || ''
  );
  const [endDateTime, setEndDateTime] = useState<string>(
    initialValues?.endDateInput || ''
  );
  const [location, setLocation] = useState<string>(
    initialValues?.location || ''
  );
  const [status, setStatus] = useState<string>(
    initialValues?.status || 'SCHEDULED'
  );
  const [pendingIdsRaw, setPendingIdsRaw] = useState<string>(() =>
    Array.isArray(initialValues?.pendingWorkerIds)
      ? initialValues.pendingWorkerIds.join(', ')
      : ''
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [autoFilledNotice, setAutoFilledNotice] = useState<boolean>(false);

  const parsedPendingIds = useMemo(
    () => parsePendingWorkerIdList(pendingIdsRaw),
    [pendingIdsRaw]
  );

  const effectiveTitle =
    selectedOption === CUSTOM_TRAINING_VALUE ? customTitle : selectedOption;

  const durationHours = useMemo(() => {
    if (!startDateTime || !endDateTime) return 0;
    const s = new Date(`${startDateTime}:00+06:00`);
    const e = new Date(`${endDateTime}:00+06:00`);
    return calculateDurationHours(s, e);
  }, [startDateTime, endDateTime]);

  const isEndBeforeStart = useMemo(() => {
    if (!startDateTime || !endDateTime) return false;
    const s = new Date(`${startDateTime}:00+06:00`);
    const e = new Date(`${endDateTime}:00+06:00`);
    if (isNaN(s.getTime()) || isNaN(e.getTime())) return false;
    return e.getTime() <= s.getTime();
  }, [startDateTime, endDateTime]);

  const handleTitleSelect = (value: string) => {
    setSelectedOption(value);
    setValidationError(null);
    if (value === CUSTOM_TRAINING_VALUE) {
      setAutoFilledNotice(false);
      return;
    }
    const found = findCatalogItemByTitle(value);
    if (found) {
      setDescription(found.description);
      setAutoFilledNotice(true);
      setTimeout(() => setAutoFilledNotice(false), 3000);
    } else {
      setAutoFilledNotice(false);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    setValidationError(null);
    if (!effectiveTitle.trim()) {
      e.preventDefault();
      setValidationError('Please select a Training Title or enter a custom title.');
      return;
    }
    if (!startDateTime) {
      e.preventDefault();
      setValidationError('Please enter the Training Start Date & Time.');
      return;
    }
    if (!endDateTime) {
      e.preventDefault();
      setValidationError('Please enter the Training End Date & Time.');
      return;
    }
    if (isEndBeforeStart) {
      e.preventDefault();
      setValidationError('End Date & Time must be after Start Date & Time.');
    }
  };

  return (
    <form action={action} onSubmit={handleSubmit} className="space-y-5">
      {/* Hidden canonical title submitted in FormData */}
      <input type="hidden" name="title" value={effectiveTitle.trim()} />

      {validationError && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0 text-rose-600" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Training Title Fixed Dropdown */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1.5">
          <GraduationCap size={14} className="text-blue-600" />
          <span>Training Title *</span>
        </label>
        <select
          value={selectedOption}
          onChange={(e) => handleTitleSelect(e.target.value)}
          required
          className="w-full text-sm border border-slate-200/80 rounded-xl px-4 py-2.5 bg-white/80 backdrop-blur-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition font-semibold text-slate-900"
        >
          <option value="" disabled>
            -- Select Training Title --
          </option>
          {TRAINING_CATALOG.map((item) => (
            <option key={item.title} value={item.title}>
              {item.title}
            </option>
          ))}
          <option value={CUSTOM_TRAINING_VALUE}>Other / Custom Training...</option>
        </select>

        {selectedOption === CUSTOM_TRAINING_VALUE && (
          <input
            type="text"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            required
            placeholder="Enter custom training title..."
            className="mt-2.5 w-full text-sm border border-blue-200 rounded-xl px-4 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition font-medium text-slate-900 placeholder:text-slate-400"
          />
        )}
      </div>

      {/* Auto-filled Description & Objectives */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
            Description &amp; Objectives
          </label>
          {autoFilledNotice && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
              <Sparkles size={11} /> Auto-filled from catalog
            </span>
          )}
        </div>
        <textarea
          name="description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Select a Training Title above to auto-fill topics & objectives, or edit freely..."
          className="w-full text-sm border border-slate-200/80 rounded-xl px-4 py-2.5 bg-white/70 backdrop-blur-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition font-medium text-slate-900 placeholder:text-slate-400"
        />
      </div>

      {/* Start Date & Time + End Date & Time */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1.5">
            <Calendar size={14} className="text-blue-600" />
            <span>Start Date &amp; Time *</span>
          </label>
          <input
            type="datetime-local"
            name="date"
            value={startDateTime}
            onChange={(e) => {
              const nextStart = e.target.value;
              setStartDateTime(nextStart);
              setValidationError(null);
              // Smart default: if end time is empty, auto-suggest +1 hour
              if (!endDateTime && nextStart) {
                const startObj = new Date(`${nextStart}:00+06:00`);
                if (!isNaN(startObj.getTime())) {
                  const endObj = new Date(startObj.getTime() + 60 * 60 * 1000);
                  const dhakaEnd = new Date(endObj.getTime() + 6 * 60 * 60 * 1000);
                  setEndDateTime(dhakaEnd.toISOString().slice(0, 16));
                }
              }
            }}
            required
            className="w-full text-sm border border-slate-200/80 rounded-xl px-4 py-2.5 bg-white/70 backdrop-blur-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition font-medium text-slate-900"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1.5">
            <Clock size={14} className="text-indigo-600" />
            <span>End Date &amp; Time *</span>
          </label>
          <input
            type="datetime-local"
            name="endDate"
            value={endDateTime}
            onChange={(e) => {
              setEndDateTime(e.target.value);
              setValidationError(null);
            }}
            required
            className={`w-full text-sm border rounded-xl px-4 py-2.5 bg-white/70 backdrop-blur-sm focus:bg-white focus:outline-none focus:ring-2 transition font-medium text-slate-900 ${
              isEndBeforeStart
                ? 'border-rose-400 focus:ring-rose-500/20 focus:border-rose-500'
                : 'border-slate-200/80 focus:ring-blue-500/20 focus:border-blue-600'
            }`}
          />
        </div>
      </div>

      {/* Live Duration Readout */}
      {(startDateTime || endDateTime) && (
        <div
          className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
            isEndBeforeStart
              ? 'bg-rose-50 border-rose-200 text-rose-700'
              : durationHours > 0
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-slate-50 border-slate-200 text-slate-600'
          }`}
        >
          <span className="flex items-center gap-1.5">
            {isEndBeforeStart ? (
              <AlertCircle size={15} />
            ) : durationHours > 0 ? (
              <CheckCircle2 size={15} />
            ) : (
              <Clock size={15} />
            )}
            {isEndBeforeStart
              ? 'End time must be later than Start time'
              : durationHours > 0
              ? `Training Duration: ${formatDurationLabel(durationHours)} (${durationHours.toFixed(2)} hrs)`
              : 'Select both Start and End time to calculate duration'}
          </span>
          <span className="text-[10px] uppercase tracking-wider opacity-75">
            Asia/Dhaka (UTC+6)
          </span>
        </div>
      )}

      {/* Location & Status */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1.5">
            <MapPin size={14} className="text-blue-600" />
            <span>Location / Venue</span>
          </label>
          <input
            type="text"
            name="location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Training Hall A, Barishal Plant"
            className="w-full text-sm border border-slate-200/80 rounded-xl px-4 py-2.5 bg-white/70 backdrop-blur-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition font-medium text-slate-900 placeholder:text-slate-400"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1.5">
            <CheckCircle2 size={14} className="text-blue-600" />
            <span>Session Status</span>
          </label>
          <select
            name="status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full text-sm border border-slate-200/80 rounded-xl px-4 py-2.5 bg-white/80 backdrop-blur-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition font-semibold text-slate-900"
          >
            <option value="SCHEDULED">Scheduled</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Trainer */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1.5">
          <User size={14} className="text-blue-600" />
          <span>Trainer (Search by Name or ID)</span>
        </label>
        <EmployeeSelect
          mode="single"
          inputName="trainerId"
          placeholder="Search Trainer..."
          initialSelected={initialValues?.trainer || undefined}
        />
      </div>

      {/* Participants */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1.5">
          <Users size={14} className="text-blue-600" />
          <span>Select Employee Participants</span>
        </label>
        <EmployeeSelect initialSelected={initialValues?.workers} />
      </div>

      {/* Additional / Pending Employee IDs (Not in ERP yet) */}
      <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-amber-900">
            Additional / Unregistered Employee IDs (Not in ERP yet)
          </label>
          {parsedPendingIds.length > 0 && (
            <span className="text-[11px] font-bold bg-amber-200/80 text-amber-950 px-2 py-0.5 rounded-full">
              {parsedPendingIds.length} ID{parsedPendingIds.length === 1 ? '' : 's'}
            </span>
          )}
        </div>
        <textarea
          name="pendingWorkerIdsRaw"
          rows={2}
          value={pendingIdsRaw}
          onChange={(e) => setPendingIdsRaw(e.target.value)}
          placeholder="e.g. 20101, 20102, 20103 (comma or space separated)"
          className="w-full text-sm border border-amber-200 rounded-xl px-3.5 py-2 bg-white/90 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400/30 focus:border-amber-500 transition font-mono text-slate-900 placeholder:text-slate-400 placeholder:font-sans"
        />
        <p className="text-[11px] text-amber-800 leading-relaxed">
          IDs already in the ERP are auto-linked on save. IDs not yet in the ERP will still be counted as participants and auto-filled with full details after those employees are added and the training page is refreshed.
        </p>
        {parsedPendingIds.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {parsedPendingIds.slice(0, 30).map((code) => (
              <span
                key={code}
                className="inline-flex items-center px-2 py-0.5 rounded-md bg-white border border-amber-300 text-amber-900 font-mono text-[11px] font-bold"
              >
                {code}
              </span>
            ))}
            {parsedPendingIds.length > 30 && (
              <span className="text-[11px] font-bold text-amber-800 self-center">
                +{parsedPendingIds.length - 30} more
              </span>
            )}
          </div>
        )}
      </div>

      <div className="pt-3">
        <button
          type="submit"
          className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-6 py-3 rounded-xl font-bold text-sm transition shadow-md shadow-blue-600/20 w-full flex items-center justify-center gap-2"
        >
          <GraduationCap size={16} />
          <span>
            {mode === 'edit' ? 'Update Training Session' : 'Schedule Training Session'}
          </span>
        </button>
      </div>
    </form>
  );
}
