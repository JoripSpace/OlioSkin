import { registerStorePreview, clearPreviewOrders } from './commerce.ts'
import { Hono } from 'hono'
import { html } from 'hono/html'
import type { AppEnv } from '../../src/types.ts'
import { adminAuthPage } from '../../src/admin/ui.ts'
import {
  consumeRateLimit, isSameOrigin, issueAdminSession, randomHex, rateLimitKey, readAdminSession,
} from '../../src/security.ts'
import cms from '../../src/index.ts'
import { previewUser, midnight } from './preview-config.ts'

const app = new Hono<AppEnv>()
registerStorePreview(app,false)
const cmsPages = new Set([
  '/admin', '/admin/dashboard', '/admin/shop', '/admin/shop/orders', '/admin/shop/products', '/admin/shop/bookings/schedule', '/admin/forms', '/admin/forms/submissions', '/admin/forms/consultation/submissions',
  '/admin/posts', '/admin/boards', '/admin/comments', '/admin/media', '/admin/inquiries',
  '/api/admin/media/policy', '/admin/media/library', '/api/admin/media/library',
])

app.use('/admin*', async (c, next) => {
  await next()
  c.header('Cache-Control', 'private, no-store')
  c.header('X-Frame-Options', 'DENY')
})

app.post('/admin', async c => {
  if (!isSameOrigin(c)) return c.notFound()
  const db = c.env.DB
  if (!await consumeRateLimit(db, await rateLimitKey(c, 'preview-login'), 15, 900000)) {
    return c.text('잠시 후 다시 시도해 주세요.', 429)
  }
  const now = Date.now()
  const account = await db.prepare(`INSERT INTO admin_accounts
    (username,password_salt,password_hash,updated_at,role,display_name,status,setup_completed,created_at)
    VALUES (?,?,?,?,'viewer','체험 관리자','active',1,?)
    ON CONFLICT(username) DO UPDATE SET username=excluded.username
      WHERE admin_accounts.role='viewer' AND admin_accounts.status='active'
    RETURNING password_hash`).bind(previewUser, randomHex(16), randomHex(), now, now)
    .first<{password_hash:string}>()
  if (!account || !await issueAdminSession(c, previewUser, account.password_hash)) {
    return c.text('관리자 체험을 열 수 없습니다.', 503)
  }
  return c.redirect('/admin', 303)
})

app.post('/jobs/cleanup', async c => {
  if (new URL(c.req.url).hostname !== 'joripspace-cron.internal') return c.notFound()
  const start = midnight()
  await clearPreviewOrders(c.env.DB,start)
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM form_submissions WHERE form_id='consultation' AND created_at<?").bind(start),
    c.env.DB.prepare('DELETE FROM admin_sessions WHERE admin_username=? AND expires_at<=?').bind(previewUser, Date.now()),
  ])
  return c.json({ok:true})
})

app.get('*', async c => {
  const path = c.req.path
  if (path === '/admin/login' || path === '/admin/') return c.redirect('/admin')
  if (path.startsWith('/admin') || path.startsWith('/api/admin')) {
    if (!/^\/admin\/shop\/orders\/[a-f0-9]{32}$/.test(path) && !cmsPages.has(path) && !/^\/admin\/boards\/(story|brand|reviews)$/.test(path)
      && !/^\/admin\/forms\/submissions\/[a-f0-9]{32}$/.test(path)) return c.notFound()
    const actor = await readAdminSession(c)
    if (!actor || actor.username !== previewUser || actor.role !== 'viewer') {
      if (path !== '/admin') return c.redirect('/admin')
      return c.html(adminAuthPage('관리자 체험',
        '읽기 전용 계정입니다. 체험 내역과 체험 세션은 매일 자정에 초기화됩니다.',
        html`<form method="post" action="/admin"><button class="button full-button" type="submit">체험 관리자로 로그인</button></form>`))
    }
    if(path==='/admin')return c.redirect('/admin/shop/orders')
  } else if (!['/', '/site.css', '/app.js', '/hero.webp', '/p0.webp', '/p1.webp', '/p2.webp', '/p-toner.webp', '/p-oil.webp', '/p-sun.webp', '/p-hand.webp', '/p-body.webp', '/p-lip.webp', '/p-set.webp',
    '/assets/admin.css', '/assets/admin.js', '/assets/admin-speculation-rules.json', '/assets/quill.js',
    '/api/cms/v1/forms/consultation','/api/cms/v1/products','/api/cms/v1/bookings','/api/cms/v1/bookings/products/sodam/availability'].includes(path)
    && !/^\/api\/cms\/v1\/boards\/(story|brand|reviews)\/posts$/.test(path)) return c.notFound()
  const res = await cms.fetch(c.req.raw, c.env, c.executionCtx)
  if (!path.startsWith('/admin/') || !res.headers.get('content-type')?.includes('text/html') || typeof HTMLRewriter === 'undefined') return res
  return new HTMLRewriter()
    .on('a[href^="/admin/shop"]', { element(el) {
      const href = (el.getAttribute('href') || '').split('?')[0]
      if (cmsPages.has(href) || /^\/admin\/shop\/orders\/[a-f0-9]{32}$/.test(href)) return
      if (href.startsWith('/admin/shop/products/')) el.removeAttribute('href')
      else el.remove()
    }})
    .on('form[method="post"] button', { element(el) { el.setAttribute('disabled','') } })
    .transform(res)
})

app.post('/api/admin/logout', c => cms.fetch(c.req.raw, c.env, c.executionCtx))
app.post('/api/cms/v1/forms/consultation/submissions', c => cms.fetch(c.req.raw, c.env, c.executionCtx))
export default app
