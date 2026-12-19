import { Suspense } from 'react';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import prisma, { withDbTimeout } from '@/lib/prisma';
import { hasModuleAccess } from '@/lib/permissions';
import ExperienceCertificateClient from './ExperienceCertificateClient';
import ModuleLoading from '@/components/ModuleLoading';
import DisruptionBanner from '@/components/DisruptionBanner';

export const metadata = {
  title: 'Experience Certificate | HR ERP',
};

export const dynamic = 'force-dynamic';

export default async function ExperienceCertificatePage({
  searchParams,
}: {
  searchParams?: { id?: string | string[]; workerId?: string | string[]; new?: string };
}) {
  let session = null;
  try {
    session = await getSession();
  } catch {
    session = null;
  }

  const user = session?.user;
  if (!user) {
    redirect('/login');
  }

  if (
    !hasModuleAccess(user, 'WORKERS') &&
    !hasModuleAccess(user, 'CONFIRMATIONS') &&
    !hasModuleAccess(user, 'PAYROLL') &&
    !hasModuleAccess(user, 'SETTLEMENTS')
  ) {
    redirect('/');
  }

  const rawId = searchParams?.id;
  const initialRecordId = Array.isArray(rawId) ? rawId[0] : rawId;
  const rawWorkerId = searchParams?.workerId;
  const initialWorkerDbId = Array.isArray(rawWorkerId) ? rawWorkerId[0] : rawWorkerId;
  const isExplicitNew = searchParams?.new === 'true' || searchParams?.new === '1';

  let initialRecords: any[] = [];
  let hasDisruption = false;

  try {
    const [recordsRes] = await Promise.allSettled([
      withDbTimeout(
        prisma.experienceCertificate.findMany({
          orderBy: { createdAt: 'desc' },
          take: 50,
          select: {
            id: true,
            refNo: true,
            workerId: true,
            workerDbId: true,
            name: true,
            designation: true,
            department: true,
            companyName: true,
            startDate: true,
            endDate: true,
            certificateDate: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            worker: {
              select: {
                id: true,
                name: true,
                workerId: true,
                designation: true,
                department: { select: { name: true } },
                company: { select: { name: true } },
              },
            },
          },
        }),
        4000
      ),
    ]);

    if (recordsRes.status === 'fulfilled') {
      initialRecords = recordsRes.value;
    } else {
      hasDisruption = true;
      console.error('Failed to fetch experience certificates:', recordsRes.reason);
    }
  } catch (error) {
    hasDisruption = true;
    console.error('Error fetching initial experience certificates:', error);
    initialRecords = [];
  }

  return (
    <Suspense fallback={<ModuleLoading title="Experience Certificate" />}>
      {hasDisruption && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 print:hidden">
          <DisruptionBanner message="Could not load saved Experience Certificates right now. You can still search an employee and generate/print a certificate immediately." />
        </div>
      )}
      <ExperienceCertificateClient
        initialRecordId={initialRecordId}
        initialWorkerDbId={initialWorkerDbId}
        initialRecords={initialRecords}
        isExplicitNew={isExplicitNew}
      />
    </Suspense>
  );
}
