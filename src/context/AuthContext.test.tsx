import { act, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthProvider, useAuth } from "./AuthContext";
import { SESSION_EXPIRED_EVENT } from "../services/api";
import { authService, type SessionUser } from "../services/authService";

let auth: ReturnType<typeof useAuth>;

function Probe() {
  auth = useAuth();

  return null;
}

function mount() {
  return render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );
}

const unverified: SessionUser = {
  id: 7,
  firstName: "Ada",
  lastName: "Obi",
  email: "ada@example.com",
  role: "customer",
  emailVerified: false,
};

function storeSession(user = unverified) {
  localStorage.setItem("token", "tok");
  localStorage.setItem("user", JSON.stringify(user));
}

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

afterEach(() => {
  localStorage.clear();
});

describe("restoring a session", () => {
  it("shows the stored customer straight away and asks the server for the truth", async () => {
    storeSession();
    const getProfile = vi
      .spyOn(authService, "getProfile")
      .mockResolvedValue({ ...unverified, emailVerified: true });

    mount();

    expect(auth.user?.email).toBe("ada@example.com");

    await waitFor(() => expect(auth.user?.emailVerified).toBe(true));
    expect(getProfile).toHaveBeenCalledOnce();
    expect(JSON.parse(localStorage.getItem("user")!).emailVerified).toBe(true);
  });

  it("does not call the server for a visitor with no session", async () => {
    const getProfile = vi.spyOn(authService, "getProfile");

    mount();

    await waitFor(() => expect(auth.loading).toBe(false));
    expect(auth.isAuthenticated).toBe(false);
    expect(getProfile).not.toHaveBeenCalled();
  });

  it("keeps the stored customer when the server cannot be reached", async () => {
    storeSession();
    vi.spyOn(authService, "getProfile").mockRejectedValue(
      new Error("Network down")
    );

    mount();

    await waitFor(() => expect(auth.loading).toBe(false));
    expect(auth.user?.email).toBe("ada@example.com");
    expect(auth.user?.emailVerified).toBe(false);
  });

  it("does not bring a session back if it ended while the check was running", async () => {
    storeSession();
    let release!: (user: SessionUser) => void;
    vi.spyOn(authService, "getProfile").mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      })
    );

    mount();
    act(() => auth.logout());

    await act(async () => release({ ...unverified, emailVerified: true }));

    expect(auth.user).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });
});

describe("a session the server turned down", () => {
  it("signs the customer out when the API layer reports it", async () => {
    storeSession();
    vi.spyOn(authService, "getProfile").mockResolvedValue(unverified);

    mount();
    await waitFor(() => expect(auth.isAuthenticated).toBe(true));

    act(() => {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    });

    expect(auth.user).toBeNull();
    expect(auth.isAuthenticated).toBe(false);
  });
});

describe("resetting a password", () => {
  it("forgets the session this browser held", async () => {
    storeSession();
    vi.spyOn(authService, "getProfile").mockResolvedValue(unverified);
    vi.spyOn(authService, "resetPassword").mockResolvedValue(undefined);

    mount();
    await waitFor(() => expect(auth.isAuthenticated).toBe(true));

    await act(async () =>
      auth.resetPassword({
        token: "t",
        password: "NewPassw0rd!",
        confirmPassword: "NewPassw0rd!",
      })
    );

    expect(auth.user).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("keeps the session when the reset itself fails", async () => {
    storeSession();
    vi.spyOn(authService, "getProfile").mockResolvedValue(unverified);
    vi.spyOn(authService, "resetPassword").mockRejectedValue(
      new Error("Invalid or expired reset token.")
    );

    mount();
    await waitFor(() => expect(auth.isAuthenticated).toBe(true));

    await act(async () => {
      await auth
        .resetPassword({
          token: "t",
          password: "NewPassw0rd!",
          confirmPassword: "NewPassw0rd!",
        })
        .catch(() => undefined);
    });

    expect(auth.isAuthenticated).toBe(true);
    expect(localStorage.getItem("token")).toBe("tok");
  });
});

describe("accepting a session from a verification link", () => {
  it("signs the customer in and stores the session", async () => {
    vi.spyOn(authService, "getProfile");
    mount();
    await waitFor(() => expect(auth.loading).toBe(false));

    act(() =>
      auth.acceptSession({
        token: "issued-by-link",
        user: { ...unverified, emailVerified: true },
      })
    );

    expect(auth.isAuthenticated).toBe(true);
    expect(auth.user?.emailVerified).toBe(true);
    expect(localStorage.getItem("token")).toBe("issued-by-link");
  });
});

describe("refreshUser", () => {
  it("picks up an address verified elsewhere", async () => {
    storeSession();
    const getProfile = vi
      .spyOn(authService, "getProfile")
      .mockResolvedValueOnce(unverified)
      .mockResolvedValueOnce({ ...unverified, emailVerified: true });

    mount();
    await waitFor(() => expect(auth.isAuthenticated).toBe(true));
    expect(auth.user?.emailVerified).toBe(false);

    await act(async () => auth.refreshUser());

    expect(auth.user?.emailVerified).toBe(true);
    expect(getProfile).toHaveBeenCalledTimes(2);
  });
});
