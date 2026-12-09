'use server';

import prisma, { withDbTimeout } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { logAction } from '@/lib/audit';
import { revalidatePath } from 'next/cache';
import { hasModuleAccess } from '@/lib/permissions';

async function checkAuth() {
  const session = await getSession();
  if (!session || !session.user) {
    return { authorized: false, error: 'Unauthorized: Please log in', session: null };
  }
  const hasAccess =
    hasModuleAccess(session.user, 'PAYROLL') ||
    hasModuleAccess(session.user, 'SETTLEMENTS');

  if (!hasAccess) {
    return {
      authorized: false,
      error: 'Unauthorized: Access to Payroll is restricted',
      session,
    };
  }
  return { authorized: true, error: null, session };
}

export interface SaveUnpaidSalaryInput {
  id?: string;
  refNo: string;
  workerId?: string;
  name: string;
  designation?: string;
  department?: string;
  salaryMonth?: string;
  statementDate?: string;
  totalAmount?: number;
  status?: 'PENDING' | 'APPROVED' | 'PAID';
  data: any;
}

const WORKER_SELECT = {
  id: true,
  name: true,
  workerId: true,
  designation: true,
  department: { select: { name: true } },
  company: { select: { name: true } },
};

export async function saveUnpaidSalary(input: SaveUnpaidSalaryInput) {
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
      return { success: false, error: 'Unpaid salary document data is required.' };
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

    const normalizedStatus =
      input.status === 'APPROVED' || input.status === 'PAID' ? input.status : 'PENDING';
    const numericTotal = Number.isFinite(Number(input.totalAmount))
      ? Number(input.totalAmount)
      : 0;

    if (input.id) {
      const existing = await withDbTimeout(
        prisma.unpaidSalary.findUnique({ where: { id: input.id } }),
        5000
      );

      if (!existing) {
        return { success: false, error: 'Unpaid salary record not found to update.' };
      }

      const updated = await withDbTimeout(
        prisma.unpaidSalary.update({
          where: { id: input.id },
          data: {
            refNo: input.refNo.trim(),
            workerId: input.workerId ? input.workerId.trim() : null,
            workerDbId,
            name: input.name.trim(),
            designation: input.designation ? input.designation.trim() : null,
            department: input.department ? input.department.trim() : null,
            salaryMonth: input.salaryMonth ? input.salaryMonth.trim() : null,
            statementDate: input.statementDate ? input.statementDate.trim() : null,
            totalAmount: numericTotal,
            status: normalizedStatus,
            data: input.data,
            updatedAt: new Date(),
          },
          include: { worker: { select: WORKER_SELECT } },
        }),
        5000
      );

      await logAction(
        'PAYROLL',
        'UPDATE_UNPAID_SALARY',
        `Updated unpaid salary Ref: ${updated.refNo} for ${updated.name} (Worker ID: ${updated.workerId || 'N/A'})`
      );

      revalidatePath('/payroll/unpaid-salary');
      revalidatePath('/unpaid-salary');
      revalidatePath('/payroll');

      return { success: true, record: updated };
    } else {
      const created = await withDbTimeout(
        prisma.unpaidSalary.create({
          data: {
            refNo: input.refNo.trim(),
            workerId: input.workerId ? input.workerId.trim() : null,
            workerDbId,
            name: input.name.trim(),
            designation: input.designation ? input.designation.trim() : null,
            department: input.department ? input.department.trim() : null,
            salaryMonth: input.salaryMonth ? input.salaryMonth.trim() : null,
            statementDate: input.statementDate ? input.statementDate.trim() : null,
            totalAmount: numericTotal,
            status: normalizedStatus,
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
        'PAYROLL',
        'CREATE_UNPAID_SALARY',
        `Created unpaid salary Ref: ${created.refNo} for ${created.name} (Worker ID: ${created.workerId || 'N/A'})`
      );

      revalidatePath('/payroll/unpaid-salary');
      revalidatePath('/unpaid-salary');
      revalidatePath('/payroll');

      return { success: true, record: created };
    }
  } catch (err: any) {
    console.error('Failed to save unpaid salary:', err);
    return {
      success: false,
      error: err.message || 'An unexpected error occurred while saving the unpaid salary record.',
    };
  }
}

export async function getSavedUnpaidSalaries(params?: {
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
        { salaryMonth: { contains: term, mode: 'insensitive' } },
        { statementDate: { contains: term, mode: 'insensitive' } },
      ];
      if (terms.length === 1) {
        whereClause.OR = makeOr(terms[0]);
      } else if (terms.length > 1) {
        whereClause.AND = terms.map((t) => ({ OR: makeOr(t) }));
      }
    }

    const [total, records] = await withDbTimeout(
      Promise.all([
        prisma.unpaidSalary.count({ where: whereClause }),
        prisma.unpaidSalary.findMany({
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
            salaryMonth: true,
            statementDate: true,
            totalAmount: true,
            status: true,
            data: true,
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
      records,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  } catch (err: any) {
    console.error('Failed to get saved unpaid salaries:', err);
    return {
      success: false,
      error: err.message || 'Failed to fetch saved unpaid salary records.',
      records: [],
      total: 0,
      page: 1,
      totalPages: 0,
    };
  }
}

export async function getUnpaidSalaryById(id: string) {
  try {
    const auth = await checkAuth();
    if (!auth.authorized) {
      return { success: false, error: auth.error, record: null };
    }

    const record = await withDbTimeout(
      prisma.unpaidSalary.findUnique({
        where: { id },
        include: { worker: { select: WORKER_SELECT } },
      }),
      5000
    );

    if (!record) {
      return { success: false, error: 'Unpaid salary record not found.', record: null };
    }

    return { success: true, record };
  } catch (err: any) {
    console.error('Failed to get unpaid salary by id:', err);
    return { success: false, error: err.message || 'Database error', record: null };
  }
}

export async function updateUnpaidSalaryStatus(id: string, status: string) {
  try {
    const auth = await checkAuth();
    if (!auth.authorized) {
      return { success: false, error: auth.error };
    }

    const existing = await withDbTimeout(
      prisma.unpaidSalary.findUnique({ where: { id } }),
      5000
    );
    if (!existing) {
      return { success: false, error: 'Unpaid salary record not found.' };
    }

    const normalizedStatus = status.trim().toUpperCase();
    const validStatus =
      normalizedStatus === 'APPROVED' || normalizedStatus === 'PAID'
        ? normalizedStatus
        : 'PENDING';

    const currentData =
      typeof existing.data === 'object' && existing.data !== null
        ? (existing.data as any)
        : {};
    const updatedData = { ...currentData, status: validStatus };

    await withDbTimeout(
      prisma.unpaidSalary.update({
        where: { id },
        data: { status: validStatus, data: updatedData },
      }),
      5000
    );

    await logAction(
      'PAYROLL',
      'UPDATE_UNPAID_SALARY_STATUS',
      `Updated unpaid salary Ref: ${existing.refNo} (${existing.name}) status to ${validStatus}`
    );

    revalidatePath('/payroll/unpaid-salary');
    revalidatePath('/unpaid-salary');
    revalidatePath('/payroll');

    return { success: true };
  } catch (err: any) {
    console.error('Failed to update unpaid salary status:', err);
    return { success: false, error: err.message || 'Failed to update status.' };
  }
}

export async function deleteUnpaidSalary(id: string) {
  try {
    const auth = await checkAuth();
    if (!auth.authorized) {
      return { success: false, error: auth.error };
    }

    const existing = await withDbTimeout(
      prisma.unpaidSalary.findUnique({ where: { id } }),
      5000
    );
    if (!existing) {
      return { success: false, error: 'Unpaid salary record not found.' };
    }

    await withDbTimeout(
      prisma.unpaidSalary.delete({ where: { id } }),
      5000
    );

    await logAction(
      'PAYROLL',
      'DELETE_UNPAID_SALARY',
      `Deleted unpaid salary Ref: ${existing.refNo} for ${existing.name}`
    );

    revalidatePath('/payroll/unpaid-salary');
    revalidatePath('/unpaid-salary');
    revalidatePath('/payroll');

    return { success: true };
  } catch (err: any) {
    console.error('Failed to delete unpaid salary:', err);
    return { success: false, error: err.message || 'Failed to delete record.' };
  }
}
