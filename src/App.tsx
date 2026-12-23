import { useEffect, useRef, useCallback, type DragEvent } from 'react';
import { ViewerEngine } from './engine/ViewerEngine';
import { useViewerStore } from './store/useViewerStore';
import { createSampleIfcBuffer } from './bim/sampleIfc';
import { DropzoneOverlay } from './components/DropzoneOverlay';
import { TopToolbar } from './components/TopToolbar';
import { PropertiesPanel } from './components/PropertiesPanel';
import { SpatialTreePanel } from './components/SpatialTreePanel';
import { TradeFilterBar } from './components/TradeFilterBar';

export function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ViewerEngine | null>(null);
  const {
    hiddenExpressIds,
    startLoading,
    setProgress,
    setReady,
    setError,
    setSelectedElement,
    setSelectedProperties,
  } = useViewerStore();

  useEffect(() => {
    engineRef.current?.setHiddenExpressIds(hiddenExpressIds);
  }, [hiddenExpressIds]);

  const handleElementSelected = useCallback(
    async (expressID: number | null) => {
      setSelectedElement(expressID);
      if (expressID === null) return;
      const props = await engineRef.current?.getElementProperties(expressID);
      setSelectedProperties(expressID, props ?? null);
    },
    [setSelectedElement, setSelectedProperties],
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const engine = new ViewerEngine(container, {
      onSelectElement: (expressID) => {
        void handleElementSelected(expressID);
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleElementSelected]);

  const loadBuffer = useCallback(
    async (buffer: ArrayBuffer, fileName: string) => {
      const engine = engineRef.current;
      if (!engine) return;

      startLoading(fileName);
      try {
        const { stats, spatialTree, tradeGroups } = await engine.loadIfcBuffer(
          buffer,
          fileName,
          {
            onProgress: setProgress,
          },
        );
        setReady(stats, spatialTree, tradeGroups);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Impossible de charger le fichier IFC.';
        setError(message);
      }
    },
    [startLoading, setProgress, setReady, setError],
  );

  const handleFileSelected = useCallback(
    async (file: File) => {
      if (!file.name.toLowerCase().endsWith('.ifc')) {
        setError('Format non supporté : veuillez sélectionner un fichier .ifc.');
        return;
      }
      const buffer = await file.arrayBuffer();
      await loadBuffer(buffer, file.name);
    },
    [loadBuffer, setError],
  );

  const handleLoadSample = useCallback(async () => {
    const buffer = createSampleIfcBuffer();
    await loadBuffer(buffer, 'pavillon-exemple-ifc2x3.ifc');
  }, [loadBuffer]);

  const handleFitView = useCallback(() => {
    engineRef.current?.fitToModel();
  }, []);

  const handleClearSelection = useCallback(() => {
    engineRef.current?.selectByExpressId(null);
    setSelectedElement(null);
  }, [setSelectedElement]);

  const handleSelectFromTree = useCallback(
    (expressID: number) => {
      engineRef.current?.selectByExpressId(expressID);
      void handleElementSelected(expressID);
    },
    [handleElementSelected],
  );

  const handleViewportDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const handleViewportDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFileSelected(file);
    }
  };

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-slate-950"
      onDragOver={handleViewportDragOver}
      onDrop={handleViewportDrop}
    >
      <div ref={containerRef} className="h-full w-full" />

      <TopToolbar
        onFileSelected={handleFileSelected}
        onFitView={handleFitView}
        onLoadSample={handleLoadSample}
      />

      <SpatialTreePanel onSelectFromTree={handleSelectFromTree} />

      <PropertiesPanel onClearSelection={handleClearSelection} />

      <TradeFilterBar />

      <DropzoneOverlay
        onFileSelected={handleFileSelected}
        onLoadSample={handleLoadSample}
      />
    </div>
  );
}

export default App;
