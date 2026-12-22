import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Focus,
  RotateCcw,
  Building2,
  Layers,
  Box,
} from 'lucide-react';
import type { SpatialNode } from '../bim/types';
import { useViewerStore } from '../store/useViewerStore';

interface SpatialTreePanelProps {
  onSelectFromTree: (expressID: number) => void;
}

function getNodeIcon(ifcType: string) {
  if (
    ifcType === 'IFCPROJECT' ||
    ifcType === 'IFCSITE' ||
    ifcType === 'IFCBUILDING'
  ) {
    return <Building2 className="h-3.5 w-3.5 shrink-0 text-sky-400" />;
  }
  if (ifcType === 'IFCBUILDINGSTOREY') {
    return <Layers className="h-3.5 w-3.5 shrink-0 text-amber-400" />;
  }
  return <Box className="h-3.5 w-3.5 shrink-0 text-slate-400" />;
}

interface TreeNodeRowProps {
  node: SpatialNode;
  depth: number;
  onSelectFromTree: (expressID: number) => void;
}

function TreeNodeRow({ node, depth, onSelectFromTree }: TreeNodeRowProps) {
  const [expanded, setExpanded] = useState(depth < 3);
  const {
    selectedExpressId,
    hiddenExpressIds,
    toggleElementsVisibility,
    isolateElements,
  } = useViewerStore();

  const hasChildren = node.children.length > 0;
  const isSelected = selectedExpressId === node.expressID;
  const hasElements = node.elementIds.length > 0;
  const allHidden =
    hasElements && node.elementIds.every((id) => hiddenExpressIds.has(id));
  const someHidden =
    hasElements &&
    !allHidden &&
    node.elementIds.some((id) => hiddenExpressIds.has(id));

  return (
    <div>
      <div
        className={`group flex items-center gap-1 rounded-md px-1.5 py-1 text-xs transition-colors ${
          isSelected
            ? 'bg-sky-500/20 text-sky-200'
            : 'text-slate-300 hover:bg-slate-800/80'
        }`}
        style={{ paddingLeft: `${depth * 12 + 6}px` }}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="rounded p-0.5 text-slate-500 hover:text-slate-200 cursor-pointer"
            aria-label={expanded ? 'Replier' : 'Déplier'}
          >
            {expanded ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
          </button>
        ) : (
          <span className="w-4 shrink-0" />
        )}

        <button
          type="button"
          onClick={() => {
            if (node.hasGeometry) {
              onSelectFromTree(node.expressID);
            } else if (hasChildren) {
              setExpanded((v) => !v);
            }
          }}
          className="flex flex-1 items-center gap-1.5 min-w-0 text-left cursor-pointer"
          title={`${node.name} (${node.ifcType})`}
        >
          {getNodeIcon(node.ifcType)}
          <span
            className={`truncate ${allHidden ? 'opacity-45 line-through' : ''}`}
          >
            {node.name}
          </span>
        </button>

        {hasElements && (
          <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100">
            <button
              type="button"
              onClick={() => isolateElements(node.elementIds)}
              className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-sky-300 cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
              title="Isoler"
            >
              <Focus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => toggleElementsVisibility(node.elementIds)}
              className={`rounded p-1 hover:bg-slate-700 cursor-pointer ${
                allHidden
                  ? 'text-rose-400'
                  : someHidden
                    ? 'text-amber-400'
                    : 'text-slate-400 hover:text-slate-100'
              }`}
              title={allHidden ? 'Afficher' : 'Masquer'}
            >
              {allHidden ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        )}
      </div>

      {hasChildren && expanded && (
        <div>
          {node.children.map((child) => (
            <TreeNodeRow
              key={child.expressID}
              node={child}
              depth={depth + 1}
              onSelectFromTree={onSelectFromTree}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function SpatialTreePanel({ onSelectFromTree }: SpatialTreePanelProps) {
  const { status, spatialTree, hiddenExpressIds, showAllElements } =
    useViewerStore();

  if (status !== 'ready' || !spatialTree) return null;

  return (
    <aside className="fixed top-16 left-3 bottom-3 z-20 w-72 max-w-[calc(100vw-1.5rem)] flex flex-col rounded-xl border border-slate-800 bg-slate-900/92 shadow-2xl backdrop-blur-md overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-sky-400" />
          <h2 className="text-sm font-semibold text-slate-100">
            Structure spatiale
          </h2>
        </div>

        {hiddenExpressIds.size > 0 && (
          <button
            type="button"
            onClick={showAllElements}
            className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2 py-1 text-[11px] font-medium text-sky-300 hover:bg-slate-700 transition-colors cursor-pointer"
            title="Réafficher tous les éléments masqués"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Tout afficher</span>
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        <TreeNodeRow
          node={spatialTree}
          depth={0}
          onSelectFromTree={onSelectFromTree}
        />
      </div>
    </aside>
  );
}
