import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useAuth } from "./AuthContext";
import { WishlistProvider, useWishlist } from "./WishlistContext";
import { wishlistService } from "../services/wishlistService";

import type { Product } from "../types/product";

const toast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  dismiss: vi.fn(),
}));

vi.mock("../components/ui/Toast", () => ({
  useToast: () => toast,
}));

vi.mock("./AuthContext", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../services/wishlistService", () => ({
  wishlistService: {
    list: vi.fn(),
    merge: vi.fn(),
    save: vi.fn(),
    remove: vi.fn(),
  },
}));

function product(id: number): Product {
  return {
    id,
    name: `Jersey ${id}`,
    sport: "Football",
    category: "Jerseys",
    price: 100,
    rating: 0,
    inStock: true,
  };
}

const [a, b, c] = [product(1), product(2), product(3)];

let wishlist: ReturnType<typeof useWishlist>;

function Probe() {
  wishlist = useWishlist();

  return null;
}

function signedOut() {
  vi.mocked(useAuth).mockReturnValue({
    user: null,
    loading: false,
  } as unknown as ReturnType<typeof useAuth>);
}

function signedIn(id = 7) {
  vi.mocked(useAuth).mockReturnValue({
    user: { id },
    loading: false,
  } as unknown as ReturnType<typeof useAuth>);
}

function mount() {
  return render(
    <WishlistProvider>
      <Probe />
    </WishlistProvider>
  );
}

function ids() {
  return wishlist.wishlistItems.map((item) => item.id);
}

beforeEach(() => {
  vi.clearAllMocks();

  vi.mocked(wishlistService.list).mockResolvedValue([]);
  vi.mocked(wishlistService.merge).mockResolvedValue([]);
  vi.mocked(wishlistService.save).mockResolvedValue(undefined);
  vi.mocked(wishlistService.remove).mockResolvedValue(undefined);
});

describe("wishlist for a visitor", () => {
  it("keeps products in memory without calling the backend", async () => {
    signedOut();
    mount();

    await waitFor(() => expect(wishlist.hydrated).toBe(true));

    await act(async () => {
      expect(wishlist.addToWishlist(a)).toEqual({ status: "added" });
      expect(wishlist.addToWishlist(a)).toEqual({ status: "unchanged" });
    });

    expect(ids()).toEqual([1]);

    await act(async () => {
      expect(wishlist.removeFromWishlist(1)).toEqual({ status: "removed" });
      expect(wishlist.removeFromWishlist(1)).toEqual({ status: "unchanged" });
    });

    expect(ids()).toEqual([]);
    expect(wishlistService.list).not.toHaveBeenCalled();
    expect(wishlistService.save).not.toHaveBeenCalled();
    expect(wishlistService.remove).not.toHaveBeenCalled();
  });
});

