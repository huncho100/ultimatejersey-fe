import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "./AuthContext";
import { useToast } from "../components/ui/Toast";
import { wishlistService } from "../services/wishlistService";

import type { Product } from "../types/product";

/**
 * ===========================================
 * Outcomes
 * ===========================================
 *
 * What a wishlist change actually did, so that a
 * caller can confirm it to the customer without
 * having to work out for itself whether anything
 * moved.
 *
 * "unchanged" covers saving something already saved
 * and removing something that is not there. Neither
 * is an error, and neither is worth announcing.
 */
export type WishlistOutcome =
  | { status: "added" }
  | { status: "removed" }
  | { status: "unchanged" };

/**
 * The result of saving a product when the caller
 * needs to know it was kept before it lets go of
 * something else -- moving a cart line, for one.
 */
export type WishlistSaveOutcome =
  | { status: "added" }
  | { status: "unchanged" }
  | { status: "failed"; message: string };

/**
 * ===========================================
 * Context
 * ===========================================
 *
 * A signed-in customer's wishlist lives on the
 * backend, so it survives a refresh and follows them
 * between devices. Changes show immediately and are
 * written in the background, one at a time and in
 * the order they were made; a change the backend
 * refuses is undone on screen and reported.
 *
 * A visitor who is not signed in has an in-memory
 * list for the current page session only. On
 * sign-in those products are merged into the
 * account's wishlist. On sign-out the list is
 * emptied so the next visitor does not inherit it.
 */

interface WishlistContextType {
  wishlistItems: Product[];

  addToWishlist: (
    product: Product
  ) => WishlistOutcome;

  /**
   * Like addToWishlist, but resolves only once the
   * product is kept -- on the backend too, for a
   * signed-in customer.
   */
  saveToWishlist: (
    product: Product
  ) => Promise<WishlistSaveOutcome>;

  removeFromWishlist: (
    id: number
  ) => WishlistOutcome;

  toggleWishlist: (
    product: Product
  ) => WishlistOutcome;

  isInWishlist: (id: number) => boolean;

  clearWishlist: () => void;

  totalWishlistItems: number;

  /**
   * False until the saved wishlist has been read, so
   * a page does not report an empty list to a
   * customer who has one.
   */
  hydrated: boolean;

  /** Set when the saved wishlist could not be read. */
  error: string | null;
}

const WishlistContext =
  createContext<WishlistContextType | null>(null);

interface WishlistProviderProps {
  children: ReactNode;
}

function messageFor(
  caught: unknown,
  fallback: string
): string {
  return caught instanceof Error && caught.message
    ? caught.message
    : fallback;
}

