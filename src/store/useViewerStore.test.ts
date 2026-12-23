import { describe, it, expect, beforeEach } from 'vitest';
import { DEFAULT_MODEL_UNITS } from '../bim/PropertyExtractor';
import { useViewerStore } from './useViewerStore';

describe('useViewerStore', () => {
  beforeEach(() => {
    useViewerStore.getState().reset();
  });

  it('starts in idle state', () => {
    const state = useViewerStore.getState();
    expect(state.status).toBe('idle');
    expect(state.stats).toBeNull();
    expect(state.error).toBeNull();
    expect(state.selectedExpressId).toBeNull();
  });

  it('transitions from loading to ready with model stats', () => {
    useViewerStore.getState().startLoading('duplex.ifc');
    expect(useViewerStore.getState().status).toBe('loading');
    expect(useViewerStore.getState().progress?.percent).toBe(5);

    useViewerStore.getState().setProgress({
      phase: 'parsing',
      percent: 55,
      message: 'Extraction…',
    });
    expect(useViewerStore.getState().progress?.percent).toBe(55);

    useViewerStore.getState().setReady({
      fileName: 'duplex.ifc',
      meshCount: 120,
      elementCount: 45,
      parseTimeMs: 320,
      units: DEFAULT_MODEL_UNITS,
    });

    const readyState = useViewerStore.getState();
    expect(readyState.status).toBe('ready');
    expect(readyState.stats?.elementCount).toBe(45);
    expect(readyState.progress?.percent).toBe(100);
  });

  it('records error and clears progress when loading fails', () => {
    useViewerStore.getState().startLoading('corrupted.ifc');
    useViewerStore.getState().setError('Fichier IFC invalide');

    const errState = useViewerStore.getState();
    expect(errState.status).toBe('error');
    expect(errState.error).toBe('Fichier IFC invalide');
    expect(errState.progress).toBeNull();
  });

  it('handles element selection and ignores stale async property responses', () => {
    useViewerStore.getState().setSelectedElement(47);
    expect(useViewerStore.getState().selectedExpressId).toBe(47);
    expect(useViewerStore.getState().isLoadingProperties).toBe(true);

    // L'utilisateur clique sur un autre élément avant la réponse du premier
    useViewerStore.getState().setSelectedElement(53);

    useViewerStore.getState().setSelectedProperties(47, {
      expressID: 47,
      ifcType: 'IFCWALLSTANDARDCASE',
      name: 'Mur Sud',
      globalId: 'guid-47',
      propertySets: [],
      quantities: {},
    });

    // La réponse obsolète pour #47 ne doit pas écraser #53
    expect(useViewerStore.getState().selectedExpressId).toBe(53);
    expect(useViewerStore.getState().selectedProperties).toBeNull();
    expect(useViewerStore.getState().isLoadingProperties).toBe(true);

    useViewerStore.getState().setSelectedProperties(53, {
      expressID: 53,
      ifcType: 'IFCWALLSTANDARDCASE',
      name: 'Mur Nord',
      globalId: 'guid-53',
      propertySets: [],
      quantities: {},
    });

    expect(useViewerStore.getState().selectedProperties?.name).toBe('Mur Nord');
    expect(useViewerStore.getState().isLoadingProperties).toBe(false);
  });

  it('toggles visibility, isolates elements, and resets all visibility', () => {
    useViewerStore.getState().setReady(
      {
        fileName: 'test.ifc',
        meshCount: 3,
        elementCount: 3,
        parseTimeMs: 50,
        units: DEFAULT_MODEL_UNITS,
      },
      {
        expressID: 1,
        ifcType: 'IFCPROJECT',
        name: 'Projet',
        hasGeometry: false,
        children: [],
        elementIds: [10, 20, 30],
      },
    );

    // Masquer [10, 20]
    useViewerStore.getState().toggleElementsVisibility([10, 20]);
    expect(Array.from(useViewerStore.getState().hiddenExpressIds)).toEqual([
      10, 20,
    ]);

    // Réafficher [10, 20]
    useViewerStore.getState().toggleElementsVisibility([10, 20]);
    expect(useViewerStore.getState().hiddenExpressIds.size).toBe(0);

    // Isoler [20] -> masque 10 et 30
    useViewerStore.getState().isolateElements([20]);
    expect(Array.from(useViewerStore.getState().hiddenExpressIds)).toEqual([
      10, 30,
    ]);

    // Tout réafficher
    useViewerStore.getState().showAllElements();
    expect(useViewerStore.getState().hiddenExpressIds.size).toBe(0);
  });
});
