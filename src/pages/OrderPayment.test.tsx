import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import OrderPayment from "./OrderPayment";
import { useAuth } from "../context/AuthContext";
import { ApiRequestError } from "../services/api";
import { orderService } from "../services/orderService";
import { paymentService } from "../services/paymentService";
import { orderIdForReference } from "../utils/pendingPayment";

import type { OrderTracking } from "../types/order";

vi.mock("../context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../services/orderService", () => ({
  orderService: { getTracking: vi.fn() },
}));

vi.mock("../services/paymentService", () => ({
  paymentService: { initialize: vi.fn(), verify: vi.fn() },
}));

const order: OrderTracking = {
  id: 12,
  status: "pending",
  total_amount: "150.00",
  created_at: "2026-10-01T10:00:00Z",
  updated_at: "2026-10-01T10:00:00Z",
  can_pay: true,
  events: [{ status: "pending", occurred_at: "2026-10-01T10:00:00Z" }],
  items: [
    {
      product_id: 3,
      product_name: "Arsenal Home",
      quantity: 3,
      unit_price: "50.00",
      subtotal: "150.00",
    },
  ],
};

const assign = vi.fn();

function renderPage(path = "/orders/12/pay") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/orders/:id/pay" element={<OrderPayment />} />
        <Route path="/orders/:id" element={<p>Tracking page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();

  vi.mocked(useAuth).mockReturnValue({
    isAuthenticated: true,
    loading: false,
  } as unknown as ReturnType<typeof useAuth>);
  vi.mocked(orderService.getTracking).mockResolvedValue(order);
  vi.mocked(paymentService.initialize).mockResolvedValue({
    authorization_url: "https://checkout.paystack.com/abc",
    access_code: "code",
    reference: "UK-ref-1",
  });

  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...window.location, assign },
  });
});

describe("payment page", () => {
  it("shows what will be paid and does not start payment by itself", async () => {
    renderPage();

    expect(
      await screen.findByRole("button", { name: "Pay with Paystack" })
    ).toBeEnabled();
    expect(screen.getByText("Arsenal Home")).toBeInTheDocument();
    expect(paymentService.initialize).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  it("initialises payment for this order only, then goes to Paystack", async () => {
    renderPage();

    await userEvent.click(
      await screen.findByRole("button", { name: "Pay with Paystack" })
    );

    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith(
        "https://checkout.paystack.com/abc"
      )
    );

    expect(paymentService.initialize).toHaveBeenCalledOnce();
    expect(paymentService.initialize).toHaveBeenCalledWith(12);
    // So the confirmation page can link back to the order.
    expect(orderIdForReference("UK-ref-1")).toBe(12);
  });

  it("cannot be double-submitted while Paystack is opening", async () => {
    let release!: (value: {
      authorization_url: string;
      access_code: string;
      reference: string;
    }) => void;
    vi.mocked(paymentService.initialize).mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      })
    );

    renderPage();

    const button = await screen.findByRole("button", {
      name: "Pay with Paystack",
    });

    await userEvent.click(button);
    await userEvent.click(button);

    expect(paymentService.initialize).toHaveBeenCalledOnce();
    expect(
      screen.getByRole("button", { name: "Opening Paystack..." })
    ).toBeDisabled();

    release({
      authorization_url: "https://checkout.paystack.com/abc",
      access_code: "c",
      reference: "r",
    });

    await waitFor(() => expect(assign).toHaveBeenCalledOnce());
  });

  it("reports a failure to start payment and lets the customer retry", async () => {
    vi.mocked(paymentService.initialize).mockRejectedValueOnce(
      new Error("Unable to connect to the payment provider.")
    );

    renderPage();

    await userEvent.click(
      await screen.findByRole("button", { name: "Pay with Paystack" })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to connect to the payment provider."
    );
    expect(assign).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByRole("button", { name: "Pay with Paystack" })
    );

    await waitFor(() => expect(assign).toHaveBeenCalledOnce());
    expect(paymentService.initialize).toHaveBeenCalledTimes(2);
  });

  it("explains a failed earlier attempt and allows another", async () => {
    vi.mocked(orderService.getTracking).mockResolvedValue({
      ...order,
      status: "payment_failed",
    });

    renderPage();

    await screen.findByText("Arsenal Home");

    expect(screen.getByRole("status")).toHaveTextContent(
      "did not go through"
    );
    expect(
      screen.getByRole("button", { name: "Pay with Paystack" })
    ).toBeEnabled();
  });

  it("does not offer payment for an order that is already paid", async () => {
    vi.mocked(orderService.getTracking).mockResolvedValue({
      ...order,
      status: "paid",
      can_pay: false,
    });

    renderPage();

    await screen.findByText("Arsenal Home");

    expect(screen.getByRole("status")).toHaveTextContent(
      "does not need payment"
    );
    expect(
      screen.queryByRole("button", { name: "Pay with Paystack" })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Track Order" })
    ).toHaveAttribute("href", "/orders/12");
  });

  it("does not offer payment for a cancelled order", async () => {
    vi.mocked(orderService.getTracking).mockResolvedValue({
      ...order,
      status: "cancelled",
      can_pay: false,
    });

    renderPage();

    await screen.findByText("Arsenal Home");

    expect(screen.getByRole("status")).toHaveTextContent(
      "cancelled and can no longer be paid for"
    );
    expect(
      screen.queryByRole("button", { name: "Pay with Paystack" })
    ).not.toBeInTheDocument();
  });

  it("never reaches Paystack for another customer's order", async () => {
    vi.mocked(orderService.getTracking).mockRejectedValue(
      new ApiRequestError("Order not found.", 404)
    );

    renderPage("/orders/99/pay");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "could not find that order"
    );
    expect(
      screen.queryByRole("button", { name: "Pay with Paystack" })
    ).not.toBeInTheDocument();
    expect(paymentService.initialize).not.toHaveBeenCalled();
  });

  it("asks a signed-out visitor to sign in", async () => {
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: false,
      loading: false,
    } as unknown as ReturnType<typeof useAuth>);

    renderPage();

    expect(
      await screen.findByRole("link", { name: "Sign In" })
    ).toBeInTheDocument();
    expect(orderService.getTracking).not.toHaveBeenCalled();
  });
});
