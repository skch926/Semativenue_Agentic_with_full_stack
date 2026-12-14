import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getCurrentUser, login as loginRequest, register as registerRequest } from "../services/authService";
import { TOKEN_KEY } from "../services/apiClient";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    window.localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    let active = true;
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setLoading(false);
      return undefined;
    }

    getCurrentUser()
      .then((currentUser) => { if (active) setUser(currentUser); })
      .catch(() => { if (active) clearSession(); })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [clearSession]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setLoading(false);
    };
    window.addEventListener("semantivenue:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("semantivenue:unauthorized", handleUnauthorized);
  }, []);

  const authenticate = useCallback(async (request) => {
    const result = await request;
    window.localStorage.setItem(TOKEN_KEY, result.token);
    setUser(result.user);
    return result.user;
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    login: (credentials) => authenticate(loginRequest(credentials)),
    register: (details) => authenticate(registerRequest(details)),
    updateUser: setUser,
    logout: clearSession,
  }), [user, loading, clearSession, authenticate]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
