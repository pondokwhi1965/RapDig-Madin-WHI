import type { ClassRoom, User, UserRole } from '../types';

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN_UNIT: 'Admin Unit (Semua)',
  ADMIN_UNIT_PUTRA: 'Admin Unit Putra',
  ADMIN_UNIT_PUTRI: 'Admin Unit Putri',
  ADMIN_CLASS: 'Admin Kelas',
};

export function isUnitApproverRole(role: UserRole | null | undefined): boolean {
  return (
    role === 'SUPER_ADMIN' ||
    role === 'ADMIN_UNIT' ||
    role === 'ADMIN_UNIT_PUTRA' ||
    role === 'ADMIN_UNIT_PUTRI'
  );
}

export function canUserAccessClass(
  user: User | null | undefined,
  cls: ClassRoom | undefined,
  classId: string
): boolean {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN_UNIT') return true;
  if (user.role === 'ADMIN_UNIT_PUTRA') {
    return cls ? cls.gender_category === 'PUTRA' || cls.gender_category === 'CAMPUR' : false;
  }
  if (user.role === 'ADMIN_UNIT_PUTRI') {
    return cls ? cls.gender_category === 'PUTRI' || cls.gender_category === 'CAMPUR' : false;
  }
  return (user.assigned_class_ids ?? []).includes(classId);
}
