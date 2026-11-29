import prisma, { withDbTimeout } from '@/lib/prisma';
import ManpowerEntryClient from './ManpowerEntryClient';
import { HierarchyCompany } from '../RecruitmentClient';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { hasModuleAccess } from '@/lib/permissions';

export const dynamic = 'force-dynamic';

export default async function ManpowerEntryPage({
  searchParams
}: {
  searchParams?: {
    companyId?: string;
    deptId?: string;
    sectionId?: string;
    subSectionId?: string;
  };
}) {
  const session = await getSession();
  if (!session?.user) {
    redirect('/login');
  }
  if (!hasModuleAccess(session.user, 'RECRUITMENT')) {
    redirect('/');
  }

  const companies = await withDbTimeout(
    prisma.company.findMany({
      orderBy: { name: 'asc' },
      include: {
        departments: {
          orderBy: { name: 'asc' },
          include: {
            sections: {
              orderBy: { name: 'asc' },
              include: {
                _count: {
                  select: {
                    workers: { where: { isActive: true, isDeleted: false } },
                  },
                },
                subSections: {
                  orderBy: { name: 'asc' },
                  include: {
                    _count: {
                      select: {
                        workers: { where: { isActive: true, isDeleted: false } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    }),
    8000,
    []
  );

  const serializableCompanies: HierarchyCompany[] = companies.map((c: any) => ({
    id: c.id,
    name: c.name,
    departments: c.departments.map((d: any) => ({
      id: d.id,
      name: d.name,
      sections: d.sections.map((s: any) => ({
        id: s.id,
        name: s.name,
        _count: {
          workers: s._count?.workers || 0,
        },
        subSections: s.subSections.map((sub: any) => ({
          id: sub.id,
          name: sub.name,
          authorizedManpower: sub.authorizedManpower || 0,
          _count: {
            workers: sub._count?.workers || 0,
          },
        })),
      })),
    })),
  }));

  return (
    <ManpowerEntryClient 
      companies={serializableCompanies} 
      initialSelection={searchParams}
    />
  );
}
