import { test } from "node:test";
import assert from "node:assert/strict";
import { mapsUrl } from "./maps.ts";

test("mapsUrl searches name and address", () => {
  assert.ok(mapsUrl("Mydin USJ", "Jalan USJ 1").endsWith("query=Mydin%20USJ%2C%20Jalan%20USJ%201"));
  assert.ok(mapsUrl("Mydin USJ", "Jalan USJ 1").startsWith("https://www.google.com/maps/search/?api=1&"));
});

test("mapsUrl without an address has no comma", () => {
  assert.ok(mapsUrl("Kedai Ali", null).endsWith("query=Kedai%20Ali"));
});
