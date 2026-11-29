import { unstable_cache, revalidateTag } from 'next/cache';
import prisma, { withDbTimeout } from './prisma';

/**
 * Shared cached lookups for infrequently changing organization tables
 * (Companies, Departments, Sections, SubSections).
 * Never catch/return empty fallbacks inside unstable_cache to prevent cache poisoning.
 */

export const getCachedCompanies = unstable_cache(
  async () => {
    return await withDbTimeout(
      prisma.company.findMany({
        select: { id: true, name: true, location: true },
        orderBy: { name: 'asc' },
      }),
      6000
    );
  },
  ['org-companies'],
  { revalidate: 120, tags: ['org-structure', 'companies', 'filter-options'] }
);

export const getCachedDepartments = unstable_cache(
  async () => {
    return await withDbTimeout(
      prisma.department.findMany({
        select: { id: true, name: true, companyId: true },
        orderBy: { name: 'asc' },
      }),
      6000
    );
  },
  ['org-departments'],
  { revalidate: 120, tags: ['org-structure', 'filter-options'] }
);

export const getCachedCompanyHierarchy = unstable_cache(
  async () => {
    return await withDbTimeout(
      prisma.company.findMany({
        orderBy: { name: 'asc' },
        include: {
          departments: {
            orderBy: { name: 'asc' },
            include: {
              sections: {
                orderBy: { name: 'asc' },
                include: {
                  subSections: {
                    orderBy: { name: 'asc' },
                  },
                },
              },
            },
          },
        },
      }),
      8000
    );
  },
  ['org-company-hierarchy'],
  { revalidate: 120, tags: ['org-structure', 'companies', 'filter-options'] }
);

export function revalidateOrgCache() {
  try {
    revalidateTag('org-structure');
    revalidateTag('companies');
    revalidateTag('filter-options');
  } catch {
    // Gracefully handle outside request context
  }
}
