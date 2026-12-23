import { Focus, RotateCcw } from 'lucide-react';
import { useViewerStore } from '../store/useViewerStore';

export function TradeFilterBar() {
  const {
    status,
    tradeGroups,
    hiddenExpressIds,
    toggleElementsVisibility,
    isolateElements,
    showAllElements,
  } = useViewerStore();

  if (status !== 'ready' || tradeGroups.length === 0) return null;

  return (
    <div className="fixed bottom-3 left-1/2 z-20 -translate-x-1/2 max-w-[calc(100vw-2rem)] flex items-center gap-1.5 overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 shadow-xl backdrop-blur-md">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 pr-1.5 border-r border-slate-800 shrink-0">
        Lots BTP
      </span>

      {tradeGroups.map((group) => {
        const allHidden = group.elementIds.every((id) =>
          hiddenExpressIds.has(id),
        );
        const someHidden =
          !allHidden &&
          group.elementIds.some((id) => hiddenExpressIds.has(id));

        return (
          <div
            key={group.id}
            className={`group flex items-center rounded-lg border text-xs transition-colors shrink-0 ${
              allHidden
                ? 'border-slate-800 bg-slate-950/60 text-slate-500'
                : someHidden
                  ? 'border-amber-500/40 bg-slate-800/80 text-slate-200'
                  : 'border-slate-700 bg-slate-800 text-slate-100'
            }`}
          >
            <button
              type="button"
              onClick={() => toggleElementsVisibility(group.elementIds)}
              className="flex items-center gap-1.5 px-2.5 py-1 cursor-pointer"
              title={
                allHidden
                  ? `Afficher le lot ${group.label}`
                  : `Masquer le lot ${group.label}`
              }
            >
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  allHidden ? 'opacity-30' : ''
                }`}
                style={{ backgroundColor: group.color }}
              />
              <span className={allHidden ? 'line-through' : ''}>
                {group.label}
              </span>
              <span className="text-[10px] text-slate-400">
                ({group.elementIds.length})
              </span>
            </button>

            <button
              type="button"
              onClick={() => isolateElements(group.elementIds)}
              className="pr-2 pl-0.5 py-1 text-slate-400 hover:text-sky-300 cursor-pointer"
              title={`Isoler le lot ${group.label}`}
            >
              <Focus className="h-3 w-3" />
            </button>
          </div>
        );
      })}

      {hiddenExpressIds.size > 0 && (
        <button
          type="button"
          onClick={showAllElements}
          className="inline-flex items-center gap-1 rounded-lg bg-sky-500/15 px-2.5 py-1 text-xs font-medium text-sky-300 hover:bg-sky-500/25 transition-colors shrink-0 cursor-pointer"
          title="Réafficher tous les lots"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Tous</span>
        </button>
      )}
    </div>
  );
}
