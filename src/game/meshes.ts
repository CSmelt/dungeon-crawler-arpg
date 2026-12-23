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
    body.scale.setScalar(0.92);
  }

  const robeMat = new THREE.MeshStandardMaterial({
    map: isBuddy ? undefined : tex.robe,
    color: isBuddy ? 0x10b981 : 0xffffff,
    roughness: 0.82,
    metalness: 0.08,
    flatShading: true,
  });
  const darkRobeMat = new THREE.MeshStandardMaterial({
    color: isBuddy ? 0x047857 : 0x142b52,
    roughness: 0.85,
    flatShading: true,
  });
  const hatAccentMat = new THREE.MeshStandardMaterial({
    color: isBuddy ? 0xfbbf24 : 0xd4a13e,
    roughness: 0.45,
    metalness: 0.55,
    flatShading: true,
  });
  const beltMat = new THREE.MeshStandardMaterial({
    color: 0x5c3a21,
    roughness: 0.85,
    flatShading: true,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x1c2030,
    roughness: 0.9,
    flatShading: true,
  });

  // Chunky faceted robe skirt
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.56, 1.0, 7), robeMat);
  skirt.position.y = 0.5;
  body.add(skirt);

  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.39, 0.62, 7), robeMat);
  torso.position.y = 1.22;
  body.add(torso);

  // Leather belt + gold buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.41, 0.16, 7), beltMat);
  belt.position.y = 0.96;
  body.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.12), hatAccentMat);
  buckle.position.set(0, 0.96, 0.39);
  body.add(buckle);

  // Shoulder mantle
  const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.54, 0.3, 7), darkRobeMat);
  shoulders.position.y = 1.48;
  body.add(shoulders);

  // Round hooded head (expressive R.E.P.O. silhouette)
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.33, 0), skinMat);
  head.position.set(0, 1.76, 0.04);
  body.add(head);

  // Big expressive googly/glowing eyes!
  const eyeGroup = new THREE.Group();
  eyeGroup.position.set(0, 1.78, 0.31);
  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const pupilMat = new THREE.MeshBasicMaterial({ color: isBuddy ? 0x111827 : 0x0ea5e9 });

  const scleraL = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 6), scleraMat);
  scleraL.scale.set(1, 1.15, 0.55);
  scleraL.position.set(-0.12, 0, 0);
  const scleraR = scleraL.clone();
  scleraR.position.x = 0.12;

  const pupilL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), pupilMat);
  pupilL.position.set(-0.12, 0, 0.055);
  const pupilR = pupilL.clone();
  pupilR.position.set(0.12, 0, 0.055);
  eyeGroup.add(scleraL, scleraR, pupilL, pupilR);
  body.add(eyeGroup);

  // Oversized floppy multi-segment pointy wizard hat!
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 1.98, 0.0);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.72, 0.08, 9), darkRobeMat);
  brim.rotation.x = -0.08;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.4, 0.14, 8), hatAccentMat);
  band.position.y = 0.08;
  const coneMid = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.39, 0.55, 7), darkRobeMat);
  coneMid.position.set(0, 0.36, -0.04);
  coneMid.rotation.x = -0.14;

  const hatTip = new THREE.Group();
  hatTip.position.set(0, 0.62, -0.1);
  const tipMesh = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.68, 7), darkRobeMat);
  tipMesh.position.set(0, 0.28, -0.08);
  tipMesh.rotation.x = -0.38;
  const pom = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.11, 0),
    new THREE.MeshBasicMaterial({ color: isBuddy ? 0xfde047 : 0x7dd3fc })
  );
  pom.position.set(0, 0.56, -0.22);
  hatTip.add(tipMesh, pom);

  hatGroup.add(brim, band, coneMid, hatTip);
  body.add(hatGroup);

  // Staff in left hand
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x523620,
    roughness: 0.9,
    flatShading: true,
  });
  const staffGroup = new THREE.Group();
  staffGroup.position.set(-0.5, 1.1, 0.22);
  staffGroup.rotation.x = 0.18;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.25, 6), woodMat);
  shaft.position.y = 0.1;
  staffGroup.add(shaft);

  const defaultOrbColor = isBuddy ? 0x34d399 : 0x60a5fa;
  const staffOrbMat = new THREE.MeshBasicMaterial({ color: defaultOrbColor });
  const staffOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), staffOrbMat);
  staffOrb.position.y = 1.32;
  staffGroup.add(staffOrb);

  const staffLight = new THREE.PointLight(defaultOrbColor, isBuddy ? 3.5 : 5.5, isBuddy ? 8 : 11, 1.4);
  staffLight.position.set(0, 1.32, 0);
  staffGroup.add(staffLight);
  body.add(staffGroup);

  // Outstretched casting arm
  const castArm = new THREE.Group();
  castArm.position.set(0.44, 1.36, 0.12);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.58, 6), robeMat);
  sleeve.rotation.x = Math.PI * 0.42;
  sleeve.position.set(0, -0.04, 0.26);
  castArm.add(sleeve);
  const handGlow = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.12, 0),
    new THREE.MeshBasicMaterial({ color: isBuddy ? 0x6ee7b7 : 0xffa040 })
  );
  handGlow.position.set(0, -0.06, 0.56);
  castArm.add(handGlow);
  body.add(castArm);

  // Elemental prime ring + orbiting orb
  const primeRingMat = new THREE.MeshBasicMaterial({
    color: 0xff6b1a,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
  });
  const primeRing = new THREE.Mesh(new THREE.RingGeometry(0.76, 1.0, 24), primeRingMat);
  primeRing.rotation.x = -Math.PI / 2;
  primeRing.position.y = 0.06;
  primeRing.visible = false;
  root.add(primeRing);

  const primeOrbMat = new THREE.MeshBasicMaterial({ color: 0xff6b1a });
  const primeOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), primeOrbMat);
  primeOrb.position.set(0.95, 1.35, 0);
  primeOrb.visible = false;
  root.add(primeOrb);

  const setPrime = (el: ElementType | null) => {
    if (!el) {
      primeRing.visible = false;
      primeOrb.visible = false;
      staffOrbMat.color.setHex(defaultOrbColor);
      staffLight.color.setHex(defaultOrbColor);
      staffLight.intensity = isBuddy ? 3.5 : 5.5;
      return;
    }
    const c = ELEMENT_COLORS[el].num;
    primeRing.visible = true;
    primeOrb.visible = true;
    primeRingMat.color.setHex(c);
    primeOrbMat.color.setHex(c);
    staffOrbMat.color.setHex(c);
    staffLight.color.setHex(c);
    staffLight.intensity = 8.0;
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
    robeMat,
    hatAccentMat,
    staffOrbMat,
    setPrime,
  };
}

