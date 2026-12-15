import { test } from "node:test";
import assert from "node:assert/strict";
import { dict, t } from "./i18n.ts";

test("BM and EN have exactly the same keys", () => {
  assert.deepEqual(Object.keys(dict.bm).sort(), Object.keys(dict.en).sort());
});

test("t returns the language's string and fills {n}", () => {
  assert.equal(t("en", "addToList"), "Add to list");
  assert.equal(t("bm", "daysAgo", { n: 3 }), "3 hari lalu");
});

test("t falls back to the key for an unknown key", () => {
  assert.equal(t("en", "no-such-key"), "no-such-key");
});
