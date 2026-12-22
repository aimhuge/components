import { it, expect } from "vitest";
import { checkoutOutcome, collectedCents } from "../checkout.js";
const trial = { status: "complete", payment_status: "no_payment_required", livemode: false, subscription: { status: "trialing" } };
it("distinguishes subscription access from revenue", () => {
  expect(checkoutOutcome(trial, true)).toBe("succeeded");
  expect(checkoutOutcome({ ...trial, payment_status: "unpaid" })).toBe("pending");
  expect(checkoutOutcome({ ...trial, subscription: { status: "past_due" } })).toBe("failed");
  expect(checkoutOutcome({ ...trial, status: "open" }, true)).toBe("cancelled");
  expect(checkoutOutcome({ ...trial, status: "expired" })).toBe("expired");
  expect(collectedCents("sandbox", 499)).toBe(0);
  expect(collectedCents("manual", 499)).toBe(0);
  expect(collectedCents("live", 499)).toBe(499);
  expect(() => collectedCents("live", -1)).toThrow();
});
