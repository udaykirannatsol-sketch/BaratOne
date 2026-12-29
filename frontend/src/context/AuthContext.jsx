
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import {
  registerAccount,
  signIn,
  getCurrentUser,
  getAuthToken,
  clearAuthSession,
} from "../services/auth";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadUser() {
      if (!getAuthToken()) {
        if (active) setLoading(false);
        return;
      }

      try {
        const result = await getCurrentUser();

        if (active) {
          setUser(result.user);
        }
      } catch {
        clearAuthSession();

        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadUser();

    return () => {
      active = false;
    };
  }, []);

  async function register(details) {
    const result = await registerAccount(details);
    setUser(result.user);
    return result;
  }

  async function login(details) {
    const result = await signIn(details);
    setUser(result.user);
    return result;
  }

  function logout() {
    clearAuthSession();
    setUser(null);
  }

  const value = {
    user,
    loading,
    isAuthenticated: Boolean(user),
    register,
    login,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  return context;
}
