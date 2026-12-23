import { create } from 'zustand';
import type {
  IfcElementProperties,
  LoadProgress,
  LoadStatus,
  ModelStats,
  SpatialNode,
  TradeGroupSummary,
} from '../bim/types';

interface ViewerState {
  status: LoadStatus;
  progress: LoadProgress | null;
  error: string | null;
  stats: ModelStats | null;
  spatialTree: SpatialNode | null;
  tradeGroups: TradeGroupSummary[];
  allElementIds: number[];
  hiddenExpressIds: Set<number>;

  selectedExpressId: number | null;
  selectedProperties: IfcElementProperties | null;
  isLoadingProperties: boolean;

  startLoading: (fileName: string) => void;
  setProgress: (progress: LoadProgress) => void;
  setReady: (
    stats: ModelStats,
    spatialTree?: SpatialNode | null,
    tradeGroups?: TradeGroupSummary[],
  ) => void;
  setError: (message: string) => void;
  setSelectedElement: (expressID: number | null) => void;
  setSelectedProperties: (
    expressID: number,
    properties: IfcElementProperties | null,
  ) => void;
  toggleElementsVisibility: (elementIds: number[]) => void;
  isolateElements: (elementIds: number[]) => void;
  showAllElements: () => void;
  reset: () => void;
}

export const useViewerStore = create<ViewerState>((set, get) => ({
  status: 'idle',
  progress: null,
  error: null,
  stats: null,
  spatialTree: null,
  tradeGroups: [],
  allElementIds: [],
  hiddenExpressIds: new Set<number>(),
  selectedExpressId: null,
  selectedProperties: null,
  isLoadingProperties: false,

  startLoading: (fileName) =>
    set({
      status: 'loading',
      error: null,
      stats: null,
      spatialTree: null,
      tradeGroups: [],
      allElementIds: [],
      hiddenExpressIds: new Set<number>(),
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

  setReady: (stats, spatialTree = null, tradeGroups = []) => {
    const idSet = new Set<number>(spatialTree?.elementIds ?? []);
    for (const group of tradeGroups) {
      for (const id of group.elementIds) idSet.add(id);
    }
    set({
      status: 'ready',
      stats,
      spatialTree,
      tradeGroups,
      allElementIds: Array.from(idSet),
      hiddenExpressIds: new Set<number>(),
      error: null,
      selectedExpressId: null,
      selectedProperties: null,
      isLoadingProperties: false,
      progress: {
        phase: 'done',
        percent: 100,
        message: 'Maquette prête',
      },
    });
  },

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
    if (get().selectedExpressId !== expressID) return;
    set({
      selectedProperties: properties,
      isLoadingProperties: false,
    });
  },

  toggleElementsVisibility: (elementIds) => {
    if (elementIds.length === 0) return;
    const next = new Set(get().hiddenExpressIds);
    const allHidden = elementIds.every((id) => next.has(id));
    if (allHidden) {
      for (const id of elementIds) next.delete(id);
    } else {
      for (const id of elementIds) next.add(id);
    }
    set({ hiddenExpressIds: next });
  },

  isolateElements: (elementIds) => {
    const keep = new Set(elementIds);
    const next = new Set<number>();
    for (const id of get().allElementIds) {
      if (!keep.has(id)) next.add(id);
    }
    set({ hiddenExpressIds: next });
  },

  showAllElements: () => {
    if (get().hiddenExpressIds.size === 0) return;
    set({ hiddenExpressIds: new Set<number>() });
  },

  reset: () =>
    set({
      status: 'idle',
      progress: null,
      error: null,
      stats: null,
      spatialTree: null,
      tradeGroups: [],
      allElementIds: [],
      hiddenExpressIds: new Set<number>(),
      selectedExpressId: null,
      selectedProperties: null,
      isLoadingProperties: false,
    }),
}));
