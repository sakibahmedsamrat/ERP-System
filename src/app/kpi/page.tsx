import prisma, { withDbTimeout } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import KpiDashboardClient from './KpiDashboardClient';
import { getCachedDepartments } from '@/lib/orgCache';
import DisruptionBanner from '@/components/DisruptionBanner';

export const dynamic = 'force-dynamic';

const workerProfileSelect = {
  id: true,
  workerId: true,
  name: true,
  designation: true,
  phone: true,
  grade: true,
  departmentId: true,
  sectionId: true,
  companyId: true,
  supervisorId: true,
  department: { select: { name: true } },
  section: { select: { name: true } },
  company: { select: { name: true } },
  supervisor: { select: { id: true, workerId: true, name: true, designation: true, phone: true } },
};

export default async function KpiPage() {
  const session = await getSession();
  const user = session?.user;

  if (!user) {
    redirect('/kpi/login');
  }

  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'ADMIN';
  const isSupervisor = user.role === 'KPI_SUPERVISOR';

  let currentWorker: any = null;
  let workers: any[] = [];
  let subordinates: any[] = [];
  let targets: any[] = [];
  let departments: any[] = [];
  let queryError: string | null = null;

  try {
    if (isAdmin) {
      const [workersRes, targetsRes, deptsRes] = await Promise.allSettled([
        withDbTimeout(
          prisma.worker.findMany({
            where: { isDeleted: false, isActive: true },
            select: {
              id: true,
              workerId: true,
              name: true,
              designation: true,
              department: { select: { id: true, name: true } },
              section: { select: { id: true, name: true } },
              company: { select: { id: true, name: true } },
              supervisorId: true,
              supervisor: { select: { id: true, workerId: true, name: true, designation: true } },
              kpiAccount: { select: { id: true, isSupervisor: true, lastLogin: true } },
            },
            orderBy: { workerId: 'asc' },
          }),
          8000
        ),
        withDbTimeout(
          prisma.kpiTarget.findMany({
            include: {
              worker: {
                select: {
                  id: true,
                  workerId: true,
                  name: true,
                  designation: true,
                  department: { select: { name: true } },
                  section: { select: { name: true } },
                },
              },
              supervisor: {
                select: {
                  id: true,
                  workerId: true,
                  name: true,
                  designation: true,
                },
              },
            },
            orderBy: { createdAt: 'desc' },
          }),
          8000
        ),
        getCachedDepartments(),
      ]);

      if (workersRes.status === 'fulfilled') workers = workersRes.value || [];
      else queryError = 'Failed to load KPI employee directory.';

      if (targetsRes.status === 'fulfilled') targets = targetsRes.value || [];
      else if (!queryError) queryError = 'Failed to load KPI target records.';

      if (deptsRes.status === 'fulfilled') {
        departments = (deptsRes.value || []).map((d: any) => ({ id: d.id, name: d.name }));
      }
    } else if (isSupervisor) {
      const [cwRes, subsRes] = await Promise.allSettled([
        withDbTimeout(
          prisma.worker.findUnique({
            where: { id: user.id },
            select: workerProfileSelect,
          }),
          5000
        ),
        withDbTimeout(
          prisma.worker.findMany({
            where: { supervisorId: user.id, isDeleted: false, isActive: true },
            select: {
              id: true,
              workerId: true,
              name: true,
              designation: true,
              department: { select: { name: true } },
              section: { select: { name: true } },
            },
            orderBy: { workerId: 'asc' },
          }),
          6000
        ),
      ]);

      if (cwRes.status === 'fulfilled') currentWorker = cwRes.value;
      if (subsRes.status === 'fulfilled') subordinates = subsRes.value || [];
      else queryError = 'Failed to load assigned team members.';

      const subordinateIds = subordinates.map((s) => s.id);

      targets = await withDbTimeout(
        prisma.kpiTarget.findMany({
          where: {
            OR: [
              { workerId: user.id },
              { supervisorId: user.id },
              { workerId: { in: subordinateIds } },
            ],
          },
          include: {
            worker: {
              select: {
                id: true,
                workerId: true,
                name: true,
                designation: true,
                department: { select: { name: true } },
                section: { select: { name: true } },
              },
            },
            supervisor: {
              select: {
                id: true,
                workerId: true,
                name: true,
                designation: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        6000,
        []
      );
    } else {
      const [cwRes, targetsRes] = await Promise.allSettled([
        withDbTimeout(
          prisma.worker.findUnique({
            where: { id: user.id },
            select: workerProfileSelect,
          }),
          5000
        ),
        withDbTimeout(
          prisma.kpiTarget.findMany({
            where: { workerId: user.id },
            include: {
              supervisor: {
                select: {
                  id: true,
                  workerId: true,
                  name: true,
                  designation: true,
                },
              },
            },
            orderBy: { createdAt: 'desc' },
          }),
          6000
        ),
      ]);

      if (cwRes.status === 'fulfilled') currentWorker = cwRes.value;
      if (targetsRes.status === 'fulfilled') targets = targetsRes.value || [];
      else queryError = 'Failed to load KPI targets.';
    }
  } catch (err: any) {
    console.error('[KpiPage] Error:', err);
    queryError = err?.message || 'Database connection error';
  }

  return (
    <>
      {queryError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 print:hidden">
          <DisruptionBanner message={queryError} />
        </div>
      )}
      <KpiDashboardClient
        user={user}
        currentWorker={currentWorker}
        initialWorkers={workers}
        initialSubordinates={subordinates}
        initialTargets={targets}
        departments={departments}
      />
    </>
  );
}
