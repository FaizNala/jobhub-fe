import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      retry: 1,
    },
  },
});

export const queryKeys = {
  vacancies: {
    all: ['vacancies'] as const,
    list: (category: string, search: string, cvId?: string) =>
      ['vacancies', category, search, cvId ?? 'all'] as const,
    dailyDeck: (cvId?: string) => ['vacancies', 'daily-deck', cvId ?? 'all'] as const,
  },
  pipeline: {
    all: ['pipeline'] as const,
  },
  cv: {
    all: ['cv'] as const,
    profile: () => ['cv', 'profile'] as const,
    documents: () => ['cv', 'documents'] as const,
    document: (id: string) => ['cv', 'document', id] as const,
    snapshot: (id: string) => ['cv', 'snapshot', id] as const,
    audits: (cvId?: string) =>
      cvId ? (['cv', 'audits', cvId] as const) : (['cv', 'audits'] as const),
  },
  billing: {
    all: ['billing'] as const,
    plans: () => ['billing', 'plans'] as const,
    packages: () => ['billing', 'packages'] as const,
    wallet: () => ['billing', 'wallet'] as const,
    ledger: () => ['billing', 'ledger'] as const,
  },
};
