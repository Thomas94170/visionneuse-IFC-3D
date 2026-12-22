import { useRef, type ChangeEvent } from 'react';
import { FolderOpen, Maximize2, Box } from 'lucide-react';
import { useViewerStore } from '../store/useViewerStore';

interface TopToolbarProps {
  onFileSelected: (file: File) => void;
  onFitView: () => void;
  onLoadSample: () => void;
}

export function TopToolbar({
  onFileSelected,
  onFitView,
  onLoadSample,
}: TopToolbarProps) {
  const { status, stats } = useViewerStore();
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFileSelected(file);
    e.target.value = '';
  };

  return (
    <header className="fixed top-3 left-1/2 z-20 -translate-x-1/2 flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 shadow-xl backdrop-blur-md">
      <div className="flex items-center gap-2 pr-2 border-r border-slate-800">
        <Box className="h-4 w-4 text-sky-400" />
        <span className="text-xs font-semibold tracking-wide text-slate-200 hidden sm:inline">
          Visionneuse IFC
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".ifc"
        onChange={handleFileChange}
        className="hidden"
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
        title="Ouvrir un fichier .ifc"
      >
        <FolderOpen className="h-3.5 w-3.5 text-sky-400" />
        <span>Ouvrir .ifc</span>
      </button>

      <button
        type="button"
        onClick={onLoadSample}
        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
        title="Charger la maquette d'exemple"
      >
        <span>Exemple</span>
      </button>

      {status === 'ready' && (
        <button
          type="button"
          onClick={onFitView}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
          title="Recentrer la caméra sur la maquette"
        >
          <Maximize2 className="h-3.5 w-3.5 text-sky-400" />
          <span className="hidden sm:inline">Recentrer</span>
        </button>
      )}

      {stats && (
        <div className="hidden md:flex items-center gap-2 pl-2 border-l border-slate-800 text-[11px] text-slate-400">
          <span className="truncate max-w-[160px] text-slate-200" title={stats.fileName}>
            {stats.fileName}
          </span>
          <span>•</span>
          <span>{stats.elementCount} éléments</span>
          <span>•</span>
          <span>{stats.parseTimeMs} ms</span>
        </div>
      )}
    </header>
  );
}
