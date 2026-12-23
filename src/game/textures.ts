import * as THREE from "three";

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  return [canvas, ctx];
}

function toPainterlyTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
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

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

export interface DungeonTextures {
  floor: THREE.CanvasTexture;
  wall: THREE.CanvasTexture;
  pillar: THREE.CanvasTexture;
  sarcophagus: THREE.CanvasTexture;
  robe: THREE.CanvasTexture;
  buddyRobe: THREE.CanvasTexture;
  armor: THREE.CanvasTexture;
  bossArmor: THREE.CanvasTexture;
  bone: THREE.CanvasTexture;
  shield: THREE.CanvasTexture;
}

export function createDungeonTextures(): DungeonTextures {
  // 1. Hand-painted Raid Crypt Stone Flagstones (256x256)
  const [fCanvas, fCtx] = makeCanvas(256);
  const randF = seededRand(1337);
  fCtx.fillStyle = "#19181d";
  fCtx.fillRect(0, 0, 256, 256);

  const flagRows = [
    [
      [3, 3, 76, 58],
      [83, 3, 90, 58],
      [177, 3, 76, 58],
    ],
    [
      [3, 66, 118, 60],
      [125, 66, 62, 60],
      [191, 66, 62, 60],
    ],
    [
      [3, 131, 64, 58],
      [71, 131, 108, 58],
      [183, 131, 70, 58],
    ],
    [
      [3, 194, 96, 58],
      [103, 194, 78, 58],
      [185, 194, 68, 58],
    ],
  ];

  for (const row of flagRows) {
    for (const [x, y, w, h] of row) {
      const base = 74 + Math.floor(randF() * 20);
      const warm = Math.floor(randF() * 10);
      const grad = fCtx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, `rgb(${base + 14 + warm}, ${base + 11 + warm}, ${base + 13})`);
      grad.addColorStop(0.5, `rgb(${base + warm}, ${base - 1 + warm}, ${base + 4})`);
      grad.addColorStop(1, `rgb(${base - 16}, ${base - 16}, ${base - 10})`);

      drawRoundedRect(fCtx, x, y, w, h, 7);
      fCtx.fillStyle = grad;
      fCtx.fill();

      // Soft painterly bevel highlight & inner shadow
      fCtx.save();
      drawRoundedRect(fCtx, x, y, w, h, 7);
      fCtx.clip();

      // Subtle painted brush blotches
      for (let i = 0; i < 16; i++) {
        const bx = x + randF() * w;
        const by = y + randF() * h;
        const br = 5 + randF() * 14;
        const lighter = randF() > 0.48;
        fCtx.fillStyle = lighter ? "rgba(255, 240, 215, 0.055)" : "rgba(18, 16, 24, 0.09)";
        fCtx.beginPath();
        fCtx.ellipse(bx, by, br, br * 0.65, randF() * Math.PI, 0, Math.PI * 2);
        fCtx.fill();
      }

      // Top-left rim highlight
      fCtx.strokeStyle = "rgba(218, 206, 192, 0.24)";
      fCtx.lineWidth = 2.5;
      fCtx.beginPath();
      fCtx.moveTo(x + 4, y + h - 6);
      fCtx.lineTo(x + 4, y + 4);
      fCtx.lineTo(x + w - 6, y + 4);
      fCtx.stroke();

      // Bottom-right beveled shadow
      fCtx.strokeStyle = "rgba(14, 13, 20, 0.45)";
      fCtx.lineWidth = 3;
      fCtx.beginPath();
      fCtx.moveTo(x + 6, y + h - 2);
      fCtx.lineTo(x + w - 2, y + h - 2);
      fCtx.lineTo(x + w - 2, y + 6);
      fCtx.stroke();

      // Occasional subtle weathered crack
      if (randF() > 0.45) {
        fCtx.strokeStyle = "rgba(18, 16, 22, 0.55)";
        fCtx.lineWidth = 1.2;
        let cx = x + 10 + randF() * (w - 20);
        let cy = y + 8 + randF() * (h - 16);
        fCtx.beginPath();
        fCtx.moveTo(cx, cy);
        for (let s = 0; s < 3; s++) {
          cx += (randF() - 0.5) * 18;
          cy += (randF() - 0.5) * 14;
          fCtx.lineTo(cx, cy);
        }
        fCtx.stroke();
      }
      fCtx.restore();
    }
  }
  const floor = toPainterlyTexture(fCanvas, 9, 9);

  // 2. Hand-Painted Crypt Stone Wall Masonry (256x256)
  const [wCanvas, wCtx] = makeCanvas(256);
  const randW = seededRand(4201);
  wCtx.fillStyle = "#16151b";
  wCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 6; row++) {
    const rowH = 42;
    const y = row * rowH + 2;
    const offset = row % 2 === 0 ? 0 : 42;
    for (let col = -1; col < 4; col++) {
      const x = col * 84 + offset + 2;
      const bw = 80;
      const bh = rowH - 4;
      const shade = 68 + Math.floor(randW() * 20);
      const warm = Math.floor(randW() * 8);
      const g = wCtx.createLinearGradient(x, y, x, y + bh);
      g.addColorStop(0, `rgb(${shade + 16 + warm}, ${shade + 12 + warm}, ${shade + 14})`);
      g.addColorStop(0.55, `rgb(${shade + warm}, ${shade - 1 + warm}, ${shade + 3})`);
      g.addColorStop(1, `rgb(${shade - 18}, ${shade - 18}, ${shade - 14})`);
      drawRoundedRect(wCtx, x, y, bw, bh, 5);
      wCtx.fillStyle = g;
      wCtx.fill();

      wCtx.strokeStyle = "rgba(225, 210, 190, 0.16)";
      wCtx.lineWidth = 1.5;
      drawRoundedRect(wCtx, x + 1, y + 1, bw - 2, bh - 2, 4);
      wCtx.stroke();

      for (let k = 0; k < 8; k++) {
        wCtx.fillStyle = randW() > 0.5 ? "rgba(255,245,220,0.04)" : "rgba(15,12,20,0.1)";
        wCtx.beginPath();
        wCtx.ellipse(
          x + 8 + randW() * (bw - 16),
          y + 6 + randW() * (bh - 12),
          6 + randW() * 10,
          3 + randW() * 5,
          0,
          0,
          Math.PI * 2
        );
        wCtx.fill();
      }
    }
  }
  const wall = toPainterlyTexture(wCanvas, 5, 1.3);

  // 3. Fluted Carved Stone Column Texture (256x256)
  const [pCanvas, pCtx] = makeCanvas(256);
  const randP = seededRand(8802);
  const pBase = pCtx.createLinearGradient(0, 0, 0, 256);
  pBase.addColorStop(0, "#68646e");
  pBase.addColorStop(0.5, "#55525c");
  pBase.addColorStop(1, "#3b3842");
  pCtx.fillStyle = pBase;
  pCtx.fillRect(0, 0, 256, 256);

  // Soft vertical column flutes
  for (let i = 0; i < 12; i++) {
    const fx = (i / 12) * 256;
    const fw = 256 / 12;
    const fg = pCtx.createLinearGradient(fx, 0, fx + fw, 0);
    fg.addColorStop(0, "rgba(14, 13, 20, 0.36)");
    fg.addColorStop(0.35, "rgba(220, 210, 200, 0.14)");
    fg.addColorStop(0.7, "rgba(255, 245, 230, 0.08)");
    fg.addColorStop(1, "rgba(14, 13, 20, 0.36)");
    pCtx.fillStyle = fg;
    pCtx.fillRect(fx, 0, fw, 256);
  }
  // Horizontal carved stone seams
  for (const hy of [44, 128, 212]) {
    pCtx.fillStyle = "rgba(18, 16, 24, 0.55)";
    pCtx.fillRect(0, hy, 256, 4);
    pCtx.fillStyle = "rgba(225, 215, 200, 0.18)";
    pCtx.fillRect(0, hy + 4, 256, 2);
  }
  for (let i = 0; i < 45; i++) {
    pCtx.fillStyle = randP() > 0.5 ? "rgba(255,245,225,0.04)" : "rgba(16,14,22,0.08)";
    pCtx.beginPath();
    pCtx.arc(randP() * 256, randP() * 256, 4 + randP() * 12, 0, Math.PI * 2);
    pCtx.fill();
  }
  const pillar = toPainterlyTexture(pCanvas, 1, 1);

  // 4. Hand-Painted Sarcophagus Texture (256x256)
  const [sCanvas, sCtx] = makeCanvas(256);
  const sGrad = sCtx.createLinearGradient(0, 0, 256, 256);
  sGrad.addColorStop(0, "#68626e");
  sGrad.addColorStop(0.5, "#514c58");
  sGrad.addColorStop(1, "#38343e");
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 256, 256);
  sCtx.strokeStyle = "rgba(218, 198, 168, 0.28)";
  sCtx.lineWidth = 6;
  drawRoundedRect(sCtx, 16, 16, 224, 224, 10);
  sCtx.stroke();
  sCtx.strokeStyle = "rgba(20, 18, 26, 0.55)";
  sCtx.lineWidth = 4;
  drawRoundedRect(sCtx, 28, 28, 200, 200, 8);
  sCtx.stroke();
  // Carved relief cross emblem
  sCtx.fillStyle = "rgba(190, 175, 155, 0.22)";
  drawRoundedRect(sCtx, 116, 56, 24, 144, 6);
  sCtx.fill();
  drawRoundedRect(sCtx, 74, 96, 108, 24, 6);
  sCtx.fill();
  const sarcophagus = toPainterlyTexture(sCanvas, 1, 1);

  // 5. Painted Royal-Blue Wizard Robe Cloth with Gold Trim (256x256)
  const makeRobeTex = (topCol: string, midCol: string, botCol: string, foldDark: string, foldLight: string) => {
    const [c, ctx] = makeCanvas(256);
    const rg = ctx.createLinearGradient(0, 0, 0, 256);
    rg.addColorStop(0, topCol);
    rg.addColorStop(0.55, midCol);
    rg.addColorStop(1, botCol);
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, 256, 256);

    // Painterly vertical cloth folds
    for (let i = 0; i < 16; i++) {
      const fx = (i / 16) * 256;
      const fg = ctx.createLinearGradient(fx, 0, fx + 16, 0);
      fg.addColorStop(0, foldDark);
      fg.addColorStop(0.45, foldLight);
      fg.addColorStop(1, foldDark);
      ctx.fillStyle = fg;
      ctx.fillRect(fx, 0, 16, 256);
    }

    // Ornate woven gold trim along bottom hem
    const goldGrad = ctx.createLinearGradient(0, 212, 0, 246);
    goldGrad.addColorStop(0, "#b88428");
    goldGrad.addColorStop(0.35, "#f6d365");
    goldGrad.addColorStop(0.65, "#d4a13e");
    goldGrad.addColorStop(1, "#8c5f18");
    ctx.fillStyle = goldGrad;
    ctx.fillRect(0, 216, 256, 22);
    ctx.fillStyle = "#5c3b0c";
    ctx.fillRect(0, 214, 256, 3);
    ctx.fillRect(0, 238, 256, 3);

    // Subtle diamond embroidery on gold band
    ctx.fillStyle = "rgba(255, 248, 200, 0.55)";
    for (let x = 8; x < 256; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x + 8, 221);
      ctx.lineTo(x + 14, 227);
      ctx.lineTo(x + 8, 233);
      ctx.lineTo(x + 2, 227);
      ctx.closePath();
      ctx.fill();
    }

    // Gold collar trim near top
    ctx.fillStyle = goldGrad;
    ctx.fillRect(0, 6, 256, 10);
    return toPainterlyTexture(c, 1, 1);
  };

  const robe = makeRobeTex(
    "#2f63b8",
    "#20498f",
    "#142d5e",
    "rgba(8, 16, 40, 0.28)",
    "rgba(130, 185, 255, 0.16)"
  );
  const buddyRobe = makeRobeTex(
    "#18a974",
    "#107c55",
    "#0a4f38",
    "rgba(4, 30, 20, 0.28)",
    "rgba(140, 255, 205, 0.16)"
  );

  // 6. Painted Dark-Iron Undead Armor (256x256)
  const makeArmorTex = (c0: string, c1: string, c2: string, trim: string) => {
    const [c, ctx] = makeCanvas(256);
    const rand = seededRand(c0.charCodeAt(1) * 991);
    const ag = ctx.createLinearGradient(0, 0, 256, 256);
    ag.addColorStop(0, c0);
    ag.addColorStop(0.5, c1);
    ag.addColorStop(1, c2);
    ctx.fillStyle = ag;
    ctx.fillRect(0, 0, 256, 256);

    // Painted plate seams & bevel highlights
    for (const py of [64, 140, 210]) {
      ctx.fillStyle = "rgba(10, 8, 16, 0.55)";
      ctx.fillRect(0, py, 256, 4);
      ctx.fillStyle = "rgba(220, 225, 255, 0.18)";
      ctx.fillRect(0, py + 4, 256, 3);
    }
    // Trim accents & rivets
    ctx.fillStyle = trim;
    ctx.fillRect(0, 0, 256, 12);
    ctx.fillRect(0, 244, 256, 12);
    for (let x = 16; x < 256; x += 32) {
      for (const y of [28, 86, 164]) {
        ctx.fillStyle = "rgba(230, 235, 255, 0.35)";
        ctx.beginPath();
        ctx.arc(x, y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Subtle painterly scratches
    ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 18; i++) {
      const sx = rand() * 256;
      const sy = rand() * 256;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rand() - 0.5) * 28, sy + (rand() - 0.5) * 16);
      ctx.stroke();
    }
    return toPainterlyTexture(c, 1, 1);
  };

  const armor = makeArmorTex("#555d72", "#3a4052", "#232734", "#6b4c8a");
  const bossArmor = makeArmorTex("#7e4aa8", "#512a78", "#2b1644", "#c084fc");

  // 7. Painted Warm Ivory Bone (128x128)
  const [bCanvas, bCtx] = makeCanvas(128);
  const bg = bCtx.createRadialGradient(54, 48, 8, 64, 64, 72);
  bg.addColorStop(0, "#f5ecd8");
  bg.addColorStop(0.65, "#dfd2b4");
  bg.addColorStop(1, "#b8a684");
  bCtx.fillStyle = bg;
  bCtx.fillRect(0, 0, 128, 128);
  const bone = toPainterlyTexture(bCanvas, 1, 1);

  // 8. Hand-Painted Round Undead Skull Shield (256x256)
  const [shCanvas, shCtx] = makeCanvas(256);
  const cx = 128;
  const cy = 128;
  // Dark iron shield face
  const shGrad = shCtx.createRadialGradient(cx - 24, cy - 28, 16, cx, cy, 124);
  shGrad.addColorStop(0, "#5b6276");
  shGrad.addColorStop(0.65, "#363b4b");
  shGrad.addColorStop(1, "#1e202b");
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 256, 256);

  // Bronze/iron outer rim & rivets
  shCtx.strokeStyle = "#9c7c48";
  shCtx.lineWidth = 18;
  shCtx.beginPath();
  shCtx.arc(cx, cy, 114, 0, Math.PI * 2);
  shCtx.stroke();
  shCtx.strokeStyle = "#d9b46c";
  shCtx.lineWidth = 4;
  shCtx.beginPath();
  shCtx.arc(cx, cy, 104, 0, Math.PI * 2);
  shCtx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    shCtx.fillStyle = "#e8cf96";
    shCtx.beginPath();
    shCtx.arc(cx + Math.cos(a) * 114, cy + Math.sin(a) * 114, 5, 0, Math.PI * 2);
    shCtx.fill();
  }

  // Painted stylized ivory skull emblem in center
  shCtx.fillStyle = "#e7dcc2";
  shCtx.beginPath();
  shCtx.ellipse(cx, cy - 10, 44, 40, 0, 0, Math.PI * 2);
  shCtx.fill();
  // Cheekbones & jaw
  drawRoundedRect(shCtx, cx - 26, cy + 16, 52, 30, 8);
  shCtx.fill();
  // Dark eye sockets
  shCtx.fillStyle = "#1a1824";
  shCtx.beginPath();
  shCtx.ellipse(cx - 17, cy - 6, 12, 14, -0.12, 0, Math.PI * 2);
  shCtx.ellipse(cx + 17, cy - 6, 12, 14, 0.12, 0, Math.PI * 2);
  shCtx.fill();
  // Nasal cavity
  shCtx.beginPath();
  shCtx.moveTo(cx, cy + 6);
  shCtx.lineTo(cx - 7, cy + 20);
  shCtx.lineTo(cx + 7, cy + 20);
  shCtx.closePath();
  shCtx.fill();
  // Teeth lines
  shCtx.strokeStyle = "#262332";
  shCtx.lineWidth = 3;
  for (const tx of [-14, -5, 5, 14]) {
    shCtx.beginPath();
    shCtx.moveTo(cx + tx, cy + 28);
    shCtx.lineTo(cx + tx, cy + 44);
    shCtx.stroke();
  }
  const shield = toPainterlyTexture(shCanvas, 1, 1);

  return { floor, wall, pillar, sarcophagus, robe, buddyRobe, armor, bossArmor, bone, shield };
}
