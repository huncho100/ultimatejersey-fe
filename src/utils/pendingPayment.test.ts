import { beforeEach, describe, expect, it } from "vitest";

import {
  orderIdForReference,
  rememberPendingPayment,
} from "./pendingPayment";

beforeEach(() => {
  sessionStorage.clear();
});

describe("pending payment memo", () => {
  it("returns the order a reference was started for", () => {
    rememberPendingPayment({ reference: "UK-abc", orderId: 42 });

    expect(orderIdForReference("UK-abc")).toBe(42);
  });

  it("does not match a different reference", () => {
    rememberPendingPayment({ reference: "UK-abc", orderId: 42 });

    expect(orderIdForReference("UK-other")).toBeNull();
  });

  it("is unknown when nothing was stored or there is no reference", () => {
    expect(orderIdForReference("UK-abc")).toBeNull();
    expect(orderIdForReference(null)).toBeNull();
  });

  it.each([
    "not json",
    "null",
    '{"reference":"UK-abc"}',
    '{"reference":"UK-abc","orderId":"42"}',
    '{"reference":"UK-abc","orderId":1.5}',
  ])("ignores unreadable or malformed content: %s", (stored) => {
    sessionStorage.setItem("ultimatekits:pending-payment", stored);

    expect(orderIdForReference("UK-abc")).toBeNull();
  });
});