describe("wishlist for a signed-in customer", () => {
  it("is not reported empty until the saved list has been read", async () => {
    signedIn();

    let release!: (items: Product[]) => void;
    vi.mocked(wishlistService.list).mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      })
    );

    mount();

    expect(wishlist.hydrated).toBe(false);

    await act(async () => release([a, b]));

    await waitFor(() => expect(wishlist.hydrated).toBe(true));
    expect(ids()).toEqual([1, 2]);
    expect(wishlist.error).toBeNull();
  });

  it("writes saves and removals to the backend in order", async () => {
    signedIn();
    const order: string[] = [];
    vi.mocked(wishlistService.save).mockImplementation(async (id) => {
      order.push(`save:${id}`);
    });
    vi.mocked(wishlistService.remove).mockImplementation(async (id) => {
      order.push(`remove:${id}`);
    });
    mount();
    await waitFor(() => expect(wishlist.hydrated).toBe(true));

    await act(async () => {
      wishlist.addToWishlist(a);
      wishlist.removeFromWishlist(1);
      wishlist.addToWishlist(b);
    });

    await waitFor(() => expect(order).toHaveLength(3));

    expect(order).toEqual(["save:1", "remove:1", "save:2"]);
    expect(ids()).toEqual([2]);
  });

  it("undoes a save the backend refuses and says so", async () => {
    signedIn();
    vi.mocked(wishlistService.save).mockRejectedValue(
      new Error("Your wishlist is full.")
    );
    mount();
    await waitFor(() => expect(wishlist.hydrated).toBe(true));

    await act(async () => {
      wishlist.addToWishlist(a);
    });

    await waitFor(() => expect(ids()).toEqual([]));
    expect(toast.error).toHaveBeenCalledWith(
      "Your wishlist is full.",
      { key: "wishlist:sync" }
    );
  });

  it("puts back a product whose removal the backend refuses", async () => {
    signedIn();
    vi.mocked(wishlistService.list).mockResolvedValue([a, b]);
    vi.mocked(wishlistService.remove).mockRejectedValue(
      new Error("Network down")
    );
    mount();
    await waitFor(() => expect(ids()).toEqual([1, 2]));

    await act(async () => {
      wishlist.removeFromWishlist(1);
    });

    await waitFor(() => expect(ids().sort()).toEqual([1, 2]));
    expect(toast.error).toHaveBeenCalled();
  });

  it("only confirms a save once the backend has kept it", async () => {
    signedIn();
    mount();
    await waitFor(() => expect(wishlist.hydrated).toBe(true));

    let outcome;
    await act(async () => {
      outcome = await wishlist.saveToWishlist(a);
    });

    expect(outcome).toEqual({ status: "added" });
    expect(wishlistService.save).toHaveBeenCalledWith(1);

    vi.mocked(wishlistService.save).mockRejectedValue(new Error("no"));

    await act(async () => {
      outcome = await wishlist.saveToWishlist(b);
    });

    expect(outcome).toMatchObject({ status: "failed" });
    expect(ids()).toEqual([1]);
  });

  it("reports an already-saved product as unchanged, not failed", async () => {
    signedIn();
    vi.mocked(wishlistService.list).mockResolvedValue([a]);
    mount();
    await waitFor(() => expect(ids()).toEqual([1]));

    let outcome;
    await act(async () => {
      outcome = await wishlist.saveToWishlist(a);
    });

    expect(outcome).toEqual({ status: "unchanged" });
    expect(wishlistService.save).not.toHaveBeenCalled();
  });

  it("keeps a product saved while the list was still loading", async () => {
    signedIn();

    let release!: (items: Product[]) => void;
    vi.mocked(wishlistService.list)
      .mockReturnValueOnce(
        new Promise((resolve) => {
          release = resolve;
        })
      )
      .mockResolvedValue([a]);

    mount();

    await act(async () => {
      wishlist.addToWishlist(a);
    });

    // The first read predates the save and does not contain it.
    await act(async () => release([]));

    await waitFor(() => expect(wishlist.hydrated).toBe(true));
    expect(ids()).toEqual([1]);
  });

  it("shows an error and keeps what is on screen when the list cannot be read", async () => {
    signedIn();
    vi.mocked(wishlistService.list).mockRejectedValue(
      new Error("Invalid or expired token.")
    );

    mount();

    await waitFor(() => expect(wishlist.hydrated).toBe(true));

    expect(wishlist.error).toBe("Invalid or expired token.");
    expect(toast.error).not.toHaveBeenCalled();
  });
});

describe("signing in and out", () => {
  it("merges what a visitor saved into the account", async () => {
    signedOut();
    const view = mount();
    await waitFor(() => expect(wishlist.hydrated).toBe(true));

    await act(async () => {
      wishlist.addToWishlist(b);
      wishlist.addToWishlist(c);
    });

    vi.mocked(wishlistService.merge).mockResolvedValue([a, b, c]);
    signedIn();

    await act(async () => {
      view.rerender(
        <WishlistProvider>
          <Probe />
        </WishlistProvider>
      );
    });

    await waitFor(() => expect(ids()).toEqual([1, 2, 3]));
    expect(wishlistService.merge).toHaveBeenCalledWith([2, 3]);
    expect(wishlistService.list).not.toHaveBeenCalled();
  });

  it("empties the list on sign-out so the next visitor does not inherit it", async () => {
    signedIn();
    vi.mocked(wishlistService.list).mockResolvedValue([a, b]);
    const view = mount();
    await waitFor(() => expect(ids()).toEqual([1, 2]));

    signedOut();

    await act(async () => {
      view.rerender(
        <WishlistProvider>
          <Probe />
        </WishlistProvider>
      );
    });

    expect(ids()).toEqual([]);
    expect(wishlist.totalWishlistItems).toBe(0);
  });

  it("never shows one account's list to another", async () => {
    signedIn(7);
    vi.mocked(wishlistService.list).mockResolvedValue([a]);
    const view = mount();
    await waitFor(() => expect(ids()).toEqual([1]));

    let release!: (items: Product[]) => void;
    vi.mocked(wishlistService.list).mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      })
    );
    signedIn(8);

    await act(async () => {
      view.rerender(
        <WishlistProvider>
          <Probe />
        </WishlistProvider>
      );
    });

    expect(ids()).toEqual([]);
    expect(wishlistService.merge).not.toHaveBeenCalled();

    await act(async () => release([c]));

    await waitFor(() => expect(ids()).toEqual([3]));
  });
});
