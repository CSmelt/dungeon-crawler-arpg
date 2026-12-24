import * as THREE from "three";
import { DungeonTextures } from "./textures";
import { ELEMENT_COLORS, ElementType, GearItem, GearSlot, RARITY_COLORS, Rarity } from "./types";
import { createModelAMarshmallowGuy, makeMinimalPalette } from "./minimalModels";
import { applyModelAGear, attachModelASlots, createPipGear, ModelAArmorSlots } from "./minimalArmor";

export interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  hatGroup: THREE.Group;
  capePivot: THREE.Group;
  eyeGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  slots: ModelAArmorSlots;
  primeRing: THREE.Mesh;
  primeOrb: THREE.Mesh;
  setPrime: (el: ElementType | null) => void;
  applyGear: (equipped: Record<GearSlot, GearItem | null>) => void;
}

export function createPlayerRig(_tex: DungeonTextures, variant: "player" | "buddy" = "player"): PlayerRig {
  const isBuddy = variant === "buddy";
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Build approved minimalist Model A (Marshmallow Guy)
  const palette = makeMinimalPalette();
  const model = createModelAMarshmallowGuy(palette);
  // Chunky readable dungeon scale
  model.root.scale.setScalar(isBuddy ? 0.96 : 1.06);
  body.add(model.root);

  const slots = attachModelASlots(model);
  const applyGear = (equipped: Record<GearSlot, GearItem | null>) => {
    applyModelAGear(slots, equipped);
  };

  // Give Pip their distinct emerald & gold Arcane Mage armor set immediately
  if (isBuddy) {
    applyGear(createPipGear());
  }

  // Ground prime ring (visual indicator for Ability Fusion)
  const primeRingMat = new THREE.MeshBasicMaterial({
    color: 0xff6a1a,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const primeRing = new THREE.Mesh(new THREE.RingGeometry(0.72, 1.0, 28), primeRingMat);
  primeRing.rotation.x = -Math.PI / 2;
  primeRing.position.y = 0.06;
  primeRing.visible = false;
  root.add(primeRing);

  const primeOrbMat = new THREE.MeshBasicMaterial({ color: 0xff6a1a });
  const primeOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), primeOrbMat);
  primeOrb.position.set(-0.9, 1.45, 0.2);
  primeOrb.visible = false;
  root.add(primeOrb);

  const setPrime = (el: ElementType | null) => {
    if (!el) {
      primeRing.visible = false;
      primeOrb.visible = false;
      return;
    }
    const c = ELEMENT_COLORS[el].num;
    primeRingMat.color.setHex(c);
    primeOrbMat.color.setHex(c);
    primeRing.visible = true;
    primeOrb.visible = true;
  };

  return {
    root,
    body,
    hatGroup: slots.hatGroup,
    capePivot: slots.capePivot,
    eyeGroup: model.eyeGroup,
    leftArm: model.leftArm,
    rightArm: model.rightArm,
    leftLeg: model.leftLeg,
    rightLeg: model.rightLeg,
    slots,
    primeRing,
    primeOrb,
    setPrime,
    applyGear,
  };
}

export type EnemyArchetype = "grunt" | "cultist" | "brute" | "boss";

export interface EnemyRig {
  root: THREE.Group;
  body: THREE.Group;
  weaponArm: THREE.Group;
  shieldArm: THREE.Group;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
  flashMaterials: THREE.MeshStandardMaterial[];
  baseScale: number;
}

