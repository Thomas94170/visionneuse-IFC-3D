import { X, Layers, Info, Ruler, Loader2 } from 'lucide-react';
import { useViewerStore } from '../store/useViewerStore';

interface PropertiesPanelProps {
  onClearSelection: () => void;
}

export function PropertiesPanel({ onClearSelection }: PropertiesPanelProps) {
  const {
    status,
    stats,
    selectedExpressId,
    selectedProperties,
    isLoadingProperties,
  } = useViewerStore();

  if (status !== 'ready' || selectedExpressId === null) return null;

  return (
    <aside className="fixed top-16 right-3 bottom-3 z-20 w-80 max-w-[calc(100vw-1.5rem)] flex flex-col rounded-xl border border-slate-800 bg-slate-900/92 shadow-2xl backdrop-blur-md overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <Info className="h-4 w-4 shrink-0 text-sky-400" />
          <h2 className="text-sm font-semibold text-slate-100 truncate">
            Propriétés
          </h2>
        </div>
        <button
          type="button"
          onClick={onClearSelection}
          className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors cursor-pointer"
          title="Fermer l'inspecteur"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {isLoadingProperties ? (
          <div className="flex items-center justify-center gap-2 py-8 text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
            <span>Lecture des propriétés IFC…</span>
          </div>
        ) : !selectedProperties ? (
          <p className="text-slate-400">
            Aucune propriété disponible pour l&apos;élément #{selectedExpressId}.
          </p>
        ) : (
          <>
            <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-sky-500/15 px-2 py-0.5 text-[11px] font-medium text-sky-300">
                  {selectedProperties.ifcType}
                </span>
                <span className="text-[11px] text-slate-500">
                  #{selectedProperties.expressID}
                </span>
              </div>
              <p className="text-sm font-semibold text-slate-100 break-words">
                {selectedProperties.name}
              </p>
              {selectedProperties.description && (
                <p className="text-slate-400">{selectedProperties.description}</p>
              )}
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 pt-2 border-t border-slate-800/80">
                <dt className="text-slate-500">GlobalId</dt>
                <dd className="text-slate-300 font-mono text-[11px] truncate" title={selectedProperties.globalId}>
                  {selectedProperties.globalId || '—'}
                </dd>

                <dt className="text-slate-500">Matériau</dt>
                <dd className="text-slate-200 flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>{selectedProperties.material || 'Non renseigné'}</span>
                </dd>

                {stats && (
                  <>
                    <dt className="text-slate-500">Unité modèle</dt>
                    <dd className="text-slate-300">
                      {stats.units.lengthSymbol} / {stats.units.areaSymbol} /{' '}
                      {stats.units.volumeSymbol}
                    </dd>
                  </>
                )}
              </dl>
            </div>

            {(selectedProperties.quantities.areaSqM !== undefined ||
              selectedProperties.quantities.volumeCubicM !== undefined ||
              selectedProperties.quantities.lengthM !== undefined) && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <Ruler className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Quantités (SI)</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {selectedProperties.quantities.areaSqM !== undefined && (
                    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
                      <div className="text-[11px] text-slate-500">Surface</div>
                      <div className="text-sm font-semibold text-emerald-300">
                        {selectedProperties.quantities.areaSqM.toFixed(2)} m²
                      </div>
                    </div>
                  )}
                  {selectedProperties.quantities.volumeCubicM !== undefined && (
                    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
                      <div className="text-[11px] text-slate-500">Volume</div>
                      <div className="text-sm font-semibold text-emerald-300">
                        {selectedProperties.quantities.volumeCubicM.toFixed(3)} m³
                      </div>
                    </div>
                  )}
                  {selectedProperties.quantities.lengthM !== undefined && (
                    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
                      <div className="text-[11px] text-slate-500">Longueur</div>
                      <div className="text-sm font-semibold text-emerald-300">
                        {selectedProperties.quantities.lengthM.toFixed(2)} m
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {selectedProperties.propertySets.map((pset) => (
              <div key={pset.name} className="space-y-1.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {pset.name}
                </h3>
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 divide-y divide-slate-800/70">
                  {pset.properties.map((prop) => (
                    <div
                      key={`${pset.name}-${prop.name}`}
                      className="flex items-center justify-between gap-2 px-3 py-1.5"
                    >
                      <span className="text-slate-400 truncate" title={prop.name}>
                        {prop.name}
                      </span>
                      <span
                        className="text-slate-200 font-medium text-right shrink-0 max-w-[55%] truncate"
                        title={prop.value}
                      >
                        {prop.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </aside>
  );
}