export const RARITY_TINT: Record<Rarity, number> = {
  common: 0xd1d5db,
  magic: 0x3b82f6,
  rare: 0xfacc15,
  legendary: 0xff8c1a,
};

export function applyGearTint(rig: PlayerRig, robe: Rarity | null, staff: Rarity | null): void {
  if (rig.body.userData.baseRobe === undefined) {
    rig.body.userData.baseRobe = rig.robeMat.color.getHex();
    rig.body.userData.baseHat = rig.hatAccentMat.color.getHex();
  }
  if (robe) {
    const c = new THREE.Color(RARITY_TINT[robe]);
    if (robe === "common") rig.robeMat.color.setHex(rig.body.userData.baseRobe);
    else rig.robeMat.color.copy(new THREE.Color(rig.body.userData.baseRobe)).lerp(c, 0.42);
    rig.robeMat.emissive.copy(c);
    rig.robeMat.emissiveIntensity = robe === "legendary" ? 0.32 : robe === "rare" ? 0.2 : robe === "magic" ? 0.14 : 0.03;
    rig.hatAccentMat.color.copy(c);
    rig.hatAccentMat.emissive.copy(c);
    rig.hatAccentMat.emissiveIntensity = robe === "legendary" ? 0.55 : 0.22;
  }
  if (staff) {
    const c = new THREE.Color(RARITY_TINT[staff]);
    rig.staffOrbMat.color.copy(c);
    rig.staffLight.color.copy(c);
    rig.staffLight.intensity = staff === "legendary" ? 9 : staff === "rare" ? 7 : 5.5;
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
    archetype === "boss" ? 1.85 : archetype === "brute" ? 1.32 : archetype === "cultist" ? 0.96 : 1.0;
  body.scale.setScalar(baseScale);

  const armorMat = new THREE.MeshStandardMaterial({
    map: tex.armor,
    color: archetype === "boss" ? 0x4c2b52 : archetype === "cultist" ? 0x7a2232 : 0xffffff,
    roughness: 0.72,
    metalness: 0.35,
    flatShading: true,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    map: tex.bone,
    roughness: 0.85,
    flatShading: true,
  });
  const weaponMat = new THREE.MeshStandardMaterial({
    color: archetype === "boss" ? 0xc084fc : 0x8b98b0,
    roughness: 0.4,
    metalness: 0.65,
    flatShading: true,
  });

  const flashMaterials = [armorMat, boneMat, weaponMat];

  const legs = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.36, 0.75, 6),
    archetype === "cultist" ? armorMat : boneMat
  );
  legs.position.y = 0.38;
  body.add(legs);

  const chest = new THREE.Mesh(
    new THREE.BoxGeometry(archetype === "brute" || archetype === "boss" ? 0.86 : 0.64, 0.74, 0.46),
    armorMat
  );
  chest.position.y = 1.05;
  body.add(chest);

  if (archetype !== "cultist") {
    const pSize = archetype === "grunt" ? 0.24 : 0.34;
    const pL = new THREE.Mesh(new THREE.DodecahedronGeometry(pSize, 0), armorMat);
    pL.position.set(-0.46, 1.36, 0);
    const pR = pL.clone();
    pR.position.x = 0.46;
    body.add(pL, pR);
  }

  const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.29, 0), boneMat);
  skull.position.set(0, 1.66, 0.02);
  body.add(skull);

  // Expressive oversized glowing eyes
  const eyeColor =
    archetype === "boss"
      ? 0xff2e63
      : archetype === "cultist"
        ? 0xd8b4fe
        : archetype === "brute"
          ? 0xf59e0b
          : 0x38bdf8;
  const eyeSocketMat = new THREE.MeshBasicMaterial({ color: 0x0f121a });
  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor });
  const sockL = new THREE.Mesh(new THREE.SphereGeometry(0.095, 6, 5), eyeSocketMat);
  sockL.position.set(-0.1, 1.68, 0.22);
  const sockR = sockL.clone();
  sockR.position.x = 0.1;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), eyeMat);
  eyeL.position.set(-0.1, 1.68, 0.27);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.1;
  body.add(sockL, sockR, eyeL, eyeR);

  const weaponArm = new THREE.Group();
  weaponArm.position.set(0.48, 1.15, 0.1);
  const shieldArm = new THREE.Group();
  shieldArm.position.set(-0.48, 1.05, 0.1);
  body.add(weaponArm, shieldArm);

  if (archetype === "cultist") {
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.72, 6), armorMat);
    hood.position.set(0, 1.88, -0.04);
    body.add(hood);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.9, 5), weaponMat);
    staff.position.set(0, 0, 0.2);
    staff.rotation.x = 0.22;
    const tip = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshBasicMaterial({ color: 0xc084fc })
    );
    tip.position.set(0, 0.94, 0.4);
    weaponArm.add(staff, tip);
  } else if (archetype === "grunt") {
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 8), armorMat);
    shield.rotation.x = Math.PI / 2;
    shield.position.set(0, -0.05, 0.24);
    shieldArm.add(shield);

    const sword = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.18), weaponMat);
    sword.position.set(0, 0.05, 0.28);
    sword.rotation.x = 0.55;
    weaponArm.add(sword);
  } else if (archetype === "brute") {
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.92, 0.14), armorMat);
    shield.position.set(-0.08, -0.06, 0.26);
    shieldArm.add(shield);

    const axeShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 5), weaponMat);
    axeShaft.position.set(0.08, 0.05, 0.26);
    axeShaft.rotation.x = 0.4;
    const axeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.42), weaponMat);
    axeBlade.position.set(0.08, 0.62, 0.47);
    weaponArm.add(axeShaft, axeBlade);
  } else {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.22, 6), weaponMat);
    crown.position.set(0, 1.92, 0);
    body.add(crown);
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 5), weaponMat);
    hornL.position.set(-0.24, 2.12, 0);
    hornL.rotation.z = 0.45;
    const hornR = hornL.clone();
    hornR.position.x = 0.24;
    hornR.rotation.z = -0.45;
    body.add(hornL, hornR);

    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 1.55, 0.28),
      new THREE.MeshStandardMaterial({
        color: 0xff3b5c,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.9,
        roughness: 0.3,
        metalness: 0.7,
        flatShading: true,
      })
    );
    blade.position.set(0.14, 0.12, 0.36);
    blade.rotation.x = 0.45;
    weaponArm.add(blade);

    const bossRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.18, 24),
      new THREE.MeshBasicMaterial({
        color: 0xff2e63,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    );
    bossRing.rotation.x = -Math.PI / 2;
    bossRing.position.y = 0.05;
    root.add(bossRing);
  }

  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.y = archetype === "boss" ? 4.3 : 2.35 * baseScale;
  hpBarGroup.visible = archetype !== "boss";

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

