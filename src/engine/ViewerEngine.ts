import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type {
  IfcElementProperties,
  LoadProgress,
  ModelStats,
  ModelUnits,
  ParsedIfcMesh,
  SpatialNode,
  TradeGroupSummary,
} from '../bim/types';
import { buildIfcModelGroup, disposeObject3D } from './IfcGeometryBuilder';
import { SelectionManager } from './SelectionManager';
import type { WorkerRequest, WorkerResponse } from './ifcWorker';

export interface LoadCallbacks {
  onProgress: (progress: LoadProgress) => void;
}

export interface ViewerEngineOptions {
  onSelectElement?: (expressID: number | null) => void;
}

export class ViewerEngine {
  private readonly container: HTMLElement;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly controls: OrbitControls;
  private readonly dirLight: THREE.DirectionalLight;
  private readonly gridHelper: THREE.GridHelper;
  private readonly resizeObserver: ResizeObserver;
  private readonly selectionManager: SelectionManager;

  private modelGroup: THREE.Group | null = null;
  private meshesByExpressId = new Map<number, THREE.Mesh[]>();
  private worker: Worker | null = null;
  private nextRequestId = 1;
  private pendingPropertyRequests = new Map<
    number,
    (props: IfcElementProperties | null) => void
  >();
  private animationFrameId: number | null = null;
  private disposed = false;

  constructor(container: HTMLElement, options: ViewerEngineOptions = {}) {
    this.container = container;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0f172a');

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 2000);
    this.camera.position.set(14, 10, 14);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxDistance = 500;
    this.controls.minDistance = 0.5;

    this.selectionManager = new SelectionManager(
      this.renderer.domElement,
      this.camera,
      (expressID) => options.onSelectElement?.(expressID),
    );

    const hemiLight = new THREE.HemisphereLight('#e2e8f0', '#334155', 0.85);
    this.scene.add(hemiLight);

    this.dirLight = new THREE.DirectionalLight('#ffffff', 1.4);
    this.dirLight.position.set(20, 35, 20);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    const fillLight = new THREE.DirectionalLight('#93c5fd', 0.35);
    fillLight.position.set(-20, 15, -20);
    this.scene.add(fillLight);

