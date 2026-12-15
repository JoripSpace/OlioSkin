export const adminRoles = [
  'super_admin',
  'owner',
  'manager',
  'editor',
  'support',
  'commerce',
  'instructor',
  'viewer',
] as const;

export type AdminRole = (typeof adminRoles)[number];

export const adminPermissions = [
  'dashboard.read',
  'users.read',
  'users.manage',
  'inquiries.read',
  'inquiries.manage',
  'content.read',
  'content.manage',
  'content.publish',
  'shop.read',
  'shop.manage',
  'shop.settings.manage',
  'inventory.manage',
  'orders.fulfill',
  'orders.export',
  'customer_data.read',
  'payments.read',
  'payments.manage',
  'payments.refund',
  'returns.manage',
  'lms.read',
  'lms.manage',
  'enrollments.manage',
  'media.read',
  'media.manage',
  'audit.read',
  'operations.read',
  'operations.manage',
  'modules.read',
  'modules.manage',
  'settings.read',
  'settings.manage',
  'admins.manage',
] as const;

export type AdminPermission = (typeof adminPermissions)[number];

const allPermissions = new Set<AdminPermission>(adminPermissions);
const readPermissions = new Set<AdminPermission>(
  adminPermissions.filter((permission) => permission.endsWith('.read') && permission !== 'customer_data.read'),
);

const rolePermissions: Record<AdminRole, ReadonlySet<AdminPermission>> = {
  super_admin: allPermissions,
  owner: allPermissions,
  manager: new Set(adminPermissions.filter((permission) => !['admins.manage', 'modules.manage'].includes(permission))),
  editor: new Set([
    'dashboard.read',
    'content.read',
    'content.manage',
    'content.publish',
    'media.read',
    'media.manage',
  ]),
  support: new Set([
    'dashboard.read',
    'users.read',
    'users.manage',
    'inquiries.read',
    'inquiries.manage',
  ]),
  commerce: new Set([
    'dashboard.read',
    'users.read',
    'shop.read',
    'shop.manage',
    'shop.settings.manage',
    'inventory.manage',
    'orders.fulfill',
    'orders.export',
    'customer_data.read',
    'payments.read',
    'payments.manage',
    'payments.refund',
    'returns.manage',
    'media.read',
    'media.manage',
  ]),
  instructor: new Set([
    'dashboard.read',
    'users.read',
    'lms.read',
    'lms.manage',
    'enrollments.manage',
    'media.read',
    'media.manage',
  ]),
  viewer: readPermissions,
};

const modulePermissions: Record<string, { read: AdminPermission; manage?: AdminPermission }> = {
  dashboard: { read: 'dashboard.read' },
  users: { read: 'users.read', manage: 'users.manage' },
  inquiries: { read: 'inquiries.read', manage: 'inquiries.manage' },
  forms: { read: 'inquiries.read', manage: 'inquiries.manage' },
  cases: { read: 'content.read', manage: 'content.manage' },
  faqs: { read: 'content.read', manage: 'content.manage' },
  posts: { read: 'content.read', manage: 'content.manage' },
  shop: { read: 'shop.read', manage: 'shop.manage' },
  lms: { read: 'lms.read', manage: 'lms.manage' },
  media: { read: 'media.read', manage: 'media.manage' },
  audit: { read: 'audit.read' },
  operations: { read: 'operations.read', manage: 'operations.manage' },
  modules: { read: 'modules.read' },
  settings: { read: 'settings.read', manage: 'settings.manage' },
};

export function isAdminRole(value: unknown): value is AdminRole {
  return typeof value === 'string' && (adminRoles as readonly string[]).includes(value);
}

export function hasPermission(role: AdminRole, permission: AdminPermission) {
  return rolePermissions[role].has(permission);
}

export function isSuperAdmin(role: AdminRole) {
  return role === 'super_admin';
}

export function permissionForModule(moduleId: string, action: 'read' | 'manage') {
  const entry = modulePermissions[moduleId];
  return action === 'manage' ? entry?.manage ?? entry?.read : entry?.read;
}
