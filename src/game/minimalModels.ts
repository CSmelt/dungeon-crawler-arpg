import * as THREE from "three";

/**
 * Two minimalist "friend-slop" low-poly faceted character models,
 * matching FidelisPatriot's Blender designs.
 *
 * Model A — Marshmallow Guy: faceted marshmallow head-body, 2 vertical black
 *   rectangle eyes, 2 long dangling outer ARMS (white blocky hands) and 2 inner LEGS
 *   underneath the belly (white blocky boots).
 * Model B — Minimalist Humanoid: faceted block head, 2 eyes, dark neck, faceted torso,
 *   2-segment arms with thumb-free white block hands, 2-segment legs with flat white shoes.
 */

export const MIN_WHITE = 0xe6e8ec;
export const MIN_CHARCOAL = 0x222429;
export const MIN_LIMB = 0x1b1d22;
export const MIN_EYE = 0x111317;

function mat(color: number, roughness = 0.72): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.0, flatShading: true });
}

export interface MinimalPalette {
  white: THREE.MeshStandardMaterial;
  limb: THREE.MeshStandardMaterial;
  charcoal: THREE.MeshStandardMaterial;
  eye: THREE.MeshStandardMaterial;
}

export function makeMinimalPalette(): MinimalPalette {
  return { white: mat(MIN_WHITE), limb: mat(MIN_LIMB, 0.68), charcoal: mat(MIN_CHARCOAL, 0.68), eye: mat(MIN_EYE, 0.5) };
}

/** 8-sided lathe rotated so flat faces point squarely front/back/left/right. */
function octLathe(profile: [number, number][], segments = 8): THREE.BufferGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, segments);
  g.rotateY(Math.PI / segments);
  return g;
}

/** Distance from center to a flat face of an n-gon lathe of radius r. */
function apothem(r: number, segments = 8): number {
  return r * Math.cos(Math.PI / segments);
}

function mesh(geo: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh {
  const o = new THREE.Mesh(geo, m);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
}

/** Faceted n-gon prism column from y0 (bottom) to y1 (top), radius rBottom -> rTop. */
function column(rBottom: number, rTop: number, y0: number, y1: number, m: THREE.Material, segments = 8): THREE.Mesh {
  const g = new THREE.CylinderGeometry(rTop, rBottom, y1 - y0, segments);
  g.rotateY(Math.PI / segments);
  const o = mesh(g, m);
  o.position.y = (y0 + y1) / 2;
  return o;
}

/**
 * Two flat deep-black vertical rectangle eyes flush on the front face.
 * `tilt` leans the plates back to follow a front face that slopes inward toward the top
 * (radians; positive = top edge leans backward).
 */
function eyePair(w: number, h: number, spacing: number, z: number, y: number, m: THREE.Material, tilt = 0): THREE.Group {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.012), m);
    e.position.set((s * spacing) / 2, y, z);
    e.rotation.x = tilt;
    g.add(e);
  }
  return g;
}

/** Front-face surface: returns [z of face at local y, slope dz/dy] for an x/z-scaled oct lathe profile. */
function frontFaceAt(profile: [number, number][], y: number, scaleZ: number, segments = 8): [number, number] {
  for (let i = 0; i < profile.length - 1; i++) {
    const [r0, y0] = profile[i];
    const [r1, y1] = profile[i + 1];
    if (y >= Math.min(y0, y1) && y <= Math.max(y0, y1) && y1 !== y0) {
      const t = (y - y0) / (y1 - y0);
      const r = r0 + (r1 - r0) * t;
      const slope = ((r1 - r0) / (y1 - y0)) * Math.cos(Math.PI / segments) * scaleZ;
      return [apothem(r, segments) * scaleZ, slope];
    }
  }
  return [0, 0];
}

// ---------------------------------------------------------------------------
// Model A — Marshmallow Guy (2 arms + 2 legs)
// ---------------------------------------------------------------------------

export interface ModelARig {
  root: THREE.Group;
  body: THREE.Group;
  eyeGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  anchors: { headTop: THREE.Object3D; rightHand: THREE.Object3D; leftHand: THREE.Object3D };
  height: number;
}

