import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import Orders from "./Orders";
import { useAuth } from "../context/AuthContext";
import { orderService } from "../services/orderService";

import type { Order } from "../types/order";

vi.mock("../context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("../context/ProductsContext", () => ({
  useProducts: () => ({ products: [] }),
}));
vi.mock("../services/orderService", () => ({
  orderService: { getOrders: vi.fn() },
}));

function order(id: number, status: string): Order {
  return {
    id,
    user_id: 1,
    status,
    total_amount: "100.00",
    created_at: "2026-10-01T10:00:00Z",
    updated_at: "2026-10-01T10:00:00Z",
    items: [],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useAuth).mockReturnValue({
    isAuthenticated: true,
    loading: false,
  } as unknown as ReturnType<typeof useAuth>);
});

describe("my orders", () => {
  it("links every order to its tracking page", async () => {
    vi.mocked(orderService.getOrders).mockResolvedValue([
      order(1, "paid"),
      order(2, "shipped"),
    ]);

    render(
      <MemoryRouter>
        <Orders />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("link", { name: "Track order 1" })
    ).toHaveAttribute("href", "/orders/1");
    expect(
      screen.getByRole("link", { name: "Track order 2" })
    ).toHaveAttribute("href", "/orders/2");
  });

  it("offers payment only for orders that are still unpaid", async () => {
    vi.mocked(orderService.getOrders).mockResolvedValue([
      order(1, "pending"),
      order(2, "payment_failed"),
      order(3, "paid"),
      order(4, "cancelled"),
    ]);

    render(
      <MemoryRouter>
        <Orders />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("link", { name: "Pay for order 1" })
    ).toHaveAttribute("href", "/orders/1/pay");
    expect(
      screen.getByRole("link", { name: "Pay for order 2" })
    ).toHaveAttribute("href", "/orders/2/pay");
    expect(
      screen.queryByRole("link", { name: "Pay for order 3" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Pay for order 4" })
    ).not.toBeInTheDocument();
  });
});
