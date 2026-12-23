import * as THREE from "three";
import { applyGearTint, createPlayerRig, PlayerRig } from "./meshes";
import { createDungeonTextures } from "./textures";
import { GearItem, GearSlot } from "./types";

/**
 * Lightweight live 3D preview of the player's wizard for the Character & Gear screen.
 * Uses a single lazily-created WebGLRenderer that is reused, and only runs its
 * animation loop while the Character screen is open.
 */
export class CharacterPreview {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private rig: PlayerRig | null = null;
  private pedestal: THREE.Mesh | null = null;
  private host: HTMLElement;
  private raf = 0;
  private running = false;
  private last = 0;
  private t = 0;
  private yaw = 0.35;
  private dragYaw = 0;
  private dragging = false;
  private dragStartX = 0;
  private dragStartYaw = 0;
  private resizeObs: ResizeObserver | null = null;

  constructor(host: HTMLElement) {
    this.host = host;
  }

  private ensure(): void {
    if (this.renderer) return;
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: "low-power", preserveDrawingBuffer: true });
    // Match the dungeon's subtle ~0.6x retro-pixelated internal scale
    renderer.setPixelRatio(0.6);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.3;
    renderer.domElement.className = "preview-canvas";
    this.renderer = renderer;
    this.host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0x8aa0d8, 0x2a2d3a, 1.7));
    const key = new THREE.DirectionalLight(0xffd9a8, 1.6);
    key.position.set(3, 6, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.8);
    rim.position.set(-4, 3, -4);
    scene.add(rim);

    const tex = createDungeonTextures();
    const rig = createPlayerRig(tex, "player");
    scene.add(rig.root);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.32, 0.24, 24),
      new THREE.MeshStandardMaterial({ map: tex.pillar, color: 0x8a8594, roughness: 0.85, flatShading: false })
    );
    pedestal.position.y = -0.11;
    scene.add(pedestal);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.12, 24),
      new THREE.MeshBasicMaterial({ color: 0xd4a13e, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    this.scene = scene;
    this.rig = rig;
    this.pedestal = pedestal;
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50);
    this.camera.position.set(0, 2.35, 7.1);
    this.camera.lookAt(0, 1.5, 0);

    const el = renderer.domElement;
    el.addEventListener("pointerdown", (ev) => {
      this.dragging = true;
      this.dragStartX = ev.clientX;
      this.dragStartYaw = this.dragYaw;
      el.setPointerCapture(ev.pointerId);
      ev.preventDefault();
    });
    el.addEventListener("pointermove", (ev) => {
      if (!this.dragging) return;
      this.dragYaw = this.dragStartYaw + (ev.clientX - this.dragStartX) * 0.012;
      ev.preventDefault();
    });
    const end = () => {
      this.dragging = false;
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);

    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(this.host);
  }

  private resize(): void {
    if (!this.renderer || !this.camera) return;
    const w = Math.max(2, this.host.clientWidth);
    const h = Math.max(2, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Keep the wizard nicely framed on narrow portrait preview boxes
    this.camera.fov = this.camera.aspect < 0.8 ? 46 : 36;
    this.camera.updateProjectionMatrix();
  }

  public setGear(equipped: Record<GearSlot, GearItem | null>): void {
    this.ensure();
    if (!this.rig) return;
    applyGearTint(this.rig, equipped.robe?.rarity ?? null, equipped.staff?.rarity ?? null);
    if (!equipped.robe) {
      this.rig.robeMat.color.setHex(this.rig.body.userData.baseRobe ?? 0xffffff);
      this.rig.robeMat.emissiveIntensity = 0;
    }
    if (!equipped.staff) {
      this.rig.staffOrbMat.color.setHex(0x60a5fa);
      this.rig.staffLight.color.setHex(0x60a5fa);
    }
  }

  public start(): void {
    this.ensure();
    this.resize();
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  public stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  public isRunning(): boolean {
    return this.running;
  }

  private frame = (now: number): void => {
    if (!this.running || !this.renderer || !this.scene || !this.camera || !this.rig) return;
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;
    if (!this.dragging) this.yaw += dt * 0.55;

    const rig = this.rig;
    rig.root.rotation.y = this.yaw + this.dragYaw;
    const bob = Math.abs(Math.sin(this.t * 3.1));
    rig.body.position.y = bob * 0.1;
    rig.body.scale.set(1 + (0.5 - bob) * 0.05, 1 + (bob - 0.5) * 0.06, 1 + (0.5 - bob) * 0.05);
    rig.body.rotation.z = Math.sin(this.t * 1.7) * 0.035;
    rig.hatTip.rotation.x = -0.18 - Math.cos(this.t * 3.1) * 0.16;
    rig.hatTip.rotation.z = Math.sin(this.t * 2.4) * 0.12;
    rig.leftLeg.rotation.x = Math.sin(this.t * 2.2) * 0.12;
    rig.rightLeg.rotation.x = -Math.sin(this.t * 2.2) * 0.12;
    rig.castArm.rotation.x = -Math.sin(this.t * 2.2) * 0.14;
    rig.staffGroup.rotation.x = 0.08 + Math.sin(this.t * 2.2) * 0.08;
    rig.staffOrb.rotation.y += dt * 2.2;
    const blink = Math.sin(this.t * 0.9) > 0.985 ? 0.15 : 1;
    rig.eyeGroup.scale.set(1, blink, 1);
    this.renderer.render(this.scene, this.camera);
  };
}
