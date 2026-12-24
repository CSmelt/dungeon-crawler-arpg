import * as THREE from "three";
import { sound } from "./audio";
import { InputManager } from "./input";
import { computePlayerStats, generateGearItem, loadSaveData, saveSaveData } from "./loot";
import {
  createCryptArchBay,
  createEnemyRig,
  createLootBeamMesh,
  createPillarProp,
  createPlayerRig,
  createSarcophagusProp,
  createWallTorch,
  EnemyArchetype,
  EnemyRig,
  PlayerRig,
  TorchProp,
} from "./meshes";
import { createDungeonTextures, DungeonTextures } from "./textures";
import {
  ElementType,
  FusionId,
  GearItem,
  GearSlot,
  getFusionForPair,
  HudSnapshot,
  LootDropInfo,
  PlayerStats,
  SaveData,
  SpellId,
} from "./types";

interface Obstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface EnemyEntity {
  id: number;
  archetype: EnemyArchetype;
  name: string;
  rig: EnemyRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  avx: number;
  avy: number;
  avz: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  windupTimer: number;
  windupDuration: number;
  hitFlash: number;
  flinchTimer: number;
  slowTimer: number;
  freezeTimer: number;
  ragdollTimer: number;
  deadRagdoll: boolean;
  deadLife: number;
  bowlingCooldown: number;
  slamTimer: number;
  slamTelegraph: {
    x: number;
    z: number;
    radius: number;
    remaining: number;
    duration: number;
    mesh: THREE.Mesh;
  } | null;
}

interface Projectile {
  fromPlayer: boolean;
  fromBuddy?: boolean;
  kind: "fireball" | "frost_lance" | "enemy_bolt";
  mesh: THREE.Object3D;
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  damage: number;
  life: number;
  pierce: boolean;
  hitIds: Set<number>;
  aoeRadius: number;
  isFusion: boolean;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  scaleStart: number;
}

interface TempEffect {
  obj: THREE.Object3D;
  life: number;
  maxLife: number;
  expandRate?: number;
  fade?: boolean;
}

interface GroundZone {
  kind: "cryo_conduit" | "burning_ground";
  x: number;
  z: number;
  radius: number;
  life: number;
  tickTimer: number;
  tickInterval: number;
  damage: number;
  mesh: THREE.Group;
  isFusion: boolean;
}

interface PendingAction {
  delay: number;
  fn: () => void;
}

interface FloorLoot {
  id: string;
  item: GearItem;
  x: number;
  z: number;
  group: THREE.Group;
  crystal: THREE.Mesh;
  beam: THREE.Mesh;
  phase: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onComboBanner: (fusion: FusionId, isCoop?: boolean) => void;
  onFloatingText: (screenX: number, screenY: number, text: string, color: string, big?: boolean) => void;
  onBuddySpeech: (screenX: number, screenY: number, text: string) => void;
  onInspectLoot: (lootId: string, item: GearItem) => void;
  onToggleGear: () => void;
  onTogglePause: () => void;
  onSaveChanged: (save: SaveData, stats: PlayerStats) => void;
}

const ARENA_HALF = 17.5;
const PRIME_DURATION = 1.8;
const BUDDY_PRIME_DURATION = 2.4;

const BOSS_NAMES = [
  "Malakor, Crypt Overlord",
  "Vaelen the Ash-Lich",
  "Dread Warden Kael",
  "Vorath, Bone Sovereign",
  "Nyxar of the Hollow",
];

const BUDDY_CAST_LINES = ["LIGHTNING!", "FIREBALL!", "ICE TIME!", "WATCH OUT!", "PEW PEW!"];
const BUDDY_COMBO_LINES = ["COMBO TIME!", "NAILED IT!", "YEET!", "TEAMWORK!"];
const BUDDY_TUMBLE_LINES = ["MY HAT!", "OOPS!", "WHOA!!", "NOT AGAIN!"];

