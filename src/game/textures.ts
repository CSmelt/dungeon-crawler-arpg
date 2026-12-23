import * as THREE from "three";

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

function toNearestTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface DungeonTextures {
  floor: THREE.CanvasTexture;
  wall: THREE.CanvasTexture;
  pillar: THREE.CanvasTexture;
  sarcophagus: THREE.CanvasTexture;
  robe: THREE.CanvasTexture;
  armor: THREE.CanvasTexture;
  bone: THREE.CanvasTexture;
}

export function createDungeonTextures(): DungeonTextures {
  // 1. Stone floor tiles (64x64 pixel-art slate dungeon tiles)
  const [fCanvas, fCtx] = makeCanvas(64);
  const randF = seededRand(1337);
  fCtx.fillStyle = "#181c24";
  fCtx.fillRect(0, 0, 64, 64);

  const tiles = [
    [1, 1, 30, 30],
    [33, 1, 30, 30],
    [1, 33, 30, 30],
    [33, 33, 30, 30],
  ];
  for (const [x, y, w, h] of tiles) {
    const shade = 62 + Math.floor(randF() * 18);
    fCtx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 12})`;
    fCtx.fillRect(x, y, w, h);
    // Top-left bevel highlight
    fCtx.fillStyle = `rgb(${shade + 14}, ${shade + 18}, ${shade + 26})`;
    fCtx.fillRect(x, y, w, 2);
    fCtx.fillRect(x, y, 2, h);
    // Bottom-right shadow
    fCtx.fillStyle = `rgb(${shade - 12}, ${shade - 10}, ${shade - 6})`;
    fCtx.fillRect(x, y + h - 2, w, 2);
    fCtx.fillRect(x + w - 2, y, 2, h);

    // Pixel grain & subtle cracks
    for (let i = 0; i < 42; i++) {
      const px = x + 2 + Math.floor(randF() * (w - 4));
      const py = y + 2 + Math.floor(randF() * (h - 4));
      const delta = randF() > 0.5 ? 8 : -9;
      fCtx.fillStyle = `rgb(${shade + delta}, ${shade + delta + 3}, ${shade + delta + 8})`;
      fCtx.fillRect(px, py, 2, 2);
    }
    if (randF() > 0.4) {
      fCtx.fillStyle = "#161920";
      const cx = x + 6 + Math.floor(randF() * 14);
      const cy = y + 6 + Math.floor(randF() * 14);
      fCtx.fillRect(cx, cy, 4, 1);
      fCtx.fillRect(cx + 3, cy + 1, 3, 1);
      fCtx.fillRect(cx + 5, cy + 2, 2, 2);
    }
  }
  const floor = toNearestTexture(fCanvas, 11, 11);

  // 2. Wall masonry (64x64)
  const [wCanvas, wCtx] = makeCanvas(64);
  const randW = seededRand(4201);
  wCtx.fillStyle = "#13161d";
  wCtx.fillRect(0, 0, 64, 64);
  for (let row = 0; row < 4; row++) {
    const y = row * 16 + 1;
    const offset = row % 2 === 0 ? 0 : 16;
    for (let col = -1; col < 3; col++) {
      const x = col * 32 + offset + 1;
      const shade = 64 + Math.floor(randW() * 18);
      wCtx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 9})`;
      wCtx.fillRect(x, y, 30, 14);
      wCtx.fillStyle = `rgb(${shade + 12}, ${shade + 14}, ${shade + 20})`;
      wCtx.fillRect(x, y, 30, 2);
      wCtx.fillStyle = `rgb(${shade - 12}, ${shade - 10}, ${shade - 6})`;
      wCtx.fillRect(x, y + 12, 30, 2);
      for (let i = 0; i < 12; i++) {
        const px = x + Math.floor(randW() * 28);
        const py = y + 2 + Math.floor(randW() * 10);
        wCtx.fillStyle = randW() > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.18)";
        wCtx.fillRect(px, py, 2, 2);
      }
    }
  }
  const wall = toNearestTexture(wCanvas, 6, 1.5);

  // 3. Pillar carved stone (32x32)
  const [pCanvas, pCtx] = makeCanvas(32);
  const randP = seededRand(9001);
  pCtx.fillStyle = "#454f63";
  pCtx.fillRect(0, 0, 32, 32);
  for (let y = 0; y < 32; y += 8) {
    pCtx.fillStyle = "#191d26";
    pCtx.fillRect(0, y, 32, 1);
    pCtx.fillStyle = "#3f4759";
    pCtx.fillRect(0, y + 1, 32, 1);
  }
  for (let i = 0; i < 55; i++) {
    const px = Math.floor(randP() * 32);
    const py = Math.floor(randP() * 32);
    pCtx.fillStyle = randP() > 0.5 ? "#384052" : "#212631";
    pCtx.fillRect(px, py, 2, 2);
  }
  const pillar = toNearestTexture(pCanvas, 1, 2);

  // 4. Sarcophagus / altar rune stone (32x32)
  const [sCanvas, sCtx] = makeCanvas(32);
  sCtx.fillStyle = "#2f3542";
  sCtx.fillRect(0, 0, 32, 32);
  sCtx.strokeStyle = "#181b22";
  sCtx.lineWidth = 2;
  sCtx.strokeRect(2, 2, 28, 28);
  sCtx.fillStyle = "#485166";
  sCtx.fillRect(5, 5, 22, 22);
  sCtx.fillStyle = "#242a36";
  sCtx.fillRect(14, 7, 4, 18);
  sCtx.fillRect(8, 12, 16, 4);
  const sarcophagus = toNearestTexture(sCanvas, 1, 1);

  // 5. Mage dark-blue robe fabric (32x32)
  const [rCanvas, rCtx] = makeCanvas(32);
  const randR = seededRand(777);
  rCtx.fillStyle = "#234a8c";
  rCtx.fillRect(0, 0, 32, 32);
  for (let i = 0; i < 70; i++) {
    rCtx.fillStyle = randR() > 0.5 ? "#244785" : "#132648";
    rCtx.fillRect(Math.floor(randR() * 32), Math.floor(randR() * 32), 2, 2);
  }
  // Gold trim at bottom
  rCtx.fillStyle = "#d4a13e";
  rCtx.fillRect(0, 27, 32, 3);
  const robe = toNearestTexture(rCanvas, 1, 1);

  // 6. Dark iron armor (32x32)
  const [aCanvas, aCtx] = makeCanvas(32);
  const randA = seededRand(555);
  aCtx.fillStyle = "#454d5e";
  aCtx.fillRect(0, 0, 32, 32);
  for (let i = 0; i < 60; i++) {
    aCtx.fillStyle = randA() > 0.5 ? "#434b5a" : "#1b1f27";
    aCtx.fillRect(Math.floor(randA() * 32), Math.floor(randA() * 32), 2, 2);
  }
  aCtx.fillStyle = "#626d82";
  aCtx.fillRect(0, 0, 32, 2);
  const armor = toNearestTexture(aCanvas, 1, 1);

  // 7. Pale aged bone (16x16)
  const [bCanvas, bCtx] = makeCanvas(16);
  const randB = seededRand(222);
  bCtx.fillStyle = "#dcd4be";
  bCtx.fillRect(0, 0, 16, 16);
  for (let i = 0; i < 28; i++) {
    bCtx.fillStyle = randB() > 0.5 ? "#efe8d6" : "#b8ae96";
    bCtx.fillRect(Math.floor(randB() * 16), Math.floor(randB() * 16), 2, 2);
  }
  const bone = toNearestTexture(bCanvas, 1, 1);

  return { floor, wall, pillar, sarcophagus, robe, armor, bone };
}
