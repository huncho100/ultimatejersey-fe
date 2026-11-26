import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import AuthLayout from "../components/auth/AuthLayout";
import Button from "../components/ui/Button";

import { useAuth } from "../context/AuthContext";
import { authService } from "../services/authService";

type Phase =
  | "ready"
  | "working"
  | "verified"
  | "already"
  | "failed";

/**
 * ===========================================
 * Verify Email
 * ===========================================
 *
 * Where the link in the verification email lands.
 *
 * Nothing happens until the customer presses the button.
 * Some mail systems open every link in a message to scan
 * it; verifying on page load would let such a scanner use
 * the link up, and be handed the session it carries.
 *
 * When the link is used for the first time the server also
 * issues a session, so the customer is signed in whichever
 * device they opened the email on. A session is never
 * swapped for a different account's, and a link that was
 * already used signs nobody in.
 */
export default function VerifyEmail() {
  const [searchParams] = useSearchParams();

  const token = searchParams.get("token") ?? "";

  const { user, acceptSession } = useAuth();

  const [phase, setPhase] = useState<Phase>("ready");

  const [message, setMessage] = useState("");

  const [signedIn, setSignedIn] = useState(false);

  async function confirm() {
    if (phase === "working") return;

    setPhase("working");
    setMessage("");

    try {
      const result = await authService.verifyEmail(token);

      if (result.alreadyVerified || !result.session) {
        setPhase("already");
        return;
      }

      // Start the session unless this browser is signed in
      // as somebody else.
      if (!user || user.id === result.session.user.id) {
        acceptSession(result.session);
        setSignedIn(true);
      }

      setPhase("verified");
    } catch (caught) {
      setMessage(
        caught instanceof Error
          ? caught.message
          : "We could not verify your email."
      );
      setPhase("failed");
    }
  }

  const content = (() => {
    if (!token) {
      return (
        <div role="alert" className="space-y-4">
          <p className="text-slate-700">
            This verification link is incomplete. Open the
            link from your email again, or request a new
            one.
          </p>

          <Link to="/login">
            <Button>Go to Sign In</Button>
          </Link>
        </div>
      );
    }

    if (phase === "verified") {
      return (
        <div role="status" className="space-y-4">
          <p className="text-lg font-semibold text-green-700">
            Your email address is verified.
          </p>

          <p className="text-slate-600">
            {signedIn
              ? "You are signed in and can place orders."
              : "Sign in to continue."}
          </p>

          <Link to={signedIn ? "/" : "/login"}>
            <Button>
              {signedIn ? "Start Shopping" : "Sign In"}
            </Button>
          </Link>
        </div>
      );
    }

    if (phase === "already") {
      return (
        <div role="status" className="space-y-4">
          <p className="text-lg font-semibold text-slate-900">
            This email address is already verified.
          </p>

          <p className="text-slate-600">
            This link has been used, so it cannot sign you
            in. Sign in with your password.
          </p>

          <Link to="/login">
            <Button>Sign In</Button>
          </Link>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {phase === "failed" && (
          <p
            role="alert"
            className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {message} Sign in and use "Resend email" to get a
            new link.
          </p>
        )}

        <p className="text-slate-600">
          Press the button to confirm that this is your
          email address.
        </p>

        <Button
          onClick={() => void confirm()}
          disabled={phase === "working"}
        >
          {phase === "working"
            ? "Confirming..."
            : "Confirm my email"}
        </Button>
      </div>
    );
  })();

  return (
    <AuthLayout
      title="Verify Your Email"
      subtitle="One quick step before you can place an order."
    >
      {content}
    </AuthLayout>
  );
}
