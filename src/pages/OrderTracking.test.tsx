import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import OrderTracking from "./OrderTracking";
import { useAuth } from "../context/AuthContext";
import { ApiRequestError } from "../services/api";
import { orderService } from "../services/orderService";

import type { OrderTracking as Tracking } from "../types/order";

vi.mock("../context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../services/orderService", () => ({
  orderService: { getTracking: vi.fn() },
}));

const tracking: Tracking = {
  id: 12,
  status: "paid",
  total_amount: "150.00",
  created_at: "2026-10-01T10:00:00Z",
  updated_at: "2026-10-01T10:09:00Z",
  can_pay: false,
  events: [
    { status: "pending", occurred_at: "2026-10-01T10:00:00Z" },
    { status: "paid", occurred_at: "2026-10-01T10:09:00Z" },
  ],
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

function signedIn(isAuthenticated = true, loading = false) {
  vi.mocked(useAuth).mockReturnValue({
    isAuthenticated,
    loading,
  } as unknown as ReturnType<typeof useAuth>);
}

function renderPage(path = "/orders/12") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/orders/:id" element={<OrderTracking />} />
        <Route path="/orders" element={<p>All orders page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  signedIn();
  vi.mocked(orderService.getTracking).mockResolvedValue(tracking);
});

describe("order tracking page", () => {
  it("shows the status, the timeline and the order lines", async () => {
    renderPage();

    expect(
      await screen.findByRole("heading", { name: "Order #12" })
    ).toBeInTheDocument();
    expect(orderService.getTracking).toHaveBeenCalledWith(12);

    const steps = screen.getAllByRole("listitem");
    expect(steps).toHaveLength(5);
    expect(steps[0]).toHaveAttribute("data-state", "complete");
    expect(steps[1]).toHaveAttribute("data-state", "complete");
    expect(steps[2]).toHaveAttribute("data-state", "next");
    expect(steps[2]).toHaveAttribute("aria-current", "step");
    expect(steps[4]).toHaveAttribute("data-state", "upcoming");

    expect(screen.getByText("Arsenal Home")).toBeInTheDocument();
    expect(screen.getByText("Paid")).toBeInTheDocument();
  });

  it("offers payment only while the order can still be paid", async () => {
    vi.mocked(orderService.getTracking).mockResolvedValue({
      ...tracking,
      status: "pending",
      can_pay: true,
      events: [tracking.events[0]],
    });

    renderPage();

    const pay = await screen.findByRole("link", { name: "Pay now" });
    expect(pay).toHaveAttribute("href", "/orders/12/pay");
  });

  it("does not offer payment for a paid order", async () => {
    renderPage();

    await screen.findByRole("heading", { name: "Order #12" });

    expect(
      screen.queryByRole("link", { name: "Pay now" })
    ).not.toBeInTheDocument();
  });

  it("shows a cancelled order as stopped", async () => {
    vi.mocked(orderService.getTracking).mockResolvedValue({
      ...tracking,
      status: "cancelled",
      events: [
        { status: "pending", occurred_at: "2026-10-01T10:00:00Z" },
        { status: "cancelled", occurred_at: "2026-10-01T11:00:00Z" },
      ],
    });

    renderPage();

    await screen.findByRole("heading", { name: "Order #12" });

    const steps = screen.getAllByRole("listitem");
    expect(steps).toHaveLength(2);
    expect(steps[1]).toHaveAttribute("data-state", "problem");
  });

  it("treats someone else's order exactly like a missing one", async () => {
    vi.mocked(orderService.getTracking).mockRejectedValue(
      new ApiRequestError("Order not found.", 404)
    );

    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "could not find that order"
    );
    expect(
      screen.queryByRole("list", { name: "Order progress" })
    ).not.toBeInTheDocument();
  });

  it("does not ask the API for a malformed order number", async () => {
    renderPage("/orders/abc");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "could not find that order"
    );
    expect(orderService.getTracking).not.toHaveBeenCalled();
  });

  it("asks a signed-out visitor to sign in without calling the API", async () => {
    signedIn(false);

    renderPage();

    expect(
      await screen.findByRole("link", { name: "Sign In" })
    ).toBeInTheDocument();
    expect(orderService.getTracking).not.toHaveBeenCalled();
  });

  it("waits for the session before deciding anything", () => {
    signedIn(false, true);

    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading your order"
    );
    expect(
      screen.queryByRole("link", { name: "Sign In" })
    ).not.toBeInTheDocument();
    expect(orderService.getTracking).not.toHaveBeenCalled();
  });

  it("reports a failure and can try again", async () => {
    vi.mocked(orderService.getTracking)
      .mockRejectedValueOnce(new Error("Network down"))
      .mockResolvedValueOnce(tracking);

    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Network down"
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Try Again" })
    );

    expect(
      await screen.findByRole("heading", { name: "Order #12" })
    ).toBeInTheDocument();
  });
});
