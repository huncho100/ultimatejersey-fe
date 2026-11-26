import { apiRequest, authenticatedRequest } from "./api";

/**
 * ===========================================
 * Types
 * ===========================================
 */

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
  confirmPassword: string;
}

export interface AuthResponse {
  token: string;
  refreshToken?: string;
  expiresAt?: string;

  user: SessionUser;
}

/**
 * The signed-in customer as the UI holds it.
 *
 * emailVerified is false until the address in the emailed
 * link has been confirmed. Placing an order needs it.
 */
export interface SessionUser {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  role?: string;
  emailVerified?: boolean;
}

/**
 * ===========================================
 * Backend Authentication Response
 * ===========================================
 */

interface BackendUser {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  is_active: boolean;
  email_verified?: boolean;
}

interface BackendAuthResponse {
  access_token: string;
  token_type: string;

  user: BackendUser;
}

interface BackendVerifyEmailResponse {
  message: string;
  already_verified: boolean;
  access_token: string | null;
  token_type: string | null;
  user: BackendUser | null;
}

function toSessionUser(user: BackendUser): SessionUser {
  return {
    id: user.id,
    firstName: user.first_name,
    lastName: user.last_name,
    email: user.email,
    role: user.role,
    // An older API that does not say is treated as verified,
    // so a customer is never blocked by a missing field.
    emailVerified: user.email_verified ?? true,
  };
}

export interface VerifyEmailResult {
  alreadyVerified: boolean;

  /** Present only when this use of the link verified the address. */
  session: AuthResponse | null;
}

/**
 * ===========================================
 * Generic Request Helper
 * ===========================================
 */

/**
 * ===========================================
 * Authentication Service
 * ===========================================
 */

export const authService = {
  /**
   * Login
   */
  async login(
    data: LoginRequest
  ): Promise<AuthResponse> {
    const response =
      await apiRequest<BackendAuthResponse>(
        "/auth/login",
        {
          method: "POST",
          body: JSON.stringify(data),
        }
      );

    return {
      token: response.access_token,

      user: toSessionUser(response.user),
    };
  },

  /**
   * Register
   */
  async register(
    data: RegisterRequest
  ): Promise<AuthResponse> {
    const response =
      await apiRequest<BackendAuthResponse>(
        "/auth/register",
        {
          method: "POST",
          body: JSON.stringify({
            first_name: data.firstName,
            last_name: data.lastName,
            email: data.email,
            password: data.password,
            confirm_password: data.confirmPassword,
          }),
        }
      );

    return {
      token: response.access_token,

      user: toSessionUser(response.user),
    };
  },

  /**
   * The signed-in customer, as the server now sees them.
   * Used to pick up a change made elsewhere, such as an
   * address verified on another device.
   */
  async getProfile(): Promise<SessionUser> {
    return toSessionUser(
      await authenticatedRequest<BackendUser>("/auth/me")
    );
  },

  /**
   * Confirm an address from the emailed link.
   */
  async verifyEmail(
    token: string
  ): Promise<VerifyEmailResult> {
    const response =
      await apiRequest<BackendVerifyEmailResponse>(
        "/auth/verify-email",
        {
          method: "POST",
          body: JSON.stringify({ token }),
        }
      );

    return {
      alreadyVerified: response.already_verified,
      session:
        response.access_token && response.user
          ? {
              token: response.access_token,
              user: toSessionUser(response.user),
            }
          : null,
    };
  },

  /**
   * Ask for a new verification link.
   */
  resendVerification(email: string) {
    return apiRequest<{ message: string }>(
      "/auth/resend-verification",
      {
        method: "POST",
        body: JSON.stringify({ email }),
      }
    );
  },

  /**
   * Forgot Password
   */
  forgotPassword(
    data: ForgotPasswordRequest
  ) {
    return apiRequest<void>(
      "/auth/forgot-password",
      {
        method: "POST",
        body: JSON.stringify(data),
      }
    );
  },

  /**
   * Reset Password
   */
  resetPassword(
    data: ResetPasswordRequest
  ) {
    return apiRequest<void>(
      "/auth/reset-password",
      {
        method: "POST",
        body: JSON.stringify({
          token: data.token,
          password: data.password,
          confirm_password: data.confirmPassword,
        }),
      }
    );
  },

  /**
   * Logout
   */
  logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("user");
  },

  /**
   * Save Session
   */
  saveSession(
    auth: AuthResponse
  ) {
    localStorage.setItem(
      "token",
      auth.token
    );

    if (auth.refreshToken) {
      localStorage.setItem(
        "refreshToken",
        auth.refreshToken
      );
    }

    localStorage.setItem(
      "user",
      JSON.stringify(auth.user)
    );
  },

  /**
   * Get Token
   */
  getToken() {
    return localStorage.getItem("token");
  },

  /**
   * Get Current User
   */
  getCurrentUser() {
    const user =
      localStorage.getItem("user");

    if (!user) {
      return null;
    }

    return JSON.parse(user);
  },

  /**
   * Check Login Status
   */
  isAuthenticated() {
    return !!localStorage.getItem(
      "token"
    );
  },
};