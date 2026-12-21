import test from 'node:test';
import assert from 'node:assert/strict';
import { attachmentBytesToMb, resolveAttachmentBytes } from '../src/modules/posts/attachment-size.ts';
import { boardSettingsInput } from '../src/modules/posts/boards.ts';

test('attachment size converts megabytes to bytes within the 50MB limit', () => {
  assert.equal(resolveAttachmentBytes({ max_attachment_mb: '10' }), 10485760);
  assert.equal(resolveAttachmentBytes({ max_attachment_mb: 0 }), 0);
  assert.equal(resolveAttachmentBytes({ max_attachment_mb: '0.5' }), 524288);
  assert.equal(resolveAttachmentBytes({ max_attachment_mb: 50 }), 52428800);
  for (const invalid of ['50.1', -1, 'abc', '', null]) {
    assert.equal(resolveAttachmentBytes({ max_attachment_mb: invalid }), null, String(invalid));
  }
});

test('attachment size keeps accepting raw bytes and falls back to the current value', () => {
  assert.equal(resolveAttachmentBytes({ max_attachment_bytes: 2048 }), 2048);
  assert.equal(resolveAttachmentBytes({}, 3000000), 3000000);
  assert.equal(resolveAttachmentBytes({}), 10485760);
});

test('resaving the displayed megabyte value preserves an uneven stored byte value', () => {
  assert.equal(attachmentBytesToMb(5000000), 4.8);
  assert.equal(resolveAttachmentBytes({ max_attachment_mb: '4.8' }, 5000000), 5000000);
  assert.equal(resolveAttachmentBytes({ max_attachment_mb: '5' }, 5000000), 5242880);
});

test('board settings accept megabyte input and reject out-of-range values', () => {
  const current = { name: '공지', slug: 'notice', max_attachment_bytes: 10485760 };
  assert.equal(boardSettingsInput({ max_attachment_mb: '20' }, current)?.max_attachment_bytes, 20971520);
  assert.equal(boardSettingsInput({ max_attachment_mb: '51' }, current), null);
});
