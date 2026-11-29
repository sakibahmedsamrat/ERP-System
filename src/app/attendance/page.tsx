import prisma, { withDbTimeout } from '@/lib/prisma';
import AttendanceClient from './AttendanceClient';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { hasModuleAccess } from '@/lib/permissions';
import { getCachedCompanies } from '@/lib/orgCache';
import { safeToIsoRequired } from '@/lib/formatDate';
import DisruptionBanner from '@/components/DisruptionBanner';

export const dynamic = 'force-dynamic';

export default async function AttendancePage({ searchParams }: { searchParams: { date?: string } }) {
  const session = await getSession();
  if (!session?.user) {
    redirect('/login');
  }
  if (!hasModuleAccess(session.user, 'ATTENDANCE')) {
    redirect('/');
  }

  const rawDate = searchParams?.date;
  const parsedDate = rawDate ? new Date(rawDate) : new Date();
  const safeDate = isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
  const dateStr = safeDate.toISOString().split('T')[0];

  const startOfDay = new Date(safeDate);
  startOfDay.setUTCHours(0, 0, 0, 0);

  const endOfDay = new Date(safeDate);
  endOfDay.setUTCHours(23, 59, 59, 999);

  let attendancesRaw: any[] = [];
  let leaveRequestsRaw: any[] = [];
  let holidaysRaw: any[] = [];
  let workersRaw: any[] = [];
  let companies: { id: string; name: string }[] = [];
  let queryError: string | null = null;

  try {
    const [attRes, leaveRes, holidayRes, workersRes, compRes] = await Promise.allSettled([
      withDbTimeout(
        prisma.attendance.findMany({
          where: {
            date: {
              gte: startOfDay,
              lte: endOfDay,
            },
            worker: { isDeleted: false },
          },
          include: {
            worker: {
              select: {
                id: true,
                workerId: true,
                name: true,
                company: { select: { id: true, name: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        8000
      ),
      withDbTimeout(
        prisma.leaveRequest.findMany({
          orderBy: { createdAt: 'desc' },
          take: 200,
          include: {
            worker: {
              select: {
                id: true,
                workerId: true,
                name: true,
                company: { select: { id: true, name: true } },
                department: { select: { id: true, name: true } },
              },
            },
          },
        }),
        6000
      ),
      withDbTimeout(
        prisma.holiday.findMany({
          orderBy: { startDate: 'asc' },
          take: 100,
          include: {
            company: { select: { id: true, name: true } },
          },
        }),
        5000
      ),
      withDbTimeout(
        prisma.worker.findMany({
          where: { isDeleted: false, isActive: true },
          select: {
            id: true,
            workerId: true,
            name: true,
            company: { select: { id: true, name: true } },
          },
          orderBy: { name: 'asc' },
        }),
        8000
      ),
      getCachedCompanies(),
    ]);

    if (attRes.status === 'fulfilled') attendancesRaw = attRes.value || [];
    else queryError = 'Failed to load daily attendance logs.';

    if (leaveRes.status === 'fulfilled') leaveRequestsRaw = leaveRes.value || [];
    if (holidayRes.status === 'fulfilled') holidaysRaw = holidayRes.value || [];
    if (workersRes.status === 'fulfilled') workersRaw = workersRes.value || [];
    else if (!queryError) queryError = 'Failed to load active employee roster.';

    if (compRes.status === 'fulfilled') {
      companies = (compRes.value || []).map((c: any) => ({ id: c.id, name: c.name }));
    }
  } catch (err: any) {
    console.error('[AttendancePage] Query error:', err);
    queryError = err?.message || 'Database connection error';
  }

  const attendances = attendancesRaw.map((a) => ({
    id: a.id,
    status: a.status,
    date: safeToIsoRequired(a.date),
    worker: a.worker,
  }));

  const leaveRequests = leaveRequestsRaw.map((l) => ({
    id: l.id,
    workerId: l.workerId,
    leaveType: l.leaveType,
    startDate: safeToIsoRequired(l.startDate),
    endDate: safeToIsoRequired(l.endDate),
    days: l.days,
    reason: l.reason,
    status: l.status,
    rejectionReason: l.rejectionReason,
    approvedBy: l.approvedBy,
    createdAt: safeToIsoRequired(l.createdAt),
    worker: l.worker,
  }));

  const holidays = holidaysRaw.map((h) => ({
    id: h.id,
    title: h.title,
    startDate: safeToIsoRequired(h.startDate),
    endDate: safeToIsoRequired(h.endDate),
    type: h.type,
    companyId: h.companyId,
    company: h.company,
    description: h.description,
  }));

  // High-performance Statutory Ledger Calculations via O(1) Map lookup
  const leavesByWorker = new Map<string, { casual: number; sick: number; earned: number }>();
  for (const l of leaveRequestsRaw) {
    if (l.status === 'APPROVED') {
      let entry = leavesByWorker.get(l.workerId);
      if (!entry) {
        entry = { casual: 0, sick: 0, earned: 0 };
        leavesByWorker.set(l.workerId, entry);
      }
      if (l.leaveType === 'CASUAL') entry.casual += l.days;
      else if (l.leaveType === 'SICK') entry.sick += l.days;
      else if (l.leaveType === 'EARNED') entry.earned += l.days;
    }
  }

  const statutoryLedger = workersRaw.map((w) => {
    const entry = leavesByWorker.get(w.id);
    return {
      workerId: w.id,
      empId: w.workerId,
      name: w.name,
      companyName: w.company?.name || 'N/A',
      casualTaken: entry?.casual || 0,
      sickTaken: entry?.sick || 0,
      earnedTaken: entry?.earned || 0,
    };
  });

  return (
    <>
      {queryError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <DisruptionBanner message={queryError} />
        </div>
      )}
      <AttendanceClient
        initialDate={dateStr}
        attendances={attendances}
        leaveRequests={leaveRequests}
        holidays={holidays}
        workers={workersRaw}
        companies={companies}
        statutoryLedger={statutoryLedger}
      />
    </>
  );
}
