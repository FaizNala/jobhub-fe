import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface CandidateProfile {
  role: string;
  roles?: string[];
  seniority: string;
  techStack: string[];
  skills?: string[];
  workMode: 'remote' | 'hybrid' | 'onsite';
  workModes?: ('remote' | 'hybrid' | 'onsite')[];
  targetLocation?: string;
  targetLocations?: string[];
  targetSalary?: string;
  salaryCurrency?: 'IDR' | 'USD' | 'SGD' | 'EUR';
  salaryMin?: number;
  salaryPeriod?: 'monthly' | 'yearly';
}

export interface OnboardingState {
  hasCompletedWalkthrough: boolean;
  hasCompletedProfileSetup: boolean;
  pendingProfileSetupUserId: string | null;
  candidateProfile: CandidateProfile;
  isHydrated: boolean;

  // Actions
  completeWalkthrough: () => void;
  saveProfileSetup: (profile: Partial<CandidateProfile>) => void;
  markProfileSetupPending: (userId: string) => void;
  clearProfileSetupPending: () => void;
  resetCandidateDraft: () => void;
  resetOnboarding: () => void;
  setHydrated: (hydrated: boolean) => void;
}

export const DEFAULT_CANDIDATE_PROFILE: CandidateProfile = {
  role: '',
  roles: [],
  seniority: '',
  techStack: [],
  skills: [],
  workMode: 'remote',
  workModes: [],
  targetLocation: '',
  targetLocations: [],
  targetSalary: '',
  salaryCurrency: 'IDR',
  salaryPeriod: 'monthly',
};

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      hasCompletedWalkthrough: false,
      hasCompletedProfileSetup: false,
      pendingProfileSetupUserId: null,
      candidateProfile: DEFAULT_CANDIDATE_PROFILE,
      isHydrated: false,

      completeWalkthrough: () =>
        set({
          hasCompletedWalkthrough: true,
        }),

      saveProfileSetup: (partialProfile) =>
        set((state) => ({
          hasCompletedProfileSetup: true,
          pendingProfileSetupUserId: null,
          candidateProfile: {
            ...state.candidateProfile,
            ...partialProfile,
          },
        })),

      markProfileSetupPending: (userId: string) =>
        set({
          pendingProfileSetupUserId: userId,
        }),

      clearProfileSetupPending: () =>
        set({
          pendingProfileSetupUserId: null,
        }),

      resetCandidateDraft: () =>
        set({
          hasCompletedProfileSetup: false,
          pendingProfileSetupUserId: null,
          candidateProfile: DEFAULT_CANDIDATE_PROFILE,
        }),

      resetOnboarding: () =>
        set({
          hasCompletedWalkthrough: false,
          hasCompletedProfileSetup: false,
          pendingProfileSetupUserId: null,
          candidateProfile: DEFAULT_CANDIDATE_PROFILE,
        }),

      setHydrated: (hydrated: boolean) =>
        set({
          isHydrated: hydrated,
        }),
    }),
    {
      name: 'jobhub-onboarding-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        hasCompletedWalkthrough: state.hasCompletedWalkthrough,
        hasCompletedProfileSetup: state.hasCompletedProfileSetup,
        pendingProfileSetupUserId: state.pendingProfileSetupUserId,
        candidateProfile: state.candidateProfile,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    }
  )
);

// Expose store globally on web for developer inspection & testing
if (typeof window !== 'undefined') {
  (window as any).__JOBHUB_ONBOARDING_STORE__ = useOnboardingStore;
}