export function WishlistProvider({
  children,
}: WishlistProviderProps) {
  const { user, loading: authLoading } = useAuth();

  const toast = useToast();

  const userId = user?.id ?? null;

  const [wishlistItems, setWishlistItems] =
    useState<Product[]>([]);

  const [hydrated, setHydrated] = useState(false);

  const [error, setError] = useState<string | null>(
    null
  );

  /**
   * The committed list, readable synchronously.
   *
   * These functions report what they did as they
   * return, so they cannot read the list out of a
   * render that a click earlier in the same tick has
   * already made stale -- two fast clicks on the
   * heart would both see "not saved" and both claim
   * to have saved it.
   */
  const itemsRef = useRef<Product[]>([]);

  /** Whose list this is. null is a visitor. */
  const ownerRef = useRef<number | null>(null);

  /** "Latest wins" for reads of the saved list. */
  const restoreToken = useRef(0);

  /** Backend writes queued or running. */
  const pending = useRef(0);

  /**
   * Backend calls run one at a time. A save and a
   * remove in flight together can land in the
   * opposite order to the clicks that caused them.
   */
  const syncChain = useRef<Promise<void>>(
    Promise.resolve()
  );

  const apply = useCallback((items: Product[]) => {
    itemsRef.current = items;

    setWishlistItems(items);
  }, []);

  const enqueue = useCallback(
    (run: () => Promise<void>): Promise<void> => {
      const result = syncChain.current.then(run);

      // The chain carries ordering, not results, so
      // one failure cannot stop the calls behind it.
      syncChain.current = result.then(
        () => undefined,
        () => undefined
      );

      return result;
    },
    []
  );

  /**
   * Run one backend write. Resolves true when the
   * backend kept it; when it did not, undoes the
   * change on screen and says so.
   */
  const mutate = useCallback(
    (
      owner: number,
      write: () => Promise<void>,
      undo: () => void
    ): Promise<boolean> => {
      pending.current += 1;

      let kept = false;

      return enqueue(async () => {
        try {
          await write();

          kept = true;
        } catch (caught) {
          if (ownerRef.current === owner) {
            undo();

            toast.error(
              messageFor(
                caught,
                "Unable to update your wishlist."
              ),
              { key: "wishlist:sync" }
            );
          }
        } finally {
          pending.current -= 1;
        }
      }).then(() => kept);
    },
    [enqueue, toast]
  );

  /**
   * ------------------------------------------
   * Restore On Load And On Sign-In
   * ------------------------------------------
   */

  useEffect(() => {
    // The user is not known yet, so neither is whose
    // wishlist to show.
    if (authLoading) return;

    const token = ++restoreToken.current;

    const previousOwner = ownerRef.current;

    // --------------------------------------
    // Signed Out
    // --------------------------------------

    if (userId === null) {
      ownerRef.current = null;

      // An account's list is not the next visitor's
      // to inherit.
      if (previousOwner !== null) {
        apply([]);
      }

      setError(null);
      setHydrated(true);
      return;
    }

    // --------------------------------------
    // Signed In
    // --------------------------------------

    // Only what a visitor saved is merged in. A
    // different account's list is dropped first.
    const guestIds =
      previousOwner === null
        ? itemsRef.current.map((item) => item.id)
        : [];

    if (
      previousOwner !== null &&
      previousOwner !== userId
    ) {
      apply([]);
    }

    ownerRef.current = userId;

    setHydrated(false);

    const read = async (
      ids: number[]
    ): Promise<void> => {
      try {
        const saved =
          ids.length > 0
            ? await wishlistService.merge(ids)
            : await wishlistService.list();

        if (token !== restoreToken.current) return;

        // Changes made while this read was queued
        // run after it and are not in the answer.
        // Read again once they have settled rather
        // than putting the list back as it was.
        if (pending.current > 0) {
          void enqueue(() => read([]));
          return;
        }

        apply(saved);
        setError(null);
      } catch (caught) {
        if (token !== restoreToken.current) return;

        // Keep showing what is already on screen.
        setError(
          messageFor(
            caught,
            "Unable to load your saved wishlist."
          )
        );
      }

      setHydrated(true);
    };

    void enqueue(() => read(guestIds));
  }, [authLoading, userId, apply, enqueue]);

  /**
   * ------------------------------------------
   * Add
   * ------------------------------------------
   */

  const add = useCallback(
    (
      product: Product
    ): {
      outcome: WishlistOutcome;
      kept: Promise<boolean>;
    } => {
      const current = itemsRef.current;

      const owner = ownerRef.current;

      if (
        current.some(
          (item) => item.id === product.id
        )
      ) {
        return {
          outcome: { status: "unchanged" },
          // An earlier save of this product may
          // still be on its way to the backend.
          kept:
            owner === null
              ? Promise.resolve(true)
              : syncChain.current.then(() =>
                  itemsRef.current.some(
                    (item) => item.id === product.id
                  )
                ),
        };
      }

      apply([...current, product]);

      return {
        outcome: { status: "added" },
        kept:
          owner === null
            ? Promise.resolve(true)
            : mutate(
                owner,
                () => wishlistService.save(product.id),
                () =>
                  apply(
                    itemsRef.current.filter(
                      (item) => item.id !== product.id
                    )
                  )
              ),
      };
    },
    [apply, mutate]
  );

  const addToWishlist = useCallback(
    (product: Product): WishlistOutcome => {
      const { outcome, kept } = add(product);

      // Failure is reported by mutate itself.
      void kept;

      return outcome;
    },
    [add]
  );

  const saveToWishlist = useCallback(
    async (
      product: Product
    ): Promise<WishlistSaveOutcome> => {
      const { outcome, kept } = add(product);

      if (await kept) {
        return outcome.status === "added"
          ? { status: "added" }
          : { status: "unchanged" };
      }

      return {
        status: "failed",
        message:
          "Unable to save this product to your wishlist.",
      };
    },
    [add]
  );

  /**
   * ------------------------------------------
   * Remove
   * ------------------------------------------
   */

  const removeFromWishlist = useCallback(
    (id: number): WishlistOutcome => {
      const current = itemsRef.current;

      const removed = current.find(
        (item) => item.id === id
      );

      if (removed === undefined) {
        return { status: "unchanged" };
      }

      apply(current.filter((item) => item.id !== id));

      const owner = ownerRef.current;

      if (owner !== null) {
        void mutate(
          owner,
          () => wishlistService.remove(id),
          () => {
            if (
              !itemsRef.current.some(
                (item) => item.id === id
              )
            ) {
              apply([...itemsRef.current, removed]);
            }
          }
        );
      }

      return { status: "removed" };
    },
    [apply, mutate]
  );

  const toggleWishlist = useCallback(
    (product: Product): WishlistOutcome =>
      itemsRef.current.some(
        (item) => item.id === product.id
      )
        ? removeFromWishlist(product.id)
        : addToWishlist(product),
    [addToWishlist, removeFromWishlist]
  );

  const isInWishlist = useCallback(
    (id: number) =>
      wishlistItems.some((item) => item.id === id),
    [wishlistItems]
  );

  const clearWishlist = useCallback(() => {
    for (const item of [...itemsRef.current]) {
      removeFromWishlist(item.id);
    }
  }, [removeFromWishlist]);

  const totalWishlistItems = wishlistItems.length;

  const value = useMemo<WishlistContextType>(
    () => ({
      wishlistItems,
      addToWishlist,
      saveToWishlist,
      removeFromWishlist,
      toggleWishlist,
      isInWishlist,
      clearWishlist,
      totalWishlistItems,
      hydrated,
      error,
    }),
    [
      wishlistItems,
      addToWishlist,
      saveToWishlist,
      removeFromWishlist,
      toggleWishlist,
      isInWishlist,
      clearWishlist,
      totalWishlistItems,
      hydrated,
      error,
    ]
  );

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const context = useContext(WishlistContext);

  if (!context) {
    throw new Error(
      "useWishlist must be used inside WishlistProvider"
    );
  }

  return context;
}
