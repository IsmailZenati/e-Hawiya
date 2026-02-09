import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAccessToken, ACCESS_TOKEN_KEY } from '../config';
import { decodeJWT, JWTPayload, isTokenExpired } from '../utils/jwt';

export type UserRole = 'admin' | 'operator' | 'auditor' | 'user';

interface AuthContextType {
  user: JWTPayload | null;
  isAuthenticated: boolean;
  hasRole: (role: UserRole | UserRole[]) => boolean;
  hasAnyRole: (roles: UserRole[]) => boolean;
  login: (token: string) => void;
  logout: () => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<JWTPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    // Check for existing token on mount
    const token = getAccessToken();
    if (token) {
      const payload = decodeJWT(token);
      if (payload && !isTokenExpired(token)) {
        setUser(payload);
      } else {
        // Token expired or invalid, clear it
        localStorage.removeItem(ACCESS_TOKEN_KEY);
      }
    }
    setLoading(false);
  }, []);

  const login = (token: string) => {
    localStorage.setItem(ACCESS_TOKEN_KEY, token);
    const payload = decodeJWT(token);
    if (payload) {
      setUser(payload);
    }
  };

  const logout = () => {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    setUser(null);
    navigate('/login');
  };

  const hasRole = (role: UserRole | UserRole[]): boolean => {
    if (!user || !user.roles) return false;
    const rolesToCheck = Array.isArray(role) ? role : [role];
    return rolesToCheck.some((r) => user.roles.includes(r));
  };

  const hasAnyRole = (roles: UserRole[]): boolean => {
    return hasRole(roles);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        hasRole,
        hasAnyRole,
        login,
        logout,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
