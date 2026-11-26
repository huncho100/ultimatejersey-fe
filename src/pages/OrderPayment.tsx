import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import Container from "../components/ui/Container";
import SectionTitle from "../components/ui/SectionTitle";
import Button from "../components/ui/Button";
import OrderLines from "../components/orders/OrderLines";
import OrderState from "../components/orders/OrderState";

import { useOrderTracking } from "../hooks/useOrderTracking";
import { paymentService } from "../services/paymentService";

import { STATUS_LABELS } from "../utils/orderStatus";
import { rememberPendingPayment } from "../utils/pendingPayment";

/**
 * ===========================================
 * Payment
 * ===========================================
 *
 * The page between placing an order and Paystack: the
 * customer sees exactly what they are about to pay, then
 * is sent to Paystack's hosted checkout.
 *
 * Nothing the browser works out is sent as the amount.
 * The backend initialises Paystack from the order it
 * created, and settles it only after verifying with
 * Paystack, on the callback page or the webhook.
 *
 * Because the order already exists, a customer whose
 * payment failed or who closed the tab can come back here
 * from My Orders and try again.
 */
export default function OrderPayment() {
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

  const [paying, setPaying] = useState(false);

  const [payError, setPayError] = useState("");

  async function handlePay() {
    if (paying || !tracking) return;

    setPaying(true);
    setPayError("");

    try {
      const payment = await paymentService.initialize(
        tracking.id
      );

      rememberPendingPayment({
        reference: payment.reference,
        orderId: tracking.id,
      });

      window.location.assign(payment.authorization_url);
    } catch (caught) {
      setPayError(
        caught instanceof Error
          ? caught.message
          : "Unable to start your payment."
      );

      setPaying(false);
    }
  }

  const state = (
    <OrderState
      title="Payment"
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

  return (
    <section className="min-h-screen bg-slate-50 py-16">
      <Container>

        <SectionTitle
          title={`Pay for Order #${orderId}`}
          subtitle="Review your order, then continue to our secure payment provider."
          align="left"
        />

        <div className="mx-auto mt-10 max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

          <OrderLines tracking={tracking} />

          {tracking.can_pay ? (
            <>
              {tracking.status === "payment_failed" && (
                <p
                  role="status"
                  className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
                >
                  Your last payment attempt did not go
                  through. You have not been charged for
                  it. You can try again.
                </p>
              )}

              {payError && (
                <p
                  role="alert"
                  className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                  {payError}
                </p>
              )}

              <div className="mt-8">
                <Button
                  fullWidth
                  size="lg"
                  onClick={() => void handlePay()}
                  disabled={paying}
                >
                  {paying
                    ? "Opening Paystack..."
                    : "Pay with Paystack"}
                </Button>
              </div>

              <p className="mt-5 text-center text-sm text-slate-500">
                Payment is taken in Naira on Paystack's
                secure page. You will be brought back here
                afterwards.
              </p>
            </>
          ) : (
            <div className="mt-8 text-center">

              <p
                role="status"
                className="text-slate-700"
              >
                {tracking.status === "cancelled"
                  ? "This order has been cancelled and can no longer be paid for."
                  : `This order does not need payment. Its status is "${
                      STATUS_LABELS[tracking.status] ??
                      tracking.status
                    }".`}
              </p>

              <div className="mt-6">
                <Link to={`/orders/${tracking.id}`}>
                  <Button>Track Order</Button>
                </Link>
              </div>

            </div>
          )}

        </div>

        <div className="mt-6 text-center">
          <Link
            to="/orders"
            className="text-sm font-medium text-blue-600 hover:text-blue-700"
          >
            Back to my orders
          </Link>
        </div>

      </Container>
    </section>
  );
}
