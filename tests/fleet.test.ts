// Tests for truck fuel use and document expiry.
import { test } from "node:test";
import assert from "node:assert/strict";
import { docState, per100, type Fuel } from "../src/lib/fleet.ts";

const fill = (odometer_km: number | null, litres: number): Fuel => ({ vehicle_id: "t1", litres, cost_cents: 0, odometer_km, filled_at: "2026-12-01" });

test("per100 ignores the first fill-up, which only sets the start", () => {
  // 40 + 20 litres over 600 km = 10 L/100 km
  assert.equal(per100([fill(1000, 50), fill(1300, 40), fill(1600, 20)]), 10);
});

test("per100 needs two odometer readings", () => {
  assert.equal(per100([fill(1000, 50)]), null);
  assert.equal(per100([fill(null, 50), fill(null, 40)]), null);
});

test("docState flags expired, expiring and valid documents", () => {
  const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString();
  assert.equal(docState(null).k, "none");
  assert.equal(docState(inDays(-2)).k, "bad");
  assert.equal(docState(inDays(10)).k, "soon");
  assert.equal(docState(inDays(90)).k, "ok");
});
