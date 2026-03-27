import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { resetSocket } from "./ws";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
};

export type AuthState = {
  token: string | null;
  user: AuthUser | null;
};

type AuthContextValue = AuthState & {
  isAuthenticated: boolean;
  login: (token: string, user: AuthUser) => void;
  logout: () => void;
  redirectToLogin: () => void;
};

const AuthContext = React.createContext<AuthContextValue | null>(null);

function readInitialAuth(): AuthState {
  const token = localStorage.getItem("accessToken");
  const userRaw = localStorage.getItem("authUser");
  const user = userRaw ? (JSON.parse(userRaw) as AuthUser) : null;
  return {
    token: token || null,
    user: user && user.id && user.email ? user : null,
  };
}

export function AuthProvider(props: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AuthState>(() => readInitialAuth());
  const nav = useNavigate();
  const loc = useLocation();

  const login = React.useCallback((token: string, user: AuthUser) => {
    localStorage.setItem("accessToken", token);
    localStorage.setItem("authUser", JSON.stringify(user));
    localStorage.setItem("name", user.name);
    setState({ token, user });
    resetSocket();
  }, []);

  const logout = React.useCallback(() => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("authUser");
    // Keep name/userId (dev identity) if you want; token is what matters for auth.
    setState({ token: null, user: null });
    resetSocket();
    nav("/auth", { replace: true });
  }, [nav]);

  const redirectToLogin = React.useCallback(() => {
    nav("/auth", { replace: true, state: { from: loc.pathname + loc.search } });
  }, [nav, loc.pathname, loc.search]);

  const value: AuthContextValue = {
    ...state,
    isAuthenticated: !!state.token,
    login,
    logout,
    redirectToLogin,
  };

  return <AuthContext.Provider value={value}>{props.children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}

