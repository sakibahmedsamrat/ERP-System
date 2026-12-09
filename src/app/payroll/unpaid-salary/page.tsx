import { Suspense } from 'react';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import prisma, { withDbTimeout } from '@/lib/prisma';
import { hasModuleAccess } from '@/lib/permissions';
import UnpaidSalaryClient from './UnpaidSalaryClient';
import ModuleLoading from '@/components/ModuleLoading';
import DisruptionBanner from '@/components/DisruptionBanner';

export const metadata = {
  title: 'Unpaid Salary Format | Payroll | HR ERP',
};

export const dynamic = 'force-dynamic';

export default async function UnpaidSalaryPage({
  searchParams,
}: {
  searchParams?: { id?: string | string[]; new?: string };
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

  if (!hasModuleAccess(user, 'PAYROLL') && !hasModuleAccess(user, 'SETTLEMENTS')) {
    redirect('/');
  }

  const rawId = searchParams?.id;
  const initialRecordId = Array.isArray(rawId) ? rawId[0] : rawId;
  const isExplicitNew = searchParams?.new === 'true' || searchParams?.new === '1';

  let initialRecords: any[] = [];
  let hasDisruption = false;

  try {
    const [recordsRes] = await Promise.allSettled([
      withDbTimeout(
        prisma.unpaidSalary.findMany({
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
            salaryMonth: true,
            statementDate: true,
            totalAmount: true,
            status: true,
            data: true,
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
      console.error('Failed to fetch unpaid salary records:', recordsRes.reason);
    }
  } catch (error) {
    hasDisruption = true;
    console.error('Error fetching initial unpaid salary records:', error);
    initialRecords = [];
  }

  return (
    <Suspense fallback={<ModuleLoading title="Unpaid Salary Format" />}>
      {hasDisruption && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 print:hidden">
          <DisruptionBanner message="Could not reach the database to load saved Unpaid Salary records right now. You can still edit/print a new format or click Reconnect." />
        </div>
      )}
      <UnpaidSalaryClient
        initialRecordId={initialRecordId}
        initialRecords={initialRecords}
        isExplicitNew={isExplicitNew}
      />
    </Suspense>
  );
}
