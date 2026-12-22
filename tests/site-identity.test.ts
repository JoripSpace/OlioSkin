import assert from 'node:assert/strict'
import test from 'node:test'
import app from '../src/index.ts'
import { siteConfig } from '../src/site-config.ts'
import { layout } from '../src/site.ts'
import { memoryD1 } from './support/sqlite.ts'

const foreign = /이재홍|princetax|광나루로|양도·상속/

test('공용 화면은 이 사이트의 이름만 표시한다', async () => {
  const name = siteConfig.name.replace(/\s*·\s*JoripCMS$/, '')
  const page = String(await layout('안내', '' as never))
  assert.ok(page.includes(`<title>안내 | ${name}</title>`))
  assert.doesNotMatch(page, foreign)
  assert.doesNotMatch(page, /mailto:/)

  const { db, close } = memoryD1(true)
  const env = { DB: db, SESSION_HASH_SALT: crypto.randomUUID(), DATA_ENCRYPTION_KEY: crypto.randomUUID() }
  const ctx = { waitUntil() {}, passThroughOnException() {} }
  try {
    for (const path of ['/account/login', '/account/register', '/shop', '/shop/none', '/cart', '/courses', '/terms', '/privacy']) {
      const response = await app.fetch(new Request('https://example.test' + path, { redirect: 'manual' }), env as never, ctx as never)
      assert.doesNotMatch(await response.text(), foreign, path)
    }
  } finally { close() }
})
