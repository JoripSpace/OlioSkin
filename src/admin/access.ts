import type { Context } from 'hono';
import { moduleIsEnabled } from './modules.ts';
import {
  hasPermission,
  permissionForModule,
  type AdminPermission,
} from './permissions.ts';
import { readAdminSession } from '../security.ts';
import type { AppEnv } from '../types.ts';

export function adminReturnTo(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u0020\u007f]/.test(value)) return '/admin';
  try {
    const base = 'https://admin.local';
    const url = new URL(value, base);
    const path = decodeURIComponent(url.pathname);
    if (url.origin !== base || (path !== '/admin' && !path.startsWith('/admin/'))
      || /^\/admin\/(?:login|setup|onboarding)(?:\/|$)/.test(path)) return '/admin';
    return url.pathname + url.search + url.hash;
  } catch {
    return '/admin';
  }
}

export function adminAuthHref(page: '/admin/login' | '/admin/onboarding', returnTo: unknown) {
  const target = adminReturnTo(returnTo);
  return target === '/admin' ? page : page + '?' + new URLSearchParams({ returnTo: target });
}

export function redirectToAdminAuth(c: Context<AppEnv>, page: '/admin/login' | '/admin/onboarding' = '/admin/login') {
  const url = new URL(c.req.url);
  const target = ['GET', 'HEAD'].includes(c.req.method) ? url.pathname + url.search : '/admin';
  return c.redirect(adminAuthHref(page, target));
}

export async function requireModulePage(c: Context<AppEnv>, moduleId: string) {
  const enabledModules = c.get('enabledModuleIds');
  if (!(enabledModules ? enabledModules.has(moduleId) : moduleIsEnabled(moduleId))) return c.notFound();
  const actor = c.get('adminActor') || await readAdminSession(c);
  if (!actor) return redirectToAdminAuth(c);
  c.set('adminActor', actor);
  const permission = permissionForModule(moduleId, 'read');
  if (permission && !hasPermission(actor.role, permission)) {
    return c.text('이 기능을 사용할 권한이 없습니다.', 403);
  }
  return null;
}

export function requireEnabledModule(c: Context<AppEnv>, moduleId: string) {
  const enabled = c.get('enabledModuleIds');
  if (!(enabled ? enabled.has(moduleId) : moduleIsEnabled(moduleId))) return c.json({ error: 'module_disabled' }, 404);
  const permission = permissionForModule(
    moduleId,
    ['GET', 'HEAD'].includes(c.req.method) ? 'read' : 'manage',
  );
  return permission ? requireApiPermission(c, permission) : null;
}

export function requireApiPermission(c: Context<AppEnv>, permission: AdminPermission) {
  const actor = c.get('adminActor');
  if (!actor) return c.json({ error: 'login_required' }, 401);
  if (!hasPermission(actor.role, permission)) {
    return c.json({ error: 'permission_denied', message: '이 작업을 수행할 권한이 없습니다.' }, 403);
  }
  return null;
}

export async function requirePagePermission(c: Context<AppEnv>, permission: AdminPermission) {
  const actor = c.get('adminActor') || await readAdminSession(c);
  if (!actor) return redirectToAdminAuth(c);
  c.set('adminActor', actor);
  if (!hasPermission(actor.role, permission)) return c.text('이 기능을 사용할 권한이 없습니다.', 403);
  return null;
}
