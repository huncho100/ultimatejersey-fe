import type { OrderTrackingEvent } from "../types/order";

/**
 * ===========================================
 * Order Status
 * ===========================================
 *
 * The backend's order status vocabulary, in the
 * customer's words, and the timeline built from it.
 * Anything unrecognised is shown as it arrived rather
 * than guessed at.
 */

export const STATUS_LABELS: Record<string, string> = {
  pending: "Awaiting payment",
  paid: "Paid",
  payment_failed: "Payment failed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const STATUS_STYLES: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700",
  paid: "bg-green-50 text-green-700",
  payment_failed: "bg-red-50 text-red-700",
  processing: "bg-blue-50 text-blue-700",
  shipped: "bg-blue-50 text-blue-700",
  delivered: "bg-green-50 text-green-700",
  cancelled: "bg-slate-100 text-slate-600",
};

/** Statuses from which payment can be started or restarted. */
export function canPayForStatus(status: string): boolean {
  return status === "pending" || status === "payment_failed";
}

/**
 * ===========================================
 * Timeline
 * ===========================================
 *
 * complete  - reached
 * next      - what the order is waiting for now
 * upcoming  - still to come
 * problem   - the order stopped here (payment failed or
 *             cancelled)
 */

export type StepState =
  | "complete"
  | "next"
  | "upcoming"
  | "problem";

export interface TimelineStep {
  key: string;
  label: string;
  state: StepState;
  /** When it was recorded, or null when it was not. */
  at: string | null;
}

const FLOW = [
  "pending",
  "paid",
  "processing",
  "shipped",
  "delivered",
] as const;

const FLOW_LABELS: Record<string, string> = {
  pending: "Order placed",
  paid: "Payment confirmed",
  processing: "Being prepared",
  shipped: "Shipped",
  delivered: "Delivered",
};

function flowIndex(status: string): number {
  return (FLOW as readonly string[]).indexOf(status);
}

export function buildTimeline(
  status: string,
  events: OrderTrackingEvent[]
): TimelineStep[] {
  // The first time each status was recorded. A step reached
  // before recording existed has no time, and shows none
  // rather than a made-up one.
  const firstAt = new Map<string, string>();

  for (const event of events) {
    if (!firstAt.has(event.status)) {
      firstAt.set(event.status, event.occurred_at);
    }
  }

  const step = (
    key: string,
    label: string,
    state: StepState
  ): TimelineStep => ({
    key,
    label,
    state,
    at: firstAt.get(key) ?? null,
  });

  const flowStep = (index: number, state: StepState) =>
    step(FLOW[index], FLOW_LABELS[FLOW[index]], state);

  // --------------------------------------
  // Payment Failed
  // --------------------------------------

  if (status === "payment_failed") {
    return [
      flowStep(0, "complete"),
      step("payment_failed", "Payment failed", "problem"),
      ...FLOW.slice(1).map((_, offset) =>
        flowStep(offset + 1, "upcoming")
      ),
    ];
  }

  // --------------------------------------
  // Cancelled
  // --------------------------------------

  if (status === "cancelled") {
    // Show how far the order had got before it stopped.
    const reached = Math.max(
      0,
      ...events.map((event) => flowIndex(event.status))
    );

    return [
      ...FLOW.slice(0, reached + 1).map((_, index) =>
        flowStep(index, "complete")
      ),
      step("cancelled", "Cancelled", "problem"),
    ];
  }

  // --------------------------------------
  // Normal Progress
  // --------------------------------------

  const current = flowIndex(status);

  if (current === -1) {
    // A status this page does not know. Keep the order's
    // own word for it.
    return [
      flowStep(0, "complete"),
      {
        key: status,
        label: STATUS_LABELS[status] ?? status,
        state: "next",
        at: firstAt.get(status) ?? null,
      },
    ];
  }

  return FLOW.map((_, index) =>
    flowStep(
      index,
      index <= current
        ? "complete"
        : index === current + 1
          ? "next"
          : "upcoming"
    )
  );
}
