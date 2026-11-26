import { authenticatedRequest } from "./api";
import { toProduct, type ApiProduct } from "./productServices";

import type { Product } from "../types/product";

/**
 * ===========================================
 * Wishlist Service
 * ===========================================
 *
 * A signed-in customer's saved products. Every call
 * is idempotent on the backend, so repeating one
 * after a dropped connection is harmless.
 */

export const wishlistService = {
  async list(): Promise<Product[]> {
    const data =
      await authenticatedRequest<ApiProduct[]>(
        "/wishlist"
      );

    return data.map(toProduct);
  },

  /**
   * Save the products collected before sign-in and
   * read back the resulting wishlist.
   */
  async merge(productIds: number[]): Promise<Product[]> {
    const data =
      await authenticatedRequest<ApiProduct[]>(
        "/wishlist/merge",
        {
          method: "POST",
          body: JSON.stringify({
            product_ids: productIds,
          }),
        }
      );

    return data.map(toProduct);
  },

  save(productId: number) {
    return authenticatedRequest<void>(
      `/wishlist/${productId}`,
      { method: "PUT" }
    );
  },

  remove(productId: number) {
    return authenticatedRequest<void>(
      `/wishlist/${productId}`,
      { method: "DELETE" }
    );
  },
};
