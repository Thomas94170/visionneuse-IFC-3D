import * as WebIFC from 'web-ifc';
import type { ParsedIfcMesh } from '../bim/types';

export interface WorkerRequest {
  type: 'load';
  buffer: ArrayBuffer;
  wasmPath: string;
}

export type WorkerResponse =
  | { type: 'progress'; percent: number; message: string }
  | { type: 'meshes'; meshes: ParsedIfcMesh[]; elementCount: number; parseTimeMs: number }
  | { type: 'error'; message: string };

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: WorkerResponse, transfer?: Transferable[]) => void;
};

const ifcApi = new WebIFC.IfcAPI();
let initializedPath: string | null = null;

async function ensureInit(wasmPath: string): Promise<void> {
  if (initializedPath === wasmPath) return;
  ifcApi.SetWasmPath(wasmPath, true);
  await ifcApi.Init();
  initializedPath = wasmPath;
}

workerScope.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const { type, buffer, wasmPath } = event.data;
  if (type !== 'load') return;

  const t0 = performance.now();
  let modelID: number | null = null;

  try {
    workerScope.postMessage({
      type: 'progress',
      percent: 15,
      message: 'Initialisation du moteur WebAssembly IFC…',
    });

    await ensureInit(wasmPath);

    workerScope.postMessage({
      type: 'progress',
      percent: 30,
      message: 'Analyse de la structure IFC…',
    });

    const data = new Uint8Array(buffer);
    modelID = ifcApi.OpenModel(data, {
      COORDINATE_TO_ORIGIN: true,
    });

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
        const geometry = ifcApi.GetGeometry(modelID!, placed.geometryExpressID);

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

        // web-ifc stocke 6 floats par sommet : [x, y, z, nx, ny, nz]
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

        // Copie dédiée pour transfert zero-copy hors du heap WASM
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

    const parseTimeMs = Math.round(performance.now() - t0);

    workerScope.postMessage(
      {
        type: 'meshes',
        meshes,
        elementCount: expressIds.size,
        parseTimeMs,
      },
      transferables,
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erreur inconnue lors du parsing IFC.';
    workerScope.postMessage({ type: 'error', message });
  } finally {
    if (modelID !== null) {
      try {
        ifcApi.CloseModel(modelID);
      } catch {
        // Modèle déjà fermé ou invalide
      }
    }
  }
};
