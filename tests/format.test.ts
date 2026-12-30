// Tests for the money, weight and phone helpers used on every receipt.
// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { kes, kg, normalisePhone, toCents } from "../src/lib/format.ts";

test("normalisePhone accepts the ways Kenyans write mobile numbers", () => {
  assert.equal(normalisePhone("0712345678"), "254712345678");
  assert.equal(normalisePhone("+254 712 345 678"), "254712345678");
  assert.equal(normalisePhone("254712345678"), "254712345678");
  assert.equal(normalisePhone("0112345678"), "254112345678");
});

test("normalisePhone rejects numbers that are not Kenyan mobiles", () => {
  assert.equal(normalisePhone("0212345678"), null); // landline prefix
  assert.equal(normalisePhone("071234567"), null); // too short
  assert.equal(normalisePhone(""), null);
});

test("toCents turns shillings typed in a form into whole cents", () => {
  assert.equal(toCents("12.5"), 1250);
  assert.equal(toCents("0.1"), 10); // no floating point drift
  assert.equal(toCents(null), 0);
});

test("kes and kg show a dash when there is no value", () => {
  assert.equal(kes(null), "—");
  assert.equal(kg(undefined), "—");
  assert.match(kes(150000), /^KES 1,500$/);
  assert.match(kg(12.34), /^12\.3 kg$/);
});
