import prisma, { withDbTimeout } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import ConfirmationsClient from './ConfirmationsClient';
import { hasModuleAccess } from '@/lib/permissions';
import { getCachedCompanies, getCachedDepartments } from '@/lib/orgCache';
import { safeToIso } from '@/lib/formatDate';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Employee Confirmation | HR ERP',
};

export default async function ConfirmationsPage() {
  const session = await getSession();
  if (!session?.user) {
    redirect('/login');
  }

  const user = session.user;
  const role = user.role;

  if (!hasModuleAccess(user, 'CONFIRMATIONS')) {
    redirect('/');
  }

  let workers: any[] = [];
  let companies: { id: string; name: string }[] = [];
  let departments: { id: string; name: string }[] = [];
  let queryError: string | null = null;

  try {
    const [workersRes, companiesRes, departmentsRes] = await Promise.allSettled([
      withDbTimeout(
        prisma.worker.findMany({
          where: {
            isActive: true,
            isDeleted: false,
          },
          select: {
            id: true,
            workerId: true,
            name: true,
            designation: true,
            gender: true,
            bloodGroup: true,
            phone: true,
            grade: true,
            grossSalary: true,
            joinDate: true,
            confirmed6mAt: true,
            confirmed3yAt: true,
            confirmed6mRemarks: true,
            confirmed3yRemarks: true,
            company: { select: { id: true, name: true } },
            department: { select: { id: true, name: true } },
            section: { select: { id: true, name: true } },
            subSection: { select: { id: true, name: true } },
          },
          orderBy: {
            joinDate: 'asc',
          },
        }),
        10000
      ),
      getCachedCompanies(),
      getCachedDepartments(),
    ]);

    if (workersRes.status === 'fulfilled') {
      workers = workersRes.value || [];
    } else {
      console.error('[ConfirmationsPage] Workers query failed:', workersRes.reason);
      queryError =
        workersRes.reason?.message ||
        'Could not load 6-month or 3-year confirmation eligibility rosters due to a database timeout.';
    }

    if (companiesRes.status === 'fulfilled') {
      companies = (companiesRes.value || []).map((c: any) => ({ id: c.id, name: c.name }));
    }

    if (departmentsRes.status === 'fulfilled') {
      departments = (departmentsRes.value || []).map((d: any) => ({ id: d.id, name: d.name }));
    }
  } catch (err: any) {
    console.error('[ConfirmationsPage] Unexpected error:', err);
    queryError = err?.message || 'Database query error';
  }

  // Serialize dates safely without throwing RangeError on malformed records
  const serializedWorkers = workers.map((w) => ({
    ...w,
    photoUrl: null,
    joinDate: safeToIso(w.joinDate),
    confirmed6mAt: safeToIso(w.confirmed6mAt),
    confirmed3yAt: safeToIso(w.confirmed3yAt),
  }));

  const canAccessWorkers = hasModuleAccess(user, 'WORKERS');

  return (
    <ConfirmationsClient
      initialWorkers={serializedWorkers}
      companies={companies}
      departments={departments}
      userRole={role}
      canAccessWorkers={canAccessWorkers}
      queryError={queryError}
    />
  );
}
