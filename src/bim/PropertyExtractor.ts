import * as WebIFC from 'web-ifc';
import type {
  IfcElementProperties,
  IfcPropertyItem,
  IfcPropertySetGroup,
  IfcQuantitySummary,
  ModelUnits,
} from './types';

export const DEFAULT_MODEL_UNITS: ModelUnits = {
  lengthFactorToMetres: 1,
  areaFactorToSqMetres: 1,
  volumeFactorToCubicMetres: 1,
  lengthSymbol: 'm',
  areaSymbol: 'm²',
  volumeSymbol: 'm³',
};

const SI_PREFIX_FACTORS: Record<string, { factor: number; symbol: string }> = {
  MILLI: { factor: 0.001, symbol: 'mm' },
  CENTI: { factor: 0.01, symbol: 'cm' },
  DECI: { factor: 0.1, symbol: 'dm' },
  KILO: { factor: 1000, symbol: 'km' },
};

export interface SiUnitDescriptor {
  unitType?: string | null;
  prefix?: string | null;
  name?: string | null;
}

/**
 * Calcule les facteurs de conversion vers les unités SI (m, m², m³)
 * à partir des descripteurs IfcSIUnit d'un modèle.
 */
export function resolveModelUnits(siUnits: SiUnitDescriptor[]): ModelUnits {
  const units: ModelUnits = { ...DEFAULT_MODEL_UNITS };

  for (const u of siUnits) {
    const unitType = u.unitType?.toUpperCase() ?? '';
    const prefix = u.prefix?.toUpperCase() ?? '';
    const prefixInfo = SI_PREFIX_FACTORS[prefix];

    if (unitType === 'LENGTHUNIT') {
      if (prefixInfo) {
        units.lengthFactorToMetres = prefixInfo.factor;
        units.lengthSymbol = prefixInfo.symbol;
      } else {
        units.lengthFactorToMetres = 1;
        units.lengthSymbol = 'm';
      }
    } else if (unitType === 'AREAUNIT') {
      if (prefixInfo) {
        units.areaFactorToSqMetres = prefixInfo.factor ** 2;
        units.areaSymbol = `${prefixInfo.symbol}²`;
      } else {
        units.areaFactorToSqMetres = 1;
        units.areaSymbol = 'm²';
      }
    } else if (unitType === 'VOLUMEUNIT') {
      if (prefixInfo) {
        units.volumeFactorToCubicMetres = prefixInfo.factor ** 3;
        units.volumeSymbol = `${prefixInfo.symbol}³`;
      } else {
        units.volumeFactorToCubicMetres = 1;
        units.volumeSymbol = 'm³';
      }
    }
  }

  return units;
}

export function readIfcScalar(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'object' && 'value' in raw) {
    return readIfcScalar((raw as { value: unknown }).value);
  }
  if (typeof raw === 'boolean') {
    return raw ? 'Oui' : 'Non';
  }
  if (typeof raw === 'number') {
    return Number.isInteger(raw) ? String(raw) : raw.toFixed(3).replace(/\.?0+$/, '');
  }
  return String(raw);
}

function readIfcNumber(raw: unknown): number | undefined {
  if (raw === null || raw === undefined) return undefined;
  if (typeof raw === 'object' && 'value' in raw) {
    return readIfcNumber((raw as { value: unknown }).value);
  }
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : undefined;
}

export interface PropertyIndex {
  psetByElement: Map<number, number[]>;
  materialByElement: Map<number, number>;
}

