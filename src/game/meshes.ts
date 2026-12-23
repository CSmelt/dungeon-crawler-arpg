import * as THREE from "three";
import { DungeonTextures } from "./textures";
import { ELEMENT_COLORS, ElementType, RARITY_COLORS, Rarity } from "./types";

export interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  staffOrb: THREE.Mesh;
  staffLight: THREE.PointLight;
  primeRing: THREE.Mesh;
  primeOrb: THREE.Mesh;
  castArm: THREE.Group;
  setPrime: (el: ElementType | null) => void;
}

export function createPlayerRig(tex: DungeonTextures): PlayerRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const robeMat = new THREE.MeshStandardMaterial({
    map: tex.robe,
    roughness: 0.85,
    metalness: 0.08,
    flatShading: true,
  });
  const darkRobeMat = new THREE.MeshStandardMaterial({
    color: 0x122342,
    roughness: 0.9,
    flatShading: true,
  });
  const beltMat = new THREE.MeshStandardMaterial({
    color: 0x5c3a21,
    roughness: 0.85,
    flatShading: true,
  });
  const buckleMat = new THREE.MeshStandardMaterial({
    color: 0xd4a13e,
    roughness: 0.4,
    metalness: 0.7,
    flatShading: true,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x222634,
    roughness: 0.9,
    flatShading: true,
  });

  // Lower robe skirt (chunky faceted cone)
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.54, 1.05, 7), robeMat);
  skirt.position.y = 0.52;
  skirt.castShadow = true;
  body.add(skirt);

  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.65, 7), robeMat);
  torso.position.y = 1.25;
  torso.castShadow = true;
  body.add(torso);

  // Leather belt + gold buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.4, 0.16, 7), beltMat);
  belt.position.y = 0.98;
  body.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.12), buckleMat);
  buckle.position.set(0, 0.98, 0.38);
  body.add(buckle);

  // Shoulder mantle / capelet
  const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.32, 7), darkRobeMat);
  shoulders.position.y = 1.5;
  body.add(shoulders);

  // Hooded head
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.68, 6), darkRobeMat);
  hood.position.set(0, 1.9, -0.04);
  hood.rotation.x = -0.15;
  body.add(hood);

  const faceVoid = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.24), skinMat);
  faceVoid.position.set(0, 1.78, 0.14);
  body.add(faceVoid);

  // Glowing arcane eyes under hood
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.05), eyeMat);
  eyeL.position.set(-0.08, 1.8, 0.26);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.08;
  body.add(eyeL, eyeR);

  // Left hand holding staff
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x523620,
    roughness: 0.9,
    flatShading: true,
  });
  const staffGroup = new THREE.Group();
  staffGroup.position.set(-0.48, 1.1, 0.22);
  staffGroup.rotation.x = 0.18;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.25, 6), woodMat);
  shaft.position.y = 0.1;
  staffGroup.add(shaft);

  const staffOrbMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const staffOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), staffOrbMat);
  staffOrb.position.y = 1.32;
  staffGroup.add(staffOrb);

  const staffLight = new THREE.PointLight(0x60a5fa, 5.5, 11, 1.4);
  staffLight.position.set(0, 1.32, 0);
  staffGroup.add(staffLight);
  body.add(staffGroup);

  // Right outstretched casting arm
  const castArm = new THREE.Group();
  castArm.position.set(0.42, 1.38, 0.12);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.58, 6), robeMat);
  sleeve.rotation.x = Math.PI * 0.42;
  sleeve.position.set(0, -0.04, 0.26);
  castArm.add(sleeve);
  const handGlow = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.11, 0),
    new THREE.MeshBasicMaterial({ color: 0xffa040 })
  );
  handGlow.position.set(0, -0.06, 0.56);
  castArm.add(handGlow);
  body.add(castArm);

  // Elemental prime ring around feet + orbiting orb
  const primeRingMat = new THREE.MeshBasicMaterial({
    color: 0xff6b1a,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const primeRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.98, 24), primeRingMat);
  primeRing.rotation.x = -Math.PI / 2;
  primeRing.position.y = 0.06;
  primeRing.visible = false;
  root.add(primeRing);

  const primeOrbMat = new THREE.MeshBasicMaterial({ color: 0xff6b1a });
  const primeOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), primeOrbMat);
  primeOrb.position.set(0.95, 1.35, 0);
  primeOrb.visible = false;
  root.add(primeOrb);

  const setPrime = (el: ElementType | null) => {
    if (!el) {
      primeRing.visible = false;
      primeOrb.visible = false;
      staffOrbMat.color.setHex(0x60a5fa);
      staffLight.color.setHex(0x60a5fa);
      staffLight.intensity = 5.5;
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

  return { root, body, staffOrb, staffLight, primeRing, primeOrb, castArm, setPrime };
}

export type EnemyArchetype = "grunt" | "cultist" | "brute" | "boss";

export interface EnemyRig {
  root: THREE.Group;
  body: THREE.Group;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
  flashMaterials: THREE.MeshStandardMaterial[];
}

export function createEnemyRig(archetype: EnemyArchetype, tex: DungeonTextures): EnemyRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const scale =
    archetype === "boss" ? 1.85 : archetype === "brute" ? 1.32 : archetype === "cultist" ? 0.96 : 1.0;
  body.scale.setScalar(scale);

  const armorMat = new THREE.MeshStandardMaterial({
    map: tex.armor,
    color: archetype === "boss" ? 0x3b263c : archetype === "cultist" ? 0x5c1d28 : 0xffffff,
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
    color: archetype === "boss" ? 0xc084fc : 0x7a8599,
    roughness: 0.4,
    metalness: 0.65,
    flatShading: true,
  });

  const flashMaterials = [armorMat, boneMat, weaponMat];

  // Legs / lower body
  const legs = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.36, 0.75, 6),
    archetype === "cultist" ? armorMat : boneMat
  );
  legs.position.y = 0.38;
  body.add(legs);

  // Armored chest
  const chest = new THREE.Mesh(
    new THREE.BoxGeometry(archetype === "brute" || archetype === "boss" ? 0.86 : 0.64, 0.74, 0.46),
    armorMat
  );
  chest.position.y = 1.05;
  body.add(chest);

  // Pauldrons for grunt / brute / boss
  if (archetype !== "cultist") {
    const pSize = archetype === "grunt" ? 0.24 : 0.34;
    const pL = new THREE.Mesh(new THREE.DodecahedronGeometry(pSize, 0), armorMat);
    pL.position.set(-0.46, 1.36, 0);
    const pR = pL.clone();
    pR.position.x = 0.46;
    body.add(pL, pR);
  }

  // Skull head
  const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.27, 0), boneMat);
  skull.position.set(0, 1.66, 0.02);
  body.add(skull);

  // Glowing eyes
  const eyeColor =
    archetype === "boss"
      ? 0xff2e63
      : archetype === "cultist"
        ? 0xc084fc
        : archetype === "brute"
          ? 0xf59e0b
          : 0x38bdf8;
  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.06), eyeMat);
  eyeL.position.set(-0.09, 1.68, 0.24);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.09;
  body.add(eyeL, eyeR);

  if (archetype === "cultist") {
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.64, 6), armorMat);
    hood.position.set(0, 1.84, -0.04);
    body.add(hood);
    // Glowing dark staff
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.9, 5), weaponMat);
    staff.position.set(0.42, 1.1, 0.28);
    staff.rotation.x = 0.22;
    body.add(staff);
    const tip = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.15, 0),
      new THREE.MeshBasicMaterial({ color: 0xc084fc })
    );
    tip.position.set(0.42, 2.04, 0.48);
    body.add(tip);
  } else if (archetype === "grunt") {
    // Round shield + iron sword
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 8), armorMat);
    shield.rotation.x = Math.PI / 2;
    shield.position.set(-0.46, 1.0, 0.32);
    body.add(shield);

    const sword = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.18), weaponMat);
    sword.position.set(0.48, 1.12, 0.36);
    sword.rotation.x = 0.55;
    body.add(sword);
  } else if (archetype === "brute") {
    // Heavy tower shield + greataxe
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.92, 0.14), armorMat);
    shield.position.set(-0.56, 0.98, 0.34);
    body.add(shield);

    const axeShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 5), weaponMat);
    axeShaft.position.set(0.58, 1.15, 0.34);
    axeShaft.rotation.x = 0.4;
    const axeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.42), weaponMat);
    axeBlade.position.set(0.58, 1.72, 0.55);
    body.add(axeShaft, axeBlade);
  } else {
    // Boss: horned crown + massive glowing runeblade + dark aura ring
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.22, 6), weaponMat);
    crown.position.set(0, 1.92, 0);
    body.add(crown);
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 5), weaponMat);
    hornL.position.set(-0.24, 2.1, 0);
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
    blade.position.set(0.64, 1.25, 0.45);
    blade.rotation.x = 0.45;
    body.add(blade);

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

  // World-space mini health bar (hidden for boss since boss has top HUD bar)
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.y = archetype === "boss" ? 4.3 : 2.35 * scale;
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

  return { root, body, hpBarFill, hpBarGroup, flashMaterials };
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
  lid.rotation.y = 0.06; // slightly askew ruined lid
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
