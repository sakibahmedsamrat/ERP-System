'use server'

import prisma from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { getSession } from '@/lib/auth';
import { revalidateOrgCache } from '@/lib/orgCache';

export async function bulkImportHierarchy(data: any[]) {
  try {
    const session = await getSession();
    const role = session?.user?.role;
    if (!session?.user || (role !== 'SUPER_ADMIN' && role !== 'ADMIN')) {
      return { error: 'Unauthorized: Administrator privileges required.' };
    }

    if (!Array.isArray(data) || data.length === 0) {
      return { error: 'No hierarchy data provided.' };
    }

    // Preload entire hierarchy once to eliminate per-row N+1 lookup queries
    const [existingCompanies, existingDepts, existingSecs, existingSubSecs] = await Promise.all([
      prisma.company.findMany({ select: { id: true, name: true } }),
      prisma.department.findMany({ select: { id: true, name: true, companyId: true } }),
      prisma.section.findMany({ select: { id: true, name: true, departmentId: true } }),
      prisma.subSection.findMany({ select: { id: true, name: true, sectionId: true } }),
    ]);

    const companiesCache = new Map<string, string>(
      existingCompanies.map((c) => [c.name.toLowerCase().trim(), c.id])
    );
    const deptsCache = new Map<string, string>(
      existingDepts.map((d) => [`${d.companyId}_${d.name.toLowerCase().trim()}`, d.id])
    );
    const sectionsCache = new Map<string, string>(
      existingSecs.map((s) => [`${s.departmentId}_${s.name.toLowerCase().trim()}`, s.id])
    );
    const subSectionsCache = new Map<string, string>(
      existingSubSecs.map((sub) => [`${sub.sectionId}_${sub.name.toLowerCase().trim()}`, sub.id])
    );

    for (const row of data) {
      const getVal = (keys: string[]) => {
        const foundKey = Object.keys(row).find((k) =>
          keys.some((key) => k.toLowerCase().trim() === key.toLowerCase())
        );
        return foundKey ? row[foundKey] : undefined;
      };

      const companyName = getVal(['company', 'company name'])?.toString().trim();
      const deptName = getVal(['department'])?.toString().trim();
      const secName = getVal(['section'])?.toString().trim();
      const subSecName = getVal(['sub section', 'sub-section', 'subsection'])?.toString().trim();

      if (!companyName) continue;

      const compKey = companyName.toLowerCase();
      let companyId = companiesCache.get(compKey);
      if (!companyId) {
        const company = await prisma.company.create({ data: { name: companyName } });
        companyId = company.id;
        companiesCache.set(compKey, companyId);
      }

      if (!deptName) continue;

      const deptKey = `${companyId}_${deptName.toLowerCase()}`;
      let deptId = deptsCache.get(deptKey);
      if (!deptId) {
        const dept = await prisma.department.create({ data: { name: deptName, companyId } });
        deptId = dept.id;
        deptsCache.set(deptKey, deptId);
      }

      if (!secName) continue;

      const secKey = `${deptId}_${secName.toLowerCase()}`;
      let sectionId = sectionsCache.get(secKey);
      if (!sectionId) {
        const section = await prisma.section.create({ data: { name: secName, departmentId: deptId } });
        sectionId = section.id;
        sectionsCache.set(secKey, sectionId);
      }

      if (!subSecName) continue;

      const subSecKey = `${sectionId}_${subSecName.toLowerCase()}`;
      if (!subSectionsCache.has(subSecKey)) {
        const subSection = await prisma.subSection.create({ data: { name: subSecName, sectionId } });
        subSectionsCache.set(subSecKey, subSection.id);
      }
    }

    revalidateOrgCache();
    revalidatePath('/companies');
    revalidatePath('/recruitment');
    return { success: true };
  } catch (error: any) {
    console.error("Bulk hierarchy import failed:", error);
    return { error: 'Failed to import hierarchy data.' };
  }
}
