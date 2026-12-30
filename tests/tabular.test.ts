// Tests for the CSV writer behind the open data downloads.
import { test } from "node:test";
import assert from "node:assert/strict";
import { toCsv } from "../src/lib/tabular.ts";

test("toCsv writes a header row and uses CRLF line endings", () => {
  const csv = toCsv([{ material: "PET", kg: 12 }]);
  assert.equal(csv, "material,kg\r\nPET,12\r\n");
});

test("toCsv quotes cells with commas, quotes or new lines", () => {
  const csv = toCsv([{ name: 'Yard "A", Kariobangi', note: "line1\nline2" }]);
  assert.equal(csv, 'name,note\r\n"Yard ""A"", Kariobangi","line1\nline2"\r\n');
});

test("toCsv leaves empty cells for missing values and keeps column order", () => {
  const csv = toCsv([{ a: 1, b: null }, { a: undefined, b: 2 }], ["b", "a"]);
  assert.equal(csv, "b,a\r\n,1\r\n2,\r\n");
});

test("toCsv with no rows still returns a valid file", () => {
  assert.equal(toCsv([]), "\r\n");
});
