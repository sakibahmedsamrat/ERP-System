import prisma, { withDbTimeout } from '@/lib/prisma';
import TrainingClient from './TrainingClient';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { hasModuleAccess } from '@/lib/permissions';
import { safeToIso, safeToIsoRequired } from '@/lib/formatDate';
import { calculateDurationHours } from './catalog';
import { syncPendingTrainingWorkers } from './syncPending';
import DisruptionBanner from '@/components/DisruptionBanner';

export const dynamic = 'force-dynamic';

export default async function TrainingPage() {
  const session = await getSession();
  if (!session?.user) {
    redirect('/login');
  }
  if (!hasModuleAccess(session.user, 'TRAINING')) {
    redirect('/');
  }

  let trainingsRaw: any[] = [];
  let totalWorkers = 0;
  let skillsRaw: any[] = [];
  let complianceCertsRaw: any[] = [];
  let workersRaw: any[] = [];
  let queryError: string | null = null;

  try {
    await syncPendingTrainingWorkers();

    const [trRes, countRes, skRes, ccRes, wRes] = await Promise.allSettled([
      withDbTimeout(
        prisma.training.findMany({
          orderBy: { date: 'asc' },
          include: {
            _count: { select: { workers: true } },
          },
        }),
        6000
      ),
      withDbTimeout(prisma.worker.count({ where: { isDeleted: false, isActive: true } }), 5000),
      withDbTimeout(
        prisma.workerSkill.findMany({
          orderBy: { updatedAt: 'desc' },
          include: {
            worker: {
              select: {
                id: true,
                workerId: true,
                name: true,
                department: { select: { name: true } },
                company: { select: { name: true } },
              },
            },
          },
        }),
        6000
      ),
      withDbTimeout(
        prisma.complianceCertification.findMany({
          orderBy: { expiryDate: 'asc' },
          include: {
            worker: {
              select: {
                id: true,
                workerId: true,
                name: true,
                department: { select: { name: true } },
              },
            },
          },
        }),
        6000
      ),
      withDbTimeout(
        prisma.worker.findMany({
          where: { isDeleted: false, isActive: true },
          select: {
            id: true,
            workerId: true,
            name: true,
            department: { select: { name: true } },
            company: { select: { name: true } },
          },
          orderBy: { name: 'asc' },
        }),
        8000
      ),
    ]);

    if (trRes.status === 'fulfilled') trainingsRaw = trRes.value || [];
    else queryError = 'Failed to load training schedules.';

    if (countRes.status === 'fulfilled') totalWorkers = countRes.value || 0;
    if (skRes.status === 'fulfilled') skillsRaw = skRes.value || [];
    if (ccRes.status === 'fulfilled') complianceCertsRaw = ccRes.value || [];
    if (wRes.status === 'fulfilled') workersRaw = wRes.value || [];
  } catch (err: any) {
    console.error('[TrainingPage] Error:', err);
    queryError = err?.message || 'Database connection error';
  }

  const trainings = trainingsRaw.map((t) => {
    const durationHours =
      typeof t.durationHours === 'number' && t.durationHours > 0
        ? t.durationHours
        : calculateDurationHours(t.date, t.endDate);
    return {
      id: t.id,
      title: t.title,
      description: t.description,
      date: safeToIsoRequired(t.date),
      endDate: safeToIso(t.endDate),
      durationHours,
      location: t.location,
      status: t.status,
      pendingWorkerIds: Array.isArray(t.pendingWorkerIds) ? t.pendingWorkerIds : [],
      _count: t._count,
    };
  });

  const skills = skillsRaw.map((s) => ({
    id: s.id,
    skillCategory: s.skillCategory,
    skillName: s.skillName,
    proficiency: s.proficiency,
    certifiedDate: safeToIso(s.certifiedDate),
    expiryDate: safeToIso(s.expiryDate),
    certifyingBody: s.certifyingBody,
    status: s.status,
    worker: s.worker,
  }));

  const complianceCerts = complianceCertsRaw.map((c) => ({
    id: c.id,
    type: c.type,
    issueDate: safeToIsoRequired(c.issueDate),
    expiryDate: safeToIsoRequired(c.expiryDate),
    certificateNumber: c.certificateNumber,
    issuingAuthority: c.issuingAuthority,
    status: c.status,
    worker: c.worker,
  }));

  return (
    <>
      {queryError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <DisruptionBanner message={queryError} />
        </div>
      )}
      <TrainingClient
        trainings={trainings}
        totalWorkers={totalWorkers}
        skills={skills}
        complianceCerts={complianceCerts}
        workers={workersRaw}
      />
    </>
  );
}
