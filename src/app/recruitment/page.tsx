import { Suspense } from 'react';
import prisma, { withDbTimeout } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { hasModuleAccess } from '@/lib/permissions';
import { safeToIsoRequired } from '@/lib/formatDate';
import DisruptionBanner from '@/components/DisruptionBanner';
import RecruitmentClient, { SubSectionManpowerItem, HierarchyCompany, JobItem } from './RecruitmentClient';

export const dynamic = 'force-dynamic';

export default async function RecruitmentPage() {
  const session = await getSession();
  if (!session?.user) {
    redirect('/login');
  }
  const userRole = session.user.role;
  if (!hasModuleAccess(session.user, 'RECRUITMENT')) {
    redirect('/');
  }

  let companies: any[] = [];
  let recruitmentsData: any[] = [];
  let applicantsData: any[] = [];
  let queryError: string | null = null;

  try {
    const [companiesRes, recruitmentsRes, applicantsRes] = await Promise.allSettled([
      withDbTimeout(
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
        8000
      ),
      withDbTimeout(
        prisma.recruitment.findMany({
          orderBy: { createdAt: 'desc' },
          include: { _count: { select: { applicants: true } } },
        }),
        6000
      ),
      withDbTimeout(
        prisma.applicant.findMany({
          orderBy: { createdAt: 'desc' },
          include: {
            company: { select: { id: true, name: true } },
            department: { select: { id: true, name: true } },
          },
        }),
        6000
      ),
    ]);

    if (companiesRes.status === 'fulfilled') companies = companiesRes.value || [];
    else queryError = 'Failed to load company manpower hierarchy.';

    if (recruitmentsRes.status === 'fulfilled') recruitmentsData = recruitmentsRes.value || [];
    if (applicantsRes.status === 'fulfilled') applicantsData = applicantsRes.value || [];
  } catch (err: any) {
    console.error('[RecruitmentPage] Error:', err);
    queryError = err?.message || 'Database connection error';
  }

  const items: SubSectionManpowerItem[] = [];

  for (const company of companies) {
    for (const dept of company.departments) {
      for (const section of dept.sections) {
        for (const sub of section.subSections) {
          const auth = sub.authorizedManpower || 0;
          const exist = sub._count?.workers || 0;
          items.push({
            id: sub.id,
            name: sub.name,
            sectionId: section.id,
            sectionName: section.name,
            departmentId: dept.id,
            departmentName: dept.name,
            companyId: company.id,
            companyName: company.name,
            authorizedManpower: auth,
            existingManpower: exist,
            remaining: auth - exist,
          });
        }
      }
    }
  }

  const recruitments: JobItem[] = recruitmentsData.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    status: r.status,
    createdAt: safeToIsoRequired(r.createdAt),
    _count: r._count,
  }));

  const candidates = applicantsData.map((a) => ({
    id: a.id,
    name: a.name,
    phone: a.phone,
    email: a.email,
    stage: a.stage,
    status: a.status,
    appliedRole: a.appliedRole,
    experienceYears: a.experienceYears,
    expectedSalary: a.expectedSalary,
    testScore: a.testScore,
    testNotes: a.testNotes,
    interviewNotes: a.interviewNotes,
    companyId: a.companyId,
    company: a.company,
    department: a.department,
    hiredAsWorkerId: a.hiredAsWorkerId,
    createdAt: safeToIsoRequired(a.createdAt),
  }));

  const serializableCompanies: HierarchyCompany[] = companies.map((c) => ({
    id: c.id,
    name: c.name,
    departments: c.departments.map((d: any) => ({
      id: d.id,
      name: d.name,
      sections: d.sections.map((s: any) => ({
        id: s.id,
        name: s.name,
        _count: { workers: s._count?.workers || 0 },
        subSections: s.subSections.map((sub: any) => ({
          id: sub.id,
          name: sub.name,
          authorizedManpower: sub.authorizedManpower || 0,
          _count: { workers: sub._count?.workers || 0 },
        })),
      })),
    })),
  }));

  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-gray-500 font-medium flex items-center justify-center min-h-[400px]">
          Loading recruitment data...
        </div>
      }
    >
      {queryError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <DisruptionBanner message={queryError} />
        </div>
      )}
      <RecruitmentClient
        initialItems={items}
        recruitments={recruitments}
        companies={serializableCompanies}
        candidates={candidates}
        userRole={userRole}
      />
    </Suspense>
  );
}
