import { Link } from "react-router-dom";

import Container from "../ui/Container";
import SectionTitle from "../ui/SectionTitle";
import Button from "../ui/Button";

interface OrderStateProps {
  title: string;
  signedOut: boolean;
  loading: boolean;
  error: string | null;
  notFound: boolean;
  onRetry: () => void;
}

/**
 * What an order page shows before it has an order to show:
 * signed out, loading, failed, or not found. Returns null
 * once the order is ready, so the caller can render it.
 */
export default function OrderState({
  title,
  signedOut,
  loading,
  error,
  notFound,
  onRetry,
}: OrderStateProps) {
  if (!signedOut && !loading && !error && !notFound) {
    return null;
  }

  return (
    <section className="min-h-screen bg-slate-50 py-16">
      <Container>

        <SectionTitle
          title={title}
          subtitle={
            signedOut
              ? "Sign in to see your order."
              : loading
                ? "Loading your order..."
                : ""
          }
          align="left"
        />

        <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">

          {signedOut && (
            <>
              <p className="text-slate-600">
                Your orders are kept with your account.
              </p>

              <div className="mt-6 flex justify-center gap-3">
                <Link to="/login">
                  <Button>Sign In</Button>
                </Link>

                <Link to="/register">
                  <Button variant="outline">
                    Create Account
                  </Button>
                </Link>
              </div>
            </>
          )}

          {!signedOut && loading && (
            <p role="status" className="text-slate-600">
              Loading your order...
            </p>
          )}

          {!signedOut && !loading && notFound && (
            <>
              <p role="alert" className="text-slate-700">
                We could not find that order on your
                account.
              </p>

              <div className="mt-6">
                <Link to="/orders">
                  <Button>View My Orders</Button>
                </Link>
              </div>
            </>
          )}

          {!signedOut && !loading && !notFound && error && (
            <>
              <p role="alert" className="text-red-700">
                {error}
              </p>

              <div className="mt-6">
                <Button onClick={onRetry}>Try Again</Button>
              </div>
            </>
          )}

        </div>

      </Container>
    </section>
  );
}
