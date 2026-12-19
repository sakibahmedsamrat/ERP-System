'use server';

import prisma, { withDbTimeout } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { logAction } from '@/lib/audit';
import { revalidatePath } from 'next/cache';
import { hasModuleAccess } from '@/lib/permissions';

function safeRevalidate() {
  try {
    revalidatePath('/experience-certificate');
  } catch {
    // Ignore revalidation errors so callers still get a clean response
  }
}

function toPlainJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

async function checkAuth() {
  const session = await getSession();
  if (!session || !session.user) {
    return {
      authorized: false,
      error: 'Unauthorized: Please log in',
      session: null,
    };
  }
  const hasAccess =
    hasModuleAccess(session.user, 'WORKERS') ||
    hasModuleAccess(session.user, 'CONFIRMATIONS') ||
    hasModuleAccess(session.user, 'PAYROLL') ||
    hasModuleAccess(session.user, 'SETTLEMENTS');

  if (!hasAccess) {
    return {
      authorized: false,
      error: 'Unauthorized: Access to Experience Certificates is restricted',
      session,
    };
  }
  return { authorized: true, error: null, session };
}

export interface SaveExperienceCertificateInput {
  id?: string;
  refNo: string;
  workerId?: string;
  name: string;
  designation?: string;
  department?: string;
  companyName?: string;
  startDate?: string;
  endDate?: string;
  certificateDate?: string;
  status?: 'ISSUED' | 'DRAFT';
  data: any;
}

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

export async function getWorkerLatestSettlementDate(workerDbId: string) {
  try {
    const auth = await checkAuth();
    if (!auth.authorized || !workerDbId) {
      return { success: false, lastWorkingDay: null as string | null };
    }

    const latest = await withDbTimeout(
      prisma.settlement.findFirst({
        where: { workerId: workerDbId },
        orderBy: { createdAt: 'desc' },
        select: { lastWorkingDay: true },
      }),
      3500,
      null
    );

    if (latest?.lastWorkingDay) {
      return {
        success: true,
        lastWorkingDay:
          latest.lastWorkingDay instanceof Date
            ? latest.lastWorkingDay.toISOString()
            : String(latest.lastWorkingDay),
      };
    }

    return { success: true, lastWorkingDay: null as string | null };
  } catch {
    return { success: false, lastWorkingDay: null as string | null };
  }
}

export async function saveExperienceCertificate(
  input: SaveExperienceCertificateInput
) {
  try {
    const auth = await checkAuth();
    if (!auth.authorized) {
      return { success: false, error: auth.error };
    }

    if (!input.refNo || !input.refNo.trim()) {
      return { success: false, error: 'Reference Number is required.' };
    }
    if (!input.name || !input.name.trim()) {
      return { success: false, error: 'Employee Name is required.' };
    }
    if (!input.data || typeof input.data !== 'object') {
      return { success: false, error: 'Certificate data is required.' };
    }

    let workerDbId: string | null = null;
    if (input.workerId && input.workerId.trim()) {
      const cleanWorkerId = input.workerId.trim();
      const worker = await withDbTimeout(
        prisma.worker.findFirst({
          where: {
            OR: [{ workerId: cleanWorkerId }, { id: cleanWorkerId }],
          },
          select: { id: true },
        }),
        5000
      );
      if (worker) {
        workerDbId = worker.id;
      }
    }

    const validStatus = input.status === 'DRAFT' ? 'DRAFT' : 'ISSUED';

    if (input.id) {
      const existing = await withDbTimeout(
        prisma.experienceCertificate.findUnique({ where: { id: input.id } }),
        5000
      );
      if (!existing) {
        return {
          success: false,
          error: 'Experience certificate not found to update.',
        };
      }

      const updated = await withDbTimeout(
        prisma.experienceCertificate.update({
          where: { id: input.id },
          data: {
            refNo: input.refNo.trim(),
            workerId: input.workerId ? input.workerId.trim() : null,
            workerDbId,
            name: input.name.trim(),
            designation: input.designation ? input.designation.trim() : null,
            department: input.department ? input.department.trim() : null,
            companyName: input.companyName ? input.companyName.trim() : null,
            startDate: input.startDate ? input.startDate.trim() : null,
            endDate: input.endDate ? input.endDate.trim() : null,
            certificateDate: input.certificateDate
              ? input.certificateDate.trim()
              : null,
            status: validStatus,
            data: input.data,
            updatedAt: new Date(),
          },
          include: { worker: { select: WORKER_SELECT } },
        }),
        5000
      );

      await logAction(
        'WORKERS',
        'UPDATE_EXPERIENCE_CERTIFICATE',
        `Updated experience certificate Ref: ${updated.refNo} for ${updated.name} (Worker ID: ${updated.workerId || 'N/A'})`
      );

      safeRevalidate();

      return { success: true, record: toPlainJson(updated) };
    } else {
      const created = await withDbTimeout(
        prisma.experienceCertificate.create({
          data: {
            refNo: input.refNo.trim(),
            workerId: input.workerId ? input.workerId.trim() : null,
            workerDbId,
            name: input.name.trim(),
            designation: input.designation ? input.designation.trim() : null,
            department: input.department ? input.department.trim() : null,
            companyName: input.companyName ? input.companyName.trim() : null,
            startDate: input.startDate ? input.startDate.trim() : null,
            endDate: input.endDate ? input.endDate.trim() : null,
            certificateDate: input.certificateDate
              ? input.certificateDate.trim()
              : null,
            status: validStatus,
            data: input.data,
            createdById:
              (auth.session?.user as any)?.id ||
              (auth.session?.user as any)?.userId ||
              null,
          },
          include: { worker: { select: WORKER_SELECT } },
        }),
        5000
      );

      await logAction(
        'WORKERS',
        'CREATE_EXPERIENCE_CERTIFICATE',
        `Created experience certificate Ref: ${created.refNo} for ${created.name} (Worker ID: ${created.workerId || 'N/A'})`
      );

      safeRevalidate();

      return { success: true, record: toPlainJson(created) };
    }
  } catch (err: any) {
    console.error('Failed to save experience certificate:', err);
    return {
      success: false,
      error:
        err?.message ||
        'An unexpected error occurred while saving the certificate.',
    };
  }
}

