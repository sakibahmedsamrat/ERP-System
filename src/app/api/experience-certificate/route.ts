import { NextResponse } from 'next/server';
import prisma, { withDbTimeout } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { hasModuleAccess } from '@/lib/permissions';
import { logAction } from '@/lib/audit';
import { revalidatePath } from 'next/cache';

export const dynamic = 'force-dynamic';

const WORKER_SELECT = {
  id: true,
  name: true,
  workerId: true,
  designation: true,
  gender: true,
  joinDate: true,
  department: { select: { name: true } },
  company: { select: { name: true } },
};

async function requireAccess() {
  const session = await getSession();
  if (!session || !session.user) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { success: false, error: 'Session expired. Please log in again.' },
        { status: 401 }
      ),
    };
  }
  const hasAccess =
    hasModuleAccess(session.user, 'WORKERS') ||
    hasModuleAccess(session.user, 'CONFIRMATIONS') ||
    hasModuleAccess(session.user, 'PAYROLL') ||
    hasModuleAccess(session.user, 'SETTLEMENTS');

  if (!hasAccess) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { success: false, error: 'Unauthorized: Access to Experience Certificates is restricted.' },
        { status: 403 }
      ),
    };
  }
  return { ok: true as const, session };
}

function safeRevalidate() {
  try {
    revalidatePath('/experience-certificate');
  } catch {
    // Never fail API response if path revalidation throws
  }
}

export async function GET(request: Request) {
  try {
    const auth = await requireAccess();
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const latestSettlementFor = searchParams.get('latestSettlementFor')?.trim();

    if (latestSettlementFor) {
      const latest = await withDbTimeout(
        prisma.settlement.findFirst({
          where: { workerId: latestSettlementFor },
          orderBy: { createdAt: 'desc' },
          select: { lastWorkingDay: true },
        }),
        3500,
        null
      );
      return NextResponse.json({
        success: true,
        lastWorkingDay: latest?.lastWorkingDay
          ? latest.lastWorkingDay instanceof Date
            ? latest.lastWorkingDay.toISOString()
            : String(latest.lastWorkingDay)
          : null,
      });
    }

    const page = Math.max(1, Number(searchParams.get('page')) || 1);
    const limit = Math.max(1, Math.min(100, Number(searchParams.get('limit')) || 50));
    const search = searchParams.get('search')?.trim();

    const whereClause: any = {};
    if (search) {
      const terms = search.split(/\s+/).filter(Boolean);
      const makeOr = (term: string) => [
        { refNo: { contains: term, mode: 'insensitive' } },
        { workerId: { contains: term, mode: 'insensitive' } },
        { name: { contains: term, mode: 'insensitive' } },
        { designation: { contains: term, mode: 'insensitive' } },
        { department: { contains: term, mode: 'insensitive' } },
        { companyName: { contains: term, mode: 'insensitive' } },
      ];
      if (terms.length === 1) {
        whereClause.OR = makeOr(terms[0]);
      } else if (terms.length > 1) {
        whereClause.AND = terms.map((t) => ({ OR: makeOr(t) }));
      }
    }

    const [total, records] = await withDbTimeout(
      Promise.all([
        prisma.experienceCertificate.count({ where: whereClause }),
        prisma.experienceCertificate.findMany({
          where: whereClause,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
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
            worker: { select: WORKER_SELECT },
          },
        }),
      ]),
      5000
    );

    return NextResponse.json({
      success: true,
      records,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err: any) {
    console.error('[API GET /api/experience-certificate] Error:', err);
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Failed to load experience certificates.',
        records: [],
        total: 0,
        page: 1,
        totalPages: 0,
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAccess();
    if (!auth.ok) return auth.response;

    const input = await request.json().catch(() => null);
    if (!input || typeof input !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Invalid request body.' },
        { status: 400 }
      );
    }

    const refNo = typeof input.refNo === 'string' ? input.refNo.trim() : '';
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    if (!refNo) {
      return NextResponse.json(
        { success: false, error: 'Reference Number is required.' },
        { status: 400 }
      );
    }
    if (!name) {
      return NextResponse.json(
        { success: false, error: 'Employee Name is required.' },
        { status: 400 }
      );
    }
    if (!input.data || typeof input.data !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Certificate data is required.' },
        { status: 400 }
      );
    }

    let workerDbId: string | null = null;
    if (typeof input.workerId === 'string' && input.workerId.trim()) {
      const cleanWorkerId = input.workerId.trim();
      const worker = await withDbTimeout(
        prisma.worker.findFirst({
          where: { OR: [{ workerId: cleanWorkerId }, { id: cleanWorkerId }] },
          select: { id: true },
        }),
        5000,
        null
      );
      if (worker) {
        workerDbId = worker.id;
      }
    }

    const validStatus = input.status === 'DRAFT' ? 'DRAFT' : 'ISSUED';
    const cleanStr = (v: unknown) =>
      typeof v === 'string' && v.trim() ? v.trim() : null;

    if (typeof input.id === 'string' && input.id.trim()) {
      const targetId = input.id.trim();
      const existing = await withDbTimeout(
        prisma.experienceCertificate.findUnique({ where: { id: targetId } }),
        5000
      );
      if (!existing) {
        return NextResponse.json(
          { success: false, error: 'Experience certificate not found to update.' },
          { status: 404 }
        );
      }

      const updated = await withDbTimeout(
        prisma.experienceCertificate.update({
          where: { id: targetId },
          data: {
            refNo,
            workerId: cleanStr(input.workerId),
            workerDbId,
            name,
            designation: cleanStr(input.designation),
            department: cleanStr(input.department),
            companyName: cleanStr(input.companyName),
            startDate: cleanStr(input.startDate),
            endDate: cleanStr(input.endDate),
            certificateDate: cleanStr(input.certificateDate),
            status: validStatus,
            data: input.data,
            updatedAt: new Date(),
          },
          include: { worker: { select: WORKER_SELECT } },
        }),
        6000
      );

      await logAction(
        'WORKERS',
        'UPDATE_EXPERIENCE_CERTIFICATE',
        `Updated experience certificate Ref: ${updated.refNo} for ${updated.name} (Worker ID: ${updated.workerId || 'N/A'})`
      );
      safeRevalidate();

      return NextResponse.json({ success: true, record: updated });
    }

    const created = await withDbTimeout(
      prisma.experienceCertificate.create({
        data: {
          refNo,
          workerId: cleanStr(input.workerId),
          workerDbId,
          name,
          designation: cleanStr(input.designation),
          department: cleanStr(input.department),
          companyName: cleanStr(input.companyName),
          startDate: cleanStr(input.startDate),
          endDate: cleanStr(input.endDate),
          certificateDate: cleanStr(input.certificateDate),
          status: validStatus,
          data: input.data,
          createdById:
            (auth.session?.user as any)?.id ||
            (auth.session?.user as any)?.userId ||
            null,
        },
        include: { worker: { select: WORKER_SELECT } },
      }),
      6000
    );

    await logAction(
      'WORKERS',
      'CREATE_EXPERIENCE_CERTIFICATE',
      `Created experience certificate Ref: ${created.refNo} for ${created.name} (Worker ID: ${created.workerId || 'N/A'})`
    );
    safeRevalidate();

    return NextResponse.json({ success: true, record: created });
  } catch (err: any) {
    console.error('[API POST /api/experience-certificate] Error:', err);
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'An unexpected error occurred while saving the certificate.',
      },
      { status: 500 }
    );
  }
}
