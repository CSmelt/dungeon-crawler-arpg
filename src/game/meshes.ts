import * as THREE from "three";
import { DungeonTextures } from "./textures";
import { ELEMENT_COLORS, ElementType, RARITY_COLORS, Rarity } from "./types";

export interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  hatGroup: THREE.Group;
  hatTip: THREE.Group;
  eyeGroup: THREE.Group;
  pupilL: THREE.Mesh;
  pupilR: THREE.Mesh;
  staffGroup: THREE.Group;
  staffOrb: THREE.Mesh;
  staffLight: THREE.PointLight;
  primeRing: THREE.Mesh;
  primeOrb: THREE.Mesh;
  castArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  robeMat: THREE.MeshStandardMaterial;
  hatAccentMat: THREE.MeshStandardMaterial;
  staffOrbMat: THREE.MeshBasicMaterial;
  setPrime: (el: ElementType | null) => void;
}

export function createPlayerRig(tex: DungeonTextures, variant: "player" | "buddy" = "player"): PlayerRig {
  const isBuddy = variant === "buddy";
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  if (isBuddy) {
    body.scale.setScalar(0.94);
  }

  // Smooth WoW-Classic stylized materials (flatShading: false)
  const robeMat = new THREE.MeshStandardMaterial({
    map: isBuddy ? tex.buddyRobe : tex.robe,
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.08,
    side: THREE.DoubleSide,
    flatShading: false,
  });
  const darkRobeMat = new THREE.MeshStandardMaterial({
    color: isBuddy ? 0x0a5940 : 0x163263,
    roughness: 0.78,
    metalness: 0.06,
    side: THREE.DoubleSide,
    flatShading: false,
  });
  const hatAccentMat = new THREE.MeshStandardMaterial({
    color: isBuddy ? 0xf6c94c : 0xe0b248,
    roughness: 0.36,
    metalness: 0.58,
    flatShading: false,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x4b2d18,
    roughness: 0.78,
    metalness: 0.1,
    flatShading: false,
  });
  const bootDarkMat = new THREE.MeshStandardMaterial({
    color: 0x2c1a0e,
    roughness: 0.82,
    metalness: 0.12,
    flatShading: false,
  });
  const trouserMat = new THREE.MeshStandardMaterial({
    color: isBuddy ? 0x1e293b : 0x1f2538,
    roughness: 0.85,
    flatShading: false,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xe8bf96,
    roughness: 0.66,
    flatShading: false,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: isBuddy ? 0x7c4a24 : 0xdbe3ee,
    roughness: 0.8,
    flatShading: false,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x6b4426,
    roughness: 0.82,
    metalness: 0.05,
    flatShading: false,
  });

  // ===== 1. ARTICULATED HUMANOID LEGS & CHUNKY BOOTS =====
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.17, 0.84, 0);

    // Thigh & knee
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.28, 6, 12), trouserMat);
    thigh.position.y = -0.2;
    leg.add(thigh);

    // Chunky leather boot shaft + flared cuff
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.11, 0.34, 14), leatherMat);
    bootShaft.position.y = -0.52;
    leg.add(bootShaft);

    const bootCuff = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.032, 8, 16), hatAccentMat);
    bootCuff.rotation.x = Math.PI / 2;
    bootCuff.position.y = -0.36;
    leg.add(bootCuff);

    // Chunky boot foot / toe
    const bootFoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.16, 6, 12), bootDarkMat);
    bootFoot.rotation.x = Math.PI / 2;
    bootFoot.position.set(0, -0.73, 0.08);
    leg.add(bootFoot);

    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  // ===== 2. CINCHED WAIST, SPLIT-FRONT WIZARD COAT & DEFINED CHEST =====
  // Tunic pelvis/waist core
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.26, 16), darkRobeMat);
  pelvis.position.y = 0.88;
  body.add(pelvis);

  // Split-front open-hem wizard coat (back & side coattails leaving front open so legs stride clearly!)
  const coatBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.56, 0.72, 18, 1, true, Math.PI * 0.28, Math.PI * 1.44),
    robeMat
  );
  coatBack.position.y = 0.58;
  body.add(coatBack);

  // Gold trim arc along coat hem
  const coatHem = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.034, 8, 22, Math.PI * 1.44),
    hatAccentMat
  );
  coatHem.rotation.x = Math.PI / 2;
  coatHem.rotation.z = Math.PI * 0.78;
  coatHem.position.y = 0.24;
  body.add(coatHem);

  // Defined humanoid chest / upper torso (V-tapered WoW-Classic proportions)
  const torsoPts = [
    new THREE.Vector2(0.26, 0.96),
    new THREE.Vector2(0.28, 1.12),
    new THREE.Vector2(0.37, 1.42),
    new THREE.Vector2(0.4, 1.62),
    new THREE.Vector2(0.22, 1.72),
    new THREE.Vector2(0.02, 1.73),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 18), robeMat);
  body.add(torso);

  // Gold front lapel trim strips & high collar
  const lapelGeo = new THREE.CapsuleGeometry(0.026, 0.56, 4, 8);
  const lapelL = new THREE.Mesh(lapelGeo, hatAccentMat);
  lapelL.position.set(-0.08, 1.32, 0.34);
  lapelL.rotation.z = 0.08;
  const lapelR = new THREE.Mesh(lapelGeo, hatAccentMat);
  lapelR.position.set(0.08, 1.32, 0.34);
  lapelR.rotation.z = -0.08;
  body.add(lapelL, lapelR);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.048, 8, 18), darkRobeMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.69;
  body.add(collar);

  const collarGold = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.024, 8, 18), hatAccentMat);
  collarGold.rotation.x = Math.PI / 2;
  collarGold.position.y = 1.72;
  body.add(collarGold);

  // Cinched leather belt + gold buckle
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.052, 10, 20), leatherMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.98;
  body.add(belt);

  const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.026, 8, 14), hatAccentMat);
  buckle.position.set(0, 0.98, 0.33);
  body.add(buckle);

  // Stylized WoW-Classic small curved mage shoulder pads with gold rims
  for (const side of [-1, 1] as const) {
    const padGroup = new THREE.Group();
    padGroup.position.set(side * 0.44, 1.61, 0);
    padGroup.rotation.z = -side * 0.25;

    const padDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      darkRobeMat
    );
    padDome.scale.set(1.15, 0.85, 1.05);
    padGroup.add(padDome);

    const padRim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.028, 8, 16), hatAccentMat);
    padRim.rotation.x = Math.PI / 2;
    padRim.position.y = -0.01;
    padGroup.add(padRim);
    body.add(padGroup);
  }

  // ===== 3. NECK & SCULPTED HUMANOID HEAD / FACE / BEARD =====
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 12), skinMat);
  neck.position.y = 1.77;
  body.add(neck);

  // Sculpted cranium & chin/jaw
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 18, 14), skinMat);
  head.scale.set(0.95, 1.06, 0.98);
  head.position.y = 2.0;
  body.add(head);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), skinMat);
  jaw.scale.set(0.95, 0.78, 0.95);
  jaw.position.set(0, 1.84, 0.08);
  body.add(jaw);

  // Stylized nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), skinMat);
  nose.scale.set(0.85, 1.1, 1.3);
  nose.position.set(0, 1.97, 0.25);
  body.add(nose);

  // Expressive eyebrows + readable glowing eyes
  const browGeo = new THREE.CapsuleGeometry(0.022, 0.07, 4, 8);
  const browL = new THREE.Mesh(browGeo, hairMat);
  browL.position.set(-0.09, 2.09, 0.21);
  browL.rotation.z = Math.PI / 2 + 0.14;
  const browR = new THREE.Mesh(browGeo, hairMat);
  browR.position.set(0.09, 2.09, 0.21);
  browR.rotation.z = Math.PI / 2 - 0.14;
  body.add(browL, browR);

  const eyeGroup = new THREE.Group();
  eyeGroup.position.set(0, 2.01, 0.21);
  const scleraMat = new THREE.MeshBasicMaterial({ color: isBuddy ? 0xd1fae5 : 0xf0f9ff });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0b1020 });
  const eyeGeo = new THREE.SphereGeometry(0.062, 12, 10);
  const pupilGeo = new THREE.SphereGeometry(0.034, 10, 8);

  const eyeL = new THREE.Mesh(eyeGeo, scleraMat);
  eyeL.position.set(-0.09, 0, 0);
  const eyeR = new THREE.Mesh(eyeGeo, scleraMat);
  eyeR.position.set(0.09, 0, 0);
  const pupilL = new THREE.Mesh(pupilGeo, pupilMat);
  pupilL.position.set(-0.09, 0, 0.045);
  const pupilR = new THREE.Mesh(pupilGeo, pupilMat);
  pupilR.position.set(0.09, 0, 0.045);
  eyeGroup.add(eyeL, eyeR, pupilL, pupilR);
  body.add(eyeGroup);

  // Wizard beard (Player) / quirky goatee & side tufts (Pip)
  if (isBuddy) {
    const goatee = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.18, 10), hairMat);
    goatee.rotation.x = Math.PI;
    goatee.position.set(0, 1.76, 0.19);
    const tuftL = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), hairMat);
    tuftL.position.set(-0.22, 1.98, 0.02);
    const tuftR = tuftL.clone();
    tuftR.position.x = 0.22;
    body.add(goatee, tuftL, tuftR);
  } else {
    const mustache = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.14, 4, 8), hairMat);
    mustache.rotation.z = Math.PI / 2;
    mustache.position.set(0, 1.9, 0.23);
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.34, 12), hairMat);
    beard.rotation.x = Math.PI - 0.12;
    beard.position.set(0, 1.75, 0.2);
    body.add(mustache, beard);
  }

  // ===== 4. OVERSIZED CURVED POINTED WIZARD HAT =====
  const hatGroup = new THREE.Group();
  hatGroup.position.y = 2.18;
  body.add(hatGroup);

  const brimPoints = [
    new THREE.Vector2(0.22, 0.05),
    new THREE.Vector2(0.42, 0.02),
    new THREE.Vector2(0.6, -0.03),
    new THREE.Vector2(0.68, -0.07),
    new THREE.Vector2(0.64, -0.1),
    new THREE.Vector2(0.42, -0.04),
    new THREE.Vector2(0.22, 0.0),
  ];
  const brim = new THREE.Mesh(new THREE.LatheGeometry(brimPoints, 24), darkRobeMat);
  brim.rotation.x = -0.06;
  hatGroup.add(brim);

  const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 10, 22), hatAccentMat);
  hatBand.rotation.x = Math.PI / 2;
  hatBand.position.y = 0.07;
  hatGroup.add(hatBand);

  const hatLower = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.31, 0.5, 20), robeMat);
  hatLower.position.set(0, 0.32, -0.02);
  hatLower.rotation.x = -0.14;
  hatGroup.add(hatLower);

  const hatTip = new THREE.Group();
  hatTip.position.set(0, 0.56, -0.06);
  hatGroup.add(hatTip);

  const tipMid = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.17, 0.34, 16), robeMat);
  tipMid.position.set(0, 0.15, -0.05);
  tipMid.rotation.x = -0.34;
  hatTip.add(tipMid);

  const tipEnd = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.32, 16), darkRobeMat);
  tipEnd.position.set(0, 0.4, -0.17);
  tipEnd.rotation.x = -0.68;
  hatTip.add(tipEnd);

  const pom = new THREE.Mesh(
    new THREE.SphereGeometry(0.058, 12, 10),
    new THREE.MeshBasicMaterial({ color: isBuddy ? 0x6ee7b7 : 0xfde68a })
  );
  pom.position.set(0, 0.5, -0.29);
  hatTip.add(pom);

  // ===== 5. ARTICULATED RIGHT ARM & WOODEN CRYSTAL STAFF =====
  const staffGroup = new THREE.Group();
  staffGroup.position.set(0.45, 1.54, 0.02);
  body.add(staffGroup);

  const rUpperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.24, 6, 10), robeMat);
  rUpperArm.position.set(0.05, -0.16, 0.06);
  rUpperArm.rotation.x = -0.35;
  rUpperArm.rotation.z = 0.16;
  staffGroup.add(rUpperArm);

  const rForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.155, 0.34, 14), robeMat);
  rForearm.position.set(0.09, -0.4, 0.22);
  rForearm.rotation.x = -0.92;
  staffGroup.add(rForearm);

  const rightCuff = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.022, 8, 16), hatAccentMat);
  rightCuff.position.set(0.1, -0.5, 0.35);
  rightCuff.rotation.x = Math.PI / 2 - 0.92;
  staffGroup.add(rightCuff);

  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), skinMat);
  rightHand.position.set(0.11, -0.53, 0.39);
  staffGroup.add(rightHand);

  // Tapered wooden staff gripped in right hand
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.04, 2.35, 12), woodMat);
  shaft.position.set(0.12, -0.22, 0.42);
  shaft.rotation.x = 0.08;
  staffGroup.add(shaft);

  const ferrule = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.028, 8, 14), hatAccentMat);
  ferrule.rotation.x = Math.PI / 2;
  ferrule.position.set(0.12, 0.88, 0.5);
  staffGroup.add(ferrule);

  const staffColor = isBuddy ? 0x34d399 : 0x38bdf8;
  const staffOrbMat = new THREE.MeshBasicMaterial({ color: staffColor });
  const staffOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), staffOrbMat);
  staffOrb.scale.set(0.82, 1.38, 0.82);
  staffOrb.position.set(0.12, 1.16, 0.53);
  staffGroup.add(staffOrb);

  const staffHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 12, 10),
    new THREE.MeshBasicMaterial({
      color: staffColor,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  staffHalo.position.copy(staffOrb.position);
  staffGroup.add(staffHalo);

  const staffLight = new THREE.PointLight(staffColor, isBuddy ? 5.2 : 6.2, 10, 1.6);
  staffLight.position.set(0.12, 1.22, 0.56);
  staffGroup.add(staffLight);

  // ===== 6. ARTICULATED LEFT CASTING ARM =====
  const castArm = new THREE.Group();
  castArm.position.set(-0.45, 1.54, 0.02);
  body.add(castArm);

  const lUpperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.24, 6, 10), robeMat);
  lUpperArm.position.set(-0.05, -0.16, 0.05);
  lUpperArm.rotation.x = -0.32;
  lUpperArm.rotation.z = -0.16;
  castArm.add(lUpperArm);

  const lForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.155, 0.34, 14), robeMat);
  lForearm.position.set(-0.09, -0.38, 0.22);
  lForearm.rotation.x = -1.05;
  castArm.add(lForearm);

  const leftCuff = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.022, 8, 16), hatAccentMat);
  leftCuff.position.set(-0.1, -0.46, 0.36);
  leftCuff.rotation.x = Math.PI / 2 - 1.05;
  castArm.add(leftCuff);

  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), skinMat);
  hand.position.set(-0.1, -0.48, 0.42);
  castArm.add(hand);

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
    hatGroup,
    hatTip,
    eyeGroup,
    pupilL,
    pupilR,
    staffGroup,
    staffOrb,
    staffLight,
    primeRing,
    primeOrb,
    castArm,
    leftLeg,
    rightLeg,
    robeMat,
    hatAccentMat,
    staffOrbMat,
    setPrime,
  };
}

