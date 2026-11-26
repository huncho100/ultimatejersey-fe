import { renderHook, act } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useProductActions } from "./useProductActions";
import { useCart } from "../context/CartContext";
import { useWishlist } from "../context/WishlistContext";

import type { CartItem } from "../types/cart";

const toast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  dismiss: vi.fn(),
}));

vi.mock("../components/ui/Toast", () => ({
  useToast: () => toast,
}));

vi.mock("../context/CartContext", () => ({
  useCart: vi.fn(),
}));

vi.mock("../context/WishlistContext", () => ({
  useWishlist: vi.fn(),
}));

const line: CartItem = {
  id: 5,
  name: "Arsenal Home",
  sport: "Football",
  category: "Jerseys",
  price: 100,
  rating: 0,
  inStock: true,
  quantity: 3,
};

const removeFromCart = vi.fn();
const saveToWishlist = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();

  vi.mocked(useCart).mockReturnValue({
    addToCart: vi.fn(),
    removeFromCart,
  } as unknown as ReturnType<typeof useCart>);

  vi.mocked(useWishlist).mockReturnValue({
    toggleWishlist: vi.fn(),
    removeFromWishlist: vi.fn(),
    saveToWishlist,
  } as unknown as ReturnType<typeof useWishlist>);
});

describe("moveCartItemToWishlist", () => {
  it("saves the product without its quantity, then drops the cart line", async () => {
    saveToWishlist.mockResolvedValue({ status: "added" });

    const { result } = renderHook(() => useProductActions());

    let moved = false;
    await act(async () => {
      moved = await result.current.moveCartItemToWishlist(line);
    });

    expect(moved).toBe(true);
    expect(saveToWishlist).toHaveBeenCalledOnce();
    expect(saveToWishlist.mock.calls[0][0]).not.toHaveProperty("quantity");
    expect(saveToWishlist.mock.calls[0][0]).toMatchObject({
      id: 5,
      name: "Arsenal Home",
    });
    expect(removeFromCart).toHaveBeenCalledWith(5);
    expect(toast.success).toHaveBeenCalledWith(
      "Arsenal Home moved to your wishlist.",
      { key: "wishlist:5" }
    );
  });

  it("keeps the cart line when the product could not be saved", async () => {
    saveToWishlist.mockResolvedValue({
      status: "failed",
      message: "Your wishlist is full.",
    });

    const { result } = renderHook(() => useProductActions());

    let moved = true;
    await act(async () => {
      moved = await result.current.moveCartItemToWishlist(line);
    });

    expect(moved).toBe(false);
    expect(removeFromCart).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(
      "Your wishlist is full.",
      { key: "wishlist:5" }
    );
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("does not remove the cart line before the save has finished", async () => {
    let finish!: (value: { status: "added" }) => void;
    saveToWishlist.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      })
    );

    const { result } = renderHook(() => useProductActions());

    let pending!: Promise<boolean>;
    act(() => {
      pending = result.current.moveCartItemToWishlist(line);
    });

    expect(removeFromCart).not.toHaveBeenCalled();

    await act(async () => {
      finish({ status: "added" });
      await pending;
    });

    expect(removeFromCart).toHaveBeenCalledWith(5);
  });

  it("says so when the product was already in the wishlist", async () => {
    saveToWishlist.mockResolvedValue({ status: "unchanged" });

    const { result } = renderHook(() => useProductActions());

    await act(async () => {
      await result.current.moveCartItemToWishlist(line);
    });

    expect(removeFromCart).toHaveBeenCalledWith(5);
    expect(toast.success).toHaveBeenCalledWith(
      expect.stringContaining("already in your wishlist"),
      { key: "wishlist:5" }
    );
  });
});
