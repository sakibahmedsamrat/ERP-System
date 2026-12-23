'use server'

import prisma from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { hasModuleAccess } from '@/lib/permissions';
import { parseFlexibleDate } from '@/lib/formatDate';
import {
  calculateDurationHours,
  parseDhakaDateTimeInput,
} from './catalog';
import {
  parsePendingWorkerIdList,
  resolvePendingWorkerIdsForSave,
} from './syncPending';

async function requireTrainingAccess() {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false as const, error: 'Unauthorized: Please log in first.' };
  }
  if (!hasModuleAccess(session.user, 'TRAINING')) {
    return { ok: false as const, error: 'Forbidden: Missing TRAINING permission.' };
  }
  return { ok: true as const, user: session.user };
}

export async function createTraining(formData: FormData): Promise<void> {
  const auth = await requireTrainingAccess();
  if (!auth.ok) return;

  const title = (formData.get('title') as string)?.trim();
  const description = (formData.get('description') as string) || null;
  const location = (formData.get('location') as string) || null;
  const dateStr = formData.get('date') as string;
  const endDateStr = formData.get('endDate') as string;
  const rawStatus = ((formData.get('status') as string) || 'SCHEDULED').toUpperCase();
  const status =
    rawStatus === 'COMPLETED' || rawStatus === 'CANCELLED'
      ? rawStatus
      : 'SCHEDULED';
  const workerIds = formData.getAll('workerIds[]') as string[];
  const pendingWorkerIdsRaw = (formData.get('pendingWorkerIdsRaw') as string) || '';
  const trainerId = formData.get('trainerId') as string;

  if (!title || !dateStr) {
    return;
  }

  const date = parseDhakaDateTimeInput(dateStr) || parseFlexibleDate(dateStr);
  if (!date) return;

  const endDate = endDateStr
    ? parseDhakaDateTimeInput(endDateStr) || parseFlexibleDate(endDateStr)
    : null;
  const durationHours =
    endDate && endDate.getTime() > date.getTime()
      ? calculateDurationHours(date, endDate)
      : 0;

  const { finalWorkerIds, remainingPending } = await resolvePendingWorkerIdsForSave(
    workerIds,
    parsePendingWorkerIdList(pendingWorkerIdsRaw)
  );

  await prisma.training.create({
    data: {
      title,
      description,
      location,
      date,
      endDate,
      durationHours,
      status,
      pendingWorkerIds: remainingPending,
      ...(trainerId ? { trainer: { connect: { id: trainerId } } } : {}),
      workers: {
        connect: finalWorkerIds.map((id) => ({ id })),
      },
    },
  });

  revalidatePath('/training');
  redirect('/training');
}

export async function editTraining(id: string, formData: FormData): Promise<void> {
  const auth = await requireTrainingAccess();
  if (!auth.ok) return;

  const title = (formData.get('title') as string)?.trim();
  const description = (formData.get('description') as string) || null;
  const location = (formData.get('location') as string) || null;
  const dateStr = formData.get('date') as string;
  const endDateStr = formData.get('endDate') as string;
  const rawStatus = ((formData.get('status') as string) || 'SCHEDULED').toUpperCase();
  const status =
    rawStatus === 'COMPLETED' || rawStatus === 'CANCELLED'
      ? rawStatus
      : 'SCHEDULED';
  const workerIds = formData.getAll('workerIds[]') as string[];
  const pendingWorkerIdsRaw = (formData.get('pendingWorkerIdsRaw') as string) || '';
  const trainerId = formData.get('trainerId') as string;

  if (!title || !dateStr) {
    return;
  }

  const date = parseDhakaDateTimeInput(dateStr) || parseFlexibleDate(dateStr);
  if (!date) return;

  const endDate = endDateStr
    ? parseDhakaDateTimeInput(endDateStr) || parseFlexibleDate(endDateStr)
    : null;
  const durationHours =
    endDate && endDate.getTime() > date.getTime()
      ? calculateDurationHours(date, endDate)
      : 0;

  const { finalWorkerIds, remainingPending } = await resolvePendingWorkerIdsForSave(
    workerIds,
    parsePendingWorkerIdList(pendingWorkerIdsRaw)
  );

  await prisma.training.update({
    where: { id },
    data: {
      title,
      description,
      location,
      date,
      endDate,
      durationHours,
      status,
      pendingWorkerIds: remainingPending,
      trainerId: trainerId || null,
      workers: {
        set: finalWorkerIds.map((wId) => ({ id: wId })),
      },
    },
  });

  revalidatePath('/training');
  revalidatePath(`/training/${id}`);
  redirect('/training');
}

