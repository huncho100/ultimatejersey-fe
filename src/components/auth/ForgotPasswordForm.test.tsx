import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ForgotPasswordForm from "./ForgotPasswordForm";
import { useAuth } from "../../context/AuthContext";
import { apiRequest, ApiRequestError } from "../../services/api";

vi.mock("../../context/AuthContext", () => ({ useAuth: vi.fn() }));

const forgotPassword = vi.fn();

function renderForm() {
  return render(
    <MemoryRouter>
      <ForgotPasswordForm />
    </MemoryRouter>
  );
}

async function submit() {
  await userEvent.type(
    screen.getByLabelText("Email Address"),
    "ada@example.com"
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Send Reset Link" })
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useAuth).mockReturnValue({
    forgotPassword,
  } as unknown as ReturnType<typeof useAuth>);
});

describe("forgot password form", () => {
  it("gives the same neutral confirmation whatever the server did", async () => {
    forgotPassword.mockResolvedValue(undefined);

    renderForm();
    await submit();

    expect(
      await screen.findByText(/If an account exists with that email/)
    ).toBeInTheDocument();
    expect(forgotPassword).toHaveBeenCalledWith({ email: "ada@example.com" });
  });

  it("tells the customer when they have asked too often, without a success message", async () => {
    forgotPassword.mockRejectedValue(
      new ApiRequestError(
        "Too many password reset requests. Please try again later.",
        429
      )
    );

    renderForm();
    await submit();

    expect(
      await screen.findByText(
        "Too many password reset requests. Please try again later."
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/If an account exists with that email/)
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Send Reset Link" })
    ).toBeEnabled();
  });
});

describe("a 429 from the API", () => {
  it("reaches the caller with the server's wording and status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            detail:
              "Too many password reset requests. Please try again later.",
          }),
          { status: 429, headers: { "Retry-After": "120" } }
        )
      )
    );

    const error = await apiRequest("/auth/forgot-password", {
      method: "POST",
    }).catch((caught: unknown) => caught);

    vi.unstubAllGlobals();

    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error).toMatchObject({
      status: 429,
      message: "Too many password reset requests. Please try again later.",
    });
  });
});
