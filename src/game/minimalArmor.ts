import * as THREE from "three";
import type { ModelARig } from "./minimalModels";
import {
  BootsStyle,
  CapeStyle,
  COLOR_THEMES,
  ColorThemeId,
  GearItem,
  GearSlot,
  GlovesStyle,
  HelmetStyle,
  RARITY_COLORS,
  StaffStyle,
} from "./types";

/**
 * Live 5-slot flat-shaded low-poly armor & staff system for Model A (Marshmallow Guy).
 *
 * Slots:
 *  - helmet: wizard_hat | knight_helm | shadow_hood | royal_crown
 *  - cape:   flowing_cape | royal_mantle (mounted on top-edge capePivot for dynamic flutter)
 *  - gloves: mage_cuffs | steel_gauntlets (simple blocky hands — NO thumbs, NO fingers)
 *  - boots:  leather_boots | plated_boots
 *  - staff:  arcane_staff | crystal_spire | runic_crook (mounted on rightArm)
 */

interface ArmorMats {
  main: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  cape: THREE.MeshStandardMaterial;
  plume: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  orb: THREE.MeshBasicMaterial;
}

function makeMat(color: number, roughness = 0.68, side: THREE.Side = THREE.FrontSide): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.06, flatShading: true, side });
}

function getMats(theme: ColorThemeId, rarityOrb?: number): ArmorMats {
  const c = COLOR_THEMES[theme] ?? COLOR_THEMES.sapphire;
  return {
    main: makeMat(c.main, 0.68),
    accent: makeMat(c.accent, 0.72),
    trim: makeMat(c.trim, 0.48),
    cape: makeMat(c.cape, 0.8, THREE.DoubleSide),
    plume: makeMat(c.plume, 0.75),
    wood: makeMat(0x5c3a21, 0.82),
    orb: new THREE.MeshBasicMaterial({ color: rarityOrb ?? c.orb }),
  };
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
  const o = new THREE.Mesh(geo, mat);
  o.castShadow = true;
  return o;
}

function lathe(profile: [number, number][], segments = 8): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments
  );
  g.rotateY(Math.PI / segments);
  return g;
}

function prism(rBottom: number, rTop: number, y0: number, y1: number, mat: THREE.Material, segments = 8): THREE.Mesh {
  const g = new THREE.CylinderGeometry(rTop, rBottom, y1 - y0, segments);
  g.rotateY(Math.PI / segments);
  const o = mesh(g, mat);
  o.position.y = (y0 + y1) / 2;
  return o;
}

function box(w: number, h: number, d: number, mat: THREE.Material): THREE.Mesh {
  return mesh(new THREE.BoxGeometry(w, h, d), mat);
}

// ---------------------------------------------------------------------------
// 1. Helmets (all keep both black rectangle eyes 100% unobstructed!)
// ---------------------------------------------------------------------------

function buildWizardHat(M: ArmorMats): THREE.Group {
  const g = new THREE.Group();
  g.name = "helmet_wizard_hat";
  const brimR = 0.66;
  const brim = prism(brimR, brimR * 0.96, 0, 0.06, M.main, 8);
  brim.rotation.x = -0.07;
  brim.rotation.z = 0.05;
  g.add(brim);

  const crownR = brimR * 0.62;
  const h = 0.58;
  g.add(
    mesh(
      lathe([
        [crownR, 0.02],
        [crownR * 1.02, 0.1],
        [crownR * 0.86, h * 0.45],
        [crownR * 0.62, h * 0.78],
        [crownR * 0.42, h],
      ]),
      M.main
    )
  );
  g.add(prism(crownR * 1.08, crownR * 1.05, 0.03, 0.13, M.trim, 8));

  const upper = new THREE.Group();
  upper.position.y = h * 0.96;
  upper.add(
    mesh(
      lathe([
        [crownR * 0.44, 0],
        [crownR * 0.3, 0.16],
        [crownR * 0.16, 0.28],
      ]),
      M.main
    )
  );
  upper.rotation.x = -0.38;

  const tip = new THREE.Group();
  tip.position.y = 0.26;
  tip.add(
    mesh(
      lathe([
        [crownR * 0.17, 0],
        [crownR * 0.02, 0.2],
      ]),
      M.accent
    )
  );
  tip.rotation.x = -0.68;
  upper.add(tip);
  g.add(upper);
  return g;
}

