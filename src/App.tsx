import { useEffect, useRef, useCallback, type DragEvent } from 'react';
import { ViewerEngine } from './engine/ViewerEngine';
import { useViewerStore } from './store/useViewerStore';
import { createSampleIfcBuffer } from './bim/sampleIfc';
import { DropzoneOverlay } from './components/DropzoneOverlay';
import { TopToolbar } from './components/TopToolbar';

export function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ViewerEngine | null>(null);
  const { startLoading, setProgress, setReady, setError } = useViewerStore();

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const engine = new ViewerEngine(container);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const loadBuffer = useCallback(
    async (buffer: ArrayBuffer, fileName: string) => {
      const engine = engineRef.current;
      if (!engine) return;

      startLoading(fileName);
      try {
        const stats = await engine.loadIfcBuffer(buffer, fileName, {
          onProgress: setProgress,
        });
        setReady(stats);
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

      <DropzoneOverlay
        onFileSelected={handleFileSelected}
        onLoadSample={handleLoadSample}
      />
    </div>
  );
}

export default App;
