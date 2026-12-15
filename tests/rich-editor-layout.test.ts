import assert from 'node:assert/strict';
import test from 'node:test';
import { ADMIN_THEME } from '../src/admin/styles.ts';

test('서식 편집기 입력 영역은 바깥 영역 높이를 채워 아래 빈칸이 생기지 않는다', () => {
  assert.match(ADMIN_THEME, /\.admin-body \.rich-editor-surface\{display:flex;flex-direction:column\}/);
  assert.match(ADMIN_THEME, /\.admin-body \.rich-editor-surface>\.ql-editor\{flex:1 0 auto\}/);
  assert.match(ADMIN_THEME, /\.admin-body \.lesson-body-field \.rich-editor-surface,\.admin-body \.lesson-body-field \.rich-editor-surface \.ql-editor,\.admin-body \.lesson-body-field \.rich-editor-source\{min-height:260px\}/);
});

test('도구 모음 배경이 둥근 바깥 테두리 모서리를 덮지 않는다', () => {
  assert.match(ADMIN_THEME, /\.admin-body \.rich-editor-toolbar\{border-radius:calc\(var\(--admin-control-radius\) - 1px\) calc\(var\(--admin-control-radius\) - 1px\) 0 0\}/);
  assert.match(ADMIN_THEME, /\.admin-body \.editor-body-field \.rich-editor-toolbar\{border-radius:0\}/);
});
