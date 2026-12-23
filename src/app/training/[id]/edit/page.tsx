import prisma, { withDbTimeout } from '@/lib/prisma';
import { editTraining } from '@/app/training/actions';
import { formatToDhakaDateTimeInput } from '@/app/training/catalog';
import { syncPendingTrainingWorkers } from '@/app/training/syncPending';
import TrainingForm from '@/app/training/TrainingForm';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { hasModuleAccess } from '@/lib/permissions';
import { ArrowLeft, Sparkles } from 'lucide-react';

export const metadata = {
  title: 'Edit Training | HR ERP',
};

export const dynamic = 'force-dynamic';

export default async function EditTrainingPage({ params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session?.user) redirect('/login');
  if (!hasModuleAccess(session.user, 'TRAINING')) redirect('/');

  await syncPendingTrainingWorkers(params.id);

  const training = await withDbTimeout(
    prisma.training.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        title: true,
        description: true,
        location: true,
        date: true,
        endDate: true,
        durationHours: true,
        status: true,
        pendingWorkerIds: true,
        trainerId: true,
        trainer: { select: { id: true, name: true, workerId: true, designation: true } },
        workers: { select: { id: true, name: true, workerId: true, designation: true } },
      },
    }),
    6000,
    null
  );

  if (!training) {
    notFound();
  }

  const startInput = formatToDhakaDateTimeInput(training.date);
  const endInput = training.endDate
    ? formatToDhakaDateTimeInput(training.endDate)
    : '';

  const updateAction = editTraining.bind(null, training.id);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-2xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-blue-600 uppercase tracking-wider mb-1">
            <Sparkles size={13} />
            <span>Capacity Building</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Edit Training</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Modify training topic, start/end time, venue, status, or participants
          </p>
        </div>
        <Link
          href={`/training/${training.id}`}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white/80 hover:bg-white text-slate-700 hover:text-slate-900 rounded-xl border border-slate-200/80 transition text-xs font-bold shadow-xs w-fit"
        >
          <ArrowLeft size={16} /> Back to Details
        </Link>
      </div>

      {/* Glass Card Form */}
      <div className="glass-card rounded-3xl p-6 sm:p-8 border border-white/70 shadow-sm">
        <TrainingForm
          mode="edit"
          action={updateAction}
          initialValues={{
            title: training.title,
            description: training.description,
            startDateInput: startInput,
            endDateInput: endInput,
            location: training.location,
            status: training.status,
            trainer: training.trainer,
            workers: training.workers,
            pendingWorkerIds: training.pendingWorkerIds || [],
          }}
        />
      </div>
    </div>
  );
}
