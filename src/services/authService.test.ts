import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authService } from "./authService";

function respond(body: unknown, status = 200) {
  const fetchMock = vi
    .fn()
    .mockResolvedValue(new Response(JSON.stringify(body), { status }));

  vi.stubGlobal("fetch", fetchMock);

  return fetchMock;
}

const backendUser = {
  id: 7,
  first_name: "Ada",
  last_name: "Obi",
  email: "ada@example.com",
  role: "customer",
  is_active: true,
};

beforeEach(() => localStorage.clear());

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("account state from the API", () => {
  it("reads email_verified on sign-in", async () => {
    respond({
      access_token: "t",
      token_type: "bearer",
      user: { ...backendUser, email_verified: false },
    });

    const session = await authService.login({
      email: "ada@example.com",
      password: "pw-pw-pw-pw",
    });

    expect(session.token).toBe("t");
    expect(session.user.emailVerified).toBe(false);
    expect(session.user.firstName).toBe("Ada");
  });

  it("reads email_verified on registration", async () => {
    respond(
      {
        access_token: "t",
        token_type: "bearer",
        user: { ...backendUser, email_verified: false },
      },
      201
    );

    const session = await authService.register({
      firstName: "Ada",
      lastName: "Obi",
      email: "ada@example.com",
      password: "pw-pw-pw-pw",
      confirmPassword: "pw-pw-pw-pw",
    });

    expect(session.user.emailVerified).toBe(false);
  });

  it("treats an API that does not say as verified, so nobody is blocked by a missing field", async () => {
    respond({ access_token: "t", token_type: "bearer", user: backendUser });

    const session = await authService.login({
      email: "ada@example.com",
      password: "pw-pw-pw-pw",
    });

    expect(session.user.emailVerified).toBe(true);
  });

  it("loads the profile with the stored token", async () => {
    localStorage.setItem("token", "stored");
    const fetchMock = respond({ ...backendUser, email_verified: true });

    const profile = await authService.getProfile();

    expect(profile.emailVerified).toBe(true);
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/auth\/me$/);
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe(
      "Bearer stored"
    );
  });
});

describe("verification link", () => {
  it("returns the session issued when the link is first used", async () => {
    const fetchMock = respond({
      message: "Your email address has been verified.",
      already_verified: false,
      access_token: "issued",
      token_type: "bearer",
      user: { ...backendUser, email_verified: true },
    });

    const result = await authService.verifyEmail("link-token");

    expect(result.alreadyVerified).toBe(false);
    expect(result.session?.token).toBe("issued");
    expect(result.session?.user.emailVerified).toBe(true);
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/auth\/verify-email$/);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      token: "link-token",
    });
    // Using the link must not itself store anything.
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("returns no session for a link that was already used", async () => {
    respond({
      message: "Your email address is already verified.",
      already_verified: true,
      access_token: null,
      token_type: null,
      user: null,
    });

    const result = await authService.verifyEmail("link-token");

    expect(result.alreadyVerified).toBe(true);
    expect(result.session).toBeNull();
  });

  it("reports a bad link with the server's words", async () => {
    respond({ detail: "Invalid or expired verification link." }, 400);

    await expect(authService.verifyEmail("nope")).rejects.toThrow(
      "Invalid or expired verification link."
    );
  });

  it("asks for a new link by email", async () => {
    const fetchMock = respond({ message: "ok" });

    await authService.resendVerification("ada@example.com");

    expect(fetchMock.mock.calls[0][0]).toMatch(/\/auth\/resend-verification$/);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      email: "ada@example.com",
    });
  });
});