export async function deleteTraining(id: string) {
  const auth = await requireTrainingAccess();
  if (!auth.ok) return { error: auth.error };

  try {
    await prisma.training.delete({
      where: { id },
    });
    revalidatePath('/training');
    return { success: true };
  } catch (error) {
    console.error("Failed to delete training:", error);
    return { error: 'Failed to delete training' };
  }
}

export async function addWorkerSkill(formData: FormData) {
  const auth = await requireTrainingAccess();
  if (!auth.ok) return { success: false, error: auth.error };

  const workerId = formData.get('workerId') as string;
  const skillCategory = (formData.get('skillCategory') as string) || 'SEWING';
  const skillName = formData.get('skillName') as string;
  const proficiency = (formData.get('proficiency') as string) || 'INTERMEDIATE';
  const certifiedDateStr = formData.get('certifiedDate') as string;
  const expiryDateStr = formData.get('expiryDate') as string;
  const certifyingBody = (formData.get('certifyingBody') as string) || 'Internal MEP';

  if (!workerId || !skillName) {
    return { success: false, error: 'Employee and Skill Name are required.' };
  }

  try {
    const certifiedDate = certifiedDateStr ? parseFlexibleDate(certifiedDateStr) : null;
    const expiryDate = expiryDateStr ? parseFlexibleDate(expiryDateStr) : null;

    let status = 'VALID';
    if (expiryDate) {
      const now = new Date();
      if (expiryDate < now) {
        status = 'EXPIRED';
      } else if (expiryDate.getTime() - now.getTime() < 1000 * 60 * 60 * 24 * 60) {
        status = 'EXPIRING_SOON';
      }
    }

    await prisma.workerSkill.create({
      data: {
        workerId,
        skillCategory,
        skillName,
        proficiency,
        certifiedDate,
        expiryDate,
        certifyingBody,
        status,
      },
    });

    revalidatePath('/training');
    return { success: true };
  } catch (err: any) {
    console.error('Failed to add worker skill:', err);
    return { success: false, error: err.message || 'Failed to record employee skill.' };
  }
}

export async function deleteWorkerSkill(id: string) {
  const auth = await requireTrainingAccess();
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    await prisma.workerSkill.delete({
      where: { id },
    });
    revalidatePath('/training');
    return { success: true };
  } catch (err: any) {
    console.error('Failed to delete worker skill:', err);
    return { success: false, error: err.message || 'Failed to delete skill.' };
  }
}

export async function addComplianceCertification(formData: FormData) {
  const auth = await requireTrainingAccess();
  if (!auth.ok) return { success: false, error: auth.error };

  const workerId = formData.get('workerId') as string;
  const type = (formData.get('type') as string) || 'FIRE_SAFETY';
  const issueDateStr = formData.get('issueDate') as string;
  const expiryDateStr = formData.get('expiryDate') as string;
  const certificateNumber = (formData.get('certificateNumber') as string) || null;
  const issuingAuthority = (formData.get('issuingAuthority') as string) || 'Fire Service & Civil Defence';

  if (!workerId || !issueDateStr || !expiryDateStr) {
    return { success: false, error: 'Employee, Issue Date, and Expiry Date are required.' };
  }

  try {
    const issueDate = parseFlexibleDate(issueDateStr);
    const expiryDate = parseFlexibleDate(expiryDateStr);
    if (!issueDate || !expiryDate) {
      return { success: false, error: 'Invalid issue or expiry date.' };
    }

    const now = new Date();
    let status = 'ACTIVE';
    if (expiryDate < now) {
      status = 'EXPIRED';
    } else if (expiryDate.getTime() - now.getTime() < 1000 * 60 * 60 * 24 * 60) {
      status = 'EXPIRING_SOON';
    }

    await prisma.complianceCertification.create({
      data: {
        workerId,
        type,
        issueDate,
        expiryDate,
        certificateNumber,
        issuingAuthority,
        status,
      },
    });

    revalidatePath('/training');
    return { success: true };
  } catch (err: any) {
    console.error('Failed to add compliance certification:', err);
    return { success: false, error: err.message || 'Failed to add certification.' };
  }
}

export async function deleteComplianceCertification(id: string) {
  const auth = await requireTrainingAccess();
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    await prisma.complianceCertification.delete({
      where: { id },
    });
    revalidatePath('/training');
    return { success: true };
  } catch (err: any) {
    console.error('Failed to delete certification:', err);
    return { success: false, error: err.message || 'Failed to delete certification.' };
  }
}
