import { NextResponse } from 'next/server';
import prisma, { withDbTimeout } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { hasModuleAccess } from '@/lib/permissions';
import {
  REPORT_MONTH_NAMES,
  calculateDurationHours,
  getCurrentDhakaYearMonth,
  getDhakaMonthIndex,
  getDhakaReportDateRange,
  normalizeWorkerCode,
} from '@/app/training/catalog';
import { syncPendingTrainingWorkers } from '@/app/training/syncPending';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session?.user) {
      return NextResponse.json(
        { success: false, error: 'Session expired. Please log in again.' },
        { status: 401 }
      );
    }
    if (!hasModuleAccess(session.user, 'TRAINING')) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Missing TRAINING permission.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const nowDhaka = getCurrentDhakaYearMonth();
    const mode = searchParams.get('mode') === 'yearly' ? 'yearly' : 'monthly';
    const rawYear = Number(searchParams.get('year'));
    const year =
      Number.isInteger(rawYear) && rawYear >= 2000 && rawYear <= 2100
        ? rawYear
        : nowDhaka.year;
    const rawMonth = Number(searchParams.get('month'));
    const month =
      Number.isInteger(rawMonth) && rawMonth >= 1 && rawMonth <= 12
        ? rawMonth
        : nowDhaka.month;
    const statusMode = (searchParams.get('status') || 'ALL_ACTIVE').toUpperCase();

    const { start, end } = getDhakaReportDateRange(mode, year, month);

    const whereClause: any = {
      date: {
        gte: start,
        lt: end,
      },
    };
    if (statusMode === 'COMPLETED') {
      whereClause.status = 'COMPLETED';
    } else if (statusMode === 'SCHEDULED') {
      whereClause.status = 'SCHEDULED';
    } else if (statusMode === 'ALL_ACTIVE') {
      whereClause.status = { not: 'CANCELLED' };
    }

    await syncPendingTrainingWorkers();

    const rows = await withDbTimeout(
      prisma.training.findMany({
        where: whereClause,
        orderBy: { date: 'asc' },
        select: {
          id: true,
          title: true,
          description: true,
          date: true,
          endDate: true,
          durationHours: true,
          location: true,
          status: true,
          pendingWorkerIds: true,
          trainer: { select: { name: true, workerId: true } },
          workers: { select: { id: true } },
        },
      }),
      8000,
      []
    );

    const uniqueWorkerIds = new Set<string>();
    const byTitleMap = new Map<
      string,
      {
        title: string;
        sessions: number;
        participants: number;
        totalHours: number;
        manHours: number;
        uniqueWorkerIds: Set<string>;
      }
    >();

    const monthlyBuckets = REPORT_MONTH_NAMES.map((name, idx) => ({
      monthIndex: idx,
      month: idx + 1,
      monthName: name,
      sessions: 0,
      participants: 0,
      totalHours: 0,
      manHours: 0,
    }));

    let totalSessions = 0;
    let totalParticipants = 0;
    let totalHours = 0;
    let totalManHours = 0;

    const sessions = rows.map((t) => {
      const duration =
        typeof t.durationHours === 'number' && t.durationHours > 0
          ? t.durationHours
          : calculateDurationHours(t.date, t.endDate);
      const linkedWorkers = Array.isArray(t.workers) ? t.workers : [];
      const pendingIds = Array.isArray(t.pendingWorkerIds) ? t.pendingWorkerIds : [];
      const pendingCount = pendingIds.length;
      const participants = linkedWorkers.length + pendingCount;
      const manHours = Math.round(participants * duration * 100) / 100;

      totalSessions += 1;
      totalParticipants += participants;
      totalHours += duration;
      totalManHours += manHours;

      for (const w of linkedWorkers) {
        uniqueWorkerIds.add(w.id);
      }
      for (const code of pendingIds) {
        const norm = normalizeWorkerCode(code);
        if (norm) uniqueWorkerIds.add(`pending:${norm}`);
      }

      const key = (t.title || 'Untitled Training').trim();
      const existing = byTitleMap.get(key) || {
        title: key,
        sessions: 0,
        participants: 0,
        totalHours: 0,
        manHours: 0,
        uniqueWorkerIds: new Set<string>(),
      };
      existing.sessions += 1;
      existing.participants += participants;
      existing.totalHours += duration;
      existing.manHours += manHours;
      for (const w of linkedWorkers) {
        existing.uniqueWorkerIds.add(w.id);
      }
      for (const code of pendingIds) {
        const norm = normalizeWorkerCode(code);
        if (norm) existing.uniqueWorkerIds.add(`pending:${norm}`);
      }
      byTitleMap.set(key, existing);

      const mIdx = getDhakaMonthIndex(t.date);
      if (monthlyBuckets[mIdx]) {
        monthlyBuckets[mIdx].sessions += 1;
        monthlyBuckets[mIdx].participants += participants;
        monthlyBuckets[mIdx].totalHours += duration;
        monthlyBuckets[mIdx].manHours += manHours;
      }

      return {
        id: t.id,
        title: key,
        description: t.description || '',
        date: t.date instanceof Date ? t.date.toISOString() : String(t.date),
        endDate: t.endDate
          ? t.endDate instanceof Date
            ? t.endDate.toISOString()
            : String(t.endDate)
          : null,
        durationHours: Math.round(duration * 100) / 100,
        participants,
        pendingCount,
        manHours,
        trainerName: t.trainer?.name || '',
        location: t.location || '',
        status: t.status,
      };
    });

    const round2 = (n: number) => Math.round(n * 100) / 100;

    const byTitle = Array.from(byTitleMap.values())
      .map((item) => ({
        title: item.title,
        sessions: item.sessions,
        participants: item.participants,
        uniqueParticipants: item.uniqueWorkerIds.size,
        totalHours: round2(item.totalHours),
        manHours: round2(item.manHours),
      }))
      .sort((a, b) => b.participants - a.participants || b.totalHours - a.totalHours);

    const monthlyBreakdown = monthlyBuckets.map((b) => ({
      ...b,
      totalHours: round2(b.totalHours),
      manHours: round2(b.manHours),
    }));

    return NextResponse.json({
      success: true,
      mode,
      year,
      month,
      status: statusMode,
      periodLabel:
        mode === 'monthly'
          ? `${REPORT_MONTH_NAMES[month - 1]} ${year}`
          : `Year ${year}`,
      summary: {
        totalSessions,
        totalParticipants,
        uniqueParticipants: uniqueWorkerIds.size,
        totalHours: round2(totalHours),
        totalManHours: round2(totalManHours),
      },
      byTitle,
      monthlyBreakdown,
      sessions,
    });
  } catch (err: any) {
    console.error('[API GET /api/training/report] Error:', err);
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Failed to generate training report.',
      },
      { status: 500 }
    );
  }
}