export function createWallTorch(position: THREE.Vector3, facingAngle: number): TorchProp {
  const group = new THREE.Group();
  group.position.copy(position);
  group.rotation.y = facingAngle;

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2a2e38,
    roughness: 0.7,
    metalness: 0.6,
    flatShading: true,
  });

  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.42), ironMat);
  bracket.position.set(0, 0, 0.15);
  group.add(bracket);

  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.65, 5), ironMat);
  stick.position.set(0, 0.22, 0.34);
  stick.rotation.x = 0.25;
  group.add(stick);

  const flame = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshBasicMaterial({ color: 0xff8c1a })
  );
  flame.scale.set(0.85, 1.45, 0.85);
  flame.position.set(0, 0.66, 0.44);
  group.add(flame);

  const baseIntensity = 30;
  const light = new THREE.PointLight(0xff8424, baseIntensity, 20, 1.4);
  light.position.set(0, 0.85, 0.65);
  group.add(light);

  return { group, light, flame, baseIntensity, phase: Math.random() * Math.PI * 2 };
}

export function createPillarProp(tex: DungeonTextures): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: tex.pillar,
    roughness: 0.92,
    flatShading: true,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.55, 1.75), mat);
  base.position.y = 0.275;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.32, 3.6, 1.32), mat);
  shaft.position.y = 2.25;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 1.7), mat);
  cap.position.y = 4.1;
  g.add(base, shaft, cap);
  return g;
}

export function createSarcophagusProp(tex: DungeonTextures): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: tex.sarcophagus,
    roughness: 0.9,
    flatShading: true,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.82, 2.75), mat);
  base.position.y = 0.41;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.26, 2.9), mat);
  lid.position.y = 0.92;
  lid.rotation.y = 0.06;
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

  const height = rarity === "legendary" ? 6.8 : rarity === "rare" ? 5.2 : rarity === "magic" ? 4.0 : 2.9;
  const radius = rarity === "legendary" ? 0.26 : rarity === "rare" ? 0.2 : 0.14;

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.45, radius, height, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: rarity === "legendary" ? 0.55 : 0.42,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  beam.position.y = height / 2;
  group.add(beam);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.56, 16),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  group.add(ring);

  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(rarity === "legendary" ? 0.3 : 0.22, 0),
    new THREE.MeshBasicMaterial({ color })
  );
  crystal.position.y = 0.58;
  group.add(crystal);

  return { group, crystal, beam };
}
