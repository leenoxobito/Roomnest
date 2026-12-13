
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  api,
  refreshSession,
  setAccessToken,
  setSessionListener,
} from "./api";
import type { User } from "./types";

type AuthState = {
  user: User | null;
  ready: boolean;

  login: (
    email: string,
    password: string,
    rememberMe?: boolean,
  ) => Promise<User>;

  loginWithFirebase: (idToken: string) => Promise<User>;

  logout: () => Promise<void>;
  setUser: (u: User) => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setSessionListener(setUser);

    refreshSession().finally(() => setReady(true));
  }, []);

  // Existing email/password login
  const login = async (
    email: string,
    password: string,
    rememberMe = false,
  ): Promise<User> => {
    const res = await api<{
      accessToken: string;
      user: User;
    }>("/auth/login", {
      method: "POST",
      body: { email, password, rememberMe },
    });

    setAccessToken(res.accessToken);
    setUser(res.user);

    return res.user;
  };

  // Google and Facebook login through Firebase
  const loginWithFirebase = async (idToken: string): Promise<User> => {
    const res = await api<{
      accessToken: string;
      user: User;
    }>("/auth/firebase", {
      method: "POST",
      body: { idToken },
    });

    setAccessToken(res.accessToken);
    setUser(res.user);

    return res.user;
  };

  const logout = async () => {
    await api("/auth/logout", { method: "POST" }).catch(() => {});

    setAccessToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        ready,
        login,
        loginWithFirebase,
        logout,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);

  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return ctx;
}

export const homeFor = (user: User) =>
  ({
    student: "/bookings",
    landlord: "/dashboard",
    admin: "/admin",
  })[user.role];
