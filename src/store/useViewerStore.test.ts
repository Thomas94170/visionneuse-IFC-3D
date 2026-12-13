import { describe, it, expect, beforeEach } from 'vitest';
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
});
