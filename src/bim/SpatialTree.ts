import * as WebIFC from 'web-ifc';
import { readIfcScalar } from './PropertyExtractor';
import type { SpatialNode } from './types';

export interface RawSpatialEntity {
  expressID: number;
  ifcType: string;
  name: string;
  elevation?: number;
}

export interface SpatialGraphInput {
  rootId: number | null;
  entities: Map<number, RawSpatialEntity>;
  aggregates: Map<number, number[]>;
  contained: Map<number, number[]>;
  geometryIds: Set<number>;
}

/**
 * Construit un arbre spatial hiérarchique (Projet -> Site -> Bâtiment -> Étages -> Éléments)
 * à partir d'un graphe IFC plat, avec tri des étages par élévation croissante.
 */
export function buildSpatialTreeFromGraph(
  input: SpatialGraphInput,
): SpatialNode | null {
  if (input.rootId === null) return null;
  const visited = new Set<number>();

  const buildNode = (expressID: number): SpatialNode | null => {
    if (visited.has(expressID)) return null;
    visited.add(expressID);

    const entity = input.entities.get(expressID);
    if (!entity) return null;

    const childIds = [
      ...(input.aggregates.get(expressID) ?? []),
      ...(input.contained.get(expressID) ?? []),
    ];

    const children: SpatialNode[] = [];
    for (const cid of childIds) {
      const childNode = buildNode(cid);
      if (childNode) children.push(childNode);
    }

    // Trie les étages par élévation croissante, sinon par type puis nom
    children.sort((a, b) => {
      if (
        a.ifcType === 'IFCBUILDINGSTOREY' &&
        b.ifcType === 'IFCBUILDINGSTOREY'
      ) {
        const elevA = a.elevation ?? 0;
        const elevB = b.elevation ?? 0;
        if (elevA !== elevB) return elevA - elevB;
      }
      if (a.ifcType !== b.ifcType) {
        return a.ifcType.localeCompare(b.ifcType);
      }
      return a.name.localeCompare(b.name, 'fr');
    });

    const hasGeometry = input.geometryIds.has(expressID);
    const elementIdSet = new Set<number>();
    if (hasGeometry) {
      elementIdSet.add(expressID);
    }
    for (const child of children) {
      for (const id of child.elementIds) {
        elementIdSet.add(id);
      }
    }

    return {
      expressID,
      ifcType: entity.ifcType,
      name: entity.name,
      elevation: entity.elevation,
      hasGeometry,
      children,
      elementIds: Array.from(elementIdSet),
    };
  };

  return buildNode(input.rootId);
}

/**
 * Extrait l'arbre spatial complet d'un modèle web-ifc ouvert.
 */
export function extractSpatialTree(
  ifcApi: WebIFC.IfcAPI,
  modelID: number,
  geometryIds: Set<number>,
): SpatialNode | null {
  const entities = new Map<number, RawSpatialEntity>();
  const aggregates = new Map<number, number[]>();
  const contained = new Map<number, number[]>();

  const registerEntity = (id: number): void => {
    if (entities.has(id)) return;
    const line = ifcApi.GetLine(modelID, id);
    if (!line) return;
    const ifcType = ifcApi.GetNameFromTypeCode(line.type) || 'IFCELEMENT';
    const name = readIfcScalar(line.Name) || `${ifcType} #${id}`;
    const rawElev =
      typeof line.Elevation?.value === 'number'
        ? line.Elevation.value
        : typeof line.Elevation === 'number'
          ? line.Elevation
          : undefined;
    entities.set(id, {
      expressID: id,
      ifcType,
      name,
      elevation: rawElev,
    });
  };

  const projects = ifcApi.GetLineIDsWithType(modelID, WebIFC.IFCPROJECT);
  const rootId = projects.size() > 0 ? projects.get(0) : null;
  if (rootId !== null) registerEntity(rootId);

  const relAgg = ifcApi.GetLineIDsWithType(modelID, WebIFC.IFCRELAGGREGATES);
  for (let i = 0; i < relAgg.size(); i++) {
    const rel = ifcApi.GetLine(modelID, relAgg.get(i));
    const parentId = rel?.RelatingObject?.value;
    if (typeof parentId !== 'number' || !Array.isArray(rel?.RelatedObjects)) continue;
    registerEntity(parentId);
    const list = aggregates.get(parentId) ?? [];
    for (const childRef of rel.RelatedObjects) {
      const cid = childRef?.value;
      if (typeof cid === 'number') {
        registerEntity(cid);
        list.push(cid);
      }
    }
    aggregates.set(parentId, list);
  }

  const relCont = ifcApi.GetLineIDsWithType(
    modelID,
    WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE,
  );
  for (let i = 0; i < relCont.size(); i++) {
    const rel = ifcApi.GetLine(modelID, relCont.get(i));
    const structId = rel?.RelatingStructure?.value;
    if (typeof structId !== 'number' || !Array.isArray(rel?.RelatedElements)) {
      continue;
    }
    registerEntity(structId);
    const list = contained.get(structId) ?? [];
    for (const elemRef of rel.RelatedElements) {
      const eid = elemRef?.value;
      if (typeof eid === 'number') {
        registerEntity(eid);
        list.push(eid);
      }
    }
    contained.set(structId, list);
  }

  return buildSpatialTreeFromGraph({
    rootId,
    entities,
    aggregates,
    contained,
    geometryIds,
  });
}
