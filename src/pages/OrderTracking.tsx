import { Link, useParams } from "react-router-dom";

import Container from "../components/ui/Container";
import SectionTitle from "../components/ui/SectionTitle";
import Button from "../components/ui/Button";
import OrderLines from "../components/orders/OrderLines";
import OrderState from "../components/orders/OrderState";
import OrderTimeline from "../components/orders/OrderTimeline";

import { useOrderTracking } from "../hooks/useOrderTracking";

import {
  buildTimeline,
  STATUS_LABELS,
  STATUS_STYLES,
} from "../utils/orderStatus";

/**
 * ===========================================
 * Order Tracking
 * ===========================================
 *
 * Where one of the customer's orders has got to, read from
 * GET /orders/{id}/tracking. Only the customer's own orders
 * can be opened; anything else shows "not found".
 */
export default function OrderTracking() {
  const { id } = useParams();

  const {
    orderId,
    tracking,
    loading,
    error,
    notFound,
    signedOut,
    reload,
  } = useOrderTracking(id);

  const state = (
    <OrderState
      title="Track Order"
      signedOut={signedOut}
      loading={loading}
      error={error}
      notFound={notFound}
      onRetry={() => void reload()}
    />
  );

  if (!tracking) {
    return state;
  }

  const steps = buildTimeline(
    tracking.status,
    tracking.events
  );

  return (
    <section className="min-h-screen bg-slate-50 py-16">
      <Container>

        <SectionTitle
          title={`Order #${orderId}`}
          subtitle="Follow your order from payment to delivery."
          align="left"
        />

        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_1fr]">

          {/* Progress */}

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

            <div className="flex flex-wrap items-center justify-between gap-3">

              <h2 className="text-2xl font-bold text-slate-900">
                Progress
              </h2>

              <span
                className={`
                  rounded-full
                  px-3
                  py-1
                  text-sm
                  font-semibold

                  ${
                    STATUS_STYLES[tracking.status] ??
                    "bg-slate-100 text-slate-600"
                  }
                `}
              >
                {STATUS_LABELS[tracking.status] ??
                  tracking.status}
              </span>

            </div>

            <div className="mt-6">
              <OrderTimeline steps={steps} />
            </div>

          </div>

          {/* Items */}

          <div className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

            <h2 className="text-2xl font-bold text-slate-900">
              Your Order
            </h2>

            <div className="mt-4">
              <OrderLines tracking={tracking} />
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-3">

              {tracking.can_pay && (
                <Link to={`/orders/${tracking.id}/pay`}>
                  <Button>Pay now</Button>
                </Link>
              )}

              <Link to="/orders">
                <Button variant="outline">
                  All my orders
                </Button>
              </Link>

            </div>

          </div>

        </div>

      </Container>
    </section>
  );
}