export function createEnemyRig(archetype: EnemyArchetype, tex: DungeonTextures): EnemyRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const baseScale =
    archetype === "boss" ? 1.9 : archetype === "brute" ? 1.32 : archetype === "cultist" ? 0.98 : 1.04;
  body.scale.setScalar(baseScale);

  const isBoss = archetype === "boss";
  const isCultist = archetype === "cultist";

  const armorMat = new THREE.MeshStandardMaterial({
    map: isBoss ? tex.bossArmor : tex.armor,
    color: isCultist ? 0x5c2344 : 0xffffff,
    roughness: isBoss ? 0.52 : 0.64,
    metalness: isBoss ? 0.48 : 0.36,
    flatShading: false,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: isBoss ? 0x9333ea : isCultist ? 0x7e22ce : 0x6b4c8a,
    roughness: 0.45,
    metalness: 0.5,
    flatShading: false,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    map: tex.bone,
    roughness: 0.78,
    flatShading: false,
  });
  const weaponMat = new THREE.MeshStandardMaterial({
    color: isBoss ? 0xd8b4fe : 0x94a3b8,
    roughness: 0.35,
    metalness: 0.68,
    emissive: isBoss ? 0x6b21a8 : 0x000000,
    emissiveIntensity: isBoss ? 0.55 : 0,
    flatShading: false,
  });
  const shieldMat = new THREE.MeshStandardMaterial({
    map: tex.shield,
    roughness: 0.58,
    metalness: 0.4,
    flatShading: false,
  });
  const flashMaterials = [armorMat, trimMat, boneMat, weaponMat, shieldMat];

  // Torso / lower body
  if (isCultist) {
    // Smooth flared cultist robe
    const pts = [
      new THREE.Vector2(0.02, 0.02),
      new THREE.Vector2(0.52, 0.03),
      new THREE.Vector2(0.42, 0.5),
      new THREE.Vector2(0.35, 1.05),
      new THREE.Vector2(0.4, 1.38),
      new THREE.Vector2(0.02, 1.45),
    ];
    const robeMesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), armorMat);
    body.add(robeMesh);
  } else {
    // Smooth armored greaves & sculpted breastplate
    const legGeo = new THREE.CapsuleGeometry(0.14, 0.34, 6, 12);
    const legL = new THREE.Mesh(legGeo, armorMat);
    legL.position.set(-0.2, 0.36, 0);
    const legR = new THREE.Mesh(legGeo, armorMat);
    legR.position.set(0.2, 0.36, 0);
    body.add(legL, legR);

    const torsoPts = [
      new THREE.Vector2(0.3, 0.58),
      new THREE.Vector2(0.34, 0.85),
      new THREE.Vector2(0.48, 1.24),
      new THREE.Vector2(0.44, 1.46),
      new THREE.Vector2(0.22, 1.52),
    ];
    const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 18), armorMat);
    body.add(torso);

    // Waist belt & purple-iron tabard trim
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.05, 8, 18), trimMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.72;
    body.add(belt);
  }

  // Smooth rounded skull + jaw
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), boneMat);
  skull.scale.set(0.96, 1.04, 1.02);
  skull.position.y = 1.7;
  body.add(skull);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), boneMat);
  jaw.scale.set(1.05, 0.72, 0.92);
  jaw.position.set(0, 1.48, 0.1);
  body.add(jaw);

  // Dark eye sockets + bright glowing undead eyes
  const eyeColor = isBoss ? 0xe879f9 : isCultist ? 0xc084fc : 0x5eead4;
  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor });
  const eyeGeo = new THREE.SphereGeometry(0.058, 10, 8);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.1, 1.72, 0.25);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.1, 1.72, 0.25);
  body.add(eyeL, eyeR);

  // Smooth helmet / hood / Boss crested purple helm
  if (isCultist) {
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.68),
      armorMat
    );
    hood.position.set(0, 1.74, -0.02);
    hood.rotation.x = -0.25;
    body.add(hood);
  } else {
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.33, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      armorMat
    );
    helm.position.y = 1.74;
    body.add(helm);

    const brow = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.036, 8, 20), trimMat);
    brow.rotation.x = Math.PI / 2;
    brow.position.y = 1.74;
    body.add(brow);
  }

  // Chunky WoW Classic stylized curved shoulder pauldrons
  const addPauldron = (side: -1 | 1, scale: number, layered: boolean) => {
    const g = new THREE.Group();
    g.position.set(side * (layered ? 0.6 : 0.5), 1.38, 0);
    g.rotation.z = -side * 0.28;

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.28 * scale, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      armorMat
    );
    dome.scale.set(1.15, 0.9, 1.05);
    g.add(dome);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28 * scale, 0.036 * scale, 8, 18), trimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.02;
    g.add(rim);

    if (layered) {
      // Hulking Boss double-tiered purple shoulder armor
      const upper = new THREE.Mesh(
        new THREE.SphereGeometry(0.34 * scale, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
        trimMat
      );
      upper.position.set(side * 0.06, 0.14, 0);
      upper.scale.set(1.15, 0.85, 1.1);
      g.add(upper);

      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 10), weaponMat);
      spike.position.set(side * 0.18, 0.34, 0);
      spike.rotation.z = -side * 0.45;
      g.add(spike);
    }
    body.add(g);
  };

  if (isBoss) {
    addPauldron(-1, 1.3, true);
    addPauldron(1, 1.3, true);
    // Sweeping purple helmet crest / plume + curved horns
    const crest = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.075, 10, 18, Math.PI * 0.95), trimMat);
    crest.rotation.y = Math.PI / 2;
    crest.position.set(0, 1.98, -0.06);
    body.add(crest);

    const hornGeo = new THREE.ConeGeometry(0.09, 0.44, 12);
    const hornL = new THREE.Mesh(hornGeo, boneMat);
    hornL.position.set(-0.34, 2.02, 0.02);
    hornL.rotation.z = 0.62;
    const hornR = hornL.clone();
    hornR.position.x = 0.34;
    hornR.rotation.z = -0.62;
    body.add(hornL, hornR);
  } else if (!isCultist) {
    const pScale = archetype === "brute" ? 1.18 : 0.96;
    addPauldron(-1, pScale, false);
    addPauldron(1, pScale, false);
  } else {
    addPauldron(-1, 0.72, false);
    addPauldron(1, 0.72, false);
  }

  // Weapon arm (right)
  const weaponArm = new THREE.Group();
  weaponArm.position.set(0.52, 1.28, 0.06);
  body.add(weaponArm);

  const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.34, 6, 10), armorMat);
  armMesh.position.set(0, -0.22, 0.08);
  armMesh.rotation.x = -0.35;
  weaponArm.add(armMesh);

  if (isCultist) {
    // Glowing purple/green magic aura around hands
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xc084fc })
    );
    orb.position.set(0, -0.38, 0.36);
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 12, 10),
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.copy(orb.position);
    weaponArm.add(orb, halo);
  } else {
    const bladeLen = isBoss ? 1.55 : archetype === "brute" ? 1.15 : 0.92;
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.38, 10), trimMat);
    hilt.position.set(0, -0.36, 0.25);
    hilt.rotation.x = Math.PI / 2 - 0.3;
    const blade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, isBoss ? 0.14 : 0.09, bladeLen, 10),
      weaponMat
    );
    blade.scale.set(1.4, 1, 0.45);
    blade.position.set(0, -0.28 + bladeLen * 0.25, 0.38 + bladeLen * 0.42);
    blade.rotation.x = Math.PI / 2 - 0.35;
    weaponArm.add(hilt, blade);
  }

  // Shield / offhand arm (left)
  const shieldArm = new THREE.Group();
  shieldArm.position.set(-0.52, 1.24, 0.12);
  body.add(shieldArm);

  const lArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.32, 6, 10), armorMat);
  lArm.position.set(0, -0.2, 0.06);
  lArm.rotation.x = -0.3;
  shieldArm.add(lArm);

  if (archetype === "grunt" || archetype === "brute") {
    // Classic round skull-emblazoned shield
    const shieldRadius = archetype === "brute" ? 0.5 : 0.42;
    const shieldDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(shieldRadius, shieldRadius, 0.08, 22),
      shieldMat
    );
    shieldDisc.rotation.x = Math.PI / 2;
    shieldDisc.position.set(-0.08, -0.18, 0.28);
    shieldArm.add(shieldDisc);

    const shieldRim = new THREE.Mesh(
      new THREE.TorusGeometry(shieldRadius, 0.038, 8, 22),
      trimMat
    );
    shieldRim.position.set(-0.08, -0.18, 0.29);
    shieldArm.add(shieldRim);
  } else if (isCultist) {
    const lOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0x34d399 })
    );
    lOrb.position.set(0, -0.34, 0.32);
    shieldArm.add(lOrb);
  }

  if (isBoss) {
    const bossRing = new THREE.Mesh(
      new THREE.RingGeometry(1.45, 1.85, 32),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    bossRing.rotation.x = -Math.PI / 2;
    bossRing.position.y = 0.05;
    root.add(bossRing);
  }

  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.y = isBoss ? 4.5 : 2.35 * baseScale;
  hpBarGroup.visible = !isBoss;

  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.14),
    new THREE.MeshBasicMaterial({ color: 0x0b0d12, side: THREE.DoubleSide })
  );
  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.08, 0.09),
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
  );
  hpBarFill.position.z = 0.01;
  hpBarGroup.add(bg, hpBarFill);
  root.add(hpBarGroup);

  return { root, body, weaponArm, shieldArm, hpBarFill, hpBarGroup, flashMaterials, baseScale };
}

