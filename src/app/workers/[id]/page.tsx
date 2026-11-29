import prisma, { withDbTimeout } from '@/lib/prisma';
import { notFound, redirect } from 'next/navigation';
import Worker360Client from './Worker360Client';
import { safeToIso, safeToIsoRequired } from '@/lib/formatDate';
import { getSession } from '@/lib/auth';
import { hasModuleAccess } from '@/lib/permissions';

export const dynamic = 'force-dynamic';

export default async function WorkerDossierPage({ params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session?.user) {
    redirect('/login');
  }
  if (!hasModuleAccess(session.user, 'WORKERS')) {
    redirect('/');
  }

  const worker = await withDbTimeout(
    prisma.worker.findUnique({
      where: { id: params.id },
      include: {
        company: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        subSection: { select: { id: true, name: true } },
        documents: {
          orderBy: { uploadedAt: 'desc' },
        },
        careerHistory: {
          orderBy: { effectiveDate: 'desc' },
        },
        disciplinaryRecords: {
          orderBy: { incidentDate: 'desc' },
        },
      },
    }),
    8000,
    null
  );

  if (!worker || worker.isDeleted) {
    return notFound();
  }

  // Convert Dates safely without risking Invalid Date RangeErrors
  const serializedWorker = {
    ...worker,
    joinDate: safeToIsoRequired(worker.joinDate),
    createdAt: safeToIsoRequired(worker.createdAt),
    updatedAt: safeToIsoRequired(worker.updatedAt),
    confirmed6mAt: safeToIso(worker.confirmed6mAt),
    confirmed3yAt: safeToIso(worker.confirmed3yAt),
    documents: (worker.documents || []).map((d) => ({
      ...d,
      uploadedAt: safeToIsoRequired(d.uploadedAt),
    })),
    careerHistory: (worker.careerHistory || []).map((c) => ({
      ...c,
      effectiveDate: safeToIsoRequired(c.effectiveDate),
      createdAt: safeToIsoRequired(c.createdAt),
    })),
    disciplinaryRecords: (worker.disciplinaryRecords || []).map((dr) => ({
      ...dr,
      incidentDate: safeToIsoRequired(dr.incidentDate),
      createdAt: safeToIsoRequired(dr.createdAt),
    })),
  };

  return <Worker360Client worker={serializedWorker} />;
}
