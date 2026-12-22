import * as THREE from 'three';

const CLICK_THRESHOLD_PX = 5;

export class SelectionManager {
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerDownPos = new THREE.Vector2();
  private readonly highlightMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#38bdf8'),
    emissive: new THREE.Color('#0284c7'),
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });

  private readonly originalMaterials = new Map<
    THREE.Mesh,
    THREE.Material | THREE.Material[]
  >();
  private selectedExpressId: number | null = null;
  private modelGroup: THREE.Group | null = null;

  private readonly domElement: HTMLElement;
  private readonly camera: THREE.Camera;
  private readonly onSelect: (expressID: number | null) => void;

  constructor(
    domElement: HTMLElement,
    camera: THREE.Camera,
    onSelect: (expressID: number | null) => void,
  ) {
    this.domElement = domElement;
    this.camera = camera;
    this.onSelect = onSelect;

    this.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.domElement.addEventListener('pointerup', this.handlePointerUp);
  }

  public setModelGroup(group: THREE.Group | null): void {
    this.clearHighlight();
    this.modelGroup = group;
  }

  public select(expressID: number | null): void {
    if (this.selectedExpressId === expressID) return;
    this.clearHighlight();
    this.selectedExpressId = expressID;

    if (expressID !== null && this.modelGroup) {
      this.modelGroup.traverse((child) => {
        if (
          child instanceof THREE.Mesh &&
          child.userData.expressID === expressID
        ) {
          this.originalMaterials.set(child, child.material);
          child.material = this.highlightMaterial;
        }
      });
    }
  }

  public clearHighlight(): void {
    for (const [mesh, mat] of this.originalMaterials.entries()) {
      mesh.material = mat;
    }
    this.originalMaterials.clear();
    this.selectedExpressId = null;
  }

  private handlePointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    this.pointerDownPos.set(event.clientX, event.clientY);
  };

  private handlePointerUp = (event: PointerEvent): void => {
    if (event.button !== 0 || !this.modelGroup) return;

    const dx = event.clientX - this.pointerDownPos.x;
    const dy = event.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > CLICK_THRESHOLD_PX) return;

    const rect = this.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );

    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.modelGroup.children, true);

    const firstVisibleHit = hits.find((hit) => hit.object.visible);
    const expressID =
      firstVisibleHit && typeof firstVisibleHit.object.userData.expressID === 'number'
        ? (firstVisibleHit.object.userData.expressID as number)
        : null;

    this.select(expressID);
    this.onSelect(expressID);
  };

  public dispose(): void {
    this.clearHighlight();
    this.highlightMaterial.dispose();
    this.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.domElement.removeEventListener('pointerup', this.handlePointerUp);
  }
}
