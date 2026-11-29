import prisma, { withDbTimeout } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import RecycleBinClient from './RecycleBinClient';
import DisruptionBanner from '@/components/DisruptionBanner';

export const metadata = {
  title: 'Employee Recycle Bin | HR ERP',
};

export const dynamic = 'force-dynamic';

export default async function RecycleBinPage() {
  const session = await getSession();

  if (!session?.user || session.user.role !== 'SUPER_ADMIN') {
    redirect('/workers');
  }

  let deletedWorkers: any[] = [];
  let queryError: string | null = null;

  try {
    deletedWorkers = await withDbTimeout(
      prisma.worker.findMany({
        where: { isDeleted: true },
        select: {
          id: true,
          workerId: true,
          name: true,
          designation: true,
          phone: true,
          deletedAt: true,
          company: { select: { id: true, name: true } },
          department: { select: { id: true, name: true } },
          section: { select: { id: true, name: true } },
          settlements: {
            select: {
              id: true,
              status: true,
              lastWorkingDay: true,
              resignApplyDate: true,
              totalPayAmount: true,
            },
            orderBy: { createdAt: 'desc' },
            take: 5,
          },
        },
        orderBy: { deletedAt: 'desc' },
      }),
      8000
    );
  } catch (err: any) {
    console.error('[RecycleBinPage] Error:', err);
    queryError = err?.message || 'Database connection timed out while loading deleted employees.';
  }

  return (
    <>
      {queryError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <DisruptionBanner message={queryError} />
        </div>
      )}
      <RecycleBinClient initialWorkers={deletedWorkers} />
    </>
  );
}