export interface TorchProp {
  group: THREE.Group;
  light: THREE.PointLight;
  flame: THREE.Mesh;
  baseIntensity: number;
  phase: number;
}

export function createWallTorch(position: THREE.Vector3, facingAngle: number, lightIntensity = 36): TorchProp {
  const group = new THREE.Group();
  group.position.copy(position);
  group.rotation.y = facingAngle;

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x26242b,
    roughness: 0.58,
    metalness: 0.68,
    flatShading: false,
  });

  // Wrought-iron wall sconce plate + ring bracket
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.08, 12), ironMat);
  plate.rotation.x = Math.PI / 2;
  plate.position.set(0, -0.05, 0.05);
  group.add(plate);

  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.36, 10), ironMat);
  arm.rotation.x = Math.PI / 2;
  arm.position.set(0, -0.02, 0.22);
  group.add(arm);

  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.09, 0.26, 12), ironMat);
  cup.position.set(0, 0.36, 0.42);
  group.add(cup);

  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.05, 0.58, 10), ironMat);
  stick.position.set(0, 0.12, 0.38);
  stick.rotation.x = 0.22;
  group.add(stick);

  // Warm layered flame (smooth outer orange + bright yellow-white inner core)
  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xff7b1a })
  );
  flame.scale.set(0.85, 1.55, 0.85);
  flame.position.set(0, 0.68, 0.44);
  group.add(flame);

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffef99 })
  );
  core.scale.set(0.75, 1.35, 0.75);
  core.position.set(0, 0.62, 0.45);
  group.add(core);

  const light = new THREE.PointLight(0xff8c28, lightIntensity, 23, 1.35);
  light.position.set(0, 0.9, 0.85);
  group.add(light);

  return { group, light, flame, baseIntensity: lightIntensity, phase: Math.random() * Math.PI * 2 };
}

