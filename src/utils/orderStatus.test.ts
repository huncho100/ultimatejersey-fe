import { describe, expect, it } from "vitest";

import {
  buildTimeline,
  canPayForStatus,
} from "./orderStatus";

import type { OrderTrackingEvent } from "../types/order";

const at = (status: string, when: string): OrderTrackingEvent => ({
  status,
  occurred_at: when,
});

function summary(steps: ReturnType<typeof buildTimeline>) {
  return steps.map((step) => `${step.key}:${step.state}`);
}

describe("canPayForStatus", () => {
  it.each([
    ["pending", true],
    ["payment_failed", true],
    ["paid", false],
    ["processing", false],
    ["shipped", false],
    ["delivered", false],
    ["cancelled", false],
  ])("%s -> %s", (status, expected) => {
    expect(canPayForStatus(status)).toBe(expected);
  });
});

describe("buildTimeline", () => {
  it("shows an unpaid order as placed, waiting for payment", () => {
    const steps = buildTimeline("pending", [
      at("pending", "2026-10-01T10:00:00Z"),
    ]);

    expect(summary(steps)).toEqual([
      "pending:complete",
      "paid:next",
      "processing:upcoming",
      "shipped:upcoming",
      "delivered:upcoming",
    ]);
    expect(steps[0].label).toBe("Order placed");
    expect(steps[0].at).toBe("2026-10-01T10:00:00Z");
    expect(steps[1].at).toBeNull();
  });

  it.each([
    ["paid", ["complete", "complete", "next", "upcoming", "upcoming"]],
    ["processing", ["complete", "complete", "complete", "next", "upcoming"]],
    ["shipped", ["complete", "complete", "complete", "complete", "next"]],
    [
      "delivered",
      ["complete", "complete", "complete", "complete", "complete"],
    ],
  ])("%s order", (status, states) => {
    expect(buildTimeline(status, []).map((step) => step.state)).toEqual(
      states
    );
  });

  it("gives times only to steps that were recorded", () => {
    const steps = buildTimeline("shipped", [
      at("pending", "2026-10-02T09:00:00Z"),
      at("shipped", "2026-10-05T16:30:00Z"),
    ]);

    expect(steps.map((step) => step.at)).toEqual([
      "2026-10-02T09:00:00Z",
      null,
      null,
      "2026-10-05T16:30:00Z",
      null,
    ]);
  });

  it("uses the first time a status was recorded", () => {
    const steps = buildTimeline("paid", [
      at("pending", "2026-10-01T10:00:00Z"),
      at("payment_failed", "2026-10-01T10:05:00Z"),
      at("paid", "2026-10-01T10:09:00Z"),
      at("paid", "2026-10-01T10:30:00Z"),
    ]);

    expect(steps[1].at).toBe("2026-10-01T10:09:00Z");
  });

  it("marks a failed payment as the stopping point and still offers the rest", () => {
    const steps = buildTimeline("payment_failed", [
      at("pending", "2026-10-01T10:00:00Z"),
      at("payment_failed", "2026-10-01T10:05:00Z"),
    ]);

    expect(summary(steps)).toEqual([
      "pending:complete",
      "payment_failed:problem",
      "paid:upcoming",
      "processing:upcoming",
      "shipped:upcoming",
      "delivered:upcoming",
    ]);
    expect(steps[1].label).toBe("Payment failed");
    expect(steps[1].at).toBe("2026-10-01T10:05:00Z");
  });

  it("ends a cancelled order where it had got to", () => {
    const steps = buildTimeline("cancelled", [
      at("pending", "2026-10-01T10:00:00Z"),
      at("paid", "2026-10-01T10:09:00Z"),
      at("cancelled", "2026-10-02T08:00:00Z"),
    ]);

    expect(summary(steps)).toEqual([
      "pending:complete",
      "paid:complete",
      "cancelled:problem",
    ]);
    expect(steps[2].at).toBe("2026-10-02T08:00:00Z");
  });

  it("ends an unpaid cancelled order straight after being placed", () => {
    const steps = buildTimeline("cancelled", [
      at("pending", "2026-10-01T10:00:00Z"),
      at("cancelled", "2026-10-01T11:00:00Z"),
    ]);

    expect(summary(steps)).toEqual([
      "pending:complete",
      "cancelled:problem",
    ]);
  });

  it("keeps an unrecognised status in the order's own words", () => {
    const steps = buildTimeline("on_hold", []);

    expect(summary(steps)).toEqual([
      "pending:complete",
      "on_hold:next",
    ]);
    expect(steps[1].label).toBe("on_hold");
  });
});
