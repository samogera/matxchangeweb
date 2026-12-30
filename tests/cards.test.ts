// Tests for card checks on the payment form. Full card numbers are never stored.
import { test } from "node:test";
import assert from "node:assert/strict";
import { detectNetwork, formatCardNumber, luhn, maskPhone, validCard } from "../src/lib/cards.ts";

// Public test numbers from card networks' documentation.
const VISA = "4111111111111111";
const AMEX = "378282246310005";

test("luhn catches a mistyped card number", () => {
  assert.equal(luhn(VISA), true);
  assert.equal(luhn("4111111111111112"), false);
  assert.equal(luhn("4111"), false); // too short to be a card
});

test("detectNetwork reads the network from the first digits", () => {
  assert.equal(detectNetwork(VISA), "visa");
  assert.equal(detectNetwork("5555555555554444"), "mastercard");
  assert.equal(detectNetwork(AMEX), "amex");
  assert.equal(detectNetwork(""), null);
});

test("validCard checks length before the check digit", () => {
  assert.deepEqual(validCard(VISA), { ok: true });
  assert.deepEqual(validCard("41111111111111"), { ok: false, reason: "length" });
  assert.deepEqual(validCard("4111111111111112"), { ok: false, reason: "luhn" });
});

test("formatCardNumber groups digits like the printed card", () => {
  assert.equal(formatCardNumber(VISA), "4111 1111 1111 1111");
  assert.equal(formatCardNumber(AMEX), "3782 822463 10005");
});

test("maskPhone hides the middle of a phone number", () => {
  assert.equal(maskPhone("254712345678"), "+254 712 ••• 678");
  assert.equal(maskPhone(null), "Number not set");
});
