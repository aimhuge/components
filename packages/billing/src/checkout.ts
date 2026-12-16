/** Hosted subscription Checkout returns. Call with a server-retrieved session and
 * expanded subscription. Route parameters alone never establish a payment. */
export interface CheckoutSnapshot {
  livemode: boolean;
  status: string | null;
  payment_status: string;
  subscription?: { status: string } | null;
}

export function checkoutOutcome(session: CheckoutSnapshot, cancelled = false) {
  if (session.status === "expired") return "expired";
  if (session.status === "open") return cancelled ? "cancelled" : "open";
  if (session.status !== "complete" || !session.subscription) return "pending";
  const { status } = session.subscription;
  if (["past_due", "unpaid", "incomplete_expired"].includes(status)) return "failed";
  if (status === "canceled") return "cancelled";
  if (["trialing", "active"].includes(status) &&
      ["paid", "no_payment_required"].includes(session.payment_status)) return "succeeded";
  return "pending";
}

/** Only settled live money counts. Pass the amount actually paid, never the list price. */
export function collectedCents(source: "sandbox" | "manual" | "live", paidCents: number) {
  if (!Number.isSafeInteger(paidCents) || paidCents < 0) throw new RangeError("Invalid payment amount");
  return source === "live" ? paidCents : 0;
}
