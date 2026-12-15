import assert from "node:assert/strict";
import test from "node:test";
import { CLIENT_JS } from "../src/client.ts";

test("게시글 삭제 후 이동은 편집 이탈 경고를 다시 띄우지 않는다", () => {
  assert.match(
    CLIENT_JS,
    /const form=button\.closest\('form'\).*setAdminDirty\(form,false\).*location\.href=/s,
  );
});
