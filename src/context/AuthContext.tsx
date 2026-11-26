import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  authService,
  type AuthResponse,
  type LoginRequest,
  type RegisterRequest,
  type ForgotPasswordRequest,
  type ResetPasswordRequest,
  type SessionUser,
} from "../services/authService";

import { SESSION_EXPIRED_EVENT } from "../services/api";

type User = SessionUser;

interface AuthContextType {
  user: User | null;

  loading: boolean;

  isAuthenticated: boolean;

  login: (data: LoginRequest) => Promise<void>;

  register: (
    data: RegisterRequest
  ) => Promise<void>;

  logout: () => void;

  forgotPassword: (
    data: ForgotPasswordRequest
  ) => Promise<void>;

  resetPassword: (
    data: ResetPasswordRequest
  ) => Promise<void>;

  /**
   * Re-read the signed-in customer from the server, to
   * pick up something changed elsewhere -- an address
   * verified on another device, say.
   */
  refreshUser: () => Promise<void>;

  /**
   * Start a session from a response the server issued,
   * such as the one a verification link returns.
   */
  acceptSession: (auth: AuthResponse) => void;
}

const AuthContext =
  createContext<AuthContextType | null>(null);

interface Props {
  children: ReactNode;
}

export function AuthProvider({
  children,
}: Props) {
  const [user, setUser] =
    useState<User | null>(null);

  const [loading, setLoading] =
    useState(true);

  /**
   * Refresh from the server
   *
   * A stored session can be out of date: the address may
   * have been verified elsewhere, and the token may have
   * been ended by a password change. A rejected token is
   * handled by the API layer, which clears it and raises
   * SESSION_EXPIRED_EVENT, so only success matters here.
   */
  const refreshUser = useCallback(async () => {
    if (!authService.getToken()) return;

    try {
      const fresh = await authService.getProfile();

      // The session may have ended while this was in
      // flight; never resurrect it.
      if (!authService.getToken()) return;

      localStorage.setItem(
        "user",
        JSON.stringify(fresh)
      );

      setUser(fresh);
    } catch {
      /* Offline or the API is down: keep what we have. */
    }
  }, []);

  /**
   * Restore session
   */

  useEffect(() => {
    const storedUser =
      authService.getCurrentUser();

    if (storedUser) {
      setUser(storedUser);
    }

    setLoading(false);

    if (storedUser) {
      void refreshUser();
    }
  }, [refreshUser]);

  /**
   * The server turned our session down
   */

  useEffect(() => {
    function handleExpired() {
      setUser(null);
    }

    window.addEventListener(
      SESSION_EXPIRED_EVENT,
      handleExpired
    );

    return () =>
      window.removeEventListener(
        SESSION_EXPIRED_EVENT,
        handleExpired
      );
  }, []);

  /**
   * Accept a session issued by the server
   */

  const acceptSession = useCallback(
    (auth: AuthResponse) => {
      authService.saveSession(auth);

      setUser(auth.user);
    },
    []
  );

  /**
   * Login
   */

  async function login(
    data: LoginRequest
  ) {
    const response =
      await authService.login(data);

    authService.saveSession(response);

    setUser(response.user);
  }

  /**
   * Register
   */

  async function register(
    data: RegisterRequest
  ) {
    const response =
      await authService.register(data);

    authService.saveSession(response);

    setUser(response.user);
  }

  /**
   * Logout
   */

  function logout() {
    authService.logout();

    setUser(null);
  }

  /**
   * Forgot Password
   */

  async function forgotPassword(
    data: ForgotPasswordRequest
  ) {
    await authService.forgotPassword(data);
  }

  /**
   * Reset Password
   */

  async function resetPassword(
    data: ResetPasswordRequest
  ) {
    await authService.resetPassword(data);

    // The reset ended every session for this account, so
    // whatever this browser holds is already dead. Forget
    // it now rather than carrying on as if signed in.
    authService.logout();

    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: !!user,
        login,
        register,
        logout,
        forgotPassword,
        resetPassword,
        refreshUser,
        acceptSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Custom Hook
 */

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  return context;
}