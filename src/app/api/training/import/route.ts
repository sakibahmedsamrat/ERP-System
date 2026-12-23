import { NextResponse } from 'next/server';
import prisma, { withDbTimeout } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { hasModuleAccess } from '@/lib/permissions';
import { logAction } from '@/lib/audit';
import { revalidatePath } from 'next/cache';
import {
  calculateDurationHours,
  findCatalogItemByTitle,
  parseDhakaDateTimeInput,
} from '@/app/training/catalog';

export const dynamic = 'force-dynamic';

function getField(row: Record<string, any>, aliases: string[]): string {
  const keys = Object.keys(row || {});
  for (const alias of aliases) {
    const target = alias.toLowerCase().replace(/[^a-z0-9]/g, '');
    const matchedKey = keys.find(
      (k) => k.toLowerCase().replace(/[^a-z0-9]/g, '') === target
    );
    if (matchedKey && row[matchedKey] !== undefined && row[matchedKey] !== null) {
      return String(row[matchedKey]).trim();
    }
  }
  return '';
}

function parseDatePart(raw: string): { year: number; month: number; day: number } | null {
  const clean = (raw || '').trim();
  if (!clean) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  let m = clean.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    if (year >= 1990 && year <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { year, month, day };
    }
  }

  // DD-MM-YYYY or DD/MM/YYYY
  m = clean.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    let year = Number(m[3]);
    if (year < 100) year += year < 50 ? 2000 : 1900;
    if (year >= 1990 && year <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { year, month, day };
    }
  }

  return null;
}

function parseTimePart(raw: string): { hours: number; minutes: number } | null {
  const clean = (raw || '').trim();
  if (!clean) return null;
  const m = clean.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (!m) return null;
  let hours = Number(m[1]);
  const minutes = Number(m[2]);
  const ampm = (m[3] || '').toUpperCase();
  if (minutes < 0 || minutes > 59) return null;
  if (ampm === 'PM' && hours < 12) hours += 12;
  else if (ampm === 'AM' && hours === 12) hours = 0;
  if (hours < 0 || hours > 23) return null;
  return { hours, minutes };
}

function buildDhakaDate(dateRaw: string, timeRaw: string, defaultTime: string): Date | null {
  // Handle combined datetime strings like "2026-12-23T09:30" or "2026-12-23 09:30 AM"
  if (dateRaw && !timeRaw && (dateRaw.includes('T') || dateRaw.includes(' '))) {
    const parsedDirect = parseDhakaDateTimeInput(dateRaw);
    if (parsedDirect) return parsedDirect;
  }

  const dp = parseDatePart(dateRaw);
  if (!dp) return null;
  const tp = parseTimePart(timeRaw || defaultTime) || parseTimePart(defaultTime)!;
  const yyyy = String(dp.year).padStart(4, '0');
  const mm = String(dp.month).padStart(2, '0');
  const dd = String(dp.day).padStart(2, '0');
  const hh = String(tp.hours).padStart(2, '0');
  const min = String(tp.minutes).padStart(2, '0');
  const d = new Date(`${yyyy}-${mm}-${dd}T${hh}:${min}:00+06:00`);
  return isNaN(d.getTime()) ? null : d;
}

function splitWorkerIds(raw: string): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(/[,;|\n\r]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
}

