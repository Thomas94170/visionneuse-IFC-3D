import { useRef, useState, type DragEvent, type ChangeEvent } from 'react';
import { Upload, Box, Loader2, AlertCircle } from 'lucide-react';
import { useViewerStore } from '../store/useViewerStore';

interface DropzoneOverlayProps {
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
}

export function DropzoneOverlay({ onFileSelected, onLoadSample }: DropzoneOverlayProps) {
  const { status, progress, error } = useViewerStore();
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  if (status === 'ready') return null;

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFileSelected(file);
    e.target.value = '';
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-6"
    >
      <div
        className={`w-full max-w-lg rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
          isDragging
            ? 'border-sky-400 bg-sky-950/40'
            : 'border-slate-700 bg-slate-900/90'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".ifc"
          onChange={handleFileChange}
          className="hidden"
        />

        {status === 'loading' && progress ? (
          <div className="space-y-4">
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-sky-400" />
            <div className="space-y-1">
              <p className="text-base font-medium text-slate-100">{progress.message}</p>
              <p className="text-xs text-slate-400">{progress.percent}%</p>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-sky-500 transition-all duration-200"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              <Upload className="h-7 w-7" />
            </div>

            <div className="space-y-2">
              <h1 className="text-xl font-semibold text-slate-100">
                Visionneuse IFC 3D
              </h1>
              <p className="text-sm text-slate-400">
                Glissez-déposez un fichier <code className="text-sky-300">.ifc</code>{' '}
                ici pour l&apos;afficher en 3D directement dans votre navigateur.
              </p>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-950/50 p-3 text-left text-xs text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-medium text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                Choisir un fichier .ifc
              </button>

              <button
                type="button"
                onClick={onLoadSample}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <Box className="h-4 w-4 text-sky-400" />
                Charger un modèle d&apos;exemple
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Traitement 100 % local (WebAssembly + Three.js) — aucune donnée envoyée.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
