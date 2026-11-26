import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import Checkout from "./Checkout";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { cartService } from "../services/cartService";
import { orderService } from "../services/orderService";
import { paymentService } from "../services/paymentService";

import type { CartItem } from "../types/cart";

vi.mock("../context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("../context/CartContext", () => ({ useCart: vi.fn() }));

vi.mock("../services/cartService", () => ({
  cartService: { syncCart: vi.fn() },
}));

vi.mock("../services/orderService", () => ({
  orderService: { createOrder: vi.fn() },
}));

vi.mock("../services/paymentService", () => ({
  paymentService: { initialize: vi.fn(), verify: vi.fn() },
}));

const line: CartItem = {
  id: 3,
  name: "Arsenal Home",
  sport: "Football",
  category: "Jerseys",
  price: 50,
  rating: 0,
  inStock: true,
  quantity: 3,
};

function renderCheckout() {
  return render(
    <MemoryRouter initialEntries={["/checkout"]}>
      <Routes>
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/orders/:id/pay" element={<p>Payment page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();

  vi.mocked(useAuth).mockReturnValue({
    isAuthenticated: true,
  } as unknown as ReturnType<typeof useAuth>);
  vi.mocked(useCart).mockReturnValue({
    cartItems: [line],
    hydrated: true,
  } as unknown as ReturnType<typeof useCart>);
  vi.mocked(cartService.syncCart).mockResolvedValue({
    id: 1,
    user_id: 1,
    created_at: "",
    updated_at: "",
    items: [
      {
        id: 1,
        cart_id: 1,
        product_id: 3,
        quantity: 3,
        unit_price: "50.00",
        subtotal: "150.00",
      },
    ],
  });
  vi.mocked(orderService.createOrder).mockResolvedValue({
    id: 55,
    user_id: 1,
    status: "pending",
    total_amount: "150.00",
    created_at: "",
    updated_at: "",
    items: [],
  });
});

describe("checkout", () => {
  it("creates the order and moves to its payment page without paying", async () => {
    renderCheckout();

    await userEvent.click(
      await screen.findByRole("button", { name: "Place Order" })
    );

    expect(await screen.findByText("Payment page")).toBeInTheDocument();
    expect(orderService.createOrder).toHaveBeenCalledOnce();
    expect(paymentService.initialize).not.toHaveBeenCalled();
  });

  it("confirms the cart with the backend before creating the order", async () => {
    renderCheckout();

    await userEvent.click(
      await screen.findByRole("button", { name: "Place Order" })
    );

    await waitFor(() =>
      expect(orderService.createOrder).toHaveBeenCalled()
    );

    const sync = vi.mocked(cartService.syncCart).mock;
    expect(sync.calls.at(-1)![0]).toEqual([
      { product_id: 3, quantity: 3 },
    ]);
    expect(sync.invocationCallOrder.at(-1)!).toBeLessThan(
      vi.mocked(orderService.createOrder).mock.invocationCallOrder[0]
    );
  });

  it("stays on checkout and reports an order that could not be created", async () => {
    vi.mocked(orderService.createOrder).mockRejectedValue(
      new Error("Not enough stock.")
    );

    renderCheckout();

    await userEvent.click(
      await screen.findByRole("button", { name: "Place Order" })
    );

    expect(await screen.findByText("Not enough stock.")).toBeInTheDocument();
    expect(screen.queryByText("Payment page")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Place Order" })
    ).toBeEnabled();
  });

  it("does not let an unverified customer place an order", async () => {
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: true,
      user: { id: 1, email: "ada@example.com", emailVerified: false },
    } as unknown as ReturnType<typeof useAuth>);

    renderCheckout();

    const button = await screen.findByRole("button", { name: "Place Order" });

    expect(button).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Verify your email address"
    );
    expect(screen.getByRole("alert")).toHaveTextContent("ada@example.com");

    await userEvent.click(button);

    expect(orderService.createOrder).not.toHaveBeenCalled();
  });

  it("lets a verified customer through", async () => {
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: true,
      user: { id: 1, email: "ada@example.com", emailVerified: true },
    } as unknown as ReturnType<typeof useAuth>);

    renderCheckout();

    expect(
      await screen.findByRole("button", { name: "Place Order" })
    ).toBeEnabled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
