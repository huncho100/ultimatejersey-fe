import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import VerifyEmailBanner from "./VerifyEmailBanner";
import { useAuth } from "../../context/AuthContext";
import { authService } from "../../services/authService";

vi.mock("../../context/AuthContext", () => ({ useAuth: vi.fn() }));

vi.mock("../../services/authService", () => ({
  authService: { resendVerification: vi.fn() },
}));

const refreshUser = vi.fn();

function signedIn(emailVerified: boolean | undefined) {
  vi.mocked(useAuth).mockReturnValue({
    user: {
      id: 7,
      firstName: "Ada",
      lastName: "Obi",
      email: "ada@example.com",
      emailVerified,
    },
    refreshUser,
  } as unknown as ReturnType<typeof useAuth>);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("verification banner", () => {
  it("asks an unverified customer to verify, naming the address", () => {
    signedIn(false);

    render(<VerifyEmailBanner />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Verify your email to place orders."
    );
    expect(screen.getByRole("status")).toHaveTextContent("ada@example.com");
  });

  it.each([true, undefined])("is not shown when verified or unknown (%s)", (state) => {
    signedIn(state);

    const { container } = render(<VerifyEmailBanner />);

    expect(container).toBeEmptyDOMElement();
  });

  it("is not shown to a visitor", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      refreshUser,
    } as unknown as ReturnType<typeof useAuth>);

    const { container } = render(<VerifyEmailBanner />);

    expect(container).toBeEmptyDOMElement();
  });

  it("resends to the signed-in address and gives a non-committal answer", async () => {
    signedIn(false);
    vi.mocked(authService.resendVerification).mockResolvedValue({
      message: "ok",
    });

    render(<VerifyEmailBanner />);

    await userEvent.click(
      screen.getByRole("button", { name: "Resend email" })
    );

    expect(authService.resendVerification).toHaveBeenCalledWith(
      "ada@example.com"
    );
    expect(await screen.findByText(/If a new link was due/)).toBeInTheDocument();
  });

  it("shows a failure to send", async () => {
    signedIn(false);
    vi.mocked(authService.resendVerification).mockRejectedValue(
      new Error("Network down")
    );

    render(<VerifyEmailBanner />);

    await userEvent.click(
      screen.getByRole("button", { name: "Resend email" })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Network down");
  });

  it("lets the customer check again after verifying on another device", async () => {
    signedIn(false);

    render(<VerifyEmailBanner />);

    await userEvent.click(
      screen.getByRole("button", { name: "I have verified" })
    );

    expect(refreshUser).toHaveBeenCalledOnce();
  });
});
