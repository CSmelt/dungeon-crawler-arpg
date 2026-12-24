import * as THREE from "three";
import { createPlayerRig, PlayerRig } from "./meshes";
import { createDungeonTextures } from "./textures";
import { GearItem, GearSlot } from "./types";

/**
 * Lightweight live 3D preview of the player's Model A (Marshmallow Guy) for the
 * Character & Gear screen. Matches the dungeon's 0.6x retro-pixelated internal scale
 * and immediately reflects all 5 equipped slots (Helmet, Cape, Gloves, Boots, Staff).
 */
export class CharacterPreview {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private rig: PlayerRig | null = null;
  private host: HTMLElement;
  private raf = 0;
  private running = false;
  private last = 0;
  private t = 0;
  private yaw = 0.52;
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
    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      powerPreference: "low-power",
      preserveDrawingBuffer: true,
    });
    // Match the dungeon's subtle 0.6x retro-pixelated internal scale
    renderer.setPixelRatio(0.6);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.domElement.className = "preview-canvas";
    this.renderer = renderer;
    this.host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xc9d6f0, 0x2e2a26, 1.35));
    const key = new THREE.DirectionalLight(0xffdcb8, 2.0);
    key.position.set(3.5, 6, 5.5);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x9fb8e8, 0.75);
    fill.position.set(-5, 3, 4);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0x7dd3fc, 1.1);
    rim.position.set(-3, 4, -5);
    scene.add(rim);

    const tex = createDungeonTextures();
    const rig = createPlayerRig(tex, "player");
    scene.add(rig.root);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.25, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b3e4a, roughness: 0.88, flatShading: true })
    );
    pedestal.position.y = -0.11;
    scene.add(pedestal);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.08, 8),
      new THREE.MeshBasicMaterial({ color: 0xe5b53a, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    // Frame Model A + tall Wizard Hat / Knight Helm comfortably with zero top/bottom clipping
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0, 1.8, 5.2);
    camera.lookAt(0, 1.12, 0);

    this.scene = scene;
    this.camera = camera;
    this.rig = rig;

    const el = renderer.domElement;
    el.addEventListener("pointerdown", (e) => {
      this.dragging = true;
      this.dragStartX = e.clientX;
      this.dragStartYaw = this.dragYaw;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener("pointermove", (e) => {
      if (!this.dragging) return;
      this.dragYaw = this.dragStartYaw + (e.clientX - this.dragStartX) * 0.014;
    });
    const endDrag = () => {
      this.dragging = false;
    };
    el.addEventListener("pointerup", endDrag);
    el.addEventListener("pointercancel", endDrag);

    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(this.host);
    this.resize();
  }

  public resize(): void {
    if (!this.renderer || !this.camera) return;
    const w = Math.max(80, this.host.clientWidth);
    const h = Math.max(80, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  public setGear(equipped: Record<GearSlot, GearItem | null>): void {
    this.ensure();
    if (!this.rig) return;
    this.rig.applyGear(equipped);
    if (this.scene && this.camera && this.renderer) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public start(): void {
    this.ensure();
    this.resize();
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  public stop(): void {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private tick = (now: number): void => {
    if (!this.running || !this.renderer || !this.scene || !this.camera || !this.rig) return;
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;
    if (!this.dragging) this.yaw += dt * 0.55;

    const rig = this.rig;
    rig.root.rotation.y = this.yaw + this.dragYaw;
    const bob = Math.abs(Math.sin(this.t * 3.1));
    rig.body.position.y = bob * 0.09;
    rig.body.scale.set(1 + (0.5 - bob) * 0.05, 1 + (bob - 0.5) * 0.06, 1 + (0.5 - bob) * 0.05);
    rig.body.rotation.z = Math.sin(this.t * 1.7) * 0.035;

    // Gentle hat/helm bob
    rig.hatGroup.rotation.x = -0.04 - Math.cos(this.t * 3.1) * 0.06;
    rig.hatGroup.rotation.z = Math.sin(this.t * 2.2) * 0.05;

    // Gentle cape flutter
    rig.capePivot.rotation.x = 0.08 + Math.sin(this.t * 2.8) * 0.06;
    rig.capePivot.rotation.z = Math.sin(this.t * 2.1) * 0.03;

    // Inner leg idle sway + outer dangling arm swing
    rig.leftLeg.rotation.x = Math.sin(this.t * 2.2) * 0.12;
    rig.rightLeg.rotation.x = -Math.sin(this.t * 2.2) * 0.12;
    rig.leftArm.rotation.x = -Math.sin(this.t * 2.2) * 0.16;
    rig.rightArm.rotation.x = -0.18 + Math.sin(this.t * 2.2) * 0.1;

    // Staff orb spin
    rig.slots.staffOrb.rotation.y += dt * 2.2;

    // Occasional cute blink
    const blink = Math.sin(this.t * 0.9) > 0.985 ? 0.15 : 1;
    rig.eyeGroup.scale.set(1, blink, 1);

    this.renderer.render(this.scene, this.camera);
  };
}
