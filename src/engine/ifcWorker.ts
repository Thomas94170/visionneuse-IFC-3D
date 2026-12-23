import * as WebIFC from 'web-ifc';
import type {
  IfcElementProperties,
  ModelUnits,
  ParsedIfcMesh,
  SpatialNode,
  TradeGroupSummary,
  TradeId,
} from '../bim/types';
import {
  buildPropertyIndex,
  DEFAULT_MODEL_UNITS,
  extractElementProperties,
  extractModelUnits,
  readIfcScalar,
  type PropertyIndex,
} from '../bim/PropertyExtractor';
import { extractSpatialTree } from '../bim/SpatialTree';
import { buildTradeGroups, classifyElementTrade } from '../bim/TradeClassifier';

export type WorkerRequest =
  | { type: 'load'; buffer: ArrayBuffer; wasmPath: string }
  | { type: 'getProperties'; requestId: number; expressID: number };

export type WorkerResponse =
  | { type: 'progress'; percent: number; message: string }
  | {
      type: 'meshes';
      meshes: ParsedIfcMesh[];
      elementCount: number;
      parseTimeMs: number;
      units: ModelUnits;
      spatialTree: SpatialNode | null;
      tradeGroups: TradeGroupSummary[];
    }
  | { type: 'properties'; requestId: number; properties: IfcElementProperties | null }
  | { type: 'error'; message: string };

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: WorkerResponse, transfer?: Transferable[]) => void;
};

const ifcApi = new WebIFC.IfcAPI();
let initializedPath: string | null = null;
let currentModelID: number | null = null;
let currentUnits: ModelUnits = { ...DEFAULT_MODEL_UNITS };
let currentPropertyIndex: PropertyIndex | null = null;

async function ensureInit(wasmPath: string): Promise<void> {
  if (initializedPath === wasmPath) return;
  ifcApi.SetWasmPath(wasmPath, true);
  await ifcApi.Init();
  initializedPath = wasmPath;
}

function closeCurrentModel(): void {
  if (currentModelID !== null) {
    try {
      ifcApi.CloseModel(currentModelID);
    } catch {
      // Modèle déjà fermé
    }
    currentModelID = null;
    currentPropertyIndex = null;
  }
}

workerScope.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;

  if (msg.type === 'getProperties') {
    if (currentModelID === null || !currentPropertyIndex) {
      workerScope.postMessage({
        type: 'properties',
        requestId: msg.requestId,
        properties: null,
      });
      return;
    }
    const properties = extractElementProperties(
      ifcApi,
      currentModelID,
      msg.expressID,
      currentUnits,
      currentPropertyIndex,
    );
    workerScope.postMessage({
      type: 'properties',
      requestId: msg.requestId,
      properties,
    });
    return;
  }

  if (msg.type !== 'load') return;

  const { buffer, wasmPath } = msg;
  const t0 = performance.now();

  try {
    workerScope.postMessage({
      type: 'progress',
      percent: 15,
      message: 'Initialisation du moteur WebAssembly IFC…',
    });

    await ensureInit(wasmPath);
    closeCurrentModel();

    workerScope.postMessage({
      type: 'progress',
      percent: 30,
      message: 'Analyse de la structure IFC…',
    });

    const data = new Uint8Array(buffer);
    const modelID = ifcApi.OpenModel(data, {
      COORDINATE_TO_ORIGIN: true,
    });
    currentModelID = modelID;

    currentUnits = extractModelUnits(ifcApi, modelID);
    currentPropertyIndex = buildPropertyIndex(ifcApi, modelID);

    const meshes: ParsedIfcMesh[] = [];
    const expressIds = new Set<number>();
    const transferables: Transferable[] = [];

    workerScope.postMessage({
      type: 'progress',
      percent: 55,
      message: 'Extraction des géométries 3D…',
    });

    ifcApi.StreamAllMeshes(modelID, (flatMesh) => {
      const expressID = flatMesh.expressID;
      expressIds.add(expressID);

      const placedGeometries = flatMesh.geometries;
      const size = placedGeometries.size();

      for (let i = 0; i < size; i++) {
        const placed = placedGeometries.get(i);
        const geometry = ifcApi.GetGeometry(modelID, placed.geometryExpressID);

        const verts = ifcApi.GetVertexArray(
          geometry.GetVertexData(),
          geometry.GetVertexDataSize(),
        );
        const indicesRaw = ifcApi.GetIndexArray(
          geometry.GetIndexData(),
          geometry.GetIndexDataSize(),
        );

        geometry.delete();

        if (verts.length === 0 || indicesRaw.length === 0) continue;

        const vertexCount = verts.length / 6;
        const positions = new Float32Array(vertexCount * 3);
        const normals = new Float32Array(vertexCount * 3);

        for (let v = 0; v < vertexCount; v++) {
          const src = v * 6;
          const dst = v * 3;
          positions[dst] = verts[src];
          positions[dst + 1] = verts[src + 1];
          positions[dst + 2] = verts[src + 2];
          normals[dst] = verts[src + 3];
          normals[dst + 1] = verts[src + 4];
          normals[dst + 2] = verts[src + 5];
        }

        const indices = new Uint32Array(indicesRaw);
        transferables.push(positions.buffer, normals.buffer, indices.buffer);

        meshes.push({
          expressID,
          positions,
          normals,
          indices,
          color: [placed.color.x, placed.color.y, placed.color.z, placed.color.w],
          flatTransformation: Array.from(placed.flatTransformation),
        });
      }
    });

    const spatialTree = extractSpatialTree(ifcApi, modelID, expressIds);

    const classifiedElements: Array<{ expressID: number; tradeId: TradeId }> = [];
    for (const expressID of expressIds) {
      const line = ifcApi.GetLine(modelID, expressID);
      const ifcType = line
        ? ifcApi.GetNameFromTypeCode(line.type)
        : 'IFCELEMENT';
      const tradeId = classifyElementTrade({
        ifcType,
        name: readIfcScalar(line?.Name),
        objectType: readIfcScalar(line?.ObjectType),
      });
      classifiedElements.push({ expressID, tradeId });
    }
    const tradeGroups = buildTradeGroups(classifiedElements);

    const parseTimeMs = Math.round(performance.now() - t0);

    workerScope.postMessage(
      {
        type: 'meshes',
        meshes,
        elementCount: expressIds.size,
        parseTimeMs,
        units: currentUnits,
        spatialTree,
        tradeGroups,
      },
      transferables,
    );
  } catch (err) {
    closeCurrentModel();
    const message =
      err instanceof Error ? err.message : 'Erreur inconnue lors du parsing IFC.';
    workerScope.postMessage({ type: 'error', message });
  }
};
