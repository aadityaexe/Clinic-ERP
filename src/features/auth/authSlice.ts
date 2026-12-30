import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { UserAccount, UserRole } from '@/types/domain';
import { SEED_USERS } from '@/data/seedData';

interface AuthState {
  currentUser: UserAccount | null;
  sessionActive: boolean;
  sessionStartedAt: string | null;
  loginError: string | null;
}

const initialState: AuthState = {
  currentUser: null,
  sessionActive: false,
  sessionStartedAt: null,
  loginError: null,
};

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    loginAsUser(state, action: PayloadAction<UserAccount>) {
      if (!action.payload.active) {
        state.loginError = 'This account has been deactivated by an administrator.';
        return;
      }
      state.currentUser = action.payload;
      state.sessionActive = true;
      state.sessionStartedAt = new Date().toISOString();
      state.loginError = null;
    },
    loginByRole(state, action: PayloadAction<UserRole>) {
      const user = SEED_USERS.find((u) => u.role === action.payload && u.active);
      if (user) {
        state.currentUser = user;
        state.sessionActive = true;
        state.sessionStartedAt = new Date().toISOString();
        state.loginError = null;
      } else {
        state.loginError = 'No active account available for the selected role.';
      }
    },
    clearLoginError(state) {
      state.loginError = null;
    },
    logout(state) {
      state.currentUser = null;
      state.sessionActive = false;
      state.sessionStartedAt = null;
      state.loginError = null;
    },
  },
});

export const { loginAsUser, loginByRole, clearLoginError, logout } = authSlice.actions;
export default authSlice.reducer;
