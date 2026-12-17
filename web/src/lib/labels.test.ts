import { test } from "node:test";
import assert from "node:assert/strict";
import { titleCase, groupLabel } from "./labels.ts";

test("titleCase softens PriceCatcher's capitals but keeps units", () => {
  assert.equal(titleCase("AYAM BERSIH - STANDARD"), "Ayam Bersih - Standard");
  assert.equal(titleCase("BERAS SUPER TEMPATAN 5KG"), "Beras Super Tempatan 5kg");
  assert.equal(titleCase("TELUR AYAM GRED A"), "Telur Ayam Gred A");
  assert.equal(titleCase(""), "");
  assert.equal(titleCase("BERKAT YUSRI (BACHOK)"), "Berkat Yusri (Bachok)");
  assert.equal(titleCase("BERAS FAIZA \"EMAS\""), "Beras Faiza \"Emas\"");
});

test("groupLabel translates known groups and title-cases unknown ones", () => {
  assert.equal(groupLabel("BARANGAN SEGAR", "en"), "Fresh produce");
  assert.equal(groupLabel("BARANGAN SEGAR", "bm"), "Barangan Segar");
  assert.equal(groupLabel("SESUATU BARU", "en"), "Sesuatu Baru");
  assert.equal(groupLabel(null, "en"), "Other");
});
