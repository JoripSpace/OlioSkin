import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readdirSync, readFileSync } from 'node:fs'
import worker from '../src/index.ts'
import { memoryD1 } from './support/sqlite.ts'

const origin = 'https://site.example.test'
const OPEN = '058_open_form.sql'
type Field = { key: string; type: string; options: string[] }

test('새로 설치하면 신청 양식이 열려 있고 동의한 신청만 접수된다', async () => {
  const { db, sqlite, close } = memoryD1(true)
  const env = { DB: db, SESSION_HASH_SALT: crypto.randomUUID(), DATA_ENCRYPTION_KEY: crypto.randomUUID() }
  const call = (path: string, init: RequestInit = {}) => worker.request(origin + path, { ...init, headers: { Origin: origin, 'CF-Connecting-IP': '198.51.100.4', 'Content-Type': 'application/json', ...(init.headers as Record<string, string> ?? {}) } }, env)
  try {
    const data = (await (await call('/api/cms/v1/forms/consultation')).json()).data
    assert.equal(data.state, 'open')
    assert.ok(data.description && data.consentText)
    const sample: Record<string, string> = { tel: '010-1234-5678', email: 'visitor@example.test' }
    const values = Object.fromEntries(data.fields.map((f: Field) => [f.key, f.type === 'select' ? f.options[0] : sample[f.type] ?? '홍길동']))
    const send = (consent: boolean) => call('/api/cms/v1/forms/consultation/submissions', { method: 'POST', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ version: data.version, consent, values }) })
    assert.equal((await send(false)).status, 400)
    assert.equal((await send(true)).status, 201)
    const [row] = sqlite.prepare('SELECT payload_cipher FROM form_submissions').all() as { payload_cipher: string }[]
    assert.doesNotMatch(row.payload_cipher, /홍길동|visitor@example/)
  } finally { close() }
})

test('이미 운영 중인 사이트의 닫힌 양식과 직접 쓴 안내는 바꾸지 않는다', () => {
  const read = (file: string) => readFileSync('migrations/' + file, 'utf8')
  const before = (change: string) => {
    const sqlite = new DatabaseSync(':memory:')
    for (const file of readdirSync('migrations').filter(file => file.endsWith('.sql') && file < OPEN).sort()) sqlite.exec(read(file))
    sqlite.exec(change)
    const form = () => sqlite.prepare("SELECT * FROM forms WHERE id='consultation'").get()
    const old = form()
    sqlite.exec(read(OPEN))
    assert.deepEqual(form(), old)
    sqlite.close()
  }
  before(`INSERT INTO users(id,email,name,created_at,updated_at) VALUES('owner','owner@example.test','운영자',0,0)`)
  before("UPDATE forms SET consent_text='직접 쓴 동의 안내' WHERE id='consultation'")
})