export function createModelAFourLegged(palette: MinimalPalette = makeMinimalPalette()): ModelARig {
  const root = new THREE.Group();
  root.name = "ModelA_MarshmallowGuy";
  const P = palette;

  // Marshmallow head-body: narrower flat top, widens down to proud ridge ~2/3 down,
  // bevels inward underneath to a flat belly.
  const bodyY0 = 0.58; // belly bottom (slightly longer leg clearance)
  const body = new THREE.Group();
  body.name = "body";
  const bodyMesh = mesh(
    octLathe([
      [0.0, 0.0],
      [0.34, 0.0], // flat belly
      [0.48, 0.11],
      [0.58, 0.3], // proud horizontal ridge
      [0.565, 0.58],
      [0.53, 0.8],
      [0.48, 0.93], // top edge bevel
      [0.43, 0.99],
      [0.0, 0.99], // shorter flat top crown
    ]),
    P.white
  );
  const bodySX = 1.04;
  const bodySZ = 0.9;
  bodyMesh.scale.set(bodySX, 1, bodySZ);
  body.add(bodyMesh);
  body.position.y = bodyY0;
  root.add(body);

  // Two flat black vertical rectangle eyes on the upper-middle front face
  let eyeGroup!: THREE.Group;
  {
    const profile: [number, number][] = [
      [0.0, 0.0], [0.34, 0.0], [0.48, 0.11], [0.58, 0.3], [0.565, 0.58], [0.53, 0.8], [0.48, 0.93], [0.43, 0.99], [0.0, 0.99],
    ];
    const eyeY = 0.72;
    const [fz, slope] = frontFaceAt(profile, eyeY, bodySZ);
    // Keep the pair centered & comfortably inside the narrower front face
    eyeGroup = eyePair(0.09, 0.23, 0.28, fz + 0.003, eyeY, P.eye, Math.atan(slope));
    body.add(eyeGroup);
  }

  // ---- Two outer long dangling ARMS on the lower-side bevels ----
  const armLen = 0.92; // shoulder pivot height (0.92) down to the floor
  const handH = 0.2;
  const makeArm = (side: number) => {
    const arm = new THREE.Group();
    arm.name = side < 0 ? "leftArm" : "rightArm";
    arm.position.set(side * 0.55, 0.94, 0);
    // Slightly tapered at the top, tucking into the side bevel
    const upper = column(0.11, 0.085, -(armLen - handH), 0.04, P.limb, 6);
    arm.add(upper);
    const hand = column(0.165, 0.155, -armLen, -(armLen - handH) + 0.01, P.white, 6);
    hand.scale.set(1, 1, 1.1);
    arm.add(hand);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  root.add(leftArm, rightArm);

  // ---- Two inner LEGS underneath the belly ----
  const bootH = 0.17;
  const makeLeg = (side: number) => {
    const leg = new THREE.Group();
    leg.name = side < 0 ? "leftLeg" : "rightLeg";
    leg.position.set(side * 0.19, bodyY0 + 0.04, 0);
    const top = bodyY0 + 0.04;
    leg.add(column(0.105, 0.11, -(top - bootH), 0, P.limb, 6));
    const boot = column(0.185, 0.17, -top, -(top - bootH), P.white, 8);
    boot.scale.set(1, 1, 1.25);
    boot.position.z = 0.03;
    leg.add(boot);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  root.add(leftLeg, rightLeg);

  const headTop = new THREE.Object3D();
  headTop.name = "anchor_headTop";
  headTop.position.set(0, bodyY0 + 0.99, 0);
  root.add(headTop);

  const mkHandAnchor = (arm: THREE.Group, name: string) => {
    const a = new THREE.Object3D();
    a.name = name;
    a.position.set(0, -armLen + handH * 0.5, 0.12);
    arm.add(a);
    return a;
  };
  const anchors = {
    headTop,
    rightHand: mkHandAnchor(rightArm, "anchor_rightHand"),
    leftHand: mkHandAnchor(leftArm, "anchor_leftHand"),
  };

  return { root, body, eyeGroup, leftArm, rightArm, leftLeg, rightLeg, anchors, height: bodyY0 + 0.99 };
}

/** Alias with the corrected naming (2 arms + 2 legs). */
export const createModelAMarshmallowGuy = createModelAFourLegged;

// ---------------------------------------------------------------------------
// Model B — Minimalist Humanoid
// ---------------------------------------------------------------------------

export interface ModelBRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  anchors: { headTop: THREE.Object3D; rightHand: THREE.Object3D; leftHand: THREE.Object3D; back: THREE.Object3D };
  height: number;
}

export function createModelBHumanoid(palette: MinimalPalette = makeMinimalPalette()): ModelBRig {
  const root = new THREE.Group();
  root.name = "ModelB_MinimalistHumanoid";
  const P = palette;

  const shoeH = 0.14;
  const legLen = 0.66; // hip to floor
  const hipY = legLen;

  const hips = new THREE.Group();
  hips.name = "hips";
  hips.position.y = hipY;
  root.add(hips);

  // ---- Legs: thigh + knee gap + shin + flat shoe ----
  const makeLeg = (side: number) => {
    const leg = new THREE.Group();
    leg.name = side < 0 ? "leftLeg" : "rightLeg";
    leg.position.set(side * 0.17, 0, 0);
    const knee = -(legLen - shoeH) * 0.5;
    const gap = 0.035;
    leg.add(column(0.1, 0.115, knee + gap / 2, 0.06, P.limb, 8));
    leg.add(column(0.09, 0.1, -(legLen - shoeH), knee - gap / 2, P.limb, 8));
    const shoe = mesh(
      octLathe([
        [0.0, 0],
        [0.15, 0],
        [0.15, 0.09],
        [0.12, shoeH],
        [0.0, shoeH],
      ]),
      P.white
    );
    shoe.scale.set(1.0, 1, 1.45);
    shoe.position.set(0, -legLen, 0.07);
    leg.add(shoe);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  hips.add(leftLeg, rightLeg);

  // ---- Torso ----
  const torso = new THREE.Group();
  torso.name = "torso";
  torso.position.y = -0.02;
  const torsoMesh = mesh(
    octLathe([
      [0.0, 0.0],
      [0.3, 0.0], // flat waist
      [0.34, 0.08],
      [0.38, 0.3],
      [0.41, 0.56],
      [0.42, 0.66], // broad shoulders
      [0.37, 0.72], // crisp top-edge bevel
      [0.0, 0.73],
    ]),
    P.white
  );
  torsoMesh.scale.set(1.07, 1, 0.75);
  torso.add(torsoMesh);
  hips.add(torso);

  // ---- Neck ----
  const neck = column(0.13, 0.13, 0.68, 0.86, P.charcoal, 8);
  neck.scale.set(1, 1, 0.9);
  torso.add(neck);

  // ---- Head ----
  const head = new THREE.Group();
  head.name = "head";
  head.position.y = 0.84;
  const headMesh = mesh(
    octLathe([
      [0.0, 0.0],
      [0.24, 0.0], // flat chin
      [0.33, 0.08],
      [0.38, 0.2], // lower cheeks bevel in
      [0.38, 0.5], // vertical upper sides
      [0.36, 0.58],
      [0.32, 0.62], // top bevel
      [0.0, 0.63], // flat top
    ]),
    P.white
  );
  headMesh.scale.set(1.05, 1, 0.92);
  head.add(headMesh);
  head.add(eyePair(0.08, 0.2, 0.25, apothem(0.38) * 0.92 + 0.003, 0.34, P.eye));
  torso.add(head);

  // ---- Arms: upper arm + joint gap + forearm + block mitten hand ----
  const makeArm = (side: number) => {
    const arm = new THREE.Group();
    arm.name = side < 0 ? "leftArm" : "rightArm";
    arm.position.set(side * 0.5, 0.62, 0);
    const gap = 0.03;
    arm.add(column(0.085, 0.07, -0.3, 0.02, P.limb, 8));
    arm.add(column(0.078, 0.085, -0.58, -0.3 - gap, P.limb, 8));
    const hand = mesh(
      octLathe([
        [0.0, 0],
        [0.1, 0],
        [0.12, 0.04],
        [0.12, 0.17],
        [0.1, 0.21],
        [0.0, 0.21],
      ]),
      P.white
    );
    hand.scale.set(1, 1, 0.85);
    hand.position.y = -0.8;
    arm.add(hand);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  const headTop = new THREE.Object3D();
  headTop.name = "anchor_headTop";
  headTop.position.set(0, 0.63, 0);
  head.add(headTop);
  const back = new THREE.Object3D();
  back.name = "anchor_back";
  back.position.set(0, 0.4, -0.3);
  torso.add(back);
  const mkHand = (arm: THREE.Group, name: string) => {
    const a = new THREE.Object3D();
    a.name = name;
    a.position.set(0, -0.7, 0.1);
    arm.add(a);
    return a;
  };

  return {
    root,
    hips,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    anchors: { headTop, rightHand: mkHand(rightArm, "anchor_rightHand"), leftHand: mkHand(leftArm, "anchor_leftHand"), back },
    height: hipY + 0.84 + 0.63,
  };
}