function buildKnightHelm(M: ArmorMats): THREE.Group {
  const g = new THREE.Group();
  g.name = "helmet_knight_helm";
  const R = 0.5;
  const sx = 1.04;
  const sz = 0.92;
  const dm = mesh(
    lathe([
      [R * 1.0, 0.0],
      [R * 1.06, 0.06],
      [R * 1.0, 0.2],
      [R * 0.82, 0.32],
      [R * 0.5, 0.4],
      [0.0, 0.43],
    ]),
    M.main
  );
  dm.scale.set(sx, 1, sz);
  g.add(dm);

  const brow = prism(R * 1.08, R * 1.08, -0.025, 0.05, M.trim, 8);
  brow.scale.set(sx, 1, sz);
  g.add(brow);

  const ridge = box(R * 1.5 * sx, 0.06, 0.07, M.accent);
  ridge.position.set(0, 0.1, R * 1.02 * sz);
  ridge.rotation.x = -0.25;
  g.add(ridge);

  for (const s of [-1, 1]) {
    const cheek = box(0.07, 0.34, R * 0.9 * sz, M.main);
    cheek.position.set(s * R * 1.02 * sx, -0.17, R * 0.22 * sz);
    g.add(cheek);
    const edge = box(0.075, 0.035, R * 0.9 * sz, M.trim);
    edge.position.set(s * R * 1.02 * sx, -0.33, R * 0.22 * sz);
    g.add(edge);
  }

  const plume = mesh(
    lathe(
      [
        [0.0, 0],
        [0.07, 0.02],
        [0.09, 0.12],
        [0.06, 0.24],
        [0.0, 0.3],
      ],
      6
    ),
    M.plume
  );
  plume.scale.set(0.55, 1, 1.9);
  plume.position.y = 0.4;
  g.add(plume);

  const crestBase = box(0.05, 0.05, R * 1.3 * sz, M.trim);
  crestBase.position.y = 0.42;
  g.add(crestBase);
  return g;
}

function buildShadowHood(M: ArmorMats): THREE.Group {
  const g = new THREE.Group();
  g.name = "helmet_shadow_hood";
  // Angled cowl covering top, back & outer sides — open front face window keeps eyes 100% clear
  const cap = mesh(
    lathe([
      [0.54, 0.0],
      [0.57, 0.08],
      [0.53, 0.24],
      [0.42, 0.36],
      [0.2, 0.42],
      [0.0, 0.43],
    ]),
    M.main
  );
  cap.scale.set(1.06, 1, 0.96);
  g.add(cap);

  // Trim brow lip angled slightly forward above the eyes
  const lip = box(0.68, 0.06, 0.14, M.trim);
  lip.position.set(0, 0.03, 0.46);
  lip.rotation.x = 0.22;
  g.add(lip);

  // Side cowl drapes framing the face (well outside the eyes)
  for (const s of [-1, 1]) {
    const drape = box(0.1, 0.46, 0.56, M.accent);
    drape.position.set(s * 0.55, -0.2, -0.02);
    drape.rotation.z = s * -0.08;
    g.add(drape);
    const hem = box(0.105, 0.04, 0.56, M.trim);
    hem.position.set(s * 0.56, -0.42, -0.02);
    g.add(hem);
  }

  // Pointed cowl tail trailing behind
  const tail = mesh(
    lathe(
      [
        [0.36, 0],
        [0.26, 0.2],
        [0.12, 0.38],
        [0.02, 0.5],
      ],
      6
    ),
    M.main
  );
  tail.position.set(0, 0.2, -0.34);
  tail.rotation.x = -1.25;
  g.add(tail);

  return g;
}

