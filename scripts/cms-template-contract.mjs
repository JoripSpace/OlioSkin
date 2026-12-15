export const cmsDirectoryMappings = [
  ['src/admin', 'src/admin'],
  ['src/cms', 'src/cms'],
  ['src/lib', 'src/lib'],
  ['src/platform', 'src/platform'],
  ['src/shared', 'src/shared'],
];

export const cmsModuleFiles = [
  'src/modules/lms/admin.ts',
  'src/modules/lms/access.ts',
  'src/modules/lms/delivery.ts',
  'src/modules/forms/service.ts',
  'src/modules/forms/routes.ts',
  'src/modules/forms/client.ts',
  'src/modules/lms/service.ts',
  'src/modules/operations/admin.ts',
  'src/modules/posts/boards.ts',
  'src/modules/posts/fields.ts',
  'src/modules/posts/rich-text.ts',
  'src/modules/posts/service.ts',
  'src/modules/shop/admin.ts',
  'src/modules/shop/course-pass-client.ts',
  'src/modules/shop/course-passes.ts',
  'src/modules/shop/digital.ts',
  'src/modules/shop/domain.ts',
  'src/modules/shop/extensions.ts',
  'src/modules/shop/operations-admin.ts',
  'src/modules/shop/operations.ts',
  'src/modules/shop/payment.ts',
  'src/modules/shop/schema.ts',
  'src/modules/shop/service.ts',
  'src/modules/shop/settings.ts',
  'src/modules/shop/booking/domain.ts',
  'src/modules/shop/booking/service.ts',
  'src/modules/shop/booking/public-routes.ts',
  'src/modules/shop/booking/admin.ts',
  'src/modules/shop/booking/admin-fields.ts',
  'src/modules/users/admin.ts',
  'src/modules/users/meta.ts',
];

export const cmsFileMappings = [
  ...cmsModuleFiles.map((file) => [file, file]),
  ['src/vendor/quill.ts', 'src/vendor/quill.ts'],
  ['src/security.ts', 'src/security.ts'],
  ['src/types.ts', 'src/types.ts'],
  ['admin-platform-template/template.manifest.json', 'template.manifest.json'],
  ['admin-platform-template/BACKEND_GUIDE.md', 'BACKEND_GUIDE.md'],
  ['admin-platform-template/register.example.ts', 'register.example.ts'],
  ['admin-platform-template/site-adapter.example.ts', 'site-adapter.example.ts'],
  ['admin-platform-template/site-config.example.ts', 'site-config.example.ts'],
  ['admin-platform-template/cms.config.example.ts', 'cms.config.example.ts'],
  ['admin-platform-template/site-config-adapter.example.ts', 'site-config-adapter.example.ts'],
  ['admin-platform-template/CMS_AGENTS.md', 'cms/AGENTS.md'],
  ['admin-platform-template/generated.README.md', 'cms/generated/README.md'],
  ['admin-platform-template/cms-template.example.json', '.joripspace/cms-template.json'],
  ['scripts/cms-doctor.mjs', 'scripts/cms-doctor.mjs'],
  ['scripts/cms-template-contract.mjs', 'scripts/cms-template-contract.mjs'],
];

export const projectOwnedPaths = [
  'site',
  'frontend',
  'src/index.ts',
  'src/site.ts',
  'src/styles.ts',
  'src/client.ts',
  'src/site-config.ts',
  'src/public',
  'src/modules/lms/public.ts',
  'src/modules/shop/public.ts',
  'src/modules/users/public.ts',
];

export function normalizedPath(value) {
  return value.replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/$/, '');
}

export function pathIsInside(pathname, parent) {
  const path = normalizedPath(pathname);
  const root = normalizedPath(parent);
  return path === root || path.startsWith(`${root}/`);
}