/**
 * Recessed carved stone crypt arch bay with flanking rounded stone columns and optional wall torch.
 * Matches the classic WoW raid crypt perimeter architecture.
 */
export function createCryptArchBay(
  tex: DungeonTextures,
  bayWidth: number,
  wallHeight: number,
  withTorch: boolean
): { group: THREE.Group; torch?: TorchProp } {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    map: tex.pillar,
    roughness: 0.86,
    metalness: 0.06,
    flatShading: false,
  });
  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: 0x625d68,
    roughness: 0.84,
    metalness: 0.08,
    flatShading: false,
  });
  const nicheMat = new THREE.MeshStandardMaterial({
    map: tex.wall,
    color: 0x6e6a78,
    roughness: 0.92,
    flatShading: false,
  });

  // Recessed shadowed arch niche panel
  const niche = new THREE.Mesh(new THREE.BoxGeometry(bayWidth - 0.6, wallHeight - 0.4, 0.28), nicheMat);
  niche.position.set(0, wallHeight / 2, 0.14);
  group.add(niche);

  // Curved vaulted stone arch rib
  const archRadius = bayWidth * 0.42;
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(archRadius, 0.32, 12, 24, Math.PI),
    trimStoneMat
  );
  arch.position.set(0, wallHeight - archRadius - 0.15, 0.44);
  group.add(arch);

  // Carved keystone at the crown of the arch
  const keystone = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.56, 8), trimStoneMat);
  keystone.position.set(0, wallHeight - 0.22, 0.56);
  group.add(keystone);

  // Flanking rounded stone columns (left & right edge of bay)
  for (const side of [-1, 1]) {
    const colX = side * (bayWidth / 2);
    const colBase = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.68, 0.55, 16), trimStoneMat);
    colBase.position.set(colX, 0.275, 0.46);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, wallHeight - 0.9, 16), stoneMat);
    shaft.position.set(colX, wallHeight / 2, 0.46);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.5, 0.5, 16), trimStoneMat);
    cap.position.set(colX, wallHeight - 0.25, 0.46);
    group.add(colBase, shaft, cap);
  }

  let torch: TorchProp | undefined;
  if (withTorch) {
    torch = createWallTorch(new THREE.Vector3(0, 2.55, 0.3), 0, 36);
    group.add(torch.group);
  }

  return { group, torch };
}