function buildRoyalCrown(M: ArmorMats): THREE.Group {
  const g = new THREE.Group();
  g.name = "helmet_royal_crown";
  const R = 0.42;
  // Base circlet band
  const band = prism(R, R * 1.06, 0, 0.14, M.trim, 8);
  band.scale.set(1.04, 1, 0.92);
  g.add(band);

  // Velvet inner cap
  const inner = prism(R * 0.88, R * 0.78, 0.02, 0.18, M.main, 8);
  inner.scale.set(1.04, 1, 0.92);
  g.add(inner);

  // 6 chunky jagged crown spikes around the rim
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const isFront = i === 0;
    const h = isFront ? 0.24 : 0.17;
    const spike = mesh(new THREE.ConeGeometry(isFront ? 0.095 : 0.075, h, 4), M.trim);
    spike.position.set(Math.sin(a) * R * 1.02, 0.12 + h * 0.5, Math.cos(a) * R * 0.9);
    g.add(spike);
  }

  // Center jewel on front of crown
  const gem = mesh(new THREE.OctahedronGeometry(0.085, 0), M.orb);
  gem.scale.set(0.95, 1.2, 0.6);
  gem.position.set(0, 0.11, R * 0.96);
  g.add(gem);
  return g;
}

function buildHelmet(style: HelmetStyle, M: ArmorMats): { group: THREE.Group; offsetY: number } {
  switch (style) {
    case "knight_helm":
      // Rim sits at y=1.44 (safely above eyes top ~1.415)
      return { group: buildKnightHelm(M), offsetY: -0.13 };
    case "shadow_hood":
      return { group: buildShadowHood(M), offsetY: -0.12 };
    case "royal_crown":
      return { group: buildRoyalCrown(M), offsetY: -0.02 };
    case "wizard_hat":
    default:
      return { group: buildWizardHat(M), offsetY: -0.01 };
  }
}

// ---------------------------------------------------------------------------
// 2. Gloves (blocky mittens — NO thumbs, NO fingers!)
// ---------------------------------------------------------------------------

function buildGlove(style: GlovesStyle, M: ArmorMats): THREE.Group {
  const g = new THREE.Group();
  g.name = `glove_${style}`;
  // Hand spans local y -0.92 .. -0.71 on Model A's arm
  const body = prism(0.195, 0.188, -0.935, -0.66, M.main, 6);
  body.scale.z = 1.1;
  g.add(body);

  if (style === "steel_gauntlets") {
    // Armored forearm plate + double trim rings
    const cuff = prism(0.22, 0.215, -0.68, -0.46, M.accent, 6);
    cuff.scale.z = 1.12;
    g.add(cuff);
    const band1 = prism(0.23, 0.23, -0.52, -0.46, M.trim, 6);
    band1.scale.z = 1.12;
    g.add(band1);
    const knuckle = prism(0.215, 0.215, -0.84, -0.78, M.trim, 6);
    knuckle.scale.z = 1.14;
    g.add(knuckle);
  } else {
    // Mage cuffs: clean colored mitten + flared gold-trimmed cuff
    const cuff = prism(0.215, 0.205, -0.68, -0.52, M.main, 6);
    cuff.scale.z = 1.1;
    g.add(cuff);
    const band = prism(0.225, 0.225, -0.57, -0.51, M.trim, 6);
    band.scale.z = 1.1;
    g.add(band);
  }
  return g;
}

// ---------------------------------------------------------------------------
// 3. Boots
// ---------------------------------------------------------------------------

function buildBoot(style: BootsStyle, M: ArmorMats): THREE.Group {
  const g = new THREE.Group();
  g.name = `boot_${style}`;
  // Boot spans leg local y -0.62 .. -0.45
  const r = 0.215;
  const b = prism(r * 1.04, r * 0.98, -0.625, -0.445, M.main, 8);
  b.scale.z = 1.25;
  b.position.z = 0.03;
  g.add(b);

  if (style === "plated_boots") {
    const sole = prism(r * 1.1, r * 1.08, -0.625, -0.585, M.accent, 8);
    sole.scale.z = 1.26;
    sole.position.z = 0.03;
    g.add(sole);
    const greave = prism(r * 1.14, r * 1.08, -0.455, -0.32, M.main, 8);
    greave.scale.z = 1.15;
    greave.position.z = 0.015;
    g.add(greave);
    const band = prism(r * 1.18, r * 1.18, -0.365, -0.315, M.trim, 8);
    band.scale.z = 1.15;
    band.position.z = 0.015;
    g.add(band);
  } else {
    // Leather boots: folded cuff + subtle trim band
    const cuff = prism(r * 1.13, r * 1.09, -0.46, -0.38, M.accent, 8);
    cuff.scale.z = 1.18;
    cuff.position.z = 0.015;
    g.add(cuff);
    const band = prism(r * 1.16, r * 1.16, -0.415, -0.38, M.trim, 8);
    band.scale.z = 1.18;
    band.position.z = 0.015;
    g.add(band);
  }
  return g;
}

