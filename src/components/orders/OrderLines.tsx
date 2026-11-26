import { formatNaira, parseDecimal } from "../../utils/currency";

import type { OrderTracking } from "../../types/order";

/**
 * The lines and total of an order, as the backend priced
 * them when it was placed.
 */
export default function OrderLines({
  tracking,
}: {
  tracking: OrderTracking;
}) {
  return (
    <div>

      <div className="divide-y divide-slate-200">

        {tracking.items.map((item) => (
          <div
            key={item.product_id}
            className="flex flex-wrap items-center justify-between gap-2 py-3"
          >

            <div className="min-w-0">

              <p className="truncate font-medium text-slate-900">
                {item.product_name ??
                  `Product #${item.product_id}`}
              </p>

              <p className="mt-1 text-sm text-slate-500">
                {item.quantity} ×{" "}
                {formatNaira(parseDecimal(item.unit_price))}
              </p>

            </div>

            <p className="font-semibold text-slate-900">
              {formatNaira(parseDecimal(item.subtotal))}
            </p>

          </div>
        ))}

      </div>

      <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-4">

        <span className="font-semibold text-slate-600">
          Total
        </span>

        <span className="text-xl font-bold text-slate-900">
          {formatNaira(parseDecimal(tracking.total_amount))}
        </span>

      </div>

    </div>
  );
}
