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

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireAccess();
    if (!auth.ok) return auth.response;

    const record = await withDbTimeout(
      prisma.experienceCertificate.findUnique({
        where: { id: params.id },
        include: { worker: { select: WORKER_SELECT } },
      }),
      5000
    );

    if (!record) {
      return NextResponse.json(
        { success: false, error: 'Experience certificate not found.', record: null },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, record });
  } catch (err: any) {
    console.error('[API GET /api/experience-certificate/[id]] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Database error', record: null },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireAccess();
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Invalid request body.' },
        { status: 400 }
      );
    }

    const existing = await withDbTimeout(
      prisma.experienceCertificate.findUnique({ where: { id: params.id } }),
      5000
    );
    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Experience certificate not found.' },
        { status: 404 }
      );
    }

    const validStatus =
      String(body.status || '').trim().toUpperCase() === 'DRAFT' ? 'DRAFT' : 'ISSUED';
    const currentData =
      typeof existing.data === 'object' && existing.data !== null
        ? (existing.data as any)
        : {};

    await withDbTimeout(
      prisma.experienceCertificate.update({
        where: { id: params.id },
        data: {
          status: validStatus,
          data: { ...currentData, status: validStatus },
        },
      }),
      5000
    );

    await logAction(
      'WORKERS',
      'UPDATE_EXPERIENCE_CERTIFICATE_STATUS',
      `Updated experience certificate Ref: ${existing.refNo} (${existing.name}) status to ${validStatus}`
    );
    safeRevalidate();

    return NextResponse.json({ success: true, status: validStatus });
  } catch (err: any) {
    console.error('[API PATCH /api/experience-certificate/[id]] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update status.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireAccess();
    if (!auth.ok) return auth.response;

    const existing = await withDbTimeout(
      prisma.experienceCertificate.findUnique({ where: { id: params.id } }),
      5000
    );
    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Experience certificate not found.' },
        { status: 404 }
      );
    }

    await withDbTimeout(
      prisma.experienceCertificate.delete({ where: { id: params.id } }),
      5000
    );

    await logAction(
      'WORKERS',
      'DELETE_EXPERIENCE_CERTIFICATE',
      `Deleted experience certificate Ref: ${existing.refNo} for ${existing.name}`
    );
    safeRevalidate();

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('[API DELETE /api/experience-certificate/[id]] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to delete record.' },
      { status: 500 }
    );
  }
}