// ---------------------------------------------------------------------------
// 4. Capes — mounted inside capePivot at top edge so rotation.x flutters/lags!
// ---------------------------------------------------------------------------

function buildCape(style: CapeStyle, M: ArmorMats): THREE.Group {
  const g = new THREE.Group();
  g.name = `cape_${style}`;
  // Local origin (0, 0, 0) is the top-center back clasp at (0, 1.38, -0.46)
  // Hang downward along -Y and flare outward along -Z
  const isMantle = style === "royal_mantle";
  const topW = isMantle ? 0.86 : 0.72;
  const botW = isMantle ? 1.38 : 1.16;
  const len = isMantle ? 1.24 : 1.18;
  const flareZ = isMantle ? -0.42 : -0.34;
  const thick = 0.035;

  // Build clean 2-segment faceted trapezoid cape so it catches light crisply
  const midW = (topW + botW) * 0.5;
  const midY = -len * 0.5;
  const midZ = flareZ * 0.45;

  const makePanel = (w0: number, y0: number, z0: number, w1: number, y1: number, z1: number, mat: THREE.Material) => {
    const verts = new Float32Array([
      // back face
      -w0 / 2, y0, z0,
      w0 / 2, y0, z0,
      w1 / 2, y1, z1,
      -w0 / 2, y0, z0,
      w1 / 2, y1, z1,
      -w1 / 2, y1, z1,
      // front face (slightly offset in +Z for thickness)
      -w0 / 2, y0, z0 + thick,
      w1 / 2, y1, z1 + thick,
      w0 / 2, y0, z0 + thick,
      -w0 / 2, y0, z0 + thick,
      -w1 / 2, y1, z1 + thick,
      w1 / 2, y1, z1 + thick,
    ]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(verts, 3));
    geo.computeVertexNormals();
    return mesh(geo, mat);
  };

  g.add(makePanel(topW, 0, 0, midW, midY, midZ, M.cape));
  g.add(makePanel(midW, midY, midZ, botW, -len, flareZ, M.cape));
  // Gold bottom hem trim
  g.add(makePanel(botW * 0.98, -len + 0.08, flareZ * 0.94, botW * 1.02, -len - 0.01, flareZ - 0.02, M.trim));

  // Top gold clasp bar
  const clasp = box(topW * 1.04, 0.07, 0.07, M.trim);
  clasp.position.set(0, -0.02, 0.01);
  g.add(clasp);

  if (isMantle) {
    // Raised royal collar mantle wings
    const collar = box(topW * 1.12, 0.16, 0.14, M.accent);
    collar.position.set(0, 0.05, 0.03);
    collar.rotation.x = 0.25;
    g.add(collar);
    const collarTrim = box(topW * 1.14, 0.04, 0.15, M.trim);
    collarTrim.position.set(0, 0.13, 0.04);
    collarTrim.rotation.x = 0.25;
    g.add(collarTrim);
  }

  return g;
}

// ---------------------------------------------------------------------------
// 5. Staff — mounted on rightArm so it swings & thrusts forward when casting!
// ---------------------------------------------------------------------------

export interface BuiltStaff {
  group: THREE.Group;
  orb: THREE.Mesh;
  orbMat: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
}

