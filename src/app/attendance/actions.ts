'use server';

import prisma from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { hasModuleAccess } from '@/lib/permissions';
import { parseFlexibleDate } from '@/lib/formatDate';

async function requireAttendanceAccess() {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false as const, error: 'Unauthorized: Please log in first.' };
  }
  if (!hasModuleAccess(session.user, 'ATTENDANCE')) {
    return { ok: false as const, error: 'Forbidden: Missing ATTENDANCE permission.' };
  }
  return { ok: true as const, user: session.user };
}

export async function markAttendance(formData: FormData): Promise<void> {
  const auth = await requireAttendanceAccess();
  if (!auth.ok) return;

  const dateStr = formData.get('date') as string;
  const companyId = formData.get('companyId') as string;

  if (!dateStr || !companyId) {
    return;
  }

  const parsed = parseFlexibleDate(dateStr);
  if (!parsed) {
    return;
  }

  const startOfDay = new Date(parsed);
  startOfDay.setUTCHours(0, 0, 0, 0);

  const endOfDay = new Date(parsed);
  endOfDay.setUTCHours(23, 59, 59, 999);

  const records: { workerId: string; date: Date; status: string }[] = [];
  const entries = Array.from(formData.entries());
  for (const [key, value] of entries) {
    if (key.startsWith('status_')) {
      const workerId = key.replace('status_', '');
      records.push({
        workerId,
        date: startOfDay,
        status: value as string,
      });
    }
  }

  try {
    const workerIds = records.map((r) => r.workerId);

    if (records.length > 0) {
      await prisma.$transaction([
        prisma.attendance.deleteMany({
          where: {
            workerId: { in: workerIds },
            date: {
              gte: startOfDay,
              lte: endOfDay,
            },
          },
        }),
        prisma.attendance.createMany({
          data: records,
        }),
      ]);
    }
  } catch (error) {
    console.error('Failed to mark attendance', error);
    return;
  }

  revalidatePath('/attendance');
  revalidatePath('/');
  redirect(`/attendance?date=${encodeURIComponent(dateStr)}`);
}

export async function applyLeaveRequest(formData: FormData) {
  const auth = await requireAttendanceAccess();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }

  const workerId = formData.get('workerId') as string;
  const leaveType = (formData.get('leaveType') as string) || 'CASUAL';
  const startDateStr = formData.get('startDate') as string;
  const endDateStr = formData.get('endDate') as string;
  const reason = (formData.get('reason') as string) || null;

  if (!workerId || !startDateStr || !endDateStr) {
    return { success: false, error: 'Employee, start date, and end date are required.' };
  }

  const startDate = parseFlexibleDate(startDateStr);
  const endDate = parseFlexibleDate(endDateStr);

  if (!startDate || !endDate || startDate > endDate) {
    return { success: false, error: 'Invalid start date or end date.' };
  }

  const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
  const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

  try {
    await prisma.leaveRequest.create({
      data: {
        workerId,
        leaveType,
        startDate,
        endDate,
        days,
        reason,
        status: 'PENDING',
      },
    });

    revalidatePath('/attendance');
    return { success: true };
  } catch (err: any) {
    console.error('Error applying for leave:', err);
    return { success: false, error: err.message || 'Failed to submit leave request.' };
  }
}

export async function updateLeaveStatus(
  leaveId: string,
  status: 'APPROVED' | 'REJECTED',
  rejectionReason?: string,
  approvedBy?: string
) {
  const auth = await requireAttendanceAccess();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }

  try {
    const leave = await prisma.leaveRequest.findUnique({
      where: { id: leaveId },
      select: { id: true, workerId: true, startDate: true, endDate: true },
    });

    if (!leave) {
      return { success: false, error: 'Leave request not found.' };
    }

    await prisma.leaveRequest.update({
      where: { id: leaveId },
      data: {
        status,
        rejectionReason: status === 'REJECTED' ? rejectionReason || 'Rejected by management' : null,
        approvedBy: status === 'APPROVED' ? approvedBy || auth.user.name || 'HR Admin' : null,
      },
    });

    // If APPROVED, batch-sync all leave days in a single atomic transaction instead of O(N) sequential queries
    if (status === 'APPROVED') {
      const rangeStart = new Date(leave.startDate);
      rangeStart.setUTCHours(0, 0, 0, 0);

      const rangeEnd = new Date(leave.endDate);
      rangeEnd.setUTCHours(23, 59, 59, 999);

      const leaveRows: { workerId: string; date: Date; status: string }[] = [];
      const cursor = new Date(rangeStart);
      let safetyCounter = 0;
      while (cursor <= rangeEnd && safetyCounter < 366) {
        leaveRows.push({
          workerId: leave.workerId,
          date: new Date(cursor),
          status: 'LEAVE',
        });
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        safetyCounter++;
      }

      if (leaveRows.length > 0) {
        await prisma.$transaction([
          prisma.attendance.deleteMany({
            where: {
              workerId: leave.workerId,
              date: { gte: rangeStart, lte: rangeEnd },
            },
          }),
          prisma.attendance.createMany({
            data: leaveRows,
          }),
        ]);
      }
    }

    revalidatePath('/attendance');
    return { success: true };
  } catch (err: any) {
    console.error('Error updating leave status:', err);
    return { success: false, error: err.message || 'Failed to update leave status.' };
  }
}

export async function addHoliday(formData: FormData) {
  const auth = await requireAttendanceAccess();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }

  const title = formData.get('title') as string;
  const startDateStr = formData.get('startDate') as string;
  const endDateStr = formData.get('endDate') as string;
  const type = (formData.get('type') as string) || 'PUBLIC';
  const companyId = (formData.get('companyId') as string) || null;
  const description = (formData.get('description') as string) || null;

  if (!title || !startDateStr || !endDateStr) {
    return { success: false, error: 'Title, start date, and end date are required.' };
  }

  const startDate = parseFlexibleDate(startDateStr);
  const endDate = parseFlexibleDate(endDateStr);

  if (!startDate || !endDate || startDate > endDate) {
    return { success: false, error: 'Invalid start or end date.' };
  }

  try {
    await prisma.holiday.create({
      data: {
        title,
        startDate,
        endDate,
        type,
        companyId: companyId && companyId.trim() !== '' ? companyId : null,
        description,
      },
    });

    revalidatePath('/attendance');
    return { success: true };
  } catch (err: any) {
    console.error('Error creating holiday:', err);
    return { success: false, error: err.message || 'Failed to create holiday.' };
  }
}

export async function deleteHoliday(id: string) {
  const auth = await requireAttendanceAccess();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }

  try {
    await prisma.holiday.delete({
      where: { id },
    });

    revalidatePath('/attendance');
    return { success: true };
  } catch (err: any) {
    console.error('Error deleting holiday:', err);
    return { success: false, error: err.message || 'Failed to delete holiday.' };
  }
}