export function buildPropertyIndex(
  ifcApi: WebIFC.IfcAPI,
  modelID: number,
): PropertyIndex {
  const psetByElement = new Map<number, number[]>();
  const materialByElement = new Map<number, number>();

  const relProps = ifcApi.GetLineIDsWithType(modelID, WebIFC.IFCRELDEFINESBYPROPERTIES);
  for (let i = 0; i < relProps.size(); i++) {
    const rel = ifcApi.GetLine(modelID, relProps.get(i));
    const psetRef = rel?.RelatingPropertyDefinition?.value;
    if (typeof psetRef !== 'number' || !Array.isArray(rel?.RelatedObjects)) continue;

    for (const objRef of rel.RelatedObjects) {
      const elemId = objRef?.value;
      if (typeof elemId !== 'number') continue;
      const list = psetByElement.get(elemId);
      if (list) {
        list.push(psetRef);
      } else {
        psetByElement.set(elemId, [psetRef]);
      }
    }
  }

  const relMats = ifcApi.GetLineIDsWithType(modelID, WebIFC.IFCRELASSOCIATESMATERIAL);
  for (let i = 0; i < relMats.size(); i++) {
    const rel = ifcApi.GetLine(modelID, relMats.get(i));
    const matRef = rel?.RelatingMaterial?.value;
    if (typeof matRef !== 'number' || !Array.isArray(rel?.RelatedObjects)) continue;

    for (const objRef of rel.RelatedObjects) {
      const elemId = objRef?.value;
      if (typeof elemId === 'number' && !materialByElement.has(elemId)) {
        materialByElement.set(elemId, matRef);
      }
    }
  }

  return { psetByElement, materialByElement };
}

export function extractModelUnits(
  ifcApi: WebIFC.IfcAPI,
  modelID: number,
): ModelUnits {
  const unitAssignments = ifcApi.GetLineIDsWithType(modelID, WebIFC.IFCUNITASSIGNMENT);
  if (unitAssignments.size() === 0) return { ...DEFAULT_MODEL_UNITS };

  const assignment = ifcApi.GetLine(modelID, unitAssignments.get(0));
  if (!Array.isArray(assignment?.Units)) return { ...DEFAULT_MODEL_UNITS };

  const descriptors: SiUnitDescriptor[] = [];
  for (const unitRef of assignment.Units) {
    const id = unitRef?.value;
    if (typeof id !== 'number') continue;
    const unitLine = ifcApi.GetLine(modelID, id);
    if (!unitLine) continue;
    const typeName = ifcApi.GetNameFromTypeCode(unitLine.type);
    if (typeName === 'IFCSIUNIT') {
      descriptors.push({
        unitType: readIfcScalar(unitLine.UnitType),
        prefix: readIfcScalar(unitLine.Prefix),
        name: readIfcScalar(unitLine.Name),
      });
    }
  }

  return resolveModelUnits(descriptors);
}

function resolveMaterialName(
  ifcApi: WebIFC.IfcAPI,
  modelID: number,
  matExpressId: number | undefined,
): string | undefined {
  if (!matExpressId) return undefined;
  const mat = ifcApi.GetLine(modelID, matExpressId);
  if (!mat) return undefined;

  const typeName = ifcApi.GetNameFromTypeCode(mat.type);

  if (typeName === 'IFCMATERIAL') {
    return readIfcScalar(mat.Name) || undefined;
  }

  if (typeName === 'IFCMATERIALLAYERSETUSAGE' && mat.ForLayerSet?.value) {
    return resolveMaterialName(ifcApi, modelID, mat.ForLayerSet.value);
  }

  if (typeName === 'IFCMATERIALLAYERSET' && Array.isArray(mat.MaterialLayers)) {
    const names: string[] = [];
    for (const layerRef of mat.MaterialLayers) {
      if (typeof layerRef?.value !== 'number') continue;
      const layer = ifcApi.GetLine(modelID, layerRef.value);
      const matId = layer?.Material?.value;
      if (typeof matId === 'number') {
        const matLine = ifcApi.GetLine(modelID, matId);
        const name = readIfcScalar(matLine?.Name);
        if (name) names.push(name);
      }
    }
    return names.length > 0 ? names.join(' / ') : undefined;
  }

  if (typeName === 'IFCMATERIALLIST' && Array.isArray(mat.Materials)) {
    const names: string[] = [];
    for (const mRef of mat.Materials) {
      if (typeof mRef?.value !== 'number') continue;
      const matLine = ifcApi.GetLine(modelID, mRef.value);
      const name = readIfcScalar(matLine?.Name);
      if (name) names.push(name);
    }
    return names.length > 0 ? names.join(', ') : undefined;
  }

  return undefined;
}