export async function getSavedExperienceCertificates(params?: {
  search?: string;
  page?: number;
  limit?: number;
}) {
  try {
    const auth = await checkAuth();
    if (!auth.authorized) {
      return {
        success: false,
        error: auth.error,
        records: [],
        total: 0,
        page: 1,
        totalPages: 0,
      };
    }

    const page = Math.max(1, params?.page || 1);
    const limit = Math.max(1, Math.min(100, params?.limit || 50));
    const search = params?.search?.trim();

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

    return {
      success: true,
      records: toPlainJson(records),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  } catch (err: any) {
    console.error('Failed to get saved experience certificates:', err);
    return {
      success: false,
      error: err?.message || 'Failed to load experience certificates.',
      records: [],
      total: 0,
      page: 1,
      totalPages: 0,
    };
  }
}

export async function getExperienceCertificateById(id: string) {
  try {
    const auth = await checkAuth();
    if (!auth.authorized) {
      return { success: false, error: auth.error, record: null };
    }

    const record = await withDbTimeout(
      prisma.experienceCertificate.findUnique({
        where: { id },
        include: { worker: { select: WORKER_SELECT } },
      }),
      5000
    );

    if (!record) {
      return {
        success: false,
        error: 'Experience certificate not found.',
        record: null,
      };
    }

    return { success: true, record: toPlainJson(record) };
  } catch (err: any) {
    console.error('Failed to get experience certificate by id:', err);
    return {
      success: false,
      error: err?.message || 'Database error',
      record: null,
    };
  }
}

export async function updateExperienceCertificateStatus(
  id: string,
  status: string
) {
  try {
    const auth = await checkAuth();
    if (!auth.authorized) {
      return { success: false, error: auth.error };
    }

    const existing = await withDbTimeout(
      prisma.experienceCertificate.findUnique({ where: { id } }),
      5000
    );
    if (!existing) {
      return { success: false, error: 'Experience certificate not found.' };
    }

    const validStatus =
      status.trim().toUpperCase() === 'DRAFT' ? 'DRAFT' : 'ISSUED';
    const currentData =
      typeof existing.data === 'object' && existing.data !== null
        ? (existing.data as any)
        : {};

    await withDbTimeout(
      prisma.experienceCertificate.update({
        where: { id },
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

    return { success: true };
  } catch (err: any) {
    console.error('Failed to update experience certificate status:', err);
    return { success: false, error: err?.message || 'Failed to update status.' };
  }
}

export async function deleteExperienceCertificate(id: string) {
  try {
    const auth = await checkAuth();
    if (!auth.authorized) {
      return { success: false, error: auth.error };
    }

    const existing = await withDbTimeout(
      prisma.experienceCertificate.findUnique({ where: { id } }),
      5000
    );
    if (!existing) {
      return { success: false, error: 'Experience certificate not found.' };
    }

    await withDbTimeout(
      prisma.experienceCertificate.delete({ where: { id } }),
      5000
    );

    await logAction(
      'WORKERS',
      'DELETE_EXPERIENCE_CERTIFICATE',
      `Deleted experience certificate Ref: ${existing.refNo} for ${existing.name}`
    );

    safeRevalidate();

    return { success: true };
  } catch (err: any) {
    console.error('Failed to delete experience certificate:', err);
    return { success: false, error: err?.message || 'Failed to delete record.' };
  }
}
