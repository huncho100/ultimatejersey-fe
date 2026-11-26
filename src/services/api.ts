const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ??
  "http://localhost:8000";

function apiErrorMessage(value: unknown): string | null {
  if (!value || typeof value !== "object" || !("detail" in value)) return null;
  const detail = value.detail;
  if (typeof detail === "string") return detail;
  if (!Array.isArray(detail)) return null;
  return detail.map((entry: unknown) => {
    if (!entry || typeof entry !== "object" || !("msg" in entry)) {
      return "Invalid input.";
    }
    const field = "loc" in entry && Array.isArray(entry.loc)
      ? entry.loc.filter((part) => part !== "body").join(".")
      : "";
    return `${field ? `${field}: ` : ""}${String(entry.msg)}`;
  }).join("; ");
}

/**
 * An unsuccessful HTTP response.
 *
 * Extends Error, and carries the same message the
 * plain Error used to, so existing callers that
 * only read .message keep working. Callers that
 * need to tell "not found" from "server is down"
 * can read .status.
 */
export class ApiRequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);

    this.name = "ApiRequestError";
    this.status = status;
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(
    `${API_BASE_URL}${endpoint}`,
    {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers || {}),
      },
    }
  );

  if (!response.ok) {
    let message = "Something went wrong.";
    const responseBody = await response.text();

    try {
      message = apiErrorMessage(JSON.parse(responseBody)) || message;
    } catch {
      message = responseBody || message;
    }

    throw new ApiRequestError(
      message,
      response.status
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

/**
 * Raised on window when the server rejects the stored
 * session, so the app can sign the customer out instead of
 * carrying on as if they were still signed in.
 */
export const SESSION_EXPIRED_EVENT =
  "ultimatekits:session-expired";

export async function authenticatedRequest<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const token = localStorage.getItem("token");

  try {
    return await apiRequest<T>(endpoint, {
      ...options,
      headers: {
        ...(token
          ? { Authorization: `Bearer ${token}` }
          : {}),
        ...(options?.headers || {}),
      },
    });
  } catch (error) {
    // The token is expired, was revoked by a password
    // change, or belongs to an account that no longer
    // exists. Only forget it if it is still the one in
    // use, so a newer sign-in is not thrown away by a
    // late answer to an older request.
    if (
      token &&
      error instanceof ApiRequestError &&
      error.status === 401 &&
      localStorage.getItem("token") === token
    ) {
      localStorage.removeItem("token");
      localStorage.removeItem("refreshToken");
      localStorage.removeItem("user");

      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }

    throw error;
  }
}
