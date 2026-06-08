// store/auth-store.ts

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { UserSession, Role } from "@/types";

interface AuthState {
  user: UserSession | null;
  isLoading: boolean;
  error: string | null;
  
  setUser: (user: UserSession | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  logout: () => void;
  isAuthenticated: () => boolean;
  isRole: (role: Role) => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isLoading: false,
      error: null,

      setUser: (user) => set({ user }),
      setLoading: (loading) => set({ isLoading: loading }),
      setError: (error) => set({ error }),
      logout: () => set({ user: null, isLoading: false, error: null }),
      
      isAuthenticated: () => {
        return get().user !== null;
      },
      
      isRole: (role) => {
        return get().user?.role === role;
      },
    }),
    {
      name: "auth-store",
    }
  )
);