function buildStaff(style: StaffStyle, M: ArmorMats): BuiltStaff {
  const g = new THREE.Group();
  g.name = `staff_${style}`;

  // Shaft held in the right hand, tilted forward slightly
  const shaft = prism(0.052, 0.062, -0.55, 1.05, style === "crystal_spire" ? M.accent : M.wood, 6);
  g.add(shaft);

  // Gold grip collar + head cradle
  g.add(prism(0.082, 0.082, -0.04, 0.08, M.trim, 6));
  g.add(prism(0.095, 0.12, 0.98, 1.12, M.trim, 6));

  let orb: THREE.Mesh;
  if (style === "crystal_spire") {
    // Tall faceted crystal obelisk with side prongs
    orb = mesh(new THREE.OctahedronGeometry(0.18, 0), M.orb);
    orb.scale.set(0.85, 1.5, 0.85);
    orb.position.y = 1.32;
    g.add(orb);
    for (const s of [-1, 1]) {
      const prong = box(0.045, 0.26, 0.045, M.trim);
      prong.position.set(s * 0.15, 1.18, 0);
      prong.rotation.z = s * -0.22;
      g.add(prong);
    }
  } else if (style === "runic_crook") {
    // Hooked crook top cradling a floating orb
    const hook1 = box(0.07, 0.26, 0.07, M.wood);
    hook1.position.set(0.09, 1.18, 0);
    hook1.rotation.z = -0.35;
    g.add(hook1);
    const hook2 = box(0.07, 0.22, 0.07, M.trim);
    hook2.position.set(0.04, 1.36, 0);
    hook2.rotation.z = 0.65;
    g.add(hook2);
    orb = mesh(new THREE.OctahedronGeometry(0.145, 0), M.orb);
    orb.position.set(-0.04, 1.24, 0);
    g.add(orb);
  } else {
    // Classic arcane staff with faceted glowing crystal orb
    orb = mesh(new THREE.OctahedronGeometry(0.175, 0), M.orb);
    orb.position.y = 1.28;
    g.add(orb);
  }

  const light = new THREE.PointLight(M.orb.color.getHex(), 1.2, 5);
  light.position.copy(orb.position);
  g.add(light);

  return { group: g, orb, orbMat: M.orb, light };
}

// ---------------------------------------------------------------------------
// Live Slot Manager for Model A
// ---------------------------------------------------------------------------

export interface ModelAArmorSlots {
  hatGroup: THREE.Group;
  capePivot: THREE.Group;
  leftGloveSlot: THREE.Group;
  rightGloveSlot: THREE.Group;
  leftBootSlot: THREE.Group;
  rightBootSlot: THREE.Group;
  staffSlot: THREE.Group;
  staffOrb: THREE.Mesh;
  staffLight: THREE.PointLight;
}

function clearGroup(g: THREE.Group): void {
  while (g.children.length > 0) {
    g.remove(g.children[0]);
  }
}

export function attachModelASlots(rig: ModelARig): ModelAArmorSlots {
  const hatGroup = new THREE.Group();
  hatGroup.name = "slot_helmet";
  hatGroup.position.copy(rig.anchors.headTop.position); // (0, 1.57, 0)
  rig.root.add(hatGroup);

  const capePivot = new THREE.Group();
  capePivot.name = "slot_capePivot";
  // Top-center back of marshmallow body so rotation.x swings the cape naturally
  capePivot.position.set(0, 1.38, -0.46);
  rig.root.add(capePivot);

  const leftGloveSlot = new THREE.Group();
  leftGloveSlot.name = "slot_leftGlove";
  rig.leftArm.add(leftGloveSlot);

  const rightGloveSlot = new THREE.Group();
  rightGloveSlot.name = "slot_rightGlove";
  rig.rightArm.add(rightGloveSlot);

  const leftBootSlot = new THREE.Group();
  leftBootSlot.name = "slot_leftBoot";
  rig.leftLeg.add(leftBootSlot);

  const rightBootSlot = new THREE.Group();
  rightBootSlot.name = "slot_rightBoot";
  rig.rightLeg.add(rightBootSlot);

  const staffSlot = new THREE.Group();
  staffSlot.name = "slot_staff";
  // Anchored at right hand, angled forward so Model A holds & thrusts the staff cleanly
  staffSlot.position.set(0.05, -0.8, 0.16);
  staffSlot.rotation.set(0.42, 0, -0.06);
  rig.rightArm.add(staffSlot);

  // Placeholder orb/light until applyModelAGear populates the staff
  const dummyOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.01, 0), new THREE.MeshBasicMaterial({ visible: false }));
  const dummyLight = new THREE.PointLight(0x38bdf8, 0, 1);

  return {
    hatGroup,
    capePivot,
    leftGloveSlot,
    rightGloveSlot,
    leftBootSlot,
    rightBootSlot,
    staffSlot,
    staffOrb: dummyOrb,
    staffLight: dummyLight,
  };
}