export function extractElementProperties(
  ifcApi: WebIFC.IfcAPI,
  modelID: number,
  expressID: number,
  units: ModelUnits,
  index: PropertyIndex,
): IfcElementProperties | null {
  const line = ifcApi.GetLine(modelID, expressID);
  if (!line) return null;

  const ifcType = ifcApi.GetNameFromTypeCode(line.type) || 'IFCELEMENT';
  const name = readIfcScalar(line.Name) || `${ifcType} #${expressID}`;
  const globalId = readIfcScalar(line.GlobalId);
  const description = readIfcScalar(line.Description) || undefined;
  const objectType = readIfcScalar(line.ObjectType) || undefined;
  const material = resolveMaterialName(
    ifcApi,
    modelID,
    index.materialByElement.get(expressID),
  );

  const propertySets: IfcPropertySetGroup[] = [];
  const quantities: IfcQuantitySummary = {};

  const psetIds = index.psetByElement.get(expressID) ?? [];
  for (const psetId of psetIds) {
    const pset = ifcApi.GetLine(modelID, psetId);
    if (!pset) continue;

    const psetType = ifcApi.GetNameFromTypeCode(pset.type);
    const psetName = readIfcScalar(pset.Name) || 'Propriétés';
    const items: IfcPropertyItem[] = [];

    if (psetType === 'IFCPROPERTYSET' && Array.isArray(pset.HasProperties)) {
      for (const propRef of pset.HasProperties) {
        if (typeof propRef?.value !== 'number') continue;
        const prop = ifcApi.GetLine(modelID, propRef.value);
        if (!prop) continue;
        const propName = readIfcScalar(prop.Name);
        const propVal = readIfcScalar(prop.NominalValue);
        if (propName) {
          items.push({ name: propName, value: propVal || '—' });
        }
      }
    } else if (psetType === 'IFCELEMENTQUANTITY' && Array.isArray(pset.Quantities)) {
      for (const qRef of pset.Quantities) {
        if (typeof qRef?.value !== 'number') continue;
        const q = ifcApi.GetLine(modelID, qRef.value);
        if (!q) continue;
        const qName = readIfcScalar(q.Name);
        const qType = ifcApi.GetNameFromTypeCode(q.type);

        if (qType === 'IFCQUANTITYAREA') {
          const rawVal = readIfcNumber(q.AreaValue);
          if (rawVal !== undefined) {
            const siVal = rawVal * units.areaFactorToSqMetres;
            if (quantities.areaSqM === undefined) quantities.areaSqM = siVal;
            items.push({ name: qName, value: `${siVal.toFixed(2)} m²` });
          }
        } else if (qType === 'IFCQUANTITYVOLUME') {
          const rawVal = readIfcNumber(q.VolumeValue);
          if (rawVal !== undefined) {
            const siVal = rawVal * units.volumeFactorToCubicMetres;
            if (quantities.volumeCubicM === undefined) quantities.volumeCubicM = siVal;
            items.push({ name: qName, value: `${siVal.toFixed(3)} m³` });
          }
        } else if (qType === 'IFCQUANTITYLENGTH') {
          const rawVal = readIfcNumber(q.LengthValue);
          if (rawVal !== undefined) {
            const siVal = rawVal * units.lengthFactorToMetres;
            const lower = qName.toLowerCase();
            if (lower.includes('width') || lower.includes('épaisseur')) {
              quantities.widthM ??= siVal;
            } else if (lower.includes('height') || lower.includes('hauteur')) {
              quantities.heightM ??= siVal;
            } else {
              quantities.lengthM ??= siVal;
            }
            items.push({ name: qName, value: `${siVal.toFixed(2)} m` });
          }
        } else if (qType === 'IFCQUANTITYCOUNT') {
          const rawVal = readIfcNumber(q.CountValue);
          if (rawVal !== undefined) {
            items.push({ name: qName, value: String(rawVal) });
          }
        }
      }
    }

    if (items.length > 0) {
      propertySets.push({ name: psetName, properties: items });
    }
  }

  return {
    expressID,
    ifcType,
    name,
    globalId,
    description,
    objectType,
    material,
    propertySets,
    quantities,
  };
}
