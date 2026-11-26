import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import VerifyEmail from "./VerifyEmail";
import { useAuth } from "../context/AuthContext";
import { authService } from "../services/authService";

import type { SessionUser } from "../services/authService";

vi.mock("../context/AuthContext", () => ({ useAuth: vi.fn() }));

vi.mock("../services/authService", () => ({
  authService: { verifyEmail: vi.fn() },
}));

const acceptSession = vi.fn();

const customer: SessionUser = {
  id: 7,
  firstName: "Ada",
  lastName: "Obi",
  email: "ada@example.com",
  emailVerified: true,
};

function signedInAs(user: SessionUser | null) {
  vi.mocked(useAuth).mockReturnValue({
    user,
    acceptSession,
  } as unknown as ReturnType<typeof useAuth>);
}

function renderPage(search = "?token=abc.def") {
  return render(
    <MemoryRouter initialEntries={[`/verify-email${search}`]}>
      <VerifyEmail />
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  signedInAs(null);
});

describe("verify email page", () => {
  it("does nothing until the button is pressed", () => {
    renderPage();

    expect(
      screen.getByRole("button", { name: "Confirm my email" })
    ).toBeEnabled();
    expect(authService.verifyEmail).not.toHaveBeenCalled();
    expect(acceptSession).not.toHaveBeenCalled();
  });

  it("verifies with the token from the link and signs the customer in", async () => {
    vi.mocked(authService.verifyEmail).mockResolvedValue({
      alreadyVerified: false,
      session: { token: "issued", user: customer },
    });

    renderPage();

    await userEvent.click(
      screen.getByRole("button", { name: "Confirm my email" })
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Your email address is verified."
    );
    expect(authService.verifyEmail).toHaveBeenCalledWith("abc.def");
    expect(acceptSession).toHaveBeenCalledWith({
      token: "issued",
      user: customer,
    });
    expect(
      screen.getByRole("link", { name: "Start Shopping" })
    ).toHaveAttribute("href", "/");
  });

  it("does not replace another account's session", async () => {
    signedInAs({ ...customer, id: 99, email: "other@example.com" });
    vi.mocked(authService.verifyEmail).mockResolvedValue({
      alreadyVerified: false,
      session: { token: "issued", user: customer },
    });

    renderPage();

    await userEvent.click(
      screen.getByRole("button", { name: "Confirm my email" })
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Your email address is verified."
    );
    expect(acceptSession).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Sign In" })).toHaveAttribute(
      "href",
      "/login"
    );
  });

  it("refreshes the session of the same account that is already signed in", async () => {
    signedInAs({ ...customer, emailVerified: false });
    vi.mocked(authService.verifyEmail).mockResolvedValue({
      alreadyVerified: false,
      session: { token: "issued", user: customer },
    });

    renderPage();

    await userEvent.click(
      screen.getByRole("button", { name: "Confirm my email" })
    );

    await screen.findByRole("status");
    expect(acceptSession).toHaveBeenCalledOnce();
  });

  it("says a used link cannot sign anyone in", async () => {
    vi.mocked(authService.verifyEmail).mockResolvedValue({
      alreadyVerified: true,
      session: null,
    });

    renderPage();

    await userEvent.click(
      screen.getByRole("button", { name: "Confirm my email" })
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      "already verified"
    );
    expect(screen.getByRole("status")).toHaveTextContent("cannot sign you in");
    expect(acceptSession).not.toHaveBeenCalled();
  });

  it("explains a bad or expired link and points to resending", async () => {
    vi.mocked(authService.verifyEmail).mockRejectedValue(
      new Error("Invalid or expired verification link.")
    );

    renderPage();

    await userEvent.click(
      screen.getByRole("button", { name: "Confirm my email" })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid or expired verification link."
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Resend email");
    expect(acceptSession).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Confirm my email" })
    ).toBeEnabled();
  });

  it("cannot be submitted twice at once", async () => {
    let release!: (value: {
      alreadyVerified: boolean;
      session: null;
    }) => void;
    vi.mocked(authService.verifyEmail).mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      })
    );

    renderPage();

    const button = screen.getByRole("button", { name: "Confirm my email" });
    await userEvent.click(button);
    await userEvent.click(
      screen.getByRole("button", { name: "Confirming..." })
    );

    expect(authService.verifyEmail).toHaveBeenCalledOnce();

    release({ alreadyVerified: true, session: null });
    await screen.findByRole("status");
  });

  it("reports a link with no token without calling the API", () => {
    renderPage("");

    expect(screen.getByRole("alert")).toHaveTextContent("incomplete");
    expect(
      screen.queryByRole("button", { name: "Confirm my email" })
    ).not.toBeInTheDocument();
    expect(authService.verifyEmail).not.toHaveBeenCalled();
  });
});
