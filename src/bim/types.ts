export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface LoadProgress {
  phase: 'reading' | 'parsing' | 'building' | 'done';
  percent: number;
  message: string;
}

export interface ModelUnits {
  lengthFactorToMetres: number;
  areaFactorToSqMetres: number;
  volumeFactorToCubicMetres: number;
  lengthSymbol: string;
  areaSymbol: string;
  volumeSymbol: string;
}

export type TradeId =
  | 'gros-oeuvre'
  | 'menuiseries'
  | 'plomberie-cvc'
  | 'electricite'
  | 'peinture'
  | 'autres';

export interface TradeGroupSummary {
  id: TradeId;
  label: string;
  color: string;
  elementIds: number[];
}

export interface SpatialNode {
  expressID: number;
  ifcType: string;
  name: string;
  elevation?: number;
  hasGeometry: boolean;
  children: SpatialNode[];
  elementIds: number[];
}

export interface ModelStats {
  fileName: string;
  meshCount: number;
  elementCount: number;
  parseTimeMs: number;
  units: ModelUnits;
}

export interface IfcPropertyItem {
  name: string;
  value: string;
}

export interface IfcPropertySetGroup {
  name: string;
  properties: IfcPropertyItem[];
}

export interface IfcQuantitySummary {
  areaSqM?: number;
  volumeCubicM?: number;
  lengthM?: number;
  widthM?: number;
  heightM?: number;
}

export interface IfcElementProperties {
  expressID: number;
  ifcType: string;
  name: string;
  globalId: string;
  description?: string;
  objectType?: string;
  material?: string;
  propertySets: IfcPropertySetGroup[];
  quantities: IfcQuantitySummary;
}

/**
 * Données géométriques transférables produites par le Web Worker web-ifc
 * pour chaque mesh IFC (avec expressID et matrice de transformation).
 */
export interface ParsedIfcMesh {
  expressID: number;
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  color: [number, number, number, number];
  flatTransformation: number[];
}
