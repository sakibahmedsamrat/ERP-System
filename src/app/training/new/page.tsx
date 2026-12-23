import { createTraining } from '../actions';
import Link from 'next/link';
import TrainingForm from '../TrainingForm';
import { ArrowLeft, Sparkles } from 'lucide-react';

export const metadata = {
  title: 'Schedule Training | HR ERP',
};

export default function NewTrainingPage() {
  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-2xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-blue-600 uppercase tracking-wider mb-1">
            <Sparkles size={13} />
            <span>Capacity Building</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Schedule Training</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Select a training title to auto-fill topics &amp; objectives, and set start/end times
          </p>
        </div>
        <Link
          href="/training"
          className="inline-flex items-center gap-2 px-4 py-2 bg-white/80 hover:bg-white text-slate-700 hover:text-slate-900 rounded-xl border border-slate-200/80 transition text-xs font-bold shadow-xs w-fit"
        >
          <ArrowLeft size={16} /> Back to Training
        </Link>
      </div>

      {/* Glass Card Form */}
      <div className="glass-card rounded-3xl p-6 sm:p-8 border border-white/70 shadow-sm">
        <TrainingForm mode="create" action={createTraining} />
      </div>
    </div>
  );
}