export async function POST(request: Request) {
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

    const body = await request.json().catch(() => null);
    const rawRows: any[] = Array.isArray(body?.rows) ? body.rows : [];
    if (rawRows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No CSV rows found to import.' },
        { status: 400 }
      );
    }
    if (rawRows.length > 500) {
      return NextResponse.json(
        { success: false, error: 'Please upload at most 500 training rows per batch.' },
        { status: 400 }
      );
    }

    // Gather all referenced worker IDs once to avoid N+1 database queries
    const requestedIds = new Set<string>();
    const preparedRows: {
      rowNum: number;
      title: string;
      description: string | null;
      date: Date;
      endDate: Date | null;
      durationHours: number;
      location: string | null;
      status: string;
      trainerCode: string;
      participantCodes: string[];
    }[] = [];
    const errors: string[] = [];

    rawRows.forEach((row, idx) => {
      const rowNum = idx + 2; // CSV header is row 1
      const title = getField(row, ['Training Title', 'Title', 'Training Name', 'Name']);
      if (!title) {
        errors.push(`Row ${rowNum}: Missing Training Title.`);
        return;
      }

      const rawDesc = getField(row, ['Description', 'Description & Objectives', 'Topics', 'Objectives']);
      const catalogMatch = findCatalogItemByTitle(title);
      const description = rawDesc || catalogMatch?.description || null;

      const dateStr = getField(row, ['Date', 'Training Date', 'Start Date']);
      const startTimeStr = getField(row, ['Start Time', 'Start', 'From Time']);
      const endTimeStr = getField(row, ['End Time', 'End', 'To Time']);
      const endDateStr = getField(row, ['End Date']);

      const startDate = buildDhakaDate(dateStr, startTimeStr, '09:00');
      if (!startDate) {
        errors.push(`Row ${rowNum} ("${title}"): Invalid or missing Date ("${dateStr}").`);
        return;
      }

      let endDate: Date | null = null;
      if (endDateStr || endTimeStr) {
        endDate = buildDhakaDate(endDateStr || dateStr, endTimeStr || '10:00', '10:00');
        if (endDate && endDate.getTime() <= startDate.getTime()) {
          errors.push(`Row ${rowNum} ("${title}"): End time must be after Start time.`);
          return;
        }
      }

      const durationHours = endDate ? calculateDurationHours(startDate, endDate) : 0;
      const location = getField(row, ['Location', 'Venue', 'Room']) || null;
      const rawStatus = getField(row, ['Status']).toUpperCase();
      const status =
        rawStatus === 'COMPLETED' || rawStatus === 'CANCELLED' ? rawStatus : 'SCHEDULED';

      const trainerCode = getField(row, ['Trainer ID', 'Trainer', 'Instructor ID']);
      const participantCodes = splitWorkerIds(
        getField(row, ['Participant IDs', 'Participants', 'Employee IDs', 'Worker IDs'])
      );

      if (trainerCode) requestedIds.add(trainerCode);
      for (const code of participantCodes) requestedIds.add(code);

      preparedRows.push({
        rowNum,
        title: catalogMatch?.title || title,
        description,
        date: startDate,
        endDate,
        durationHours,
        location,
        status,
        trainerCode,
        participantCodes,
      });
    });

    if (preparedRows.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'No valid training rows could be imported.',
          errors,
          importedCount: 0,
          skippedCount: rawRows.length,
        },
        { status: 400 }
      );
    }

    // Batch lookup all referenced workers in one single query
    const workerMap = new Map<string, string>();
    const idCandidates = new Set<string>();
    requestedIds.forEach((code) => {
      idCandidates.add(code);
      const stripped = code.replace(/^0+/, '');
      if (stripped) idCandidates.add(stripped);
    });

    if (idCandidates.size > 0) {
      const workers = await withDbTimeout(
        prisma.worker.findMany({
          where: {
            isDeleted: false,
            workerId: { in: Array.from(idCandidates) },
          },
          select: { id: true, workerId: true },
        }),
        6000,
        []
      );
      for (const w of workers) {
        const key = String(w.workerId || '').trim();
        workerMap.set(key.toLowerCase(), w.id);
        const stripped = key.replace(/^0+/, '').toLowerCase();
        if (stripped) workerMap.set(stripped, w.id);
      }
    }

    const resolveWorkerDbId = (code: string): string | undefined => {
      if (!code) return undefined;
      const lower = code.trim().toLowerCase();
      return workerMap.get(lower) || workerMap.get(lower.replace(/^0+/, ''));
    };

    const unmatchedWorkerIds = new Set<string>();
    const unmatchedTrainerIds = new Set<string>();
    let pendingIdsSavedCount = 0;
    let importedCount = 0;

    for (const item of preparedRows) {
      const trainerDbId = item.trainerCode ? resolveWorkerDbId(item.trainerCode) : undefined;
      if (item.trainerCode && !trainerDbId) {
        unmatchedTrainerIds.add(item.trainerCode);
      }

      const participantDbIdSet = new Set<string>();
      const pendingCodes: string[] = [];
      const seenPending = new Set<string>();
      for (const code of item.participantCodes) {
        const cleanCode = code.trim();
        if (!cleanCode) continue;
        const dbId = resolveWorkerDbId(cleanCode);
        if (dbId) {
          participantDbIdSet.add(dbId);
        } else {
          unmatchedWorkerIds.add(cleanCode);
          const lower = cleanCode.toLowerCase();
          if (!seenPending.has(lower)) {
            seenPending.add(lower);
            pendingCodes.push(cleanCode);
          }
        }
      }
      const participantDbIds = Array.from(participantDbIdSet);

      try {
        await withDbTimeout(
          prisma.training.create({
            data: {
              title: item.title,
              description: item.description,
              date: item.date,
              endDate: item.endDate,
              durationHours: item.durationHours,
              location: item.location,
              status: item.status,
              pendingWorkerIds: pendingCodes,
              ...(trainerDbId ? { trainer: { connect: { id: trainerDbId } } } : {}),
              ...(participantDbIds.length > 0
                ? { workers: { connect: participantDbIds.map((id) => ({ id })) } }
                : {}),
            },
          }),
          6000
        );
        importedCount += 1;
        pendingIdsSavedCount += pendingCodes.length;
      } catch (err: any) {
        errors.push(`Row ${item.rowNum} ("${item.title}"): ${err?.message || 'Failed to save.'}`);
      }
    }

    await logAction(
      'TRAINING',
      'BULK_IMPORT_TRAINING',
      `Imported ${importedCount} training session(s) via CSV upload (${pendingIdsSavedCount} pending ID(s) queued for auto-sync, ${errors.length} error(s)).`
    );

    try {
      revalidatePath('/training');
    } catch {
      // Safe fallback
    }

    return NextResponse.json({
      success: importedCount > 0,
      importedCount,
      skippedCount: rawRows.length - importedCount,
      pendingIdsSavedCount,
      errors,
      unmatchedWorkerIds: Array.from(unmatchedWorkerIds).slice(0, 50),
      unmatchedTrainerIds: Array.from(unmatchedTrainerIds).slice(0, 20),
      error: importedCount === 0 ? 'Failed to import training rows.' : undefined,
    });
  } catch (err: any) {
    console.error('[API POST /api/training/import] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Unexpected error during training import.' },
      { status: 500 }
    );
  }
}
