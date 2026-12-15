import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { ADMIN_CLIENT_JS } from '../src/admin/client.ts';
import worker from '../src/index.ts';
import { memoryD1 } from './support/sqlite.ts';

function webp(edge: number) {
  const bytes = new Uint8Array(30);
  bytes.set(new TextEncoder().encode('RIFF'), 0);
  bytes.set(new TextEncoder().encode('WEBPVP8X'), 8);
  const view = new DataView(bytes.buffer);
  view.setUint32(4, 22, true);
  view.setUint32(16, 10, true);
  bytes[24] = bytes[27] = (edge - 1) & 255;
  bytes[25] = bytes[28] = (edge - 1) >> 8;
  return bytes;
}

test('media preferences control served policy, allowed uploads, and thumbnail size', async () => {
  const { db, close } = memoryD1();
  const stored = new Map<string, Uint8Array>();
  const storage = {
    async put(key: string, bytes: Uint8Array) { stored.set(key, bytes); },
    async delete(key: string) { stored.delete(key); },
  };
  const env = { DB: db, STORAGE: storage as unknown as R2Bucket, ADMIN_SETUP_TOKEN:crypto.randomUUID(),SESSION_HASH_SALT: 'media-test-salt', DATA_ENCRYPTION_KEY: 'media-test-data' };
  const context = { waitUntil() {}, passThroughOnException() {} } as ExecutionContext;
  const base = 'https://example.test';
  let cookie = '';
  const request = (path: string, opts: RequestInit = {}) => worker.fetch(new Request(base + path, {
    ...opts,
    headers: { Origin: base, Cookie: cookie, ...opts.headers },
  }), env, context);
  const json = (path: string, body: object) => request(path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const binary = (path: string, body: BodyInit) => request(path, { method: 'POST', body });
  try {
    const password = 'MediaAdminFixture123!';
    const setup = await json('/api/admin/setup', { username: 'media-admin', displayName: 'Media admin', setupToken:env.ADMIN_SETUP_TOKEN,password,passwordConfirm: password });
    assert.equal(setup.status, 200);
    cookie = setup.headers.get('set-cookie')!.split(';')[0];
    assert.equal((await json('/api/admin/onboarding', { displayName: 'Media admin', modules: ['media', 'settings'] })).status, 200);
    assert.equal((await request('/admin')).headers.get('location'), '/admin/media');

    const update = (body: object) => json('/api/admin/settings', body);
    assert.equal((await update({ media_thumbnail_max_edge: 641 })).status, 400);
    assert.equal((await update({
      media_convert_webp: false, media_generate_thumbnails: false, media_thumbnail_max_edge: 240,
      media_allow_pdf: false, media_max_file_size_mb: 1,
    })).status, 200);
    const policy = await (await request('/api/admin/media/policy')).json() as Record<string, unknown>;
    assert.equal(policy.convertToWebp, false);
    assert.equal(policy.generateThumbnails, false);
    assert.equal(policy.thumbnailMaxEdge, 240);
    assert.equal(policy.maxFileSizeMb, 1);
    assert.equal(policy.allowPdf, false);
    assert.equal((await binary('/api/admin/media', '%PDF-1.7')).status, 400);
    const largeWebp = new Uint8Array(6 * 1024 * 1024);
    largeWebp.set(webp(401), 0);
    assert.equal((await binary('/api/admin/media', largeWebp)).status, 201);

    const original = await binary('/api/admin/media', webp(400));
    assert.equal(original.status, 201, await original.clone().text());
    const { id } = await original.json() as { id: string };
    const settingsPage = await request('/admin/settings/media');
    assert.equal(settingsPage.status, 200);
    const settingsMarkup = await settingsPage.text();
    assert.match(settingsMarkup, /SHA-256/);
    assert.match(settingsMarkup, /aria-describedby="media-duplicate-rule media-duplicate-result"/);
    assert.match(await (await request('/admin/media')).text(), /<section class="panel admin-list-panel media-list-panel">[\s\S]*?data-admin-filters[\s\S]*?data-media-library/);

    const duplicate = () => request('/api/admin/media', { method: 'POST', headers: { 'X-File-Name': 'renamed.webp' }, body: webp(400) });
    const reused = await duplicate();
    assert.equal(reused.status, 200);
    const reusedAsset = await reused.json() as { id: string; reused: boolean };
    assert.equal(reusedAsset.id, id);
    assert.equal(reusedAsset.reused, true);
    assert.equal((await update({ media_duplicate_policy: 'reject' })).status, 200);
    const rejected = await duplicate();
    assert.equal(rejected.status, 409);
    assert.equal((await rejected.json() as { error: string }).error, 'duplicate_file');
    assert.equal(stored.size, 2);
    const thumbnail = '/api/admin/media/' + id + '/thumbnail';
    assert.equal((await binary(thumbnail, webp(200))).status, 409);
    assert.equal((await update({ media_generate_thumbnails: true })).status, 200);
    assert.equal((await binary(thumbnail, webp(241))).status, 400);
    assert.equal((await binary(thumbnail, webp(240))).status, 200);
    assert.ok(stored.has('site/thumbs/' + id + '.webp'));
  } finally {
    close();
  }
});

test('browser uploader follows WebP and thumbnail toggles independently', async () => {
  const start = ADMIN_CLIENT_JS.indexOf('const convertImageToWebp=');
  const end = ADMIN_CLIENT_JS.indexOf('const setBoardSettingsTab=', start);
  const sent: Array<[string, string | undefined]> = [];
  const policy = {
    maxFileSizeMb: 5, maxPixels: 40_000_000, maxEdge: 1200, quality: .82, thumbnailMaxEdge: 240,
    allowPng: true, allowWebp: true, convertToWebp: false, generateThumbnails: false,
  };
  const scope: Record<string, unknown> = {
    createImageBitmap: async () => ({ width: 1200, height: 600, close() {} }),
    document: {
      createElement: () => ({
        getContext: () => ({ drawImage() {} }),
        toBlob: (callback: (file: Blob) => void) => callback(new Blob([webp(180)], { type: 'image/webp' })),
      }),
    },
    fetch: async (path: string, opts?: { headers: Record<string, string> }) => {
      if (path.endsWith('/policy')) return { ok: true, json: () => policy };
      sent.push([path, opts?.headers['Content-Type']]);
      return { ok: true, json: () => ({ id: 'media-id' }) };
    },
  };
  vm.runInNewContext(ADMIN_CLIENT_JS.slice(start, end) + '\nglobalThis.upload = uploadMediaFile;', scope);
  const upload = scope.upload as (file: File) => Promise<{ optimized: boolean }>;
  const png = new Uint8Array(1024);
  png.set([137, 80, 78, 71, 13, 10, 26, 10]);
  const file = new File([png], 'photo.png', { type: 'image/png' });
  assert.equal((await upload(file)).optimized, false);
  assert.deepEqual(sent.splice(0), [['/api/admin/media', 'image/png']]);
  policy.convertToWebp = true;
  policy.generateThumbnails = true;
  assert.equal((await upload(file)).optimized, true);
  assert.deepEqual(sent.splice(0), [['/api/admin/media', 'image/webp'], ['/api/admin/media/media-id/thumbnail', 'image/webp']]);
  const largePng = new Uint8Array(6 * 1024 * 1024);
  largePng.set([137, 80, 78, 71, 13, 10, 26, 10]);
  const largeFile = new File([largePng], 'large-photo.png', { type: 'image/png' });
  assert.equal((await upload(largeFile)).optimized, true);
  assert.deepEqual(sent.splice(0), [['/api/admin/media', 'image/webp'], ['/api/admin/media/media-id/thumbnail', 'image/webp']]);
  policy.allowPng = false;
  await assert.rejects(upload(file), /허용되지 않은 파일 형식/);
  assert.deepEqual(sent, []);
});