const RARITY_TINT: Record<Rarity, number> = {
  common: 0x9ca3af,
  magic: 0x38bdf8,
  rare: 0xfacc15,
  legendary: 0xff8c1a,
};

/** Applies equipped Robe / Staff rarity tint & glow live on a PlayerRig (dungeon or 3D preview). */
export function applyGearTint(rig: PlayerRig, robe: Rarity | null, staff: Rarity | null): void {
  if (!rig.body.userData.baseRobe) {
    rig.body.userData.baseRobe = rig.robeMat.color.getHex();
    rig.body.userData.baseHat = rig.hatAccentMat.color.getHex();
  }
  if (robe) {
    const c = new THREE.Color(RARITY_TINT[robe]);
    if (robe === "common") rig.robeMat.color.setHex(rig.body.userData.baseRobe);
    else rig.robeMat.color.copy(new THREE.Color(rig.body.userData.baseRobe)).lerp(c, 0.36);
    rig.robeMat.emissive.copy(c);
    rig.robeMat.emissiveIntensity =
      robe === "legendary" ? 0.3 : robe === "rare" ? 0.18 : robe === "magic" ? 0.12 : 0.02;
    rig.hatAccentMat.color.copy(
      robe === "common" ? new THREE.Color(rig.body.userData.baseHat) : new THREE.Color(0xe0b248).lerp(c, 0.55)
    );
    rig.hatAccentMat.emissive.copy(c);
    rig.hatAccentMat.emissiveIntensity = robe === "legendary" ? 0.5 : 0.18;
  }
  if (staff) {
    const c = new THREE.Color(RARITY_TINT[staff]);
    rig.staffOrbMat.color.copy(c);
    rig.staffLight.color.copy(c);
    rig.staffLight.intensity = staff === "legendary" ? 9 : staff === "rare" ? 7 : 5.8;
  }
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
