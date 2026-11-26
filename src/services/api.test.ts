import { afterEach, describe, expect, it, vi } from "vitest";
import {
  apiRequest,
  ApiRequestError,
  authenticatedRequest,
  SESSION_EXPIRED_EVENT,
} from "./api";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("API validation error messages", () => {
  it("formats backend field validation arrays as useful text", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      detail: [
        { loc: ["body", "price"], msg: "Input should be greater than 0" },
        { loc: ["body", "image"], msg: "Use a root-relative URL" },
      ],
    }), { status: 422 })));
    await expect(apiRequest("/products")).rejects.toThrow(
      "price: Input should be greater than 0; image: Use a root-relative URL"
    );
  });

  it("preserves authorization status and the backend's message", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ detail: "Administrator access required." }), { status: 403 }
    )));
    const error = await apiRequest("/admin/overview").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error).toMatchObject({ status: 403, message: "Administrator access required." });
  });
});

describe("a rejected session", () => {
  function reject(status: number, detail = "Invalid or expired token.") {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail }), { status })
    ));
  }

  function signIn() {
    localStorage.setItem("token", "stale-token");
    localStorage.setItem("refreshToken", "r");
    localStorage.setItem("user", '{"id":1}');
  }

  it("is forgotten, and the app is told, when the server answers 401", async () => {
    signIn();
    reject(401);
    const heard = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, heard);

    const error = await authenticatedRequest("/orders").catch((caught: unknown) => caught);

    window.removeEventListener(SESSION_EXPIRED_EVENT, heard);
    expect(error).toMatchObject({ status: 401 });
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("refreshToken")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
    expect(heard).toHaveBeenCalledOnce();
  });

  it.each([400, 403, 404, 500])("is kept when the answer is %s", async (status) => {
    signIn();
    reject(status);
    const heard = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, heard);

    await authenticatedRequest("/orders").catch(() => undefined);

    window.removeEventListener(SESSION_EXPIRED_EVENT, heard);
    expect(localStorage.getItem("token")).toBe("stale-token");
    expect(heard).not.toHaveBeenCalled();
  });

  it("does nothing when no session was sent", async () => {
    reject(401);
    const heard = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, heard);

    await authenticatedRequest("/orders").catch(() => undefined);

    window.removeEventListener(SESSION_EXPIRED_EVENT, heard);
    expect(heard).not.toHaveBeenCalled();
  });

  it("does not throw away a newer sign-in because an older request failed", async () => {
    signIn();
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => {
      localStorage.setItem("token", "fresh-token");
      return new Response(JSON.stringify({ detail: "expired" }), { status: 401 });
    }));

    await authenticatedRequest("/orders").catch(() => undefined);

    expect(localStorage.getItem("token")).toBe("fresh-token");
  });

  it("does not treat a wrong password at sign-in as an expired session", async () => {
    signIn();
    reject(401, "Invalid email or password.");

    await apiRequest("/auth/login", { method: "POST" }).catch(() => undefined);

    expect(localStorage.getItem("token")).toBe("stale-token");
  });

  it("sends the stored token as a bearer credential", async () => {
    signIn();
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("{}", { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    await authenticatedRequest("/orders");

    const headers = fetchMock.mock.calls[0][1].headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer stale-token");
  });
});