export function createPillarProp(tex: DungeonTextures): THREE.Group {
  const g = new THREE.Group();
  const shaftMat = new THREE.MeshStandardMaterial({
    map: tex.pillar,
    roughness: 0.86,
    metalness: 0.06,
    flatShading: false,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x67626e,
    roughness: 0.82,
    metalness: 0.08,
    flatShading: false,
  });

  // Chunky rounded carved stone column with stepped base, rings, and flared capital
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.98, 0.38, 18), trimMat);
  plinth.position.y = 0.19;
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.1, 10, 20), trimMat);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.42;

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.72, 3.4, 20), shaftMat);
  shaft.position.y = 2.12;

  const midBand = new THREE.Mesh(new THREE.TorusGeometry(0.69, 0.075, 8, 20), trimMat);
  midBand.rotation.x = Math.PI / 2;
  midBand.position.y = 2.0;

  const capNeck = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.09, 10, 20), trimMat);
  capNeck.rotation.x = Math.PI / 2;
  capNeck.position.y = 3.78;

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.68, 0.5, 18), trimMat);
  cap.position.y = 4.06;

  g.add(plinth, baseRing, shaft, midBand, capNeck, cap);
  return g;
}

export function createSarcophagusProp(tex: DungeonTextures): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: tex.sarcophagus,
    roughness: 0.86,
    metalness: 0.06,
    flatShading: false,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.78, 2.7), mat);
  base.position.y = 0.39;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.94, 2.86, 6), mat);
  lid.rotation.x = Math.PI / 2;
  lid.scale.set(1.0, 1.0, 0.34);
  lid.position.y = 0.9;
  lid.rotation.z = 0.04;
  g.add(base, lid);
  return g;
}

export function createLootBeamMesh(rarity: Rarity): {
  group: THREE.Group;
  crystal: THREE.Mesh;
  beam: THREE.Mesh;
} {
  const color = RARITY_COLORS[rarity].num;
  const group = new THREE.Group();

  const height = rarity === "legendary" ? 7.2 : rarity === "rare" ? 5.6 : rarity === "magic" ? 4.3 : 3.2;
  const radius = rarity === "legendary" ? 0.3 : rarity === "rare" ? 0.23 : 0.16;

  // Segmented circular carved stone pedestal ring on the floor (matches concept mockup)
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x45424d,
    roughness: 0.86,
    metalness: 0.1,
    flatShading: false,
  });
  const outerStone = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.11, 10, 24), stoneMat);
  outerStone.rotation.x = Math.PI / 2;
  outerStone.scale.set(1, 1, 0.52);
  outerStone.position.y = 0.055;
  group.add(outerStone);

  // Subtle carved stone rune notches around the ring
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const lug = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.24), stoneMat);
    lug.position.set(Math.cos(a) * 0.78, 0.06, Math.sin(a) * 0.78);
    lug.rotation.y = -a;
    group.add(lug);
  }

  // Bright glowing inner rune/energy ring inside the stone pedestal
  const innerGlow = new THREE.Mesh(
    new THREE.RingGeometry(0.36, 0.64, 28),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: rarity === "legendary" ? 0.88 : 0.75,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  innerGlow.rotation.x = -Math.PI / 2;
  innerGlow.position.y = 0.065;
  group.add(innerGlow);

  // Shimmering vertical light beam
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.5, radius * 1.15, height, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: rarity === "legendary" ? 0.58 : 0.44,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  beam.position.y = height / 2;
  group.add(beam);

  // Inner bright core beam
  const coreBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.2, radius * 0.42, height * 0.92, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: rarity === "legendary" ? 0.42 : 0.26,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  coreBeam.position.y = height * 0.46;
  group.add(coreBeam);

  // Floating faceted loot crystal
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(rarity === "legendary" ? 0.32 : 0.24, 0),
    new THREE.MeshBasicMaterial({ color })
  );
  crystal.scale.set(0.85, 1.35, 0.85);
  crystal.position.y = 0.65;
  group.add(crystal);

  return { group, crystal, beam };
}
