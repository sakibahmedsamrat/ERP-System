/**
 * Pure helper functions for role and module permission evaluation.
 * Safe for both Server Components and Client Components.
 */

export interface UserAccessSubject {
  role?: string | null;
  modules?: string | null;
}

export function isSuperAdminRole(user?: UserAccessSubject | null): boolean {
  return (user?.role || '').trim().toUpperCase() === 'SUPER_ADMIN';
}

export function isAdminRole(user?: UserAccessSubject | null): boolean {
  const role = (user?.role || '').trim().toUpperCase();
  return role === 'SUPER_ADMIN' || role === 'ADMIN';
}

export function hasModuleAccess(
  user: UserAccessSubject | null | undefined,
  modName: string
): boolean {
  if (!user) return false;
  if (isSuperAdminRole(user)) return true;
  if ((user.modules || '').trim() === '*') return true;

  const target = modName.trim().toUpperCase();
  const mods = (user.modules || '')
    .split(',')
    .map((m) => m.trim().toUpperCase())
    .filter(Boolean);

  return mods.includes(target);
}
