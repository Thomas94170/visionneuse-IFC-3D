import { describe, it, expect } from 'vitest';
import { buildSpatialTreeFromGraph, type RawSpatialEntity } from './SpatialTree';

describe('buildSpatialTreeFromGraph', () => {
  it('builds Project -> Site -> Building -> Storeys sorted by elevation and computes elementIds', () => {
    const entities = new Map<number, RawSpatialEntity>([
      [1, { expressID: 1, ifcType: 'IFCPROJECT', name: 'Projet Test' }],
      [2, { expressID: 2, ifcType: 'IFCSITE', name: 'Terrain' }],
      [3, { expressID: 3, ifcType: 'IFCBUILDING', name: 'Bâtiment A' }],
      [10, { expressID: 10, ifcType: 'IFCBUILDINGSTOREY', name: 'R+1', elevation: 3.0 }],
      [11, { expressID: 11, ifcType: 'IFCBUILDINGSTOREY', name: 'RDC', elevation: 0.0 }],
      [12, { expressID: 12, ifcType: 'IFCBUILDINGSTOREY', name: 'Sous-sol', elevation: -2.8 }],
      [100, { expressID: 100, ifcType: 'IFCWALL', name: 'Mur RDC' }],
      [101, { expressID: 101, ifcType: 'IFCSLAB', name: 'Dalle RDC' }],
      [200, { expressID: 200, ifcType: 'IFCWALL', name: 'Mur R+1' }],
      [300, { expressID: 300, ifcType: 'IFCSLAB', name: 'Radier' }],
    ]);

    const aggregates = new Map<number, number[]>([
      [1, [2]],
      [2, [3]],
      [3, [10, 11, 12]],
    ]);

    const contained = new Map<number, number[]>([
      [11, [100, 101]],
      [10, [200]],
      [12, [300]],
    ]);

    const geometryIds = new Set<number>([100, 101, 200, 300]);

    const tree = buildSpatialTreeFromGraph({
      rootId: 1,
      entities,
      aggregates,
      contained,
      geometryIds,
    });

    expect(tree).not.toBeNull();
    expect(tree?.name).toBe('Projet Test');
    expect(tree?.elementIds).toEqual(expect.arrayContaining([100, 101, 200, 300]));
    expect(tree?.elementIds).toHaveLength(4);

    const building = tree?.children[0]?.children[0];
    expect(building?.ifcType).toBe('IFCBUILDING');
    // Les étages doivent être triés par élévation croissante : Sous-sol (-2.8), RDC (0), R+1 (3)
    expect(building?.children.map((s) => s.name)).toEqual([
      'Sous-sol',
      'RDC',
      'R+1',
    ]);

    const rdc = building?.children[1];
    expect(rdc?.elementIds).toEqual(expect.arrayContaining([100, 101]));
    expect(rdc?.children.map((e) => e.name)).toEqual(['Dalle RDC', 'Mur RDC']);
  });

  it('returns null when rootId is null', () => {
    const tree = buildSpatialTreeFromGraph({
      rootId: null,
      entities: new Map(),
      aggregates: new Map(),
      contained: new Map(),
      geometryIds: new Set(),
    });
    expect(tree).toBeNull();
  });
});
