import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import CartItem from "./CartItem";

import type { CartItem as CartLine } from "../../types/cart";

const line: CartLine = {
  id: 5,
  name: "Arsenal Home",
  sport: "Football",
  category: "Jerseys",
  price: 100,
  rating: 0,
  inStock: true,
  quantity: 2,
};

function renderItem(
  props: Partial<Parameters<typeof CartItem>[0]> = {}
) {
  return render(
    <CartItem
      item={line}
      onIncrease={() => undefined}
      onDecrease={() => undefined}
      onRemove={() => undefined}
      {...props}
    />
  );
}

describe("CartItem wishlist action", () => {
  it("offers moving to the wishlist beside Remove", () => {
    const onMove = vi.fn();
    const onRemove = vi.fn();

    renderItem({ onMoveToWishlist: onMove, onRemove });

    fireEvent.click(
      screen.getByRole("button", {
        name: "Move Arsenal Home to wishlist",
      })
    );

    expect(onMove).toHaveBeenCalledOnce();
    expect(onRemove).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Remove" })
    ).toBeInTheDocument();
  });

  it("is disabled while a move is in progress", () => {
    renderItem({ onMoveToWishlist: vi.fn(), moving: true });

    expect(
      screen.getByRole("button", {
        name: "Move Arsenal Home to wishlist",
      })
    ).toBeDisabled();
  });

  it("is not shown where no wishlist action is supplied", () => {
    renderItem();

    expect(
      screen.queryByRole("button", { name: /wishlist/i })
    ).not.toBeInTheDocument();
  });
});
