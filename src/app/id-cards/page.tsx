import IdCardsClient from '@/components/id-cards/IdCardsClient';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import prisma, { withDbTimeout } from '@/lib/prisma';
import { hasModuleAccess } from '@/lib/permissions';
import { getCachedCompanies } from '@/lib/orgCache';
import { safeToIsoRequired } from '@/lib/formatDate';
import DisruptionBanner from '@/components/DisruptionBanner';

export const metadata = {
  title: 'ID Card Generator & Visitor Management | HR ERP',
};

export const dynamic = 'force-dynamic';

export default async function IdCardsPage({
  searchParams,
}: {
  searchParams?: { tab?: string; [key: string]: string | undefined };
}) {
  const session = await getSession();
  if (!session?.user) {
    redirect('/login');
  }

  const user = session.user;
  if (!hasModuleAccess(user, 'IDCARD')) {
    redirect('/');
  }

  const canAccessWorkers = hasModuleAccess(user, 'WORKERS');

  let initialTab: 'employee' | 'visitor' | 'batch' = 'employee';
  if (searchParams?.tab === 'visitor') initialTab = 'visitor';
  if (searchParams?.tab === 'batch') initialTab = 'batch';

  let workersRaw: any[] = [];
  let visitorLogsRaw: any[] = [];
  let companiesRaw: any[] = [];
  let queryError: string | null = null;

  try {
    // Exclude photoUrl blobs from initial bulk query to prevent multi-megabyte payload hangs;
    // photos are fetched lazily only for workers selected for batch/single print.
    const [workersRes, visitorsRes, companiesRes] = await Promise.allSettled([
      withDbTimeout(
        prisma.worker.findMany({
          where: { isDeleted: false, isActive: true },
          select: {
            id: true,
            workerId: true,
            name: true,
            designation: true,
            bloodGroup: true,
            phone: true,
            joinDate: true,
            company: { select: { id: true, name: true } },
            department: { select: { id: true, name: true } },
            section: { select: { id: true, name: true } },
          },
          orderBy: { name: 'asc' },
        }),
        8000
      ),
      withDbTimeout(
        prisma.visitorLog.findMany({
          orderBy: { checkInTime: 'desc' },
          take: 100,
          include: {
            hostWorker: {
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
      getCachedCompanies(),
    ]);

    if (workersRes.status === 'fulfilled') {
      workersRaw = workersRes.value || [];
    } else {
      console.error('[IdCardsPage] Workers load failed:', workersRes.reason);
      queryError = 'Some employee records timed out while loading ID Card directory.';
    }

    if (visitorsRes.status === 'fulfilled') {
      visitorLogsRaw = visitorsRes.value || [];
    }

    if (companiesRes.status === 'fulfilled') {
      companiesRaw = (companiesRes.value || []).map((c: any) => ({ id: c.id, name: c.name }));
    }
  } catch (err: any) {
    console.error('[IdCardsPage] Error:', err);
    queryError = err?.message || 'Database connection error';
  }

  const workers = workersRaw.map((w) => ({
    ...w,
    photoUrl: null,
    joinDate: safeToIsoRequired(w.joinDate),
  }));

  const visitorLogs = visitorLogsRaw.map((v) => ({
    ...v,
    checkInTime: safeToIsoRequired(v.checkInTime),
    checkOutTime: v.checkOutTime ? safeToIsoRequired(v.checkOutTime) : null,
  }));

  return (
    <>
      {queryError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 print:hidden">
          <DisruptionBanner message={queryError} />
        </div>
      )}
      <IdCardsClient
        initialTab={initialTab}
        searchParams={searchParams}
        canAccessWorkers={canAccessWorkers}
        workers={workers}
        visitorLogs={visitorLogs}
        companies={companiesRaw}
      />
    </>
  );
}
