import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { UserRole } from '../../lib/auth-server.ts';

export interface ClientUser {
  id: number;
  uid: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  role: UserRole;
  phone?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  nationality?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  loyaltyPoints: number;
  loyaltyTier: string;
  preferredCurrency: string;
  preferredLanguage: string;
  airlineCode?: string | null;
  agentAgencyName?: string | null;
  commissionRate?: string | null;
  favoriteDestinations?: string[];
}

interface AuthState {
  user: ClientUser | null;
  token: string | null; // Strictly held in Redux memory (never localStorage/sessionStorage)
  hydrated: boolean;
}

const initialState: AuthState = {
  user: null,
  token: null,
  hydrated: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(state, action: PayloadAction<{ user: ClientUser; token: string }>) {
      state.user = action.payload.user;
      state.token = action.payload.token;
      state.hydrated = true;
    },
    setAuthHydrated(state) {
      state.hydrated = true;
    },
    updateUserProfile(state, action: PayloadAction<Partial<ClientUser>>) {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
      }
    },
    clearCredentials(state) {
      state.user = null;
      state.token = null;
      state.hydrated = true;
    },
  },
});

export const { setCredentials, setAuthHydrated, updateUserProfile, clearCredentials } = authSlice.actions;
export default authSlice.reducer;
