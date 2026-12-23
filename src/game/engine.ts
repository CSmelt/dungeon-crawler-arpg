import * as THREE from "three";
import { sound } from "./audio";
import { InputManager } from "./input";
import { computePlayerStats, generateGearItem, loadSaveData, saveSaveData } from "./loot";
import {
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
  z: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  hitFlash: number;
  slowTimer: number;
  freezeTimer: number;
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
  onComboBanner: (fusion: FusionId) => void;
  onFloatingText: (screenX: number, screenY: number, text: string, color: string, big?: boolean) => void;
  onInspectLoot: (lootId: string, item: GearItem) => void;
  onToggleGear: () => void;
  onSaveChanged: (save: SaveData, stats: PlayerStats) => void;
}

const ARENA_HALF = 17.5;
const PRIME_DURATION = 1.8;

const BOSS_NAMES = [
  "Malakor, Crypt Overlord",
  "Vaelen the Ash-Lich",
  "Dread Warden Kael",
  "Vorath, Bone Sovereign",
  "Nyxar of the Hollow",
];

export class DungeonEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: DungeonTextures;
  public input: InputManager;
  private callbacks: EngineCallbacks;

  private playerRig: PlayerRig;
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

  private px = 0;
  private pz = 6;
  private aimAngle = -Math.PI / 2;
  private aimWorldX = 0;
  private aimWorldZ = 0;
  private hp = 120;
  private invulnTimer = 0;
  private dodgeTimer = 0;
  private dodgeDirX = 0;
  private dodgeDirZ = -1;
  private castAnimTimer = 0;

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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.setClearColor(0x090b10, 1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.32;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0b0e16, 0.014);

    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(36, aspect, 0.5, 110);
    this.camera.position.set(0, 21, 22);
    this.camera.lookAt(0, 0, 4);

    this.textures = createDungeonTextures();
    this.buildDungeonRoom();

    this.playerRig = createPlayerRig(this.textures);
    this.playerRig.root.position.set(this.px, 0, this.pz);
    this.scene.add(this.playerRig.root);

    const aim = this.createAimIndicators();
    this.aimReticle = aim.reticle;
    this.aimLine = aim.line;
    this.scene.add(this.aimReticle, this.aimLine);

    this.input = new InputManager(this.renderer.domElement, {
      onCastSpell: (spell) => this.handleCastSpell(spell),
      onDodge: () => this.handleDodge(),
      onInteractLoot: () => this.interactNearestLoot(),
      onToggleGear: () => this.callbacks.onToggleGear(),
    });
    this.input.uiBlocksCombat = true;

    window.addEventListener("resize", this.handleResize);
    this.callbacks.onSaveChanged(this.save, this.stats);

    this.lastFrame = performance.now();
    this.emitHud();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private buildDungeonRoom(): void {
    const hemi = new THREE.HemisphereLight(0x6e85b8, 0x262a38, 1.55);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xa3b8e8, 1.05);
    dir.position.set(-12, 24, 14);
    this.scene.add(dir);

    const floorSize = ARENA_HALF * 2 + 2;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(floorSize, floorSize),
      new THREE.MeshStandardMaterial({
        map: this.textures.floor,
        roughness: 0.92,
        metalness: 0.05,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({
      map: this.textures.wall,
      roughness: 0.92,
      flatShading: true,
    });
    const wallH = 4.6;
    const wallT = 1.4;
    const span = ARENA_HALF * 2 + wallT * 2;

    const north = new THREE.Mesh(new THREE.BoxGeometry(span, wallH, wallT), wallMat);
    north.position.set(0, wallH / 2, -ARENA_HALF - wallT / 2);
    const south = new THREE.Mesh(new THREE.BoxGeometry(span, 1.3, wallT), wallMat);
    south.position.set(0, 0.65, ARENA_HALF + wallT / 2);
    const west = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, span), wallMat);
    west.position.set(-ARENA_HALF - wallT / 2, wallH / 2, 0);
    const east = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, span), wallMat);
    east.position.set(ARENA_HALF + wallT / 2, wallH / 2, 0);
    this.scene.add(north, south, west, east);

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

    const torchSpecs: { pos: THREE.Vector3; rot: number }[] = [
      { pos: new THREE.Vector3(-9, 2.7, -ARENA_HALF + 0.05), rot: 0 },
      { pos: new THREE.Vector3(0, 2.7, -ARENA_HALF + 0.05), rot: 0 },
      { pos: new THREE.Vector3(9, 2.7, -ARENA_HALF + 0.05), rot: 0 },
      { pos: new THREE.Vector3(-ARENA_HALF + 0.05, 2.7, -8), rot: Math.PI / 2 },
      { pos: new THREE.Vector3(-ARENA_HALF + 0.05, 2.7, 7), rot: Math.PI / 2 },
      { pos: new THREE.Vector3(ARENA_HALF - 0.05, 2.7, -8), rot: -Math.PI / 2 },
      { pos: new THREE.Vector3(ARENA_HALF - 0.05, 2.7, 7), rot: -Math.PI / 2 },
      { pos: new THREE.Vector3(-8.5, 2.5, -6.78), rot: 0 },
      { pos: new THREE.Vector3(8.5, 2.5, -6.78), rot: 0 },
      { pos: new THREE.Vector3(-8.5, 2.5, 8.22), rot: 0 },
      { pos: new THREE.Vector3(8.5, 2.5, 8.22), rot: 0 },
    ];
    for (const spec of torchSpecs) {
      const t = createWallTorch(spec.pos, spec.rot);
      this.scene.add(t.group);
      this.torches.push(t);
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
    this.hp = this.stats.maxHp;
    this.px = 0;
    this.pz = 8;
    this.aimAngle = -Math.PI / 2;
    this.aimWorldX = 0;
    this.aimWorldZ = 0;
    this.invulnTimer = 0.6;
    this.dodgeTimer = 0;
    this.cdFire = 0;
    this.cdLightning = 0;
    this.cdFrost = 0;
    this.cdDodge = 0;
    this.cdFusion = 0;
    this.primedElement = null;
    this.primeTimer = 0;
    this.playerRig.setPrime(null);

    this.wave = 1;
    this.runTime = 0;
    this.gameState = "playing";
    this.input.uiBlocksCombat = false;
    this.spawnWave(1);
    this.emitHud();
  }

  public setUiBlocksCombat(blocked: boolean): void {
    this.input.uiBlocksCombat = blocked || this.gameState === "title" || this.gameState === "defeat";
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

    if (fromLootId) {
      this.removeFloorLoot(fromLootId);
    }
    if (fromBagIndex !== undefined && fromBagIndex >= 0 && fromBagIndex < this.save.bag.length) {
      this.save.bag.splice(fromBagIndex, 1);
    }
    if (prev && prev.id !== item.id) {
      this.save.bag.unshift(prev);
      if (this.save.bag.length > 28) this.save.bag.pop();
    }

    const oldMax = this.stats.maxHp;
    this.stats = computePlayerStats(this.save.equipped);
    const hpDiff = this.stats.maxHp - oldMax;
    if (hpDiff > 0) {
      this.hp = Math.min(this.stats.maxHp, this.hp + hpDiff);
    } else {
      this.hp = Math.min(this.stats.maxHp, this.hp);
    }
    this.persistSave();
    this.emitHud();
  }

  public salvageItem(item: GearItem, fromLootId?: string, fromBagIndex?: number): void {
    sound.unlock();
    sound.playEquip();
    this.save.arcaneDust += item.salvageValue;
    if (fromLootId) {
      this.removeFloorLoot(fromLootId);
    }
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
    if (entry) {
      this.callbacks.onInspectLoot(entry.id, entry.item);
    }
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
    if (best) {
      this.callbacks.onInspectLoot(best.id, best.item);
    }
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

  private handleCastSpell(spell: SpellId): void {
    if (this.gameState !== "playing") return;
    sound.unlock();

    if (this.primedElement && this.primedElement !== spell && this.primeTimer > 0 && this.cdFusion <= 0) {
      const fusion = getFusionForPair(this.primedElement, spell);
      if (fusion) {
        this.primedElement = null;
        this.primeTimer = 0;
        this.playerRig.setPrime(null);
        this.cdFusion = this.getCooldown(2.0);
        this.castAnimTimer = 0.28;
        this.unleashFusion(fusion);
        return;
      }
    }

    if (spell === "fire" && this.cdFire > 0) return;
    if (spell === "lightning" && this.cdLightning > 0) return;
    if (spell === "frost" && this.cdFrost > 0) return;

    this.castAnimTimer = 0.2;

    if (spell === "fire") {
      this.cdFire = this.getCooldown(0.45);
      this.castFireball();
    } else if (spell === "lightning") {
      this.cdLightning = this.getCooldown(0.55);
      this.castArcLightning();
    } else {
      this.cdFrost = this.getCooldown(0.5);
      this.castFrostLance();
    }

    this.primedElement = spell;
    this.primeTimer = PRIME_DURATION;
    this.playerRig.setPrime(spell);
  }

  private handleDodge(): void {
    if (this.gameState !== "playing" || this.cdDodge > 0 || this.dodgeTimer > 0) return;
    sound.unlock();
    sound.playDodge();

    this.cdDodge = this.getCooldown(1.45);
    this.dodgeTimer = 0.22;
    this.invulnTimer = Math.max(this.invulnTimer, 0.34);

    if (Math.hypot(this.input.moveX, this.input.moveZ) > 0.15) {
      const len = Math.hypot(this.input.moveX, this.input.moveZ);
      this.dodgeDirX = this.input.moveX / len;
      this.dodgeDirZ = this.input.moveZ / len;
    } else {
      this.dodgeDirX = Math.cos(this.aimAngle);
      this.dodgeDirZ = Math.sin(this.aimAngle);
    }

    this.spawnBurst(this.px, 0.8, this.pz, 0x7dd3fc, 12, 4.5);

    if (this.stats.legendaries.has("dodge_fire_nova")) {
      const r = 3.6 * this.stats.areaSize;
      const dmg = this.stats.spellPower * 1.45;
      this.spawnRingExplosion(this.px, this.pz, r, 0xff6b1a);
      this.spawnBurst(this.px, 0.8, this.pz, 0xff8c1a, 22, 7.5);
      this.damageEnemiesInRadius(this.px, this.pz, r, dmg, false, "#ff8c1a");
      sound.playSpell("fire");
    }
  }

  private castFireball(): void {
    sound.playSpell("fire");
    const dx = Math.cos(this.aimAngle);
    const dz = Math.sin(this.aimAngle);
    const speed = 21;

    const mesh = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.32, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd166 })
    );
    const shell = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.45, 0),
      new THREE.MeshBasicMaterial({
        color: 0xff5a1f,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
      })
    );
    mesh.add(core, shell);
    mesh.position.set(this.px + dx * 0.9, 1.15, this.pz + dz * 0.9);
    this.scene.add(mesh);

    this.projectiles.push({
      fromPlayer: true,
      kind: "fireball",
      mesh,
      x: this.px + dx * 0.9,
      z: this.pz + dz * 0.9,
      vx: dx * speed,
      vz: dz * speed,
      radius: 0.48,
      damage: this.stats.spellPower * 1.3,
      life: 1.4,
      pierce: false,
      hitIds: new Set(),
      aoeRadius: 2.5 * this.stats.areaSize,
      isFusion: false,
    });
  }

  private castArcLightning(): void {
    sound.playSpell("lightning");
    const dx = Math.cos(this.aimAngle);
    const dz = Math.sin(this.aimAngle);
    const range = 13.5 * this.stats.areaSize;

    let firstTarget: EnemyEntity | null = null;
    let bestScore = Infinity;
    for (const e of this.enemies) {
      const ex = e.x - this.px;
      const ez = e.z - this.pz;
      const dist = Math.hypot(ex, ez);
      if (dist > range) continue;
      const dot = (ex * dx + ez * dz) / Math.max(0.001, dist);
      if (dot < 0.55) continue;
      const score = dist * (1.4 - dot);
      if (score < bestScore) {
        bestScore = score;
        firstTarget = e;
      }
    }

    if (!firstTarget) {
      const endX = this.px + dx * 9.5;
      const endZ = this.pz + dz * 9.5;
      this.spawnLightningArc(this.px + dx * 0.7, 1.25, this.pz + dz * 0.7, endX, 1.1, endZ, 0x38bdf8, 0.22);
      this.spawnBurst(endX, 1.0, endZ, 0x38bdf8, 10, 5);
      return;
    }

    const hitSet = new Set<number>();
    let curX = this.px + dx * 0.7;
    let curZ = this.pz + dz * 0.7;
    let curTarget: EnemyEntity | null = firstTarget;
    const maxChains = 4;

    for (let chain = 0; chain < maxChains && curTarget; chain++) {
      hitSet.add(curTarget.id);
      this.spawnLightningArc(curX, 1.25, curZ, curTarget.x, 1.2, curTarget.z, 0x38bdf8, 0.25);
      this.spawnBurst(curTarget.x, 1.2, curTarget.z, 0x7dd3fc, 8, 5);
      const dmg = this.stats.spellPower * (1.15 - chain * 0.12);
      this.applyDamageToEnemy(curTarget, dmg, false, "#38bdf8");

      curX = curTarget.x;
      curZ = curTarget.z;
      curTarget = this.findNearestEnemy(curX, curZ, 6.2 * this.stats.areaSize, hitSet);
    }
  }

  private castFrostLance(): void {
    sound.playSpell("frost");
    const angles = this.stats.legendaries.has("frost_triple")
      ? [this.aimAngle - 0.18, this.aimAngle, this.aimAngle + 0.18]
      : [this.aimAngle];

    for (const ang of angles) {
      const dx = Math.cos(ang);
      const dz = Math.sin(ang);
      const speed = 26;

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
      mesh.position.set(this.px + dx * 0.9, 1.15, this.pz + dz * 0.9);
      mesh.rotation.y = Math.atan2(dx, dz);
      this.scene.add(mesh);

      this.projectiles.push({
        fromPlayer: true,
        kind: "frost_lance",
        mesh,
        x: this.px + dx * 0.9,
        z: this.pz + dz * 0.9,
        vx: dx * speed,
        vz: dz * speed,
        radius: 0.46,
        damage: this.stats.spellPower * 1.12,
        life: 1.15,
        pierce: true,
        hitIds: new Set(),
        aoeRadius: 0,
        isFusion: false,
      });
    }
  }

  private unleashFusion(fusion: FusionId): void {
    sound.playFusion(fusion);
    this.callbacks.onComboBanner(fusion);
    this.hitstopTimer = 0.055;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.58);

    const dx = this.aimWorldX - this.px;
    const dz = this.aimWorldZ - this.pz;
    const dist = Math.hypot(dx, dz);
    const maxCast = 10.5;
    const tx = dist > maxCast ? this.px + (dx / dist) * maxCast : this.aimWorldX;
    const tz = dist > maxCast ? this.pz + (dz / dist) * maxCast : this.aimWorldZ;
    const cx = THREE.MathUtils.clamp(tx, -ARENA_HALF + 1.5, ARENA_HALF - 1.5);
    const cz = THREE.MathUtils.clamp(tz, -ARENA_HALF + 1.5, ARENA_HALF - 1.5);

    const fusionPower = this.stats.spellPower * this.stats.fusionDamage;

    if (fusion === "plasma_storm") {
      const triggerBlast = (bx: number, bz: number, scaleMult: number) => {
        const radius = 5.6 * this.stats.areaSize * scaleMult;
        this.spawnRingExplosion(bx, bz, radius, 0xff7b1a);
        this.spawnRingExplosion(bx, bz, radius * 0.82, 0x38bdf8);
        this.spawnBurst(bx, 1.1, bz, 0xff8c1a, 34, 11);
        this.spawnBurst(bx, 1.4, bz, 0x38bdf8, 28, 10);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.52);

        const hits = this.damageEnemiesInRadius(bx, bz, radius, fusionPower * 2.45, true, "#fb923c");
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
        if (Math.hypot(e.x - cx, e.z - cz) <= radius + e.radius) {
          e.freezeTimer = Math.max(e.freezeTimer, 1.5);
          e.slowTimer = Math.max(e.slowTimer, 3.0);
        }
      }

      this.pendingActions.push({
        delay: 0.22,
        fn: () => {
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.62);
          this.spawnRingExplosion(cx, cz, radius * 1.15, 0xff5a1f);
          this.spawnBurst(cx, 1.1, cz, 0xff6b1a, 38, 12);
          this.spawnBurst(cx, 1.1, cz, 0x67e8f9, 24, 10);
          this.damageEnemiesInRadius(cx, cz, radius * 1.1, fusionPower * 2.75, true, "#ff8c1a");

          if (this.stats.legendaries.has("shatter_burn")) {
            this.spawnGroundZone("burning_ground", cx, cz, radius * 0.85, 4.2, 0.45, fusionPower * 0.55);
          }
        },
      });
    } else {
      const radius = 4.9 * this.stats.areaSize;
      this.spawnRingExplosion(cx, cz, radius, 0x38bdf8);
      this.spawnBurst(cx, 1.0, cz, 0x67e8f9, 26, 8);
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
      z: sz,
      radius,
      hp: maxHp,
      maxHp,
      speed,
      damage: Math.round(baseDmg * Math.pow(1.18, this.tier - 1)),
      attackRange,
      attackCooldown,
      attackTimer: 0.4 + Math.random() * 0.6,
      hitFlash: 0,
      slowTimer: 0,
      freezeTimer: 0,
      slamTimer: 2.8,
      slamTelegraph: null,
    });

    this.spawnBurst(sx, 1.0, sz, archetype === "boss" ? 0xff2e63 : 0x94a3b8, archetype === "boss" ? 26 : 10, 5);
  }

  private applyDamageToEnemy(enemy: EnemyEntity, baseDmg: number, isFusion: boolean, colorHex: string): boolean {
    if (enemy.hp <= 0) return false;
    const isCrit = Math.random() < this.stats.critChance;
    const dmg = Math.max(1, Math.round(baseDmg * (isCrit ? 1.75 : 1.0) * (0.92 + Math.random() * 0.16)));
    enemy.hp -= dmg;
    enemy.hitFlash = 0.12;

    sound.playHit(isCrit);
    this.spawnFloatingWorldText(
      enemy.x + (Math.random() - 0.5) * 0.6,
      enemy.archetype === "boss" ? 3.4 : 2.1,
      enemy.z,
      isCrit ? dmg + "!" : String(dmg),
      isCrit ? "#fde047" : colorHex,
      isCrit || isFusion
    );

    if (enemy.hp <= 0) {
      this.onEnemyKilled(enemy, isFusion);
      return true;
    }
    return false;
  }

  private damageEnemiesInRadius(
    x: number,
    z: number,
    radius: number,
    baseDmg: number,
    isFusion: boolean,
    colorHex: string
  ): EnemyEntity[] {
    const hit: EnemyEntity[] = [];
    for (const e of [...this.enemies]) {
      if (e.hp <= 0) continue;
      if (Math.hypot(e.x - x, e.z - z) <= radius + e.radius) {
        hit.push(e);
        this.applyDamageToEnemy(e, baseDmg, isFusion, colorHex);
      }
    }
    return hit;
  }

  private onEnemyKilled(enemy: EnemyEntity, killedByFusion: boolean): void {
    this.scene.remove(enemy.rig.root);
    if (enemy.slamTelegraph) {
      this.scene.remove(enemy.slamTelegraph.mesh);
      enemy.slamTelegraph = null;
    }
    this.enemies = this.enemies.filter((e) => e.id !== enemy.id);

    this.spawnBurst(
      enemy.x,
      1.1,
      enemy.z,
      enemy.archetype === "boss" ? 0xff8c1a : 0xdcd4be,
      enemy.archetype === "boss" ? 42 : 16,
      8
    );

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

    if (this.enemies.length === 0 && this.gameState === "playing") {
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

  private spawnBurst(x: number, y: number, z: number, color: number, count: number, speed: number): void {
    if (this.particles.length > 260) {
      count = Math.min(count, 8);
    }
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
    if (pt) {
      this.callbacks.onFloatingText(pt.x, pt.y, text, color, big);
    }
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
      if (x + r > ob.minX && x - r < ob.maxX && z + r > ob.minZ && z - r < ob.maxZ) {
        return true;
      }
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
      if (e.hp <= 0 || exclude.has(e.id)) continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const rawDt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.time += rawDt;

    this.input.update();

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
      if (this.gameState === "playing") {
        this.runTime += dt;
      }
      this.updatePlayer(dt);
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

    if (this.primeTimer > 0) {
      this.primeTimer -= dt;
      if (this.primeTimer <= 0) {
        this.primedElement = null;
        this.playerRig.setPrime(null);
      }
    }

    const moveSpeed = 7.4 * this.stats.moveSpeed;
    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      const dashSpeed = 20.5 * this.stats.moveSpeed;
      const [nx, nz] = this.resolveMovement(
        this.px + this.dodgeDirX * dashSpeed * dt,
        this.pz + this.dodgeDirZ * dashSpeed * dt,
        0.58
      );
      this.px = nx;
      this.pz = nz;
      if (Math.random() < 0.7) {
        this.spawnBurst(this.px, 0.85, this.pz, 0x38bdf8, 2, 2.2);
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

    this.playerRig.root.position.set(this.px, 0, this.pz);
    this.playerRig.body.rotation.y = Math.atan2(Math.cos(this.aimAngle), Math.sin(this.aimAngle));

    const moving = Math.hypot(this.input.moveX, this.input.moveZ) > 0.1;
    this.playerRig.body.position.y = moving ? Math.abs(Math.sin(this.time * 12)) * 0.12 : Math.sin(this.time * 3) * 0.03;
    this.playerRig.staffOrb.rotation.y += dt * 3;
    this.playerRig.castArm.rotation.x = this.castAnimTimer > 0 ? -0.45 : 0;

    if (this.primedElement) {
      this.playerRig.primeRing.rotation.z += dt * 3.5;
      this.playerRig.primeOrb.position.set(
        Math.cos(this.time * 6) * 0.95,
        1.35 + Math.sin(this.time * 8) * 0.12,
        Math.sin(this.time * 6) * 0.95
      );
      this.playerRig.primeOrb.rotation.y += dt * 5;
    }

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
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        for (const m of e.rig.flashMaterials) {
          m.emissive.setHex(e.hitFlash > 0 ? 0xffffff : 0x000000);
          m.emissiveIntensity = e.hitFlash > 0 ? 0.65 : 0;
        }
      }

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
            e.slamTelegraph = {
              x: this.px,
              z: this.pz,
              radius,
              remaining: 1.05,
              duration: 1.05,
              mesh,
            };
          }
        }
      }

      if (e.freezeTimer <= 0) {
        const speedMult = e.slowTimer > 0 ? 0.5 : 1.0;
        let moveFactor = 1;
        if (e.archetype === "cultist" && dist < 6.5) {
          moveFactor = dist < 4.2 ? -0.6 : 0;
        } else if (dist <= e.attackRange * 0.85) {
          moveFactor = 0;
        }

        let sepX = 0;
        let sepZ = 0;
        for (const other of this.enemies) {
          if (other.id === e.id) continue;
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
          e.attackTimer = e.attackCooldown;
          if (e.archetype === "cultist") {
            this.fireEnemyBolt(e.x, e.z, dirX, dirZ, e.damage);
          } else {
            this.damagePlayer(e.damage);
            if (e.archetype === "boss") {
              for (let k = -2; k <= 2; k++) {
                const ang = Math.atan2(dirZ, dirX) + k * 0.25;
                this.fireEnemyBolt(e.x, e.z, Math.cos(ang), Math.sin(ang), Math.round(e.damage * 0.72));
              }
            }
          }
        }
      }

      e.rig.root.position.set(e.x, 0, e.z);
      e.rig.body.rotation.y = Math.atan2(dirX, dirZ);
      e.rig.body.position.y = e.freezeTimer > 0 ? 0 : Math.abs(Math.sin(this.time * 8 + e.id)) * 0.08;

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
          if (e.hp <= 0 || p.hitIds.has(e.id)) continue;
          if (Math.hypot(e.x - p.x, e.z - p.z) <= e.radius + p.radius) {
            p.hitIds.add(e.id);
            if (p.kind === "fireball") {
              this.spawnRingExplosion(p.x, p.z, p.aoeRadius, 0xff6b1a);
              this.spawnBurst(p.x, 1.0, p.z, 0xff8c1a, 18, 7.5);
              this.damageEnemiesInRadius(p.x, p.z, p.aoeRadius, p.damage, p.isFusion, "#ff8c1a");
              destroy = true;
              break;
            } else if (p.kind === "frost_lance") {
              e.slowTimer = Math.max(e.slowTimer, 2.8);
              this.spawnBurst(e.x, 1.1, e.z, 0x67e8f9, 8, 5);
              this.applyDamageToEnemy(e, p.damage, p.isFusion, "#67e8f9");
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
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - z.x, e.z - z.z) <= z.radius + e.radius) {
            inside.push(e);
            if (z.kind === "cryo_conduit") {
              e.slowTimer = Math.max(e.slowTimer, 1.5);
              this.spawnLightningArc(z.x, 2.8, z.z, e.x, 1.2, e.z, 0x38bdf8, 0.22);
              this.applyDamageToEnemy(e, z.damage, z.isFusion, "#38bdf8");
            } else {
              this.spawnBurst(e.x, 0.5, e.z, 0xff6b1a, 4, 3);
              this.applyDamageToEnemy(e, z.damage, z.isFusion, "#ff8c1a");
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
            this.applyDamageToEnemy(target, z.damage * 0.85, true, "#67e8f9");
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
      if (t.expandRate) {
        t.obj.scale.addScalar(t.expandRate * dt);
      }
      if (t.fade && "material" in t.obj) {
        const mat = (t.obj as THREE.Mesh).material as THREE.Material & { opacity?: number };
        if (typeof mat.opacity === "number") {
          mat.opacity = Math.max(0, t.life / t.maxLife);
        }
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
    const boss = this.enemies.find((e) => e.archetype === "boss" && e.hp > 0);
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
        if (dist < 4.8 && (!nearbyLoot || dist < nearbyLoot.distance)) {
          nearbyLoot = info;
        }
      }
    }

    this.callbacks.onHudUpdate({
      state: this.gameState,
      tier: this.tier,
      highestTier: this.save.highestTier,
      wave: this.wave,
      totalWaves: this.totalWaves,
      enemiesRemaining: this.enemies.length,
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
      nearbyLoot,
      visibleLootLabels,
      gamepadConnected: this.input.gamepadConnected,
      bagCount: this.save.bag.length,
    });
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.handleResize);
    this.renderer.dispose();
  }
}