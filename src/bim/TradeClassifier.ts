import type { TradeGroupSummary, TradeId } from './types';

export interface TradeDefinition {
  id: TradeId;
  label: string;
  color: string;
}

export const TRADE_DEFINITIONS: TradeDefinition[] = [
  { id: 'gros-oeuvre', label: 'Gros œuvre', color: '#94a3b8' },
  { id: 'menuiseries', label: 'Menuiseries', color: '#38bdf8' },
  { id: 'plomberie-cvc', label: 'Plomberie-CVC', color: '#10b981' },
  { id: 'electricite', label: 'Électricité', color: '#f59e0b' },
  { id: 'peinture', label: 'Peinture & Finitions', color: '#f472b6' },
  { id: 'autres', label: 'Autres', color: '#64748b' },
];

export interface ElementClassificationInput {
  ifcType: string;
  name?: string;
  objectType?: string;
  material?: string;
  layerName?: string;
  psetText?: string;
}

const ELECTRICITE_CLASSES = new Set([
  'IFCCABLECARRIERSEGMENT',
  'IFCCABLECARRIERFITTING',
  'IFCCABLESEGMENT',
  'IFCCABLEFITTING',
  'IFCLIGHTFIXTURE',
  'IFCELECTRICAPPLIANCE',
  'IFCOUTLET',
  'IFCSWITCHINGDEVICE',
  'IFCJUNCTIONBOX',
  'IFCELECTRICDISTRIBUTIONBOARD',
  'IFCTRANSFORMER',
]);

const PLOMBERIE_CVC_CLASSES = new Set([
  'IFCPIPESEGMENT',
  'IFCPIPEFITTING',
  'IFCDUCTSEGMENT',
  'IFCDUCTFITTING',
  'IFCAIRTERMINAL',
  'IFCSANITARYTERMINAL',
  'IFCPUMP',
  'IFCFAN',
  'IFCBOILER',
  'IFCCHILLER',
  'IFCVALVE',
  'IFCSPACEHEATER',
  'IFCFLOWMETER',
]);

const MEP_GENERIC_CLASSES = new Set([
  'IFCFLOWTERMINAL',
  'IFCFLOWSEGMENT',
  'IFCFLOWFITTING',
  'IFCFLOWCONTROLLER',
  'IFCFLOWMOVINGDEVICE',
  'IFCFLOWSTORAGEUNIT',
  'IFCDISTRIBUTIONELEMENT',
]);

const MENUISERIES_CLASSES = new Set([
  'IFCDOOR',
  'IFCDOORSTANDARDCASE',
  'IFCWINDOW',
  'IFCWINDOWSTANDARDCASE',
  'IFCCURTAINWALL',
]);

const GROS_OEUVRE_CLASSES = new Set([
  'IFCWALL',
  'IFCWALLSTANDARDCASE',
  'IFCSLAB',
  'IFCCOLUMN',
  'IFCBEAM',
  'IFCFOOTING',
  'IFCPILE',
  'IFCROOF',
  'IFCSTAIR',
  'IFCSTAIRFLIGHT',
  'IFCRAMP',
  'IFCRAMPFLIGHT',
  'IFCRAILING',
]);

const ELEC_KEYWORDS =
  /\b(elec|élec|electric|luminaire|light|prise|socket|cable|câble|courant|tableau|disjoncteur|interrupteur|switch)\b/i;

const PLUMBING_HVAC_KEYWORDS =
  /\b(plomb|cvc|hvac|ventilation|gaine|duct|tuyau|pipe|sanitaire|lavabo|wc|radiateur|chaudière|chaudiere|pompe|vanne|clim|eau)\b/i;

const PAINT_KEYWORDS =
  /\b(peinture|paint|enduit|revêtement|revetement|finition|plâtre|platre|placo|carrelage|faïence|faience)\b/i;

const JOINERY_KEYWORDS =
  /\b(porte|fenêtre|fenetre|menuiserie|vitrage|volet|baie|door|window)\b/i;

/**
 * Attribue un lot métier BTP à un élément IFC en croisant
 * sa classe IFC, ses propriétés, son calque et son matériau.
 */
export function classifyElementTrade(input: ElementClassificationInput): TradeId {
  const ifcType = input.ifcType.toUpperCase();
  const haystack = [
    input.name,
    input.objectType,
    input.material,
    input.layerName,
    input.psetText,
  ]
    .filter(Boolean)
    .join(' ');

  if (ELECTRICITE_CLASSES.has(ifcType)) return 'electricite';
  if (PLOMBERIE_CVC_CLASSES.has(ifcType)) return 'plomberie-cvc';

  if (MEP_GENERIC_CLASSES.has(ifcType)) {
    if (ELEC_KEYWORDS.test(haystack)) return 'electricite';
    return 'plomberie-cvc';
  }

  if (ifcType === 'IFCCOVERING') {
    if (PAINT_KEYWORDS.test(haystack)) return 'peinture';
    return 'peinture';
  }

  if (MENUISERIES_CLASSES.has(ifcType)) return 'menuiseries';

  // Mots-clés prioritaires sur des éléments génériques (IfcBuildingElementProxy, etc.)
  if (ELEC_KEYWORDS.test(haystack)) return 'electricite';
  if (PLUMBING_HVAC_KEYWORDS.test(haystack)) return 'plomberie-cvc';
  if (PAINT_KEYWORDS.test(haystack)) return 'peinture';
  if (JOINERY_KEYWORDS.test(haystack)) return 'menuiseries';

  if (GROS_OEUVRE_CLASSES.has(ifcType)) return 'gros-oeuvre';

  return 'autres';
}

export function buildTradeGroups(
  elements: Array<{ expressID: number; tradeId: TradeId }>,
): TradeGroupSummary[] {
  const byTrade = new Map<TradeId, number[]>();
  for (const def of TRADE_DEFINITIONS) {
    byTrade.set(def.id, []);
  }

  for (const el of elements) {
    byTrade.get(el.tradeId)?.push(el.expressID);
  }

  return TRADE_DEFINITIONS.map((def) => ({
    id: def.id,
    label: def.label,
    color: def.color,
    elementIds: byTrade.get(def.id) ?? [],
  })).filter((g) => g.elementIds.length > 0);
}

export function getTradeLabel(tradeId: TradeId): string {
  return (
    TRADE_DEFINITIONS.find((d) => d.id === tradeId)?.label ?? 'Autres'
  );
}
