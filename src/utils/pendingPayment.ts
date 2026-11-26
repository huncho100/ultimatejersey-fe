/**
 * ===========================================
 * Pending Payment Memo
 * ===========================================
 *
 * The payment callback receives only a Paystack reference,
 * and verifying it does not say which order it was for. The
 * payment page remembers the pairing for the tab's lifetime
 * so the confirmation can link back to the order.
 *
 * This is a convenience for the link only. It is never used
 * to decide whether a payment succeeded.
 */

const KEY = "ultimatekits:pending-payment";

interface PendingPayment {
  reference: string;
  orderId: number;
}

export function rememberPendingPayment(
  payment: PendingPayment
): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(payment));
  } catch {
    /* Storage unavailable: the link just falls back. */
  }
}

/**
 * The order a reference was started for, or null when it is
 * not known to this tab.
 */
export function orderIdForReference(
  reference: string | null
): number | null {
  if (!reference) return null;

  try {
    const stored = sessionStorage.getItem(KEY);

    if (!stored) return null;

    const parsed: unknown = JSON.parse(stored);

    if (
      parsed &&
      typeof parsed === "object" &&
      "reference" in parsed &&
      "orderId" in parsed &&
      parsed.reference === reference &&
      typeof parsed.orderId === "number" &&
      Number.isInteger(parsed.orderId)
    ) {
      return parsed.orderId;
    }
  } catch {
    /* Unreadable: treat as unknown. */
  }

  return null;
}
