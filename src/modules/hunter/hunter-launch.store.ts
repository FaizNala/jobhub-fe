import { create } from 'zustand';
import type { HunterFocusContext } from './hunter.types';

export interface HunterLaunchIntent {
  title?: string;
  focus: HunterFocusContext;
  initialDraft?: string;
}

interface HunterLaunchState {
  pendingLaunch: HunterLaunchIntent | null;
  queueLaunch: (intent: HunterLaunchIntent) => void;
  consumeLaunch: () => HunterLaunchIntent | null;
}

export const useHunterLaunchStore = create<HunterLaunchState>((set, get) => ({
  pendingLaunch: null,
  queueLaunch: (intent) => set({ pendingLaunch: intent }),
  consumeLaunch: () => {
    const current = get().pendingLaunch;
    if (current) {
      set({ pendingLaunch: null });
    }
    return current;
  },
}));
