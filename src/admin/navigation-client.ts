export const ADMIN_NAVIGATION_JS = String.raw`
const adminSide = one('[data-admin-side]');
const adminMenu = one('[data-admin-nav-open]');
const adminMenuClose = one('[data-admin-nav-close]');
const adminBackdrop = one('[data-admin-nav-backdrop]');
const adminMain = one('#admin-main');
const adminSkipLink = one('a[href="#admin-main"]');
const adminDrawerViewport = window.matchMedia('(max-width: 1080px)');

const setAdminMenuOpen = open => {
  if (!adminMenu || !adminSide || !adminMain) return;
  const wasOpen = adminMenu.getAttribute('aria-expanded') === 'true';
  adminMenu.setAttribute('aria-expanded', String(open));
  document.body.classList.toggle('admin-nav-open', open);
  adminSide.classList.toggle('is-open', open);
  adminBackdrop?.classList.toggle('is-open', open);
  adminMain.inert = open;
  if (adminSkipLink) adminSkipLink.inert = open;
  if (open) adminMenuClose?.focus();
  else if (wasOpen && adminDrawerViewport.matches) adminMenu.focus();
};

adminMenu?.addEventListener('click', () => setAdminMenuOpen(true));
adminMenuClose?.addEventListener('click', () => setAdminMenuOpen(false));
adminBackdrop?.addEventListener('click', () => setAdminMenuOpen(false));
adminDrawerViewport.addEventListener('change', () => setAdminMenuOpen(false));
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || adminMenu?.getAttribute('aria-expanded') !== 'true') return;
  event.preventDefault();
  setAdminMenuOpen(false);
});

all('[data-admin-nav-toggle]').forEach(button => button.addEventListener('click', () => {
  const group = button.closest('[data-admin-nav-group]');
  if (!group) return;
  const open = !group.classList.contains('is-open');
  all('[data-admin-nav-group].is-open').forEach(other => {
    if (other === group) return;
    other.classList.remove('is-open');
    one('[data-admin-nav-toggle]', other)?.setAttribute('aria-expanded', 'false');
  });
  group.classList.toggle('is-open', open);
  button.setAttribute('aria-expanded', String(open));
}));
`;
