import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Job, JobCategory } from './vacancies.types';

export interface JobsFilterState {
  selectedCategory: JobCategory;
  searchQuery: string;
  activeJob: Job | null;
  passedJobIds: string[];

  setSelectedCategory: (category: JobCategory) => void;
  setSearchQuery: (query: string) => void;
  setActiveJob: (job: Job | null) => void;
  markJobPassed: (id: string) => void;
  unmarkJobPassed: (id: string) => void;
  clearPassedJobs: () => void;
  reset: () => void;
}

const INITIAL_JOBS_FILTERS = {
  selectedCategory: 'all' as JobCategory,
  searchQuery: '',
  activeJob: null as Job | null,
  passedJobIds: [] as string[],
};

export const useVacanciesStore = create<JobsFilterState>()(
  persist(
    (set) => ({
      ...INITIAL_JOBS_FILTERS,
      setSelectedCategory: (selectedCategory) => set({ selectedCategory }),
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      setActiveJob: (activeJob) => set({ activeJob }),
      markJobPassed: (id) =>
        set((state) =>
          state.passedJobIds.includes(id)
            ? state
            : { passedJobIds: [...state.passedJobIds, id] },
        ),
      unmarkJobPassed: (id) =>
        set((state) => ({
          passedJobIds: state.passedJobIds.filter((entry) => entry !== id),
        })),
      clearPassedJobs: () => set({ passedJobIds: [] }),
      reset: () => set(INITIAL_JOBS_FILTERS),
    }),
    {
      name: 'jobhub-vacancies-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ passedJobIds: state.passedJobIds }),
    },
  ),
);