export function applyModelAGear(slots: ModelAArmorSlots, equipped: Record<GearSlot, GearItem | null>): void {
  clearGroup(slots.hatGroup);
  clearGroup(slots.capePivot);
  clearGroup(slots.leftGloveSlot);
  clearGroup(slots.rightGloveSlot);
  clearGroup(slots.leftBootSlot);
  clearGroup(slots.rightBootSlot);
  clearGroup(slots.staffSlot);

  // 1. Helmet
  const helm = equipped.helmet;
  if (helm) {
    const theme = helm.colorTheme ?? "sapphire";
    const style = (helm.visualStyle as HelmetStyle) ?? "wizard_hat";
    const M = getMats(theme, RARITY_COLORS[helm.rarity].num);
    const built = buildHelmet(style, M);
    built.group.position.y = built.offsetY;
    slots.hatGroup.add(built.group);
  }

  // 2. Cape
  const capeItem = equipped.cape;
  if (capeItem) {
    const theme = capeItem.colorTheme ?? "sapphire";
    const style = (capeItem.visualStyle as CapeStyle) ?? "flowing_cape";
    const M = getMats(theme);
    slots.capePivot.add(buildCape(style, M));
  }

  // 3. Gloves
  const glovesItem = equipped.gloves;
  if (glovesItem) {
    const theme = glovesItem.colorTheme ?? "sapphire";
    const style = (glovesItem.visualStyle as GlovesStyle) ?? "mage_cuffs";
    const M = getMats(theme);
    slots.leftGloveSlot.add(buildGlove(style, M));
    slots.rightGloveSlot.add(buildGlove(style, M));
  }

  // 4. Boots
  const bootsItem = equipped.boots;
  if (bootsItem) {
    const theme = bootsItem.colorTheme ?? "leather";
    const style = (bootsItem.visualStyle as BootsStyle) ?? "leather_boots";
    const M = getMats(theme);
    slots.leftBootSlot.add(buildBoot(style, M));
    slots.rightBootSlot.add(buildBoot(style, M));
  }

  // 5. Staff
  const staffItem = equipped.staff;
  if (staffItem) {
    const theme = staffItem.colorTheme ?? "sapphire";
    const style = (staffItem.visualStyle as StaffStyle) ?? "arcane_staff";
    const orbColor =
      staffItem.rarity === "common"
        ? (COLOR_THEMES[theme]?.orb ?? 0x38bdf8)
        : RARITY_COLORS[staffItem.rarity].num;
    const M = getMats(theme, orbColor);
    const built = buildStaff(style, M);
    slots.staffSlot.add(built.group);
    slots.staffOrb = built.orb;
    slots.staffLight = built.light;
  }
}

/** Distinct emerald & gold Arcane Mage set for AI Co-op Buddy Pip. */
export function createPipGear(): Record<GearSlot, GearItem | null> {
  const mk = (slot: GearSlot, visualStyle: GearItem["visualStyle"]): GearItem => ({
    id: `pip_${slot}`,
    name: `Pip's ${slot}`,
    slot,
    rarity: "common",
    tier: 1,
    baseStatKey: "maxHp",
    baseStatValue: 1,
    perks: [],
    salvageValue: 0,
    visualStyle,
    colorTheme: "emerald",
  });
  return {
    helmet: mk("helmet", "wizard_hat"),
    cape: mk("cape", "flowing_cape"),
    gloves: mk("gloves", "mage_cuffs"),
    boots: mk("boots", "leather_boots"),
    staff: mk("staff", "arcane_staff"),
  };
}