    this.gridHelper = new THREE.GridHelper(60, 60, '#334155', '#1e293b');
    this.scene.add(this.gridHelper);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);

    this.animate();
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.animationFrameId = requestAnimationFrame(this.animate);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  public resize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker(new URL('./ifcWorker.ts', import.meta.url), {
      type: 'module',
    });
    this.worker = worker;
    return worker;
  }

  public async loadIfcBuffer(
    buffer: ArrayBuffer,
    fileName: string,
    callbacks: LoadCallbacks,
  ): Promise<{
    stats: ModelStats;
    spatialTree: SpatialNode | null;
    tradeGroups: TradeGroupSummary[];
  }> {
    this.rejectPendingRequests();
    const worker = this.ensureWorker();
    const wasmPath = `${window.location.origin}/wasm/`;

    const result = await new Promise<{
      meshes: ParsedIfcMesh[];
      elementCount: number;
      parseTimeMs: number;
      units: ModelUnits;
      spatialTree: SpatialNode | null;
      tradeGroups: TradeGroupSummary[];
    }>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const msg = event.data;
        if (msg.type === 'progress') {
          callbacks.onProgress({
            phase: 'parsing',
            percent: msg.percent,
            message: msg.message,
          });
        } else if (msg.type === 'meshes') {
          resolve({
            meshes: msg.meshes,
            elementCount: msg.elementCount,
            parseTimeMs: msg.parseTimeMs,
            units: msg.units,
            spatialTree: msg.spatialTree,
            tradeGroups: msg.tradeGroups,
          });
        } else if (msg.type === 'properties') {
          const resolver = this.pendingPropertyRequests.get(msg.requestId);
          if (resolver) {
            this.pendingPropertyRequests.delete(msg.requestId);
            resolver(msg.properties);
          }
        } else if (msg.type === 'error') {
          reject(new Error(msg.message));
        }
      };

      worker.onerror = (err) => {
        reject(new Error(err.message || 'Erreur du Web Worker IFC'));
      };

      const request: WorkerRequest = {
        type: 'load',
        buffer,
        wasmPath,
      };
      worker.postMessage(request, [buffer]);
    });

    if (this.disposed) {
      return {
        stats: {
          fileName,
          meshCount: 0,
          elementCount: 0,
          parseTimeMs: result.parseTimeMs,
          units: result.units,
        },
        spatialTree: null,
        tradeGroups: [],
      };
    }

    callbacks.onProgress({
      phase: 'building',
      percent: 85,
      message: 'Construction de la scène 3D…',
    });

    this.selectionManager.setModelGroup(null);
    this.meshesByExpressId.clear();

    if (this.modelGroup) {
      this.scene.remove(this.modelGroup);
      disposeObject3D(this.modelGroup);
      this.modelGroup = null;
    }

    const group = buildIfcModelGroup(result.meshes);
    this.modelGroup = group;
    group.traverse((child) => {
      if (
        child instanceof THREE.Mesh &&
        typeof child.userData.expressID === 'number'
      ) {
        const id = child.userData.expressID as number;
        const list = this.meshesByExpressId.get(id);
        if (list) {
          list.push(child);
        } else {
          this.meshesByExpressId.set(id, [child]);
        }
      }
    });
    this.scene.add(group);
    this.selectionManager.setModelGroup(group);

    this.updateSceneBounds(group);
    this.fitToModel();

    return {
      stats: {
        fileName,
        meshCount: result.meshes.length,
        elementCount: result.elementCount,
        parseTimeMs: result.parseTimeMs,
        units: result.units,
      },
      spatialTree: result.spatialTree,
      tradeGroups: result.tradeGroups,
    };
  }

  public setHiddenExpressIds(hiddenIds: Set<number>): void {
    for (const [expressID, meshes] of this.meshesByExpressId.entries()) {
      const visible = !hiddenIds.has(expressID);
      for (const mesh of meshes) {
        mesh.visible = visible;
      }
    }
  }

  public getElementProperties(
    expressID: number,
  ): Promise<IfcElementProperties | null> {
    if (!this.worker) return Promise.resolve(null);
    const requestId = this.nextRequestId++;

    return new Promise((resolve) => {
      this.pendingPropertyRequests.set(requestId, resolve);
      const request: WorkerRequest = {
        type: 'getProperties',
        requestId,
        expressID,
      };
      this.worker?.postMessage(request);
    });
  }

  public selectByExpressId(expressID: number | null): void {
    this.selectionManager.select(expressID);
  }

  private rejectPendingRequests(): void {
    for (const resolve of this.pendingPropertyRequests.values()) {
      resolve(null);
    }
    this.pendingPropertyRequests.clear();
  }

  private updateSceneBounds(group: THREE.Group): void {
    const box = new THREE.Box3().setFromObject(group);
    if (box.isEmpty()) return;

    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 1);

    this.gridHelper.position.set(center.x, box.min.y - 0.01, center.z);

    const shadowExtent = maxDim * 0.9;
    this.dirLight.position.set(
      center.x + maxDim * 1.1,
      center.y + maxDim * 1.5,
      center.z + maxDim * 0.9,
    );
    this.dirLight.target.position.copy(center);
    this.dirLight.shadow.camera.left = -shadowExtent;
    this.dirLight.shadow.camera.right = shadowExtent;
    this.dirLight.shadow.camera.top = shadowExtent;
    this.dirLight.shadow.camera.bottom = -shadowExtent;
    this.dirLight.shadow.camera.near = 0.5;
    this.dirLight.shadow.camera.far = maxDim * 5;
    this.dirLight.shadow.camera.updateProjectionMatrix();
  }

  public fitToModel(): void {
    if (!this.modelGroup) {
      this.camera.position.set(14, 10, 14);
      this.controls.target.set(0, 0, 0);
      this.controls.update();
      return;
    }

    const box = new THREE.Box3().setFromObject(this.modelGroup);
    if (box.isEmpty()) return;

    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 1);

    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const distance = (maxDim / 2 / Math.tan(fovRad / 2)) * 1.5;

    this.camera.near = Math.max(distance * 0.005, 0.05);
    this.camera.far = Math.max(distance * 10, 1000);
    this.camera.updateProjectionMatrix();

    const direction = new THREE.Vector3(1, 0.75, 1).normalize();
    this.camera.position.copy(center).addScaledVector(direction, distance);
    this.controls.target.copy(center);
    this.controls.maxDistance = distance * 6;
    this.controls.update();
  }

  public dispose(): void {
    this.disposed = true;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
    }
    this.resizeObserver.disconnect();
    this.selectionManager.dispose();
    this.rejectPendingRequests();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    if (this.modelGroup) {
      this.scene.remove(this.modelGroup);
      disposeObject3D(this.modelGroup);
      this.modelGroup = null;
    }
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
