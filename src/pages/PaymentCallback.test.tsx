import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import PaymentCallback from "./PaymentCallback";
import { paymentService } from "../services/paymentService";
import { rememberPendingPayment } from "../utils/pendingPayment";

const refreshCart = vi.fn();

vi.mock("../context/CartContext", () => ({
  useCart: () => ({ refreshCart }),
}));

vi.mock("../services/paymentService", () => ({
  paymentService: { initialize: vi.fn(), verify: vi.fn() },
}));

function verification(status: string) {
  return {
    reference: "UK-ref-1",
    status,
    amount: 150,
    currency: "NGN",
    channel: "card",
    paid_at: null,
  };
}

function renderCallback(search = "?reference=UK-ref-1") {
  return render(
    <MemoryRouter initialEntries={[`/payment/callback${search}`]}>
      <PaymentCallback />
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
});

describe("payment callback", () => {
  it("still verifies the reference with the backend and refreshes the cart", async () => {
    vi.mocked(paymentService.verify).mockResolvedValue(
      verification("success")
    );

    renderCallback();

    expect(
      await screen.findByText("Your payment was successful.")
    ).toBeInTheDocument();
    expect(paymentService.verify).toHaveBeenCalledWith("UK-ref-1");
    expect(refreshCart).toHaveBeenCalled();
  });

  it("links a successful payment to its order's tracking page", async () => {
    rememberPendingPayment({ reference: "UK-ref-1", orderId: 12 });
    vi.mocked(paymentService.verify).mockResolvedValue(
      verification("success")
    );

    renderCallback();

    expect(
      await screen.findByRole("link", { name: "Track Your Order" })
    ).toHaveAttribute("href", "/orders/12");
    expect(
      screen.queryByRole("link", { name: "Try Payment Again" })
    ).not.toBeInTheDocument();
  });

  it("offers another attempt after a failed payment", async () => {
    rememberPendingPayment({ reference: "UK-ref-1", orderId: 12 });
    vi.mocked(paymentService.verify).mockResolvedValue(
      verification("failed")
    );

    renderCallback();

    expect(
      await screen.findByRole("link", { name: "Try Payment Again" })
    ).toHaveAttribute("href", "/orders/12/pay");
  });

  it("falls back to My Orders when this tab did not start the payment", async () => {
    rememberPendingPayment({ reference: "UK-other", orderId: 12 });
    vi.mocked(paymentService.verify).mockResolvedValue(
      verification("success")
    );

    renderCallback();

    expect(
      await screen.findByRole("link", { name: "View My Orders" })
    ).toHaveAttribute("href", "/orders");
  });

  it("does not claim success when verification fails", async () => {
    vi.mocked(paymentService.verify).mockRejectedValue(
      new Error("Unable to verify your payment.")
    );

    renderCallback();

    expect(
      await screen.findByText("Unable to verify your payment.")
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Your payment was successful.")
    ).not.toBeInTheDocument();
  });

  it("reports a missing reference without calling the backend", async () => {
    renderCallback("");

    expect(
      await screen.findByText("The payment reference is missing.")
    ).toBeInTheDocument();
    expect(paymentService.verify).not.toHaveBeenCalled();
  });
});
