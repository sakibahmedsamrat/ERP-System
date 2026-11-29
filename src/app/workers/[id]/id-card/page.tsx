import prisma from '@/lib/prisma';
import { notFound, redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function IDCardPage({ params }: { params: { id: string } }) {
  const worker = await prisma.worker.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      workerId: true,
      isDeleted: true,
    },
  });

  if (!worker || worker.isDeleted) {
    notFound();
  }

  // Redirect cleanly by DB ID & Employee ID without cramming massive base64 photos into the URL header
  const queryParams = new URLSearchParams({
    tab: 'employee',
    workerDbId: worker.id,
    id: worker.workerId || '',
  });

  redirect(`/id-cards?${queryParams.toString()}`);
}
