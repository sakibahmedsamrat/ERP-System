import prisma, { withDbTimeout } from '@/lib/prisma';
import SettlementManagerClient from './SettlementManagerClient';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { hasModuleAccess } from '@/lib/permissions';
import DisruptionBanner from '@/components/DisruptionBanner';

export const dynamic = 'force-dynamic';

export default async function SettlementsPage() {
  const session = await getSession();
  const user = session?.user;

  if (!user) {
    redirect('/login');
  }

  if (!hasModuleAccess(user, 'PAYROLL') && !hasModuleAccess(user, 'SETTLEMENTS')) {
    redirect('/');
  }

  let settlements: any[] = [];
  let queryError: string | null = null;

  try {
    settlements = await withDbTimeout(
      prisma.settlement.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          worker: {
            select: {
              id: true,
              name: true,
              workerId: true,
              designation: true,
              department: { select: { name: true } },
              company: { select: { name: true } },
              isDeleted: true,
              deletedAt: true,
            },
          },
        },
      }),
      8000
    );
  } catch (err: any) {
    console.error('[SettlementsPage] Failed to load settlements:', err);
    queryError = err?.message || 'Database connection timed out while loading settlements.';
  }

  return (
    <>
      {queryError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <DisruptionBanner message={queryError} />
        </div>
      )}
      <SettlementManagerClient initialSettlements={settlements as any} />
    </>
  );
}
