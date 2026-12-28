
import { createContext, useContext } from 'react';

export interface UserQuota {
  plan: 'FREE' | 'CREATOR' | 'AGENCY';
  planLabel: string;
  limit: number;
  used: number;
  remaining: number;
  exhausted: boolean;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  plan: 'FREE' | 'CREATOR' | 'AGENCY';
  licenseKey?: string | null;
  creditsUsed: number;
  quota?: UserQuota;
  purchasedAt: string | null;
  createdAt: string;
}

export interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;

  // Google Authentication
  loginWithGoogle: (code: string) => Promise<void>;

  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
