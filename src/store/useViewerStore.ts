import { create } from 'zustand';
import type { LoadProgress, LoadStatus, ModelStats } from '../bim/types';

interface ViewerState {
  status: LoadStatus;
  progress: LoadProgress | null;
  error: string | null;
  stats: ModelStats | null;
  startLoading: (fileName: string) => void;
  setProgress: (progress: LoadProgress) => void;
  setReady: (stats: ModelStats) => void;
  setError: (message: string) => void;
  reset: () => void;
}

export const useViewerStore = create<ViewerState>((set) => ({
  status: 'idle',
  progress: null,
  error: null,
  stats: null,

  startLoading: (fileName) =>
    set({
      status: 'loading',
      error: null,
      stats: null,
      progress: {
        phase: 'reading',
        percent: 5,
        message: `Lecture de ${fileName}…`,
      },
    }),

  setProgress: (progress) => set({ progress }),

  setReady: (stats) =>
    set({
      status: 'ready',
      stats,
      error: null,
      progress: {
        phase: 'done',
        percent: 100,
        message: 'Maquette prête',
      },
    }),

  setError: (message) =>
    set({
      status: 'error',
      error: message,
      progress: null,
    }),

  reset: () =>
    set({
      status: 'idle',
      progress: null,
      error: null,
      stats: null,
    }),
}));
