export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface LoadProgress {
  phase: 'reading' | 'parsing' | 'building' | 'done';
  percent: number;
  message: string;
}

export interface ModelStats {
  fileName: string;
  meshCount: number;
  elementCount: number;
  parseTimeMs: number;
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
