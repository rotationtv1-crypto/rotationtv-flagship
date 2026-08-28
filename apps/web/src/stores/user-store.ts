import { create } from 'zustand';
import type { Profile, Wallet } from '@rotationtv/types';

interface UserState {
  profile: Profile | null;
  wallet: Wallet | null;
  isAuthenticated: boolean;
  setProfile: (profile: Profile | null) => void;
  setWallet: (wallet: Wallet | null) => void;
  logout: () => void;
}

export const useUserStore = create<UserState>((set) => ({
  profile: null,
  wallet: null,
  isAuthenticated: false,
  setProfile: (profile) => set({ profile, isAuthenticated: !!profile }),
  setWallet: (wallet) => set({ wallet }),
  logout: () => set({ profile: null, wallet: null, isAuthenticated: false }),
}));
