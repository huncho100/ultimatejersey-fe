import { useCallback, useEffect, useState } from "react";

import { useAuth } from "../context/AuthContext";
import { ApiRequestError } from "../services/api";
import { orderService } from "../services/orderService";

import type { OrderTracking } from "../types/order";

/**
 * Loads one of the signed-in customer's orders for the
 * tracking and payment pages.
 *
 * "Not found" covers an order that does not exist and one
 * that belongs to somebody else: the API answers both the
 * same way, and so does this.
 */
export function useOrderTracking(rawId: string | undefined) {
  const { isAuthenticated, loading: authLoading } = useAuth();

  const orderId = Number(rawId);

  const valid = Number.isInteger(orderId) && orderId > 0;

  const [tracking, setTracking] =
    useState<OrderTracking | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState<string | null>(null);

  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    if (!valid) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setNotFound(false);

    try {
      setTracking(await orderService.getTracking(orderId));
    } catch (caught) {
      setTracking(null);

      if (
        caught instanceof ApiRequestError &&
        caught.status === 404
      ) {
        setNotFound(true);
      } else {
        setError(
          caught instanceof Error
            ? caught.message
            : "Unable to load this order."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [orderId, valid]);

  useEffect(() => {
    // Who is asking is not known yet, and a signed-out
    // visitor must not have the request made for them.
    if (authLoading) return;

    if (!isAuthenticated) {
      setLoading(false);
      return;
    }

    void load();
  }, [authLoading, isAuthenticated, load]);

  return {
    orderId,
    tracking,
    loading: authLoading || loading,
    error,
    notFound,
    signedOut: !authLoading && !isAuthenticated,
    reload: load,
  };
}
