import { useState } from "react";

import Button from "../ui/Button";

import { useAuth } from "../../context/AuthContext";
import { authService } from "../../services/authService";

type Status =
  | { kind: "idle" }
  | { kind: "working" }
  | { kind: "sent" }
  | { kind: "error"; message: string };

/**
 * Tells a signed-in customer their address is not verified
 * yet, and lets them ask for another link or check again
 * after verifying on another device.
 *
 * Shown on every storefront page until verified, because the
 * customer who registers and carries on browsing is exactly
 * the one who meets a refusal at checkout.
 */
export default function VerifyEmailBanner() {
  const { user, refreshUser } = useAuth();

  const [status, setStatus] = useState<Status>({
    kind: "idle",
  });

  // Only an explicit "not verified". An unknown state (an
  // older API) never nags.
  if (!user || user.emailVerified !== false) {
    return null;
  }

  async function resend() {
    if (!user || status.kind === "working") return;

    setStatus({ kind: "working" });

    try {
      await authService.resendVerification(user.email);

      setStatus({ kind: "sent" });
    } catch (caught) {
      setStatus({
        kind: "error",
        message:
          caught instanceof Error
            ? caught.message
            : "We could not send the email.",
      });
    }
  }

  return (
    <div
      role="status"
      className="bg-blue-50 px-4 py-3 text-sm text-blue-950"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-2 text-center">

        <p>
          <strong>Verify your email to place orders.</strong>{" "}
          We sent a link to {user.email}.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2">

          <Button
            size="sm"
            variant="outline"
            onClick={() => void resend()}
            disabled={status.kind === "working"}
          >
            Resend email
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => void refreshUser()}
          >
            I have verified
          </Button>

        </div>

        {status.kind === "sent" && (
          <p className="w-full font-medium text-green-800">
            If a new link was due, it is on its way. Check
            your inbox and spam folder.
          </p>
        )}

        {status.kind === "error" && (
          <p
            role="alert"
            className="w-full font-medium text-red-700"
          >
            {status.message}
          </p>
        )}

      </div>
    </div>
  );
}
