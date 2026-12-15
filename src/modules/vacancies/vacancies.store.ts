import { create } from 'zustand';
import type { Job, JobCategory } from './vacancies.types';

export interface JobsFilterState {
  selectedCategory: JobCategory;
  searchQuery: string;
  activeJob: Job | null;

  setSelectedCategory: (category: JobCategory) => void;
  setSearchQuery: (query: string) => void;
  setActiveJob: (job: Job | null) => void;
  reset: () => void;
}

const INITIAL_JOBS_FILTERS = {
  selectedCategory: 'all' as JobCategory,
  searchQuery: '',
  activeJob: null as Job | null,
};

export const useVacanciesStore = create<JobsFilterState>((set) => ({
  ...INITIAL_JOBS_FILTERS,
  setSelectedCategory: (selectedCategory) => set({ selectedCategory }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setActiveJob: (activeJob) => set({ activeJob }),
  reset: () => set(INITIAL_JOBS_FILTERS),
}));
