import { create } from 'zustand';
import type { PipelineStage } from './pipeline.types';

export interface PipelineFilterState {
  selectedStage: PipelineStage | 'all';
  setSelectedStage: (stage: PipelineStage | 'all') => void;
  reset: () => void;
}

export const usePipelineStore = create<PipelineFilterState>((set) => ({
  selectedStage: 'all',
  setSelectedStage: (selectedStage) => set({ selectedStage }),
  reset: () => set({ selectedStage: 'all' }),
}));
