import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Hono's html helper does not quote interpolated attribute values, so
// `value=${x}/>` renders `value=x/>` and the browser reads the value as "x/".
const UNQUOTED_BEFORE_SELF_CLOSE = /[\w-]+=\$\{[^}]*\}(?:\$\{[^}]*\})?\/>/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith('.ts') ? [path] : [];
  });
}

test('unquoted template attributes are separated from a self-closing slash', () => {
  const offenders = sourceFiles('src').flatMap((file) => {
    const matches = readFileSync(file, 'utf8').match(UNQUOTED_BEFORE_SELF_CLOSE) ?? [];
    return matches.map((match) => `${file}: ${match}`);
  });
  assert.deepEqual(offenders, []);
});

test('input pattern attributes compile with the browser unicode-sets flag', () => {
  // Browsers compile `pattern` with the `v` flag, where an unescaped `-` inside a class is a syntax error.
  const invalid = sourceFiles('src').flatMap((file) => {
    const patterns = [...readFileSync(file, 'utf8').matchAll(/pattern="([^"]*)"/g)].map((match) => match[1].replaceAll('\\\\', '\\'));
    return patterns.filter((pattern) => {
      try { new RegExp(`^(?:${pattern})$`, 'v'); return false; } catch { return true; }
    }).map((pattern) => `${file}: ${pattern}`);
  });
  assert.deepEqual(invalid, []);
});
