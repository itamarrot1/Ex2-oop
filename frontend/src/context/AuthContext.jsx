import { createContext, useContext, useState, useEffect } from 'react';
import {
  login as apiLogin,
  register as apiRegister,
  getMe,
  getActiveToken,
  setTokens,
  clearTokens
} from '../services/api';

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getActiveToken();
    if (token) {
      getMe()
        .then((res) => setUser(res.data))
        .catch(() => {
          clearTokens();
          setUser(null);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (username, password, rememberMe = false) => {
    const res = await apiLogin(username, password);
    setTokens(res.data.access, res.data.refresh, rememberMe);
    const meRes = await getMe();
    setUser(meRes.data);
    return meRes.data;
  };

  const register = async (data, rememberMe = false) => {
    const res = await apiRegister(data);
    setTokens(res.data.tokens.access, res.data.tokens.refresh, rememberMe);
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = () => {
    clearTokens();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}