export class DungeonEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: DungeonTextures;
  public input: InputManager;
  private callbacks: EngineCallbacks;

  private playerRig: PlayerRig;
  private buddyRig: PlayerRig;
  private aimReticle: THREE.Group;
  private aimLine: THREE.Line;
  private torches: TorchProp[] = [];
  private obstacles: Obstacle[] = [];

  private particleGeo = new THREE.OctahedronGeometry(0.14, 0);

  public save: SaveData;
  public stats: PlayerStats;
  private gameState: "title" | "playing" | "victory" | "defeat" = "title";
  private tier = 1;
  private wave = 1;
  private totalWaves = 4;
  private runTime = 0;

  // Player state
  private px = 0;
  private pz = 6;
  private prevPx = 0;
  private prevPz = 6;
  private aimAngle = -Math.PI / 2;
  private aimWorldX = 0;
  private aimWorldZ = 0;
  private hp = 120;
  private invulnTimer = 0;
  private dodgeTimer = 0;
  private dodgeDuration = 0.28;
  private dodgeDirX = 0;
  private dodgeDirZ = -1;
  private dodgeLandSquash = 0;
  private castAnimTimer = 0;
  private walkPhase = 0;
  private hatLagX = 0;
  private hatLagZ = 0;

  // AI Wizard Buddy ("Pip") state
  private bx = -2.4;
  private by = 0;
  private bz = 7.2;
  private bvx = 0;
  private bvy = 0;
  private bvz = 0;
  private brx = 0;
  private bry = 0;
  private brz = 0;
  private bavx = 0;
  private bavy = 0;
  private bavz = 0;
  private buddyAimAngle = -Math.PI / 2;
  private buddyCastTimer = 1.4;
  private buddyCastAnim = 0;
  private buddyWalkPhase = 0;
  private buddyTumbleTimer = 0;
  private buddyPopTimer = 0;
  private buddySpeechCooldown = 0;
  private buddyPrimedElement: ElementType | null = null;
  private buddyPrimeTimer = 0;
  private buddyCoopReactTimer = 0;
  private buddyWanderAngle = 0;

  // Cooldowns & prime
  private cdFire = 0;
  private cdLightning = 0;
  private cdFrost = 0;
  private cdDodge = 0;
  private cdFusion = 0;
  private primedElement: ElementType | null = null;
  private primeTimer = 0;

  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private time = 0;
  private nextEnemyId = 1;
  private hudEmitTimer = 0;

  private enemies: EnemyEntity[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private tempEffects: TempEffect[] = [];
  private groundZones: GroundZone[] = [];
  private pendingActions: PendingAction[] = [];
  private floorLoot: FloorLoot[] = [];

  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private rayTarget = new THREE.Vector3();
  private projVec = new THREE.Vector3();

  private rafId = 0;
  private lastFrame = 0;
  private paused = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.save = loadSaveData();
    this.tier = this.save.selectedTier;
    sound.muted = this.save.muted;
    this.stats = computePlayerStats(this.save.equipped);
    this.hp = this.stats.maxHp;

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(this.computeRetroPixelRatio());
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.setClearColor(0x0b0a10, 1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.28;
    this.renderer.domElement.className = "game-canvas";
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0b0e16, 0.014);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(this.computeCameraFov(w, h), w / h, 0.5, 110);
    this.camera.position.set(0, 21, 22);
    this.camera.lookAt(0, 0, 4);

    this.textures = createDungeonTextures();
    this.buildDungeonRoom();

    this.playerRig = createPlayerRig(this.textures, "player");
    this.playerRig.root.position.set(this.px, 0, this.pz);
    this.scene.add(this.playerRig.root);
    this.refreshPlayerTint();

    this.buddyRig = createPlayerRig(this.textures, "buddy");
    this.buddyRig.root.position.set(this.bx, 0, this.bz);
    this.scene.add(this.buddyRig.root);

    const aim = this.createAimIndicators();
    this.aimReticle = aim.reticle;
    this.aimLine = aim.line;
    this.scene.add(this.aimReticle, this.aimLine);

    this.input = new InputManager(this.renderer.domElement, {
      onCastSpell: (spell) => this.handleCastSpell(spell),
      onDodge: () => this.handleDodge(),
      onInteractLoot: () => this.interactNearestLoot(),
      onToggleGear: () => this.callbacks.onToggleGear(),
      onTogglePause: () => this.callbacks.onTogglePause(),
    });
    this.input.uiBlocksCombat = true;

    window.addEventListener("resize", this.handleResize);
    window.addEventListener("orientationchange", this.handleOrientationChange);
    this.callbacks.onSaveChanged(this.save, this.stats);

    this.lastFrame = performance.now();
    this.emitHud();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private computeCameraFov(w: number, h: number): number {
    const aspect = w / Math.max(1, h);
    if (aspect > 1.7 && h < 500) return 32; // wide mobile landscape framing
    if (aspect < 0.75) return 44; // portrait mobile framing
    return 36;
  }

  /**
   * Subtle 50% retro-crisp internal resolution scale (~640x360-class on mobile landscape,
   * ~740x460 on 1280x800 desktop) upscaled with crisp pixelated CSS while HTML UI stays full-res.
   */
  private computeRetroPixelRatio(): number {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const targetLongEdge = w <= 960 ? 640 : 760;
    const ratio = targetLongEdge / Math.max(w, h, 320);
    return Math.max(0.55, Math.min(0.65, ratio));
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.fov = this.computeCameraFov(w, h);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.computeRetroPixelRatio());
    this.renderer.setSize(w, h);
  };

  private handleOrientationChange = (): void => {
    this.handleResize();
    window.setTimeout(this.handleResize, 120);
  };

  private buildDungeonRoom(): void {
    // Warm classic raid-crypt lighting (cool upper stone bounce + warm amber torchlight key)
    const hemi = new THREE.HemisphereLight(0x8899cc, 0x3b2c24, 1.45);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xffdfb8, 1.05);
    dir.position.set(-10, 24, 14);
    this.scene.add(dir);

    const floorSize = ARENA_HALF * 2 + 2;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(floorSize, floorSize),
      new THREE.MeshStandardMaterial({
        map: this.textures.floor,
        roughness: 0.88,
        metalness: 0.06,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({
      map: this.textures.wall,
      roughness: 0.9,
      flatShading: false,
    });
    const wallH = 5.2;
    const wallT = 1.4;
    const span = ARENA_HALF * 2 + wallT * 2;

    const north = new THREE.Mesh(new THREE.BoxGeometry(span, wallH, wallT), wallMat);
    north.position.set(0, wallH / 2, -ARENA_HALF - wallT / 2);
    const south = new THREE.Mesh(new THREE.BoxGeometry(span, 1.25, wallT), wallMat);
    south.position.set(0, 0.625, ARENA_HALF + wallT / 2);
    const west = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, span), wallMat);
    west.position.set(-ARENA_HALF - wallT / 2, wallH / 2, 0);
    const east = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, span), wallMat);
    east.position.set(ARENA_HALF + wallT / 2, wallH / 2, 0);
    this.scene.add(north, south, west, east);

    // Carved vaulted stone crypt arches & rounded columns lining North, West, and East walls
    const bayWidth = 6.8;
    const bayOffsets = [-13.6, -6.8, 0, 6.8, 13.6];
    for (let i = 0; i < bayOffsets.length; i++) {
      const off = bayOffsets[i];
      // North wall arches (torches in bays 0, 2, 4 -> rich warm pools across crypt)
      const nBay = createCryptArchBay(this.textures, bayWidth, wallH, i === 0 || i === 2 || i === 4);
      nBay.group.position.set(off, 0, -ARENA_HALF);
      this.scene.add(nBay.group);
      if (nBay.torch) this.torches.push(nBay.torch);

      // West wall arches (torches in bays 1, 3)
      const wBay = createCryptArchBay(this.textures, bayWidth, wallH, i === 1 || i === 3);
      wBay.group.position.set(-ARENA_HALF, 0, off);
      wBay.group.rotation.y = Math.PI / 2;
      this.scene.add(wBay.group);
      if (wBay.torch) this.torches.push(wBay.torch);

      // East wall arches (torches in bays 1, 3)
      const eBay = createCryptArchBay(this.textures, bayWidth, wallH, i === 1 || i === 3);
      eBay.group.position.set(ARENA_HALF, 0, off);
      eBay.group.rotation.y = -Math.PI / 2;
      this.scene.add(eBay.group);
      if (eBay.torch) this.torches.push(eBay.torch);
    }

    // Interior rounded carved stone columns
    const pillarCoords: [number, number][] = [
      [-8.5, -7.5],
      [8.5, -7.5],
      [-8.5, 7.5],
      [8.5, 7.5],
    ];
    for (const [x, z] of pillarCoords) {
      const p = createPillarProp(this.textures);
      p.position.set(x, 0, z);
      this.scene.add(p);
      this.obstacles.push({ minX: x - 0.95, maxX: x + 0.95, minZ: z - 0.95, maxZ: z + 0.95 });

      // Warm wall-mounted torch on front face of each interior column
      const pt = createWallTorch(new THREE.Vector3(x, 2.55, z + 0.68), 0, 32);
      this.scene.add(pt.group);
      this.torches.push(pt);
    }

    const sarcCoords: [number, number][] = [
      [-12.2, 0],
      [12.2, 0],
    ];
    for (const [x, z] of sarcCoords) {
      const s = createSarcophagusProp(this.textures);
      s.position.set(x, 0, z);
      this.scene.add(s);
      this.obstacles.push({ minX: x - 0.95, maxX: x + 0.95, minZ: z - 1.45, maxZ: z + 1.45 });
    }
  }

  private createAimIndicators(): { reticle: THREE.Group; line: THREE.Line } {
    const reticle = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.44, 18),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    const dot = new THREE.Mesh(
      new THREE.CircleGeometry(0.1, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    dot.rotation.x = -Math.PI / 2;
    dot.position.y = 0.07;
    reticle.add(ring, dot);

    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.12, 0),
      new THREE.Vector3(0, 0.12, -3),
    ]);
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.34,
    });
    const line = new THREE.Line(lineGeo, lineMat);
    return { reticle, line };
  }

  public startRun(tier?: number): void {
    sound.unlock();
    if (tier !== undefined) {
      this.tier = Math.max(1, Math.min(this.save.highestTier, tier));
      this.save.selectedTier = this.tier;
      this.persistSave();
    }
    this.clearArenaEntities();
    this.stats = computePlayerStats(this.save.equipped);
    this.refreshPlayerTint();
    this.hp = this.stats.maxHp;
    this.px = 0;
    this.pz = 8;
    this.prevPx = 0;
    this.prevPz = 8;
    this.aimAngle = -Math.PI / 2;
    this.aimWorldX = 0;
    this.aimWorldZ = 0;
    this.invulnTimer = 0.6;
    this.dodgeTimer = 0;
    this.dodgeLandSquash = 0;
    this.cdFire = 0;
    this.cdLightning = 0;
    this.cdFrost = 0;
    this.cdDodge = 0;
    this.cdFusion = 0;
    this.primedElement = null;
    this.primeTimer = 0;
    this.playerRig.setPrime(null);

    // Reset AI Wizard Buddy ("Pip")
    this.bx = -2.4;
    this.by = 0;
    this.bz = 8.4;
    this.bvx = 0;
    this.bvy = 0;
    this.bvz = 0;
    this.brx = 0;
    this.bry = 0;
    this.brz = 0;
    this.buddyTumbleTimer = 0;
    this.buddyPopTimer = 0;
    this.buddyCastTimer = 1.1;
    this.buddyPrimedElement = null;
    this.buddyPrimeTimer = 0;
    this.buddyCoopReactTimer = 0;
    this.buddyRig.setPrime(null);

    this.wave = 1;
    this.runTime = 0;
    this.gameState = "playing";
    this.paused = false;
    this.input.uiBlocksCombat = false;
    this.spawnWave(1);
    this.sayBuddy("LET'S GO!");
    this.emitHud();
  }

  public setUiBlocksCombat(blocked: boolean): void {
    this.input.uiBlocksCombat = blocked || this.gameState === "title" || this.gameState === "defeat";
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.input.uiBlocksCombat = true;
      this.input.touchMoveX = 0;
      this.input.touchMoveZ = 0;
    }
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public getState(): string {
    return this.gameState;
  }

  /** Debug snapshot used by automated verification to confirm the simulation is frozen while paused. */
  public getDebugSnapshot(): Record<string, number | string | boolean> {
    return {
      paused: this.paused,
      state: this.gameState,
      runTime: Number(this.runTime.toFixed(3)),
      time: Number(this.time.toFixed(3)),
      px: Number(this.px.toFixed(3)),
      pz: Number(this.pz.toFixed(3)),
      bx: Number(this.bx.toFixed(3)),
      bz: Number(this.bz.toFixed(3)),
      enemies: this.enemies.map((en) => en.x.toFixed(2) + "," + en.z.toFixed(2)).join("|"),
      projectiles: this.projectiles.length,
    };
  }

  private refreshPlayerTint(): void {
    this.playerRig.applyGear(this.save.equipped);
  }

  public setMuted(muted: boolean): void {
    sound.muted = muted;
    this.save.muted = muted;
    this.persistSave();
  }

  public equipItem(item: GearItem, fromLootId?: string, fromBagIndex?: number): void {
    sound.unlock();
    sound.playEquip();
    const slot: GearSlot = item.slot;
    const prev = this.save.equipped[slot];
    this.save.equipped[slot] = item;
    if (fromLootId) this.removeFloorLoot(fromLootId);
    if (fromBagIndex !== undefined && fromBagIndex >= 0 && fromBagIndex < this.save.bag.length) {
      this.save.bag.splice(fromBagIndex, 1);
    }
    if (prev && prev.id !== item.id) {
      this.save.bag.unshift(prev);
      if (this.save.bag.length > 28) this.save.bag.pop();
    }
    const oldMax = this.stats.maxHp;
    this.stats = computePlayerStats(this.save.equipped);
    this.refreshPlayerTint();
    const hpDiff = this.stats.maxHp - oldMax;
    this.hp = Math.min(this.stats.maxHp, hpDiff > 0 ? this.hp + hpDiff : this.hp);
    this.persistSave();
    this.emitHud();
  }

  public salvageItem(item: GearItem, fromLootId?: string, fromBagIndex?: number): void {
    sound.unlock();
    sound.playEquip();
    this.save.arcaneDust += item.salvageValue;
    if (fromLootId) this.removeFloorLoot(fromLootId);
    if (fromBagIndex !== undefined && fromBagIndex >= 0 && fromBagIndex < this.save.bag.length) {
      this.save.bag.splice(fromBagIndex, 1);
    }
    if (this.gameState === "playing") {
      const heal = Math.round(this.stats.maxHp * 0.12);
      this.hp = Math.min(this.stats.maxHp, this.hp + heal);
      this.spawnFloatingWorldText(this.px, 2.2, this.pz, "+" + item.salvageValue + " Dust  +" + heal + " HP", "#fbbf24");
    }
    this.persistSave();
    this.emitHud();
  }

  /** Recompute stats after the Character screen directly changed equipped slots (unequip / salvage equipped). */
  public equipRefreshAfterManualChange(): void {
    const oldMax = this.stats.maxHp;
    this.stats = computePlayerStats(this.save.equipped);
    this.hp = Math.min(this.stats.maxHp, this.stats.maxHp > oldMax ? this.hp + (this.stats.maxHp - oldMax) : this.hp);
    this.refreshPlayerTint();
    sound.playEquip();
    this.persistSave();
    this.emitHud();
  }

  public storeLootToBag(lootId: string): void {
    const entry = this.floorLoot.find((l) => l.id === lootId);
    if (!entry) return;
    this.save.bag.unshift(entry.item);
    if (this.save.bag.length > 28) this.save.bag.pop();
    this.removeFloorLoot(lootId);
    this.persistSave();
    this.emitHud();
  }

  public inspectLootById(lootId: string): void {
    const entry = this.floorLoot.find((l) => l.id === lootId);
    if (entry) this.callbacks.onInspectLoot(entry.id, entry.item);
  }

  private interactNearestLoot(): void {
    if (this.floorLoot.length === 0) return;
    let best: FloorLoot | null = null;
    let bestDist = 4.8;
    for (const l of this.floorLoot) {
      const d = Math.hypot(l.x - this.px, l.z - this.pz);
      if (d < bestDist) {
        bestDist = d;
        best = l;
      }
    }
    if (best) this.callbacks.onInspectLoot(best.id, best.item);
  }

  private persistSave(): void {
    saveSaveData(this.save);
    this.callbacks.onSaveChanged(this.save, this.stats);
  }

  private clearArenaEntities(): void {
    for (const e of this.enemies) {
      this.scene.remove(e.rig.root);
      if (e.slamTelegraph) this.scene.remove(e.slamTelegraph.mesh);
    }
    this.enemies = [];
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
    for (const pt of this.particles) this.scene.remove(pt.mesh);
    this.particles = [];
    for (const t of this.tempEffects) this.scene.remove(t.obj);
    this.tempEffects = [];
    for (const z of this.groundZones) this.scene.remove(z.mesh);
    this.groundZones = [];
    for (const l of this.floorLoot) this.scene.remove(l.group);
    this.floorLoot = [];
    this.pendingActions = [];
  }

  private getCooldown(base: number): number {
    return Math.max(0.16, base * (1 - this.stats.cooldownReduction));
  }

  // ==================== SPELLS, CO-OP FUSION & DODGE ====================

  private handleCastSpell(spell: SpellId): void {
    if (this.gameState !== "playing") return;
    sound.unlock();

    // 1. Check self-fusion first
    if (this.primedElement && this.primedElement !== spell && this.primeTimer > 0 && this.cdFusion <= 0) {
      const fusion = getFusionForPair(this.primedElement, spell);
      if (fusion) {
        this.primedElement = null;
        this.primeTimer = 0;
        this.playerRig.setPrime(null);
        this.cdFusion = this.getCooldown(2.0);
        this.castAnimTimer = 0.3;
        this.unleashFusion(fusion, this.aimWorldX, this.aimWorldZ, false);
        return;
      }
    }

    // 2. Check CROSS-PLAYER CO-OP FUSION with AI Buddy Pip!
    if (this.buddyPrimedElement && this.buddyPrimedElement !== spell && this.buddyPrimeTimer > 0 && this.cdFusion <= 0) {
      const fusion = getFusionForPair(this.buddyPrimedElement, spell);
      if (fusion) {
        this.buddyPrimedElement = null;
        this.buddyPrimeTimer = 0;
        this.buddyRig.setPrime(null);
        this.cdFusion = this.getCooldown(1.85);
        this.castAnimTimer = 0.32;
        this.sayBuddy(BUDDY_COMBO_LINES[Math.floor(Math.random() * BUDDY_COMBO_LINES.length)], true);
        this.unleashFusion(fusion, this.aimWorldX, this.aimWorldZ, true);
        return;
      }
    }

    if (spell === "fire" && this.cdFire > 0) return;
    if (spell === "lightning" && this.cdLightning > 0) return;
    if (spell === "frost" && this.cdFrost > 0) return;

    this.castAnimTimer = 0.24;

    if (spell === "fire") {
      this.cdFire = this.getCooldown(0.45);
      this.castFireballFrom(this.px, this.pz, this.aimAngle, this.stats.spellPower * 1.3, false);
    } else if (spell === "lightning") {
      this.cdLightning = this.getCooldown(0.55);
      this.castArcLightningFrom(this.px, this.pz, this.aimAngle, this.stats.spellPower * 1.15);
    } else {
      this.cdFrost = this.getCooldown(0.5);
      this.castFrostLanceFrom(this.px, this.pz, this.aimAngle, this.stats.spellPower * 1.12, this.stats.legendaries.has("frost_triple"), false);
    }

    this.primedElement = spell;
    this.primeTimer = PRIME_DURATION;
    this.playerRig.setPrime(spell);
    // Buddy might opportunistically follow up with a Co-op Fusion!
    if (this.buddyTumbleTimer <= 0 && this.cdFusion <= 0 && Math.random() < 0.42) {
      this.buddyCoopReactTimer = 0.42 + Math.random() * 0.25;
    }
  }

  private handleDodge(): void {
    if (this.gameState !== "playing" || this.cdDodge > 0 || this.dodgeTimer > 0) return;
    sound.unlock();
    sound.playDodge();

    this.cdDodge = this.getCooldown(1.45);
    this.dodgeTimer = this.dodgeDuration;
    this.invulnTimer = Math.max(this.invulnTimer, 0.38);

    if (Math.hypot(this.input.moveX, this.input.moveZ) > 0.15) {
      const len = Math.hypot(this.input.moveX, this.input.moveZ);
      this.dodgeDirX = this.input.moveX / len;
      this.dodgeDirZ = this.input.moveZ / len;
    } else {
      this.dodgeDirX = Math.cos(this.aimAngle);
      this.dodgeDirZ = Math.sin(this.aimAngle);
    }

    this.spawnBurst(this.px, 0.8, this.pz, 0x7dd3fc, 14, 5.0);

    if (this.stats.legendaries.has("dodge_fire_nova")) {
      const r = 3.6 * this.stats.areaSize;
      const dmg = this.stats.spellPower * 1.45;
      this.spawnRingExplosion(this.px, this.pz, r, 0xff6b1a);
      this.spawnBurst(this.px, 0.8, this.pz, 0xff8c1a, 22, 7.5);
      this.damageEnemiesInRadius(this.px, this.pz, r, dmg, false, "#ff8c1a", 12, 7);
      sound.playSpell("fire");
    }
  }

  private castFireballFrom(ox: number, oz: number, angle: number, damage: number, fromBuddy: boolean): void {
    sound.playSpell("fire");
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    const speed = fromBuddy ? 18 : 21;

    const mesh = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.DodecahedronGeometry(fromBuddy ? 0.27 : 0.32, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd166 })
    );
    const shell = new THREE.Mesh(
      new THREE.DodecahedronGeometry(fromBuddy ? 0.38 : 0.45, 0),
      new THREE.MeshBasicMaterial({
        color: 0xff5a1f,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
      })
    );
    mesh.add(core, shell);
    mesh.position.set(ox + dx * 0.9, 1.15, oz + dz * 0.9);
    this.scene.add(mesh);

    this.projectiles.push({
      fromPlayer: true,
      fromBuddy,
      kind: "fireball",
      mesh,
      x: ox + dx * 0.9,
      z: oz + dz * 0.9,
      vx: dx * speed,
      vz: dz * speed,
      radius: 0.48,
      damage,
      life: 1.4,
      pierce: false,
      hitIds: new Set(),
      aoeRadius: 2.5 * this.stats.areaSize,
      isFusion: false,
    });
  }

  private castArcLightningFrom(ox: number, oz: number, angle: number, baseDamage: number): void {
    sound.playSpell("lightning");
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    const range = 13.5 * this.stats.areaSize;

    let firstTarget: EnemyEntity | null = null;
    let bestScore = Infinity;
    for (const e of this.enemies) {
      if (e.deadRagdoll || e.hp <= 0) continue;
      const ex = e.x - ox;
      const ez = e.z - oz;
      const dist = Math.hypot(ex, ez);
      if (dist > range) continue;
      const dot = (ex * dx + ez * dz) / Math.max(0.001, dist);
      if (dot < 0.52) continue;
      const score = dist * (1.4 - dot);
      if (score < bestScore) {
        bestScore = score;
        firstTarget = e;
      }
    }

    if (!firstTarget) {
      const endX = ox + dx * 9.5;
      const endZ = oz + dz * 9.5;
      this.spawnLightningArc(ox + dx * 0.7, 1.25, oz + dz * 0.7, endX, 1.1, endZ, 0x38bdf8, 0.22);
      this.spawnBurst(endX, 1.0, endZ, 0x38bdf8, 10, 5);
      return;
    }

    const hitSet = new Set<number>();
    let curX = ox + dx * 0.7;
    let curZ = oz + dz * 0.7;
    let curTarget: EnemyEntity | null = firstTarget;
    const maxChains = 4;

    for (let chain = 0; chain < maxChains && curTarget; chain++) {
      hitSet.add(curTarget.id);
      this.spawnLightningArc(curX, 1.25, curZ, curTarget.x, 1.2, curTarget.z, 0x38bdf8, 0.25);
      this.spawnBurst(curTarget.x, 1.2, curTarget.z, 0x7dd3fc, 8, 5);
      const dmg = baseDamage * (1 - chain * 0.11);
      this.applyDamageToEnemy(curTarget, dmg, false, "#38bdf8", curX, curZ, 6.5, 3.2);

      curX = curTarget.x;
      curZ = curTarget.z;
      curTarget = this.findNearestEnemy(curX, curZ, 6.2 * this.stats.areaSize, hitSet);
    }
  }

  private castFrostLanceFrom(
    ox: number,
    oz: number,
    angle: number,
    damage: number,
    triple: boolean,
    fromBuddy: boolean
  ): void {
    sound.playSpell("frost");
    const angles = triple ? [angle - 0.18, angle, angle + 0.18] : [angle];

    for (const ang of angles) {
      const dx = Math.cos(ang);
      const dz = Math.sin(ang);
      const speed = fromBuddy ? 22 : 26;

      const mesh = new THREE.Group();
      const shard = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 1.35, 5),
        new THREE.MeshBasicMaterial({ color: 0x67e8f9 })
      );
      shard.rotation.x = Math.PI / 2;
      const glow = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 1.5, 5),
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
        })
      );
      glow.rotation.x = Math.PI / 2;
      mesh.add(shard, glow);
      mesh.position.set(ox + dx * 0.9, 1.15, oz + dz * 0.9);
      mesh.rotation.y = Math.atan2(dx, dz);
      this.scene.add(mesh);

      this.projectiles.push({
        fromPlayer: true,
        fromBuddy,
        kind: "frost_lance",
        mesh,
        x: ox + dx * 0.9,
        z: oz + dz * 0.9,
        vx: dx * speed,
        vz: dz * speed,
        radius: 0.46,
        damage,
        life: 1.15,
        pierce: true,
        hitIds: new Set(),
        aoeRadius: 0,
        isFusion: false,
      });
    }
  }

  private unleashFusion(fusion: FusionId, targetX: number, targetZ: number, isCoop: boolean): void {
    sound.playFusion(fusion);
    sound.playYeet();
    this.callbacks.onComboBanner(fusion, isCoop);
    this.hitstopTimer = 0.055;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.65);

    const dx = targetX - this.px;
    const dz = targetZ - this.pz;
    const dist = Math.hypot(dx, dz);
    const maxCast = 10.5;
    const tx = dist > maxCast ? this.px + (dx / dist) * maxCast : targetX;
    const tz = dist > maxCast ? this.pz + (dz / dist) * maxCast : targetZ;
    const cx = THREE.MathUtils.clamp(tx, -ARENA_HALF + 1.5, ARENA_HALF - 1.5);
    const cz = THREE.MathUtils.clamp(tz, -ARENA_HALF + 1.5, ARENA_HALF - 1.5);

    const coopBonus = isCoop ? 1.15 : 1.0;
    const fusionPower = this.stats.spellPower * this.stats.fusionDamage * coopBonus;

    // Harmless comedy knockback if Pip is near the huge blast!
    this.tryKnockbackBuddy(cx, cz, 6.8, 13.5, 9.5);

    if (fusion === "plasma_storm") {
      const triggerBlast = (bx: number, bz: number, scaleMult: number) => {
        const radius = 5.6 * this.stats.areaSize * scaleMult;
        this.spawnRingExplosion(bx, bz, radius, 0xff7b1a);
        this.spawnRingExplosion(bx, bz, radius * 0.82, 0x38bdf8);
        this.spawnBurst(bx, 1.1, bz, 0xff8c1a, 34, 11);
        this.spawnBurst(bx, 1.4, bz, 0x38bdf8, 28, 10);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.55);

        const hits = this.damageEnemiesInRadius(bx, bz, radius, fusionPower * 2.45, true, "#fb923c", 18, 11.5);
        for (const e of hits) {
          this.spawnLightningArc(bx, 2.8, bz, e.x, 1.2, e.z, 0x38bdf8, 0.34);
          this.spawnLightningArc(this.px, 1.3, this.pz, e.x, 1.2, e.z, 0xff8c1a, 0.22);
        }
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2 + Math.random() * 0.6;
          this.spawnLightningArc(
            bx,
            2.4,
            bz,
            bx + Math.cos(ang) * radius * 0.85,
            0.3,
            bz + Math.sin(ang) * radius * 0.85,
            i % 2 === 0 ? 0x38bdf8 : 0xff7b1a,
            0.3
          );
        }
      };

      triggerBlast(cx, cz, 1.0);

      if (this.stats.legendaries.has("plasma_double")) {
        this.pendingActions.push({
          delay: 0.36,
          fn: () => {
            sound.playFusion("plasma_storm");
            triggerBlast(cx, cz, 1.12);
          },
        });
      }
    } else if (fusion === "thermal_shatter") {
      const radius = 5.4 * this.stats.areaSize;
      this.spawnRingExplosion(cx, cz, radius, 0x67e8f9);
      this.spawnBurst(cx, 0.8, cz, 0x67e8f9, 26, 8);

      const spireGroup = new THREE.Group();
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2;
        const r = i === 0 ? 0 : radius * 0.48;
        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(0.35, 1.9, 5),
          new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.85 })
        );
        spire.position.set(cx + Math.cos(ang) * r, 0.95, cz + Math.sin(ang) * r);
        spireGroup.add(spire);
      }
      this.scene.add(spireGroup);
      this.tempEffects.push({ obj: spireGroup, life: 0.25, maxLife: 0.25, fade: false });

      for (const e of this.enemies) {
        if (!e.deadRagdoll && Math.hypot(e.x - cx, e.z - cz) <= radius + e.radius) {
          e.freezeTimer = Math.max(e.freezeTimer, 1.5);
          e.slowTimer = Math.max(e.slowTimer, 3.0);
        }
      }

      this.pendingActions.push({
        delay: 0.22,
        fn: () => {
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.65);
          sound.playYeet();
          this.spawnRingExplosion(cx, cz, radius * 1.15, 0xff5a1f);
          this.spawnBurst(cx, 1.1, cz, 0xff6b1a, 38, 12);
          this.spawnBurst(cx, 1.1, cz, 0x67e8f9, 24, 10);
          this.damageEnemiesInRadius(cx, cz, radius * 1.1, fusionPower * 2.75, true, "#ff8c1a", 20, 13.0);

          if (this.stats.legendaries.has("shatter_burn")) {
            this.spawnGroundZone("burning_ground", cx, cz, radius * 0.85, 4.2, 0.45, fusionPower * 0.55);
          }
        },
      });
    } else {
      const radius = 4.9 * this.stats.areaSize;
      this.spawnRingExplosion(cx, cz, radius, 0x38bdf8);
      this.spawnBurst(cx, 1.0, cz, 0x67e8f9, 26, 8);
      this.damageEnemiesInRadius(cx, cz, radius, fusionPower * 1.15, true, "#38bdf8", 14, 9.5);
      this.spawnGroundZone("cryo_conduit", cx, cz, radius, 4.6, 0.45, fusionPower * 0.78);
    }
  }

  private spawnGroundZone(
    kind: "cryo_conduit" | "burning_ground",
    x: number,
    z: number,
    radius: number,
    duration: number,
    tickInterval: number,
    damage: number
  ): void {
    const color = kind === "cryo_conduit" ? 0x38bdf8 : 0xff5a1f;
    const innerColor = kind === "cryo_conduit" ? 0x67e8f9 : 0xfbbf24;
    const group = new THREE.Group();
    group.position.set(x, 0.06, z);

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 28),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    disc.rotation.x = -Math.PI / 2;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.22, radius, 28),
      new THREE.MeshBasicMaterial({
        color: innerColor,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    group.add(disc, ring);
    this.scene.add(group);

    this.groundZones.push({
      kind,
      x,
      z,
      radius,
      life: duration,
      tickTimer: 0.05,
      tickInterval,
      damage,
      mesh: group,
      isFusion: true,
    });
  }

  // ==================== AI CO-OP BUDDY ("PIP") ====================

  private sayBuddy(text: string, force = false): void {
    if (!force && this.buddySpeechCooldown > 0) return;
    this.buddySpeechCooldown = force ? 1.0 : 2.6;
    const pt = this.worldToScreen(this.bx, this.by + 2.9, this.bz);
    if (pt) {
      this.callbacks.onBuddySpeech(pt.x, pt.y, text);
    }
  }

  private tryKnockbackBuddy(ox: number, oz: number, radius: number, force: number, lift: number): void {
    if (this.gameState !== "playing") return;
    const dx = this.bx - ox;
    const dz = this.bz - oz;
    const dist = Math.hypot(dx, dz);
    if (dist > radius) return;
    const nx = dist > 0.05 ? dx / dist : Math.cos(Math.random() * Math.PI * 2);
    const nz = dist > 0.05 ? dz / dist : Math.sin(Math.random() * Math.PI * 2);
    this.bvx = nx * force;
    this.bvz = nz * force;
    this.bvy = lift;
    this.bavx = (Math.random() - 0.5) * 18;
    this.bavy = (Math.random() - 0.5) * 14;
    this.bavz = (Math.random() - 0.5) * 18;
    this.buddyTumbleTimer = 1.25;
    this.sayBuddy(BUDDY_TUMBLE_LINES[Math.floor(Math.random() * BUDDY_TUMBLE_LINES.length)], true);
  }

  private updateBuddy(dt: number): void {
    this.buddySpeechCooldown = Math.max(0, this.buddySpeechCooldown - dt);
    this.buddyCastAnim = Math.max(0, this.buddyCastAnim - dt);
    this.buddyPopTimer = Math.max(0, this.buddyPopTimer - dt);

    if (this.buddyPrimeTimer > 0) {
      this.buddyPrimeTimer -= dt;
      if (this.buddyPrimeTimer <= 0) {
        this.buddyPrimedElement = null;
        this.buddyRig.setPrime(null);
      }
    }

    // Harmless comedy tumble physics!
    if (this.buddyTumbleTimer > 0) {
      this.buddyTumbleTimer -= dt;
      this.bvy -= 26 * dt;
      this.by += this.bvy * dt;
      if (this.by <= 0) {
        this.by = 0;
        if (Math.abs(this.bvy) > 2.4) {
          this.bvy = -this.bvy * 0.48;
          sound.playBonk(0.9);
          this.spawnBurst(this.bx, 0.4, this.bz, 0x34d399, 6, 4);
        } else {
          this.bvy = 0;
        }
        this.bvx *= 0.85;
        this.bvz *= 0.85;
      }
      let nx = this.bx + this.bvx * dt;
      let nz = this.bz + this.bvz * dt;
      if (Math.abs(nx) > ARENA_HALF - 0.7) {
        nx = THREE.MathUtils.clamp(nx, -ARENA_HALF + 0.7, ARENA_HALF - 0.7);
        this.bvx = -this.bvx * 0.65;
        sound.playBonk(1.0);
      }
      if (Math.abs(nz) > ARENA_HALF - 0.7) {
        nz = THREE.MathUtils.clamp(nz, -ARENA_HALF + 0.7, ARENA_HALF - 0.7);
        this.bvz = -this.bvz * 0.65;
        sound.playBonk(1.0);
      }
      const [rx, rz] = this.resolveMovement(nx, nz, 0.55);
      if (Math.hypot(rx - nx, rz - nz) > 0.04) {
        this.bvx = -this.bvx * 0.6;
        this.bvz = -this.bvz * 0.6;
        sound.playBonk(0.9);
      }
      this.bx = rx;
      this.bz = rz;
      this.brx += this.bavx * dt;
      this.bry += this.bavy * dt;
      this.brz += this.bavz * dt;

      this.buddyRig.root.position.set(this.bx, this.by, this.bz);
      this.buddyRig.body.rotation.set(this.brx, this.bry, this.brz);
      this.buddyRig.body.scale.setScalar(0.92);

      if (this.buddyTumbleTimer <= 0) {
        this.by = 0;
        this.brx = 0;
        this.brz = 0;
        this.buddyPopTimer = 0.28;
        sound.playBuddyPop();
        this.spawnBurst(this.bx, 0.7, this.bz, 0xfde047, 10, 4.5);
      }
      return;
    }

    // Follow player + clumsy dodge away from nearby enemies
    this.buddyWanderAngle += dt * 1.1;
    const desiredX = this.px + Math.cos(this.buddyWanderAngle) * 3.4;
    const desiredZ = this.pz + Math.sin(this.buddyWanderAngle) * 3.4;
    let mvX = desiredX - this.bx;
    let mvZ = desiredZ - this.bz;
    const followDist = Math.hypot(mvX, mvZ);
    if (followDist > 0.5) {
      mvX /= followDist;
      mvZ /= followDist;
    } else {
      mvX = 0;
      mvZ = 0;
    }

    // Avoid hugging enemies
    for (const e of this.enemies) {
      if (e.deadRagdoll || e.hp <= 0) continue;
      const ex = this.bx - e.x;
      const ez = this.bz - e.z;
      const d = Math.hypot(ex, ez);
      if (d > 0.01 && d < 4.5) {
        mvX += (ex / d) * 1.6;
        mvZ += (ez / d) * 1.6;
      }
    }

    const mvLen = Math.hypot(mvX, mvZ);
    const buddySpeed = 6.2;
    let stepX = 0;
    let stepZ = 0;
    if (mvLen > 0.15) {
      stepX = (mvX / mvLen) * buddySpeed * dt;
      stepZ = (mvZ / mvLen) * buddySpeed * dt;
      const [nx, nz] = this.resolveMovement(this.bx + stepX, this.bz + stepZ, 0.55);
      this.bx = nx;
      this.bz = nz;
      this.buddyWalkPhase += dt * 13.5;
    }

    // Pick nearest live enemy to aim at
    const target = this.findNearestEnemy(this.bx, this.bz, 15, new Set());
    if (target) {
      this.buddyAimAngle = Math.atan2(target.z - this.bz, target.x - this.bx);
    } else if (mvLen > 0.15) {
      this.buddyAimAngle = Math.atan2(mvZ, mvX);
    }

    // Opportunistic Co-op Fusion when player primes an element!
    if (this.buddyCoopReactTimer > 0 && this.gameState === "playing") {
      this.buddyCoopReactTimer -= dt;
      if (this.buddyCoopReactTimer <= 0 && this.primedElement && this.primeTimer > 0 && this.cdFusion <= 0 && target) {
        const others = (["fire", "lightning", "frost"] as SpellId[]).filter((s) => s !== this.primedElement);
        const pick = others[Math.floor(Math.random() * others.length)];
        const fusion = getFusionForPair(this.primedElement, pick);
        if (fusion) {
          this.primedElement = null;
          this.primeTimer = 0;
          this.playerRig.setPrime(null);
          this.cdFusion = this.getCooldown(2.0);
          this.buddyCastAnim = 0.3;
          this.sayBuddy(BUDDY_COMBO_LINES[Math.floor(Math.random() * BUDDY_COMBO_LINES.length)], true);
          this.unleashFusion(fusion, target.x, target.z, true);
          this.buddyCastTimer = 1.9;
        }
      }
    }

    // Regular Buddy base spell casting
    if (this.gameState === "playing" && target) {
      this.buddyCastTimer -= dt;
      if (this.buddyCastTimer <= 0) {
        this.buddyCastTimer = 1.65 + Math.random() * 0.7;
        const spells: SpellId[] = ["fire", "lightning", "frost"];
        // Prefer a different element than player prime for juicy combos
        const choices = this.primedElement ? spells.filter((s) => s !== this.primedElement) : spells;
        const spell = choices[Math.floor(Math.random() * choices.length)];
        this.buddyCastAnim = 0.24;
        const bDmg = this.stats.spellPower * 0.65;
        if (spell === "fire") {
          this.castFireballFrom(this.bx, this.bz, this.buddyAimAngle, bDmg, true);
        } else if (spell === "lightning") {
          this.castArcLightningFrom(this.bx, this.bz, this.buddyAimAngle, bDmg);
        } else {
          this.castFrostLanceFrom(this.bx, this.bz, this.buddyAimAngle, bDmg, false, true);
        }
        this.buddyPrimedElement = spell;
        this.buddyPrimeTimer = BUDDY_PRIME_DURATION;
        this.buddyRig.setPrime(spell);
        if (Math.random() < 0.35) {
          this.sayBuddy(BUDDY_CAST_LINES[Math.floor(Math.random() * BUDDY_CAST_LINES.length)]);
        }
      }
    }

    // Expressive bouncy animation for Pip
    const moving = mvLen > 0.15;
    this.animateWizardRig(
      this.buddyRig,
      this.bx,
      this.bz,
      this.buddyAimAngle,
      moving,
      this.buddyWalkPhase,
      this.buddyCastAnim,
      0,
      this.buddyPopTimer,
      0.92,
      Boolean(this.buddyPrimedElement)
    );
  }

  private animateWizardRig(
    rig: PlayerRig,
    x: number,
    z: number,
    aimAngle: number,
    moving: boolean,
    walkPhase: number,
    castAnim: number,
    dodgeProgress: number,
    squashBoost: number,
    baseScale: number,
    isPrimed: boolean
  ): void {
    rig.root.position.set(x, 0, z);
    const facingY = Math.atan2(Math.cos(aimAngle), Math.sin(aimAngle));

    if (dodgeProgress > 0) {
      // Full forward 360° somersault tumble!
      const arc = Math.sin(dodgeProgress * Math.PI);
      rig.body.position.y = arc * 0.78;
      rig.body.rotation.set(dodgeProgress * Math.PI * 2, facingY, 0);
      const landSquash = dodgeProgress > 0.85 ? (dodgeProgress - 0.85) * 1.1 : 0;
      rig.body.scale.set(
        baseScale * (0.92 + landSquash * 0.2),
        baseScale * (1.12 - landSquash * 0.28),
        baseScale * (0.92 + landSquash * 0.2)
      );
    } else {
      const bounce = moving ? Math.abs(Math.sin(walkPhase)) : 0;
      const waddle = moving ? Math.sin(walkPhase) * 0.11 : Math.sin(this.time * 2.5) * 0.025;
      const recoil = castAnim > 0 ? Math.sin((castAnim / 0.28) * Math.PI) : 0;

      rig.body.position.y = moving ? bounce * 0.26 : Math.sin(this.time * 3.2) * 0.04;
      rig.body.rotation.set(-recoil * 0.22, facingY, waddle);

      // Squash-and-stretch bouncy Marshmallow body!
      const walkStretch = moving ? (bounce - 0.45) * 0.18 : 0;
      const popSquash = squashBoost > 0 ? Math.sin((squashBoost / 0.28) * Math.PI) * 0.24 : 0;
      const castPop = recoil * 0.12;
      const sy = baseScale * (1 + walkStretch - popSquash + castPop);
      const sxz = baseScale * (1 - walkStretch * 0.55 + popSquash * 0.65 - castPop * 0.4);
      rig.body.scale.set(sxz, sy, sxz);
    }

    // Secondary hat / helm bob on movement & cast recoil
    const hatBob = moving ? Math.cos(walkPhase) * 0.16 : Math.sin(this.time * 2.8) * 0.045;
    rig.hatGroup.rotation.x = -hatBob - (castAnim > 0 ? 0.24 : 0);
    rig.hatGroup.rotation.z = moving ? -Math.sin(walkPhase) * 0.12 : Math.sin(this.time * 2.2) * 0.03;

    // Subtle cape flutter & lag behind movement (pivoted at top edge)
    if (dodgeProgress > 0) {
      rig.capePivot.rotation.x = 0.65;
      rig.capePivot.rotation.z = 0;
    } else {
      const speedLag = moving ? 0.42 + Math.sin(walkPhase * 2) * 0.12 : 0.08 + Math.sin(this.time * 3.0) * 0.05;
      rig.capePivot.rotation.x = speedLag + (castAnim > 0 ? 0.22 : 0);
      rig.capePivot.rotation.z = moving ? -Math.sin(walkPhase) * 0.1 : Math.sin(this.time * 2.1) * 0.03;
    }

    // Cute vertical rectangle eyes widen slightly on cast
    const eyeScale = castAnim > 0 ? 1.24 : 1.0;
    rig.eyeGroup.scale.set(eyeScale, eyeScale, 1);

    // Model A animations: 2 inner legs striding + 2 outer dangling arms swinging (right arm holds/thrusts Staff)
    const stride = moving ? Math.sin(walkPhase) : 0;
    if (dodgeProgress > 0) {
      rig.leftLeg.rotation.x = 0.68;
      rig.rightLeg.rotation.x = -0.48;
      rig.leftArm.rotation.x = -0.8;
      rig.rightArm.rotation.x = -0.65;
    } else {
      rig.leftLeg.rotation.x = moving ? stride * 0.72 : Math.sin(this.time * 2.2) * 0.03;
      rig.rightLeg.rotation.x = moving ? -stride * 0.72 : -Math.sin(this.time * 2.2) * 0.03;
      rig.leftArm.rotation.x = castAnim > 0 ? -0.95 : -stride * 0.55;
      // Right arm holds the Staff and thrusts forward toward aim when casting
      rig.rightArm.rotation.x = castAnim > 0 ? -1.28 : -0.18 + stride * 0.42;
    }
    rig.slots.staffOrb.rotation.y += 0.06;

    if (isPrimed) {
      rig.primeRing.rotation.z += 0.07;
      rig.primeOrb.position.set(
        Math.cos(this.time * 6) * 0.95,
        1.35 + Math.sin(this.time * 8) * 0.12,
        Math.sin(this.time * 6) * 0.95
      );
      rig.primeOrb.rotation.y += 0.1;
    }
  }

  // ==================== WAVES & ENEMIES ====================

  private getLivingEnemiesCount(): number {
    let n = 0;
    for (const e of this.enemies) {
      if (!e.deadRagdoll && e.hp > 0) n++;
    }
    return n;
  }

  private spawnWave(waveNum: number): void {
    this.wave = waveNum;
    const tierScale = Math.pow(1.26, this.tier - 1);

    if (waveNum < this.totalWaves) {
      const count = 4 + waveNum * 2 + Math.min(4, Math.floor((this.tier - 1) * 0.7));
      for (let i = 0; i < count; i++) {
        let arch: EnemyArchetype = "grunt";
        if (waveNum >= 2 && i % 3 === 1) arch = "cultist";
        if (waveNum >= 3 && i % 4 === 2) arch = "brute";
        this.spawnEnemy(arch, tierScale);
      }
      this.spawnFloatingWorldText(this.px, 2.7, this.pz, "WAVE " + waveNum + " / " + (this.totalWaves - 1), "#e2e8f0", true);
    } else {
      sound.playBossSpawn();
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.45);
      this.spawnEnemy("boss", tierScale);
      this.spawnEnemy("grunt", tierScale);
      this.spawnEnemy("cultist", tierScale);
      const bossName = BOSS_NAMES[(this.tier - 1) % BOSS_NAMES.length];
      this.spawnFloatingWorldText(0, 3.5, -6, "BOSS: " + bossName, "#ff3b5c", true);
      this.sayBuddy("BIG GUY!!", true);
    }
  }

  private spawnEnemy(archetype: EnemyArchetype, tierScale: number): void {
    let sx = 0;
    let sz = -8;
    for (let tries = 0; tries < 25; tries++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = archetype === "boss" ? 11 : 9 + Math.random() * 7;
      const cx = THREE.MathUtils.clamp(this.px + Math.cos(ang) * dist, -ARENA_HALF + 2, ARENA_HALF - 2);
      const cz = THREE.MathUtils.clamp(this.pz + Math.sin(ang) * dist, -ARENA_HALF + 2, ARENA_HALF - 2);
      if (Math.hypot(cx - this.px, cz - this.pz) > 7 && !this.pointInObstacles(cx, cz, 1.3)) {
        sx = cx;
        sz = cz;
        break;
      }
    }

    const rig = createEnemyRig(archetype, this.textures);
    rig.root.position.set(sx, 0, sz);
    this.scene.add(rig.root);

    const baseHp = archetype === "boss" ? 540 : archetype === "brute" ? 145 : archetype === "cultist" ? 68 : 82;
    const baseDmg = archetype === "boss" ? 26 : archetype === "brute" ? 20 : archetype === "cultist" ? 13 : 12;
    const speed = archetype === "boss" ? 4.3 : archetype === "brute" ? 3.5 : archetype === "cultist" ? 3.9 : 4.8;
    const radius = archetype === "boss" ? 1.25 : archetype === "brute" ? 0.85 : 0.62;
    const attackRange = archetype === "cultist" ? 10.5 : archetype === "boss" ? 2.8 : archetype === "brute" ? 2.0 : 1.65;
    const attackCooldown = archetype === "cultist" ? 1.9 : archetype === "brute" ? 1.55 : archetype === "boss" ? 1.25 : 1.05;

    const maxHp = Math.round(baseHp * tierScale);
    const bossName = BOSS_NAMES[(this.tier - 1) % BOSS_NAMES.length];

    this.enemies.push({
      id: this.nextEnemyId++,
      archetype,
      name: archetype === "boss" ? bossName : archetype,
      rig,
      x: sx,
      y: 0,
      z: sz,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      avx: 0,
      avy: 0,
      avz: 0,
      radius,
      hp: maxHp,
      maxHp,
      speed,
      damage: Math.round(baseDmg * Math.pow(1.18, this.tier - 1)),
      attackRange,
      attackCooldown,
      attackTimer: 0.4 + Math.random() * 0.6,
      windupTimer: 0,
      windupDuration: archetype === "brute" ? 0.42 : archetype === "boss" ? 0.38 : 0.28,
      hitFlash: 0,
      flinchTimer: 0,
      slowTimer: 0,
      freezeTimer: 0,
      ragdollTimer: 0,
      deadRagdoll: false,
      deadLife: 0,
      bowlingCooldown: 0,
      slamTimer: 2.8,
      slamTelegraph: null,
    });

    this.spawnBurst(sx, 1.0, sz, archetype === "boss" ? 0xff2e63 : 0x94a3b8, archetype === "boss" ? 26 : 10, 5);
  }

  // ==================== DAMAGE, RAGDOLL LAUNCH & LOOT ====================

  private launchEnemy(e: EnemyEntity, fromX: number, fromZ: number, force: number, lift: number): void {
    const dx = e.x - fromX;
    const dz = e.z - fromZ;
    const dist = Math.hypot(dx, dz);
    const nx = dist > 0.05 ? dx / dist : Math.cos(Math.random() * Math.PI * 2);
    const nz = dist > 0.05 ? dz / dist : Math.sin(Math.random() * Math.PI * 2);
    const massMult = e.archetype === "boss" ? 0.32 : e.archetype === "brute" ? 0.65 : 1.0;

    e.vx += nx * force * massMult;
    e.vz += nz * force * massMult;
    if (lift > 0 && (e.deadRagdoll || force * massMult > 7.5)) {
      e.vy = Math.max(e.vy, lift * (e.deadRagdoll ? 1.15 : massMult));
      e.avx = (Math.random() - 0.5) * 18;
      e.avy = (Math.random() - 0.5) * 14;
      e.avz = (Math.random() - 0.5) * 18;
      if (!e.deadRagdoll && e.archetype !== "boss") {
        e.ragdollTimer = Math.max(e.ragdollTimer, 0.72);
      }
    }
  }

  private applyDamageToEnemy(
    enemy: EnemyEntity,
    baseDmg: number,
    isFusion: boolean,
    colorHex: string,
    knockFromX?: number,
    knockFromZ?: number,
    knockForce = 5,
    knockLift = 0
  ): boolean {
    if (enemy.deadRagdoll || enemy.hp <= 0) return false;
    const isCrit = Math.random() < this.stats.critChance;
    const dmg = Math.max(1, Math.round(baseDmg * (isCrit ? 1.75 : 1.0) * (0.92 + Math.random() * 0.16)));
    enemy.hp -= dmg;
    enemy.hitFlash = 0.12;
    enemy.flinchTimer = 0.2;

    sound.playHit(isCrit);
    this.spawnFloatingWorldText(
      enemy.x + (Math.random() - 0.5) * 0.6,
      enemy.y + (enemy.archetype === "boss" ? 3.4 : 2.1),
      enemy.z,
      isCrit ? dmg + "!" : String(dmg),
      isCrit ? "#fde047" : colorHex,
      isCrit || isFusion
    );

    if (enemy.hp <= 0) {
      this.onEnemyKilled(enemy, isFusion, knockFromX ?? this.px, knockFromZ ?? this.pz, Math.max(knockForce, 13), Math.max(knockLift, 8.5));
      return true;
    } else if (knockFromX !== undefined && knockFromZ !== undefined && knockForce > 0) {
      this.launchEnemy(enemy, knockFromX, knockFromZ, knockForce, knockLift);
    }
    return false;
  }

  private damageEnemiesInRadius(
    x: number,
    z: number,
    radius: number,
    baseDmg: number,
    isFusion: boolean,
    colorHex: string,
    knockForce = 10,
    knockLift = 6
  ): EnemyEntity[] {
    const hit: EnemyEntity[] = [];
    for (const e of [...this.enemies]) {
      if (e.deadRagdoll || e.hp <= 0) continue;
      if (Math.hypot(e.x - x, e.z - z) <= radius + e.radius) {
        hit.push(e);
        this.applyDamageToEnemy(e, baseDmg, isFusion, colorHex, x, z, knockForce, knockLift);
      }
    }
    return hit;
  }

  private onEnemyKilled(
    enemy: EnemyEntity,
    killedByFusion: boolean,
    fromX: number,
    fromZ: number,
    knockForce: number,
    knockLift: number
  ): void {
    if (enemy.slamTelegraph) {
      this.scene.remove(enemy.slamTelegraph.mesh);
      enemy.slamTelegraph = null;
    }

    // Enter goofy flying dead-ragdoll state instead of instant vanish!
    enemy.deadRagdoll = true;
    enemy.deadLife = enemy.archetype === "boss" ? 1.65 : 1.3;
    enemy.rig.hpBarGroup.visible = false;
    this.launchEnemy(enemy, fromX, fromZ, knockForce * (killedByFusion ? 1.35 : 1.0), knockLift * (killedByFusion ? 1.25 : 1.0));

    this.save.totalKills += 1;
    if (this.stats.lifeOnKill > 0) {
      this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.lifeOnKill);
    }

    if (killedByFusion && this.stats.legendaries.has("fusion_kill_cdr")) {
      this.cdFire *= 0.65;
      this.cdLightning *= 0.65;
      this.cdFrost *= 0.65;
      this.cdDodge *= 0.65;
      this.cdFusion *= 0.65;
    }

    if (enemy.archetype === "boss") {
      this.save.bossesSlain += 1;
      const dropCount = 3;
      for (let i = 0; i < dropCount; i++) {
        const ang = (i / dropCount) * Math.PI * 2 + Math.random() * 0.5;
        const item = generateGearItem(this.tier, { isBoss: true });
        this.spawnFloorLoot(item, enemy.x + Math.cos(ang) * 1.6, enemy.z + Math.sin(ang) * 1.6);
      }
      if (this.tier >= this.save.highestTier) {
        this.save.highestTier = this.tier + 1;
      }
      this.persistSave();
    } else if (Math.random() < (enemy.archetype === "brute" ? 0.42 : 0.22)) {
      const item = generateGearItem(this.tier, { isBoss: false });
      this.spawnFloorLoot(item, enemy.x, enemy.z);
    }

    if (this.getLivingEnemiesCount() === 0 && this.gameState === "playing") {
      if (this.wave < this.totalWaves) {
        const nextWave = this.wave + 1;
        this.pendingActions.push({
          delay: 1.15,
          fn: () => {
            if (this.gameState === "playing") this.spawnWave(nextWave);
          },
        });
      } else {
        this.gameState = "victory";
        this.input.uiBlocksCombat = false;
        sound.playVictory();
        this.sayBuddy("WE DID IT!", true);
        this.emitHud();
      }
    }
  }

  private spawnFloorLoot(item: GearItem, x: number, z: number): void {
    const cx = THREE.MathUtils.clamp(x, -ARENA_HALF + 1.5, ARENA_HALF - 1.5);
    const cz = THREE.MathUtils.clamp(z, -ARENA_HALF + 1.5, ARENA_HALF - 1.5);
    const { group, crystal, beam } = createLootBeamMesh(item.rarity);
    group.position.set(cx, 0, cz);
    this.scene.add(group);
    sound.playLootDrop(item.rarity);

    this.floorLoot.push({
      id: item.id,
      item,
      x: cx,
      z: cz,
      group,
      crystal,
      beam,
      phase: Math.random() * Math.PI * 2,
    });
  }

  private removeFloorLoot(lootId: string): void {
    const idx = this.floorLoot.findIndex((l) => l.id === lootId);
    if (idx !== -1) {
      this.scene.remove(this.floorLoot[idx].group);
      this.floorLoot.splice(idx, 1);
    }
  }

  private damagePlayer(amount: number): void {
    if (this.invulnTimer > 0 || this.gameState !== "playing") return;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 0.45;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);
    sound.playPlayerHurt();
    this.spawnBurst(this.px, 1.1, this.pz, 0xef4444, 12, 5.5);
    this.spawnFloatingWorldText(this.px, 2.3, this.pz, "-" + amount, "#f87171", true);

    if (this.hp <= 0) {
      this.gameState = "defeat";
      this.input.uiBlocksCombat = true;
      this.persistSave();
      this.emitHud();
    }
  }

  // ==================== VFX & COLLISION HELPERS ====================

  private spawnBurst(x: number, y: number, z: number, color: number, count: number, speed: number): void {
    if (this.particles.length > 260) count = Math.min(count, 8);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
    });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(x, y, z);
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      const scaleStart = 0.65 + Math.random() * 0.9;
      m.scale.setScalar(scaleStart);
      this.scene.add(m);
      const maxLife = 0.28 + Math.random() * 0.32;
      this.particles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 1.5 + Math.random() * 4.5,
        vz: Math.sin(ang) * spd,
        life: maxLife,
        maxLife,
        gravity: 11,
        scaleStart,
      });
    }
  }

  private spawnRingExplosion(x: number, z: number, radius: number, color: number): void {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.25, 0.55, 24),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.14, z);
    this.scene.add(mesh);
    this.tempEffects.push({
      obj: mesh,
      life: 0.32,
      maxLife: 0.32,
      expandRate: (radius * 2) / 0.32,
      fade: true,
    });
  }

  private spawnLightningArc(
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    color: number,
    duration: number
  ): void {
    const segments = 7;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const jitter = i === 0 || i === segments ? 0 : 0.48;
      pts.push(
        new THREE.Vector3(
          THREE.MathUtils.lerp(x1, x2, t) + (Math.random() - 0.5) * jitter,
          THREE.MathUtils.lerp(y1, y2, t) + (Math.random() - 0.5) * jitter * 0.7,
          THREE.MathUtils.lerp(z1, z2, t) + (Math.random() - 0.5) * jitter
        )
      );
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tempEffects.push({ obj: line, life: duration, maxLife: duration, fade: true });
  }

  private spawnFloatingWorldText(x: number, y: number, z: number, text: string, color: string, big = false): void {
    const pt = this.worldToScreen(x, y, z);
    if (pt) this.callbacks.onFloatingText(pt.x, pt.y, text, color, big);
  }

  private worldToScreen(x: number, y: number, z: number): { x: number; y: number } | null {
    this.projVec.set(x, y, z);
    this.projVec.project(this.camera);
    if (this.projVec.z > 1) return null;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    return {
      x: (this.projVec.x * 0.5 + 0.5) * w,
      y: (-this.projVec.y * 0.5 + 0.5) * h,
    };
  }

  private pointInObstacles(x: number, z: number, r: number): boolean {
    for (const ob of this.obstacles) {
      if (x + r > ob.minX && x - r < ob.maxX && z + r > ob.minZ && z - r < ob.maxZ) return true;
    }
    return false;
  }

  private resolveMovement(x: number, z: number, radius: number): [number, number] {
    let rx = THREE.MathUtils.clamp(x, -ARENA_HALF + radius, ARENA_HALF - radius);
    let rz = THREE.MathUtils.clamp(z, -ARENA_HALF + radius, ARENA_HALF - radius);

    for (const ob of this.obstacles) {
      const closestX = THREE.MathUtils.clamp(rx, ob.minX, ob.maxX);
      const closestZ = THREE.MathUtils.clamp(rz, ob.minZ, ob.maxZ);
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          rz = ob.maxZ + radius;
        }
      }
    }
    return [rx, rz];
  }

  private findNearestEnemy(x: number, z: number, maxRange: number, exclude: Set<number>): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestDist = maxRange;
    for (const e of this.enemies) {
      if (e.deadRagdoll || e.hp <= 0 || exclude.has(e.id)) continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  // ==================== MAIN LOOP ====================

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const rawDt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;

    this.input.update();

    if (this.paused) {
      // Fully frozen: no simulation, timers, or animation advance — only re-render the frozen scene.
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this.time += rawDt;

    for (const t of this.torches) {
      const flick = Math.sin(this.time * 11 + t.phase) * 2.2 + Math.cos(this.time * 19 + t.phase * 1.7) * 1.4;
      t.light.intensity = t.baseIntensity + flick;
      const sc = 0.9 + Math.sin(this.time * 15 + t.phase) * 0.14;
      t.flame.scale.set(0.85 * sc, 1.45 * sc, 0.85 * sc);
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      this.updateCamera(rawDt);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    const dt = rawDt;

    if (this.gameState === "playing" || this.gameState === "victory") {
      if (this.gameState === "playing") this.runTime += dt;
      this.updatePlayer(dt);
      this.updateBuddy(dt);
      this.updatePendingActions(dt);
      this.updateEnemies(dt);
      this.updateProjectiles(dt);
      this.updateGroundZones(dt);
    }

    this.updateParticles(dt);
    this.updateTempEffects(dt);
    this.updateFloorLoot(dt);
    this.updateCamera(dt);

    this.renderer.render(this.scene, this.camera);

    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.05;
      this.emitHud();
    }
  };

  private updatePlayer(dt: number): void {
    this.cdFire = Math.max(0, this.cdFire - dt);
    this.cdLightning = Math.max(0, this.cdLightning - dt);
    this.cdFrost = Math.max(0, this.cdFrost - dt);
    this.cdDodge = Math.max(0, this.cdDodge - dt);
    this.cdFusion = Math.max(0, this.cdFusion - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.castAnimTimer = Math.max(0, this.castAnimTimer - dt);
    this.dodgeLandSquash = Math.max(0, this.dodgeLandSquash - dt);

    if (this.primeTimer > 0) {
      this.primeTimer -= dt;
      if (this.primeTimer <= 0) {
        this.primedElement = null;
        this.playerRig.setPrime(null);
      }
    }

    this.prevPx = this.px;
    this.prevPz = this.pz;

    const moveSpeed = 7.4 * this.stats.moveSpeed;
    let dodgeProgress = 0;
    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      dodgeProgress = 1 - Math.max(0, this.dodgeTimer / this.dodgeDuration);
      const dashSpeed = 19.5 * this.stats.moveSpeed;
      const [nx, nz] = this.resolveMovement(
        this.px + this.dodgeDirX * dashSpeed * dt,
        this.pz + this.dodgeDirZ * dashSpeed * dt,
        0.58
      );
      this.px = nx;
      this.pz = nz;
      if (Math.random() < 0.75) this.spawnBurst(this.px, 0.85, this.pz, 0x38bdf8, 2, 2.2);
      if (this.dodgeTimer <= 0) {
        this.dodgeLandSquash = 0.24;
      }
    } else {
      const [nx, nz] = this.resolveMovement(
        this.px + this.input.moveX * moveSpeed * dt,
        this.pz + this.input.moveZ * moveSpeed * dt,
        0.58
      );
      this.px = nx;
      this.pz = nz;
    }

    if (this.input.usingStickAim && Math.hypot(this.input.stickAimX, this.input.stickAimZ) > 0.15) {
      this.aimAngle = Math.atan2(this.input.stickAimZ, this.input.stickAimX);
      this.aimWorldX = this.px + Math.cos(this.aimAngle) * 6.5;
      this.aimWorldZ = this.pz + Math.sin(this.aimAngle) * 6.5;
    } else if (this.input.hasMouseMoved) {
      this.raycaster.setFromCamera(new THREE.Vector2(this.input.mouseNdcX, this.input.mouseNdcY), this.camera);
      if (this.raycaster.ray.intersectPlane(this.groundPlane, this.rayTarget)) {
        this.aimWorldX = this.rayTarget.x;
        this.aimWorldZ = this.rayTarget.z;
        this.aimAngle = Math.atan2(this.aimWorldZ - this.pz, this.aimWorldX - this.px);
      }
    } else if (Math.hypot(this.input.moveX, this.input.moveZ) > 0.15) {
      this.aimAngle = Math.atan2(this.input.moveZ, this.input.moveX);
      this.aimWorldX = this.px + Math.cos(this.aimAngle) * 6.0;
      this.aimWorldZ = this.pz + Math.sin(this.aimAngle) * 6.0;
    }

    const movedDist = Math.hypot(this.px - this.prevPx, this.pz - this.prevPz);
    const moving = movedDist > 0.01 && this.dodgeTimer <= 0;
    if (moving) this.walkPhase += dt * 14.5;

    this.animateWizardRig(
      this.playerRig,
      this.px,
      this.pz,
      this.aimAngle,
      moving,
      this.walkPhase,
      this.castAnimTimer,
      dodgeProgress,
      this.dodgeLandSquash,
      1.0,
      Boolean(this.primedElement)
    );

    this.aimReticle.visible = this.gameState === "playing";
    this.aimLine.visible = this.gameState === "playing";
    this.aimReticle.position.set(this.aimWorldX, 0, this.aimWorldZ);
    this.aimReticle.rotation.y = this.time * 2.4;

    const linePos = this.aimLine.geometry.attributes.position as THREE.BufferAttribute;
    linePos.setXYZ(0, this.px, 0.14, this.pz);
    linePos.setXYZ(1, this.aimWorldX, 0.14, this.aimWorldZ);
    linePos.needsUpdate = true;
  }

  private updatePendingActions(dt: number): void {
    for (let i = this.pendingActions.length - 1; i >= 0; i--) {
      this.pendingActions[i].delay -= dt;
      if (this.pendingActions[i].delay <= 0) {
        const fn = this.pendingActions[i].fn;
        this.pendingActions.splice(i, 1);
        fn();
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.bowlingCooldown = Math.max(0, e.bowlingCooldown - dt);

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        for (const m of e.rig.flashMaterials) {
          m.emissive.setHex(e.hitFlash > 0 ? 0xffffff : 0x000000);
          m.emissiveIntensity = e.hitFlash > 0 ? 0.65 : 0;
        }
      }

      // ===== RAGDOLL / FLYING TUMBLE PHYSICS (Dead OR Alive!) =====
      if (e.deadRagdoll || e.ragdollTimer > 0 || e.y > 0.02 || Math.hypot(e.vx, e.vz) > 3.2) {
        if (e.deadRagdoll) {
          e.deadLife -= dt;
          if (e.deadLife <= 0) {
            this.scene.remove(e.rig.root);
            this.spawnBurst(e.x, e.y + 0.9, e.z, e.archetype === "boss" ? 0xff8c1a : 0xdcd4be, e.archetype === "boss" ? 36 : 14, 7);
            this.enemies.splice(i, 1);
            continue;
          }
        } else {
          e.ragdollTimer = Math.max(0, e.ragdollTimer - dt);
        }

        e.vy -= 26 * dt;
        e.y += e.vy * dt;
        if (e.y <= 0) {
          e.y = 0;
          if (Math.abs(e.vy) > 2.6) {
            e.vy = -e.vy * 0.46;
            sound.playBonk(Math.min(1.2, Math.abs(e.vy) / 8));
            this.spawnBurst(e.x, 0.3, e.z, 0xdcd4be, 5, 3.5);
          } else {
            e.vy = 0;
          }
          e.vx *= Math.pow(0.08, dt);
          e.vz *= Math.pow(0.08, dt);
        }

        let nx = e.x + e.vx * dt;
        let nz = e.z + e.vz * dt;
        let bounced = false;
        if (Math.abs(nx) > ARENA_HALF - e.radius) {
          nx = THREE.MathUtils.clamp(nx, -ARENA_HALF + e.radius, ARENA_HALF - e.radius);
          e.vx = -e.vx * 0.65;
          bounced = true;
        }
        if (Math.abs(nz) > ARENA_HALF - e.radius) {
          nz = THREE.MathUtils.clamp(nz, -ARENA_HALF + e.radius, ARENA_HALF - e.radius);
          e.vz = -e.vz * 0.65;
          bounced = true;
        }
        const [rx, rz] = this.resolveMovement(nx, nz, e.radius);
        if (Math.hypot(rx - nx, rz - nz) > 0.04) {
          e.vx = -e.vx * 0.6;
          e.vz = -e.vz * 0.6;
          bounced = true;
        }
        if (bounced && Math.hypot(e.vx, e.vz) > 2.5) {
          sound.playBonk(1.0);
          this.spawnBurst(rx, e.y + 0.8, rz, 0xfbbf24, 6, 4.5);
        }
        e.x = rx;
        e.z = rz;

        // Bowling domino collision into other enemies!
        const flySpeed = Math.hypot(e.vx, e.vz);
        if (flySpeed > 5.5 && e.bowlingCooldown <= 0) {
          for (const other of this.enemies) {
            if (other.id === e.id || other.deadRagdoll || other.hp <= 0) continue;
            if (Math.hypot(other.x - e.x, other.z - e.z) < e.radius + other.radius + 0.35) {
              e.bowlingCooldown = 0.25;
              sound.playThud();
              const impactDmg = Math.max(8, Math.round(this.stats.spellPower * 0.65));
              this.spawnFloatingWorldText(other.x, 2.4, other.z, "BONK!", "#fde047", true);
              this.applyDamageToEnemy(other, impactDmg, false, "#fde047", e.x, e.z, flySpeed * 0.72, 5.5);
              e.vx *= 0.55;
              e.vz *= 0.55;
              break;
            }
          }
        }

        e.rx += e.avx * dt;
        e.ry += e.avy * dt;
        e.rz += e.avz * dt;
        e.rig.root.position.set(e.x, e.y, e.z);
        e.rig.body.rotation.set(e.rx, e.ry, e.rz);
        e.rig.body.scale.setScalar(e.rig.baseScale);

        if (!e.deadRagdoll && e.ragdollTimer <= 0 && e.y <= 0.02 && Math.hypot(e.vx, e.vz) <= 3.2) {
          e.rx = 0;
          e.rz = 0;
          e.vx = 0;
          e.vz = 0;
        }
        if (e.deadRagdoll || e.ragdollTimer > 0) continue;
      }

      // ===== NORMAL ALIVE AI & EXPRESSIVE WOBBLY ANIMATION =====
      e.flinchTimer = Math.max(0, e.flinchTimer - dt);
      e.slowTimer = Math.max(0, e.slowTimer - dt);
      e.freezeTimer = Math.max(0, e.freezeTimer - dt);
      e.attackTimer = Math.max(0, e.attackTimer - dt);

      const dx = this.px - e.x;
      const dz = this.pz - e.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const dirX = dx / dist;
      const dirZ = dz / dist;

      if (e.archetype === "boss") {
        if (e.slamTelegraph) {
          e.slamTelegraph.remaining -= dt;
          const pct = 1 - Math.max(0, e.slamTelegraph.remaining / e.slamTelegraph.duration);
          e.slamTelegraph.mesh.scale.setScalar(0.3 + pct * 0.7);
          if (e.slamTelegraph.remaining <= 0) {
            const { x: sx, z: sz, radius } = e.slamTelegraph;
            this.scene.remove(e.slamTelegraph.mesh);
            e.slamTelegraph = null;
            this.spawnRingExplosion(sx, sz, radius, 0xff2e63);
            this.spawnBurst(sx, 0.8, sz, 0xff2e63, 28, 9);
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.45);
            sound.playSpell("fire");
            this.tryKnockbackBuddy(sx, sz, radius + 2.5, 14, 10);
            if (Math.hypot(this.px - sx, this.pz - sz) <= radius + 0.5) {
              this.damagePlayer(Math.round(e.damage * 1.45));
            }
          }
        } else {
          e.slamTimer -= dt;
          if (e.slamTimer <= 0 && e.freezeTimer <= 0) {
            e.slamTimer = 4.2;
            const radius = 3.8;
            const mesh = new THREE.Mesh(
              new THREE.CircleGeometry(radius, 24),
              new THREE.MeshBasicMaterial({
                color: 0xff2e63,
                transparent: true,
                opacity: 0.38,
                side: THREE.DoubleSide,
                depthWrite: false,
              })
            );
            mesh.rotation.x = -Math.PI / 2;
            mesh.position.set(this.px, 0.08, this.pz);
            this.scene.add(mesh);
            e.slamTelegraph = { x: this.px, z: this.pz, radius, remaining: 1.05, duration: 1.05, mesh };
          }
        }
      }

      let isMoving = false;
      if (e.freezeTimer <= 0) {
        if (e.windupTimer > 0) {
          // Exaggerated attack wind-up!
          e.windupTimer -= dt;
          if (e.windupTimer <= 0) {
            e.attackTimer = e.attackCooldown;
            if (e.archetype === "cultist") {
              this.fireEnemyBolt(e.x, e.z, dirX, dirZ, e.damage);
            } else if (dist <= e.attackRange + 0.85) {
              this.damagePlayer(e.damage);
              if (e.archetype === "boss") {
                for (let k = -2; k <= 2; k++) {
                  const ang = Math.atan2(dirZ, dirX) + k * 0.25;
                  this.fireEnemyBolt(e.x, e.z, Math.cos(ang), Math.sin(ang), Math.round(e.damage * 0.72));
                }
              }
            }
          }
        } else {
          const speedMult = e.slowTimer > 0 ? 0.5 : 1.0;
          let moveFactor = 1;
          if (e.archetype === "cultist" && dist < 6.5) {
            moveFactor = dist < 4.2 ? -0.6 : 0;
          } else if (dist <= e.attackRange * 0.85) {
            moveFactor = 0;
          }
          isMoving = moveFactor !== 0;

          let sepX = 0;
          let sepZ = 0;
          for (const other of this.enemies) {
            if (other.id === e.id || other.deadRagdoll) continue;
            const ox = e.x - other.x;
            const oz = e.z - other.z;
            const od = Math.hypot(ox, oz);
            const minDist = e.radius + other.radius + 0.3;
            if (od > 0.001 && od < minDist) {
              sepX += (ox / od) * (minDist - od) * 2.5;
              sepZ += (oz / od) * (minDist - od) * 2.5;
            }
          }

          const [nx, nz] = this.resolveMovement(
            e.x + (dirX * e.speed * speedMult * moveFactor + sepX) * dt,
            e.z + (dirZ * e.speed * speedMult * moveFactor + sepZ) * dt,
            e.radius
          );
          e.x = nx;
          e.z = nz;

          if (dist <= e.attackRange && e.attackTimer <= 0) {
            e.windupTimer = e.windupDuration;
          }
        }
      }

      // Wobbly swagger walk + wind-up puff + comical squash-flinch!
      const wPhase = this.time * (e.archetype === "brute" ? 7.5 : 10.5) + e.id * 1.7;
      const hop = isMoving && e.freezeTimer <= 0 ? Math.abs(Math.sin(wPhase)) * 0.22 : 0;
      const swagger = isMoving && e.freezeTimer <= 0 ? Math.sin(wPhase) * 0.16 : 0;
      const windPct = e.windupTimer > 0 ? 1 - e.windupTimer / e.windupDuration : 0;
      const flinchPct = e.flinchTimer > 0 ? Math.sin((e.flinchTimer / 0.2) * Math.PI) : 0;

      e.rig.root.position.set(e.x, 0, e.z);
      e.rig.body.position.y = hop;
      e.rig.body.rotation.set(-windPct * 0.28, Math.atan2(dirX, dirZ), swagger);

      const bs = e.rig.baseScale;
      const sy = bs * (1 - flinchPct * 0.28 + windPct * 0.18);
      const sxz = bs * (1 + flinchPct * 0.32 + windPct * 0.12);
      e.rig.body.scale.set(sxz, sy, sxz);

      e.rig.weaponArm.rotation.x = windPct > 0 ? -1.1 * windPct : Math.sin(wPhase) * 0.38;
      e.rig.shieldArm.rotation.x = -Math.sin(wPhase) * 0.28;

      if (e.rig.hpBarGroup.visible) {
        const pct = Math.max(0.001, e.hp / e.maxHp);
        e.rig.hpBarFill.scale.x = pct;
        e.rig.hpBarFill.position.x = -(1 - pct) * 0.54;
        e.rig.hpBarGroup.lookAt(this.camera.position);
      }
    }
  }

  private fireEnemyBolt(x: number, z: number, dx: number, dz: number, damage: number): void {
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshBasicMaterial({ color: 0xc084fc })
    );
    mesh.position.set(x + dx * 0.8, 1.15, z + dz * 0.8);
    this.scene.add(mesh);
    this.projectiles.push({
      fromPlayer: false,
      kind: "enemy_bolt",
      mesh,
      x: x + dx * 0.8,
      z: z + dz * 0.8,
      vx: dx * 11.5,
      vz: dz * 11.5,
      radius: 0.32,
      damage,
      life: 2.2,
      pierce: false,
      hitIds: new Set(),
      aoeRadius: 0,
      isFusion: false,
    });
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, 1.15, p.z);
      if (p.kind === "fireball" || p.kind === "enemy_bolt") {
        p.mesh.rotation.x += dt * 9;
        p.mesh.rotation.y += dt * 7;
      }

      let destroy =
        p.life <= 0 ||
        Math.abs(p.x) > ARENA_HALF ||
        Math.abs(p.z) > ARENA_HALF ||
        this.pointInObstacles(p.x, p.z, p.radius * 0.6);

      if (!destroy && p.fromPlayer) {
        for (const e of [...this.enemies]) {
          if (e.deadRagdoll || e.hp <= 0 || p.hitIds.has(e.id)) continue;
          if (Math.hypot(e.x - p.x, e.z - p.z) <= e.radius + p.radius) {
            p.hitIds.add(e.id);
            if (p.kind === "fireball") {
              this.spawnRingExplosion(p.x, p.z, p.aoeRadius, 0xff6b1a);
              this.spawnBurst(p.x, 1.0, p.z, 0xff8c1a, 18, 7.5);
              this.damageEnemiesInRadius(p.x, p.z, p.aoeRadius, p.damage, p.isFusion, "#ff8c1a", 12, 6.5);
              destroy = true;
              break;
            } else if (p.kind === "frost_lance") {
              e.slowTimer = Math.max(e.slowTimer, 2.8);
              this.spawnBurst(e.x, 1.1, e.z, 0x67e8f9, 8, 5);
              this.applyDamageToEnemy(e, p.damage, p.isFusion, "#67e8f9", p.x - p.vx * 0.1, p.z - p.vz * 0.1, 8.5, 4.0);
            }
          }
        }
      } else if (!destroy && !p.fromPlayer) {
        if (Math.hypot(this.px - p.x, this.pz - p.z) <= 0.6 + p.radius) {
          this.damagePlayer(p.damage);
          destroy = true;
        }
      }

      if (destroy) {
        if (p.kind === "fireball" && p.hitIds.size === 0) {
          this.spawnBurst(p.x, 1.0, p.z, 0xff6b1a, 10, 5);
        }
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateGroundZones(dt: number): void {
    for (let i = this.groundZones.length - 1; i >= 0; i--) {
      const z = this.groundZones[i];
      z.life -= dt;
      z.tickTimer -= dt;
      z.mesh.rotation.y += dt * (z.kind === "cryo_conduit" ? 1.8 : 0.9);

      if (z.tickTimer <= 0) {
        z.tickTimer = z.tickInterval;
        const inside: EnemyEntity[] = [];
        for (const e of [...this.enemies]) {
          if (e.deadRagdoll || e.hp <= 0) continue;
          if (Math.hypot(e.x - z.x, e.z - z.z) <= z.radius + e.radius) {
            inside.push(e);
            if (z.kind === "cryo_conduit") {
              e.slowTimer = Math.max(e.slowTimer, 1.5);
              this.spawnLightningArc(z.x, 2.8, z.z, e.x, 1.2, e.z, 0x38bdf8, 0.22);
              this.applyDamageToEnemy(e, z.damage, z.isFusion, "#38bdf8", z.x, z.z, 5.5, 2.5);
            } else {
              this.spawnBurst(e.x, 0.5, e.z, 0xff6b1a, 4, 3);
              this.applyDamageToEnemy(e, z.damage, z.isFusion, "#ff8c1a", z.x, z.z, 4, 1.5);
            }
          }
        }

        if (z.kind === "cryo_conduit" && this.stats.legendaries.has("conduit_chain")) {
          const exclude = new Set(inside.map((e) => e.id));
          for (let c = 0; c < 2; c++) {
            const target = this.findNearestEnemy(z.x, z.z, z.radius + 7.5, exclude);
            if (!target) break;
            exclude.add(target.id);
            this.spawnLightningArc(z.x, 2.5, z.z, target.x, 1.2, target.z, 0x67e8f9, 0.25);
            this.applyDamageToEnemy(target, z.damage * 0.85, true, "#67e8f9", z.x, z.z, 6, 3);
          }
        }
      }

      if (z.life <= 0) {
        this.scene.remove(z.mesh);
        this.groundZones.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.08, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      const pct = p.life / p.maxLife;
      p.mesh.scale.setScalar(p.scaleStart * pct);
    }
  }

  private updateTempEffects(dt: number): void {
    for (let i = this.tempEffects.length - 1; i >= 0; i--) {
      const t = this.tempEffects[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.obj);
        this.tempEffects.splice(i, 1);
        continue;
      }
      if (t.expandRate) t.obj.scale.addScalar(t.expandRate * dt);
      if (t.fade && "material" in t.obj) {
        const mat = (t.obj as THREE.Mesh).material as THREE.Material & { opacity?: number };
        if (typeof mat.opacity === "number") mat.opacity = Math.max(0, t.life / t.maxLife);
      }
    }
  }

  private updateFloorLoot(dt: number): void {
    for (const l of this.floorLoot) {
      l.crystal.rotation.y += dt * 2.5;
      l.crystal.position.y = 0.62 + Math.sin(this.time * 4 + l.phase) * 0.14;
      const beamMat = l.beam.material as THREE.MeshBasicMaterial;
      beamMat.opacity =
        (l.item.rarity === "legendary" ? 0.56 : 0.4) + Math.sin(this.time * 5 + l.phase) * 0.08;
    }
  }

  private updateCamera(dt: number): void {
    const targetX = this.px;
    const targetZ = this.pz;
    const desiredX = targetX;
    const desiredY = 20.5;
    const desiredZ = targetZ + 18.5;

    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, desiredX, Math.min(1, dt * 7));
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, desiredY, Math.min(1, dt * 7));
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, desiredZ, Math.min(1, dt * 7));

    if (this.shakeIntensity > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity * 1.4;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 0.9;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.4);
    }

    this.camera.lookAt(targetX, 0.4, targetZ - 1.0);
  }

  private emitHud(): void {
    const boss = this.enemies.find((e) => e.archetype === "boss" && !e.deadRagdoll && e.hp > 0);
    let nearbyLoot: LootDropInfo | null = null;
    const visibleLootLabels: LootDropInfo[] = [];

    for (const l of this.floorLoot) {
      const dist = Math.hypot(l.x - this.px, l.z - this.pz);
      const pt = this.worldToScreen(l.x, 1.5, l.z);
      if (pt) {
        const info: LootDropInfo = {
          id: l.id,
          item: l.item,
          screenX: pt.x,
          screenY: pt.y,
          distance: dist,
        };
        visibleLootLabels.push(info);
        if (dist < 4.8 && (!nearbyLoot || dist < nearbyLoot.distance)) nearbyLoot = info;
      }
    }

    this.callbacks.onHudUpdate({
      state: this.gameState,
      tier: this.tier,
      highestTier: this.save.highestTier,
      wave: this.wave,
      totalWaves: this.totalWaves,
      enemiesRemaining: this.getLivingEnemiesCount(),
      hp: Math.ceil(this.hp),
      maxHp: Math.ceil(this.stats.maxHp),
      arcaneDust: this.save.arcaneDust,
      runTime: this.runTime,
      boss: boss ? { name: boss.name, hp: Math.ceil(boss.hp), maxHp: Math.ceil(boss.maxHp) } : null,
      cooldowns: {
        fire: this.cdFire,
        fireMax: this.getCooldown(0.45),
        lightning: this.cdLightning,
        lightningMax: this.getCooldown(0.55),
        frost: this.cdFrost,
        frostMax: this.getCooldown(0.5),
        dodge: this.cdDodge,
        dodgeMax: this.getCooldown(1.45),
        fusion: this.cdFusion,
        fusionMax: this.getCooldown(2.0),
      },
      primed: this.primedElement
        ? { element: this.primedElement, remaining: Math.max(0, this.primeTimer), duration: PRIME_DURATION }
        : null,
      buddyPrimed: this.buddyPrimedElement
        ? { element: this.buddyPrimedElement, remaining: Math.max(0, this.buddyPrimeTimer), duration: BUDDY_PRIME_DURATION }
        : null,
      nearbyLoot,
      visibleLootLabels,
      gamepadConnected: this.input.gamepadConnected,
      bagCount: this.save.bag.length,
    });
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.handleResize);
    window.removeEventListener("orientationchange", this.handleOrientationChange);
    this.renderer.dispose();
  }
}