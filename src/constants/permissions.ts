import type { SchoolFeatures } from '../services/api/user';

export const LEGACY_PERMISSION_MAP: Record<string, string[]> = {
  student_students:        ['manage_parents'],
  student_parents:         ['manage_parents'],
  student_classrooms:      ['manage_parents'],
  student_forms:           ['manage_parents'],
  student_documents:       ['manage_parents'],
  student_surveys:         ['manage_parents', 'manage_surveys'],
  student_conferences:     ['manage_parents', 'manage_conferences'],
  employee_employees:      ['manage_employees'],
  employee_offer_letters:  ['manage_employees'],
  employee_forms:          ['manage_employees'],
  employee_documents:      ['manage_employees'],
  employee_surveys:        ['manage_employees', 'manage_surveys'],
  employee_expenses:       ['manage_employees', 'manage_expenses'],
  vendor_vendors:          ['manage_vendors'],
  taptime_log:             ['manage_taptime'],
  taptime_salary_report:   ['manage_taptime'],
  taptime_weekly_report:   ['manage_taptime'],
  taptime_report_settings: ['manage_taptime'],
  taptime_integration:     ['manage_taptime'],
};

// Reverse: when editing an admin with legacy coarse perms, expand to granular equivalents
export const LEGACY_EXPAND_MAP: Record<string, string[]> = {
  manage_parents:     ['student_students', 'student_parents', 'student_classrooms', 'student_forms', 'student_documents'],
  manage_employees:   ['employee_employees', 'employee_offer_letters', 'employee_forms', 'employee_documents'],
  manage_vendors:     ['vendor_vendors', 'employee_offer_letters', 'employee_forms', 'employee_documents'],
  manage_expenses:    ['employee_expenses'],
  manage_conferences: ['student_conferences'],
  manage_surveys:     ['student_surveys', 'employee_surveys'],
  manage_taptime:     ['taptime_log', 'taptime_salary_report', 'taptime_weekly_report', 'taptime_report_settings', 'taptime_integration'],
  manage_drive:       ['manage_drive'],
};

export function expandLegacyPermissions(perms: string[]): string[] {
  const expanded = new Set<string>();
  for (const p of perms) {
    if (p in LEGACY_EXPAND_MAP) {
      LEGACY_EXPAND_MAP[p].forEach(e => expanded.add(e));
    } else {
      expanded.add(p);
    }
  }
  return [...expanded];
}

export type PermissionDef = {
  key: string;
  label: string;
  featureKey: keyof SchoolFeatures | null;
};

export type PermissionGroup = {
  id: string;
  label: string;
  sectionFeatureKey: keyof SchoolFeatures | null;
  permissions: PermissionDef[];
};

export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    id: 'student_management',
    label: 'Student Management',
    sectionFeatureKey: 'parentManagementEnabled',
    permissions: [
      { key: 'student_students',    label: 'Students',    featureKey: 'parentManagementEnabled' },
      { key: 'student_parents',     label: 'Parents',     featureKey: 'parentManagementEnabled' },
      { key: 'student_classrooms',  label: 'Classrooms',  featureKey: 'parentManagementEnabled' },
      { key: 'student_forms',       label: 'Forms',       featureKey: 'parentManagementEnabled' },
      { key: 'student_documents',   label: 'Documents',   featureKey: 'parentManagementEnabled' },
      { key: 'student_surveys',     label: 'Surveys',     featureKey: 'surveyEnabled' },
      { key: 'student_conferences', label: 'Conferences', featureKey: 'conferenceEnabled' },
    ],
  },
  {
    id: 'staff_management',
    label: 'Staff Management',
    sectionFeatureKey: null,
    permissions: [
      { key: 'employee_employees',     label: 'Teachers',      featureKey: 'employeeManagementEnabled' },
      { key: 'vendor_vendors',         label: 'Vendors',       featureKey: 'vendorManagementEnabled' },
      { key: 'staff_admins',           label: 'Admins',        featureKey: null },
      { key: 'staff_superadmins',        label: 'Super Admins',  featureKey: null },
      { key: 'employee_offer_letters', label: 'Offer Letters', featureKey: 'offerLetterEnabled' },
      { key: 'employee_forms',         label: 'Forms',         featureKey: 'employeeManagementEnabled' },
      { key: 'employee_documents',     label: 'Documents',     featureKey: 'employeeManagementEnabled' },
      { key: 'employee_surveys',       label: 'Surveys',       featureKey: 'surveyEnabled' },
      { key: 'employee_expenses',      label: 'Expenses',      featureKey: 'expenseManagementEnabled' },
    ],
  },
  {
    id: 'time_tracking',
    label: 'Time Tracking',
    sectionFeatureKey: 'taptimeEnabled',
    permissions: [
      { key: 'taptime_log',             label: 'Attendance Log',  featureKey: 'taptimeEnabled' },
      { key: 'taptime_salary_report',   label: 'Salary Report',   featureKey: 'taptimeEnabled' },
      { key: 'taptime_weekly_report',   label: 'Weekly Report',   featureKey: 'taptimeEnabled' },
      { key: 'taptime_report_settings', label: 'Report Settings', featureKey: 'taptimeEnabled' },
      { key: 'taptime_integration',     label: 'Integration',     featureKey: 'taptimeEnabled' },
    ],
  },
];

const LEGACY_LABELS: Record<string, string> = {
  manage_parents: 'Parent Mgmt',
  manage_employees: 'Employee Mgmt',
  manage_vendors: 'Vendor Mgmt',
  manage_expenses: 'Expenses',
  manage_taptime: 'Time Tracking',
  manage_conferences: 'Conferences',
  manage_surveys: 'Surveys',
  manage_drive: 'Drive',
};

export function getPermissionLabel(perm: string): string {
  const allPerms = PERMISSION_GROUPS.flatMap(g => g.permissions);
  const def = allPerms.find(p => p.key === perm);
  if (def) return def.label;
  return LEGACY_LABELS[perm] ?? perm;
}

const LEGACY_FEATURE_MAP: Partial<Record<string, keyof SchoolFeatures | null>> = {
  manage_parents: 'parentManagementEnabled',
  manage_employees: 'employeeManagementEnabled',
  manage_vendors: 'vendorManagementEnabled',
  manage_expenses: 'expenseManagementEnabled',
  manage_taptime: 'taptimeEnabled',
  manage_conferences: 'conferenceEnabled',
  manage_surveys: 'surveyEnabled',
  manage_drive: 'driveEnabled',
};

export function isPermissionEnabled(perm: string, features: SchoolFeatures): boolean {
  const allPerms = PERMISSION_GROUPS.flatMap(g => g.permissions);
  const def = allPerms.find(p => p.key === perm);
  if (def) {
    return def.featureKey === null || !!features[def.featureKey];
  }
  if (perm in LEGACY_FEATURE_MAP) {
    const fKey = LEGACY_FEATURE_MAP[perm];
    return fKey === undefined || fKey === null || !!features[fKey];
  }
  return true;
}
