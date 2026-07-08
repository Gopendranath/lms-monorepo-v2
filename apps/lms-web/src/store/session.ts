import { create } from "zustand";

interface SessionState {
  user: { id: string; name: string; email: string } | null;
  isAuthenticated: boolean;
  setUser: (user: SessionState["user"]) => void;
  clear: () => void;
}

export const useSession = create<SessionState>((set) => ({
  user: null,
  isAuthenticated: false,
  setUser: (user) => set({ user, isAuthenticated: !!user }),
  clear: () => set({ user: null, isAuthenticated: false }),
}));
