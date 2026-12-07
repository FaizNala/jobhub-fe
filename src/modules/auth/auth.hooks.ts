import { useShallow } from 'zustand/react/shallow';
import { useAuthStore } from './auth.store';

export function useAuth() {
  return useAuthStore(
    useShallow((state) => ({
      user: state.user,
      subscription: state.subscription,
      wallet: state.wallet,
      isAuthenticated: Boolean(state.user),
      isHydrated: state.isHydrated,
      isLoading: state.isLoading,
      needsProfileSetup: state.needsProfileSetup,
      error: state.error,
      login: state.login,
      register: state.register,
      loginWithGoogle: state.loginWithGoogle,
      logout: state.logout,
      logoutAll: state.logoutAll,
      refreshSession: state.refreshSession,
      clearError: state.clearError,
    }))
  );
}
