import { create } from 'zustand';
import type {
  IfcElementProperties,
  LoadProgress,
  LoadStatus,
  ModelStats,
} from '../bim/types';

interface ViewerState {
  status: LoadStatus;
  progress: LoadProgress | null;
  error: string | null;
  stats: ModelStats | null;

  selectedExpressId: number | null;
  selectedProperties: IfcElementProperties | null;
  isLoadingProperties: boolean;

  startLoading: (fileName: string) => void;
  setProgress: (progress: LoadProgress) => void;
  setReady: (stats: ModelStats) => void;
  setError: (message: string) => void;
  setSelectedElement: (expressID: number | null) => void;
  setSelectedProperties: (
    expressID: number,
    properties: IfcElementProperties | null,
  ) => void;
  reset: () => void;
}

export const useViewerStore = create<ViewerState>((set, get) => ({
  status: 'idle',
  progress: null,
  error: null,
  stats: null,
  selectedExpressId: null,
  selectedProperties: null,
  isLoadingProperties: false,

  startLoading: (fileName) =>
    set({
      status: 'loading',
      error: null,
      stats: null,
      selectedExpressId: null,
      selectedProperties: null,
      isLoadingProperties: false,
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
      selectedExpressId: null,
      selectedProperties: null,
      isLoadingProperties: false,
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

  setSelectedElement: (expressID) =>
    set({
      selectedExpressId: expressID,
      selectedProperties: null,
      isLoadingProperties: expressID !== null,
    }),

  setSelectedProperties: (expressID, properties) => {
    // Ignore les réponses obsolètes si l'utilisateur a cliqué ailleurs entre-temps
    if (get().selectedExpressId !== expressID) return;
    set({
      selectedProperties: properties,
      isLoadingProperties: false,
    });
  },

  reset: () =>
    set({
      status: 'idle',
      progress: null,
      error: null,
      stats: null,
      selectedExpressId: null,
      selectedProperties: null,
      isLoadingProperties: false,
    }),
}));
