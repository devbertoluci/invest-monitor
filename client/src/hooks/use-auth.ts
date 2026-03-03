import { useState, useEffect, useCallback } from "react";
import { getToken, getUser, setToken, setUser, logout, type AuthUser, authApiRequest } from "@/lib/auth";

export function useAuth() {
  const [user, setCurrentUser] = useState<AuthUser | null>(getUser());
  const [token, setCurrentToken] = useState<string | null>(getToken());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = getUser();
    const storedToken = getToken();
    if (stored && storedToken) {
      setCurrentUser(stored);
      setCurrentToken(storedToken);
    }
    setLoading(false);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await fetch("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.message || "Erro ao fazer login");
    }
    const data = await res.json();
    setToken(data.token);
    setUser(data.user);
    setCurrentUser(data.user);
    setCurrentToken(data.token);
    return data;
  }, []);

  const register = useCallback(async (email: string, password: string, name: string, riskProfile?: string) => {
    const res = await fetch("/api/v1/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, name, riskProfile }),
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.message || "Erro ao registrar");
    }
    const data = await res.json();
    setToken(data.token);
    setUser(data.user);
    setCurrentUser(data.user);
    setCurrentToken(data.token);
    return data;
  }, []);

  return {
    user,
    token,
    loading,
    isAuthenticated: !!token && !!user,
    login,
    register,
    logout,
  };
}
