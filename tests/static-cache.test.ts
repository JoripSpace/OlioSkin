import assert from 'node:assert/strict';
import test from 'node:test';
import { staticCache } from '../src/lib/static-cache.ts';

const assets = {
  '/assets/login.css': { version: 'cdef123456', type: 'text/css' },
  '/assets/admin.js?lang=en': { version: 'abcdef1234', type: 'text/javascript' },
  '/assets/cover.webp': { version: '0000abcdef', type: 'image/webp' },
};
const origin = 'https://example.test';

test('versions local references and retains private HTML directives', async () => {
  const html = `<link href="../assets/login.css?v=old"><script src="/assets/admin.js?lang=en"></script>
  <img src='/assets/cover.webp#crop' srcset='/assets/cover.webp 1x, https://other.test/cover.webp 2x'>
  <!-- <img src="/assets/cover.webp"> --><textarea><img src="/assets/cover.webp"></textarea>`;
  const result = await staticCache(new Request(`${origin}/admin/login`), async () => new Response(html, {
    headers: { 'Content-Type': 'text/html', 'Cache-Control': 'private, no-store', 'Content-Length': String(html.length), ETag: '"old"' },
  }), assets);
  const output = await result.text();
  assert.equal(result.headers.get('Cache-Control'), 'private, no-store, max-age=0, must-revalidate');
  assert.equal(result.headers.get('Content-Length'), null);
  assert.equal(result.headers.get('ETag'), null);
  assert.match(output, /href="\/assets\/login\.css\?v=cdef123456"/);
  assert.match(output, /src="\/assets\/admin\.js\?lang=en&amp;v=abcdef1234"/);
  assert.match(output, /src="\/assets\/cover\.webp\?v=0000abcdef#crop"/);
  assert.match(output, /srcset="\/assets\/cover\.webp\?v=0000abcdef 1x, https:\/\/other\.test\/cover\.webp 2x"/);
  assert.ok(output.includes('<!-- <img src="/assets/cover.webp"> -->'));
  assert.ok(output.includes('<textarea><img src="/assets/cover.webp"></textarea>'));
});

test('only matching content versions are immutable and validators use weak comparison', async () => {
  const request = (path: string, validator?: string) => staticCache(new Request(origin + path, {
    headers: validator ? { 'If-None-Match': validator } : {},
  }), async upstream => {
    assert.equal(upstream.headers.get('If-None-Match'), null);
    return new Response('bytes', { headers: { ETag: '"old"' } });
  }, assets);
  const css = '/assets/login.css';
  const immutable = 'public, max-age=31536000, immutable';
  assert.equal((await request(css)).headers.get('Cache-Control'), 'max-age=0, must-revalidate');
  assert.equal((await request('/assets/cover.webp')).headers.get('Cache-Control'), 'public, max-age=86400');
  assert.equal((await request(`${css}?v=old`)).headers.get('Cache-Control'), 'no-store');
  assert.equal((await request(`${css}?v=cdef123456&v=old`)).headers.get('Cache-Control'), 'no-store');
  for (const validator of ['"cdef123456"', '"other,tag", W/"cdef123456", "other"', '*']) {
    const result = await request(`${css}?v=cdef123456`, validator);
    assert.equal(result.status, 304);
    assert.equal(result.headers.get('Cache-Control'), immutable);
    assert.equal(result.headers.get('ETag'), '"cdef123456"');
    assert.equal(await result.text(), '');
  }
  assert.equal((await request(`${css}?v=cdef123456`, '"old"')).status, 200);
});

test('public HTML can revalidate and HTML that sets a cookie retains no-store', async () => {
  for (const setsCookie of [false, true]) {
    const headers = new Headers({ 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
    if (setsCookie) headers.set('Set-Cookie', 'session=test; Secure');
    const result = await staticCache(new Request(origin), async () => new Response('page', { headers }), assets);
    assert.equal(result.headers.get('Cache-Control'), `${setsCookie ? 'no-store, ' : ''}max-age=0, must-revalidate`);
  }
});
