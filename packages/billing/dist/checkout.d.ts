/** Hosted subscription Checkout returns. Call with a server-retrieved session and
 * expanded subscription. Route parameters alone never establish a payment. */
export interface CheckoutSnapshot {
    livemode: boolean;
    status: string | null;
    payment_status: string;
    subscription?: {
        status: string;
    } | null;
}
export declare function checkoutOutcome(session: CheckoutSnapshot, cancelled?: boolean): "expired" | "cancelled" | "open" | "pending" | "failed" | "succeeded";
/** Only settled live money counts. Pass the amount actually paid, never the list price. */
export declare function collectedCents(source: "sandbox" | "manual" | "live", paidCents: number): number;
