import prisma, { withDbTimeout } from '@/lib/prisma';
import {
  normalizeWorkerCode,
  parsePendingWorkerIdList,
} from './catalog';

export { normalizeWorkerCode, parsePendingWorkerIdList };

/**
 * Checks Trainings that have `pendingWorkerIds` and automatically links any IDs
 * that now exist in the ERP `Worker` table, removing matched codes from `pendingWorkerIds`.
 *
 * Safe to call on page loads & report generation: runs at most 1 fast read + 1 worker batch query
 * when pending IDs exist, and never throws to avoid breaking page rendering.
 */
export async function syncPendingTrainingWorkers(
  specificTrainingId?: string
): Promise<{ syncedTrainings: number; syncedWorkersCount: number }> {
  try {
    const whereClause: any = {
      NOT: { pendingWorkerIds: { isEmpty: true } },
    };
    if (specificTrainingId) {
      whereClause.id = specificTrainingId;
    }

    const trainingsWithPending = await withDbTimeout(
      prisma.training.findMany({
        where: whereClause,
        select: {
          id: true,
          pendingWorkerIds: true,
          workers: { select: { id: true, workerId: true } },
        },
      }),
      4000,
      []
    );

    if (!trainingsWithPending || trainingsWithPending.length === 0) {
      return { syncedTrainings: 0, syncedWorkersCount: 0 };
    }

    // Collect all candidate workerId strings (including leading-zero stripped variants)
    const idCandidates = new Set<string>();
    for (const tr of trainingsWithPending) {
      for (const rawCode of tr.pendingWorkerIds || []) {
        const clean = String(rawCode || '').trim();
        if (!clean) continue;
        idCandidates.add(clean);
        const stripped = clean.replace(/^0+/, '');
        if (stripped) idCandidates.add(stripped);
      }
    }

    if (idCandidates.size === 0) {
      return { syncedTrainings: 0, syncedWorkersCount: 0 };
    }

    const foundWorkers = await withDbTimeout(
      prisma.worker.findMany({
        where: {
          isDeleted: false,
          workerId: { in: Array.from(idCandidates) },
        },
        select: { id: true, workerId: true },
      }),
      4500,
      []
    );

    const workerByCode = new Map<string, string>();
    for (const w of foundWorkers) {
      const lower = String(w.workerId || '').trim().toLowerCase();
      if (lower) workerByCode.set(lower, w.id);
      const stripped = normalizeWorkerCode(w.workerId);
      if (stripped && !workerByCode.has(stripped)) {
        workerByCode.set(stripped, w.id);
      }
    }

    let syncedTrainings = 0;
    let syncedWorkersCount = 0;

    for (const tr of trainingsWithPending) {
      const alreadyLinkedDbIds = new Set(tr.workers.map((w) => w.id));
      const alreadyLinkedCodes = new Set(
        tr.workers.map((w) => normalizeWorkerCode(w.workerId))
      );

      const toConnectDbIds = new Set<string>();
      const remainingPending: string[] = [];
      const seenPending = new Set<string>();
      let changed = false;

      for (const rawCode of tr.pendingWorkerIds || []) {
        const clean = String(rawCode || '').trim();
        if (!clean) {
          changed = true;
          continue;
        }
        const lower = clean.toLowerCase();
        const norm = normalizeWorkerCode(clean);

        // Already linked? Just drop it from pendingWorkerIds
        if (alreadyLinkedCodes.has(norm)) {
          changed = true;
          continue;
        }

        const matchedDbId = workerByCode.get(lower) || workerByCode.get(norm);
        if (matchedDbId) {
          changed = true;
          if (!alreadyLinkedDbIds.has(matchedDbId)) {
            toConnectDbIds.add(matchedDbId);
          }
          continue;
        }

        if (!seenPending.has(lower)) {
          seenPending.add(lower);
          remainingPending.push(clean);
        } else {
          changed = true;
        }
      }

      if (changed) {
        await withDbTimeout(
          prisma.training.update({
            where: { id: tr.id },
            data: {
              pendingWorkerIds: remainingPending,
              ...(toConnectDbIds.size > 0
                ? {
                    workers: {
                      connect: Array.from(toConnectDbIds).map((id) => ({ id })),
                    },
                  }
                : {}),
            },
          }),
          4000,
          null
        );
        syncedTrainings += 1;
        syncedWorkersCount += toConnectDbIds.size;
      }
    }

    return { syncedTrainings, syncedWorkersCount };
  } catch (err) {
    console.warn('[syncPendingTrainingWorkers] Skipped due to error:', err);
    return { syncedTrainings: 0, syncedWorkersCount: 0 };
  }
}

/**
 * Given manually selected Worker DB IDs and raw candidate pending Employee IDs,
 * performs one batch lookup against `prisma.worker`:
 * - Any candidate code that already exists in ERP (non-deleted) is merged into `finalWorkerIds`.
 * - Any candidate code matching an already-selected worker is dropped from pending.
 * - Remaining unmatched codes are deduplicated and returned in `remainingPending`.
 */
export async function resolvePendingWorkerIdsForSave(
  selectedWorkerDbIds: string[],
  candidatePendingCodes: string[]
): Promise<{ finalWorkerIds: string[]; remainingPending: string[] }> {
  const uniqueSelected = Array.from(
    new Set(selectedWorkerDbIds.map((id) => String(id || '').trim()).filter(Boolean))
  );
  const uniquePending = parsePendingWorkerIdList(candidatePendingCodes.join(','));

  if (uniquePending.length === 0) {
    return { finalWorkerIds: uniqueSelected, remainingPending: [] };
  }

  const idCandidates = new Set<string>();
  for (const code of uniquePending) {
    idCandidates.add(code);
    const stripped = code.replace(/^0+/, '');
    if (stripped) idCandidates.add(stripped);
  }

  const orConditions: any[] = [];
  if (uniqueSelected.length > 0) {
    orConditions.push({ id: { in: uniqueSelected } });
  }
  if (idCandidates.size > 0) {
    orConditions.push({
      isDeleted: false,
      workerId: { in: Array.from(idCandidates) },
    });
  }

  const foundWorkers = await withDbTimeout(
    prisma.worker.findMany({
      where: { OR: orConditions },
      select: { id: true, workerId: true, isDeleted: true },
    }),
    5000,
    []
  );

  const selectedCodes = new Set<string>();
  const workerByCode = new Map<string, string>();
  const selectedSet = new Set(uniqueSelected);

  for (const w of foundWorkers) {
    const lower = String(w.workerId || '').trim().toLowerCase();
    const norm = normalizeWorkerCode(w.workerId);
    if (selectedSet.has(w.id)) {
      if (lower) selectedCodes.add(lower);
      if (norm) selectedCodes.add(norm);
    }
    if (!w.isDeleted) {
      if (lower) workerByCode.set(lower, w.id);
      if (norm && !workerByCode.has(norm)) workerByCode.set(norm, w.id);
    }
  }

  const finalSet = new Set(uniqueSelected);
  const remainingPending: string[] = [];

  for (const code of uniquePending) {
    const lower = code.toLowerCase();
    const norm = normalizeWorkerCode(code);
    if (selectedCodes.has(lower) || selectedCodes.has(norm)) {
      continue;
    }
    const matchedDbId = workerByCode.get(lower) || workerByCode.get(norm);
    if (matchedDbId) {
      finalSet.add(matchedDbId);
      continue;
    }
    remainingPending.push(code);
  }

  return {
    finalWorkerIds: Array.from(finalSet),
    remainingPending,
  };
}
