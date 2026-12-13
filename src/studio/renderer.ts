import {
  AHMET_PALTOSUZ,
  AVCI_YARALI_SAPKASIZ,
  CHARS,
  DEFAULT_COVER,
  INK,
  LOGICAL_H,
  LOGICAL_W,
  PAL,
  SUBTITLE_CUES,
} from './data';
import type { CharConfig, CoverConfig, RenderOptions, SetKey, ShotDef, SubtitleCue } from './types';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function easeOutBack(t: number): number {
  const c = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

export function makeOffscreen(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

const OVER_X = 280;
const OVER_Y = 260;
const setCache = new Map<SetKey, HTMLCanvasElement>();
let paperGrainCanvas: HTMLCanvasElement | null = null;
let vignetteCanvas: HTMLCanvasElement | null = null;

function getPaperGrain(): HTMLCanvasElement {
  if (paperGrainCanvas) return paperGrainCanvas;
  const c = makeOffscreen(360, 360);
  const g = c.getContext('2d')!;
  const rnd = mulberry32(7331);
  for (let i = 0; i < 3200; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(4,6,14,0.08)' : 'rgba(210,225,245,0.03)';
    g.fillRect(rnd() * 360, rnd() * 360, 2, 2);
  }
  paperGrainCanvas = c;
  return c;
}

function getVignette(): HTMLCanvasElement {
  if (vignetteCanvas) return vignetteCanvas;
  const c = makeOffscreen(LOGICAL_W, LOGICAL_H);
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(
    LOGICAL_W * 0.5,
    LOGICAL_H * 0.44,
    220,
    LOGICAL_W * 0.5,
    LOGICAL_H * 0.5,
    1120
  );
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.6, 'rgba(3,5,12,0.42)');
  grad.addColorStop(1, 'rgba(2,3,8,0.88)');
  g.fillStyle = grad;
  g.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  vignetteCanvas = c;
  return c;
}

function drawPanelRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  lw = 2.5,
  stroke = 'rgba(8,10,16,0.9)'
) {
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  g.strokeStyle = stroke;
  g.lineWidth = lw;
  g.lineJoin = 'round';
  g.strokeRect(x, y, w, h);
}

function drawPineTree(
  g: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  h: number,
  col: string,
  withSnow = true
) {
  g.save();
  // Ground shadow
  g.fillStyle = 'rgba(4,7,14,0.38)';
  g.beginPath();
  g.ellipse(x + h * 0.08, baseY + 3, h * 0.28, h * 0.075, 0.08, 0, Math.PI * 2);
  g.fill();

  // Dark weathered pine trunk visible at base
  g.fillStyle = '#18120F';
  g.fillRect(x - h * 0.032, baseY - h * 0.24, h * 0.064, h * 0.26);

  // 6 organic asymmetric needle bough tiers (realistic spruce/pine silhouette, not rigid cones)
  const tiers = 6;
  for (let i = 0; i < tiers; i++) {
    const prog = i / (tiers - 1);
    const ty = baseY - h * (0.14 + prog * 0.72);
    const tw = h * (0.34 * (1 - prog * 0.72));
    const th = h * (0.24 - prog * 0.08);
    const sway = Math.sin(x * 0.13 + i * 2.1) * (h * 0.025);

    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x + sway * 0.4, ty - th);
    g.lineTo(x + tw * 0.56, ty - th * 0.34);
    g.lineTo(x + tw + sway, ty);
    g.lineTo(x + tw * 0.62, ty - th * 0.08);
    g.lineTo(x + tw * 0.28, ty + th * 0.06);
    g.lineTo(x, ty - th * 0.06);
    g.lineTo(x - tw * 0.32, ty + th * 0.05);
    g.lineTo(x - tw * 0.68, ty - th * 0.08);
    g.lineTo(x - tw + sway, ty + 2);
    g.lineTo(x - tw * 0.52, ty - th * 0.36);
    g.closePath();
    g.fill();

    // Cold deep needle highlight on left/upper bough edge + perched snow crust
    g.fillStyle = 'rgba(28,48,66,0.36)';
    g.beginPath();
    g.moveTo(x + sway * 0.4, ty - th);
    g.lineTo(x - tw * 0.52, ty - th * 0.36);
    g.lineTo(x - tw * 0.12, ty - th * 0.22);
    g.closePath();
    g.fill();

    if (withSnow && i >= 1 && (i + Math.round(x)) % 2 === 0) {
      g.fillStyle = 'rgba(176,198,224,0.44)';
      g.beginPath();
      g.moveTo(x + sway * 0.4, ty - th);
      g.lineTo(x + tw * 0.44, ty - th * 0.42);
      g.quadraticCurveTo(x, ty - th * 0.48, x - tw * 0.46, ty - th * 0.4);
      g.closePath();
      g.fill();
    }
  }
  g.restore();
}

function drawSnowyMountains(g: CanvasRenderingContext2D, W: number, baseY: number, rnd: () => number) {
  g.fillStyle = '#0B1122';
  g.beginPath();
  g.moveTo(0, baseY);
  let px = 0;
  const ridgePts: Array<[number, number]> = [];
  while (px < W) {
    const peakW = 260 + rnd() * 220;
    const peakH = 290 + rnd() * 270;
    const peakX = px + peakW * 0.5;
    const peakY = baseY - peakH;
    ridgePts.push([peakX, peakY]);
    g.lineTo(peakX, peakY);
    g.lineTo(px + peakW, baseY - 36);
    px += peakW * 0.82;
  }
  g.lineTo(W, baseY + 240);
  g.lineTo(0, baseY + 240);
  g.closePath();
  g.fill();

  g.fillStyle = 'rgba(165,195,235,0.12)';
  for (const [rx, ry] of ridgePts) {
    g.beginPath();
    g.moveTo(rx, ry);
    g.lineTo(rx + 68, ry + 90);
    g.lineTo(rx - 14, ry + 75);
    g.closePath();
    g.fill();
  }
}

function drawWindowFrost(g: CanvasRenderingContext2D, wx: number, wy: number, ww: number, wh: number) {
  g.save();
  g.strokeStyle = 'rgba(205,228,255,0.28)';
  g.lineWidth = 2;
  const corners: Array<[number, number, number, number]> = [
    [wx, wy, 1, 1],
    [wx + ww, wy, -1, 1],
    [wx, wy + wh, 1, -1],
    [wx + ww, wy + wh, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + dx * (26 + i * 16), cy + dy * (54 - i * 11));
      g.stroke();
    }
  }
  // Delicate cobweb silk webs (radial spokes + concentric silk threads) in upper window corners
  g.strokeStyle = 'rgba(225,236,250,0.38)';
  g.lineWidth = 1.5;
  for (const [cx, dx] of [
    [wx + 2, 1],
    [wx + ww - 2, -1],
  ] as const) {
    for (let s = 0; s <= 4; s++) {
      const ang = (s / 4) * (Math.PI * 0.5);
      const ax = cx + dx * Math.cos(ang) * 76;
      const ay = wy + 2 + Math.sin(ang) * 76;
      g.beginPath();
      g.moveTo(cx, wy + 2);
      g.lineTo(ax, ay);
      g.stroke();
    }
    for (const r of [20, 38, 56, 72]) {
      g.beginPath();
      g.arc(cx, wy + 2, r, dx > 0 ? 0 : Math.PI * 0.5, dx > 0 ? Math.PI * 0.5 : Math.PI);
      g.stroke();
    }
  }
  g.restore();
}

function drawVillageHouse(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  opts?: { litWindow?: boolean; openDoor?: boolean }
) {
  const litWindow = opts?.litWindow ?? false;
  const openDoor = opts?.openDoor ?? false;

  g.save();
  g.translate(x, y);
  g.scale(scale, scale);

  // Cold stone/brick chimney with unmelted snow cap (ALWAYS zero smoke!)
  drawPanelRect(g, 76, -340, 56, 190, '#362A26', 3);
  g.fillStyle = '#D6E4F5';
  g.beginPath();
  g.ellipse(104, -342, 42, 18, 0, 0, Math.PI * 2);
  g.fill();

  // House timber walls & pitched roof matching Bölüm 1/2 'durbun_pov'
  drawPanelRect(g, -220, -190, 440, 260, '#261B15', 4);
  g.fillStyle = '#18110E';
  g.beginPath();
  g.moveTo(-250, -185);
  g.lineTo(-40, -295);
  g.lineTo(30, -235);
  g.lineTo(245, -185);
  g.closePath();
  g.fill();
  g.fillStyle = '#C4D7EC';
  g.beginPath();
  g.moveTo(-245, -188);
  g.lineTo(-40, -295);
  g.lineTo(30, -235);
  g.lineTo(235, -188);
  g.lineTo(215, -168);
  g.lineTo(30, -214);
  g.lineTo(-40, -270);
  g.lineTo(-225, -168);
  g.closePath();
  g.fill();

  // Left 4-pane window (warm lit yellow or dead cold pitch-dark)
  if (litWindow) {
    const wg = g.createRadialGradient(-40, -65, 10, -40, -65, 250);
    wg.addColorStop(0, 'rgba(255,205,78,0.92)');
    wg.addColorStop(1, 'rgba(255,205,78,0)');
    g.fillStyle = wg;
    g.fillRect(-280, -300, 480, 480);
  }
  drawPanelRect(g, -100, -125, 120, 120, litWindow ? '#F5C442' : '#060A14', 4);
  g.strokeStyle = '#1C1410';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(-40, -125);
  g.lineTo(-40, -5);
  g.moveTo(-100, -65);
  g.lineTo(20, -65);
  g.stroke();

  if (openDoor) {
    // Wide-open door spilling bright golden light onto the snow
    const doorSpill = g.createLinearGradient(102, 70, 102, 420);
    doorSpill.addColorStop(0, 'rgba(255,222,120,0.68)');
    doorSpill.addColorStop(1, 'rgba(255,222,120,0)');
    g.fillStyle = doorSpill;
    g.beginPath();
    g.moveTo(54, 70);
    g.lineTo(150, 70);
    g.lineTo(232, 420);
    g.lineTo(-18, 420);
    g.closePath();
    g.fill();

    drawPanelRect(g, 54, -98, 96, 168, '#FFE48A', 4);
    g.fillStyle = '#2B1D15';
    g.strokeStyle = INK;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(150, -98);
    g.lineTo(216, -114);
    g.lineTo(216, 86);
    g.lineTo(150, 70);
    g.closePath();
    g.fill();
    g.stroke();
  } else {
    // Shut dark wooden door
    drawPanelRect(g, 54, -98, 96, 168, '#1A120E', 4);
  }
  g.restore();
}

function drawAerialCabin(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  opts?: {
    isWatchCabin?: boolean;
    tilt?: number;
    openDoor?: boolean;
    condition?: 'intact' | 'ruined' | 'burnt';
    aspectX?: number;
  }
) {
  const isWatch = opts?.isWatchCabin ?? false;
  const tilt = opts?.tilt ?? 0;
  const openDoor = opts?.openDoor ?? false;
  const condition = opts?.condition ?? 'intact';
  const ax = opts?.aspectX ?? 1.0;

  g.save();
  g.translate(x, y);
  g.scale(scale * ax, scale);
  g.rotate(tilt);

  if (condition === 'burnt') {
    // Blackened scorch & melted ash ring on snow around burnt cabin
    g.fillStyle = 'rgba(8,9,13,0.68)';
    g.beginPath();
    g.ellipse(8, 12, 148, 72, 0.1, 0, Math.PI * 2);
    g.fill();
  } else {
    g.fillStyle = 'rgba(6,10,20,0.44)';
    g.beginPath();
    g.ellipse(16, 26, 128, 56, 0.08, 0, Math.PI * 2);
    g.fill();
  }

  if (isWatch) {
    const spill = g.createRadialGradient(-8, 34, 8, -8, 42, 165);
    spill.addColorStop(0, 'rgba(255,198,92,0.58)');
    spill.addColorStop(0.55, 'rgba(255,136,42,0.18)');
    spill.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = spill;
    g.fillRect(-175, -100, 350, 260);
  }

  const wallCol =
    condition === 'burnt' ? '#0C0B0D' : condition === 'ruined' ? '#19130F' : isWatch ? '#2E2017' : '#211813';
  const sideCol =
    condition === 'burnt' ? '#070709' : condition === 'ruined' ? '#110D0A' : isWatch ? '#211610' : '#140F0C';

  // Front & right-side walls
  drawPanelRect(g, -92, -16, 152, 66, wallCol, 3);
  g.fillStyle = sideCol;
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(60, -16);
  g.lineTo(108, -36);
  g.lineTo(108, 28);
  g.lineTo(60, 50);
  g.closePath();
  g.fill();
  g.stroke();

  if (condition === 'ruined') {
    // Fallen broken wall plank debris in the snow
    drawPanelRect(g, -112, 34, 42, 14, '#1C140F', 2);
    drawPanelRect(g, 58, 44, 38, 12, '#17110D', 2);
  }

  // Window
  drawPanelRect(
    g,
    -68,
    4,
    38,
    26,
    isWatch ? '#F5C249' : condition === 'burnt' ? '#040406' : '#050811',
    2.5
  );
  if (!isWatch && condition === 'intact') {
    g.strokeStyle = 'rgba(155,185,220,0.18)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(-49, 4);
    g.lineTo(-49, 30);
    g.moveTo(-68, 17);
    g.lineTo(-30, 17);
    g.stroke();
  }

  // Doorway
  drawPanelRect(g, 8, 2, 30, 48, isWatch ? '#5E3818' : openDoor || condition !== 'intact' ? '#020307' : '#120D0A', 2.5);

  if (condition === 'burnt') {
    // Charred skeletal blackened roof beams & ash patches (no clean snow roof!)
    g.fillStyle = '#0D0C0E';
    g.strokeStyle = '#040406';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-104, -22);
    g.lineTo(-48, -74);
    g.lineTo(104, -90);
    g.lineTo(66, -12);
    g.closePath();
    g.fill();
    g.stroke();
    // Exposed charred ribs revealing burnt black interior void
    g.fillStyle = '#030305';
    g.fillRect(-52, -62, 108, 42);
    g.strokeStyle = '#1C191A';
    g.lineWidth = 4;
    for (let bx = -44; bx <= 54; bx += 22) {
      g.beginPath();
      g.moveTo(bx, -68);
      g.lineTo(bx - 12, -16);
      g.stroke();
    }
    // Charred broken chimney stump
    drawPanelRect(g, 26, -88, 22, 24, '#141214', 2.5);
  } else if (condition === 'ruined') {
    // Half-collapsed caved roof with crooked rafters & uneven drifted snow
    g.fillStyle = '#7B93AF';
    g.strokeStyle = INK;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-104, -22);
    g.lineTo(-46, -70);
    g.lineTo(100, -82);
    g.lineTo(116, -32);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#859CB8';
    g.beginPath();
    g.moveTo(-104, -22);
    g.lineTo(-46, -70);
    g.lineTo(100, -82);
    g.lineTo(62, -14);
    g.closePath();
    g.fill();
    g.stroke();
    // Large jagged collapsed cave-in hole with broken roof beams
    g.fillStyle = '#04060C';
    g.beginPath();
    g.moveTo(-30, -58);
    g.lineTo(54, -68);
    g.lineTo(44, -24);
    g.lineTo(-18, -20);
    g.closePath();
    g.fill();
    g.strokeStyle = '#2B1F17';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-16, -62);
    g.lineTo(8, -22);
    g.moveTo(22, -66);
    g.lineTo(36, -24);
    g.stroke();
    // Broken short chimney
    drawPanelRect(g, 24, -92, 22, 22, '#2B2321', 2.5);
  } else {
    // Intact pitched snow-buried roof
    g.fillStyle = '#8EA6C2';
    g.strokeStyle = INK;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-104, -22);
    g.lineTo(-48, -76);
    g.lineTo(104, -92);
    g.lineTo(122, -36);
    g.closePath();
    g.fill();
    g.stroke();

    g.fillStyle = isWatch ? '#A7BDD6' : '#96AEC9';
    g.beginPath();
    g.moveTo(-104, -22);
    g.lineTo(-48, -76);
    g.lineTo(104, -92);
    g.lineTo(66, -12);
    g.closePath();
    g.fill();
    g.stroke();

    drawPanelRect(g, 24, -108, 24, 34, isWatch ? '#463731' : '#312826', 2.5);
    if (!isWatch) {
      g.fillStyle = '#CFE0F2';
      g.beginPath();
      g.ellipse(36, -109, 17, 7, 0, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillStyle = '#191412';
      g.fillRect(27, -110, 18, 5);
    }
  }

  g.restore();
}

function buildSetCanvas(key: SetKey): HTMLCanvasElement {
  const cached = setCache.get(key);
  if (cached) return cached;

  const W = LOGICAL_W + OVER_X * 2;
  const H = LOGICAL_H + OVER_Y * 2;
  const c = makeOffscreen(W, H);
  const g = c.getContext('2d')!;
  const ox = OVER_X;
  const oy = OVER_Y;
  const seed = key.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 19);
  const rnd = mulberry32(seed);

  if (key === 'yayla_uzak' || key === 'yayla_giris' || key === 'kangal_gece') {
    const sky = g.createLinearGradient(0, 0, 0, oy + 1460);
    sky.addColorStop(0, '#03050C');
    sky.addColorStop(0.55, '#0B1226');
    sky.addColorStop(1, '#17233E');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    for (let i = 0; i < 65; i++) {
      g.fillStyle = `rgba(215,232,255,${(0.16 + rnd() * 0.45).toFixed(2)})`;
      g.fillRect(rnd() * W, rnd() * (oy + 880), 2, 2);
    }

    const mx = key === 'kangal_gece' ? ox + 835 : ox + 795;
    const my = oy + 335;
    const mg = g.createRadialGradient(mx, my, 18, mx, my, 360);
    mg.addColorStop(0, 'rgba(205,226,255,0.34)');
    mg.addColorStop(1, 'rgba(205,226,255,0)');
    g.fillStyle = mg;
    g.fillRect(mx - 360, my - 360, 720, 720);
    g.fillStyle = '#DFEAF8';
    g.beginPath();
    g.arc(mx, my, 46, 0, Math.PI * 2);
    g.fill();

    drawSnowyMountains(g, W, oy + 1140, rnd);

    for (let x = 10; x < W; x += 88) {
      drawPineTree(g, x, oy + 1320, 220 + rnd() * 160, '#070E1C');
    }
    const mist = g.createLinearGradient(0, oy + 1120, 0, oy + 1340);
    mist.addColorStop(0, 'rgba(110,140,185,0)');
    mist.addColorStop(1, 'rgba(110,140,185,0.2)');
    g.fillStyle = mist;
    g.fillRect(0, oy + 1120, W, 220);

    const snowG = g.createLinearGradient(0, oy + 1280, 0, H);
    snowG.addColorStop(0, '#788FAD');
    snowG.addColorStop(0.45, '#9EB4D1');
    snowG.addColorStop(1, '#5D7291');
    g.fillStyle = snowG;
    g.beginPath();
    g.moveTo(0, oy + 1320);
    g.quadraticCurveTo(W * 0.35, oy + 1255, W * 0.68, oy + 1300);
    g.lineTo(W, oy + 1285);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.closePath();
    g.fill();

    if (key === 'yayla_uzak') {
      // Dark abandoned village houses
      for (let i = 0; i < 8; i++) {
        const hx = ox + 75 + i * 124;
        const hy = oy + 1255 + (i % 2) * 18;
        drawPanelRect(g, hx, hy, 56, 40, '#0D1324', 2);
        g.fillStyle = '#070B16';
        g.beginPath();
        g.moveTo(hx - 8, hy);
        g.lineTo(hx + 28, hy - 25);
        g.lineTo(hx + 64, hy);
        g.closePath();
        g.fill();
      }
      // Lonely watch cabin glowing faintly in snow
      drawPanelRect(g, ox + 425, oy + 1085, 260, 200, '#261A14', 3);
      g.fillStyle = '#18100C';
      g.beginPath();
      g.moveTo(ox + 392, oy + 1085);
      g.lineTo(ox + 555, oy + 965);
      g.lineTo(ox + 718, oy + 1085);
      g.closePath();
      g.fill();
      g.fillStyle = '#B8CBE2';
      g.beginPath();
      g.moveTo(ox + 392, oy + 1085);
      g.lineTo(ox + 555, oy + 965);
      g.lineTo(ox + 718, oy + 1085);
      g.lineTo(ox + 700, oy + 1102);
      g.lineTo(ox + 555, oy + 988);
      g.lineTo(ox + 410, oy + 1102);
      g.closePath();
      g.fill();
      const spill = g.createRadialGradient(ox + 555, oy + 1190, 12, ox + 555, oy + 1290, 220);
      spill.addColorStop(0, 'rgba(255,196,95,0.55)');
      spill.addColorStop(1, 'rgba(255,196,95,0)');
      g.fillStyle = spill;
      g.fillRect(ox + 330, oy + 1050, 450, 360);
      drawPanelRect(g, ox + 518, oy + 1142, 74, 76, '#E8B85A', 3);
    } else if (key === 'yayla_giris') {
      // Muhtar's truck/jeep silhouette + warm headlights cutting into the snowstorm
      drawPanelRect(g, ox + 758, oy + 1150, 20, 240, '#2C1D14', 3);
      drawPanelRect(g, ox + 632, oy + 1055, 270, 114, '#3D291C', 3);
      g.fillStyle = '#DCD0B4';
      g.font = 'bold 26px "Segoe UI", sans-serif';
      g.textAlign = 'center';
      g.fillText('TOROS YAYLASI', ox + 767, oy + 1102);
      g.font = 'bold 22px monospace';
      g.fillStyle = '#BFA36F';
      g.fillText('RAKIM 2150 m', ox + 767, oy + 1140);

      // Parked truck silhouette on far left with glowing taillights/headlight haze
      drawPanelRect(g, ox - 30, oy + 1185, 210, 125, '#131926', 3);
      drawPanelRect(g, ox + 10, oy + 1202, 85, 50, '#1E283B', 2);
      const beam = g.createLinearGradient(ox + 180, oy + 1250, ox + 520, oy + 1320);
      beam.addColorStop(0, 'rgba(255,220,150,0.22)');
      beam.addColorStop(1, 'rgba(255,220,150,0)');
      g.fillStyle = beam;
      g.beginPath();
      g.moveTo(ox + 180, oy + 1245);
      g.lineTo(ox + 560, oy + 1190);
      g.lineTo(ox + 560, oy + 1370);
      g.lineTo(ox + 180, oy + 1275);
      g.closePath();
      g.fill();
    } else if (key === 'kangal_gece') {
      drawPanelRect(g, ox - 40, oy + 940, 250, 440, '#201611', 3);
      drawPanelRect(g, ox + 50, oy + 1040, 105, 130, '#060A15', 3);
    }
  } else if (key === 'borc_oda') {
    g.fillStyle = '#0E121C';
    g.fillRect(0, 0, W, H);
    const cone = g.createRadialGradient(ox + 540, oy + 200, 30, ox + 540, oy + 760, 840);
    cone.addColorStop(0, 'rgba(240,192,108,0.28)');
    cone.addColorStop(1, 'rgba(8,10,18,0)');
    g.fillStyle = cone;
    g.fillRect(0, 0, W, H);

    // Job notice on wall
    drawPanelRect(g, ox + 100, oy + 380, 330, 365, '#DED3B8', 3);
    drawPanelRect(g, ox + 100, oy + 380, 330, 68, '#8E1924', 3);
    g.fillStyle = '#FFFFFF';
    g.font = 'bold 30px "Arial Black", sans-serif';
    g.textAlign = 'center';
    g.fillText('BEKÇİ ARANIYOR', ox + 265, oy + 425);
    g.fillStyle = INK;
    g.font = 'bold 38px "Segoe UI", sans-serif';
    g.fillText('90 GÜN', ox + 265, oy + 520);
    g.fillStyle = '#18542E';
    g.font = '900 46px Impact, sans-serif';
    g.fillText('400.000 TL', ox + 265, oy + 590);
    g.fillStyle = '#9C1824';
    g.font = 'bold 26px "Segoe UI", sans-serif';
    g.fillText('4 AYDIR ASILI', ox + 265, oy + 675);

    drawPanelRect(g, 0, oy + 1450, W, H - (oy + 1450), '#241A14', 3);
    drawPanelRect(g, ox + 190, oy + 1235, 700, 52, '#352419', 3);
    drawPanelRect(g, ox + 245, oy + 1287, 38, 175, '#251810', 3);
    drawPanelRect(g, ox + 810, oy + 1287, 38, 175, '#251810', 3);
  } else if (key === 'kulube_soba' || key === 'kulube_gece' || key === 'karanlik_oda') {
    g.fillStyle = key === 'karanlik_oda' ? '#080B16' : '#181210';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < oy + 1460; y += 88) {
      g.fillStyle = y % 176 === 0 ? 'rgba(0,0,0,0.2)' : 'rgba(255,220,175,0.015)';
      g.fillRect(0, y, W, 88);
      g.strokeStyle = 'rgba(4,4,10,0.6)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    drawPanelRect(
      g,
      0,
      oy + 1460,
      W,
      H - (oy + 1460),
      key === 'karanlik_oda' ? '#050810' : '#211611',
      3
    );

    drawPanelRect(g, ox + 630, oy + 435, 315, 385, '#2B1E17', 4);
    drawPanelRect(g, ox + 658, oy + 464, 259, 327, '#040812', 3);
    drawWindowFrost(g, ox + 658, oy + 464, 259, 327);
    g.strokeStyle = '#2B1E17';
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(ox + 787, oy + 464);
    g.lineTo(ox + 787, oy + 791);
    g.moveTo(ox + 658, oy + 628);
    g.lineTo(ox + 917, oy + 628);
    g.stroke();

    // Cast-iron wood stove
    drawPanelRect(g, ox + 115, oy + 520, 44, 560, '#181A20', 3);
    drawPanelRect(g, ox + 74, oy + 1070, 148, 260, '#14161C', 4);
    drawPanelRect(g, ox + 102, oy + 1135, 92, 96, '#0A0B0F', 3);
    drawPanelRect(g, ox + 86, oy + 1330, 26, 130, '#0E1015', 3);
    drawPanelRect(g, ox + 184, oy + 1330, 26, 130, '#0E1015', 3);

    if (key === 'karanlik_oda') {
      drawPanelRect(g, ox + 625, oy + 570, 345, 890, '#18110E', 4);
      drawPanelRect(g, ox + 655, oy + 602, 285, 858, '#231813', 3);
      drawPanelRect(g, ox + 695, oy + 650, 205, 250, '#1A120E', 3);
      drawPanelRect(g, ox + 695, oy + 965, 205, 360, '#1A120E', 3);
      g.fillStyle = '#9C824C';
      g.beginPath();
      g.arc(ox + 798, oy + 915, 14, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#8A703E';
      g.fillRect(ox + 670, oy + 995, 34, 14);
    } else {
      drawPanelRect(g, ox + 460, oy + 1230, 440, 44, '#362418', 3);
      drawPanelRect(g, ox + 500, oy + 1274, 34, 186, '#261911', 3);
      drawPanelRect(g, ox + 830, oy + 1274, 34, 186, '#261911', 3);
    }
  } else if (key === 'zarf_kural') {
    g.fillStyle = '#18100C';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 110) {
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(0, y, W, 14);
    }
    g.save();
    g.translate(ox + 260, oy + 460);
    g.rotate(-0.12);
    drawPanelRect(g, 0, 0, 380, 240, '#DFC478', 4);
    g.strokeStyle = 'rgba(20,16,12,0.5)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(190, 120);
    g.lineTo(380, 0);
    g.stroke();
    g.restore();
  } else if (key === 'tipi_montaj') {
    g.fillStyle = '#040710';
    g.fillRect(0, 0, W, H);
    drawSnowyMountains(g, W, oy + 1060, rnd);
    for (let x = 20; x < W; x += 95) {
      drawPineTree(g, x, oy + 1260, 190 + rnd() * 120, '#070D19');
    }
    // 40 completely pitch-dark village houses (4 rows x 10)
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 10; col++) {
        const hx = ox + 42 + col * 102 + (row % 2) * 32;
        const hy = oy + 1110 + row * 64;
        drawPanelRect(g, hx, hy, 54, 38, '#0A0F1C', 2);
        drawPanelRect(g, hx + 18, hy + 12, 16, 16, '#03050B', 1.5);
      }
    }
    g.fillStyle = '#8DA5C4';
    g.beginPath();
    g.moveTo(0, oy + 1395);
    g.quadraticCurveTo(W * 0.5, oy + 1325, W, oy + 1405);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.closePath();
    g.fill();
  } else if (key === 'durbun_pov') {
    g.fillStyle = '#040710';
    g.fillRect(0, 0, W, H);
    drawSnowyMountains(g, W, oy + 920, rnd);
    drawPanelRect(g, 0, oy + 1140, W, H - (oy + 1140), '#6A82A3', 3);
    g.save();
    g.translate(ox + 540, oy + 1090);
    // Cold chimney with NO smoke & unmelted snow cap
    drawPanelRect(g, 76, -340, 56, 190, '#362A26', 3);
    g.fillStyle = '#D6E4F5';
    g.beginPath();
    g.ellipse(104, -342, 42, 18, 0, 0, Math.PI * 2);
    g.fill();

    drawPanelRect(g, -220, -190, 440, 260, '#261B15', 4);
    g.fillStyle = '#18110E';
    g.beginPath();
    g.moveTo(-250, -185);
    g.lineTo(-40, -295);
    g.lineTo(30, -235);
    g.lineTo(245, -185);
    g.closePath();
    g.fill();
    g.fillStyle = '#C4D7EC';
    g.beginPath();
    g.moveTo(-245, -188);
    g.lineTo(-40, -295);
    g.lineTo(30, -235);
    g.lineTo(235, -188);
    g.lineTo(215, -168);
    g.lineTo(30, -214);
    g.lineTo(-40, -270);
    g.lineTo(-225, -168);
    g.closePath();
    g.fill();

    const wg = g.createRadialGradient(-40, -65, 10, -40, -65, 250);
    wg.addColorStop(0, 'rgba(255,205,78,0.92)');
    wg.addColorStop(1, 'rgba(255,205,78,0)');
    g.fillStyle = wg;
    g.fillRect(-280, -300, 480, 480);
    drawPanelRect(g, -100, -125, 120, 120, '#F5C442', 4);
    g.strokeStyle = '#1C1410';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(-40, -125);
    g.lineTo(-40, -5);
    g.moveTo(-100, -65);
    g.lineTo(20, -65);
    g.stroke();
    g.restore();
  } else if (key === 'gozetleme_pov') {
    const sky = g.createLinearGradient(0, 0, 0, oy + 960);
    sky.addColorStop(0, '#03050D');
    sky.addColorStop(1, '#0D152C');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    drawPineTree(g, ox + 170, oy + 960, 290, '#070C1A');
    drawPineTree(g, ox + 900, oy + 970, 300, '#070C1A');
    const sg = g.createLinearGradient(0, oy + 920, 0, H);
    sg.addColorStop(0, '#7E96B5');
    sg.addColorStop(1, '#AEC3DD');
    g.fillStyle = sg;
    g.fillRect(0, oy + 920, W, H - (oy + 920));
    drawPanelRect(g, ox + 120, oy + 1280, 840, 220, '#241812', 4);
    for (let x = ox + 180; x <= ox + 900; x += 120) {
      drawPanelRect(g, x, oy + 1110, 26, 175, '#332219', 3);
    }
    drawPanelRect(g, ox + 120, oy + 1090, 840, 30, '#332219', 4);
  } else if (key === 'veranda_esik') {
    const sky = g.createLinearGradient(0, 0, 0, oy + 980);
    sky.addColorStop(0, '#02040A');
    sky.addColorStop(1, '#0D152B');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    for (let x = 30; x < W; x += 110) {
      drawPineTree(g, x, oy + 1020, 260 + rnd() * 110, '#060C18');
    }
    const snowG = g.createLinearGradient(0, oy + 940, 0, oy + 1480);
    snowG.addColorStop(0, '#7289A8');
    snowG.addColorStop(1, '#9EB5D2');
    g.fillStyle = snowG;
    g.fillRect(0, oy + 940, W, 620);

    // Smooth empty wooden porch rails
    drawPanelRect(g, ox + 110, oy + 1290, 860, 260, '#221712', 4);
    for (let x = ox + 170; x <= ox + 910; x += 122) {
      drawPanelRect(g, x, oy + 1100, 24, 195, '#2E1F17', 3);
    }
    drawPanelRect(g, ox + 110, oy + 1078, 860, 28, '#2E1F17', 4);

    // Open heavy cabin doorframe silhouette framing the empty porch
    drawPanelRect(g, 0, 0, ox + 115, H, '#0C0908', 3);
    drawPanelRect(g, ox + 965, 0, W - (ox + 965), H, '#0C0908', 3);
    drawPanelRect(g, 0, 0, W, oy + 220, '#090707', 3);
  } else if (key === 'esik_lamba') {
    g.fillStyle = '#090C14';
    g.fillRect(0, 0, W, H);
    // Snowy doorstep & wooden threshold planks
    const snowStep = g.createLinearGradient(0, oy + 250, 0, oy + 1180);
    snowStep.addColorStop(0, '#6B82A1');
    snowStep.addColorStop(1, '#9CB3D0');
    g.fillStyle = snowStep;
    g.fillRect(0, oy + 240, W, 940);

    // Wooden cabin threshold beams at bottom
    drawPanelRect(g, 0, oy + 1060, W, 240, '#281B14', 4);
    drawPanelRect(g, 0, oy + 1295, W, H - (oy + 1295), '#140E0B', 4);
    drawPanelRect(g, ox + 40, oy + 1020, 1000, 44, '#36251B', 4);
  } else if (key === 'telsiz_konusma' || key === 'mavi_soba' || key === 'iki_golge') {
    g.fillStyle = key === 'iki_golge' ? '#1A130F' : '#120E0D';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < oy + 1460; y += 88) {
      g.fillStyle = y % 176 === 0 ? 'rgba(0,0,0,0.22)' : 'rgba(255,215,165,0.015)';
      g.fillRect(0, y, W, 88);
      g.strokeStyle = 'rgba(4,4,10,0.62)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    drawPanelRect(g, 0, oy + 1460, W, H - (oy + 1460), '#1B130F', 3);

    // Exact same cabin window (ox+660, oy+435, 295, 365) & cast-iron stove continuity across all cabin scenes
    drawPanelRect(g, ox + 660, oy + 435, 295, 365, '#2B1E17', 4);
    drawPanelRect(g, ox + 688, oy + 464, 239, 307, '#040812', 3);
    drawWindowFrost(g, ox + 688, oy + 464, 239, 307);
    g.strokeStyle = '#2B1E17';
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(ox + 807, oy + 464);
    g.lineTo(ox + 807, oy + 771);
    g.moveTo(ox + 688, oy + 618);
    g.lineTo(ox + 927, oy + 618);
    g.stroke();

    // Cast-iron wood stove on far left
    drawPanelRect(g, ox + 115, oy + 520, 44, 560, '#181A20', 3);
    drawPanelRect(g, ox + 74, oy + 1070, 148, 260, '#14161C', 4);
    drawPanelRect(g, ox + 102, oy + 1135, 92, 96, '#0A0B0F', 3);
    drawPanelRect(g, ox + 86, oy + 1330, 26, 130, '#0E1015', 3);
    drawPanelRect(g, ox + 184, oy + 1330, 26, 130, '#0E1015', 3);

    // Wooden table on right (leaves clear wall & floor behind Kerem in iki_golge)
    if (key === 'iki_golge') {
      drawPanelRect(g, ox + 715, oy + 1230, 305, 44, '#362418', 3);
      drawPanelRect(g, ox + 745, oy + 1274, 34, 186, '#261911', 3);
      drawPanelRect(g, ox + 960, oy + 1274, 34, 186, '#261911', 3);
    } else {
      drawPanelRect(g, ox + 510, oy + 1230, 460, 44, '#362418', 3);
      drawPanelRect(g, ox + 550, oy + 1274, 34, 186, '#261911', 3);
      drawPanelRect(g, ox + 900, oy + 1274, 34, 186, '#261911', 3);
    }
  } else if (key === 'zarf_kural_b2') {
    g.fillStyle = '#150F0B';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 110) {
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(0, y, W, 14);
    }
    // Opened yellow envelope under the handwritten note
    g.save();
    g.translate(ox + 180, oy + 190);
    g.rotate(-0.08);
    drawPanelRect(g, 0, 0, 440, 260, '#DFC478', 4);
    g.strokeStyle = 'rgba(20,16,12,0.5)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(220, -110);
    g.lineTo(440, 0);
    g.stroke();
    g.restore();
  } else if (key === 'telsiz_yakin') {
    g.fillStyle = '#0F0B0B';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 94) {
      g.fillStyle = y % 188 === 0 ? 'rgba(0,0,0,0.24)' : 'rgba(255,215,165,0.015)';
      g.fillRect(0, y, W, 94);
    }
    const rightGlow = g.createRadialGradient(W - 80, oy + 960, 20, W - 80, oy + 960, 720);
    rightGlow.addColorStop(0, 'rgba(255,195,90,0.24)');
    rightGlow.addColorStop(1, 'rgba(255,195,90,0)');
    g.fillStyle = rightGlow;
    g.fillRect(0, 0, W, H);
  } else if (key === 'gunduz_zaman') {
    g.fillStyle = '#1B1411';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < oy + 1460; y += 88) {
      g.fillStyle = y % 176 === 0 ? 'rgba(0,0,0,0.18)' : 'rgba(255,220,175,0.02)';
      g.fillRect(0, y, W, 88);
      g.strokeStyle = 'rgba(4,4,10,0.52)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    drawPanelRect(g, 0, oy + 1460, W, H - (oy + 1460), '#241913', 3);

    drawPanelRect(g, ox + 660, oy + 435, 295, 365, '#2B1E17', 4);
    drawPanelRect(g, ox + 688, oy + 464, 239, 307, '#7894B8', 3);
    drawPanelRect(g, ox + 115, oy + 520, 44, 560, '#181A20', 3);
    drawPanelRect(g, ox + 74, oy + 1070, 148, 260, '#14161C', 4);
    drawPanelRect(g, ox + 102, oy + 1135, 92, 96, '#0A0B0F', 3);
    drawPanelRect(g, ox + 86, oy + 1330, 26, 130, '#0E1015', 3);
    drawPanelRect(g, ox + 184, oy + 1330, 26, 130, '#0E1015', 3);

    drawPanelRect(g, ox + 510, oy + 1230, 460, 44, '#362418', 3);
    drawPanelRect(g, ox + 550, oy + 1274, 34, 186, '#261911', 3);
    drawPanelRect(g, ox + 900, oy + 1274, 34, 186, '#261911', 3);
  } else if (key === 'acik_kapi_ev') {
    // Exact continuation of Bölüm 1 'durbun_pov' distant house surrounded by similar dark smokeless village houses!
    g.fillStyle = '#040710';
    g.fillRect(0, 0, W, H);
    drawSnowyMountains(g, W, oy + 920, rnd);
    for (let x = 20; x < W; x += 110) {
      drawPineTree(g, x, oy + 1145, 220 + rnd() * 110, '#070D19');
    }
    drawPanelRect(g, 0, oy + 1140, W, H - (oy + 1140), '#6A82A3', 3);

    // Neighboring similar wooden village houses — ALL dark, NO light, NO chimney smoke
    drawVillageHouse(g, ox + 175, oy + 1110, 0.34, { litWindow: false, openDoor: false });
    drawVillageHouse(g, ox + 920, oy + 1105, 0.35, { litWindow: false, openDoor: false });
    drawVillageHouse(g, ox + 75, oy + 1225, 0.25, { litWindow: false, openDoor: false });
    drawVillageHouse(g, ox + 995, oy + 1245, 0.27, { litWindow: false, openDoor: false });

    // Main illuminated house at the far end of the plateau (wide-open door, cold snow-capped chimney)
    drawVillageHouse(g, ox + 540, oy + 1090, 1.0, { litWindow: true, openDoor: true });
  } else if (key === 'yer_yatagi') {
    // Separate sleeping corner of the watch cabin (yer yatağı) dimly warmed by the stove room on left
    g.fillStyle = '#120D0B';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < oy + 1460; y += 88) {
      g.fillStyle = y % 176 === 0 ? 'rgba(0,0,0,0.24)' : 'rgba(255,210,165,0.014)';
      g.fillRect(0, y, W, 88);
      g.strokeStyle = 'rgba(4,4,10,0.62)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    drawPanelRect(g, 0, oy + 1460, W, H - (oy + 1460), '#1B130F', 3);

    // Open interior doorway on far left leading to the main stove/table room
    drawPanelRect(g, ox - 40, oy + 530, 195, 930, '#090707', 4);
    drawPanelRect(g, ox + 145, oy + 530, 26, 930, '#2B1E17', 3);

    // Small frosty night window high on center-right wall
    drawPanelRect(g, ox + 665, oy + 455, 225, 275, '#2B1E17', 4);
    drawPanelRect(g, ox + 688, oy + 480, 179, 225, '#040812', 3);
    drawWindowFrost(g, ox + 688, oy + 480, 179, 225);
    g.strokeStyle = '#2B1E17';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(ox + 777, oy + 480);
    g.lineTo(ox + 777, oy + 705);
    g.moveTo(ox + 688, oy + 592);
    g.lineTo(ox + 867, oy + 592);
    g.stroke();

    // Front-angled floor mattress (yer yatağı) + plump pillow at head facing camera
    drawPanelRect(g, ox + 340, oy + 1185, 400, 390, '#BFB39B', 4);
    g.fillStyle = '#E4DAC7';
    g.strokeStyle = INK;
    g.lineWidth = 3.5;
    g.beginPath();
    g.roundRect(ox + 408, oy + 1166, 264, 132, 26);
    g.fill();
    g.stroke();
    // Low bedside wooden crate
    drawPanelRect(g, ox + 785, oy + 1298, 145, 162, '#2E2017', 3);
  } else if (key === 'yayla_kirk_ev_hook') {
    // Elevated bird's-eye Toros plateau: realistic multi-layer mountain pines, Kerem's watch cabin on overlook ridge,
    // and ~40 irregularly scattered intact / ruined / burnt village houses proportionally scaled down the snowy basin
    const sky = g.createLinearGradient(0, 0, 0, oy + 420);
    sky.addColorStop(0, '#020409');
    sky.addColorStop(0.65, '#09101D');
    sky.addColorStop(1, '#1A263C');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    drawSnowyMountains(g, W, oy + 315, rnd);

    const basin = g.createLinearGradient(0, oy + 240, 0, H);
    basin.addColorStop(0, '#36465F');
    basin.addColorStop(0.24, '#4F6380');
    basin.addColorStop(0.62, '#41536E');
    basin.addColorStop(1, '#263348');
    g.fillStyle = basin;
    g.beginPath();
    g.moveTo(0, oy + 260);
    g.quadraticCurveTo(W * 0.5, oy + 215, W, oy + 268);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.closePath();
    g.fill();

    for (let i = 0; i < 9; i++) {
      const sy = oy + 430 + i * 165;
      g.fillStyle = i % 2 === 0 ? 'rgba(18,28,46,0.22)' : 'rgba(170,198,230,0.08)';
      g.beginPath();
      g.ellipse(ox + 540 + (rnd() - 0.5) * 320, sy, 520 + rnd() * 240, 72, (rnd() - 0.5) * 0.2, 0, Math.PI * 2);
      g.fill();
    }

    // Irregular winding snow paths branching through the scattered plateau houses
    g.strokeStyle = 'rgba(20,30,48,0.4)';
    g.lineCap = 'round';
    g.lineWidth = 22;
    g.beginPath();
    g.moveTo(ox + 260, oy + 530);
    g.bezierCurveTo(ox + 445, oy + 640, ox + 320, oy + 850, ox + 510, oy + 1045);
    g.bezierCurveTo(ox + 685, oy + 1235, ox + 420, oy + 1510, ox + 595, oy + 1850);
    g.stroke();
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(ox + 210, oy + 920);
    g.bezierCurveTo(ox + 420, oy + 985, ox + 680, oy + 885, ox + 905, oy + 955);
    g.moveTo(ox + 150, oy + 1320);
    g.bezierCurveTo(ox + 380, oy + 1415, ox + 650, oy + 1265, ox + 915, oy + 1370);
    g.stroke();

    // Dense realistic pine woods around upper ridge, flanks, and separating forest belt
    for (let x = 20; x < W - 20; x += 42) {
      drawPineTree(g, x + (rnd() - 0.5) * 20, oy + 315 + (rnd() - 0.5) * 44, 128 + rnd() * 72, '#070E1A');
    }
    for (let y = oy + 320; y < oy + 1780; y += 56) {
      for (let k = 0; k < 3; k++) {
        drawPineTree(
          g,
          ox - 125 + k * 72 + (rnd() - 0.5) * 32,
          y + (rnd() - 0.5) * 26,
          118 + rnd() * 72,
          k === 2 ? '#0B1624' : '#060B15'
        );
      }
      if (y > oy + 610 && y < oy + 735) {
        for (let bx = ox + 345; bx < ox + 910; bx += 64) {
          drawPineTree(g, bx + (rnd() - 0.5) * 28, y + (rnd() - 0.5) * 32, 98 + rnd() * 52, '#091321');
        }
      }
      for (let k = 0; k < 3; k++) {
        drawPineTree(
          g,
          ox + 950 + k * 78 + (rnd() - 0.5) * 32,
          y + (rnd() - 0.5) * 26,
          122 + rnd() * 74,
          k === 0 ? '#0B1624' : '#060B15'
        );
      }
    }

    // Kerem's watch cabin on upper overlook ridge (proportionally scaled 0.52!)
    drawAerialCabin(g, ox + 258, oy + 505, 0.52, { isWatchCabin: true, tilt: -0.02 });
    drawPanelRect(g, ox + 190, oy + 522, 24, 13, '#3B281B', 2);

    // 40 organically scattered houses (NO rigid rows!) with varied intact / ruined / burnt conditions & realistic scale
    const organicSpots: Array<[number, number, 'intact' | 'ruined' | 'burnt']> = [
      [430, 725, 'intact'], [595, 695, 'burnt'], [745, 745, 'ruined'], [870, 705, 'intact'], [335, 795, 'ruined'],
      [215, 845, 'intact'], [515, 815, 'intact'], [685, 835, 'burnt'], [845, 855, 'intact'], [140, 925, 'burnt'],
      [355, 915, 'intact'], [475, 965, 'ruined'], [635, 935, 'intact'], [785, 975, 'burnt'], [915, 930, 'ruined'],
      [235, 1045, 'ruined'], [395, 1075, 'burnt'], [565, 1055, 'intact'], [725, 1095, 'intact'], [890, 1065, 'burnt'],
      [155, 1175, 'intact'], [310, 1215, 'intact'], [485, 1185, 'burnt'], [655, 1225, 'ruined'], [825, 1190, 'intact'],
      [940, 1255, 'ruined'], [205, 1320, 'burnt'], [375, 1355, 'intact'], [545, 1330, 'ruined'], [715, 1370, 'intact'],
      [875, 1345, 'burnt'], [145, 1475, 'ruined'], [295, 1515, 'intact'], [465, 1480, 'burnt'], [625, 1525, 'intact'],
      [795, 1495, 'ruined'], [920, 1545, 'intact'], [265, 1645, 'burnt'], [520, 1665, 'intact'], [760, 1650, 'ruined'],
    ];

    organicSpots.forEach(([sx, sy, cond], idx) => {
      const depthProg = clamp((sy - 690) / 1000, 0, 1);
      const sc = lerp(0.28, 0.42, depthProg) * (0.92 + rnd() * 0.18);
      const hx = ox + sx + (rnd() - 0.5) * 28;
      const hy = oy + sy + (rnd() - 0.5) * 26;
      drawAerialCabin(g, hx, hy, sc, {
        isWatchCabin: false,
        tilt: (rnd() - 0.5) * 0.22,
        openDoor: idx === 21 || idx === 28 || idx === 34,
        condition: cond,
        aspectX: 0.92 + rnd() * 0.18,
      });
      if (idx % 3 === 1) {
        drawPineTree(
          g,
          hx + (rnd() > 0.5 ? 58 : -62),
          hy + (rnd() - 0.5) * 32,
          76 + rnd() * 44,
          '#08111E'
        );
      }
    });
  } else if (key === 'terk_ev_cay_saat') {
    // Dark yet visible abandoned house interior: open left doorway spilling cold outdoor daylight,
    // wall claw scratches, half-full frozen tea in glasses, and numbered antique analog wall clock at 02:17
    g.fillStyle = '#0B0E16';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < oy + 1480; y += 84) {
      g.fillStyle = y % 168 === 0 ? 'rgba(0,0,0,0.32)' : 'rgba(175,205,240,0.015)';
      g.fillRect(0, y, W, 84);
      g.strokeStyle = 'rgba(2,4,8,0.75)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }

    // Open doorway silhouette on far left letting bright cold winter light stream diagonally inside
    drawPanelRect(g, ox - 35, oy + 460, 155, 1020, '#8DA6C4', 4);
    const doorLight = g.createLinearGradient(ox + 100, oy + 560, ox + 880, oy + 1420);
    doorLight.addColorStop(0, 'rgba(205,228,250,0.44)');
    doorLight.addColorStop(0.55, 'rgba(165,198,235,0.16)');
    doorLight.addColorStop(1, 'rgba(120,155,195,0)');
    g.fillStyle = doorLight;
    g.beginPath();
    g.moveTo(ox + 120, oy + 460);
    g.lineTo(ox + 995, oy + 960);
    g.lineTo(ox + 995, oy + 1520);
    g.lineTo(ox + 120, oy + 1480);
    g.closePath();
    g.fill();

    // Deep jagged claw / scratch gouges (tırnak izleri) carved into the wooden plank walls!
    g.save();
    const clawClusters: Array<[number, number, number]> = [
      [ox + 215, oy + 690, 0.18],
      [ox + 295, oy + 855, -0.1],
      [ox + 805, oy + 740, -0.22],
      [ox + 855, oy + 945, 0.14],
    ];
    for (const [gx, gy, rot] of clawClusters) {
      g.save();
      g.translate(gx, gy);
      g.rotate(rot);
      for (let f = -2; f <= 2; f++) {
        const fx = f * 13;
        const len = 108 - Math.abs(f) * 14;
        g.strokeStyle = 'rgba(2,3,6,0.88)';
        g.lineWidth = 4.5;
        g.beginPath();
        g.moveTo(fx, 0);
        g.quadraticCurveTo(fx - 4, len * 0.5, fx - 9, len);
        g.stroke();
        g.strokeStyle = 'rgba(195,180,155,0.34)';
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(fx + 2, 2);
        g.quadraticCurveTo(fx - 2, len * 0.5, fx - 7, len);
        g.stroke();
      }
      g.restore();
    }
    g.restore();

    drawWindowFrost(g, ox + 30, oy + 260, 1020, 1200);

    // Antique wooden pendulum wall clock with NUMBERS + akrep/yelkovan frozen at 02:17
    const clkX = ox + 540;
    const clkY = oy + 620;
    drawPanelRect(g, clkX - 114, clkY - 130, 228, 370, '#2B1D14', 5);
    drawPanelRect(g, clkX - 84, clkY + 98, 168, 120, '#120D0A', 3);
    g.strokeStyle = '#6D5B34';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(clkX, clkY + 98);
    g.lineTo(clkX, clkY + 186);
    g.stroke();
    g.fillStyle = '#7E6A3C';
    g.beginPath();
    g.arc(clkX, clkY + 190, 17, 0, Math.PI * 2);
    g.fill();

    // Aged cream dial + brass bezel
    g.fillStyle = '#DED4B8';
    g.strokeStyle = '#5B4625';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(clkX, clkY, 82, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // Clear classic numbers 1..12 around clock face
    g.fillStyle = '#191411';
    g.font = 'bold 17px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let num = 1; num <= 12; num++) {
      const ang = (num / 12) * Math.PI * 2;
      const nx = clkX + Math.sin(ang) * 61;
      const ny = clkY - Math.cos(ang) * 61;
      g.fillText(String(num), nx, ny);
      g.strokeStyle = '#3A2E25';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(clkX + Math.sin(ang) * 74, clkY - Math.cos(ang) * 74);
      g.lineTo(clkX + Math.sin(ang) * 79, clkY - Math.cos(ang) * 79);
      g.stroke();
    }

    // Antique ornate Akrep (hour hand at 2:17) & Yelkovan (minute hand at 17m)
    const hrAng = ((2 + 17 / 60) / 12) * Math.PI * 2;
    const minAng = (17 / 60) * Math.PI * 2;
    g.strokeStyle = '#120E0D';
    g.lineCap = 'round';
    // Akrep (short thicker hour hand with diamond tip)
    g.lineWidth = 6.5;
    g.beginPath();
    g.moveTo(clkX - Math.sin(hrAng) * 8, clkY + Math.cos(hrAng) * 8);
    g.lineTo(clkX + Math.sin(hrAng) * 38, clkY - Math.cos(hrAng) * 38);
    g.stroke();
    // Yelkovan (long thin minute hand)
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(clkX - Math.sin(minAng) * 10, clkY + Math.cos(minAng) * 10);
    g.lineTo(clkX + Math.sin(minAng) * 56, clkY - Math.cos(minAng) * 56);
    g.stroke();
    g.fillStyle = '#5B4625';
    g.beginPath();
    g.arc(clkX, clkY, 6, 0, Math.PI * 2);
    g.fill();

    // Heavy wooden floor & tabletop in lower half
    drawPanelRect(g, 0, oy + 1480, W, H - (oy + 1480), '#15100D', 3);
    drawPanelRect(g, ox + 170, oy + 1225, 740, 48, '#38271B', 4);
    drawPanelRect(g, ox + 225, oy + 1273, 38, 210, '#241810', 3);
    drawPanelRect(g, ox + 815, oy + 1273, 38, 210, '#241810', 3);

    // Two half-full Turkish glass tea cups (ince belli çay bardağı) WITH amber tea frozen solid inside!
    for (const [cx, fillLvl] of [
      [ox + 440, 0.56],
      [ox + 640, 0.48],
    ] as const) {
      g.fillStyle = '#C7D3DF';
      g.strokeStyle = INK;
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(cx, oy + 1222, 46, 12, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // Clear iced-over glass walls
      g.fillStyle = 'rgba(185,215,242,0.32)';
      g.beginPath();
      g.moveTo(cx - 24, oy + 1148);
      g.quadraticCurveTo(cx - 14, oy + 1185, cx - 22, oy + 1218);
      g.lineTo(cx + 22, oy + 1218);
      g.quadraticCurveTo(cx + 14, oy + 1185, cx + 24, oy + 1148);
      g.closePath();
      g.fill();
      g.stroke();

      // Solid dark-amber frozen tea block inside half-full glass
      const teaTop = oy + 1218 - 66 * fillLvl;
      const teaGrad = g.createLinearGradient(cx, teaTop, cx, oy + 1218);
      teaGrad.addColorStop(0, '#8A3314');
      teaGrad.addColorStop(0.55, '#621D0A');
      teaGrad.addColorStop(1, '#3D1006');
      g.fillStyle = teaGrad;
      g.beginPath();
      g.moveTo(cx - 17, teaTop);
      g.lineTo(cx - 21, oy + 1216);
      g.lineTo(cx + 21, oy + 1216);
      g.lineTo(cx + 17, teaTop);
      g.closePath();
      g.fill();

      // Internal white ice fracture lines inside frozen tea + thick frost crust meniscus on top!
      g.strokeStyle = 'rgba(215,240,255,0.68)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(cx - 9, teaTop + 4);
      g.lineTo(cx - 2, teaTop + 18);
      g.lineTo(cx - 11, teaTop + 29);
      g.moveTo(cx + 8, teaTop + 6);
      g.lineTo(cx + 3, teaTop + 22);
      g.stroke();

      g.fillStyle = 'rgba(224,242,255,0.82)';
      g.beginPath();
      g.ellipse(cx, teaTop, 17, 5.5, 0, 0, Math.PI * 2);
      g.fill();
      // Tiny frost glint on glass rim
      g.strokeStyle = 'rgba(230,245,255,0.55)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, oy + 1148, 22, Math.PI * 0.08, Math.PI * 0.92);
      g.stroke();
    }
  } else if (key === 'orman_siniri_avci') {
    // Pale foggy winter afternoon bordering thick pine woods & abandoned plateau houses
    const sky = g.createLinearGradient(0, 0, 0, oy + 1150);
    sky.addColorStop(0, '#1B273B');
    sky.addColorStop(0.55, '#344763');
    sky.addColorStop(1, '#6C84A1');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    drawSnowyMountains(g, W, oy + 1020, rnd);

    // Abandoned edge houses on left ridge
    drawVillageHouse(g, ox + 170, oy + 1150, 0.36, { litWindow: false, openDoor: false });
    drawVillageHouse(g, ox + 365, oy + 1185, 0.28, { litWindow: false, openDoor: false });

    // Thick dark pine forest crowding the right side
    for (let x = ox + 520; x < W; x += 64) {
      drawPineTree(g, x, oy + 1290, 290 + rnd() * 220, '#0C1622');
    }

    const snowG = g.createLinearGradient(0, oy + 1180, 0, H);
    snowG.addColorStop(0, '#96AEC9');
    snowG.addColorStop(0.45, '#BCCEE2');
    snowG.addColorStop(1, '#7189A6');
    g.fillStyle = snowG;
    g.beginPath();
    g.moveTo(0, oy + 1210);
    g.quadraticCurveTo(W * 0.48, oy + 1170, W, oy + 1230);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.closePath();
    g.fill();
  } else if (key === 'yikik_ev_palto') {
    // Dilapidated ruined furthest house interior with cracked beams & hanging overcoat of Ahmet
    g.fillStyle = '#151210';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < oy + 1460; y += 86) {
      g.fillStyle = y % 172 === 0 ? 'rgba(0,0,0,0.28)' : 'rgba(205,190,170,0.018)';
      g.fillRect(0, y, W, 86);
      g.strokeStyle = 'rgba(4,5,10,0.72)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    // Slanted cold winter beams piercing broken roof boards
    const ray = g.createLinearGradient(ox + 160, oy + 100, ox + 780, oy + 1460);
    ray.addColorStop(0, 'rgba(180,210,245,0.24)');
    ray.addColorStop(1, 'rgba(180,210,245,0)');
    g.fillStyle = ray;
    g.beginPath();
    g.moveTo(ox + 120, 0);
    g.lineTo(ox + 420, 0);
    g.lineTo(ox + 880, oy + 1460);
    g.lineTo(ox + 340, oy + 1460);
    g.closePath();
    g.fill();

    // Collapsed splintered roof rafters & debris floor
    drawPanelRect(g, 0, oy + 1460, W, H - (oy + 1460), '#1B1410', 3);
    drawPanelRect(g, ox + 70, oy + 1390, 260, 48, '#2C1F17', 3);
    drawPanelRect(g, ox + 790, oy + 1410, 220, 38, '#261B14', 3);

    // Iron wall nail + Previous watchman Ahmet's dusty woolen overcoat (palto) hanging crookedly!
    g.fillStyle = '#4B505E';
    g.beginPath();
    g.arc(ox + 660, oy + 625, 9, 0, Math.PI * 2);
    g.fill();

    // Coat shadow on plank wall
    g.fillStyle = 'rgba(0,0,0,0.52)';
    g.beginPath();
    g.moveTo(ox + 602, oy + 655);
    g.lineTo(ox + 735, oy + 655);
    g.lineTo(ox + 762, oy + 1145);
    g.lineTo(ox + 575, oy + 1145);
    g.closePath();
    g.fill();

    // Hanging overcoat silhouette matching CHARS.bekci ('#2B313D' wool coat)
    g.fillStyle = '#2B313D';
    g.strokeStyle = INK;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(ox + 635, oy + 628);
    g.lineTo(ox + 695, oy + 628);
    g.lineTo(ox + 742, oy + 690);
    g.lineTo(ox + 754, oy + 1110);
    g.lineTo(ox + 574, oy + 1110);
    g.lineTo(ox + 586, oy + 690);
    g.closePath();
    g.fill();
    g.stroke();
    // Hanging limp sleeves & stitched pocket flap on right hip
    drawPanelRect(g, ox + 558, oy + 688, 38, 305, '#202630', 3.5);
    drawPanelRect(g, ox + 732, oy + 688, 38, 305, '#202630', 3.5);
    drawPanelRect(g, ox + 678, oy + 875, 58, 66, '#1E242E', 3);
  } else if (key === 'secim_gece_kapisi') {
    // EXACT same cabin room continuity as Episodes 1-3 ('telsiz_konusma'):
    // Cast-iron wood stove on far left, dark plank walls, wooden table on right,
    // and the EXACT small 4-pane cobwebbed window (ox+660, oy+435, 295, 365 -> glass ox+688, oy+464, 239, 307)!
    g.fillStyle = '#080B14';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < oy + 1460; y += 88) {
      g.fillStyle = y % 176 === 0 ? 'rgba(0,0,0,0.26)' : 'rgba(160,185,220,0.012)';
      g.fillRect(0, y, W, 88);
      g.strokeStyle = 'rgba(3,4,9,0.65)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    drawPanelRect(g, 0, oy + 1460, W, H - (oy + 1460), '#110C0B', 3);

    // Exact same small 4-pane window frame & glass size/shape as Episodes 1-3
    drawPanelRect(g, ox + 660, oy + 435, 295, 365, '#2B1E17', 4);
    drawPanelRect(g, ox + 688, oy + 464, 239, 307, '#050A14', 3);
    drawWindowFrost(g, ox + 688, oy + 464, 239, 307);
    g.strokeStyle = '#2B1E17';
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(ox + 807, oy + 464);
    g.lineTo(ox + 807, oy + 771);
    g.moveTo(ox + 688, oy + 618);
    g.lineTo(ox + 927, oy + 618);
    g.stroke();

    // Cast-iron wood stove on far left
    drawPanelRect(g, ox + 115, oy + 520, 44, 560, '#14161D', 3);
    drawPanelRect(g, ox + 74, oy + 1070, 148, 260, '#111319', 4);
    drawPanelRect(g, ox + 102, oy + 1135, 92, 96, '#07080C', 3);
    drawPanelRect(g, ox + 86, oy + 1330, 26, 130, '#0C0E13', 3);
    drawPanelRect(g, ox + 184, oy + 1330, 26, 130, '#0C0E13', 3);

    // Cabin table on right below window
    drawPanelRect(g, ox + 460, oy + 1230, 440, 44, '#2B1D14', 3);
    drawPanelRect(g, ox + 500, oy + 1274, 34, 186, '#1E140E', 3);
    drawPanelRect(g, ox + 830, oy + 1274, 34, 186, '#1E140E', 3);
  } else if (key === 'tas_bina_dis') {
    // Old grey stone village hall exterior ("eski taş köy odası") on snowy Toros plateau
    const sky = g.createLinearGradient(0, 0, 0, oy + 960);
    sky.addColorStop(0, '#364962');
    sky.addColorStop(0.55, '#59708D');
    sky.addColorStop(1, '#8FA7C4');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    drawSnowyMountains(g, W, oy + 870, rnd);

    for (let x = 20; x < W; x += 88) {
      drawPineTree(g, x, oy + 1090, 220 + rnd() * 110, '#101C2B');
    }

    // Main snowy plateau ground
    const snowG = g.createLinearGradient(0, oy + 1050, 0, H);
    snowG.addColorStop(0, '#9FB5CE');
    snowG.addColorStop(0.5, '#C4D4E6');
    snowG.addColorStop(1, '#7991AE');
    g.fillStyle = snowG;
    g.fillRect(0, oy + 1050, W, H - (oy + 1050));

    // Stone village hall architecture centered at ox+540
    const bx = ox + 170;
    const bw = 740;
    const by = oy + 590;
    const bh = 665;
    drawPanelRect(g, bx, by, bw, bh, '#4B525E', 4);
    // Masonry stone courses
    for (let ry = by + 18; ry < by + bh - 10; ry += 54) {
      g.strokeStyle = 'rgba(18,22,30,0.48)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(bx, ry);
      g.lineTo(bx + bw, ry);
      g.stroke();
      const offset = ((ry / 54) | 0) % 2 === 0 ? 35 : 0;
      for (let rx = bx + offset; rx < bx + bw; rx += 92) {
        g.fillStyle = rnd() > 0.5 ? 'rgba(28,34,44,0.22)' : 'rgba(145,160,180,0.12)';
        g.fillRect(rx + 2, ry + 2, 86, 48);
        g.beginPath();
        g.moveTo(rx, ry);
        g.lineTo(rx, ry + 54);
        g.stroke();
      }
    }

    // Pitched slate roof weighed down by heavy winter snow
    g.fillStyle = '#252B36';
    g.strokeStyle = INK;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(bx - 42, by + 14);
    g.lineTo(ox + 540, by - 210);
    g.lineTo(bx + bw + 42, by + 14);
    g.closePath();
    g.fill();
    g.stroke();

    // Thick roof snow layer
    g.fillStyle = '#C9D9EC';
    g.beginPath();
    g.moveTo(bx - 48, by + 10);
    g.lineTo(ox + 540, by - 216);
    g.lineTo(bx + bw + 48, by + 10);
    g.lineTo(bx + bw + 28, by + 32);
    g.lineTo(ox + 540, by - 182);
    g.lineTo(bx - 28, by + 32);
    g.closePath();
    g.fill();

    // Small broken upper frosted stone hall windows flanking entrance
    for (const wx of [bx + 70, bx + bw - 195]) {
      drawPanelRect(g, wx, by + 150, 125, 175, '#1D222B', 4);
      drawPanelRect(g, wx + 12, by + 162, 101, 151, '#090D16', 3);
      g.strokeStyle = '#333B4A';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(wx + 62, by + 162);
      g.lineTo(wx + 62, by + 313);
      g.moveTo(wx + 12, by + 238);
      g.lineTo(wx + 113, by + 238);
      g.stroke();
    }

    // Cut stone archway framing central heavy double-leaf wooden doors
    drawPanelRect(g, ox + 408, by + 240, 264, 425, '#2F3540', 4);
    drawPanelRect(g, ox + 428, by + 262, 224, 403, '#0B0E14', 3);
    // Stone entry steps dusted with snow
    drawPanelRect(g, ox + 370, by + 665, 340, 32, '#5F6875', 3);
    drawPanelRect(g, ox + 345, by + 697, 390, 36, '#7C8BA0', 3);
  } else if (key === 'tas_salon') {
    // Stone hall main room: damp mold-darkened stone walls, broken mullioned windows with snow piles inside
    g.fillStyle = '#181D26';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < oy + 1480; y += 64) {
      g.strokeStyle = 'rgba(7,10,16,0.65)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
      const shift = ((y / 64) | 0) % 2 === 0 ? 45 : 0;
      for (let x = shift; x < W; x += 110) {
        g.fillStyle = rnd() > 0.5 ? 'rgba(10,14,20,0.28)' : 'rgba(110,130,155,0.06)';
        g.fillRect(x + 2, y + 2, 104, 60);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 64);
        g.stroke();
      }
    }
    // Dark damp moisture & mold patches running down stone walls
    for (const [mx, my, mw, mh] of [
      [ox + 45, oy + 220, 180, 740],
      [ox + 430, oy + 180, 240, 560],
      [ox + 860, oy + 260, 190, 820],
    ]) {
      const mg = g.createLinearGradient(mx, my, mx, my + mh);
      mg.addColorStop(0, 'rgba(7,10,14,0.75)');
      mg.addColorStop(1, 'rgba(7,10,14,0)');
      g.fillStyle = mg;
      g.fillRect(mx, my, mw, mh);
    }

    // Timber floor planks
    drawPanelRect(g, 0, oy + 1480, W, H - (oy + 1480), '#15100D', 3);

    // Tall climbable stone-framed window on right with snowy yard & pines visible outside (panes shatter live in b5_s12!)
    drawPanelRect(g, ox + 645, oy + 530, 305, 560, '#2B323E', 5);
    const winSky = g.createLinearGradient(0, oy + 558, 0, oy + 1062);
    winSky.addColorStop(0, '#6B85A3');
    winSky.addColorStop(0.58, '#A4BBD4');
    winSky.addColorStop(1, '#CBDCEE');
    g.fillStyle = winSky;
    g.fillRect(ox + 673, oy + 558, 249, 504);
    drawPineTree(g, ox + 868, oy + 960, 185, '#172536');
    drawPineTree(g, ox + 738, oy + 980, 145, '#1D2F44');
    // Subtle small glass chips stuck inside stone rim
    g.fillStyle = 'rgba(205,230,252,0.52)';
    g.strokeStyle = '#1E2733';
    g.lineWidth = 2;
    for (const pts of [
      [[ox + 673, oy + 558], [ox + 712, oy + 558], [ox + 682, oy + 602]],
      [[ox + 922, oy + 558], [ox + 922, oy + 615], [ox + 892, oy + 575]],
      [[ox + 673, oy + 1062], [ox + 725, oy + 1062], [ox + 684, oy + 1034]],
    ]) {
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      g.lineTo(pts[1][0], pts[1][1]);
      g.lineTo(pts[2][0], pts[2][1]);
      g.closePath();
      g.fill();
      g.stroke();
    }
    // Cold daylight beam & snowdrift piled under window
    const snowRay = g.createLinearGradient(ox + 780, oy + 590, ox + 360, oy + 1500);
    snowRay.addColorStop(0, 'rgba(198,225,250,0.34)');
    snowRay.addColorStop(1, 'rgba(140,175,215,0)');
    g.fillStyle = snowRay;
    g.beginPath();
    g.moveTo(ox + 673, oy + 558);
    g.lineTo(ox + 922, oy + 558);
    g.lineTo(ox + 960, oy + 1480);
    g.lineTo(ox + 260, oy + 1480);
    g.closePath();
    g.fill();

    // Snowdrift mound on floor under window
    g.fillStyle = '#BDD0E4';
    g.beginPath();
    g.moveTo(ox + 565, oy + 1482);
    g.quadraticCurveTo(ox + 780, oy + 1390, ox + 1005, oy + 1482);
    g.closePath();
    g.fill();

    // Overturned wooden bench on left & sturdy step-up wooden bench directly underneath the window!
    g.save();
    g.translate(ox + 260, oy + 1390);
    g.rotate(-0.24);
    drawPanelRect(g, -180, -32, 360, 40, '#36261B', 4);
    drawPanelRect(g, -140, 8, 28, 72, '#241911', 3);
    drawPanelRect(g, 112, 8, 28, 72, '#241911', 3);
    g.restore();

    g.save();
    g.translate(ox + 705, oy + 1365);
    g.rotate(0.02);
    drawPanelRect(g, -150, -26, 300, 34, '#36261B', 4);
    drawPanelRect(g, -112, 8, 28, 84, '#221710', 3);
    drawPanelRect(g, 84, 8, 28, 84, '#221710', 3);
    g.restore();

    // Dark corridor portal on far left
    drawPanelRect(g, ox + 20, oy + 520, 175, 960, '#07090E', 4);
  } else if (key === 'tas_koridor') {
    // Long cold stone hallway: perspective floor, doorway into Room 1 on left, upper stairs on right, end door centered!
    g.fillStyle = '#090C12';
    g.fillRect(0, 0, W, H);

    // Perspective stone side walls
    g.fillStyle = '#202631';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(ox + 340, oy + 460);
    g.lineTo(ox + 340, oy + 1260);
    g.lineTo(0, H);
    g.closePath();
    g.fill();

    g.fillStyle = '#1B2029';
    g.beginPath();
    g.moveTo(W, 0);
    g.lineTo(ox + 740, oy + 460);
    g.lineTo(ox + 740, oy + 1260);
    g.lineTo(W, H);
    g.closePath();
    g.fill();

    // Perspective cold stone floor & plank ceiling
    drawPanelRect(g, ox + 340, oy + 460, 400, 800, '#10141C', 3);
    g.fillStyle = '#141820';
    g.beginPath();
    g.moveTo(ox + 340, oy + 1260);
    g.lineTo(ox + 740, oy + 1260);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.closePath();
    g.fill();

    // Left foreground doorway to Room 1
    drawPanelRect(g, ox + 45, oy + 360, 165, 1140, '#05070B', 4);
    // Upper floor wooden staircase silhouette climbing along right wall ("üst kattan merdivene")
    g.fillStyle = '#120E0C';
    g.strokeStyle = '#2D2118';
    g.lineWidth = 3;
    for (let st = 0; st < 8; st++) {
      const sx = ox + 735 + st * 28;
      const sy = oy + 1140 - st * 68;
      drawPanelRect(g, sx, sy, 120, 24, '#2C1F17', 2.5);
    }
    // Banister rail
    g.strokeStyle = '#3B291E';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(ox + 735, oy + 980);
    g.lineTo(ox + 955, oy + 440);
    g.stroke();

    // End of corridor doorframe (animated door leaf rendered live in renderFrameTo!)
    drawPanelRect(g, ox + 430, oy + 590, 220, 670, '#06080D', 4);
    drawPanelRect(g, ox + 412, oy + 574, 256, 22, '#2B1E17', 3);
  } else if (key === 'tas_oda1_bos') {
    // First back room ("İlk oda bomboş"): rough doorway framing cold empty dusty wooden shelves
    g.fillStyle = '#12161E';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < oy + 1460; y += 72) {
      g.strokeStyle = 'rgba(6,8,14,0.6)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    drawPanelRect(g, 0, oy + 1460, W, H - (oy + 1460), '#15100D', 3);
    // Empty dusty wooden shelves nailed along back stone wall
    drawPanelRect(g, ox + 190, oy + 520, 28, 860, '#2B1F16', 3);
    drawPanelRect(g, ox + 860, oy + 520, 28, 860, '#2B1F16', 3);
    for (const sy of [oy + 560, oy + 760, oy + 960, oy + 1160]) {
      drawPanelRect(g, ox + 170, sy, 740, 26, '#38281D', 3);
    }
    // Hanging cobwebs across bare empty shelves
    drawWindowFrost(g, ox + 210, oy + 585, 650, 380);
    // Outer corridor stone doorframe vignette framing the empty room
    drawPanelRect(g, 0, 0, ox + 85, H, '#080B10', 3);
    drawPanelRect(g, ox + 995, 0, W - (ox + 995), H, '#080B10', 3);
  } else if (key === 'tas_arsiv') {
    // Second back room (Archive): overturned rusty metal filing cabinets & scattered yellowed papers
    g.fillStyle = '#141821';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < oy + 1470; y += 68) {
      g.strokeStyle = 'rgba(5,7,12,0.65)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    drawPanelRect(g, 0, oy + 1470, W, H - (oy + 1470), '#16110E', 3);

    // High dusty arched window beam on left
    drawPanelRect(g, ox + 110, oy + 310, 210, 290, '#272E3A', 4);
    drawPanelRect(g, ox + 128, oy + 328, 174, 254, '#6E85A3', 3);
    const beam = g.createLinearGradient(ox + 180, oy + 340, ox + 720, oy + 1470);
    beam.addColorStop(0, 'rgba(175,205,235,0.28)');
    beam.addColorStop(1, 'rgba(120,155,195,0)');
    g.fillStyle = beam;
    g.beginPath();
    g.moveTo(ox + 128, oy + 328);
    g.lineTo(ox + 302, oy + 328);
    g.lineTo(ox + 920, oy + 1470);
    g.lineTo(ox + 120, oy + 1470);
    g.closePath();
    g.fill();

    // Tilted standing rusty metal filing cabinet on right
    g.save();
    g.translate(ox + 855, oy + 1140);
    g.rotate(-0.14);
    drawPanelRect(g, -110, -290, 220, 580, '#44464A', 4);
    for (const dy of [-250, -115, 20, 155]) {
      drawPanelRect(g, -92, dy, 184, 118, '#383432', 3);
      drawPanelRect(g, -22, dy + 48, 44, 14, '#7E7265', 2);
      // Rust patches
      g.fillStyle = 'rgba(125,52,22,0.45)';
      g.fillRect(-84, dy + 8, 52, 42);
    }
    g.restore();

    // Toppled rusty metal filing cabinet lying horizontally across the floor ("devrilmiş metal dolaplar")
    g.save();
    g.translate(ox + 530, oy + 1360);
    g.rotate(0.05);
    drawPanelRect(g, -235, -82, 470, 165, '#4A494B', 4);
    g.fillStyle = 'rgba(130,54,24,0.46)';
    g.fillRect(-210, -68, 120, 74);
    g.fillRect(45, -40, 140, 92);
    // Dark recessed drawer slot bay on right side (animated metal drawer slides out live!)
    drawPanelRect(g, -45, -48, 215, 96, '#1B1D22', 3);
    g.restore();

    // Scattered dusty archival papers on floor planks
    for (const [px, py, rot] of [
      [ox + 260, oy + 1490, -0.2],
      [ox + 340, oy + 1525, 0.35],
      [ox + 680, oy + 1505, -0.12],
      [ox + 760, oy + 1478, 0.25],
    ]) {
      g.save();
      g.translate(px, py);
      g.rotate(rot);
      drawPanelRect(g, -42, -28, 84, 56, '#C8BC9D', 2);
      g.restore();
    }
  } else if (key === 'tas_merdiven_tavan') {
    // Low upward-angled view of empty wooden staircase & heavy ceiling rafters above — NO person/shadow visible!
    g.fillStyle = '#080B12';
    g.fillRect(0, 0, W, H);
    // Damp stone hall side walls converging upward
    for (let y = oy + 260; y < H; y += 68) {
      g.strokeStyle = 'rgba(5,7,12,0.55)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    // Heavy upper ceiling planks & exposed dark timber rafters overhead ("üst kat tavanı")
    drawPanelRect(g, 0, 0, W, oy + 430, '#140F0C', 4);
    for (let ry = oy + 40; ry <= oy + 410; ry += 95) {
      drawPanelRect(g, 0, ry, W, 32, '#221811', 3);
    }
    for (let rx = ox + 70; rx <= ox + 980; rx += 225) {
      drawPanelRect(g, rx, 0, 48, oy + 440, '#2B1E15', 3);
    }
    // Cold moonlight/daylight crack near upper stairwell landing
    const loftGlow = g.createRadialGradient(ox + 680, oy + 520, 20, ox + 680, oy + 520, 420);
    loftGlow.addColorStop(0, 'rgba(120,150,190,0.22)');
    loftGlow.addColorStop(1, 'rgba(10,14,22,0)');
    g.fillStyle = loftGlow;
    g.fillRect(0, oy + 320, W, 980);

    // Empty perspective wooden staircase rising left -> upper landing right
    for (let s = 0; s < 10; s++) {
      const sx = ox + 170 + s * 58;
      const sy = oy + 1320 - s * 84;
      const sw = 540 - s * 18;
      drawPanelRect(g, sx, sy, sw, 30, '#2D2017', 3);
      drawPanelRect(g, sx + 12, sy + 30, sw - 24, 54, '#18110D', 2.5);
    }
    // Empty wooden banister railing along staircase
    g.strokeStyle = '#3E2B1E';
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(ox + 165, oy + 1140);
    g.lineTo(ox + 720, oy + 380);
    g.stroke();
    for (let p = 0; p < 6; p++) {
      const px = lerp(210, 690, p / 5) + ox;
      const py = lerp(1140, 420, p / 5) + oy;
      drawPanelRect(g, px - 8, py, 16, 170, '#2C1E15', 2);
    }
    drawPanelRect(g, 0, oy + 1480, W, H - (oy + 1480), '#110D0B', 3);
  } else if (key === 'tas_pencere_dis') {
    // Exterior view right outside the stone hall's broken window, with snowy plateau & Kerem's watch cabin ahead on the right!
    const sky = g.createLinearGradient(0, 0, 0, oy + 980);
    sky.addColorStop(0, '#364962');
    sky.addColorStop(0.55, '#59708D');
    sky.addColorStop(1, '#8FA7C4');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    drawSnowyMountains(g, W, oy + 880, rnd);

    for (let x = ox + 360; x < W; x += 82) {
      drawPineTree(g, x, oy + 1120, 190 + rnd() * 110, '#101C2B');
    }

    // Snowy plateau stretching toward Kerem's distant cabin on upper-right!
    const snowG = g.createLinearGradient(0, oy + 1060, 0, H);
    snowG.addColorStop(0, '#9FB5CE');
    snowG.addColorStop(0.5, '#C4D4E6');
    snowG.addColorStop(1, '#7991AE');
    g.fillStyle = snowG;
    g.fillRect(0, oy + 1060, W, H - (oy + 1060));

    // Distant wooden watch cabin ahead on the right (where Kerem sprints!)
    drawPanelRect(g, ox + 755, oy + 1015, 195, 145, '#261A14', 3);
    g.fillStyle = '#18100C';
    g.beginPath();
    g.moveTo(ox + 732, oy + 1015);
    g.lineTo(ox + 852, oy + 930);
    g.lineTo(ox + 972, oy + 1015);
    g.closePath();
    g.fill();
    g.fillStyle = '#C9D9EC';
    g.beginPath();
    g.moveTo(ox + 732, oy + 1015);
    g.lineTo(ox + 852, oy + 930);
    g.lineTo(ox + 972, oy + 1015);
    g.lineTo(ox + 958, oy + 1028);
    g.lineTo(ox + 852, oy + 948);
    g.lineTo(ox + 746, oy + 1028);
    g.closePath();
    g.fill();
    // Cabin front door & small window
    drawPanelRect(g, ox + 792, oy + 1068, 42, 92, '#1A110C', 2.5);
    drawPanelRect(g, ox + 868, oy + 1058, 44, 52, '#0A101D', 2.5);

    // Stone village hall exterior flank wall on LEFT with the broken low window Kerem jumps through!
    drawPanelRect(g, 0, oy + 320, ox + 395, 1145, '#4A515E', 4);
    for (let ry = oy + 350; ry < oy + 1450; ry += 56) {
      g.strokeStyle = 'rgba(18,22,30,0.48)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(0, ry);
      g.lineTo(ox + 395, ry);
      g.stroke();
    }
    // Snow overhang along stone roof edge
    g.fillStyle = '#C9D9EC';
    g.fillRect(0, oy + 305, ox + 420, 38);

    // The broken stone window frame on exterior left wall
    drawPanelRect(g, ox + 150, oy + 635, 185, 330, '#2B323E', 4);
    drawPanelRect(g, ox + 170, oy + 655, 145, 290, '#090D14', 3);
    // Snowbank piled right underneath the exterior window where Kerem lands
    g.fillStyle = '#DCE8F5';
    g.beginPath();
    g.moveTo(ox + 40, oy + 1475);
    g.quadraticCurveTo(ox + 260, oy + 1320, ox + 485, oy + 1475);
    g.closePath();
    g.fill();
  } else if (key === 'yayla_kulube_yonu') {
    // Second return scene: wide snowy Toros plateau looking toward Kerem's wooden watch cabin ahead on the right!
    const sky = g.createLinearGradient(0, 0, 0, oy + 920);
    sky.addColorStop(0, '#374B66');
    sky.addColorStop(0.55, '#5E7796');
    sky.addColorStop(1, '#98B0CB');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    drawSnowyMountains(g, W, oy + 820, rnd);

    for (let x = ox - 40; x < W; x += 78) {
      drawPineTree(g, x, oy + 1040, 210 + rnd() * 115, '#101D2D');
    }

    const snowG = g.createLinearGradient(0, oy + 960, 0, H);
    snowG.addColorStop(0, '#A5BCD5');
    snowG.addColorStop(0.45, '#CEDCED');
    snowG.addColorStop(1, '#849BB8');
    g.fillStyle = snowG;
    g.fillRect(0, oy + 960, W, H - (oy + 960));

    // Rolling snowdrift contours across the plateau path
    g.fillStyle = 'rgba(232,242,252,0.42)';
    g.beginPath();
    g.ellipse(ox + 280, oy + 1380, 420, 75, -0.14, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(ox + 820, oy + 1560, 440, 90, 0.12, 0, Math.PI * 2);
    g.fill();

    // Kerem's wooden watch cabin standing ahead on the upper-right ridge (proportionally scaled to match walking Kerem!)
    drawPanelRect(g, ox + 835, oy + 725, 28, 155, '#1C2029', 3);
    drawPanelRect(g, ox + 565, oy + 905, 455, 290, '#2B1D15', 4);
    for (let py = oy + 940; py < oy + 1185; py += 38) {
      g.strokeStyle = 'rgba(8,5,4,0.45)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(ox + 565, py);
      g.lineTo(ox + 1020, py);
      g.stroke();
    }
    // Pitched roof + snow cap
    g.fillStyle = '#18100C';
    g.strokeStyle = INK;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(ox + 520, oy + 905);
    g.lineTo(ox + 792, oy + 760);
    g.lineTo(ox + 1065, oy + 905);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#D5E2F1';
    g.beginPath();
    g.moveTo(ox + 520, oy + 905);
    g.lineTo(ox + 792, oy + 760);
    g.lineTo(ox + 1065, oy + 905);
    g.lineTo(ox + 1044, oy + 926);
    g.lineTo(ox + 792, oy + 788);
    g.lineTo(ox + 542, oy + 926);
    g.closePath();
    g.fill();
    // Cabin wooden veranda & front steps + full human-scale door + 4-pane window
    drawPanelRect(g, ox + 545, oy + 1190, 490, 32, '#38271D', 3);
    drawPanelRect(g, ox + 625, oy + 1222, 145, 22, '#463125', 2.5);
    drawPanelRect(g, ox + 615, oy + 1244, 165, 24, '#523A2C', 2.5);
    drawPanelRect(g, ox + 642, oy + 978, 108, 212, '#1A110C', 3.5);
    drawPanelRect(g, ox + 818, oy + 990, 108, 120, '#09101D', 3);
    g.strokeStyle = '#2B1E17';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(ox + 872, oy + 990);
    g.lineTo(ox + 872, oy + 1110);
    g.moveTo(ox + 818, oy + 1050);
    g.lineTo(ox + 926, oy + 1050);
    g.stroke();
  } else if (key === 'kulube_veranda_giris') {
    // Close exterior porch shot: Kerem climbs wooden veranda steps, pushes open cabin door & enters!
    const sky = g.createLinearGradient(0, 0, 0, oy + 820);
    sky.addColorStop(0, '#3C526E');
    sky.addColorStop(1, '#98B2CE');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    drawSnowyMountains(g, W, oy + 720, rnd);
    for (let x = ox - 40; x < ox + 320; x += 75) {
      drawPineTree(g, x, oy + 1390, 290 + rnd() * 110, '#101C2B');
    }
    for (let x = ox + 860; x < W; x += 75) {
      drawPineTree(g, x, oy + 1390, 280 + rnd() * 110, '#101C2B');
    }
    // Deep snow ground outside cabin porch
    drawPanelRect(g, 0, oy + 1390, W, H - (oy + 1390), '#C6D6E8', 3);

    // Close cabin exterior timber wall, chimney & overhanging snow roof
    drawPanelRect(g, ox + 735, oy + 170, 52, 220, '#1C2029', 3);
    drawPanelRect(g, ox + 210, oy + 475, 735, 800, '#2B1D15', 5);
    for (let py = oy + 530; py < oy + 1260; py += 58) {
      g.strokeStyle = 'rgba(7,4,3,0.48)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(ox + 210, py);
      g.lineTo(ox + 945, py);
      g.stroke();
    }
    g.fillStyle = '#18100C';
    g.strokeStyle = INK;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(ox + 145, oy + 485);
    g.lineTo(ox + 575, oy + 265);
    g.lineTo(ox + 1005, oy + 485);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#D5E2F1';
    g.beginPath();
    g.moveTo(ox + 145, oy + 485);
    g.lineTo(ox + 575, oy + 265);
    g.lineTo(ox + 1005, oy + 485);
    g.lineTo(ox + 980, oy + 515);
    g.lineTo(ox + 575, oy + 305);
    g.lineTo(ox + 170, oy + 515);
    g.closePath();
    g.fill();

    // Small 4-pane cobwebbed window on right of cabin wall
    drawPanelRect(g, ox + 650, oy + 635, 200, 240, '#2B1E17', 4);
    drawPanelRect(g, ox + 668, oy + 655, 164, 200, '#070B14', 3);
    drawWindowFrost(g, ox + 668, oy + 655, 164, 200);
    g.strokeStyle = '#2B1E17';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(ox + 750, oy + 655);
    g.lineTo(ox + 750, oy + 855);
    g.moveTo(ox + 668, oy + 755);
    g.lineTo(ox + 832, oy + 755);
    g.stroke();

    // Wooden door frame (animated door leaf opens inward live in b5_s12!)
    drawPanelRect(g, ox + 308, oy + 618, 254, 656, '#1E140F', 4);
    drawPanelRect(g, ox + 328, oy + 640, 214, 634, '#080B13', 3);

    // Raised wooden veranda deck + 3 snow-dusted porch steps descending toward viewer
    drawPanelRect(g, ox + 170, oy + 1270, 810, 48, '#3D2B20', 4);
    drawPanelRect(g, ox + 260, oy + 1318, 355, 48, '#463226', 3.5);
    drawPanelRect(g, ox + 240, oy + 1366, 395, 52, '#50392B', 3.5);
    drawPanelRect(g, ox + 220, oy + 1418, 435, 56, '#5A4131', 3.5);
    g.fillStyle = 'rgba(225,238,250,0.68)';
    g.fillRect(ox + 260, oy + 1318, 355, 10);
    g.fillRect(ox + 240, oy + 1366, 395, 10);
    g.fillRect(ox + 220, oy + 1418, 435, 12);
  } else if (key === 'kulube_barikat') {
    // Exact cabin continuity with cast-iron stove (left), cobwebbed 4-pane window (upper right), AND front door frame on center-right!
    g.fillStyle = '#0B0E17';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < oy + 1460; y += 88) {
      g.fillStyle = y % 176 === 0 ? 'rgba(0,0,0,0.24)' : 'rgba(165,190,225,0.015)';
      g.fillRect(0, y, W, 88);
      g.strokeStyle = 'rgba(3,4,9,0.65)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    drawPanelRect(g, 0, oy + 1460, W, H - (oy + 1460), '#15100D', 3);

    // Small 4-pane frosted cobwebbed window at eye level on right cabin wall
    drawPanelRect(g, ox + 700, oy + 515, 265, 345, '#2B1E17', 4);
    drawPanelRect(g, ox + 724, oy + 540, 217, 295, '#050A14', 3);
    drawWindowFrost(g, ox + 724, oy + 540, 217, 295);
    g.strokeStyle = '#2B1E17';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(ox + 832, oy + 540);
    g.lineTo(ox + 832, oy + 835);
    g.moveTo(ox + 724, oy + 688);
    g.lineTo(ox + 941, oy + 688);
    g.stroke();

    // Heavy wooden cabin front door center-left/center ("kapıyı kilitliyor")
    drawPanelRect(g, ox + 355, oy + 535, 310, 925, '#1D1410', 4);
    drawPanelRect(g, ox + 378, oy + 562, 264, 898, '#281C15', 3);
    drawPanelRect(g, ox + 412, oy + 610, 196, 265, '#1E140F', 3);
    drawPanelRect(g, ox + 412, oy + 935, 196, 380, '#1E140F', 3);
    // Iron lock plate & latch housing
    drawPanelRect(g, ox + 605, oy + 955, 32, 86, '#3D4454', 2.5);

    // Cast-iron wood stove on far left
    drawPanelRect(g, ox + 110, oy + 520, 42, 560, '#14161D', 3);
    drawPanelRect(g, ox + 70, oy + 1070, 142, 260, '#111319', 4);
    drawPanelRect(g, ox + 96, oy + 1135, 88, 96, '#07080C', 3);
    drawPanelRect(g, ox + 82, oy + 1330, 24, 130, '#0C0E13', 3);
    drawPanelRect(g, ox + 174, oy + 1330, 24, 130, '#0C0E13', 3);

    // Floor bed corner peeking on right ("yatağının kenarına oturmuş")
    drawPanelRect(g, ox + 695, oy + 1295, 320, 165, '#2A221B', 3);
    drawPanelRect(g, ox + 715, oy + 1255, 290, 56, '#BEB299', 3);
  } else if (key === 'kulube_kilit_detay') {
    // Extreme macro close-up of weathered iron cabin door lock & wooden planks
    g.fillStyle = '#18110D';
    g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 180) {
      g.fillStyle = x % 360 === 0 ? '#1E1510' : '#251A13';
      g.fillRect(x, 0, 180, H);
      g.strokeStyle = '#0B0807';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, H);
      g.stroke();
    }
    // Wood grain lines
    g.strokeStyle = 'rgba(8,5,4,0.42)';
    g.lineWidth = 3;
    for (let i = 0; i < 28; i++) {
      const gx = rnd() * W;
      g.beginPath();
      g.moveTo(gx, 0);
      g.quadraticCurveTo(gx + (rnd() - 0.5) * 40, H * 0.5, gx + (rnd() - 0.5) * 20, H);
      g.stroke();
    }
  } else if (key === 'kulube_final_secim_ep5') {
    // Symmetric standoff inside cabin: barricaded unlocked front door on LEFT, dark forest back window on RIGHT!
    g.fillStyle = '#090C15';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < oy + 1460; y += 88) {
      g.fillStyle = y % 176 === 0 ? 'rgba(0,0,0,0.24)' : 'rgba(165,190,225,0.015)';
      g.fillRect(0, y, W, 88);
      g.strokeStyle = 'rgba(3,4,9,0.65)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    drawPanelRect(g, 0, oy + 1460, W, H - (oy + 1460), '#15100D', 3);

    // LEFT: Barricaded cabin front door + pushed wooden table flush against it
    drawPanelRect(g, ox + 45, oy + 530, 295, 930, '#1B130F', 4);
    drawPanelRect(g, ox + 68, oy + 558, 250, 902, '#271B14', 3);
    drawPanelRect(g, ox + 98, oy + 610, 190, 250, '#1C130E', 3);
    drawPanelRect(g, ox + 98, oy + 920, 190, 360, '#1C130E', 3);
    // Lock cylinder & turned handle glow
    drawPanelRect(g, ox + 286, oy + 935, 28, 78, '#4D5566', 2.5);
    // Wooden table barricaded tight against door base
    drawPanelRect(g, ox + 55, oy + 1235, 315, 44, '#392619', 3.5);
    drawPanelRect(g, ox + 82, oy + 1279, 32, 181, '#261911', 3);
    drawPanelRect(g, ox + 308, oy + 1279, 32, 181, '#261911', 3);

    // RIGHT: Back wooden window looking out onto dark snow-covered pine woods ("Arka pencereyi açıp ormana doğru kaç")
    drawPanelRect(g, ox + 715, oy + 465, 285, 415, '#2B1E17', 4);
    drawPanelRect(g, ox + 742, oy + 492, 231, 361, '#060C18', 3);
    drawPineTree(g, ox + 790, oy + 815, 195, '#091424');
    drawPineTree(g, ox + 905, oy + 820, 225, '#060D19');
    drawPanelRect(g, ox + 742, oy + 795, 231, 58, '#6B82A1', 2);
    drawWindowFrost(g, ox + 742, oy + 492, 231, 361);
    g.strokeStyle = '#2B1E17';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(ox + 857, oy + 492);
    g.lineTo(ox + 857, oy + 853);
    g.moveTo(ox + 742, oy + 672);
    g.lineTo(ox + 973, oy + 672);
    g.stroke();
  } else if (key === 'mahzen_kapak_kilit') {
    // Episode 6 northern ridge stone cellar mound & snowy nocturnal pine clearing
    const sky = g.createLinearGradient(0, 0, 0, oy + 920);
    sky.addColorStop(0, '#03050C');
    sky.addColorStop(0.55, '#0B1325');
    sky.addColorStop(1, '#192944');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    drawSnowyMountains(g, W, oy + 820, rnd);
    for (let x = 20; x < W; x += 82) {
      drawPineTree(g, x, oy + 1040, 220 + rnd() * 130, '#070E1A');
    }
    const snowG = g.createLinearGradient(0, oy + 920, 0, H);
    snowG.addColorStop(0, '#5A718E');
    snowG.addColorStop(0.5, '#7790AF');
    snowG.addColorStop(1, '#3D4F69');
    g.fillStyle = snowG;
    g.fillRect(0, oy + 920, W, H - (oy + 920));

    // Cut stone cellar collar emerging from northern ridge snowbank
    drawPanelRect(g, ox + 190, oy + 960, 700, 410, '#363D49', 4, '#0B0E14');
    for (let ry = oy + 990; ry < oy + 1350; ry += 55) {
      g.strokeStyle = 'rgba(8,10,16,0.55)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(ox + 190, ry);
      g.lineTo(ox + 890, ry);
      g.stroke();
    }
  } else if (key === 'kulube_buzlu_cam') {
    // Exact cabin interior continuity matching kulube_barikat & Ep 4/5 right-wall 4-pane window angle!
    g.fillStyle = '#0B0E17';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < oy + 1460; y += 88) {
      g.fillStyle = y % 176 === 0 ? 'rgba(0,0,0,0.24)' : 'rgba(165,190,225,0.015)';
      g.fillRect(0, y, W, 88);
      g.strokeStyle = 'rgba(3,4,9,0.65)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    drawPanelRect(g, 0, oy + 1460, W, H - (oy + 1460), '#15100D', 3);

    // Small 4-pane frosted cobwebbed window at exact Ep 4/5 right-wall eye level
    drawPanelRect(g, ox + 700, oy + 515, 265, 345, '#2B1E17', 4);
    drawPanelRect(g, ox + 724, oy + 540, 217, 295, '#050A14', 3);

    // Cabin wooden front door & table corner on left for spatial continuity
    drawPanelRect(g, ox + 355, oy + 535, 310, 925, '#1D1410', 4);
    drawPanelRect(g, ox + 378, oy + 562, 264, 898, '#281C15', 3);
    drawPanelRect(g, ox + 355, oy + 1235, 315, 44, '#362418', 3.5);
    drawPanelRect(g, ox + 110, oy + 520, 42, 560, '#14161D', 3);
    drawPanelRect(g, ox + 70, oy + 1070, 142, 260, '#111319', 4);
    drawPanelRect(g, ox + 695, oy + 1295, 320, 165, '#2A221B', 3);
  } else if (key === 'orman_kanli_sapka') {
    // Bleak pale winter afternoon pine woods floor with large pine tree trunks/roots right behind bloody clearing!
    const sky = g.createLinearGradient(0, 0, 0, oy + 860);
    sky.addColorStop(0, '#2C3D54');
    sky.addColorStop(0.55, '#526883');
    sky.addColorStop(1, '#859DB9');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    for (let x = 20; x < W; x += 68) {
      drawPineTree(g, x, oy + 1060, 260 + rnd() * 190, '#0C1623');
    }
    const snowG = g.createLinearGradient(0, oy + 960, 0, H);
    snowG.addColorStop(0, '#9DB4CE');
    snowG.addColorStop(0.45, '#BDD0E4');
    snowG.addColorStop(1, '#7991AE');
    g.fillStyle = snowG;
    g.fillRect(0, oy + 960, W, H - (oy + 960));

    // Towering mid-ground pine trees rising directly out of snowdrifts behind the bloody clearing ("Çamların dibinde")
    for (const [tx, ty, tw, bh] of [
      [ox + 215, oy + 1215, 76, 520],
      [ox + 545, oy + 1195, 92, 580],
      [ox + 865, oy + 1220, 74, 510],
    ] as const) {
      drawPineTree(g, tx, ty - 165, bh, '#0D1C22');
      // Sturdy bark trunk & flared pine roots planted visibly in snow mound
      drawPanelRect(g, tx - tw * 0.5, ty - 960, tw, 960, '#221812', 3.5, '#0B0C10');
      g.strokeStyle = 'rgba(10,8,6,0.58)';
      g.lineWidth = 3;
      for (let bx = -tw * 0.28; bx <= tw * 0.28; bx += 18) {
        g.beginPath();
        g.moveTo(tx + bx, ty - 920);
        g.lineTo(tx + bx + (rnd() - 0.5) * 8, ty - 4);
        g.stroke();
      }
      // Flared snow-dusted roots anchoring into forest snowbank
      g.fillStyle = '#1D140F';
      g.strokeStyle = '#0B0C10';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(tx - tw * 0.5, ty - 40);
      g.quadraticCurveTo(tx - tw * 0.85, ty + 8, tx - tw * 1.15, ty + 20);
      g.lineTo(tx + tw * 1.15, ty + 20);
      g.quadraticCurveTo(tx + tw * 0.85, ty + 8, tx + tw * 0.5, ty - 40);
      g.closePath();
      g.fill();
      g.stroke();
      // Fresh snow mound hugging the root base
      g.fillStyle = '#CFE0F0';
      g.beginPath();
      g.ellipse(tx, ty + 22, tw * 1.32, 20, 0, 0, Math.PI * 2);
      g.fill();
    }

    // Foreground thick pine tree trunks framing left & right edges
    drawPanelRect(g, ox - 30, oy + 220, 118, 1140, '#1B1410', 4);
    drawPanelRect(g, ox + 992, oy + 240, 122, 1120, '#17110E', 4);
  } else if (key === 'cesme_kar_izleri') {
    // Open late-afternoon snowy mountain clearing (fountain itself is drawn dynamically in drawEp6StoneFountainScene so 360° footprints wrap cleanly behind & in front!)
    const sky = g.createLinearGradient(0, 0, 0, oy + 860);
    sky.addColorStop(0, '#364A66');
    sky.addColorStop(0.55, '#627B98');
    sky.addColorStop(1, '#98B0CA');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    drawSnowyMountains(g, W, oy + 780, rnd);
    for (let x = 25; x < W; x += 84) {
      drawPineTree(g, x, oy + 930, 200 + rnd() * 115, '#0E1A28');
    }
    const snowG = g.createLinearGradient(0, oy + 850, 0, H);
    snowG.addColorStop(0, '#A2B8D2');
    snowG.addColorStop(0.5, '#C6D7E9');
    snowG.addColorStop(1, '#7991AE');
    g.fillStyle = snowG;
    g.fillRect(0, oy + 850, W, H - (oy + 850));
  } else if (key === 'cam_yamac_diken') {
    // Steep alpine pine slope with dying late-afternoon orange-gold sunset glow & icy thorny briars
    const sky = g.createLinearGradient(0, 0, 0, oy + 920);
    sky.addColorStop(0, '#1B2235');
    sky.addColorStop(0.45, '#4A3846');
    sky.addColorStop(0.85, '#B65D3B');
    sky.addColorStop(1, '#E69B56');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    drawSnowyMountains(g, W, oy + 840, rnd);
    for (let x = 35; x < W; x += 92) {
      drawPineTree(g, x, oy + 1060 - (x - ox) * 0.22, 230 + rnd() * 140, '#0D131D');
    }
    const slopeG = g.createLinearGradient(0, oy + 760, W, H);
    slopeG.addColorStop(0, '#8E9CB0');
    slopeG.addColorStop(0.45, '#AEBCCF');
    slopeG.addColorStop(1, '#586A82');
    g.fillStyle = slopeG;
    g.beginPath();
    g.moveTo(0, oy + 1210);
    g.lineTo(W, oy + 720);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.closePath();
    g.fill();
  } else if (key === 'mahzen_final_secim_ep6') {
    // Nocturnal decision clearing: left side padlocked iron hatch glowing faintly red, right side endless dark snowy ridge trail
    const sky = g.createLinearGradient(0, 0, 0, oy + 940);
    sky.addColorStop(0, '#02040A');
    sky.addColorStop(0.55, '#091122');
    sky.addColorStop(1, '#14223B');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    drawSnowyMountains(g, W, oy + 830, rnd);
    for (let x = 25; x < W; x += 86) {
      drawPineTree(g, x, oy + 1030, 210 + rnd() * 120, '#060C16');
    }
    const snowG = g.createLinearGradient(0, oy + 940, 0, H);
    snowG.addColorStop(0, '#4F6582');
    snowG.addColorStop(0.5, '#68809E');
    snowG.addColorStop(1, '#314259');
    g.fillStyle = snowG;
    g.fillRect(0, oy + 940, W, H - (oy + 940));

    // Left stone cellar collar & heavy iron hatch
    drawPanelRect(g, ox + 55, oy + 1140, 440, 230, '#323946', 4, '#090C12');
    drawPanelRect(g, ox + 95, oy + 1110, 360, 56, '#232833', 4, '#090C12');
    // Right winding trail disappearing down into dark forest
    g.strokeStyle = 'rgba(18,26,42,0.52)';
    g.lineWidth = 42;
    g.beginPath();
    g.moveTo(ox + 720, oy + 1500);
    g.quadraticCurveTo(ox + 850, oy + 1230, ox + 790, oy + 1020);
    g.stroke();
  } else if (key === 'mahzen_acik_ust') {
    // Open iron cellar hatch frame at night ridge: weathered stone collar, heavy open iron lid & dark descending stair throat
    const sky = g.createLinearGradient(0, 0, 0, oy + 780);
    sky.addColorStop(0, '#02040A');
    sky.addColorStop(0.65, '#091224');
    sky.addColorStop(1, '#16253F');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    drawSnowyMountains(g, W, oy + 720, rnd);
    for (let x = 20; x < W; x += 84) {
      drawPineTree(g, x, oy + 860, 210 + rnd() * 120, '#060C16');
    }
    const snowG = g.createLinearGradient(0, oy + 760, 0, H);
    snowG.addColorStop(0, '#506784');
    snowG.addColorStop(0.5, '#667E9D');
    snowG.addColorStop(1, '#2D3C54');
    g.fillStyle = snowG;
    g.fillRect(0, oy + 760, W, H - (oy + 760));

    // Cut stone cellar shaft mouth & damp weathered stairwell darkness
    drawPanelRect(g, ox + 170, oy + 840, 740, 620, '#272D38', 5, '#07090E');
    drawPanelRect(g, ox + 225, oy + 905, 630, 520, '#04060B', 4, '#090C12');
    for (let st = 0; st < 7; st++) {
      const sy = oy + 980 + st * 64;
      drawPanelRect(g, ox + 245 + st * 12, sy, 590 - st * 24, 34, st % 2 === 0 ? '#1C222D' : '#151A24', 2.5, '#05070C');
    }
  } else if (key === 'mahzen_merdiven_inis') {
    // Aged, mossy, damp subterranean stone stairs descending into eerie pitch-black cellar
    g.fillStyle = '#030509';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#151B24';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(ox + 280, oy + 420);
    g.lineTo(ox + 280, oy + 1480);
    g.lineTo(0, H);
    g.closePath();
    g.fill();
    g.fillStyle = '#11161F';
    g.beginPath();
    g.moveTo(W, 0);
    g.lineTo(ox + 800, oy + 420);
    g.lineTo(ox + 800, oy + 1480);
    g.lineTo(W, H);
    g.closePath();
    g.fill();
    for (let y = oy + 80; y < oy + 1500; y += 68) {
      g.strokeStyle = 'rgba(2,4,8,0.85)';
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    // Weathered moss patches, crumbling mortar fissures & hanging cobwebs
    for (let m = 0; m < 10; m++) {
      const mx = m % 2 === 0 ? ox + 40 + rnd() * 190 : ox + 830 + rnd() * 180;
      const my = oy + 260 + rnd() * 980;
      g.fillStyle = 'rgba(26,44,26,0.34)';
      g.beginPath();
      g.ellipse(mx, my, 46 + rnd() * 44, 24 + rnd() * 26, rnd(), 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(180,195,215,0.14)';
    g.lineWidth = 1.6;
    for (let w = 0; w < 5; w++) {
      g.beginPath();
      g.moveTo(ox + 15, oy + 190 + w * 42);
      g.quadraticCurveTo(ox + 120, oy + 230 + w * 38, ox + 250, oy + 185 + w * 46);
      g.moveTo(ox + 1065, oy + 220 + w * 42);
      g.quadraticCurveTo(ox + 950, oy + 260 + w * 36, ox + 820, oy + 215 + w * 44);
      g.stroke();
    }
    // Descending worn, cracked stone steps with damp condensation glints
    for (let s = 0; s < 10; s++) {
      const sy = oy + 760 + s * 78;
      const inset = s * 16;
      drawPanelRect(g, ox + 170 + inset, sy, 740 - inset * 2, 46, s % 2 === 0 ? '#202631' : '#191E28', 3, '#06080D');
      g.strokeStyle = 'rgba(120,160,200,0.18)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(ox + 185 + inset, sy + 6);
      g.lineTo(ox + 895 - inset, sy + 6);
      g.stroke();
    }
  } else if (key === 'mahzen_duvar_isimler') {
    // Heavily aged, cracked, moss-stained granite cellar wall with damp moisture streaks & iron wall ring
    g.fillStyle = '#0D1017';
    g.fillRect(0, 0, W, H);
    for (let row = 0; row < 22; row++) {
      const y = row * 108;
      const shift = row % 2 === 0 ? 68 : 0;
      for (let x = -80 + shift; x < W + 80; x += 210) {
        const tone = 15 + Math.floor(rnd() * 14);
        drawPanelRect(g, x, y, 204, 102, `rgb(${tone},${tone + 4},${tone + 9})`, 3.5, '#04060A');
      }
    }
    // Deep weathered cracks, damp seepage & lichen patches
    for (let i = 0; i < 12; i++) {
      const sx = ox + 50 + rnd() * 960;
      const sy = oy + 90 + rnd() * 680;
      const mg = g.createLinearGradient(sx, sy, sx, sy + 620);
      mg.addColorStop(0, 'rgba(3,5,9,0.85)');
      mg.addColorStop(1, 'rgba(3,5,9,0)');
      g.fillStyle = mg;
      g.fillRect(sx, sy, 42 + rnd() * 88, 620);
      g.fillStyle = 'rgba(24,42,24,0.28)';
      g.beginPath();
      g.ellipse(sx + 25, sy + 90, 38 + rnd() * 35, 18 + rnd() * 22, rnd(), 0, Math.PI * 2);
      g.fill();
    }
    // Rusted iron prison ring bolted into upper left stone
    g.strokeStyle = '#3C2318';
    g.lineWidth = 10;
    g.beginPath();
    g.arc(ox + 150, oy + 620, 34, 0, Math.PI * 2);
    g.stroke();
  } else if (key === 'mahzen_kirik_muhur') {
    // Ancient, spooky subterranean stone chamber opening into a deep receding mountain tunnel
    g.fillStyle = '#05070C';
    g.fillRect(0, 0, W, H);
    for (let row = 0; row < 20; row++) {
      const y = row * 114;
      const shift = row % 2 === 0 ? 75 : 0;
      for (let x = -60 + shift; x < W + 60; x += 220) {
        const tone = 14 + Math.floor(rnd() * 11);
        drawPanelRect(g, x, y, 214, 108, `rgb(${tone},${tone + 4},${tone + 9})`, 3.5, '#030508');
      }
    }
    // Mold patches, cobwebs & crumbling mortar cracks on vault
    for (let m = 0; m < 10; m++) {
      g.fillStyle = 'rgba(24,42,25,0.32)';
      g.beginPath();
      g.ellipse(ox + 60 + rnd() * 960, oy + 260 + rnd() * 1100, 48 + rnd() * 44, 22 + rnd() * 24, rnd(), 0, Math.PI * 2);
      g.fill();
    }
    // Cracked uneven stone floor slabs + dark water puddle
    drawPanelRect(g, 0, oy + 1435, W, H - (oy + 1435), '#0F131A', 4, '#030407');
    g.fillStyle = 'rgba(18,30,48,0.65)';
    g.beginPath();
    g.ellipse(ox + 540, oy + 1525, 295, 38, 0, 0, Math.PI * 2);
    g.fill();
    for (let fx = ox - 80; fx < ox + 1160; fx += 140) {
      g.strokeStyle = '#04060A';
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(fx, oy + 1435);
      g.lineTo(fx - 65, H);
      g.stroke();
    }
    // Deep rock-hewn arched mountain tunnel receding smoothly into pitch-black darkness behind the monolith
    const tx = ox + 540;
    const archCenterY = oy + 815;
    const archRadius = 355;
    const floorY = oy + 1435;

    // Outer stone tunnel frame recess
    g.fillStyle = '#030509';
    g.beginPath();
    g.moveTo(tx - archRadius - 35, floorY);
    g.lineTo(tx - archRadius - 35, archCenterY);
    g.arc(tx, archCenterY, archRadius + 35, Math.PI, 0);
    g.lineTo(tx + archRadius + 35, floorY);
    g.closePath();
    g.fill();

    // Inner deep gradient receding into cold mountain darkness
    const tunVoid = g.createRadialGradient(tx, oy + 1050, 26, tx, oy + 1015, 430);
    tunVoid.addColorStop(0, '#010103');
    tunVoid.addColorStop(0.5, '#05080E');
    tunVoid.addColorStop(0.84, '#0E141E');
    tunVoid.addColorStop(1, '#18212E');
    g.fillStyle = tunVoid;
    g.beginPath();
    g.moveTo(tx - archRadius, floorY);
    g.lineTo(tx - archRadius, archCenterY);
    g.arc(tx, archCenterY, archRadius, Math.PI, 0);
    g.lineTo(tx + archRadius, floorY);
    g.closePath();
    g.fill();

    // Wet perspective stone floor leading deep inside the mountain passage
    g.save();
    g.beginPath();
    g.moveTo(tx - archRadius, floorY);
    g.lineTo(tx - archRadius, archCenterY);
    g.arc(tx, archCenterY, archRadius, Math.PI, 0);
    g.lineTo(tx + archRadius, floorY);
    g.closePath();
    g.clip();
    g.fillStyle = '#090E16';
    g.beginPath();
    g.moveTo(tx - archRadius, floorY);
    g.lineTo(tx - 65, oy + 1110);
    g.lineTo(tx + 65, oy + 1110);
    g.lineTo(tx + archRadius, floorY);
    g.closePath();
    g.fill();

    // Perspective receding stone ribs inside the tunnel mouth
    for (let arch = 1; arch <= 6; arch++) {
      const u = arch / 6;
      const rad = lerp(archRadius - 10, 62, u);
      const ay = lerp(archCenterY, oy + 965, u);
      const botY = lerp(floorY, oy + 1135, u);
      const tone = Math.max(4, Math.floor(26 - arch * 3.5));
      g.strokeStyle = `rgb(${tone},${tone + 5},${tone + 11})`;
      g.lineWidth = lerp(22, 5, u);
      g.beginPath();
      g.moveTo(tx - rad, botY);
      g.lineTo(tx - rad, ay);
      g.arc(tx, ay, rad, Math.PI, 0);
      g.lineTo(tx + rad, botY);
      g.stroke();
    }
    g.restore();

    // Multi-stone arched voussoir blocks framing the rough-hewn tunnel mouth
    for (let v = 0; v < 13; v++) {
      const a1 = Math.PI + (v / 13) * Math.PI;
      const a2 = Math.PI + ((v + 1) / 13) * Math.PI;
      const rIn = archRadius - 4;
      const rOut = archRadius + 46 + (v % 2) * 8;
      const tone = 22 + (v % 3) * 5;
      g.fillStyle = `rgb(${tone},${tone + 5},${tone + 11})`;
      g.strokeStyle = '#030508';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(tx, archCenterY, rOut, a1, a2);
      g.arc(tx, archCenterY, rIn, a2, a1, true);
      g.closePath();
      g.fill();
      g.stroke();
    }
    // Side stone jamb blocks along left & right edges of the arch
    for (let j = 0; j < 6; j++) {
      const jy = archCenterY + j * 102;
      const toneL = 18 + (j % 2) * 5;
      drawPanelRect(g, tx - archRadius - 44, jy, 48, 98, `rgb(${toneL},${toneL + 4},${toneL + 9})`, 3.5, '#030508');
      drawPanelRect(g, tx + archRadius - 4, jy, 48, 98, `rgb(${toneL + 2},${toneL + 6},${toneL + 11})`, 3.5, '#030508');
    }
  } else if (key === 'mahzen_avci_kose') {
    // Spooky damp corner of the ancient stone cellar: distinct left wall + back wall meeting in crisp 90-deg corner!
    g.fillStyle = '#070A10';
    g.fillRect(0, 0, W, H);
    // Left angled cellar wall
    for (let row = 0; row < 18; row++) {
      const y = row * 105;
      for (let x = -40; x < ox + 520; x += 195) {
        const tone = 14 + Math.floor(rnd() * 10);
        drawPanelRect(g, x, y, 188, 99, `rgb(${tone},${tone + 4},${tone + 9})`, 3, '#04060A');
      }
      // Right-back wall meeting at corner (x = ox + 540)
      for (let x = ox + 520; x < W + 60; x += 195) {
        const tone = 19 + Math.floor(rnd() * 11);
        drawPanelRect(g, x, y, 188, 99, `rgb(${tone},${tone + 5},${tone + 11})`, 3, '#04060A');
      }
    }
    // Vertical room-corner shadow crease + rusted iron chain + moss
    g.strokeStyle = '#030408';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(ox + 520, 0);
    g.lineTo(ox + 520, oy + 1465);
    g.stroke();
    const cornerShadow = g.createLinearGradient(ox + 420, 0, ox + 620, 0);
    cornerShadow.addColorStop(0, 'rgba(3,4,8,0)');
    cornerShadow.addColorStop(0.5, 'rgba(2,3,7,0.86)');
    cornerShadow.addColorStop(1, 'rgba(3,4,8,0)');
    g.fillStyle = cornerShadow;
    g.fillRect(ox + 420, 0, 200, oy + 1465);
    for (let m = 0; m < 8; m++) {
      g.fillStyle = 'rgba(24,42,24,0.34)';
      g.beginPath();
      g.ellipse(ox + 160 + rnd() * 760, oy + 320 + rnd() * 1080, 44 + rnd() * 38, 18 + rnd() * 20, rnd(), 0, Math.PI * 2);
      g.fill();
    }
    // Rusted iron chain hanging beside corner
    g.strokeStyle = '#3B2318';
    g.lineWidth = 6;
    for (let cy = oy + 520; cy < oy + 960; cy += 28) {
      g.beginPath();
      g.ellipse(ox + 855, cy, 8, 16, 0, 0, Math.PI * 2);
      g.stroke();
    }
    drawPanelRect(g, 0, oy + 1465, W, H - (oy + 1465), '#0F131B', 4, '#040508');
    // Rotten shattered crate wood & rubble along far edge
    drawPanelRect(g, ox + 830, oy + 1375, 190, 90, '#221710', 3, '#06080C');
  } else if (key === 'mahzen_yarik_ses') {
    // Weathered collapsed stone ceiling & ventilation fissure with fractured mortar & damp rock strata
    g.fillStyle = '#080B12';
    g.fillRect(0, 0, W, H);
    for (let row = 0; row < 18; row++) {
      const y = row * 112;
      const shift = row % 2 === 0 ? 70 : 0;
      for (let x = -60 + shift; x < W + 60; x += 210) {
        const tone = 16 + Math.floor(rnd() * 12);
        drawPanelRect(g, x, y, 204, 106, `rgb(${tone},${tone + 4},${tone + 10})`, 3.5, '#04060A');
      }
    }
    for (let m = 0; m < 10; m++) {
      g.fillStyle = 'rgba(25,42,24,0.3)';
      g.beginPath();
      g.ellipse(ox + 80 + rnd() * 920, oy + 240 + rnd() * 1180, 45 + rnd() * 42, 20 + rnd() * 20, rnd(), 0, Math.PI * 2);
      g.fill();
    }
    // Fractured ceiling vault lintel beam sagging above the vent opening
    drawPanelRect(g, ox + 120, oy + 315, 840, 76, '#232A35', 4.5, '#05070B');
  } else if (key === 'mahzen_final_secim_ep7') {
    // Trapped aged subterranean chamber: left wet stairs up to slammed iron hatch, right deep arched rocky mountain tunnel
    g.fillStyle = '#04070C';
    g.fillRect(0, 0, W, H);
    for (let row = 0; row < 17; row++) {
      const y = row * 108;
      const shift = row % 2 === 0 ? 55 : 0;
      for (let x = -60 + shift; x < W + 60; x += 200) {
        const tone = 14 + Math.floor(rnd() * 10);
        drawPanelRect(g, x, y, 194, 102, `rgb(${tone},${tone + 4},${tone + 9})`, 3, '#030508');
      }
    }
    for (let m = 0; m < 8; m++) {
      g.fillStyle = 'rgba(24,42,24,0.3)';
      g.beginPath();
      g.ellipse(ox + 80 + rnd() * 920, oy + 320 + rnd() * 1080, 44 + rnd() * 38, 18 + rnd() * 18, rnd(), 0, Math.PI * 2);
      g.fill();
    }
    drawPanelRect(g, 0, oy + 1470, W, H - (oy + 1470), '#0E1219', 4, '#030407');
    // Left: ascending weathered stone stairs capped by slammed dark iron hatch
    for (let s = 0; s < 6; s++) {
      drawPanelRect(g, ox + 45 + s * 28, oy + 960 + s * 84, 240, 52, '#1F2530', 3, '#05070C');
    }
    drawPanelRect(g, ox + 20, oy + 835, 310, 62, '#242932', 5, '#06080C');
    // Right: eerie rough-hewn mountain tunnel with faintly visible jagged rock arches receding to a pitch-black end
    const tx = ox + 838;
    const vanishY = oy + 1125;
    drawPanelRect(g, ox + 635, oy + 735, 405, 735, '#121822', 5, '#04060A');
    const tunGrad = g.createRadialGradient(tx, vanishY, 18, tx, vanishY, 340);
    tunGrad.addColorStop(0, '#010103');
    tunGrad.addColorStop(0.42, '#06080E');
    tunGrad.addColorStop(0.78, '#131A25');
    tunGrad.addColorStop(1, '#1E2736');
    g.fillStyle = tunGrad;
    g.fillRect(ox + 642, oy + 742, 391, 722);

    // Wet rocky tunnel floor receding cleanly toward the pitch-black vanishing point
    g.fillStyle = '#0B1018';
    g.beginPath();
    g.moveTo(ox + 642, oy + 1468);
    g.lineTo(tx - 38, oy + 1235);
    g.lineTo(tx + 38, oy + 1235);
    g.lineTo(ox + 1033, oy + 1468);
    g.closePath();
    g.fill();

    // Jagged receding stone arch ribs + hanging damp stalactites (fading gradually into pitch darkness)
    for (let arch = 1; arch <= 6; arch++) {
      const inset = arch * 26;
      const tone = Math.max(3, 27 - arch * 4);
      const ay = oy + 935 + arch * 28;
      const rad = Math.max(34, 194 - inset);
      g.strokeStyle = `rgb(${tone},${tone + 5},${tone + 11})`;
      g.lineWidth = Math.max(4, 13 - arch * 1.4);
      g.beginPath();
      g.arc(tx, ay, rad, Math.PI, 0);
      g.stroke();
      g.beginPath();
      g.moveTo(tx - rad, ay);
      g.lineTo(tx - rad + 4, oy + 1464 - arch * 36);
      g.moveTo(tx + rad, ay);
      g.lineTo(tx + rad - 4, oy + 1464 - arch * 36);
      g.stroke();
    }
    // Outer jagged rock overhang & stalactite teeth at tunnel entrance
    g.fillStyle = '#1B222D';
    g.strokeStyle = '#05070B';
    g.lineWidth = 3;
    for (const [sx, sy, sw, sh] of [
      [ox + 685, oy + 785, 22, 46],
      [ox + 760, oy + 752, 26, 58],
      [ox + 912, oy + 764, 24, 52],
    ]) {
      g.beginPath();
      g.moveTo(sx - sw * 0.5, sy);
      g.lineTo(sx + sw * 0.5, sy);
      g.lineTo(sx + 2, sy + sh);
      g.closePath();
      g.fill();
      g.stroke();
    }
  } else if (key === 'mahzen_dev_labirent') {
    // Massive icy underground limestone labyrinth: towering stone pillars, receding tunnels, rusted cages, rotting wood supports
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#020408');
    bg.addColorStop(0.45, '#070C14');
    bg.addColorStop(0.85, '#0B121D');
    bg.addColorStop(1, '#04070C');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    // Rough cavern wall masonry courses in deep shadow
    for (let row = 0; row < 18; row++) {
      const y = row * 110;
      const shift = row % 2 === 0 ? 60 : 0;
      for (let x = -50 + shift; x < W + 50; x += 210) {
        const tone = 11 + Math.floor(rnd() * 9);
        drawPanelRect(g, x, y, 204, 104, `rgb(${tone},${tone + 4},${tone + 10})`, 3, '#020407');
      }
    }

    // Distant receding black tunnel arches in background
    for (const [ax, ay, aw, ah] of [
      [ox + 260, oy + 780, 210, 560],
      [ox + 680, oy + 720, 270, 620],
    ]) {
      const tGrad = g.createRadialGradient(ax + aw * 0.5, ay + ah * 0.45, 10, ax + aw * 0.5, ay + ah * 0.45, ah * 0.7);
      tGrad.addColorStop(0, '#010103');
      tGrad.addColorStop(0.65, '#04070C');
      tGrad.addColorStop(1, '#0D131D');
      g.fillStyle = tGrad;
      g.beginPath();
      g.moveTo(ax, ay + ah);
      g.lineTo(ax, ay + aw * 0.5);
      g.arc(ax + aw * 0.5, ay + aw * 0.5, aw * 0.5, Math.PI, 0);
      g.lineTo(ax + aw, ay + ah);
      g.closePath();
      g.fill();
      g.strokeStyle = '#030509';
      g.lineWidth = 6;
      g.stroke();
    }

    // Thick rough limestone pillars supporting the subterranean vault
    for (const [px, pw] of [
      [ox + 45, 130],
      [ox + 495, 145],
      [ox + 915, 135],
    ]) {
      drawPanelRect(g, px, oy + 120, pw, 1360, '#141A24', 5, '#030508');
      for (let ry = oy + 190; ry < oy + 1440; ry += 140) {
        g.strokeStyle = '#06090F';
        g.lineWidth = 3.5;
        g.beginPath();
        g.moveTo(px + 6, ry);
        g.lineTo(px + pw - 6, ry + (rnd() - 0.5) * 14);
        g.stroke();
      }
    }

    // Rotting timber ceiling joists & angled mine struts
    drawPanelRect(g, ox + 20, oy + 230, 1040, 52, '#2B1F17', 4, '#05070B');
    drawPanelRect(g, ox + 175, oy + 282, 42, 460, '#261B14', 3, '#05070B');
    drawPanelRect(g, ox + 860, oy + 282, 42, 440, '#261B14', 3, '#05070B');

    // Hanging rusted iron chains & silhouettes of cages in upper vault
    g.strokeStyle = '#33241D';
    g.lineWidth = 5;
    for (const [cx, cy] of [
      [ox + 335, oy + 470],
      [ox + 775, oy + 430],
    ]) {
      g.beginPath();
      g.moveTo(cx, oy + 260);
      g.lineTo(cx, cy);
      g.stroke();
      drawPanelRect(g, cx - 55, cy, 110, 145, 'rgba(6,9,14,0.86)', 4, '#2A1B14');
      for (let bx = cx - 35; bx <= cx + 35; bx += 22) {
        g.beginPath();
        g.moveTo(bx, cy);
        g.lineTo(bx, cy + 145);
        g.stroke();
      }
    }

    // Freezing limestone stalactites & wet glistening cavern floor
    g.fillStyle = '#19222E';
    for (let i = 0; i < 14; i++) {
      const sx = ox + 55 + i * 74;
      const sh = 42 + (i % 3) * 34;
      g.beginPath();
      g.moveTo(sx - 12, oy + 278);
      g.lineTo(sx + 12, oy + 278);
      g.lineTo(sx + 2, oy + 278 + sh);
      g.closePath();
      g.fill();
    }
    drawPanelRect(g, 0, oy + 1475, W, H - (oy + 1475), '#0B1018', 4, '#020407');
    for (let p = 0; p < 5; p++) {
      g.fillStyle = 'rgba(28,44,64,0.34)';
      g.beginPath();
      g.ellipse(ox + 160 + p * 195, oy + 1575 + (p % 2) * 35, 95, 18, 0, 0, Math.PI * 2);
      g.fill();
    }
  } else if (key === 'mahzen_koridor_ep8') {
    // Cinematic 1-point perspective subterranean stone corridor with coursed stone walls, vaulted arch ribs & wet flagstones
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#020408');
    bg.addColorStop(0.45, '#070C15');
    bg.addColorStop(1, '#03050A');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    const vx = ox + 540;
    const vy = oy + 845;
    const nearHW = 540;
    const farHW = 148;
    const nearTopY = oy + 140;
    const farTopY = vy - 185;
    const nearBotY = oy + 1620;
    const farBotY = vy + 185;

    // Converging perspective ceiling vault & side masonry walls (8 depth bands)
    for (let seg = 0; seg < 8; seg++) {
      const u1 = seg / 8;
      const u2 = (seg + 1) / 8;
      const hw1 = lerp(nearHW, farHW, u1);
      const hw2 = lerp(nearHW, farHW, u2);
      const ty1 = lerp(nearTopY, farTopY, u1);
      const ty2 = lerp(nearTopY, farTopY, u2);
      const by1 = lerp(nearBotY, farBotY, u1);
      const by2 = lerp(nearBotY, farBotY, u2);
      const wallTone = Math.max(6, Math.floor(27 - seg * 2.5));

      // Side perspective masonry courses (4 stacked courses per depth band)
      for (let row = 0; row < 4; row++) {
        const r1 = row / 4;
        const r2 = (row + 1) / 4;
        const ly1 = lerp(ty1 + hw1 * 0.42, by1, r1);
        const ly2 = lerp(ty1 + hw1 * 0.42, by1, r2);
        const ry1 = lerp(ty2 + hw2 * 0.42, by2, r1);
        const ry2 = lerp(ty2 + hw2 * 0.42, by2, r2);
        const shade = wallTone + ((seg + row) % 2 === 0 ? 3 : -2);

        // Left wall block
        g.fillStyle = `rgb(${shade},${shade + 5},${shade + 11})`;
        g.strokeStyle = '#030508';
        g.lineWidth = Math.max(2, 4.5 - seg * 0.35);
        g.beginPath();
        g.moveTo(vx - hw1, ly1);
        g.lineTo(vx - hw2, ry1);
        g.lineTo(vx - hw2, ry2);
        g.lineTo(vx - hw1, ly2);
        g.closePath();
        g.fill();
        g.stroke();

        // Right wall block
        g.fillStyle = `rgb(${shade - 1},${shade + 4},${shade + 10})`;
        g.beginPath();
        g.moveTo(vx + hw1, ly1);
        g.lineTo(vx + hw2, ry1);
        g.lineTo(vx + hw2, ry2);
        g.lineTo(vx + hw1, ly2);
        g.closePath();
        g.fill();
        g.stroke();
      }
    }

    // Wet perspective cobblestone floor & dark glistening water reflections
    const floorGrad = g.createLinearGradient(0, farBotY, 0, nearBotY);
    floorGrad.addColorStop(0, '#04060B');
    floorGrad.addColorStop(0.5, '#090F18');
    floorGrad.addColorStop(1, '#101824');
    g.fillStyle = floorGrad;
    g.beginPath();
    g.moveTo(vx - nearHW, nearBotY);
    g.lineTo(vx - farHW, farBotY);
    g.lineTo(vx + farHW, farBotY);
    g.lineTo(vx + nearHW, nearBotY);
    g.closePath();
    g.fill();

    // Flagstone perspective grid lines
    g.strokeStyle = 'rgba(3, 5, 9, 0.85)';
    g.lineWidth = 3;
    for (let f = -4; f <= 4; f++) {
      g.beginPath();
      g.moveTo(vx + f * (nearHW / 4.5), nearBotY);
      g.lineTo(vx + f * (farHW / 4.5), farBotY);
      g.stroke();
    }
    for (let row = 1; row <= 6; row++) {
      const u = Math.pow(row / 7, 1.4);
      const ry = lerp(farBotY, nearBotY, u);
      const rhw = lerp(farHW, nearHW, u);
      g.beginPath();
      g.moveTo(vx - rhw, ry);
      g.lineTo(vx + rhw, ry);
      g.stroke();
    }

    // Specular ice-blue water puddles & damp patches along corridor floor
    for (let p = 0; p < 5; p++) {
      const py = oy + 1080 + p * 115;
      const px = vx + (p % 2 === 0 ? -55 : 65);
      const pw = 75 + p * 26;
      const pg = g.createRadialGradient(px, py, 6, px, py, pw);
      pg.addColorStop(0, 'rgba(54, 88, 124, 0.36)');
      pg.addColorStop(0.7, 'rgba(18, 32, 50, 0.25)');
      pg.addColorStop(1, 'rgba(5, 10, 18, 0)');
      g.fillStyle = pg;
      g.beginPath();
      g.ellipse(px, py, pw, 16 + p * 4, 0, 0, Math.PI * 2);
      g.fill();
    }

    // Heavy stone vault arch ribs receding overhead
    for (let r = 0; r < 6; r++) {
      const u = r / 6;
      const hw = lerp(nearHW - 15, farHW, u);
      const archY = lerp(nearTopY, farTopY, u) + hw * 0.44;
      const botY = lerp(nearBotY, farBotY, u);
      const tone = Math.max(7, Math.floor(28 - r * 3.4));
      g.strokeStyle = '#030508';
      g.lineWidth = lerp(42, 14, u);
      g.beginPath();
      g.moveTo(vx - hw, botY);
      g.lineTo(vx - hw, archY);
      g.arc(vx, archY, hw, Math.PI, 0);
      g.lineTo(vx + hw, botY);
      g.stroke();

      g.strokeStyle = `rgb(${tone},${tone + 5},${tone + 12})`;
      g.lineWidth = lerp(30, 9, u);
      g.stroke();
    }

    // Distant arched timber-framed exit doorway into the vast cold cavern beyond
    const exitHaze = g.createRadialGradient(vx, vy + 10, 12, vx, vy + 10, 210);
    exitHaze.addColorStop(0, 'rgba(34, 54, 80, 0.32)');
    exitHaze.addColorStop(0.65, 'rgba(10, 18, 28, 0.18)');
    exitHaze.addColorStop(1, 'rgba(2, 4, 8, 0)');
    g.fillStyle = exitHaze;
    g.fillRect(vx - 210, vy - 200, 420, 420);

    g.fillStyle = '#020408';
    g.beginPath();
    g.moveTo(vx - 132, farBotY);
    g.lineTo(vx - 132, vy - 60);
    g.arc(vx, vy - 60, 132, Math.PI, 0);
    g.lineTo(vx + 132, farBotY);
    g.closePath();
    g.fill();
    // Timber lintel & support posts around distant corridor doorway
    drawPanelRect(g, vx - 144, vy - 188, 288, 26, '#2E1F15', 3, '#050403');
    drawPanelRect(g, vx - 144, vy - 165, 24, 350, '#2A1C13', 3, '#050403');
    drawPanelRect(g, vx + 120, vy - 165, 24, 350, '#2A1C13', 3, '#050403');
  } else if (key === 'mahzen_kafes_detay') {
    // Tight cavern alcove around rusted iron holding cage & damp mossy stonework
    g.fillStyle = '#04070B';
    g.fillRect(0, 0, W, H);
    for (let row = 0; row < 17; row++) {
      const y = row * 108;
      const shift = row % 2 === 0 ? 52 : 0;
      for (let x = -40 + shift; x < W + 40; x += 196) {
        const tone = 14 + Math.floor(rnd() * 11);
        drawPanelRect(g, x, y, 190, 102, `rgb(${tone},${tone + 4},${tone + 9})`, 3, '#030508');
      }
    }
    drawPanelRect(g, ox + 115, oy + 390, 850, 990, '#070A10', 6, '#1E1512');
    // Heavy rusted vertical prison bars
    for (let bx = ox + 175; bx <= ox + 905; bx += 78) {
      drawPanelRect(g, bx - 7, oy + 395, 14, 980, '#382218', 2.5, '#090605');
    }
    // Horizontal cross-rivet iron straps
    drawPanelRect(g, ox + 115, oy + 620, 850, 26, '#3B251B', 3, '#090605');
    drawPanelRect(g, ox + 115, oy + 1090, 850, 26, '#3B251B', 3, '#090605');
    drawPanelRect(g, 0, oy + 1380, W, H - (oy + 1380), '#0C1118', 4, '#030407');
  } else if (key === 'mahzen_iki_yol_ep8') {
    // Split subterranean crossroads framed above y=1020 so A/B choice cards stay unobstructed below
    g.fillStyle = '#03060B';
    g.fillRect(0, 0, W, H);
    for (let row = 0; row < 18; row++) {
      const y = row * 108;
      const shift = row % 2 === 0 ? 55 : 0;
      for (let x = -40 + shift; x < W + 40; x += 200) {
        const tone = 13 + Math.floor(rnd() * 9);
        drawPanelRect(g, x, y, 194, 102, `rgb(${tone},${tone + 4},${tone + 9})`, 3, '#020407');
      }
    }

    // Left corridor: HALF-FLOODED icy cistern arch (water rises halfway up the tunnel opening!)
    const lx = ox + 245;
    const archTopY = oy + 435;
    const floorY = oy + 970;
    const halfWaterY = oy + 715; // exact 50% height of the left arched corridor!
    const lGrad = g.createRadialGradient(lx, oy + 640, 16, lx, oy + 640, 290);
    lGrad.addColorStop(0, '#010204');
    lGrad.addColorStop(0.55, '#070E18');
    lGrad.addColorStop(1, '#121C29');
    g.fillStyle = lGrad;
    g.beginPath();
    g.moveTo(ox + 45, floorY);
    g.lineTo(ox + 45, archTopY + 195);
    g.arc(lx, archTopY + 195, 200, Math.PI, 0);
    g.lineTo(ox + 445, floorY);
    g.closePath();
    g.fill();
    g.strokeStyle = '#04060A';
    g.lineWidth = 6;
    g.stroke();

    // Submerged damp stonework dimly visible beneath the freezing water line
    g.save();
    g.beginPath();
    g.rect(ox + 48, halfWaterY, 394, floorY - halfWaterY);
    g.clip();
    for (let s = 0; s < 3; s++) {
      drawPanelRect(g, ox + 75 + s * 22, halfWaterY + 35 + s * 68, 340 - s * 44, 52, '#0A1926', 2, '#040D15');
    }
    const waterGrad = g.createLinearGradient(0, halfWaterY, 0, floorY);
    waterGrad.addColorStop(0, 'rgba(18, 62, 92, 0.84)');
    waterGrad.addColorStop(0.35, 'rgba(11, 38, 62, 0.90)');
    waterGrad.addColorStop(1, 'rgba(5, 19, 34, 0.96)');
    g.fillStyle = waterGrad;
    g.fillRect(ox + 48, halfWaterY, 394, floorY - halfWaterY);
    // Bright crisp icy meniscus waterline halfway up the passage
    g.strokeStyle = 'rgba(165, 222, 250, 0.72)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(ox + 48, halfWaterY + 2);
    g.lineTo(ox + 442, halfWaterY + 2);
    g.stroke();
    g.restore();

    // Right corridor: ascending mine timber ramp with hanging iron chains (y=420..980)
    const rx = ox + 835;
    const rGrad = g.createRadialGradient(rx, oy + 660, 16, rx, oy + 660, 270);
    rGrad.addColorStop(0, '#04060A');
    rGrad.addColorStop(0.65, '#111824');
    rGrad.addColorStop(1, '#1B2534');
    g.fillStyle = rGrad;
    g.beginPath();
    g.moveTo(ox + 640, oy + 960);
    g.lineTo(ox + 640, oy + 585);
    g.arc(rx, oy + 585, 195, Math.PI, 0);
    g.lineTo(ox + 1030, oy + 960);
    g.closePath();
    g.fill();
    g.strokeStyle = '#04060A';
    g.lineWidth = 6;
    g.stroke();
    // Ascending muddy timber ramp planks on right
    for (let s = 0; s < 5; s++) {
      drawPanelRect(
        g,
        ox + 668 + s * 18,
        oy + 900 - s * 42,
        320 - s * 28,
        36,
        '#34251B',
        3,
        '#070504'
      );
    }
    // Central rough stone divider spur & damp foreground rock floor
    drawPanelRect(g, ox + 455, oy + 460, 170, 520, '#171E2A', 5, '#04060A');
    drawPanelRect(g, 0, oy + 975, W, H - (oy + 975), '#0B1018', 4, '#030407');
  } else if (key === 'mahzen_ic_cep_kanit') {
    // Macro cold subterranean slate stone wall & dark fabric vignette backdrop
    const bg = g.createRadialGradient(W * 0.5, H * 0.48, 80, W * 0.5, H * 0.48, 980);
    bg.addColorStop(0, '#18212E');
    bg.addColorStop(0.65, '#0B1018');
    bg.addColorStop(1, '#020408');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    for (let row = 0; row < 18; row++) {
      const y = row * 124;
      const shift = row % 2 === 0 ? 64 : 0;
      for (let x = -40 + shift; x < W + 40; x += 220) {
        const tone = 11 + Math.floor(rnd() * 8);
        drawPanelRect(g, x, y, 212, 118, `rgb(${tone},${tone + 4},${tone + 9})`, 2.5, 'rgba(3,5,9,0.72)');
      }
    }
  } else if (key === 'mahzen_rampa_aksiyon') {
    // Subterranean chasm shaft: bottomless dark abyss below, solid limestone ledge left/right & heavy ceiling beam anchors
    g.fillStyle = '#020408';
    g.fillRect(0, 0, W, H);
    const chasmGrad = g.createLinearGradient(0, 0, 0, H);
    chasmGrad.addColorStop(0, '#04070D');
    chasmGrad.addColorStop(0.45, '#0D1521');
    chasmGrad.addColorStop(1, '#010205');
    g.fillStyle = chasmGrad;
    g.fillRect(0, 0, W, H);
    // Wet limestone cavern wall on upper-right & behind chasm
    for (let row = 0; row < 19; row++) {
      const y = row * 114;
      const shift = row % 2 === 0 ? 50 : 0;
      for (let x = ox + 340 + shift; x < W + 40; x += 190) {
        const tone = 14 + Math.floor(rnd() * 9);
        drawPanelRect(g, x, y, 184, 108, `rgb(${tone},${tone + 4},${tone + 10})`, 3, '#030509');
      }
    }
    // Deep abyss chasm gradient in center-left below bridge
    const abyssL = g.createLinearGradient(0, oy + 300, 0, H);
    abyssL.addColorStop(0, 'rgba(2,4,9,0.2)');
    abyssL.addColorStop(0.55, 'rgba(3,7,14,0.86)');
    abyssL.addColorStop(1, '#010204');
    g.fillStyle = abyssL;
    g.fillRect(0, oy + 320, ox + 520, H - (oy + 320));
    // Solid entry rock shelf on bottom-left (supports lower ramp start) & top-right terrace shelf
    drawPanelRect(g, 0, oy + 1555, ox + 215, H - (oy + 1555), '#17202D', 4, '#030508');
    drawPanelRect(g, ox + 900, oy + 1125, W - (ox + 900), H - (oy + 1125), '#17202D', 4, '#030508');
    // Heavy overhead dark timber cross-beams & iron chain anchor plates
    for (let b = 0; b < 4; b++) {
      drawPanelRect(g, ox - 40, oy + 130 + b * 105, W - ox + 80, 40, '#1C140E', 4, '#030406');
    }
  } else if (key === 'mahzen_vinc_odasi') {
    // High-vaulted old stone winch room beneath snowy Taurus plateau
    // CRITICAL GROUNDING FIX: Solid dressed stone floor spans ALL across foreground (x=0..1080, y=1295..1920),
    // while the deep abyss pit sits carved cleanly in the back-right behind a solid stone rim curb!
    g.fillStyle = '#03050A';
    g.fillRect(0, 0, W, H);
    for (let row = 0; row < 14; row++) {
      const y = row * 110;
      const shift = row % 2 === 0 ? 58 : 0;
      for (let x = -40 + shift; x < W + 40; x += 205) {
        const tone = 14 + Math.floor(rnd() * 9);
        drawPanelRect(g, x, y, 198, 104, `rgb(${tone},${tone + 5},${tone + 10})`, 3, '#030508');
      }
    }
    // High vaulted stone ceiling ribs
    for (let a = 0; a < 3; a++) {
      const rx = ox + 170 + a * 370;
      drawPanelRect(g, rx - 32, oy + 60, 64, 1235, '#121822', 4, '#030407');
    }
    // Deep abyss pit shaft carved on back-right (x=665..1055, y=820..1295) behind solid stone rim
    const pitGrad = g.createLinearGradient(0, oy + 780, 0, oy + 1320);
    pitGrad.addColorStop(0, '#010205');
    pitGrad.addColorStop(0.5, '#020408');
    pitGrad.addColorStop(1, '#090E18');
    g.fillStyle = pitGrad;
    g.fillRect(ox + 665, oy + 780, 415, 535);
    g.strokeStyle = '#030509';
    g.lineWidth = 6;
    g.strokeRect(ox + 665, oy + 780, 415, 535);
    // Low stone guard curb lip along front of pit (y=1278..1315)
    drawPanelRect(g, ox + 655, oy + 1272, 430, 42, '#232F42', 4, '#04060A');
    // FULL-WIDTH solid perspective stone floor spanning x=0..W across entire foreground (y=1295..H)
    const floorGrad = g.createLinearGradient(0, oy + 1295, 0, H);
    floorGrad.addColorStop(0, '#1B2534');
    floorGrad.addColorStop(0.35, '#151D2A');
    floorGrad.addColorStop(1, '#0C111A');
    g.fillStyle = floorGrad;
    g.fillRect(0, oy + 1295, W, H - (oy + 1295));
    // Perspective dressed stone floor tiles & mortar grooves across full foreground
    g.strokeStyle = 'rgba(4, 7, 13, 0.72)';
    g.lineWidth = 3.5;
    for (let fy = oy + 1300; fy < H; fy += 85) {
      g.beginPath();
      g.moveTo(0, fy);
      g.lineTo(W, fy);
      g.stroke();
    }
    for (let i = 0; i < 10; i++) {
      const topX = ox + i * 135;
      const botX = ox + 540 + (topX - (ox + 540)) * 1.45;
      g.beginPath();
      g.moveTo(topX, oy + 1295);
      g.lineTo(botX, H);
      g.stroke();
    }
  } else if (key === 'mahzen_kuyu_kenari') {
    // Vertigo downward perspective from stone platform rim straight down into dark abyss pit
    g.fillStyle = '#010204';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#0E1520';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(ox + 260, 0);
    g.lineTo(ox + 375, H);
    g.lineTo(0, H);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(W, 0);
    g.lineTo(ox + 820, 0);
    g.lineTo(ox + 705, H);
    g.lineTo(W, H);
    g.closePath();
    g.fill();
    g.strokeStyle = '#030509';
    g.lineWidth = 4;
    for (let sy = 140; sy < H; sy += 130) {
      g.beginPath();
      g.moveTo(0, sy);
      g.lineTo(ox + 370, sy + 28);
      g.moveTo(W, sy);
      g.lineTo(ox + 710, sy + 28);
      g.stroke();
    }
    drawPanelRect(g, ox - 40, oy + 80, W - ox + 80, 290, '#1B2433', 5, '#030508');
    drawPanelRect(g, ox - 40, oy + 335, W - ox + 80, 48, '#263347', 4, '#030508');
  } else if (key === 'mahzen_vinc_final_ep9') {
    // Final A vs B symmetrical winch room framed strictly above y=1020 so A/B choice cards stay unobstructed below
    g.fillStyle = '#03050A';
    g.fillRect(0, 0, W, H);
    for (let row = 0; row < 18; row++) {
      const y = row * 108;
      const shift = row % 2 === 0 ? 52 : 0;
      for (let x = -40 + shift; x < W + 40; x += 196) {
        const tone = 13 + Math.floor(rnd() * 9);
        drawPanelRect(g, x, y, 190, 102, `rgb(${tone},${tone + 4},${tone + 9})`, 3, '#020407');
      }
    }
    // Wide solid stone terrace floor spanning x=0..825 (y=945..1040) so Avcı, Kerem & floor winch lever stand firmly on stone!
    drawPanelRect(g, 0, oy + 945, ox + 825, 95, '#192232', 4, '#030508');
    drawPanelRect(g, ox + 795, oy + 935, 34, 98, '#253146', 3, '#030508');
    // Deep dark pit mouth strictly on far right (x=825..1080) beneath giant wire-netted boulder
    const pitR = g.createLinearGradient(ox + 825, oy + 920, ox + 825, oy + 1250);
    pitR.addColorStop(0, '#04060B');
    pitR.addColorStop(1, '#010103');
    g.fillStyle = pitR;
    g.fillRect(ox + 825, oy + 945, W - (ox + 825), H - (oy + 945));
    drawPanelRect(g, 0, oy + 1035, W, H - (oy + 1035), '#05080F', 3, '#020306');
  } else {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#04060E');
    bg.addColorStop(0.5, '#0B1124');
    bg.addColorStop(1, '#04060E');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
  }

  setCache.set(key, c);
  return c;
}

type ArmPose =
  | 'idle'
  | 'hold_lamp'
  | 'hold_radio'
  | 'hold_axe'
  | 'hold_axe_two'
  | 'hold_flashlight'
  | 'hold_rifle'
  | 'hand_over'
  | 'receive_items'
  | 'hold_paper'
  | 'binoculars'
  | 'blow_lamp'
  | 'freeze_door'
  | 'warn'
  | 'shiver'
  | 'knock_door'
  | 'reach_pocket'
  | 'reach_table'
  | 'slump';

type Emotion = 'neutral' | 'worried' | 'shocked' | 'stern' | 'terrified' | 'tired';

interface JointArm {
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  hx: number;
  hy: number;
}

function getArmJoints(pose: ArmPose, side: 'L' | 'R', t: number): JointArm {
  const dir = side === 'L' ? -1 : 1;
  const sx = dir * 64;
  const sy = -384;
  let ex = dir * 82;
  let ey = -286;
  let hx = dir * 80;
  let hy = -198;

  if (pose === 'hand_over') {
    if (side === 'R') {
      // Muhtar extends hand forward (when flipped, R points toward Kerem!)
      ex = 112;
      ey = -330;
      hx = 178;
      hy = -325;
    } else {
      ex = -82;
      ey = -290;
      hx = -68;
      hy = -220;
    }
  } else if (pose === 'receive_items') {
    // Kerem holds both hands forward receiving walkie-talkie & yellow envelope
    ex = dir * 98;
    ey = -318;
    hx = side === 'R' ? 142 : 74;
    hy = -320;
  } else if (pose === 'hold_lamp') {
    if (side === 'R') {
      ex = 114;
      ey = -312;
      hx = 152;
      hy = -368;
    }
  } else if (pose === 'hold_radio') {
    if (side === 'R') {
      ex = 98;
      ey = -345;
      hx = 74;
      hy = -445;
    } else {
      ex = -78;
      ey = -295;
      hx = -60;
      hy = -225;
    }
  } else if (pose === 'hold_paper') {
    ex = dir * 94;
    ey = -298;
    hx = dir * 56;
    hy = -345;
  } else if (pose === 'binoculars') {
    ex = dir * 102;
    ey = -356;
    hx = dir * 40;
    hy = -476;
  } else if (pose === 'blow_lamp') {
    if (side === 'R') {
      ex = 104;
      ey = -324;
      hx = 122;
      hy = -396;
    } else {
      ex = -82;
      ey = -292;
      hx = -64;
      hy = -255;
    }
  } else if (pose === 'freeze_door') {
    if (side === 'R') {
      ex = 104;
      ey = -335;
      hx = 148;
      hy = -360;
    } else {
      ex = -80;
      ey = -305;
      hx = -32;
      hy = -338;
    }
  } else if (pose === 'warn') {
    if (side === 'R') {
      ex = 108;
      ey = -355;
      hx = 152;
      hy = -435 + Math.sin(t * 7) * 9;
    }
  } else if (pose === 'shiver') {
    const j = Math.sin(t * 36) * 2.5;
    ex = dir * 88 + j;
    ey = -292;
    hx = -dir * 34 + j;
    hy = -318;
  } else if (pose === 'hold_axe') {
    if (side === 'R') {
      ex = 98;
      ey = -296;
      hx = 122;
      hy = -222;
    } else {
      ex = -82;
      ey = -290;
      hx = -74;
      hy = -205;
    }
  } else if (pose === 'hold_flashlight') {
    if (side === 'R') {
      ex = 98;
      ey = -296;
      hx = 120;
      hy = -220;
    } else {
      ex = -96;
      ey = -318;
      hx = -132;
      hy = -372;
    }
  } else if (pose === 'hold_axe_two') {
    if (side === 'R') {
      ex = 98;
      ey = -318;
      hx = 48;
      hy = -288;
    } else {
      ex = -86;
      ey = -310;
      hx = 14;
      hy = -270;
    }
  } else if (pose === 'hold_rifle') {
    if (side === 'R') {
      ex = 92;
      ey = -318;
      hx = 74;
      hy = -270;
    } else {
      ex = -84;
      ey = -310;
      hx = -38;
      hy = -282;
    }
  } else if (pose === 'knock_door') {
    if (side === 'R') {
      const pound = Math.sin(t * 22);
      ex = 112 + pound * 10;
      ey = -352;
      hx = 158 + pound * 24;
      hy = -418 + pound * 16;
    } else {
      ex = -76;
      ey = -310;
      hx = -34;
      hy = -282;
    }
  } else if (pose === 'reach_table') {
    if (side === 'R') {
      ex = 98;
      ey = -296;
      hx = 148;
      hy = -240;
    } else {
      ex = 48;
      ey = -288;
      hx = 104;
      hy = -226;
    }
  } else if (pose === 'reach_pocket') {
    if (side === 'R') {
      ex = 116;
      ey = -312;
      hx = 182;
      hy = -246;
    } else {
      ex = -78;
      ey = -286;
      hx = -72;
      hy = -205;
    }
  } else if (pose === 'slump') {
    ex = dir * 86;
    ey = -295;
    hx = dir * 48;
    hy = -242;
  }
  return { sx, sy, ex, ey, hx, hy };
}

function drawWalkieTalkie(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  rot = -0.18,
  poweredOn = true
) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  // Whip antenna
  g.strokeStyle = '#101218';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(-12, -48);
  g.lineTo(-14, -125);
  g.stroke();
  // Power knob on top right (rotated OFF when !poweredOn)
  drawPanelRect(g, 8, -58, 12, 10, poweredOn ? '#434A5E' : '#181B24', 2);
  // Radio body
  drawPanelRect(g, -24, -48, 48, 96, '#222630', 3);
  drawPanelRect(g, -17, -36, 34, 28, '#10141C', 2);
  if (!poweredOn) {
    g.fillStyle = '#7382A3';
    g.font = 'bold 10px monospace';
    g.textAlign = 'center';
    g.fillText('OFF', 0, -19);
  }
  // Speaker grille lines
  g.strokeStyle = '#535B6E';
  g.lineWidth = 2.5;
  for (let sy = 4; sy <= 32; sy += 7) {
    g.beginPath();
    g.moveTo(-15, sy);
    g.lineTo(15, sy);
    g.stroke();
  }
  // Faint red LED (dark when powered OFF!)
  g.fillStyle = poweredOn ? '#D62839' : '#242936';
  g.beginPath();
  g.arc(14, -41, 3.5, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawYellowEnvelope(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  rot = 0.14,
  opened = false
) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  if (opened) {
    // Open top flap + white handwritten letter sheet peeking out
    g.fillStyle = '#D2B256';
    g.strokeStyle = '#121018';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-48, -32);
    g.lineTo(0, -68);
    g.lineTo(48, -32);
    g.closePath();
    g.fill();
    g.stroke();

    drawPanelRect(g, -38, -56, 76, 48, '#F2E7CA', 2.5);
    g.strokeStyle = 'rgba(40,32,24,0.45)';
    g.lineWidth = 2;
    for (let ly = -44; ly <= -26; ly += 8) {
      g.beginPath();
      g.moveTo(-26, ly);
      g.lineTo(26, ly);
      g.stroke();
    }
  }
  drawPanelRect(g, -48, -32, 96, 64, '#E8CA6E', 3);
  g.strokeStyle = 'rgba(40,30,15,0.65)';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(-48, -32);
  g.lineTo(0, 6);
  g.lineTo(48, -32);
  g.stroke();
  if (!opened) {
    // Red wax/tie dot
    g.fillStyle = '#9E1B28';
    g.beginPath();
    g.arc(0, 6, 7, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawHeatShimmer(g: CanvasRenderingContext2D, x: number, y: number, t: number) {
  g.save();
  g.strokeStyle = 'rgba(255,190,120,0.42)';
  g.lineWidth = 3.5;
  g.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    const phase = (t * 1.8 + (i + 1) * 0.33) % 1;
    const wy = y - phase * 115;
    const wx = x + i * 22 + Math.sin(t * 7 + i * 2) * 8;
    g.globalAlpha = Math.sin(phase * Math.PI) * 0.65;
    g.beginPath();
    g.moveTo(wx, wy + 24);
    g.quadraticCurveTo(wx + 9, wy + 12, wx - 5, wy);
    g.quadraticCurveTo(wx - 11, wy - 12, wx + 4, wy - 24);
    g.stroke();
  }
  g.restore();
}

function drawRadioWaves(g: CanvasRenderingContext2D, x: number, y: number, t: number, alert = false) {
  g.save();
  g.strokeStyle = alert ? 'rgba(255,56,75,0.75)' : 'rgba(255,212,120,0.68)';
  g.lineWidth = 3.5;
  for (let i = 0; i < 3; i++) {
    const phase = ((t * 2.6 + i * 0.33) % 1);
    const r = 16 + phase * 62;
    g.globalAlpha = 1 - phase;
    g.beginPath();
    g.arc(x, y, r, -Math.PI * 0.85, -Math.PI * 0.15);
    g.stroke();
  }
  g.restore();
}

function drawStoveGlow(
  g: CanvasRenderingContext2D,
  intensity: number,
  t: number,
  tint: 'blue' | 'orange' = 'blue'
) {
  if (intensity <= 0.02) return;
  const cx = 148;
  const cy = 1185;
  const flicker = 0.88 + 0.12 * Math.sin(t * 15);
  const rgb = tint === 'blue' ? '59,158,255' : '255,112,36';

  g.save();
  // Soft radial light spilling naturally around the cast-iron stove (no harsh opaque square!)
  const rad = g.createRadialGradient(cx, cy, 8, cx + 18, cy + 12, 390);
  rad.addColorStop(0, `rgba(${rgb},${(0.46 * intensity * flicker).toFixed(2)})`);
  rad.addColorStop(0.28, `rgba(${rgb},${(0.22 * intensity * flicker).toFixed(2)})`);
  rad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = rad;
  g.fillRect(0, 740, 560, 760);

  // Subtle internal firelight & tiny flame tongues strictly recessed inside the stove firebox (102..194, 1135..1231)
  g.beginPath();
  g.rect(105, 1138, 86, 90);
  g.clip();
  const inner = g.createRadialGradient(cx, 1218, 4, cx, 1198, 56);
  inner.addColorStop(0, `rgba(185,228,255,${(0.75 * intensity * flicker).toFixed(2)})`);
  inner.addColorStop(0.45, `rgba(${rgb},${(0.45 * intensity * flicker).toFixed(2)})`);
  inner.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = inner;
  g.fillRect(105, 1138, 86, 90);

  for (let i = -1; i <= 1; i++) {
    const fx = cx + i * 18 + Math.sin(t * 14 + i * 2) * 3;
    const fh = (22 + Math.sin(t * 18 + i) * 7) * intensity;
    g.fillStyle =
      tint === 'blue'
        ? `rgba(160,220,255,${(0.65 * intensity).toFixed(2)})`
        : `rgba(255,190,90,${(0.65 * intensity).toFixed(2)})`;
    g.beginPath();
    g.moveTo(fx - 9, 1226);
    g.quadraticCurveTo(fx - 3, 1226 - fh, fx, 1226 - fh * 1.25);
    g.quadraticCurveTo(fx + 5, 1226 - fh * 0.7, fx + 9, 1226);
    g.closePath();
    g.fill();
  }
  g.restore();
}

function drawKeremShadow(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 0.88,
  alpha = 0.56,
  t = 0,
  opts?: { holdingRadio?: boolean; headTilt?: number; slumped?: boolean }
) {
  const holdingRadio = opts?.holdingRadio ?? true;
  const headTilt = opts?.headTilt ?? 0;
  const slumped = opts?.slumped ?? false;
  const breath = Math.sin(t * 2.5 + 5) * 1.6;

  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  g.globalAlpha = alpha;
  g.shadowColor = 'rgba(2,4,10,0.85)';
  g.shadowBlur = 16;
  g.fillStyle = '#04060D';

  // Floor shadow connecting back toward Kerem's boots
  g.beginPath();
  g.moveTo(-48, 0);
  g.lineTo(-22, 22);
  g.lineTo(135, 34);
  g.lineTo(54, -4);
  g.closePath();
  g.fill();

  // Two clearly separated legs & boots matching Kerem's stance
  g.fillRect(-38, -200, 30, 200);
  g.fillRect(10, -200, 30, 200);
  g.beginPath();
  g.roundRect(-42, -32, 42, 32, 8);
  g.roundRect(8, -32, 42, 32, 8);
  g.fill();

  // Kerem's mid-thigh parka torso silhouette (shorter & narrower than the tall coated shadow!)
  const bTop = (slumped ? -388 : -402) + breath;
  const bBot = -184 + breath * 0.4;
  g.beginPath();
  g.moveTo(-66, bTop + 18);
  g.quadraticCurveTo(0, bTop - 8, 66, bTop + 18);
  g.lineTo(74, bBot - 14);
  g.quadraticCurveTo(0, bBot + 8, -74, bBot - 14);
  g.closePath();
  g.fill();

  // Scarf knot silhouette & hanging scarf tip
  g.fillRect(-54, bTop - 4, 108, 22);
  g.fillRect(10, bTop + 18, 22, 58);

  // Left arm hanging naturally
  g.strokeStyle = '#04060D';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.lineWidth = 22;
  g.beginPath();
  g.moveTo(-62, bTop + 18);
  g.lineTo(-80, bTop + 114);
  g.lineTo(-64, bTop + 195);
  g.stroke();

  // Right arm holding walkie-talkie silhouette (with thin antenna!)
  if (holdingRadio) {
    g.beginPath();
    g.moveTo(62, bTop + 18);
    g.lineTo(96, -346);
    g.lineTo(74, -445);
    g.stroke();
    // Walkie-talkie & antenna shadow
    g.fillRect(58, -488, 34, 68);
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(64, -488);
    g.lineTo(62, -552);
    g.stroke();
  } else {
    g.beginPath();
    g.moveTo(62, bTop + 18);
    g.lineTo(82, bTop + 112);
    g.lineTo(54, bTop + 168);
    g.stroke();
  }

  // Kerem's neck & round short-haired head + subtle ears
  g.fillRect(-16, bTop - 30, 32, 34);
  g.save();
  g.translate(0, (slumped ? -468 : -482) + breath);
  g.rotate(headTilt);
  g.beginPath();
  g.ellipse(-52, 6, 8, 15, -0.1, 0, Math.PI * 2);
  g.ellipse(52, 6, 8, 15, 0.1, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(-51, -14);
  g.bezierCurveTo(-53, -64, 53, -64, 51, -14);
  g.lineTo(45, 30);
  g.quadraticCurveTo(22, 61, 0, 64);
  g.quadraticCurveTo(-22, 61, -45, 30);
  g.closePath();
  g.fill();
  g.restore();

  g.restore();
}

function drawWallCoatedShadow(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  alpha = 0.88,
  opts?: {
    pointAmount?: number;
    headShakeX?: number;
    alive?: boolean;
    t?: number;
    hideLeftArm?: boolean;
  }
) {
  const pointAmt = opts?.pointAmount ?? 0;
  const shakeX = opts?.headShakeX ?? 0;
  const alive = opts?.alive ?? false;
  const hideLeftArm = opts?.hideLeftArm ?? false;
  const t = opts?.t ?? 0;

  const sway = alive ? Math.sin(t * 2.1) * 5 : Math.sin(t * 1.1) * 1.4;
  const breathY = alive ? Math.sin(t * 2.6) * 4.5 : 0;
  const headTilt = shakeX * 0.0065;

  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  g.globalAlpha = alpha;
  g.shadowColor = 'rgba(2,4,10,0.92)';
  g.shadowBlur = 22;
  g.fillStyle = '#03050B';

  // Long floor shadow stretching ominously toward Kerem's boots
  g.beginPath();
  g.moveTo(-88, 0);
  g.lineTo(-175, 118);
  g.lineTo(18, 118);
  g.lineTo(78, 0);
  g.closePath();
  g.fill();

  // Single unified 3D coat-collar -> neck -> head-turning silhouette (ZERO eyes, ZERO detached head seam!)
  const yaw = clamp(-shakeX / 36, -1, 1); // -1 = turned left profile, 0 = front, +1 = turned right profile
  const dir = yaw >= 0 ? 1 : -1;
  const p = Math.abs(yaw);
  const headW = lerp(42, 34, p);
  const profSide = 33 + 15 * p;
  const backSide = 41 - 10 * p;
  const leftW = dir < 0 ? profSide : backSide;
  const rightW = dir > 0 ? profSide : backSide;

  g.beginPath();
  g.moveTo(-92, 0);
  g.lineTo(-108 + sway * 0.4, -245);
  g.quadraticCurveTo(-116 + sway * 0.8, -422 + breathY, -86 + sway, -488 + breathY);
  // Upturned heavy overcoat collar flowing seamlessly into neck & head
  g.lineTo(-56 + sway, -522 + breathY);
  g.lineTo(-27 + sway, -504 + breathY);
  // Continuous neck up into jaw/cheek/brow profile (3D yaw)
  g.quadraticCurveTo(-28 + sway, -520 + breathY, -leftW + sway, -544 + breathY);
  if (dir < 0 && p > 0.18) {
    // Turning left: subtle 3D shadow nose & brow silhouette on left edge
    g.lineTo(-leftW - 9 * p + sway, -552 + breathY);
    g.lineTo(-leftW + sway, -562 + breathY);
  }
  g.bezierCurveTo(
    -headW * 1.12 + sway,
    -614 + breathY,
    headW * 1.12 + sway,
    -614 + breathY,
    rightW + sway,
    -562 + breathY
  );
  if (dir > 0 && p > 0.18) {
    // Turning right: subtle 3D shadow nose & brow silhouette on right edge
    g.lineTo(rightW + 9 * p + sway, -552 + breathY);
    g.lineTo(rightW + sway, -544 + breathY);
  }
  g.quadraticCurveTo(28 + sway, -520 + breathY, 27 + sway, -504 + breathY);
  g.lineTo(58 + sway, -522 + breathY);
  g.lineTo(86 + sway, -488 + breathY);
  g.quadraticCurveTo(116 + sway * 0.8, -422 + breathY, 108 + sway * 0.4, -245);
  g.lineTo(88, 0);
  g.closePath();
  g.fill();

  // Right coat-side subtle arm outline when stirring
  if (alive) {
    g.strokeStyle = '#03050B';
    g.lineCap = 'round';
    g.lineWidth = 28;
    const rDrift = Math.sin(t * 2.1) * 10;
    g.beginPath();
    g.moveTo(82 + sway, -445 + breathY);
    g.lineTo(104 + sway + rDrift * 0.5, -325);
    g.lineTo(94 + sway + rDrift, -225);
    g.stroke();
  }

  // Background left arm (hidden when overlapping foreground shadow hand renders on top of Kerem!)
  if (!hideLeftArm) {
    g.strokeStyle = '#03050B';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const shoulderX = -82 + sway;
    const shoulderY = -442 + breathY;
    const idleElbowX = -98 + sway * 0.6;
    const idleElbowY = -318 + (alive ? Math.sin(t * 2.8) * 7 : 0);
    const idleHandX = -92 + sway * 0.5;
    const idleHandY = -225 + (alive ? Math.sin(t * 2.8) * 12 : 0);

    const elbowX = lerp(idleElbowX, -152, pointAmt);
    const elbowY = lerp(idleElbowY, -396, pointAmt);
    const handX = lerp(idleHandX, -214, pointAmt);
    const handY = lerp(idleHandY, -424, pointAmt);

    g.lineWidth = 32;
    g.beginPath();
    g.moveTo(shoulderX, shoulderY);
    g.lineTo(elbowX, elbowY);
    g.stroke();

    g.lineWidth = 24;
    g.beginPath();
    g.moveTo(elbowX, elbowY);
    g.lineTo(handX, handY);
    g.stroke();

    if (pointAmt > 0.05) {
      g.beginPath();
      g.arc(handX, handY, 13, 0, Math.PI * 2);
      g.fill();

      g.lineWidth = 9.5;
      g.beginPath();
      g.moveTo(handX - 4, handY - 3);
      g.quadraticCurveTo(
        handX - 28 * pointAmt,
        handY - 14 * pointAmt,
        handX - 58 * pointAmt,
        handY - 12 * pointAmt
      );
      g.stroke();
    }
  }

  g.restore();
}

/**
 * Casts the tall coated shadow's reaching forearm & pointed finger DIRECTLY ON TOP OF Kerem's body & walkie-talkie!
 */
function drawOverlappingShadowHand(g: CanvasRenderingContext2D, pointAmt: number, t: number) {
  if (pointAmt <= 0.02) return;
  const sway = Math.sin(t * 2.1) * 5;
  const shoulderX = 510 + sway;
  const shoulderY = 924;
  const elbowX = lerp(496, 428, pointAmt);
  const elbowY = lerp(1070, 998, pointAmt);
  const handX = lerp(502, 444, pointAmt);
  const handY = lerp(1185, 976, pointAmt);

  g.save();
  g.globalAlpha = lerp(0.45, 0.72, pointAmt);
  g.shadowColor = 'rgba(2,4,10,0.85)';
  g.shadowBlur = 18;
  g.strokeStyle = '#03050B';
  g.fillStyle = '#03050B';
  g.lineCap = 'round';
  g.lineJoin = 'round';

  g.lineWidth = 36;
  g.beginPath();
  g.moveTo(shoulderX, shoulderY);
  g.lineTo(elbowX, elbowY);
  g.stroke();

  g.lineWidth = 27;
  g.beginPath();
  g.moveTo(elbowX, elbowY);
  g.lineTo(handX, handY);
  g.stroke();

  g.beginPath();
  g.arc(handX, handY, 14, 0, Math.PI * 2);
  g.fill();

  // Crooked pointed shadow index finger creeping across Kerem's chest/hand straight onto the walkie-talkie
  g.lineWidth = 11;
  g.beginPath();
  g.moveTo(handX + 4, handY - 2);
  g.quadraticCurveTo(
    lerp(handX + 10, 476, pointAmt),
    lerp(handY - 4, 962, pointAmt),
    lerp(handX + 14, 496, pointAmt),
    lerp(handY - 4, 972, pointAmt)
  );
  g.stroke();
  g.restore();
}

function drawQuiltBlanket(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cuffTop: boolean
) {
  g.save();
  g.fillStyle = '#273449';
  g.strokeStyle = INK;
  g.lineWidth = 3.5;
  g.beginPath();
  g.roundRect(x, y, w, h, 24);
  g.fill();
  g.stroke();

  g.save();
  g.clip();
  g.strokeStyle = 'rgba(130,158,196,0.22)';
  g.lineWidth = 2.4;
  for (let sy = y + 54; sy < y + h; sy += 62) {
    g.beginPath();
    g.moveTo(x + 12, sy);
    g.quadraticCurveTo(x + w * 0.5, sy + 14, x + w - 12, sy);
    g.stroke();
  }
  if (cuffTop) {
    drawPanelRect(g, x - 4, y - 2, w + 8, 34, '#DCD2BF', 3, INK);
  }
  g.restore();
  g.restore();
}

const KEREM_INDOOR_SHIRT: CharConfig = {
  ...CHARS.kerem,
  coat: '#454C5C',
  coatShade: '#2F3542',
};

const KEREM_BROWN_JACKET: CharConfig = {
  ...CHARS.kerem,
  coat: '#3E2417',
  coatShade: '#24130B',
};

function drawHangingBrownJacket(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  rot = 0,
  scale = 1,
  withPeg = true
) {
  g.save();
  if (withPeg) {
    // Wall wooden peg above hanging jacket
    drawPanelRect(g, x - 9, y - 22, 18, 20, '#3D291C', 2.5, INK);
    g.fillStyle = '#583C29';
    g.beginPath();
    g.arc(x, y - 14, 7, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.stroke();
  }

  g.translate(x, y);
  g.rotate(rot);
  g.scale(scale, scale);
  const lineCol = '#121018';

  // Left & right thick padded dark brown jacket sleeves
  g.strokeStyle = lineCol;
  g.lineWidth = 28;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-46, 20);
  g.lineTo(-68, 138);
  g.moveTo(46, 20);
  g.lineTo(68, 138);
  g.stroke();
  g.strokeStyle = '#311B11';
  g.lineWidth = 20;
  g.stroke();

  // Heavy quilted dark brown jacket body
  const coatGrad = g.createLinearGradient(-56, 0, 56, 195);
  coatGrad.addColorStop(0, '#3E2417');
  coatGrad.addColorStop(0.65, '#361E13');
  coatGrad.addColorStop(1, '#24130B');
  g.fillStyle = coatGrad;
  g.strokeStyle = lineCol;
  g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(-54, 14);
  g.quadraticCurveTo(0, -6, 54, 14);
  g.lineTo(62, 186);
  g.quadraticCurveTo(0, 202, -62, 186);
  g.closePath();
  g.fill();
  g.stroke();

  // Horizontal quilted puff baffles & storm collar
  g.strokeStyle = 'rgba(12,6,4,0.45)';
  g.lineWidth = 2.4;
  for (const by of [62, 108, 152]) {
    g.beginPath();
    g.moveTo(-54, by);
    g.quadraticCurveTo(0, by + 7, 54, by);
    g.stroke();
  }
  g.strokeStyle = lineCol;
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(0, 12);
  g.lineTo(0, 192);
  g.stroke();

  // Thick folded collar
  drawPanelRect(g, -34, -8, 68, 28, '#2C180E', 2.8, lineCol);
  g.restore();
}

function drawSleepingKerem(
  g: CanvasRenderingContext2D,
  t: number,
  eyesOpenAmt: number,
  sitUpAmt: number,
  standAmt: number,
  runLeftAmt: number,
  cfgOverride: CharConfig = CHARS.kerem
) {
  const cfg = cfgOverride;
  const breath = Math.sin(t * 2.0) * 3.2;
  const lineCol = '#121018';

  if (runLeftAmt > 0.02) {
    drawQuiltBlanket(g, 342, 1425, 396, 152, true);
    drawChar(g, cfg, {
      x: lerp(360, 62, easeOutCubic(runLeftAmt)),
      y: 1470,
      t,
      face: -0.78,
      flip: true,
      pose: 'shiver',
      emotion: 'terrified',
      walkPhase: t * 18,
      walkAmp: 1.0,
      lean: 0.09,
    });
    return;
  }

  if (standAmt > 0.02) {
    // Swinging off floor bed onto wood planks on left and rising smoothly
    const rise = easeOutCubic(standAmt);
    drawQuiltBlanket(g, 342, 1425, 396, 152, true);
    drawChar(g, cfg, {
      x: lerp(420, 360, rise),
      y: lerp(1545, 1470, rise),
      t,
      face: lerp(-0.45, -0.75, rise),
      flip: true,
      pose: 'shiver',
      emotion: 'terrified',
      lean: lerp(0.16, 0.06, rise),
      headTilt: -0.05,
      gestureAmp: 0.35,
    });
    return;
  }

  const sit = easeOutCubic(sitUpAmt);
  const quiltTopY = lerp(1306 - breath * 0.45, 1425, sit);
  const quiltH = lerp(272 + breath * 0.45, 152, sit);

  g.save();
  if (sit > 0.04) {
    // Pushing quilt down & rising upper torso cleanly upright facing left/camera
    drawQuiltBlanket(g, 342, quiltTopY, 396, quiltH, true);
    drawChar(g, cfg, {
      x: lerp(540, 445, sit),
      y: lerp(1685, 1555, sit),
      t,
      face: lerp(-0.22, -0.48, sit),
      flip: true,
      pose: 'shiver',
      emotion: 'terrified',
      lean: lerp(0.02, 0.14, sit),
      headTilt: lerp(-0.04, -0.08, sit),
      gestureAmp: 0.3 * sit,
      customScale: lerp(1.06, 1.02, sit),
    });
    g.restore();
    return;
  }

  // Naturally lying on floor bed: head resting straight on pillow facing the camera!
  // Parka shoulders/collar tucked neatly beneath the folded yorgan cuff
  g.fillStyle = cfg.coat;
  g.strokeStyle = lineCol;
  g.lineWidth = 3.2;
  g.beginPath();
  g.roundRect(435, 1280, 210, 60, 22);
  g.fill();
  g.stroke();

  if (cfg.scarf) {
    drawPanelRect(g, 474, 1278, 132, 28, cfg.scarf, 2.8, lineCol);
  }

  // Neck resting smoothly from collar into chin
  g.fillStyle = cfg.shade;
  g.strokeStyle = lineCol;
  g.lineWidth = 2.6;
  g.fillRect(522, 1255, 36, 36);
  g.strokeRect(522, 1255, 36, 36);

  // Real CHARS.kerem head resting squarely on center of pillow facing camera!
  g.save();
  g.translate(540, 1218 + breath * 0.25);
  g.scale(1.16, 1.16);
  g.rotate(eyesOpenAmt >= 0.5 ? -0.02 : -0.08);
  drawCharHead(g, cfg, {
    face: eyesOpenAmt >= 0.5 ? -0.26 : 0.0,
    emotion: eyesOpenAmt >= 0.5 ? 'terrified' : 'neutral',
    isTalking: false,
    talkAmp: 0,
    mouthEnabled: false,
    darkSilhouette: false,
    eyesClosed: eyesOpenAmt < 0.5,
    pose: 'idle',
    lineCol,
  });
  g.restore();

  // Warm thick quilted yorgan pulled up cleanly over chest & lower body
  drawQuiltBlanket(g, 342, quiltTopY, 396, quiltH, true);
  g.restore();
}

function drawSleepingKeremWithBoots(
  g: CanvasRenderingContext2D,
  t: number,
  cfgOverride: CharConfig = KEREM_BROWN_JACKET
) {
  const cfg = cfgOverride;
  const breath = Math.sin(t * 2.1) * 2.2;
  const lineCol = '#121018';

  g.save();
  // Cleanly mask out the default center vertical floor-mattress from yer_yatagi so our straight horizontal bed sits cleanly
  g.fillStyle = '#120D0B';
  g.fillRect(320, 1150, 445, 310);
  g.strokeStyle = 'rgba(4,4,10,0.62)';
  g.lineWidth = 3;
  for (let py = 1232; py <= 1460; py += 88) {
    g.beginPath();
    g.moveTo(320, py);
    g.lineTo(765, py);
    g.stroke();
  }
  drawPanelRect(g, 0, 1460, LOGICAL_W, 460, '#1B130F', 3);

  // Straight, level floor shadow beneath bed
  g.fillStyle = 'rgba(2,4,10,0.5)';
  g.fillRect(162, 1448, 742, 26);

  // --- STRAIGHT, LEVEL HORIZONTAL WOODEN BED (0° skew) ---
  // Left headboard & right footboard posts resting squarely on floor y = 1460
  drawPanelRect(g, 174, 1168, 30, 292, '#2B1C13', 3.5, lineCol);
  drawPanelRect(g, 858, 1265, 28, 195, '#2B1C13', 3.5, lineCol);
  // Under-bed legs & horizontal oak bed frame
  drawPanelRect(g, 204, 1388, 28, 72, '#23160F', 3, lineCol);
  drawPanelRect(g, 830, 1388, 28, 72, '#23160F', 3, lineCol);
  drawPanelRect(g, 198, 1344, 666, 52, '#3C271B', 3.5, lineCol);
  // Flat, straight beige mattress
  drawPanelRect(g, 204, 1278, 654, 68, '#C6BAA1', 3.5, lineCol);
  g.fillStyle = '#A79B83';
  g.fillRect(204, 1326, 654, 20);

  // Straight level pillow on left headboard
  g.fillStyle = '#E4DAC7';
  g.strokeStyle = lineCol;
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(216, 1244, 136, 44, 18);
  g.fill();
  g.stroke();

  // Kerem's upper shoulders/jacket collar & scarf resting straight on the mattress edge
  g.fillStyle = cfg.coat;
  g.strokeStyle = lineCol;
  g.lineWidth = 3.2;
  g.beginPath();
  g.roundRect(318, 1236 - breath * 0.25, 112, 62, 18);
  g.fill();
  g.stroke();
  if (cfg.scarf) {
    drawPanelRect(g, 326, 1236 - breath * 0.25, 34, 60, cfg.scarf, 2.8, lineCol);
  }

  // Kerem's head resting straight & comfortably on the pillow with eyes closed
  g.save();
  g.translate(282, 1236 + breath * 0.2);
  g.scale(1.12, 1.12);
  g.rotate(-0.18);
  drawCharHead(g, cfg, {
    face: 0.25,
    emotion: 'tired',
    isTalking: false,
    talkAmp: 0,
    mouthEnabled: false,
    darkSilhouette: false,
    eyesClosed: true,
    pose: 'idle',
    lineCol,
  });
  g.restore();

  // Heavy winter boots STILL ON FEET sticking straight out neatly at the right foot of the quilt ("botlarıyla")!
  for (const [bx, by] of [
    [776, 1248],
    [806, 1256],
  ] as const) {
    // Boot ankle shaft emerging straight from beneath the blanket hem
    drawPanelRect(g, bx - 14, by, 34, 38, '#2B2019', 3, lineCol);
    // Chunky upright boot toe & lugged rubber sole
    g.fillStyle = '#241913';
    g.strokeStyle = lineCol;
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(bx - 16, by - 22, 28, 56, 10);
    g.fill();
    g.stroke();
    g.fillStyle = '#0D0E12';
    g.fillRect(bx + 6, by - 18, 11, 52);
    g.strokeRect(bx + 6, by - 18, 11, 52);
    g.fillStyle = 'rgba(210,228,245,0.48)';
    g.beginPath();
    g.ellipse(bx - 2, by - 10, 6, 10, 0, 0, Math.PI * 2);
    g.fill();
  }

  // Straight, flat, level quilted yorgan properly covering Kerem's body horizontally from chest down to ankles!
  drawQuiltBlanket(g, 362, 1242 - breath * 0.35, 422, 116 + breath * 0.35, true);
  // Clean straight quilted horizontal fold along upper mattress rim
  g.strokeStyle = 'rgba(12,14,22,0.45)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(362, 1298);
  g.lineTo(784, 1298);
  g.stroke();

  g.restore();
}

function drawAxeProp(g: CanvasRenderingContext2D, x: number, y: number, rot = 0.25) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  // Ash wood handle
  drawPanelRect(g, -7, -95, 14, 175, '#593D27', 3);
  // Cold steel axe head
  g.fillStyle = '#9BA8BA';
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-8, -96);
  g.lineTo(44, -112);
  g.quadraticCurveTo(54, -84, 44, -56);
  g.lineTo(-8, -72);
  g.closePath();
  g.fill();
  g.stroke();
  // Razor edge highlight
  g.fillStyle = '#E6F0FA';
  g.beginPath();
  g.moveTo(38, -110);
  g.lineTo(44, -112);
  g.quadraticCurveTo(54, -84, 44, -56);
  g.lineTo(38, -58);
  g.quadraticCurveTo(46, -84, 38, -110);
  g.closePath();
  g.fill();
  g.restore();
}

function drawRifleProp(g: CanvasRenderingContext2D, x: number, y: number, rot = -0.58, scale = 0.72) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(scale, scale);
  // Wooden rifle stock
  g.fillStyle = '#4A2F1D';
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-110, 6);
  g.lineTo(-22, -8);
  g.lineTo(-18, 12);
  g.lineTo(-105, 32);
  g.closePath();
  g.fill();
  g.stroke();
  // Twin steel barrels & forearm grip
  drawPanelRect(g, -24, -10, 180, 12, '#222834', 3);
  drawPanelRect(g, 8, -1, 68, 13, '#3D2618', 2.5);
  g.restore();
}

function drawColdBreathMist(g: CanvasRenderingContext2D, x: number, y: number, prog: number) {
  if (prog <= 0 || prog >= 1) return;
  g.save();
  const alpha = Math.sin(prog * Math.PI) * 0.68;
  for (let i = 0; i < 4; i++) {
    const px = x - prog * (42 + i * 24);
    const py = y - prog * (18 + i * 10) + Math.sin(prog * 7 + i) * 6;
    const rad = 16 + prog * (22 + i * 9);
    const cg = g.createRadialGradient(px, py, 2, px, py, rad);
    cg.addColorStop(0, `rgba(225,240,255,${alpha.toFixed(2)})`);
    cg.addColorStop(1, 'rgba(225,240,255,0)');
    g.fillStyle = cg;
    g.beginPath();
    g.arc(px, py, rad, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawAhmetNoteCard(g: CanvasRenderingContext2D, revealSecondLine: boolean, t: number, emergeP = 1) {
  const e = easeOutCubic(clamp(emergeP, 0, 1));
  g.save();
  g.translate(lerp(695, LOGICAL_W * 0.5, e), lerp(905, 815, e));
  g.scale(lerp(0.2, 1.0, e), lerp(0.18, 1.0, e));
  g.rotate(lerp(-0.18, -0.028, e));

  const px = -375;
  const py = -225;
  const pw = 750;
  const ph = 450;
  g.shadowColor = 'rgba(0,0,0,0.92)';
  g.shadowBlur = 46;

  // Heavily aged, weathered & ragged torn scrap of paper (jagged deckle edges all around)
  const paperGrad = g.createRadialGradient(-20, -15, 45, 0, 0, 480);
  paperGrad.addColorStop(0, '#CBB585');
  paperGrad.addColorStop(0.65, '#B39B6B');
  paperGrad.addColorStop(1, '#846D46');
  g.fillStyle = paperGrad;
  g.strokeStyle = '#1B1611';
  g.lineWidth = 3.5;

  g.beginPath();
  g.moveTo(px + 12, py + 6);
  g.lineTo(px + 170, py - 4);
  g.lineTo(px + 205, py + 12);
  g.lineTo(px + 410, py - 2);
  g.lineTo(px + 540, py + 9);
  g.lineTo(px + pw - 28, py - 3);
  g.lineTo(px + pw + 4, py + 92);
  g.lineTo(px + pw - 14, py + 150);
  g.lineTo(px + pw + 3, py + 295);
  g.lineTo(px + pw - 24, py + ph - 52);
  // Jagged diagonal ripped bottom edge
  const tearPts: Array<[number, number]> = [
    [665, ph - 18], [600, ph - 48], [525, ph - 14], [445, ph - 44],
    [355, ph - 12], [275, ph - 39], [185, ph - 8], [105, ph - 36], [34, ph - 16],
  ];
  for (const [tx, ty] of tearPts) {
    g.lineTo(px + tx, py + ty);
  }
  g.lineTo(px - 4, py + 315);
  g.lineTo(px + 14, py + 225);
  g.lineTo(px - 6, py + 118);
  g.closePath();
  g.fill();
  g.shadowColor = 'transparent';
  g.stroke();

  // Crumpled pocket fold creases, weathered moisture stains & ink smudges
  g.strokeStyle = 'rgba(42,32,20,0.34)';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(px + 18, py + 148);
  g.lineTo(px + pw - 16, py + 195);
  g.moveTo(px + 255, py + 10);
  g.lineTo(px + 220, py + ph - 22);
  g.moveTo(px + 495, py + 6);
  g.lineTo(px + 530, py + ph - 32);
  g.stroke();

  for (const [sx, sy, sr, sa] of [
    [px + 115, py + 85, 58, 0.14],
    [px + 610, py + 110, 48, 0.16],
    [px + 540, py + 345, 70, 0.18],
    [px + 205, py + 310, 42, 0.12],
  ]) {
    g.fillStyle = `rgba(52,38,22,${sa})`;
    g.beginPath();
    g.arc(sx, sy, sr, 0, Math.PI * 2);
    g.fill();
  }

  // Strictly monochrome faded black charcoal handwriting ("tek renk siyah ve eskitilmiş tarzda")
  g.save();
  g.fillStyle = '#151311';
  g.textAlign = 'left';
  g.textBaseline = 'middle';

  g.save();
  g.translate(px + 48, py + 115);
  g.rotate(-0.015);
  g.font = 'italic 700 58px "Caveat", "Segoe Script", Georgia, serif';
  g.fillText('"Gündüzleri uyuduklarını', 0, 0);
  g.restore();

  g.save();
  g.translate(px + 54, py + 195);
  g.rotate(0.012);
  g.font = 'italic 700 58px "Caveat", "Segoe Script", Georgia, serif';
  g.fillText('sanıyordum.', 0, 0);
  g.restore();

  if (revealSecondLine) {
    const tremor = Math.sin(t * 24) * 0.6;
    g.save();
    g.translate(px + 62 + tremor, py + 312);
    g.rotate(-0.025);
    g.fillStyle = '#0D0B0A';
    g.font = 'italic 800 72px "Caveat", "Segoe Script", Georgia, serif';
    g.fillText('Yanılmışım."', 0, 0);
    g.strokeStyle = 'rgba(13,11,10,0.75)';
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(6, 42);
    g.quadraticCurveTo(180, 46, 355, 34);
    g.stroke();
    g.restore();
  }
  g.restore();
  g.restore();
}

function drawHorrorRewindOverlay(g: CanvasRenderingContext2D, prog: number, t: number) {
  const c = clamp(prog, 0, 1);
  g.save();
  // Dark glitch wash + horizontal VHS tracking tear bars
  g.fillStyle = `rgba(4,6,14,${(0.32 + Math.sin(c * Math.PI) * 0.48).toFixed(2)})`;
  g.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  const rnd = mulberry32(Math.floor(t * 90) + 17);
  for (let i = 0; i < 16; i++) {
    const by = rnd() * LOGICAL_H;
    const bh = 6 + rnd() * 28;
    const col = i % 3 === 0 ? 'rgba(255,48,68,0.28)' : 'rgba(180,220,255,0.22)';
    g.fillStyle = col;
    g.fillRect(0, by, LOGICAL_W, bh);
  }

  // Chromatic scanlines & backward tape counter cue ("<< GERİ SARILIYOR")
  g.strokeStyle = 'rgba(255,255,255,0.22)';
  g.lineWidth = 3;
  for (let sy = 40; sy < LOGICAL_H; sy += 96) {
    g.beginPath();
    g.moveTo(0, sy + Math.sin(t * 65 + sy) * 8);
    g.lineTo(LOGICAL_W, sy + Math.sin(t * 65 + sy) * 8);
    g.stroke();
  }

  // Flashing day rewind counter (10. GÜN -> 9. GÜN -> 8. GECE)
  const stepText = c < 0.34 ? '<< 10. GÜN' : c < 0.68 ? '<< 9. GÜN' : '<< 8. GECE';
  g.fillStyle = 'rgba(6,8,16,0.84)';
  g.fillRect(LOGICAL_W * 0.5 - 245, 290, 490, 92);
  g.strokeStyle = PAL.bloodBright;
  g.lineWidth = 4;
  g.strokeRect(LOGICAL_W * 0.5 - 245, 290, 490, 92);
  g.fillStyle = '#FFE4A3';
  g.font = '900 54px monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(stepText, LOGICAL_W * 0.5 + (rnd() - 0.5) * 14, 338);
  g.restore();
}

function drawBinocularsProp(g: CanvasRenderingContext2D, x: number, y: number) {
  g.save();
  g.translate(x, y);
  drawPanelRect(g, -28, -14, 24, 34, '#1D222E', 3);
  drawPanelRect(g, 4, -14, 24, 34, '#1D222E', 3);
  drawPanelRect(g, -10, -6, 20, 14, '#12151E', 2.5);
  g.fillStyle = '#7389A8';
  g.beginPath();
  g.arc(-16, 20, 9, 0, Math.PI * 2);
  g.arc(16, 20, 9, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

interface DrawCharOpts {
  x: number;
  y: number;
  t: number;
  face?: number;
  flip?: boolean;
  pose?: ArmPose;
  emotion?: Emotion;
  walkPhase?: number;
  walkAmp?: number;
  isTalking?: boolean;
  talkAmp?: number;
  mouthEnabled?: boolean;
  darkSilhouette?: boolean;
  eyesClosed?: boolean;
  lean?: number;
  headTilt?: number;
  gestureAmp?: number;
  customScale?: number;
  crouch?: number;
  axeRaise?: number;
  drawHeldAxe?: boolean;
  drawBeltAxe?: boolean;
  drawHeldFlashlight?: boolean;
  flashlightAngle?: number;
  flashlightLit?: boolean;
  bloodyShoulder?: boolean;
}

function drawCharHead(
  g: CanvasRenderingContext2D,
  cfg: CharConfig,
  opts: {
    face: number;
    emotion: Emotion;
    isTalking: boolean;
    talkAmp: number;
    mouthEnabled: boolean;
    darkSilhouette: boolean;
    eyesClosed: boolean;
    pose: ArmPose;
    lineCol: string;
  }
) {
  const {
    face,
    emotion,
    isTalking,
    talkAmp,
    mouthEnabled,
    darkSilhouette,
    eyesClosed,
    pose,
    lineCol,
  } = opts;

  const isGaunt = !darkSilhouette && cfg.faceShape === 'gaunt';
  const earX = isGaunt ? 44 : 52;
  g.fillStyle = darkSilhouette ? '#0D1426' : cfg.shade;
  g.strokeStyle = lineCol;
  g.lineWidth = 2.5;
  g.beginPath();
  g.ellipse(-earX, 6, 7.5, 14.5, -0.1, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.beginPath();
  g.ellipse(earX, 6, 7.5, 14.5, 0.1, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  g.beginPath();
  if (isGaunt) {
    // Narrower gaunt face, hollow cheekbones, sharper pointed jaw
    g.moveTo(-43, -16);
    g.bezierCurveTo(-45, -62, 45, -62, 43, -16);
    g.lineTo(39, 14);
    g.lineTo(32, 34);
    g.quadraticCurveTo(16, 62, 0, 66);
    g.quadraticCurveTo(-16, 62, -32, 34);
    g.lineTo(-39, 14);
  } else {
    g.moveTo(-51, -14);
    g.bezierCurveTo(-53, -64, 53, -64, 51, -14);
    g.lineTo(45, 30);
    g.quadraticCurveTo(22, 61, 0, 64);
    g.quadraticCurveTo(-22, 61, -45, 30);
  }
  g.closePath();

  if (darkSilhouette) {
    g.fillStyle = '#0F1629';
  } else {
    const faceGrad = g.createLinearGradient(-46, -24, 48, 44);
    faceGrad.addColorStop(0, cfg.skin);
    faceGrad.addColorStop(0.7, cfg.skin);
    faceGrad.addColorStop(1, cfg.shade);
    g.fillStyle = faceGrad;
  }
  g.fill();

  g.strokeStyle = lineCol;
  g.lineWidth = 3;
  g.stroke();

  if (isGaunt) {
    // Sunken cheek hollows & subtle frostbite shadow lines
    g.strokeStyle = 'rgba(42,54,84,0.45)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-34, 14);
    g.quadraticCurveTo(-22, 26, -16, 40);
    g.moveTo(34, 14);
    g.quadraticCurveTo(22, 26, 16, 40);
    g.stroke();
  }

  if (!darkSilhouette) {
    g.fillStyle = cfg.hairCol;
    g.strokeStyle = lineCol;
    g.lineWidth = 2.8;
    if (cfg.hair === 'short') {
      g.beginPath();
      g.moveTo(-53, -14);
      g.bezierCurveTo(-55, -70, 55, -70, 53, -14);
      g.quadraticCurveTo(26, -40, -6, -37);
      g.quadraticCurveTo(-34, -40, -53, -14);
      g.closePath();
      g.fill();
      g.stroke();
    } else if (cfg.hair === 'messy') {
      // Wind-tousled jagged frozen hair locks for frostbitten Ahmet
      g.beginPath();
      g.moveTo(-45, -12);
      g.bezierCurveTo(-48, -68, 48, -68, 45, -12);
      g.lineTo(35, -30);
      g.lineTo(24, -14);
      g.lineTo(14, -34);
      g.lineTo(0, -10);
      g.lineTo(-14, -32);
      g.lineTo(-27, -14);
      g.lineTo(-36, -28);
      g.closePath();
      g.fill();
      g.stroke();
    } else if (cfg.hair === 'cap') {
      g.fillStyle = '#27201C';
      g.beginPath();
      g.arc(0, -24, 55, Math.PI, 0);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillRect(-55, -28, 128, 13);
      g.strokeRect(-55, -28, 128, 13);
    } else if (cfg.hair === 'fur_cap') {
      // Rugged winter fur hunter trapper cap (kalpak/kulaklıklı şapka) for Yaşlı Avcı
      g.fillStyle = '#2F251E';
      g.beginPath();
      g.arc(0, -26, 57, Math.PI, 0);
      g.closePath();
      g.fill();
      g.stroke();
      // Thick fleece/fur front brim & weathered ear flaps
      g.fillStyle = '#534A45';
      g.beginPath();
      g.roundRect(-58, -46, 116, 28, 10);
      g.fill();
      g.stroke();
      g.beginPath();
      g.roundRect(-62, -26, 18, 44, 8);
      g.roundRect(44, -26, 18, 44, 8);
      g.fill();
      g.stroke();
    } else if (cfg.hair === 'beanie') {
      // Episode 5 ribbed black knit beanie ("siyah bere") snug over Kerem's brow & ears
      g.fillStyle = cfg.hairCol;
      g.beginPath();
      g.moveTo(-55, -22);
      g.bezierCurveTo(-56, -78, 56, -78, 55, -22);
      g.closePath();
      g.fill();
      g.stroke();
      // Vertical knit rib lines
      g.strokeStyle = 'rgba(255,255,255,0.08)';
      g.lineWidth = 2;
      for (const rx of [-32, -16, 0, 16, 32]) {
        g.beginPath();
        g.moveTo(rx * 0.65, -62);
        g.quadraticCurveTo(rx, -44, rx, -24);
        g.stroke();
      }
      // Thick folded ribbed beanie cuff
      g.fillStyle = '#101218';
      g.strokeStyle = lineCol;
      g.lineWidth = 2.8;
      g.beginPath();
      g.roundRect(-57, -34, 114, 21, 9);
      g.fill();
      g.stroke();
    }
  }

  const fx = face * (isGaunt ? 17 : 20);
  const ey = -5;
  const eL = fx - (isGaunt ? 16 : 19);
  const eR = fx + (isGaunt ? 16 : 19);

  if (darkSilhouette) {
    g.fillStyle = '#C9D8EE';
    g.beginPath();
    g.ellipse(eL, ey, 5.5, 3.8, 0, 0, Math.PI * 2);
    g.ellipse(eR, ey, 5.5, 3.8, 0, 0, Math.PI * 2);
    g.fill();
  } else {
    if (isGaunt) {
      // Dark frostbitten hollows under eyes
      g.fillStyle = 'rgba(44,48,88,0.42)';
      g.beginPath();
      g.ellipse(eL, ey + 5, 11, 6.5, 0, 0, Math.PI * 2);
      g.ellipse(eR, ey + 5, 11, 6.5, 0, 0, Math.PI * 2);
      g.fill();
    }
    const browTilt =
      emotion === 'stern'
        ? 0.24
        : emotion === 'worried' || emotion === 'terrified' || emotion === 'shocked'
          ? -0.24
          : 0.04;
    const browY = eyesClosed ? ey - 9 : emotion === 'shocked' || emotion === 'terrified' ? ey - 15 : ey - 11;
    g.strokeStyle = lineCol;
    g.lineWidth = 3.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(eL - 10, browY - browTilt * 10);
    g.lineTo(eL + 10, browY + browTilt * 10);
    g.moveTo(eR - 10, browY + browTilt * 10);
    g.lineTo(eR + 10, browY - browTilt * 10);
    g.stroke();

    if (eyesClosed) {
      g.strokeStyle = lineCol;
      g.lineWidth = 3.2;
      g.lineCap = 'round';
      for (const ex of [eL, eR]) {
        g.beginPath();
        g.moveTo(ex - 9, ey - 1);
        g.quadraticCurveTo(ex, ey + 5, ex + 9, ey - 1);
        g.stroke();
      }
    } else {
      for (const ex of [eL, eR]) {
        g.fillStyle = '#F2F4F8';
        g.strokeStyle = lineCol;
        g.lineWidth = 2.2;
        g.beginPath();
        g.ellipse(ex, ey, 8.5, emotion === 'terrified' ? 7.2 : 5.4, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();

        g.fillStyle = '#151720';
        g.beginPath();
        g.arc(ex + face * 2.2, ey, emotion === 'terrified' ? 3.5 : 4.2, 0, Math.PI * 2);
        g.fill();
      }
    }

    g.strokeStyle = 'rgba(28,18,14,0.42)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(fx, ey + 6);
    g.lineTo(fx + face * 3, ey + 20);
    g.stroke();

    if (cfg.mustache) {
      g.fillStyle = cfg.hairCol;
      g.strokeStyle = lineCol;
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(fx - 23, 29);
      g.quadraticCurveTo(fx, 19, fx + 23, 29);
      g.quadraticCurveTo(fx, 24, fx - 23, 29);
      g.closePath();
      g.fill();
      g.stroke();
    }

    const my = cfg.mustache ? 39 : 34;
    if (cfg.lipColor) {
      // Visibly frostbitten blue-purple lips ("morarmış dudakları")
      g.fillStyle = cfg.lipColor;
      g.beginPath();
      g.ellipse(fx, my + 1, 13, 5.2, 0, 0, Math.PI * 2);
      g.fill();
    }
    if (isTalking && mouthEnabled) {
      const talkVal = clamp(talkAmp, 0, 1);
      const mh = 2.5 + talkVal * 9;
      const mw = 7.5 + talkVal * 5.5;
      g.fillStyle = '#2B1016';
      g.strokeStyle = cfg.lipColor ?? lineCol;
      g.lineWidth = cfg.lipColor ? 3.2 : 2.5;
      g.beginPath();
      g.ellipse(fx, my + mh * 0.12, mw, mh * 0.55, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    } else if (pose === 'blow_lamp') {
      g.fillStyle = '#2B1016';
      g.beginPath();
      g.arc(fx + 4, my, 4.2, 0, Math.PI * 2);
      g.fill();
    } else {
      g.strokeStyle = cfg.lipColor ?? lineCol;
      g.lineWidth = cfg.lipColor ? 3.6 : 3;
      if (emotion === 'shocked' || emotion === 'terrified' || emotion === 'worried' || emotion === 'stern') {
        g.beginPath();
        g.arc(fx, my + 7, 9.5, Math.PI + 0.3, -0.3);
        g.stroke();
      } else {
        g.beginPath();
        g.moveTo(fx - 9, my);
        g.lineTo(fx + 9, my);
        g.stroke();
      }
    }
  }
}

/**
 * Grounded cinematic 2D thriller human illustration — NO yellow rim outlines, NO facial blotches.
 */
function drawChar(g: CanvasRenderingContext2D, cfg: CharConfig, opts: DrawCharOpts) {
  const {
    x,
    y,
    t,
    face = 0.25,
    flip = false,
    pose = 'idle',
    emotion = 'neutral',
    walkPhase = 0,
    walkAmp = 0,
    isTalking = false,
    talkAmp = 0,
    mouthEnabled = true,
    darkSilhouette = false,
    eyesClosed = false,
    lean = 0,
    headTilt = 0,
    gestureAmp = 0,
    customScale,
    crouch = 0,
    axeRaise = 0,
    drawHeldAxe = false,
    drawBeltAxe = false,
    drawHeldFlashlight = false,
    flashlightAngle = -0.24,
    flashlightLit = true,
    bloodyShoulder = false,
  } = opts;

  const s = (customScale ?? cfg.s ?? 1) * 1.15;
  const cr = clamp(crouch, 0, 1);
  const hipDrop = cr * 62;
  const breath = Math.sin(t * 2.5 + cfg.id.length) * 1.8;
  const bob = Math.abs(Math.sin(walkPhase)) * (-6 * walkAmp);
  const shiverX = pose === 'shiver' ? Math.sin(t * 34) * 2.4 : 0;
  const activeGest = clamp((isTalking ? 0.45 + talkAmp * 0.7 : 0) + gestureAmp, 0, 1.35);

  g.save();
  g.translate(x + shiverX, y);

  g.fillStyle = 'rgba(3,5,12,0.58)';
  g.beginPath();
  g.ellipse(0, 4, (74 + cr * 12) * s, 16 * s, 0, 0, Math.PI * 2);
  g.fill();

  g.scale((flip ? -1 : 1) * s, s);
  g.rotate(lean);
  g.translate(0, bob);

  const lStep = Math.sin(walkPhase) * 34 * walkAmp + cr * -14;
  const rStep = -Math.sin(walkPhase) * 34 * walkAmp + cr * 16;
  const lLift = Math.max(0, Math.cos(walkPhase)) * 15 * walkAmp;
  const rLift = Math.max(0, -Math.cos(walkPhase)) * 15 * walkAmp;

  const lineCol = darkSilhouette ? '#050812' : '#121018';
  const kneeForwardDir = face >= 0 ? 1 : -1;

  for (const [legIdx, step, lift, hipX] of [
    [0, lStep, lLift, -25],
    [1, rStep, rLift, 25],
  ] as const) {
    const footX = hipX + step;
    const footY = -lift;
    const kneeX = (hipX + footX) * 0.5 + (legIdx === 0 ? -4 : 4) + cr * 34 * kneeForwardDir;
    const kneeY = -105 - lift * 0.5 + cr * 28;
    const thighW = cfg.style === 'sweater' ? 16 : 20;

    g.fillStyle = darkSilhouette ? '#090D1C' : '#1A1F2B';
    g.strokeStyle = lineCol;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(hipX - thighW, -198 + hipDrop);
    g.lineTo(kneeX - 16, kneeY);
    g.lineTo(footX - 14, footY - 34);
    g.lineTo(footX + 14, footY - 34);
    g.lineTo(kneeX + 16, kneeY);
    g.lineTo(hipX + thighW, -198 + hipDrop);
    g.closePath();
    g.fill();
    g.stroke();

    g.fillStyle = darkSilhouette ? '#050710' : '#211915';
    g.beginPath();
    g.roundRect(footX - 18, footY - 36, 48, 36, 9);
    g.fill();
    g.stroke();
  }

  // Winter coat OR thin torn sweater (Ahmet)
  const isBrownThickJacket = !darkSilhouette && cfg.coat === '#3E2417';
  const isGreenHoodedParka = !darkSilhouette && cfg.coat === '#263B2C';
  const isThinSweater = !darkSilhouette && cfg.style === 'sweater';
  if (isGreenHoodedParka) {
    g.fillStyle = cfg.coatShade;
    g.strokeStyle = lineCol;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-64, -388 + hipDrop + breath);
    g.quadraticCurveTo(-70, -455 + hipDrop + breath, -26, -465 + hipDrop + breath);
    g.quadraticCurveTo(0, -470 + hipDrop + breath, 26, -465 + hipDrop + breath);
    g.quadraticCurveTo(70, -455 + hipDrop + breath, 64, -388 + hipDrop + breath);
    g.closePath();
    g.fill();
    g.stroke();
  }
  const bTop = -402 + hipDrop + breath;
  const bBot = -182 + hipDrop + breath * 0.4;
  const shoulderW = isThinSweater ? 52 : isBrownThickJacket || isGreenHoodedParka ? 72 : 66;
  const hemW = isThinSweater ? 47 : isBrownThickJacket || isGreenHoodedParka ? 82 : 76;
  g.save();
  g.beginPath();
  g.moveTo(-shoulderW, bTop + 18);
  g.quadraticCurveTo(0, bTop - (isBrownThickJacket ? 12 : isThinSweater ? 2 : 8), shoulderW, bTop + 18);
  g.lineTo(hemW, bBot - 16);
  g.quadraticCurveTo(0, bBot + (isThinSweater ? 4 : 10), -hemW, bBot - 16);
  g.closePath();

  if (darkSilhouette) {
    g.fillStyle = '#0C1224';
  } else {
    const coatGrad = g.createLinearGradient(-shoulderW, bTop, hemW, bBot);
    coatGrad.addColorStop(0, cfg.coat);
    coatGrad.addColorStop(0.65, cfg.coat);
    coatGrad.addColorStop(1, cfg.coatShade);
    g.fillStyle = coatGrad;
  }
  g.fill();
  g.strokeStyle = lineCol;
  g.lineWidth = 3.2;
  g.stroke();

  if (!darkSilhouette) {
    g.save();
    g.clip();
    if (isThinSweater) {
      // Ribbed crew-neck opening showing freezing bare collarbone/undershirt, yarn texture & torn ragged patches
      g.fillStyle = cfg.shade;
      g.beginPath();
      g.ellipse(0, bTop + 10, 23, 14, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.strokeStyle = 'rgba(18,24,36,0.34)';
      g.lineWidth = 2;
      for (let ky = bTop + 36; ky < bBot - 18; ky += 22) {
        g.beginPath();
        g.moveTo(-hemW, ky);
        g.lineTo(hemW, ky);
        g.stroke();
      }
      // Torn jagged sweater holes revealing frozen skin underneath
      g.fillStyle = cfg.shade;
      g.strokeStyle = lineCol;
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(22, bTop + 56);
      g.lineTo(39, bTop + 62);
      g.lineTo(34, bTop + 76);
      g.lineTo(18, bTop + 70);
      g.closePath();
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(-36, bBot - 48);
      g.lineTo(-16, bBot - 54);
      g.lineTo(-22, bBot - 36);
      g.closePath();
      g.fill();
      g.stroke();
    } else {
      if (isBrownThickJacket || isGreenHoodedParka) {
        g.strokeStyle = 'rgba(10,14,10,0.42)';
        g.lineWidth = 2.4;
        if (isBrownThickJacket) {
          for (let qy = bTop + 56; qy < bBot - 16; qy += 46) {
            g.beginPath();
            g.moveTo(-hemW, qy);
            g.quadraticCurveTo(0, qy + 8, hemW, qy);
            g.stroke();
          }
        }
        g.fillStyle = cfg.coatShade;
        g.strokeStyle = lineCol;
        g.lineWidth = 2.2;
        g.fillRect(-58, bBot - 68, 32, 34);
        g.strokeRect(-58, bBot - 68, 32, 34);
        g.fillRect(26, bBot - 68, 32, 34);
        g.strokeRect(26, bBot - 68, 32, 34);
      }
      g.strokeStyle = lineCol;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(0, bTop + 8);
      g.lineTo(0, bBot + 4);
      g.stroke();
    }
    if (cfg.scarf) {
      g.fillStyle = cfg.scarf;
      g.fillRect(-56, bTop - 6, 112, 28);
      g.strokeRect(-56, bTop - 6, 112, 28);
      g.fillRect(10, bTop + 20, 22, 64);
      g.strokeRect(10, bTop + 20, 22, 64);
      if (isGreenHoodedParka) {
        g.strokeStyle = 'rgba(20,24,32,0.34)';
        g.lineWidth = 2;
        for (let kx = -44; kx <= 44; kx += 12) {
          g.beginPath();
          g.moveTo(kx, bTop - 4);
          g.lineTo(kx, bTop + 20);
          g.stroke();
        }
      }
    }
    if (isBrownThickJacket) {
      g.fillStyle = cfg.coatShade;
      g.strokeStyle = lineCol;
      g.lineWidth = 2.6;
      g.beginPath();
      g.roundRect(-52, bTop - 10, 104, 24, 9);
      g.fill();
      g.stroke();
    }
    if (bloodyShoulder) {
      // Realistic hunter coat collar lapels, stitched canvas seam & dark crimson shoulder wound (Avcı continuity)
      g.fillStyle = cfg.coatShade;
      g.strokeStyle = lineCol;
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(-42, bTop - 4);
      g.lineTo(-10, bTop + 56);
      g.lineTo(-28, bTop + 72);
      g.closePath();
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(42, bTop - 4);
      g.lineTo(10, bTop + 56);
      g.lineTo(28, bTop + 72);
      g.closePath();
      g.fill();
      g.stroke();
      g.strokeStyle = 'rgba(20, 26, 18, 0.55)';
      g.setLineDash([7, 5]);
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-14, bTop + 58);
      g.lineTo(-14, bTop + 178);
      g.stroke();
      g.setLineDash([]);

      // Dark crimson blood soak & jagged tear across right shoulder/chest (Avcı continuity from Ep 6)
      const bGrad = g.createRadialGradient(48, bTop + 44, 6, 42, bTop + 62, 68);
      bGrad.addColorStop(0, 'rgba(138,10,20,0.92)');
      bGrad.addColorStop(0.55, 'rgba(92,8,16,0.72)');
      bGrad.addColorStop(1, 'rgba(60,4,10,0)');
      g.fillStyle = bGrad;
      g.fillRect(-10, bTop - 4, 96, 155);
      g.fillStyle = 'rgba(105,8,16,0.84)';
      g.beginPath();
      g.ellipse(44, bTop + 48, 24, 34, 0.35, 0, Math.PI * 2);
      g.fill();
      g.fillRect(34, bTop + 70, 8, 48);
      g.fillRect(52, bTop + 66, 6, 36);
    }
    g.restore();
  }
  g.restore();

  // Neck
  g.fillStyle = darkSilhouette ? '#0D1426' : cfg.shade;
  g.strokeStyle = lineCol;
  g.lineWidth = 2.8;
  g.fillRect(isThinSweater ? -14 : -17, -432 + hipDrop + breath, isThinSweater ? 28 : 34, 36);
  g.strokeRect(isThinSweater ? -14 : -17, -432 + hipDrop + breath, isThinSweater ? 28 : 34, 36);

  // Compute kinematic grip points when holding axe with BOTH hands (kept cleanly IN FRONT OF torso & face!)
  const raiseP = clamp(axeRaise, 0, 1);
  const fwdShift = face * 38 * (0.35 + 0.65 * raiseP);
  const twoAxeGripL = {
    x: lerp(-8, -14, raiseP) + fwdShift,
    y: lerp(-248, -504, raiseP) + hipDrop + breath * 0.5,
  };
  const twoAxeGripR = {
    x: lerp(42, 46, raiseP) + fwdShift,
    y: lerp(-324, -568, raiseP) + hipDrop + breath * 0.5,
  };

  const drawSingleArm = (side: 'L' | 'R', skipHand = false) => {
    const dir = side === 'L' ? -1 : 1;
    const arm = getArmJoints(pose, side, t);
    let sx = arm.sx * (isThinSweater ? 0.8 : 1);
    let sy = arm.sy + hipDrop + breath * 0.6;
    let ex = arm.ex * (isThinSweater ? 0.84 : 1);
    let ey = arm.ey + hipDrop;
    let hx = arm.hx * (isThinSweater ? 0.84 : 1);
    let hy = arm.hy + hipDrop;

    if (pose === 'hold_axe_two' && (drawHeldAxe || raiseP > 0.01)) {
      if (side === 'L') {
        sx = -62;
        ex = lerp(-86, -68, raiseP) + fwdShift * 0.5;
        ey = lerp(-304, -420, raiseP) + hipDrop;
        hx = twoAxeGripL.x;
        hy = twoAxeGripL.y;
      } else {
        sx = 62;
        ex = lerp(98, 96, raiseP) + fwdShift * 0.45;
        ey = lerp(-318, -455, raiseP) + hipDrop;
        hx = twoAxeGripR.x;
        hy = twoAxeGripR.y;
      }
    } else if (walkAmp > 0.05) {
      const swing = Math.sin(walkPhase) * 26 * walkAmp * (side === 'L' ? 1 : -1);
      hx += swing;
      ex += swing * 0.45;
    } else if (activeGest > 0.02) {
      if (side === 'L' && pose !== 'binoculars') {
        const wave = Math.sin(t * 6.8 + 0.6);
        ex -= activeGest * 10 * dir * -1;
        ey -= activeGest * (18 + wave * 10);
        hx += activeGest * (18 + Math.cos(t * 5.2) * 14);
        hy -= activeGest * (54 + wave * 20);
      } else if (side === 'R' && pose === 'hold_radio') {
        hy += Math.sin(t * 8.5) * 3.5 * activeGest;
      }
    }

    g.strokeStyle = lineCol;
    g.lineWidth = isThinSweater ? 21 : isBrownThickJacket ? 29 : 25;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(sx, sy);
    g.lineTo(ex, ey);
    g.lineTo(hx, hy);
    g.stroke();

    g.strokeStyle = darkSilhouette ? '#0C1224' : side === 'R' ? cfg.coatShade : cfg.coat;
    g.lineWidth = isThinSweater ? 15 : isBrownThickJacket ? 22 : 18;
    g.stroke();

    if (!skipHand) {
      g.fillStyle = darkSilhouette ? '#131B30' : cfg.skin;
      g.strokeStyle = lineCol;
      g.lineWidth = 2.5;
      g.beginPath();
      g.ellipse(hx, hy, 12, 14, 0.2, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  };

  const drawHeadBlock = () => {
    const talkNod = isTalking ? Math.sin(t * 9.5) * (0.025 + talkAmp * 0.04) : 0;
    g.save();
    g.translate(0, -482 + hipDrop + breath + (isTalking ? talkAmp * 2.5 : 0));
    g.rotate(headTilt + talkNod);
    drawCharHead(g, cfg, {
      face,
      emotion,
      isTalking,
      talkAmp,
      mouthEnabled,
      darkSilhouette,
      eyesClosed,
      pose,
      lineCol,
    });
    g.restore();
  };

  if (drawHeldAxe && pose === 'hold_axe_two') {
    // Draw head FIRST so both raised arms, fists, and wood axe always render cleanly IN FRONT OF face & torso!
    drawHeadBlock();
    drawSingleArm('L', true);
    drawSingleArm('R', true);

    const dx = twoAxeGripR.x - twoAxeGripL.x;
    const dy = twoAxeGripR.y - twoAxeGripL.y;
    const handleAngle = Math.atan2(dy, dx) + Math.PI * 0.5;
    const midX = (twoAxeGripL.x + twoAxeGripR.x) * 0.5;
    const midY = (twoAxeGripL.y + twoAxeGripR.y) * 0.5;
    g.save();
    g.translate(midX, midY);
    g.rotate(handleAngle);
    drawAxeProp(g, 0, -28, 0);
    g.restore();

    for (const gp of [twoAxeGripL, twoAxeGripR]) {
      g.fillStyle = darkSilhouette ? '#131B30' : cfg.skin;
      g.strokeStyle = lineCol;
      g.lineWidth = 2.6;
      g.beginPath();
      g.ellipse(gp.x, gp.y, 13, 14, handleAngle, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  } else {
    drawSingleArm('L', false);
    drawSingleArm('R', false);
    if (drawHeldAxe && (pose === 'hold_axe' || pose === 'hold_flashlight')) {
      const rArm = getArmJoints(pose, 'R', t);
      drawAxeProp(g, rArm.hx + 10, rArm.hy + hipDrop - 35, 0.34);
    }
    if (drawHeldFlashlight) {
      const lArm = getArmJoints(pose === 'hold_flashlight' ? 'hold_flashlight' : pose, 'L', t);
      drawFlashlightProp(g, lArm.hx - 4, lArm.hy + hipDrop - 4, flashlightAngle, flashlightLit);
    }
    if (drawBeltAxe) {
      g.save();
      drawPanelRect(g, -66, -214 + hipDrop, 132, 16, '#1E1510', 2.5, '#070504');
      drawPanelRect(g, -10, -217 + hipDrop, 22, 22, '#737D8C', 2, '#070504');
      drawAxeProp(g, 52, -172 + hipDrop, 0.42);
      g.restore();
    }
    drawHeadBlock();
  }
  g.restore();
}

function drawEmptySpringCoat(g: CanvasRenderingContext2D, x: number, y: number) {
  g.save();
  g.translate(x, y);
  // Melting snow patch with dark dirt showing underneath
  g.fillStyle = '#3B3028';
  g.beginPath();
  g.ellipse(0, 14, 150, 38, 0, 0, Math.PI * 2);
  g.fill();

  // Crumpled empty winter coat lying flat on the ground — NO body inside!
  g.fillStyle = '#232833';
  g.strokeStyle = '#0B0D14';
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(-78, -22);
  g.quadraticCurveTo(-25, -52, 42, -36);
  g.lineTo(118, 12);
  g.quadraticCurveTo(35, 36, -64, 24);
  g.lineTo(-115, 2);
  g.closePath();
  g.fill();
  g.stroke();

  // Flat empty left & right sleeves sprawled out
  g.fillStyle = '#1B2029';
  g.beginPath();
  g.moveTo(-64, -18);
  g.lineTo(-142, 16);
  g.lineTo(-124, 34);
  g.lineTo(-54, 10);
  g.closePath();
  g.fill();
  g.stroke();

  g.beginPath();
  g.moveTo(42, -26);
  g.lineTo(132, -8);
  g.lineTo(126, 16);
  g.lineTo(44, -2);
  g.closePath();
  g.fill();
  g.stroke();

  // Open collar showing empty darkness inside
  g.fillStyle = '#090B12';
  g.beginPath();
  g.ellipse(-10, -34, 28, 12, -0.1, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.restore();
}

function drawKangalDog(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  barking: boolean,
  scale = 1,
  flip = false
) {
  g.save();
  g.translate(x, y);
  g.scale((flip ? -1 : 1) * scale, scale);

  // Ground shadow in deep snow
  g.fillStyle = 'rgba(4,6,14,0.52)';
  g.beginPath();
  g.ellipse(4, 8, 98, 20, 0, 0, Math.PI * 2);
  g.fill();

  const bounce = barking ? Math.abs(Math.sin(t * 18)) * -10 : 0;
  g.translate(0, bounce);

  // Authentic thick curled Kangal tail arcing high over back
  g.strokeStyle = INK;
  g.lineWidth = 15;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(-68, -126, 32, 0.2, Math.PI * 1.45);
  g.stroke();
  g.strokeStyle = '#B8A074';
  g.lineWidth = 9;
  g.beginPath();
  g.arc(-68, -126, 32, 0.25, Math.PI * 1.4);
  g.stroke();

  // Far-side hind & front legs (darker shade for depth)
  g.strokeStyle = '#231D18';
  g.lineWidth = 14;
  g.beginPath();
  g.moveTo(-44, -76);
  g.lineTo(-58, -32);
  g.lineTo(-52, 2);
  g.moveTo(46, -72);
  g.lineTo(54, -2);
  g.stroke();

  // Muscular fawn-buff Anatolian Kangal torso + deep chest ruff
  g.fillStyle = '#BFA77B';
  g.strokeStyle = INK;
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(-66, -122);
  g.quadraticCurveTo(-10, -138, 48, -136);
  g.quadraticCurveTo(78, -132, 74, -84);
  g.quadraticCurveTo(54, -56, 18, -64);
  g.quadraticCurveTo(-24, -68, -62, -74);
  g.closePath();
  g.fill();
  g.stroke();

  // Thick cream neck/chest fur ruff
  g.fillStyle = '#D5C39C';
  g.beginPath();
  g.moveTo(32, -134);
  g.quadraticCurveTo(72, -130, 74, -84);
  g.quadraticCurveTo(50, -68, 28, -94);
  g.closePath();
  g.fill();

  // Near-side sturdy hind leg & foreleg with snow-planted paws
  g.strokeStyle = '#9C845D';
  g.lineWidth = 15;
  g.beginPath();
  g.moveTo(-52, -76);
  g.lineTo(-68, -34);
  g.lineTo(-60, 4);
  g.moveTo(36, -74);
  g.lineTo(42, 4);
  g.stroke();

  g.fillStyle = '#B59E74';
  g.strokeStyle = INK;
  g.lineWidth = 3;
  for (const px of [-60, -50, 42, 56]) {
    g.beginPath();
    g.ellipse(px + 6, 4, 12, 6, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }

  // Iconic heavy spiked Sivas Kangal iron guard collar ("çivili kangal tasması")
  g.save();
  g.translate(54, -124);
  g.rotate(0.45);
  drawPanelRect(g, -14, -26, 24, 52, '#343A46', 3, INK);
  g.fillStyle = '#9AA8BC';
  for (const sy of [-16, 0, 16]) {
    g.beginPath();
    g.moveTo(10, sy - 5);
    g.lineTo(23, sy);
    g.lineTo(10, sy + 5);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.restore();

  // Broad muscular Kangal head + distinctive BLACK FACE MASK + drooping V ears
  const headTilt = barking ? -0.22 + Math.sin(t * 22) * 0.06 : 0.08;
  g.save();
  g.translate(74, -146);
  g.rotate(headTilt);

  // Broad pale-fawn Kangal skull
  g.fillStyle = '#BFA77B';
  g.strokeStyle = INK;
  g.lineWidth = 4;
  g.beginPath();
  g.ellipse(-4, -2, 34, 29, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Iconic black Kangal muzzle & eye mask
  g.fillStyle = '#1B1715';
  g.beginPath();
  g.moveTo(2, -22);
  g.quadraticCurveTo(32, -16, 54, -8);
  g.lineTo(54, 12);
  g.quadraticCurveTo(30, 18, 4, 16);
  g.quadraticCurveTo(-8, 2, 2, -22);
  g.closePath();
  g.fill();
  g.stroke();

  // Open snarling jaw + white fangs when barking
  if (barking) {
    g.fillStyle = '#7E141D';
    g.beginPath();
    g.moveTo(20, 6);
    g.lineTo(52, 16);
    g.lineTo(44, 28);
    g.lineTo(14, 18);
    g.closePath();
    g.fill();
    g.stroke();
    // Upper & lower fangs
    g.fillStyle = '#F2EFE6';
    g.beginPath();
    g.moveTo(42, 8);
    g.lineTo(46, 17);
    g.lineTo(49, 9);
    g.moveTo(38, 22);
    g.lineTo(41, 14);
    g.lineTo(44, 23);
    g.fill();
  }

  // Drooping V-shaped dark Kangal ear
  g.fillStyle = '#211C18';
  g.strokeStyle = INK;
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(-14, -22);
  g.lineTo(-34, -8);
  g.lineTo(-22, 20);
  g.lineTo(-4, 2);
  g.closePath();
  g.fill();
  g.stroke();

  // Fierce watchful amber eye inside dark mask
  g.fillStyle = barking ? '#FFE4A3' : '#D99E38';
  g.beginPath();
  g.arc(12, -8, 5, 0, Math.PI * 2);
  g.fill();

  // Cold night breath mist puffing from snout
  if (barking) {
    const brProg = (t * 2.2) % 1;
    g.fillStyle = `rgba(215,234,255,${(Math.sin(brProg * Math.PI) * 0.42).toFixed(2)})`;
    g.beginPath();
    g.ellipse(68 + brProg * 36, 4 - brProg * 14, 16 + brProg * 18, 10 + brProg * 10, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  g.restore();
}

function drawBinocularsVillagePOV(
  g: CanvasRenderingContext2D,
  t: number,
  opts: {
    cy: number;
    r: number;
    zoom: number;
    showSmokeHint?: boolean;
    showDoorHint?: boolean;
  }
) {
  const { cy, r, zoom, showSmokeHint = false, showDoorHint = false } = opts;
  const cxL = 540 - r * 0.4927;
  const cxR = 540 + r * 0.4927;
  const halfSpan = (cxR - cxL) * 0.5;
  const theta = Math.acos(halfSpan / r);

  g.save();
  g.translate(540, cy);
  g.scale(zoom, zoom);
  g.translate(-540, -945);

  const bSky = g.createLinearGradient(0, 220, 0, 1020);
  bSky.addColorStop(0, '#040710');
  bSky.addColorStop(1, '#101B34');
  g.fillStyle = bSky;
  g.fillRect(-300, 120, LOGICAL_W + 600, 1500);

  // Snowy mountain silhouette & pines behind village plateau
  g.fillStyle = '#0B1122';
  g.beginPath();
  g.moveTo(-250, 920);
  g.lineTo(200, 675);
  g.lineTo(420, 825);
  g.lineTo(660, 645);
  g.lineTo(900, 800);
  g.lineTo(1330, 680);
  g.lineTo(1330, 1050);
  g.lineTo(-250, 1050);
  g.closePath();
  g.fill();

  for (let px = -80; px <= 1160; px += 96) {
    drawPineTree(g, px, 1015, 190 + (Math.abs(px) % 55), '#070D19');
  }
  drawPanelRect(g, -300, 1005, LOGICAL_W + 600, 660, '#6A82A3', 3);

  // Flanking dark smokeless neighbor houses (clearly visible beside main house!)
  drawVillageHouse(g, 230, 1015, 0.31, { litWindow: false, openDoor: false });
  drawVillageHouse(g, 850, 1015, 0.32, { litWindow: false, openDoor: false });

  // Complete main illuminated house centered cleanly inside binoculars (chimney + roof + lit window + wide-open door + snow spill!)
  drawVillageHouse(g, 540, 1010, 0.78, { litWindow: true, openDoor: true });

  drawSnow(g, t, 85, false);

  if (showSmokeHint) {
    const pGlow = 0.4 + 0.5 * Math.sin(t * 10);
    g.strokeStyle = `rgba(127,200,248,${pGlow.toFixed(2)})`;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(621, 745, 48, 0, Math.PI * 2);
    g.stroke();
  }

  if (showDoorHint) {
    const dGlow = 0.5 + 0.5 * Math.sin(t * 12);
    g.strokeStyle = `rgba(255,56,75,${dGlow.toFixed(2)})`;
    g.lineWidth = 6;
    g.strokeRect(580, 932, 78, 134);
  }
  g.restore();

  // Crisp HOLLOW twin-lens binocular union mask so both lenses + center bridge remain 100% open & empty!
  g.save();
  g.fillStyle = '#020409';
  g.beginPath();
  g.rect(-300, -300, LOGICAL_W + 600, LOGICAL_H + 600);
  g.arc(cxR, cy, r, Math.PI - theta, Math.PI + theta, true);
  g.arc(cxL, cy, r, -theta, theta, true);
  g.closePath();
  g.fill('evenodd');

  g.strokeStyle = 'rgba(175,205,235,0.14)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(540 - 38, cy);
  g.lineTo(540 + 38, cy);
  g.moveTo(540, cy - 28);
  g.lineTo(540, cy + 28);
  g.stroke();

  g.strokeStyle = '#141B30';
  g.lineWidth = 16;
  g.beginPath();
  g.arc(cxL, cy, r, theta, -theta, false);
  g.arc(cxR, cy, r, Math.PI + theta, Math.PI - theta, false);
  g.closePath();
  g.stroke();
  g.restore();
}

function drawSnow(g: CanvasRenderingContext2D, t: number, count: number, blizzard = false) {
  const rnd = mulberry32(404);
  g.save();
  for (let i = 0; i < count; i++) {
    const sx = rnd() * LOGICAL_W;
    const sy = rnd() * LOGICAL_H;
    const sp = 110 + rnd() * (blizzard ? 460 : 210);
    const wind = blizzard ? 390 : 75;
    const px = ((sx + t * wind + Math.sin(t * 2 + i) * 20) % (LOGICAL_W + 40)) - 20;
    const py = (sy + t * sp) % LOGICAL_H;
    const r = 1.6 + rnd() * (blizzard ? 4.8 : 3.5);
    g.fillStyle = `rgba(228, 240, 255, ${(0.25 + rnd() * 0.52).toFixed(2)})`;
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawGasLamp(g: CanvasRenderingContext2D, x: number, y: number, lit: boolean, t: number) {
  g.save();
  g.translate(x, y);
  if (lit) {
    const flicker = 1 + Math.sin(t * 19) * 0.06;
    const rad = g.createRadialGradient(0, -34, 8, 0, -34, 340 * flicker);
    rad.addColorStop(0, 'rgba(255,204,105,0.92)');
    rad.addColorStop(0.45, 'rgba(255,120,40,0.28)');
    rad.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = rad;
    g.fillRect(-350, -360, 700, 700);
  }
  drawPanelRect(g, -28, 0, 56, 26, '#6E5024', 3);
  g.fillStyle = lit ? '#FFE291' : 'rgba(155,180,210,0.2)';
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(0, -34, 24, 34, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  if (lit) {
    g.fillStyle = '#FF7024';
    g.beginPath();
    g.ellipse(0, -34, 7, 14, 0, 0, Math.PI * 2);
    g.fill();
  }
  drawPanelRect(g, -20, -76, 40, 12, '#533B19', 3);
  g.restore();
}

/**
 * @sensec.tv1 ("SEN SEÇ") style bold dynamic Shorts subtitles.
 */
function drawSubtitle(g: CanvasRenderingContext2D, t: number, shotId: string) {
  let cue: SubtitleCue | null = null;
  for (let i = 0; i < SUBTITLE_CUES.length; i++) {
    const c = SUBTITLE_CUES[i];
    if (t >= c.start && t <= c.end) {
      cue = c;
      break;
    }
  }
  if (!cue) return;

  const age = t - cue.start;
  const popScale = lerp(0.9, 1.0, easeOutBack(clamp(age / 0.1, 0, 1)));
  const baseY =
    (shotId === 's18' && t >= 148.8) ||
    (shotId === 'b2_s09' && t >= 96.8) ||
    (shotId === 'b3_s13' && t >= 151.4) ||
    (shotId === 'b4_s10' && t >= 148.0) ||
    (shotId === 'b5_s16' && t >= 164.4) ||
    (shotId === 'b6_s27' && t >= 156.9) ||
    (shotId === 'b7_s18' && t >= 85.8) ||
    (shotId === 'b8_s22' && t >= 124.85) ||
    (shotId === 'b9_s38' && t >= 152.35)
      ? 1665
      : 1530;

  g.save();
  g.translate(LOGICAL_W * 0.5, baseY);

  const fontSize = cue.text.length > 26 ? 50 : 58;
  g.font = `900 ${fontSize}px Impact, "Arial Black", sans-serif`;
  const maxW = 920;

  const words = cue.text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (g.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);

  // Soft wide atmospheric readability band (not a pill/box) so subtitles always pop cleanly
  const scrimH = lines.length * fontSize * 1.45 + 64;
  const scrimGrad = g.createLinearGradient(0, -scrimH * 0.55, 0, scrimH * 0.55);
  scrimGrad.addColorStop(0, 'rgba(3,5,12,0)');
  scrimGrad.addColorStop(0.5, 'rgba(3,5,12,0.56)');
  scrimGrad.addColorStop(1, 'rgba(3,5,12,0)');
  g.fillStyle = scrimGrad;
  g.fillRect(-LOGICAL_W * 0.5, -scrimH * 0.55, LOGICAL_W, scrimH);

  g.scale(popScale, popScale);

  const accentColor =
    cue.tone === 'red' ? '#FF384B' : cue.tone === 'gold' ? '#FFD452' : '#FFFFFF';
  const lh = fontSize * 1.18;
  const y0 = -((lines.length - 1) * lh) * 0.5;

  g.textBaseline = 'middle';
  g.lineJoin = 'round';

  lines.forEach((ln, idx) => {
    const ly = y0 + idx * lh;
    const accent = cue!.accentWord;
    if (accent && ln.includes(accent)) {
      const startIdx = ln.indexOf(accent);
      const before = ln.slice(0, startIdx);
      const after = ln.slice(startIdx + accent.length);
      const totalW = g.measureText(ln).width;
      let cursorX = -totalW * 0.5;

      const drawSeg = (seg: string, fill: string) => {
        if (!seg) return;
        const w = g.measureText(seg).width;
        g.textAlign = 'left';
        g.shadowColor = 'rgba(0,0,0,0.9)';
        g.shadowBlur = 16;
        g.shadowOffsetY = 6;
        g.lineWidth = 16;
        g.strokeStyle = '#05070E';
        g.strokeText(seg, cursorX, ly);
        g.shadowColor = 'transparent';
        g.fillStyle = fill;
        g.fillText(seg, cursorX, ly);
        cursorX += w;
      };

      drawSeg(before, '#FFFFFF');
      drawSeg(accent, accentColor);
      drawSeg(after, '#FFFFFF');
    } else {
      g.textAlign = 'center';
      g.shadowColor = 'rgba(0,0,0,0.9)';
      g.shadowBlur = 16;
      g.shadowOffsetY = 6;
      g.lineWidth = 16;
      g.strokeStyle = '#05070E';
      g.strokeText(ln, 0, ly);
      g.shadowColor = 'transparent';
      g.fillStyle = cue!.tone === 'red' && words.length <= 2 ? '#FF384B' : '#FFFFFF';
      g.fillText(ln, 0, ly);
    }
  });

  g.restore();
}

function drawRulesCard(g: CanvasRenderingContext2D, activeRule: 0 | 1 | 2 | 3, localT: number) {
  g.save();
  const px = 105;
  const py = 240;
  const pw = 870;
  const ph = 1080;
  g.shadowColor = 'rgba(0,0,0,0.82)';
  g.shadowBlur = 46;
  drawPanelRect(g, px, py, pw, ph, '#EAD8AC', 5);
  g.shadowColor = 'transparent';

  g.strokeStyle = 'rgba(70,90,130,0.22)';
  g.lineWidth = 3;
  for (let y = py + 170; y < py + ph - 50; y += 60) {
    g.beginPath();
    g.moveTo(px + 42, y);
    g.lineTo(px + pw - 42, y);
    g.stroke();
  }

  g.fillStyle = '#8C1C28';
  g.font = '900 48px Impact, "Arial Black", sans-serif';
  g.textAlign = 'center';
  g.fillText('BEKÇİ KURALLARI', px + pw * 0.5, py + 90);

  const rules = [
    {
      num: '1.',
      title: 'Baca tütmeyen evden ışık gelirse YAKLAŞMA.',
      sub: 'Duman yoksa uzak dur.',
    },
    {
      num: '2.',
      title: 'Gece kapıyı 3 kere çalana AÇMA.',
      sub: '2 kere çalan olursa HEMEN AÇ.',
    },
    {
      num: '3.',
      title: 'Köpekler havlamayı aniden keserse...',
      sub: 'BÜTÜN IŞIKLARI SÖNDÜR.',
    },
  ];

  rules.forEach((r, idx) => {
    const ry = py + 218 + idx * 275;
    const isHit = activeRule === idx + 1;
    const pulse = isHit ? 0.5 + 0.5 * Math.sin(localT * 8) : 0;

    if (isHit) {
      g.fillStyle = `rgba(180,25,40,${(0.14 + pulse * 0.1).toFixed(2)})`;
      g.fillRect(px + 34, ry - 44, pw - 68, 212);
      g.strokeStyle = PAL.blood;
      g.lineWidth = 4;
      g.strokeRect(px + 34, ry - 44, pw - 68, 212);
    }

    g.fillStyle = isHit ? '#9C1120' : '#1E1B18';
    g.font = '900 42px "Segoe UI", sans-serif';
    g.textAlign = 'left';
    g.fillText(`${r.num} ${r.title}`, px + 58, ry + 16, pw - 116);

    g.fillStyle = isHit ? '#2C2224' : '#4C4339';
    g.font = 'bold 32px "Segoe UI", sans-serif';
    g.fillText(r.sub, px + 100, ry + 82, pw - 150);
  });

  g.restore();
}

function drawRulesCardB2(g: CanvasRenderingContext2D, inkReveal: boolean, localT: number) {
  g.save();
  const px = 105;
  const py = 240;
  const pw = 870;
  const ph = 1080;
  g.shadowColor = 'rgba(0,0,0,0.82)';
  g.shadowBlur = 46;
  drawPanelRect(g, px, py, pw, ph, '#EAD8AC', 5);
  g.shadowColor = 'transparent';

  g.strokeStyle = 'rgba(70,90,130,0.22)';
  g.lineWidth = 3;
  for (let y = py + 170; y < py + ph - 50; y += 60) {
    g.beginPath();
    g.moveTo(px + 42, y);
    g.lineTo(px + pw - 42, y);
    g.stroke();
  }

  g.fillStyle = '#3B2C22';
  g.font = '900 48px Impact, "Arial Black", sans-serif';
  g.textAlign = 'center';
  g.fillText('BEKÇİ KURALLARI', px + pw * 0.5, py + 90);

  const rules = [
    {
      num: '1.',
      title: 'Baca tütmeyen evden ışık gelirse YAKLAŞMA.',
      sub: 'Duman yoksa uzak dur.',
    },
    {
      num: '2.',
      title: 'Gece kapıyı 3 kere çalana AÇMA.',
      sub: '2 kere çalan olursa HEMEN AÇ.',
    },
    {
      num: '3.',
      title: 'Köpekler havlamayı aniden keserse...',
      sub: 'BÜTÜN IŞIKLARI SÖNDÜR.',
    },
  ];

  rules.forEach((r, idx) => {
    const ry = py + 218 + idx * 275;
    const isForfeitRule = idx === 1 && inkReveal;
    const pulse = isForfeitRule ? 0.5 + 0.5 * Math.sin(localT * 8) : 0;

    if (isForfeitRule) {
      g.fillStyle = `rgba(170,15,28,${(0.16 + pulse * 0.1).toFixed(2)})`;
      g.fillRect(px + 34, ry - 44, pw - 68, 212);
      g.strokeStyle = PAL.blood;
      g.lineWidth = 4;
      g.strokeRect(px + 34, ry - 44, pw - 68, 212);
    }

    g.save();
    if (isForfeitRule) {
      g.translate(px + 58, ry + 16);
      g.rotate(-0.015);
      g.fillStyle = '#7A0814';
      g.font = 'italic 900 42px Georgia, serif';
      g.textAlign = 'left';
      g.fillText(`${r.num} ${r.title}`, 0, 0, pw - 116);
      g.fillStyle = '#991220';
      g.font = 'italic bold 32px Georgia, serif';
      g.fillText(r.sub, 42, 66, pw - 150);
    } else {
      g.fillStyle = '#25211D';
      g.font = '900 42px "Segoe UI", sans-serif';
      g.textAlign = 'left';
      g.fillText(`${r.num} ${r.title}`, px + 58, ry + 16, pw - 116);
      g.fillStyle = '#4C4339';
      g.font = 'bold 32px "Segoe UI", sans-serif';
      g.fillText(r.sub, px + 100, ry + 82, pw - 150);
    }
    g.restore();
  });

  g.restore();
}

function inRanges(t: number, ranges?: Array<[number, number]>): boolean {
  if (!ranges) return false;
  for (const [s, e] of ranges) {
    if (t >= s && t <= e) return true;
  }
  return false;
}

function getTalkAmp(t: number, shot: ShotDef, opts: RenderOptions): { active: boolean; amp: number } {
  if (!opts.mouthEnabled || shot.speaker === 'none' || shot.speaker === 'anlatici') {
    return { active: false, amp: 0 };
  }
  const hasRanges =
    (shot.muhtarTalkRanges && shot.muhtarTalkRanges.length > 0) ||
    (shot.keremTalkRanges && shot.keremTalkRanges.length > 0) ||
    (shot.avciTalkRanges && shot.avciTalkRanges.length > 0) ||
    (shot.ahmetTalkRanges && shot.ahmetTalkRanges.length > 0);
  if (hasRanges) {
    const talking =
      inRanges(t, shot.muhtarTalkRanges) ||
      inRanges(t, shot.keremTalkRanges) ||
      inRanges(t, shot.avciTalkRanges) ||
      inRanges(t, shot.ahmetTalkRanges);
    if (!talking) return { active: false, amp: 0 };
  } else {
    const ts = shot.talkStart ?? shot.start;
    const te = shot.talkEnd ?? shot.end;
    if (t < ts || t > te) return { active: false, amp: 0 };
  }

  let env = 0.72;
  if (opts.speechEnv && opts.speechEnv.length > 0) {
    const idx = clamp(Math.floor(t * 100), 0, opts.speechEnv.length - 1);
    const raw = opts.speechEnv[idx];
    env = hasRanges
      ? clamp(raw * 2.35, 0.34, 1.0)
      : raw > 0.08
        ? clamp(raw * 1.45, 0.15, 1.0)
        : 0.05;
  } else {
    env = Math.sin(t * 6.5) > -0.78 ? 1 : 0.12;
  }
  const syll = 0.55 + 0.45 * Math.sin(t * 24.0 + Math.sin(t * 9.0) * 1.5);
  return { active: true, amp: clamp(env * syll, 0, 1) };
}

function activeKnockAge(t: number, shot: ShotDef): number {
  const list = shot.knockList || [];
  let best = -1;
  for (const kt of list) {
    if (t >= kt && t - kt < 0.45) best = t - kt;
  }
  return best;
}

/**
 * Renders the standalone 9:16 Episode Cover / Thumbnail (Kapak) with bold typography.
 */
export function renderCoverTo(
  targetCtx: CanvasRenderingContext2D,
  W: number,
  H: number,
  coverInput?: CoverConfig
) {
  const cfg = coverInput ?? DEFAULT_COVER;
  targetCtx.save();
  if (W !== LOGICAL_W || H !== LOGICAL_H) {
    targetCtx.scale(W / LOGICAL_W, H / LOGICAL_H);
  }

  const bg = buildSetCanvas(
    cfg.episode >= 9
      ? 'mahzen_vinc_odasi'
      : cfg.episode >= 8
        ? 'mahzen_dev_labirent'
        : cfg.episode >= 7
          ? 'mahzen_kirik_muhur'
          : cfg.episode >= 6
            ? 'mahzen_kapak_kilit'
            : cfg.episode >= 5
              ? 'tas_pencere_dis'
              : cfg.episode >= 4
                ? 'secim_gece_kapisi'
                : cfg.episode >= 2
                  ? 'iki_golge'
                  : 'yayla_uzak'
  );
  targetCtx.drawImage(bg, -OVER_X, -OVER_Y);

  if (cfg.episode >= 9) {
    // Episode 9 Cinema Action+Horror Cover:
    // High-vaulted winch chamber with giant wire-netted counterweight boulder, floor-bolted lever,
    // dark shadow silhouettes climbing from the pit below, wounded Avcı showing inner coat pocket key & note, and grounded Kerem!
    drawEp9WinchRoomMachinery(targetCtx, 69.5, { showHatch: true, showWinch: true, leverPulled: 0, ladderLit: 0.72 });
    drawEp9AbyssClimbAndAhmet(targetCtx, 134.5, 'b9_s35', {
      yShift: 360,
      showAhmet: false,
      handsCount: 5,
    });

    // Dark crimson pit glow sweeping up around back-right pit curb
    const pitCrimson = targetCtx.createRadialGradient(845, 1290, 20, 845, 1290, 460);
    pitCrimson.addColorStop(0, 'rgba(175,18,32,0.34)');
    pitCrimson.addColorStop(0.55, 'rgba(65,10,18,0.18)');
    pitCrimson.addColorStop(1, 'rgba(3,5,10,0)');
    targetCtx.fillStyle = pitCrimson;
    targetCtx.fillRect(320, 740, 760, 960);

    drawSeatedWoundedAvci(targetCtx, {
      x: 245,
      y: 1475,
      t: 81.5,
      flip: true,
      darkSilhouette: false,
      shoveArmAmt: 0.25,
      isTalking: false,
      talkAmp: 0,
      mouthEnabled: false,
      openPocket: true,
    });

    const coverCharOpts = {
      x: 545,
      y: 1495,
      t: 49.32,
      face: 0.62,
      pose: 'hold_axe_two' as const,
      emotion: 'terrified' as const,
      lean: 0.08,
      axeRaise: 0.78,
      customScale: 1.16,
      drawHeldAxe: true,
    };
    drawChar(targetCtx, KEREM_BROWN_JACKET, coverCharOpts);
    drawEp9StrikeSparks(targetCtx, 675, 1060, 0.25);

    const botMist = targetCtx.createLinearGradient(0, 1440, 0, LOGICAL_H);
    botMist.addColorStop(0, 'rgba(4,6,12,0)');
    botMist.addColorStop(1, 'rgba(2,3,8,0.92)');
    targetCtx.fillStyle = botMist;
    targetCtx.fillRect(0, 1440, LOGICAL_W, 480);
  } else if (cfg.episode >= 8) {
    // Ominous creeping darkness & stretched humanoid shadow silhouette looming across the right stone arch toward Avcı
    const redLurker = targetCtx.createRadialGradient(845, 940, 18, 845, 940, 480);
    redLurker.addColorStop(0, 'rgba(155,18,32,0.28)');
    redLurker.addColorStop(0.55, 'rgba(55,10,18,0.16)');
    redLurker.addColorStop(1, 'rgba(3,5,10,0)');
    targetCtx.fillStyle = redLurker;
    targetCtx.fillRect(320, 440, 760, 960);

    drawEp8CreepingShadow(targetCtx, 47.8, 0.78, false, true);

    drawSeatedWoundedAvci(targetCtx, {
      x: 245,
      y: 1470,
      t: 43.2,
      flip: true,
      darkSilhouette: false,
      shoveArmAmt: 0.15,
      isTalking: false,
      talkAmp: 0,
      mouthEnabled: false,
    });

    const coverCharOpts = {
      x: 470,
      y: 1525,
      t: 48.0,
      face: 0.56,
      pose: 'hold_flashlight' as const,
      emotion: 'terrified' as const,
      lean: 0.06,
      customScale: 1.2,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -0.28,
      flashlightLit: true,
    };
    const covBeam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, {
      ...coverCharOpts,
      beamDist: 650,
    });
    drawFlashlightCone(targetCtx, covBeam.sx, covBeam.sy, covBeam.tx, covBeam.ty, 0.46, 0.9);
    drawChar(targetCtx, KEREM_BROWN_JACKET, coverCharOpts);

    const botMist = targetCtx.createLinearGradient(0, 1440, 0, LOGICAL_H);
    botMist.addColorStop(0, 'rgba(4,6,12,0)');
    botMist.addColorStop(1, 'rgba(2,3,8,0.92)');
    targetCtx.fillStyle = botMist;
    targetCtx.fillRect(0, 1440, LOGICAL_W, 480);
  } else if (cfg.episode >= 7) {
    // Cinematic Episode 7 Cover: Damp weathered cellar chamber, cracked Arabic monolith standing in floor,
    // eerie dark mountain tunnel glowing behind it + Kerem in Ep 1-6 brown winter jacket gripping axe & tactical flashlight!
    drawEp7BrokenStoneSeal(targetCtx, 3.2, 1.0, 0.85);

    const crimsonTunnel = targetCtx.createRadialGradient(540, 1080, 35, 540, 1080, 480);
    crimsonTunnel.addColorStop(0, 'rgba(180,18,34,0.34)');
    crimsonTunnel.addColorStop(0.55, 'rgba(70,10,20,0.16)');
    crimsonTunnel.addColorStop(1, 'rgba(4,6,12,0)');
    targetCtx.fillStyle = crimsonTunnel;
    targetCtx.fillRect(0, 540, LOGICAL_W, 1060);

    // Exact pixel-aligned flashlight emitter + volumetric cone illuminating the cracked Arabic monolith
    const coverCharOpts = {
      x: 375,
      y: 1515,
      t: 33.8,
      face: 0.45,
      pose: 'hold_flashlight' as const,
      emotion: 'terrified' as const,
      lean: 0.05,
      customScale: 1.24,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -0.22,
      flashlightLit: true,
    };
    const covBeam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, {
      ...coverCharOpts,
      beamDist: 640,
    });
    drawFlashlightCone(targetCtx, covBeam.sx, covBeam.sy, covBeam.tx, covBeam.ty, 0.44, 0.88);

    // Foreground Kerem (locked Ep 1-6 brown winter jacket + red scarf) with axe & flashlight
    drawChar(targetCtx, KEREM_BROWN_JACKET, coverCharOpts);

    const botMist = targetCtx.createLinearGradient(0, 1440, 0, LOGICAL_H);
    botMist.addColorStop(0, 'rgba(4,6,12,0)');
    botMist.addColorStop(1, 'rgba(2,3,8,0.92)');
    targetCtx.fillStyle = botMist;
    targetCtx.fillRect(0, 1440, LOGICAL_W, 480);
  } else if (cfg.episode >= 6) {
    // Cinematic Episode 6 Scene Cover: Straight from the North Ridge Stone Cellar Climax (b6_s26c/d)
    // Dramatic diagonal volumetric moonlight + eerie crimson cellar seam glow + sculpted snow mounds + Kerem raising axe!
    const cineSky = targetCtx.createLinearGradient(0, 0, 0, LOGICAL_H);
    cineSky.addColorStop(0, 'rgba(3,5,12,0.88)');
    cineSky.addColorStop(0.42, 'rgba(9,16,32,0.52)');
    cineSky.addColorStop(0.72, 'rgba(18,10,18,0.44)');
    cineSky.addColorStop(1, 'rgba(3,4,10,0.94)');
    targetCtx.fillStyle = cineSky;
    targetCtx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    // Towering northern ridge winter pines silhouetted against misty mountain moonlight
    drawPineTree(targetCtx, 92, 1185, 420, '#070C17');
    drawPineTree(targetCtx, 230, 1160, 310, '#0A1220');
    drawPineTree(targetCtx, 990, 1175, 430, '#070C17');
    drawPineTree(targetCtx, 855, 1155, 300, '#0A1220');

    // Diagonal cold silver-blue moonlight beam illuminating Kerem & the padlocked hatch
    targetCtx.save();
    const moonBeam = targetCtx.createLinearGradient(180, 320, 680, 1480);
    moonBeam.addColorStop(0, 'rgba(135,180,235,0.22)');
    moonBeam.addColorStop(0.55, 'rgba(110,155,215,0.12)');
    moonBeam.addColorStop(1, 'rgba(110,155,215,0)');
    targetCtx.fillStyle = moonBeam;
    targetCtx.beginPath();
    targetCtx.moveTo(60, 240);
    targetCtx.lineTo(490, 240);
    targetCtx.lineTo(940, 1540);
    targetCtx.lineTo(140, 1540);
    targetCtx.closePath();
    targetCtx.fill();
    targetCtx.restore();

    // Sinister warm crimson glow spilling upward from beneath the vibrating cellar hatch seam
    const crimsonPit = targetCtx.createRadialGradient(540, 1340, 35, 540, 1320, 500);
    crimsonPit.addColorStop(0, 'rgba(224,24,42,0.56)');
    crimsonPit.addColorStop(0.45, 'rgba(140,14,28,0.28)');
    crimsonPit.addColorStop(1, 'rgba(5,7,14,0)');
    targetCtx.fillStyle = crimsonPit;
    targetCtx.fillRect(40, 860, 1000, 920);

    // Exact Episode 6 North Ridge Stone Cellar Hatch (with sculpted snow drifts pushed aside & crimson crack pulse!)
    targetCtx.save();
    targetCtx.translate(540, 1365);
    targetCtx.scale(1.18, 1.18);
    targetCtx.translate(-540, -1210);
    drawEp6IronHatchCloseUp(targetCtx, 2.2, 0.86, 0.72, true);
    targetCtx.restore();

    // Glowing red crack seam beneath the lower edge of the iron hatch
    const crackGlow = targetCtx.createRadialGradient(540, 1445, 10, 540, 1445, 290);
    crackGlow.addColorStop(0, 'rgba(255,48,66,0.78)');
    crackGlow.addColorStop(0.45, 'rgba(210,20,38,0.28)');
    crackGlow.addColorStop(1, 'rgba(210,20,38,0)');
    targetCtx.fillStyle = crackGlow;
    targetCtx.fillRect(210, 1280, 660, 300);

    // Foreground cinematic shot of Kerem in exact Episode 5/6 brown quilted jacket & dark red scarf raising axe overhead!
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 475,
      y: 1295,
      t: 141.5,
      face: 0.42,
      pose: 'hold_axe_two',
      emotion: 'terrified',
      lean: 0.08,
      crouch: 0.14,
      axeRaise: 0.92,
      customScale: 1.24,
      drawHeldAxe: true,
    });

    // Subtle atmospheric swirling snow & foreground depth mist
    drawSnow(targetCtx, 4.8, 140, true);
    const botMist = targetCtx.createLinearGradient(0, 1420, 0, LOGICAL_H);
    botMist.addColorStop(0, 'rgba(6,10,20,0)');
    botMist.addColorStop(1, 'rgba(3,5,12,0.88)');
    targetCtx.fillStyle = botMist;
    targetCtx.fillRect(0, 1420, LOGICAL_W, 500);
  } else if (cfg.episode >= 5) {
    // Episode 5 Gloomy Action Cover: Stormy dark stone building backdrop, Kerem crashing out through shattered window,
    // jagged glass shards with blood splatters flying everywhere, exact 40-year video ledger in foreground!
    const darkAtmosphere = targetCtx.createLinearGradient(0, 0, 0, LOGICAL_H);
    darkAtmosphere.addColorStop(0, 'rgba(3,5,10,0.82)');
    darkAtmosphere.addColorStop(0.45, 'rgba(6,9,18,0.56)');
    darkAtmosphere.addColorStop(1, 'rgba(2,3,8,0.88)');
    targetCtx.fillStyle = darkAtmosphere;
    targetCtx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    // Stormy dark silhouetted pines & ominous misty moon/crimson glow
    drawPineTree(targetCtx, 95, 1180, 380, '#080D16');
    drawPineTree(targetCtx, 985, 1170, 400, '#080D16');
    const horrorGlow = targetCtx.createRadialGradient(540, 840, 40, 540, 840, 520);
    horrorGlow.addColorStop(0, 'rgba(175,18,32,0.42)');
    horrorGlow.addColorStop(0.55, 'rgba(65,10,18,0.22)');
    horrorGlow.addColorStop(1, 'rgba(5,7,14,0)');
    targetCtx.fillStyle = horrorGlow;
    targetCtx.fillRect(0, 320, LOGICAL_W, 1060);

    // Stone village hall exterior wall + shattered gothic stone window behind Kerem
    drawPanelRect(targetCtx, 130, 540, 820, 725, '#2A303B', 5, '#090B11');
    for (let sy = 590; sy < 1245; sy += 62) {
      targetCtx.strokeStyle = 'rgba(8,10,16,0.52)';
      targetCtx.lineWidth = 3;
      targetCtx.beginPath();
      targetCtx.moveTo(130, sy);
      targetCtx.lineTo(950, sy);
      targetCtx.stroke();
    }
    // Deep pitch-black broken window frame
    drawPanelRect(targetCtx, 275, 585, 530, 550, '#161A22', 6, '#06080D');
    drawPanelRect(targetCtx, 305, 615, 470, 490, '#04060C', 4, '#090C14');

    // Looming sinister crimson eyes deep inside the dark window behind Kerem!
    const eyeGlow = targetCtx.createRadialGradient(540, 740, 4, 540, 740, 120);
    eyeGlow.addColorStop(0, 'rgba(255,35,55,0.55)');
    eyeGlow.addColorStop(1, 'rgba(255,35,55,0)');
    targetCtx.fillStyle = eyeGlow;
    targetCtx.fillRect(420, 640, 240, 200);
    targetCtx.fillStyle = '#FF2A3B';
    targetCtx.beginPath();
    targetCtx.ellipse(518, 726, 11, 5.5, -0.15, 0, Math.PI * 2);
    targetCtx.ellipse(562, 726, 11, 5.5, 0.15, 0, Math.PI * 2);
    targetCtx.fill();

    // Jagged remaining glass teeth clinging to window rim with blood edges
    for (const pts of [
      [[305, 615], [365, 670], [305, 715]],
      [[775, 615], [715, 675], [775, 730]],
      [[305, 995], [355, 1035], [305, 1105]],
      [[775, 980], [720, 1030], [775, 1105]],
    ]) {
      targetCtx.fillStyle = 'rgba(155,195,230,0.42)';
      targetCtx.strokeStyle = 'rgba(225,244,255,0.75)';
      targetCtx.lineWidth = 2.5;
      targetCtx.beginPath();
      targetCtx.moveTo(pts[0][0], pts[0][1]);
      targetCtx.lineTo(pts[1][0], pts[1][1]);
      targetCtx.lineTo(pts[2][0], pts[2][1]);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.fillStyle = 'rgba(165,12,26,0.78)';
      targetCtx.beginPath();
      targetCtx.arc(pts[1][0], pts[1][1], 5.5, 0, Math.PI * 2);
      targetCtx.fill();
    }

    // Dynamic mid-air action leap: Kerem crashing forward & out through the shattered window gripping his axe!
    targetCtx.save();
    targetCtx.translate(525, 1142);
    targetCtx.rotate(-0.18);
    targetCtx.scale(1.12, 1.12);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 0,
      y: 0,
      t: 104.3,
      face: 0.42,
      pose: 'hold_axe',
      emotion: 'terrified',
      walkPhase: 2.3,
      walkAmp: 0.95,
      lean: 0.28,
      headTilt: -0.08,
    });
    drawAxeProp(targetCtx, 115, -210, 0.58);
    targetCtx.restore();

    // Jagged shattered glass shards exploding outward across the cover WITH crimson blood smears & droplets!
    const shardSpecs: Array<[number, number, number, number, number, boolean]> = [
      [185, 720, 62, 34, -0.55, true],
      [255, 845, 78, 42, -0.35, true],
      [150, 965, 58, 30, -0.82, false],
      [295, 635, 52, 28, -0.25, true],
      [815, 650, 68, 36, 0.42, true],
      [875, 790, 84, 44, 0.65, true],
      [785, 920, 64, 34, 0.35, false],
      [930, 1020, 74, 38, 0.88, true],
      [125, 1125, 72, 38, -0.42, true],
      [230, 1055, 54, 28, -0.68, false],
      [860, 1135, 66, 36, 0.48, true],
      [690, 610, 48, 26, 0.22, false],
      [395, 585, 50, 26, -0.18, true],
      [665, 1030, 76, 40, 0.58, true],
      [355, 1095, 64, 34, -0.45, true],
      [165, 1280, 58, 32, -0.72, true],
      [915, 1270, 62, 34, 0.74, true],
      [540, 1045, 52, 28, 0.18, true],
    ];
    for (const [sx, sy, sw, sh, srot, bloody] of shardSpecs) {
      targetCtx.save();
      targetCtx.translate(sx, sy);
      targetCtx.rotate(srot);
      targetCtx.shadowColor = 'rgba(0,0,0,0.68)';
      targetCtx.shadowBlur = 12;
      targetCtx.fillStyle = 'rgba(182,216,245,0.62)';
      targetCtx.strokeStyle = 'rgba(235,248,255,0.88)';
      targetCtx.lineWidth = 2.4;
      targetCtx.beginPath();
      targetCtx.moveTo(-sw * 0.52, -sh * 0.12);
      targetCtx.lineTo(0, -sh * 0.58);
      targetCtx.lineTo(sw * 0.56, sh * 0.08);
      targetCtx.lineTo(sw * 0.06, sh * 0.52);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.shadowColor = 'transparent';

      // Inner specular glass glint
      targetCtx.strokeStyle = 'rgba(255,255,255,0.65)';
      targetCtx.lineWidth = 1.6;
      targetCtx.beginPath();
      targetCtx.moveTo(-sw * 0.24, -sh * 0.1);
      targetCtx.lineTo(sw * 0.22, -sh * 0.22);
      targetCtx.stroke();

      if (bloody) {
        // Realistic dark crimson blood smear & dripping droplet on shard edge
        targetCtx.fillStyle = 'rgba(170,12,24,0.88)';
        targetCtx.beginPath();
        targetCtx.ellipse(sw * 0.14, sh * 0.06, sw * 0.22, sh * 0.14, 0.35, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.fillStyle = '#9E0816';
        targetCtx.beginPath();
        targetCtx.arc(sw * 0.26, sh * 0.3, 4.8, 0, Math.PI * 2);
        targetCtx.fill();
      }
      targetCtx.restore();
    }

    // Exact 40-year handwritten ledger from the video cleanly anchored in the foreground (zero text shift!)
    targetCtx.save();
    targetCtx.translate(540, 1410);
    targetCtx.rotate(-0.032);
    targetCtx.scale(0.82, 0.82);
    targetCtx.translate(-LOGICAL_W * 0.5, -910);
    drawEp5LedgerCloseUp(targetCtx, true, 90.0, 1.0);
    targetCtx.restore();

    drawSnow(targetCtx, 4.2, 110, false);
  } else if (cfg.episode >= 4) {
    // Episode 4 Cover: Exact small cobwebbed window (688, 464, 239, 307) showing cabin porch door, footprints & panicked Avcı knocking
    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.rect(688, 464, 239, 307);
    targetCtx.clip();
    targetCtx.fillStyle = '#070C18';
    targetCtx.fillRect(688, 464, 239, 307);
    drawPineTree(targetCtx, 718, 665, 115, '#09121F');
    targetCtx.fillStyle = '#758CA9';
    targetCtx.fillRect(688, 662, 239, 109);
    for (const [fx, fy] of [
      [712, 742], [734, 728], [752, 714], [774, 702], [794, 688],
    ]) {
      targetCtx.fillStyle = 'rgba(10,16,30,0.68)';
      targetCtx.beginPath();
      targetCtx.ellipse(fx, fy, 7, 3.5, -0.35, 0, Math.PI * 2);
      targetCtx.fill();
    }
    drawPanelRect(targetCtx, 832, 520, 98, 235, '#261A14', 3);
    drawPanelRect(targetCtx, 844, 562, 62, 165, '#19110D', 3);
    drawChar(targetCtx, CHARS.avci, {
      x: 812,
      y: 726,
      t: 1.8,
      face: 0.45,
      pose: 'knock_door',
      emotion: 'terrified',
      customScale: 0.41,
    });
    drawRifleProp(targetCtx, 795, 624, -0.78, 0.25);
    drawWindowFrost(targetCtx, 688, 464, 239, 307);
    targetCtx.restore();
    targetCtx.strokeStyle = '#2B1E17';
    targetCtx.lineWidth = 10;
    targetCtx.beginPath();
    targetCtx.moveTo(807, 464);
    targetCtx.lineTo(807, 771);
    targetCtx.moveTo(688, 618);
    targetCtx.lineTo(927, 618);
    targetCtx.stroke();

    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 520,
      y: 1620,
      t: 1.8,
      face: 0.85,
      pose: 'hold_axe',
      emotion: 'terrified',
      customScale: 1.38,
    });
    drawAxeProp(targetCtx, 675, 1345, 0.38);
  } else if (cfg.episode >= 3) {
    // Episode 3 Cover: Soft blue stove glow (no opaque blue square!) + yellow gas lamp + Kerem shadow + pointing wall shadow + Kerem holding walkie-talkie
    drawStoveGlow(targetCtx, 0.95, 1.8, 'blue');

    const lampGlow = targetCtx.createRadialGradient(845, 1215, 20, 620, 1180, 720);
    lampGlow.addColorStop(0, 'rgba(255,212,115,0.64)');
    lampGlow.addColorStop(0.5, 'rgba(255,140,48,0.20)');
    lampGlow.addColorStop(1, 'rgba(255,120,40,0)');
    targetCtx.fillStyle = lampGlow;
    targetCtx.fillRect(0, 560, LOGICAL_W, 1320);

    drawKeremShadow(targetCtx, 310, 1465, 1.02, 0.6, 1.8, { holdingRadio: true });
    drawWallCoatedShadow(targetCtx, 650, 1465, 1.32, 0.92, {
      pointAmount: 1.0,
      alive: true,
      t: 1.8,
    });
    drawGasLamp(targetCtx, 855, 1215, true, 2.4);
    drawChar(targetCtx, CHARS.kerem, {
      x: 390,
      y: 1600,
      t: 1.8,
      face: -0.55,
      pose: 'hold_radio',
      emotion: 'terrified',
      customScale: 1.38,
    });
    drawWalkieTalkie(targetCtx, 505, 918, -0.18, false);
    drawRadioWaves(targetCtx, 505, 902, 1.8, true);

    drawPanelRect(targetCtx, 695, 690, 265, 96, 'rgba(8,10,18,0.92)', 3, PAL.bloodBright);
    targetCtx.fillStyle = PAL.bloodBright;
    targetCtx.font = '900 58px monospace';
    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'middle';
    targetCtx.fillText('02:17', 827, 740);
  } else if (cfg.episode >= 2) {
    // Self-lit gas lamp glow flooding the cabin wall & casting the 2nd coated shadow behind Kerem
    const lampGlow = targetCtx.createRadialGradient(840, 1310, 20, 620, 1180, 680);
    lampGlow.addColorStop(0, 'rgba(255,212,115,0.68)');
    lampGlow.addColorStop(0.5, 'rgba(255,140,48,0.22)');
    lampGlow.addColorStop(1, 'rgba(255,120,40,0)');
    targetCtx.fillStyle = lampGlow;
    targetCtx.fillRect(0, 600, LOGICAL_W, 1320);

    drawWallCoatedShadow(targetCtx, 650, 1465, 1.32, 0.92);
    drawGasLamp(targetCtx, 845, 1345, true, 2.4);
    drawChar(targetCtx, CHARS.kerem, {
      x: 340,
      y: 1600,
      t: 1.8,
      face: -0.65,
      pose: 'hold_radio',
      emotion: 'terrified',
      customScale: 1.38,
    });
    drawWalkieTalkie(targetCtx, 425, 1085, -0.18);
  } else {
    drawSnow(targetCtx, 4.2, 130, true);
    targetCtx.save();
    targetCtx.globalAlpha = 0.85;
    drawChar(targetCtx, CHARS.bekci, {
      x: 820,
      y: 1350,
      t: 2.0,
      face: -0.4,
      pose: 'idle',
      emotion: 'neutral',
      darkSilhouette: true,
      customScale: 1.08,
    });
    targetCtx.restore();

    const beam = targetCtx.createRadialGradient(520, 1260, 20, 760, 1140, 440);
    beam.addColorStop(0, 'rgba(255,215,120,0.42)');
    beam.addColorStop(1, 'rgba(255,215,120,0)');
    targetCtx.fillStyle = beam;
    targetCtx.fillRect(160, 780, 920, 920);

    drawChar(targetCtx, CHARS.kerem, {
      x: 370,
      y: 1585,
      t: 1.8,
      face: 0.45,
      pose: 'hold_lamp',
      emotion: 'terrified',
      customScale: 1.4,
    });
  }

  const topGrad = targetCtx.createLinearGradient(0, 0, 0, 740);
  topGrad.addColorStop(0, 'rgba(2,3,8,0.97)');
  topGrad.addColorStop(0.68, 'rgba(4,5,12,0.72)');
  topGrad.addColorStop(1, 'rgba(4,5,12,0)');
  targetCtx.fillStyle = topGrad;
  targetCtx.fillRect(0, 0, LOGICAL_W, 740);

  const botGrad = targetCtx.createLinearGradient(0, 1500, 0, LOGICAL_H);
  botGrad.addColorStop(0, 'rgba(3,4,10,0)');
  botGrad.addColorStop(1, 'rgba(2,3,8,0.97)');
  targetCtx.fillStyle = botGrad;
  targetCtx.fillRect(0, 1500, LOGICAL_W, 420);

  targetCtx.fillStyle = cfg.episode >= 5 ? '#D4DCEB' : '#B8C6E4';
  targetCtx.font = '900 36px "Segoe UI", sans-serif';
  targetCtx.textAlign = 'center';
  targetCtx.shadowColor = 'rgba(0,0,0,0.9)';
  targetCtx.shadowBlur = 12;
  targetCtx.fillText(cfg.seriesTag.toUpperCase(), LOGICAL_W * 0.5, 105);
  targetCtx.shadowColor = 'transparent';

  if (cfg.episode >= 6) {
    // Black-and-crimson badge behind pure white "6. BÖLÜM"
    const epBadgeGrad = targetCtx.createLinearGradient(330, 142, 750, 244);
    epBadgeGrad.addColorStop(0, '#070508');
    epBadgeGrad.addColorStop(0.5, '#9E0E1D');
    epBadgeGrad.addColorStop(1, '#0A0306');
    targetCtx.save();
    targetCtx.fillStyle = epBadgeGrad;
    targetCtx.strokeStyle = '#D41C2E';
    targetCtx.lineWidth = 4;
    targetCtx.beginPath();
    targetCtx.roundRect(330, 142, 420, 102, 14);
    targetCtx.fill();
    targetCtx.stroke();
    targetCtx.restore();
  } else {
    drawPanelRect(
      targetCtx,
      330,
      142,
      420,
      102,
      cfg.episode >= 5 ? '#260409' : PAL.blood,
      4,
      cfg.episode >= 5 ? '#C41626' : INK
    );
  }
  targetCtx.fillStyle = '#FFFFFF';
  targetCtx.font = '900 68px Impact, "Arial Black", sans-serif';
  targetCtx.textAlign = 'center';
  targetCtx.textBaseline = 'middle';
  targetCtx.shadowColor = 'rgba(0,0,0,0.95)';
  targetCtx.shadowBlur = 12;
  targetCtx.fillText(cfg.episode >= 6 ? `${cfg.episode}. BÖLÜM` : `BÖLÜM ${cfg.episode}`, LOGICAL_W * 0.5, 196);
  targetCtx.shadowColor = 'transparent';

  const drawCoverLine = (
    txt: string,
    yPos: number,
    fillCol: string,
    style: 'solid' | 'bloody' | 'whiteRed' = 'solid'
  ) => {
    targetCtx.save();
    const isStyled = style !== 'solid';
    targetCtx.font = isStyled
      ? '900 124px Impact, "Arial Black", sans-serif'
      : '900 112px Impact, "Arial Black", sans-serif';
    const maxW = 970;
    const measured = targetCtx.measureText(txt).width;
    const scaleX = measured > maxW ? maxW / measured : 1;
    targetCtx.translate(LOGICAL_W * 0.5, yPos);
    targetCtx.scale(scaleX, 1);
    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'middle';
    targetCtx.lineJoin = 'round';

    targetCtx.shadowColor = isStyled ? 'rgba(0,0,0,0.98)' : 'rgba(0,0,0,0.92)';
    targetCtx.shadowBlur = isStyled ? 32 : 24;
    targetCtx.shadowOffsetY = isStyled ? 14 : 10;
    targetCtx.lineWidth = isStyled ? 30 : 22;
    targetCtx.strokeStyle = isStyled ? '#040103' : '#05070E';
    targetCtx.strokeText(txt, 0, 0);

    if (style === 'bloody') {
      targetCtx.shadowColor = 'transparent';
      targetCtx.lineWidth = 10;
      targetCtx.strokeStyle = '#38040A';
      targetCtx.strokeText(txt, 0, 0);

      const bloodGrad = targetCtx.createLinearGradient(0, -56, 0, 56);
      bloodGrad.addColorStop(0, '#FF3344');
      bloodGrad.addColorStop(0.52, '#AD0D1D');
      bloodGrad.addColorStop(0.84, '#47050C');
      bloodGrad.addColorStop(1, '#120205');
      targetCtx.fillStyle = bloodGrad;
      targetCtx.fillText(txt, 0, 0);

      const drawW = Math.min(measured, maxW);
      const dripOffsets = [-0.41, -0.27, -0.14, 0.04, 0.19, 0.34, 0.44];
      dripOffsets.forEach((frac, idx) => {
        const dx = frac * drawW;
        const dripLen = 22 + ((idx * 17) % 34);
        const dripGrad = targetCtx.createLinearGradient(dx, 36, dx, 36 + dripLen);
        dripGrad.addColorStop(0, '#4A050C');
        dripGrad.addColorStop(0.6, '#960A18');
        dripGrad.addColorStop(1, '#1A0205');
        targetCtx.fillStyle = dripGrad;
        targetCtx.strokeStyle = '#040103';
        targetCtx.lineWidth = 3;
        targetCtx.beginPath();
        targetCtx.moveTo(dx - 5, 36);
        targetCtx.lineTo(dx + 5, 36);
        targetCtx.lineTo(dx + 3.5, 36 + dripLen - 6);
        targetCtx.arc(dx, 36 + dripLen - 4, 5, 0, Math.PI, false);
        targetCtx.closePath();
        targetCtx.stroke();
        targetCtx.fill();
      });
    } else if (style === 'whiteRed') {
      // Crisp white-reddish gradient ("beyaz kırmızımsı") with dark crimson inner rim
      targetCtx.shadowColor = 'transparent';
      targetCtx.lineWidth = 9;
      targetCtx.strokeStyle = '#5B0B16';
      targetCtx.strokeText(txt, 0, 0);

      const whiteRedGrad = targetCtx.createLinearGradient(0, -56, 0, 56);
      whiteRedGrad.addColorStop(0, '#FFFFFF');
      whiteRedGrad.addColorStop(0.45, '#FFE0E4');
      whiteRedGrad.addColorStop(0.78, '#FF6878');
      whiteRedGrad.addColorStop(1, '#D82034');
      targetCtx.fillStyle = whiteRedGrad;
      targetCtx.fillText(txt, 0, 0);
    } else {
      targetCtx.shadowColor = 'transparent';
      targetCtx.fillStyle = fillCol;
      targetCtx.fillText(txt, 0, 0);
    }
    targetCtx.restore();
  };

  if (cfg.episode >= 6) {
    drawCoverLine(cfg.titleLine1.toUpperCase(), 348, '#FF2A3B', 'bloody');
    drawCoverLine(cfg.titleLine2.toUpperCase(), 484, '#FFE2E6', 'whiteRed');
  } else if (cfg.episode >= 5) {
    drawCoverLine(cfg.titleLine1.toUpperCase(), 348, '#FF2A3B', 'bloody');
    drawCoverLine(cfg.titleLine2.toUpperCase(), 484, '#FF2A3B', 'bloody');
  } else {
    drawCoverLine(cfg.titleLine1.toUpperCase(), 385, '#FFFFFF', 'solid');
    drawCoverLine(cfg.titleLine2.toUpperCase(), 515, PAL.lantern, 'solid');
  }

  drawPanelRect(
    targetCtx,
    120,
    1705,
    840,
    108,
    cfg.episode >= 5 ? 'rgba(14,4,8,0.95)' : 'rgba(6,9,18,0.94)',
    4,
    cfg.episode >= 5 ? '#B81828' : PAL.lantern
  );
  targetCtx.save();
  targetCtx.fillStyle = cfg.episode >= 5 ? '#FF4757' : PAL.lantern;
  targetCtx.font = '900 44px Impact, "Arial Black", sans-serif';
  const hookTxt = cfg.hookBadge.toUpperCase();
  const hookW = targetCtx.measureText(hookTxt).width;
  const hookScaleX = hookW > 790 ? 790 / hookW : 1;
  targetCtx.translate(LOGICAL_W * 0.5, 1760);
  targetCtx.scale(hookScaleX, 1);
  targetCtx.textAlign = 'center';
  targetCtx.textBaseline = 'middle';
  targetCtx.shadowColor = 'rgba(0,0,0,0.95)';
  targetCtx.shadowBlur = 12;
  targetCtx.fillText(hookTxt, 0, 0);
  targetCtx.restore();

  targetCtx.drawImage(getVignette(), 0, 0);
  targetCtx.restore();
}

export function renderFrameTo(
  targetCtx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  shots: ShotDef[],
  opts: RenderOptions
): number {
  targetCtx.save();
  if (W !== LOGICAL_W || H !== LOGICAL_H) {
    targetCtx.scale(W / LOGICAL_W, H / LOGICAL_H);
  }

  let shot = shots[shots.length - 1];
  let shotIdx = shots.length - 1;
  for (let i = 0; i < shots.length; i++) {
    if (t >= shots[i].start && t < shots[i].end) {
      shot = shots[i];
      shotIdx = i;
      break;
    }
  }

  const dur = Math.max(0.1, shot.end - shot.start);
  const localT = clamp(t - shot.start, 0, dur);
  const p = localT / dur;
  const talkInfo = getTalkAmp(t, shot, opts);
  const knockAge = activeKnockAge(t, shot);

  let shakeX = 0;
  let shakeY = 0;
  if (knockAge >= 0 && knockAge < 0.34) {
    const mag = (1 - knockAge / 0.34) * 32;
    shakeX = Math.sin(t * 130) * mag;
    shakeY = Math.cos(t * 112) * mag;
  } else if (
    shot.id === 's14' ||
    shot.id === 's15' ||
    shot.id === 's16' ||
    shot.id === 's17' ||
    shot.id === 'b2_s07' ||
    shot.id === 'b2_s08' ||
    shot.id === 'b3_s01' ||
    shot.id === 'b3_s03' ||
    shot.id === 'b3_s06' ||
    shot.id === 'b3_s11' ||
    shot.id === 'b4_s08' ||
    shot.id === 'b4_s09' ||
    shot.id === 'b5_s02' ||
    shot.id === 'b5_s12' ||
    shot.id === 'b5_s15' ||
    shot.id === 'b5_s16' ||
    shot.id === 'b6_s01' ||
    shot.id === 'b6_s02' ||
    shot.id === 'b6_s04' ||
    shot.id === 'b6_s06' ||
    shot.id === 'b6_s08' ||
    shot.id === 'b6_s09' ||
    shot.id === 'b6_s10' ||
    shot.id === 'b6_s12' ||
    shot.id === 'b6_s13' ||
    shot.id === 'b6_s18b' ||
    shot.id === 'b6_s19' ||
    shot.id === 'b6_s21' ||
    shot.id === 'b6_s24b' ||
    shot.id === 'b6_s24c' ||
    shot.id === 'b6_s25b' ||
    shot.id === 'b6_s26a' ||
    shot.id === 'b6_s26b' ||
    shot.id === 'b6_s26c' ||
    shot.id === 'b6_s26d' ||
    shot.id === 'b6_s27' ||
    shot.id === 'b7_s01' ||
    shot.id === 'b7_s02' ||
    shot.id === 'b7_s03' ||
    shot.id === 'b7_s05' ||
    shot.id === 'b7_s06' ||
    shot.id === 'b7_s07a' ||
    shot.id === 'b7_s07b' ||
    shot.id === 'b7_s07c' ||
    shot.id === 'b7_s10' ||
    shot.id === 'b7_s11' ||
    shot.id === 'b7_s12' ||
    shot.id === 'b7_s13a' ||
    shot.id === 'b7_s13b' ||
    shot.id === 'b7_s14' ||
    shot.id === 'b7_s15' ||
    shot.id === 'b7_s16' ||
    shot.id === 'b7_s17a' ||
    shot.id === 'b7_s17b' ||
    shot.id === 'b7_s18a' ||
    shot.id === 'b7_s18' ||
    shot.id.startsWith('b8_') ||
    shot.id.startsWith('b9_')
  ) {
    shakeX = Math.sin(t * 21) * (shot.id === 'b3_s01' ? 1.5 : 2.3);
    shakeY = Math.cos(t * 17) * (shot.id === 'b3_s01' ? 1.5 : 2.3);
  }
  if (shot.axeStrikeAt !== undefined && t >= shot.axeStrikeAt - 0.03 && t < shot.axeStrikeAt + 0.45) {
    const axeDecay = 1 - (t - (shot.axeStrikeAt - 0.03)) / 0.48;
    shakeX += Math.sin(t * 145) * 34 * axeDecay;
    shakeY += Math.cos(t * 122) * 30 * axeDecay;
  }
  if (shot.collapseAt !== undefined && t >= shot.collapseAt - 0.04 && t < shot.collapseAt + 1.45) {
    const colDecay = 1 - (t - (shot.collapseAt - 0.04)) / 1.49;
    shakeX += Math.sin(t * 155) * 42 * colDecay;
    shakeY += Math.cos(t * 130) * 38 * colDecay;
  }
  if (shot.rockShiftAt !== undefined && t >= shot.rockShiftAt - 0.02 && t < shot.rockShiftAt + 1.8) {
    const shDecay = 1 - (t - (shot.rockShiftAt - 0.02)) / 1.82;
    shakeX += Math.sin(t * 68) * 14 * shDecay;
    shakeY += Math.cos(t * 54) * 12 * shDecay;
  }
  if (shot.hatchSlamAt !== undefined && t >= shot.hatchSlamAt - 0.03 && t < shot.hatchSlamAt + 0.62) {
    const hatchDecay = 1 - (t - (shot.hatchSlamAt - 0.03)) / 0.65;
    shakeX += Math.sin(t * 155) * 44 * hatchDecay;
    shakeY += Math.cos(t * 130) * 42 * hatchDecay;
  }
  if ((shot.id === 'b7_s17a' || shot.id === 'b7_s17b') && t >= 65.05 && t < 74.15) {
    // Subterranean acoustic vibration rattling the camera during the pitch-lowered entity threat
    shakeX += Math.sin(t * 46) * 4.5;
    shakeY += Math.cos(t * 38) * 3.8;
  }
  if (shot.id === 'b8_s20b' && t >= 108.45 && t <= 118.25) {
    shakeX += Math.sin(t * 48) * 4.8;
    shakeY += Math.cos(t * 40) * 4.2;
  }
  if (shot.id === 'b9_s36' && t >= 139.15 && t <= 145.65) {
    // Subterranean freezing acoustic shockwave tremor during unseen Ahmet voice threat
    shakeX += Math.sin(t * 52) * 5.2;
    shakeY += Math.cos(t * 43) * 4.4;
  }
  if (shot.id === 'b9_s37') {
    shakeX += Math.sin(t * 40) * 4.0;
    shakeY += Math.cos(t * 35) * 3.5;
  }
  if (shot.id === 'b6_s06' && t >= (shot.slamAt ?? 23.55) - 0.04 && t < (shot.slamAt ?? 23.55) + 0.52) {
    const bangDecay = 1 - (t - ((shot.slamAt ?? 23.55) - 0.04)) / 0.56;
    shakeX += Math.sin(t * 140) * 32 * bangDecay;
    shakeY += Math.cos(t * 115) * 26 * bangDecay;
  }
  if (shot.id === 'b5_s12' && t >= 93.7 && t < 94.4) {
    const slamDecay = 1 - (t - 93.7) / 0.7;
    shakeX = Math.sin(t * 145) * 38 * slamDecay;
    shakeY = Math.cos(t * 120) * 38 * slamDecay;
  } else if (shot.id === 'b5_s12' && t >= 97.45 && t < 103.35) {
    // Overhead pounding footsteps rattling the ceiling joists above the empty stairs!
    for (const stepT of [97.72, 98.58, 99.45, 100.35, 101.25]) {
      const dt = t - stepT;
      if (dt >= 0 && dt < 0.28) {
        const decay = 1 - dt / 0.28;
        shakeY += Math.sin(dt * 95) * 14 * decay;
        shakeX += Math.cos(dt * 75) * 6 * decay;
      }
    }
  } else if (shot.id === 'b5_s12' && t >= 103.82 && t < 104.25) {
    const shatterDecay = 1 - (t - 103.82) / 0.43;
    shakeX += Math.sin(t * 130) * 12 * shatterDecay;
    shakeY += Math.cos(t * 110) * 10 * shatterDecay;
  } else if (shot.id === 'b5_s12' && t >= 105.85 && t < 106.25) {
    const landDecay = 1 - (t - 105.85) / 0.4;
    shakeY += Math.sin(t * 70) * 16 * landDecay;
  } else if (shot.id === 'b5_s12' && t >= 106.85 && t < 109.1) {
    // Measured brisk winter walking/jogging tremor back toward his cabin
    shakeY += Math.abs(Math.sin(t * 9.5)) * 4.5;
  }

  let camZoom = 1.0;
  let camPanX = 0;
  let camPivotX = LOGICAL_W * 0.5;
  let camPivotY = LOGICAL_H * 0.5;

  if (shot.id === 's01') camZoom = lerp(1.0, 1.09, p);
  else if (shot.id === 's04' && t >= 28.8) camZoom = lerp(1.0, 1.15, easeOutCubic((t - 28.8) / 2.2));
  else if (shot.id === 's13') camZoom = lerp(1.0, 1.14, easeOutCubic(p));
  else if (shot.id === 's16') camZoom = lerp(1.0, 1.08, p);
  else if (shot.id === 's17') camZoom = lerp(1.0, 1.06, p);
  else if (shot.id === 'b2_s01') camZoom = lerp(1.0, 1.08, p);
  else if (shot.id === 'b2_s03') camZoom = lerp(1.0, 1.18, easeOutCubic(p));
  else if (shot.id === 'b2_s06' && t >= 53.5) camZoom = lerp(1.0, 1.12, easeOutCubic((t - 53.5) / 3.0));
  else if (shot.id === 'b2_s08' && t >= 78.2) camZoom = lerp(1.0, 1.13, easeOutCubic((t - 78.2) / 3.5));
  else if (shot.id === 'b3_s01') {
    if (t < 4.2) {
      // Intense terrifying close-up directly on Kerem's face ("7. Gece. Siz B dediniz.") with creeping shadow over shoulder!
      const creep = clamp(t / 4.2, 0, 1);
      camZoom = lerp(2.48, 2.34, creep);
      camPivotX = lerp(448, 456, creep);
      camPivotY = lerp(942, 948, creep);
    } else if (t < 8.15) {
      // Smooth pull-back revealing frozen Kerem + pulsing red floor shadow boundary ("Kerem hiç kıpırdamıyor...")
      const pull = easeOutCubic(clamp((t - 4.2) / 1.5, 0, 1));
      camZoom = lerp(2.34, 1.07, pull);
      camPivotX = lerp(456, 505, pull);
      camPivotY = lerp(948, 1110, pull);
    } else {
      // Slow tense push as blue stove fire flares and yellow lantern light fills the cabin
      const push = clamp((t - 8.15) / 5.6, 0, 1);
      camZoom = lerp(1.07, 1.15, push);
      camPivotX = 520;
      camPivotY = 1085;
    }
  }
  else if (shot.id === 'b3_s03') camZoom = lerp(1.0, 1.14, easeOutCubic(p));
  else if (shot.id === 'b3_s05') {
    if (t < 48.0) {
      camZoom = lerp(1.04, 1.38, easeOutCubic((t - 46.2) / 1.6));
      camPivotX = 425;
      camPivotY = 935;
    } else if (t < 51.85) {
      // Live Day-1 sacrifice flashback
      camZoom = lerp(1.02, 1.10, clamp((t - 48.0) / 3.85, 0, 1));
    } else {
      // Intense terrifying close-up on Kerem's face ("Ya da telsizdeki ses artık Muhtar değil.")
      camZoom = lerp(1.92, 2.28, easeOutCubic((t - 51.85) / 2.8));
      camPivotX = 425;
      camPivotY = 935;
    }
  } else if (shot.id === 'b3_s06') {
    if (t < 63.55) {
      camZoom = lerp(1.0, 1.22, easeOutCubic((t - 55.4) / 7.5));
      camPivotX = 475;
      camPivotY = 1040;
    } else if (t < 65.5) {
      // Close-up push directly onto the shadow's face slowly shaking left & right!
      camZoom = lerp(2.05, 2.38, easeOutCubic((t - 63.55) / 1.4));
      camPivotX = 610;
      camPivotY = 795;
    } else {
      // Movie close-up on Kerem's terrified face right after the shadow shakes its head!
      camZoom = 2.18;
      camPivotX = 425;
      camPivotY = 935;
    }
  } else if (shot.id === 'b3_s07') {
    if (t < 69.5) {
      camZoom = lerp(2.15, 1.88, clamp((t - 66.2) / 3.3, 0, 1));
      camPivotX = 425;
      camPivotY = 935;
    } else {
      camZoom = lerp(1.03, 1.12, clamp((t - 69.5) / 8.0, 0, 1));
    }
  } else if (shot.id === 'b3_s10') {
    if (t < 95.55) {
      // Realistic indoor close-up framing ONLY Kerem's head/shoulders & the cobwebbed 4-pane window right above the table!
      camZoom = lerp(1.94, 2.08, clamp((t - 92.6) / 2.95, 0, 1));
      camPivotX = 695;
      camPivotY = 635;
    } else if (t < 99.9) {
      // Tight close-up in place onto the untouched gas lamp & OFF walkie-talkie on table
      camZoom = lerp(1.72, 1.98, easeOutCubic((t - 95.55) / 2.6));
      camPivotX = 745;
      camPivotY = 1185;
    } else {
      camZoom = lerp(1.0, 1.06, clamp((t - 99.9) / 3.6, 0, 1));
    }
  } else if (shot.id === 'b3_s11') {
    if (t < 107.9) {
      // Close-up straight onto Kerem's face resting on pillow with closed eyes & yorgan up to shoulders
      camZoom = lerp(1.88, 2.02, clamp((t - 103.5) / 4.4, 0, 1));
      camPivotX = 540;
      camPivotY = 1265;
    } else if (t >= 111.3 && t < 112.4) {
      camZoom = lerp(1.22, 1.45, clamp((t - 111.3) / 1.1, 0, 1));
      camPivotX = 720;
      camPivotY = 1170;
    } else if (t >= 112.4 && t < 114.8) {
      if (t < 113.0) {
        // Hold tight close-up as light & sound hit so closed eyes clearly snap wide open!
        camZoom = lerp(2.02, 1.72, clamp((t - 112.4) / 0.6, 0, 1));
        camPivotX = 540;
        camPivotY = 1265;
      } else {
        // Pull back smoothly as he sits up, swings legs off bed, stands & runs out doorway
        const pullBack = easeOutCubic(clamp((t - 113.0) / 0.72, 0, 1));
        camZoom = lerp(1.72, 1.0, pullBack);
        camPivotX = lerp(540, LOGICAL_W * 0.5, pullBack);
        camPivotY = lerp(1265, LOGICAL_H * 0.5, pullBack);
      }
    }
  } else if (shot.id === 'b3_s12' && t >= 127.65) {
    // Gentle zoom applied cleanly inside binocular exterior scene (screen-space bezel drawn last)
    camZoom = 1.0;
  } else if (shot.id === 'b4_s01') {
    if (t < 2.65) {
      // Brief bird's-eye aerial glide zooming down toward one of the dark ruined village houses
      const glide = easeOutCubic(clamp(t / 2.65, 0, 1));
      camZoom = lerp(1.0, 1.28, glide);
      camPivotX = lerp(510, 565, glide);
      camPivotY = lerp(835, 1185, glide);
    } else if (t < 6.82) {
      // Dynamic push inside the abandoned houses as Kerem enters & scans the frozen room
      const insideP = clamp((t - 2.65) / 4.17, 0, 1);
      camZoom = lerp(1.04, 1.28, insideP);
      camPivotX = lerp(520, 540, insideP);
      camPivotY = lerp(980, 920, insideP);
    } else {
      // Horror rewind jitter zoom burst
      camZoom = 1.18 + Math.sin(t * 80) * 0.05;
      camPanX = Math.sin(t * 110) * 28;
      camPivotY = 960;
    }
  } else if (shot.id === 'b4_s02') {
    if (t >= 11.15 && t < 15.25) {
      const leanIn = easeOutCubic(clamp((t - 11.15) / 1.4, 0, 1));
      camZoom = lerp(1.0, 1.65, leanIn);
      camPivotX = lerp(540, 745, leanIn);
      camPivotY = lerp(960, 1135, leanIn);
    } else if (t >= 22.15) {
      const settle = easeOutCubic(clamp((t - 22.15) / 1.2, 0, 1));
      camZoom = lerp(1.25, 1.85, settle);
      camPivotX = 540;
      camPivotY = 1245;
    }
  } else if (shot.id === 'b4_s03') {
    if (t < 33.75) {
      const pull = easeOutCubic(clamp((t - 29.65) / 3.2, 0, 1));
      camZoom = lerp(1.85, 1.08, pull);
      camPivotX = lerp(540, 440, pull);
      camPivotY = lerp(1245, 1120, pull);
    } else if (t < 35.4) {
      // Smooth focus on Kerem lifting the thick dark brown winter jacket off the peg & slipping it onto his shoulders
      const focusJacket = easeOutCubic(clamp((t - 33.75) / 0.55, 0, 1));
      camZoom = lerp(1.08, 1.32, focusJacket);
      camPivotX = lerp(440, 325, focusJacket);
      camPivotY = lerp(1120, 1210, focusJacket);
    } else if (t < 36.2) {
      const pullOut = clamp((t - 35.4) / 0.8, 0, 1);
      camZoom = lerp(1.32, 1.05, pullOut);
      camPivotX = lerp(325, 420, pullOut);
      camPivotY = lerp(1210, 1080, pullOut);
    } else if (t < 41.2) {
      camZoom = lerp(1.0, 1.12, clamp((t - 36.2) / 5.0, 0, 1));
    } else {
      // Pushing open door & stepping inside: zoom gently into open threshold
      const pushIn = easeOutCubic(clamp((t - 41.2) / 2.35, 0, 1));
      camZoom = lerp(1.02, 1.2, pushIn);
      camPivotX = lerp(520, 540, pushIn);
      camPivotY = lerp(990, 940, pushIn);
    }
  } else if (shot.id === 'b4_s04') {
    if (t < 47.65) {
      // Tight atmospheric frame on frozen half-drunk tea glasses on wood table
      const teaPush = easeOutCubic(clamp((t - 43.55) / 2.2, 0, 1));
      camZoom = lerp(1.48, 1.86, teaPush);
      camPivotX = 540;
      camPivotY = 1205;
    } else {
      // Smooth upward pan to antique numbered analog clock stopped at 02:17
      const clkPush = easeOutCubic(clamp((t - 47.65) / 1.2, 0, 1));
      camZoom = lerp(1.65, 2.18, clkPush);
      camPivotX = 540;
      camPivotY = 625;
    }
  } else if (shot.id === 'b4_s05') {
    if (t >= 61.3 && t < 67.6) {
      const focusAvci = easeOutCubic(clamp((t - 61.3) / 1.2, 0, 1));
      camZoom = lerp(1.02, 1.48, focusAvci);
      camPivotX = 720;
      camPivotY = 1040;
    } else if (t >= 73.4 && t < 88.8) {
      const dreadPush = easeOutCubic(clamp((t - 73.4) / 2.0, 0, 1));
      camZoom = lerp(1.22, 1.72, dreadPush);
      camPivotX = 720;
      camPivotY = 985;
    }
  } else if (shot.id === 'b4_s06') {
    if (t >= 95.4 && t < 97.9) {
      const coatZoom = easeOutCubic(clamp((t - 95.4) / 1.4, 0, 1));
      camZoom = lerp(1.0, 1.56, coatZoom);
      camPivotX = lerp(540, 635, coatZoom);
      camPivotY = lerp(960, 915, coatZoom);
    } else if (t >= 97.9 && t < 99.6) {
      const pullZoom = easeOutCubic(clamp((t - 97.9) / 1.1, 0, 1));
      camZoom = lerp(1.56, 1.16, pullZoom);
      camPivotX = lerp(635, 560, pullZoom);
      camPivotY = lerp(915, 860, pullZoom);
    }
  } else if (shot.id === 'b4_s07') {
    if (t >= 105.05 && t < 106.25) {
      camZoom = 1.95;
      camPivotX = 460;
      camPivotY = 965;
    } else if (t >= 106.25) {
      const restZoom = clamp((t - 106.25) / 3.8, 0, 1);
      camZoom = lerp(1.24, 1.44, restZoom);
      camPivotX = lerp(550, 565, restZoom);
      camPivotY = lerp(1320, 1345, restZoom);
    }
  } else if (shot.id === 'b4_s08') {
    if (t < 114.6) {
      camZoom = lerp(1.88, 2.02, clamp((t - 113.2) / 1.4, 0, 1));
      camPivotX = 540;
      camPivotY = 1235;
    } else if (t < 118.5) {
      // Outdoor cut to barking Anatolian Kangal dogs!
      camZoom = lerp(1.02, 1.14, clamp((t - 114.6) / 3.9, 0, 1));
      camPivotX = 545;
      camPivotY = 1200;
    } else if (t < 124.2) {
      const pull = easeOutCubic(clamp((t - 120.4) / 1.1, 0, 1));
      camZoom = lerp(1.92, 1.26, pull);
      camPivotX = lerp(540, 495, pull);
      camPivotY = lerp(1235, 1185, pull);
    } else {
      // Sudden cut outside when Kangals freeze dead silent!
      camZoom = lerp(1.12, 1.22, clamp((t - 124.2) / 2.6, 0, 1));
      camPivotX = 545;
      camPivotY = 1210;
    }
  } else if (shot.id === 'b4_s09') {
    if (t < 130.65) {
      camZoom = lerp(1.0, 1.36, clamp((t - 126.8) / 3.85, 0, 1));
      camPivotX = lerp(540, 710, clamp((t - 126.8) / 3.85, 0, 1));
      camPivotY = lerp(960, 740, clamp((t - 126.8) / 3.85, 0, 1));
    } else {
      // Tight zero-angle peek: Kerem cheek/shoulder flush beside the exact small 4-pane window looking straight out at his door!
      const winPush = easeOutCubic(clamp((t - 130.65) / 1.4, 0, 1));
      camZoom = lerp(1.36, 2.18, winPush);
      camPivotX = lerp(710, 728, winPush);
      camPivotY = lerp(740, 634, winPush);
    }
  } else if (shot.id === 'b4_s10') {
    // Tight zero-angle window & Kerem framing kept cleanly above screen-space A/B cards
    camZoom = 1.88;
    camPivotX = 720;
    camPivotY = 795;
  } else if (shot.id === 'b5_s01') {
    if (t < 1.55) {
      // Opening beat: dramatic tight close-up on Kerem's terrified face in falling snow!
      camZoom = lerp(2.12, 2.38, easeOutCubic(clamp(t / 1.55, 0, 1)));
      camPivotX = 540;
      camPivotY = 795;
    } else if (t < 3.05) {
      // Second beat: ominous wide frame of the stone building in the snowy plateau!
      camZoom = lerp(1.04, 1.24, easeOutCubic(clamp((t - 1.55) / 1.5, 0, 1)));
      camPivotX = 540;
      camPivotY = lerp(990, 930, clamp((t - 1.55) / 1.5, 0, 1));
    } else if (t < 4.72) {
      // Third beat: close-up onto the 40-year handwritten ledger before tape rewind!
      camZoom = lerp(1.18, 1.52, easeOutCubic(clamp((t - 3.05) / 1.67, 0, 1)));
      camPivotX = 540;
      camPivotY = 920;
    } else {
      camZoom = 1.2 + Math.sin(t * 82) * 0.05;
      camPanX = Math.sin(t * 115) * 26;
    }
  } else if (shot.id === 'b5_s02') {
    if (t < 9.9) {
      camZoom = lerp(1.22, 1.48, clamp((t - 5.58) / 4.3, 0, 1));
      camPivotX = 695;
      camPivotY = 740;
    } else if (t < 13.15) {
      camZoom = lerp(1.18, 1.44, easeOutCubic(clamp((t - 9.9) / 3.25, 0, 1)));
      camPivotX = 435;
      camPivotY = 1140;
    } else {
      camZoom = lerp(1.92, 2.22, easeOutCubic(clamp((t - 13.15) / 1.95, 0, 1)));
      camPivotX = 420;
      camPivotY = 945;
    }
  } else if (shot.id === 'b5_s03') {
    if (t < 22.55) {
      camZoom = lerp(1.38, 1.86, clamp((t - 15.1) / 6.5, 0, 1));
      camPivotX = 745;
      camPivotY = 640;
    } else if (t < 24.3) {
      // Tight close-up directly onto the locked cabin wooden front door as heavy steps sound outside!
      camZoom = lerp(1.52, 1.76, easeOutCubic(clamp((t - 22.55) / 1.75, 0, 1)));
      camPivotX = 505;
      camPivotY = 980;
    } else {
      // Exact Episode 4 b4_s09 zero-angle window peek framing onto the cabin door outside (nobody there!)
      camZoom = lerp(1.94, 2.12, easeOutCubic(clamp((t - 24.3) / 2.8, 0, 1)));
      camPivotX = 728;
      camPivotY = 634;
    }
  } else if (shot.id === 'b5_s04') {
    if (t < 30.8) {
      camZoom = lerp(1.16, 1.04, clamp((t - 27.3) / 3.5, 0, 1));
      camPivotX = 640;
      camPivotY = 720;
    } else if (t < 34.2) {
      camZoom = lerp(1.86, 1.12, easeOutCubic(clamp((t - 30.8) / 3.4, 0, 1)));
      camPivotX = lerp(540, 440, clamp((t - 30.8) / 3.4, 0, 1));
      camPivotY = lerp(1240, 1080, clamp((t - 30.8) / 3.4, 0, 1));
    } else {
      camZoom = lerp(1.26, 1.62, easeOutCubic(clamp((t - 34.2) / 2.0, 0, 1)));
      camPivotX = 510;
      camPivotY = 980;
    }
  } else if (shot.id === 'b5_s05') {
    if (t < 39.35) {
      // Scene 1: Tight close-up of Kerem's shocked face directly in front of the open cabin door!
      camZoom = lerp(1.78, 2.04, easeOutCubic(clamp((t - 36.2) / 3.15, 0, 1)));
      camPivotX = 540;
      camPivotY = 795;
    } else {
      // Scene 2: Small 2-step wooden veranda stairs touching snow with bare footprints (no Kerem blocking view)
      camZoom = lerp(1.0, 1.18, easeOutCubic(clamp((t - 39.35) / 9.15, 0, 1)));
      camPivotX = 540;
      camPivotY = lerp(940, 835, clamp((t - 39.35) / 9.15, 0, 1));
    }
  } else if (shot.id === 'b5_s06') {
    if (t < 51.3) {
      camZoom = lerp(1.02, 1.16, clamp((t - 48.5) / 2.8, 0, 1));
      camPivotY = 1120;
    } else {
      camZoom = lerp(1.0, 1.24, easeOutCubic(clamp((t - 51.3) / 4.7, 0, 1)));
      camPivotY = lerp(1080, 960, clamp((t - 51.3) / 4.7, 0, 1));
    }
  } else if (shot.id === 'b5_s07') {
    camZoom = lerp(1.18, 1.56, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = lerp(1060, 990, p);
  } else if (shot.id === 'b5_s08') {
    camZoom = lerp(1.0, 1.16, p);
    camPanX = lerp(-45, 45, p);
  } else if (shot.id === 'b5_s09') {
    camZoom = t < 73.9 ? lerp(1.0, 1.26, clamp((t - 71.4) / 2.5, 0, 1)) : lerp(1.04, 1.22, clamp((t - 73.9) / 1.5, 0, 1));
  } else if (shot.id === 'b5_s10') {
    camZoom = lerp(1.06, 1.34, easeOutCubic(p));
    camPivotX = 520;
    camPivotY = lerp(1060, 1210, p);
  } else if (shot.id === 'b5_s11') {
    camZoom = t >= 89.6 ? lerp(1.18, 1.42, easeOutCubic(clamp((t - 89.6) / 2.6, 0, 1))) : lerp(1.0, 1.16, clamp((t - 81.5) / 8.1, 0, 1));
    camPivotY = t >= 89.6 ? 1050 : 920;
  } else if (shot.id === 'b5_s12') {
    if (t < 97.45) {
      camZoom = lerp(1.12, 1.48, easeOutCubic(clamp((t - 92.6) / 3.8, 0, 1)));
      camPivotY = 890;
    } else if (t < 103.35) {
      // Creepy upward tilt toward empty wooden staircase & overhead ceiling joists
      camZoom = lerp(1.08, 1.26, clamp((t - 97.45) / 5.9, 0, 1));
      camPivotX = 560;
      camPivotY = lerp(820, 680, clamp((t - 97.45) / 5.9, 0, 1));
    } else if (t < 105.65) {
      // Inside stone hall: smashing glass, grabbing sill, leg-over-leg climb out window
      camZoom = lerp(1.12, 1.32, easeOutCubic(clamp((t - 103.35) / 2.3, 0, 1)));
      camPivotX = lerp(615, 745, clamp((t - 103.35) / 2.3, 0, 1));
      camPivotY = lerp(1105, 965, clamp((t - 103.35) / 2.3, 0, 1));
    } else if (t < 107.65) {
      // Exterior landing: crouch in snowbank crater -> stand & walk briskly away from stone building
      camZoom =
        t < 106.85
          ? lerp(1.18, 1.06, easeOutCubic(clamp((t - 105.65) / 1.2, 0, 1)))
          : lerp(1.06, 1.0, clamp((t - 106.85) / 0.8, 0, 1));
      camPivotX = t < 106.85 ? 350 : lerp(350, 520, clamp((t - 106.85) / 0.8, 0, 1));
      camPivotY = 1210;
    } else if (t < 108.55) {
      // Second return scene: proportionally scaled cabin across snowy plateau
      camZoom = lerp(1.0, 1.12, clamp((t - 107.65) / 0.9, 0, 1));
      camPivotX = lerp(495, 625, clamp((t - 107.65) / 0.9, 0, 1));
      camPivotY = lerp(1220, 1110, clamp((t - 107.65) / 0.9, 0, 1));
    } else {
      // Third return scene: close exterior porch as Kerem climbs steps & pushes cabin door open!
      camZoom = lerp(1.06, 1.24, easeOutCubic(clamp((t - 108.55) / 0.9, 0, 1)));
      camPivotX = lerp(420, 445, clamp((t - 108.55) / 0.9, 0, 1));
      camPivotY = lerp(1240, 1020, clamp((t - 108.55) / 0.9, 0, 1));
    }
  } else if (shot.id === 'b5_s13') {
    camZoom = t < 112.8 ? lerp(1.14, 1.26, clamp((t - 109.45) / 3.35, 0, 1)) : lerp(1.45, 1.66, easeOutCubic(clamp((t - 112.8) / 3.5, 0, 1)));
    camPivotX = t < 112.8 ? 495 : 590;
    camPivotY = t < 112.8 ? 1080 : 1090;
  } else if (shot.id === 'b5_s14') {
    if (t < 122.0) {
      camZoom = lerp(1.04, 1.16, clamp((t - 116.4) / 5.6, 0, 1));
      camPivotX = 600;
      camPivotY = 960;
    } else {
      const pBed = clamp((t - 122.0) / 15.6, 0, 1);
      camZoom = lerp(1.04, 1.22, pBed);
      camPivotX = lerp(540, 485, pBed);
      camPivotY = lerp(1165, 1185, pBed);
    }
  } else if (shot.id === 'b5_s15') {
    if (t < 144.65) {
      camZoom = lerp(1.02, 1.24, easeOutCubic(clamp((t - 137.8) / 6.85, 0, 1)));
    } else {
      camZoom = lerp(1.24, 1.54, easeOutCubic(clamp((t - 144.65) / 13.15, 0, 1)));
      camPivotX = 560;
      camPivotY = 1040;
    }
  } else if (shot.id === 'b5_s16') {
    camZoom = t >= 164.4 ? 1.05 : lerp(1.0, 1.08, clamp((t - 157.8) / 6.6, 0, 1));
    camPivotY = t >= 164.4 ? 895 : 960;
  } else if (shot.id === 'b6_s01') {
    // Opening Hook (0.00–6.35): Rusted padlocked iron cellar hatch knocking 3 times
    camZoom = lerp(1.48, 1.94, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 1210;
  } else if (shot.id === 'b6_s02') {
    if (t < (shot.rewindAt ?? 9.72)) {
      camZoom = lerp(1.72, 2.08, easeOutCubic(clamp((t - 6.35) / 3.37, 0, 1)));
      camPivotX = 540;
      camPivotY = 865;
    } else {
      camZoom = 1.24 + Math.sin(t * 88) * 0.06;
      camPanX = Math.sin(t * 120) * 28;
    }
  } else if (shot.id === 'b6_s03') {
    if (t < 13.1) {
      camZoom = lerp(1.02, 1.15, clamp((t - 10.22) / 2.88, 0, 1));
      camPivotX = 520;
      camPivotY = 980;
    } else {
      camZoom = lerp(1.15, 1.36, easeOutCubic(clamp((t - 13.1) / 2.55, 0, 1)));
      camPivotX = 485;
      camPivotY = 1055;
    }
  } else if (shot.id === 'b6_s04') {
    camZoom = lerp(1.32, 1.48, easeOutCubic(p));
    camPivotX = 465;
    camPivotY = 1110;
  } else if (shot.id === 'b6_s05') {
    camZoom = lerp(1.2, 1.62, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 920;
  } else if (shot.id === 'b6_s06') {
    camZoom = lerp(1.12, 1.36, easeOutCubic(p));
    camPivotX = 485;
    camPivotY = 1050;
  } else if (shot.id === 'b6_s07') {
    const e = easeOutCubic(p);
    camZoom = lerp(1.06, 1.56, e);
    camPivotX = lerp(580, 732, e);
    camPivotY = lerp(1010, 700, e);
  } else if (shot.id === 'b6_s08') {
    // Ep 4/5 zero-angle window OTS: Kerem flush beside small 4-pane window looking right at shivering Ahmet
    camZoom = lerp(1.62, 2.08, easeOutCubic(p));
    camPivotX = lerp(725, 742, p);
    camPivotY = lerp(695, 675, p);
  } else if (shot.id === 'b6_s09') {
    // Tight close-up onto Ahmet's frostbitten purple-blue lips touching frosty pane
    camZoom = lerp(3.05, 3.45, easeOutCubic(p));
    camPivotX = 830;
    camPivotY = 668;
  } else if (shot.id === 'b6_s10') {
    // Matching reverse window POV looking inward from exterior glass at Kerem whispering "Ahmet?"
    camZoom = lerp(1.52, 1.84, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 735;
  } else if (shot.id === 'b6_s11') {
    camZoom = lerp(1.16, 1.32, p);
    camPivotX = 485;
    camPivotY = 1120;
  } else if (shot.id === 'b6_s12') {
    camZoom = lerp(1.08, 1.22, easeOutCubic(p));
    camPivotX = 545;
    camPivotY = 1200;
  } else if (shot.id === 'b6_s13') {
    camZoom = lerp(2.04, 1.58, easeOutCubic(p));
    camPivotX = lerp(742, 735, p);
    camPivotY = 678;
  } else if (shot.id === 'b6_s14a') {
    camZoom = lerp(1.02, 1.1, p);
    camPivotY = 1040;
  } else if (shot.id === 'b6_s14b') {
    camZoom = lerp(1.08, 1.18, easeOutCubic(p));
    camPivotY = lerp(1020, 880, p);
  } else if (shot.id === 'b6_s15') {
    camZoom = lerp(1.14, 1.34, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 1235;
  } else if (shot.id === 'b6_s16a') {
    camZoom = lerp(1.06, 1.28, easeOutCubic(p));
    camPivotX = 515;
    camPivotY = 980;
  } else if (shot.id === 'b6_s16b') {
    camZoom = lerp(1.28, 1.66, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 930;
  } else if (shot.id === 'b6_s17') {
    camZoom = lerp(1.02, 1.22, easeOutCubic(p));
    camPivotY = lerp(1040, 880, p);
  } else if (shot.id === 'b6_s18a') {
    camZoom = lerp(1.02, 1.16, p);
    camPivotY = 1140;
  } else if (shot.id === 'b6_s18b') {
    camZoom = lerp(1.38, 1.72, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 1280;
  } else if (shot.id === 'b6_s19') {
    camZoom = lerp(1.18, 1.46, easeOutCubic(p));
    camPivotX = 530;
    camPivotY = 940;
  } else if (shot.id === 'b6_s20a') {
    camZoom = lerp(1.02, 1.14, p);
    camPivotX = 540;
    camPivotY = 1040;
  } else if (shot.id === 'b6_s20b') {
    camZoom = lerp(1.12, 1.38, easeOutCubic(p));
    camPivotX = 505;
    camPivotY = 1040;
  } else if (shot.id === 'b6_s20c') {
    camZoom = lerp(1.1, 1.3, easeOutCubic(p));
    camPivotX = 595;
    camPivotY = 1145;
  } else if (shot.id === 'b6_s21') {
    camZoom = lerp(1.06, 1.22, p);
    camPivotY = 980;
  } else if (shot.id === 'b6_s22a') {
    camZoom = lerp(1.08, 1.32, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 910;
  } else if (shot.id === 'b6_s22b') {
    camZoom = lerp(1.32, 1.54, easeOutCubic(p));
    camPivotX = 650;
    camPivotY = 940;
  } else if (shot.id === 'b6_s22c') {
    camZoom = lerp(1.38, 1.64, easeOutCubic(p));
    camPivotX = 520;
    camPivotY = 920;
  } else if (shot.id === 'b6_s23') {
    camZoom = lerp(1.0, 1.14, p);
    camPanX = lerp(-40, 40, p);
    camPivotY = 1040;
  } else if (shot.id === 'b6_s24a') {
    camZoom = lerp(1.08, 1.22, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 1080;
  } else if (shot.id === 'b6_s24b') {
    camZoom = lerp(1.04, 1.16, easeOutCubic(p));
    camPivotX = 500;
    camPivotY = 1165;
  } else if (shot.id === 'b6_s24c') {
    camZoom = lerp(1.1, 1.28, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 1045;
  } else if (shot.id === 'b6_s25a') {
    camZoom = lerp(1.02, 1.18, p);
    camPivotY = 1080;
  } else if (shot.id === 'b6_s25b') {
    camZoom = lerp(1.32, 1.62, easeOutCubic(p));
    camPivotX = 560;
    camPivotY = 1040;
  } else if (shot.id === 'b6_s26a') {
    camZoom = lerp(1.0, 1.16, p);
    camPivotY = 1060;
  } else if (shot.id === 'b6_s26b') {
    camZoom = lerp(1.18, 1.38, easeOutCubic(p));
    camPivotX = 505;
    camPivotY = 1130;
  } else if (shot.id === 'b6_s26c') {
    camZoom = lerp(1.38, 1.56, easeOutCubic(p));
    camPivotX = 480;
    camPivotY = 1035;
  } else if (shot.id === 'b6_s26d') {
    camZoom = lerp(1.68, 1.94, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 1210;
  } else if (shot.id === 'b6_s27') {
    camZoom = t >= 156.9 ? 1.05 : lerp(1.0, 1.1, clamp((t - 147.6) / 9.3, 0, 1));
    camPivotY = t >= 156.9 ? 895 : 960;
  } else if (shot.id === 'b7_s01') {
    camZoom = lerp(1.0, 1.12, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 460;
  } else if (shot.id === 'b7_s02') {
    camZoom = lerp(1.16, 1.56, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 1040;
  } else if (shot.id === 'b7_s03') {
    const rwAt = shot.rewindAt ?? 6.9;
    if (t < rwAt) {
      camZoom = lerp(1.06, 1.44, easeOutCubic(clamp((t - shot.start) / Math.max(0.1, rwAt - shot.start), 0, 1)));
      camPivotX = 540;
      camPivotY = 1020;
    } else {
      camZoom = 1.24 + Math.sin(t * 92) * 0.06;
      camPanX = Math.sin(t * 130) * 32;
    }
  } else if (shot.id === 'b7_s04') {
    camZoom = lerp(1.22, 1.46, easeOutCubic(p));
    camPivotX = 485;
    camPivotY = 1130;
  } else if (shot.id === 'b7_s05') {
    camZoom = lerp(1.18, 1.38, easeOutCubic(p));
    camPivotX = 470;
    camPivotY = lerp(1080, 960, p);
  } else if (shot.id === 'b7_s06') {
    camZoom = lerp(1.75, 2.15, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 1295;
  } else if (shot.id === 'b7_s07a') {
    camZoom = lerp(1.1, 1.34, easeOutCubic(p));
    camPivotX = 500;
    camPivotY = 1060;
  } else if (shot.id === 'b7_s07b') {
    camZoom = lerp(1.24, 1.48, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 1080;
  } else if (shot.id === 'b7_s07c') {
    camZoom = lerp(1.04, 1.28, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = lerp(840, 1140, p);
  } else if (shot.id === 'b7_s08') {
    camZoom = lerp(1.56, 1.78, easeOutCubic(p));
    camPivotX = 510;
    camPivotY = 930;
  } else if (shot.id === 'b7_s09') {
    camZoom = lerp(1.18, 1.36, p);
    camPanX = lerp(95, -95, p);
    camPivotY = 960;
  } else if (shot.id === 'b7_s10') {
    camZoom = lerp(1.0, 1.34, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 1040;
  } else if (shot.id === 'b7_s11') {
    camZoom = lerp(1.62, 1.92, easeOutCubic(p));
    camPivotX = 440;
    camPivotY = 920;
  } else if (shot.id === 'b7_s12') {
    camZoom = lerp(1.04, 1.22, p);
    camPanX = lerp(-65, 35, easeOutCubic(p));
    camPivotY = 1120;
  } else if (shot.id === 'b7_s13a') {
    camZoom = lerp(1.12, 1.44, easeOutCubic(p));
    camPivotX = 655;
    camPivotY = 1230;
  } else if (shot.id === 'b7_s13b') {
    camZoom = lerp(1.04, 1.32, easeOutCubic(p));
    camPanX = lerp(-60, 20, p);
    camPivotY = 1210;
  } else if (shot.id === 'b7_s14') {
    camZoom = lerp(1.38, 1.66, easeOutCubic(p));
    camPivotX = 580;
    camPivotY = 1210;
  } else if (shot.id === 'b7_s15') {
    camZoom = lerp(1.52, 1.82, easeOutCubic(p));
    camPivotX = 640;
    camPivotY = 1190;
  } else if (shot.id === 'b7_s16') {
    camZoom = lerp(1.04, 1.22, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 700;
  } else if (shot.id === 'b7_s17a') {
    camZoom = lerp(1.05, 1.32, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 740;
  } else if (shot.id === 'b7_s17b') {
    camZoom = lerp(1.32, 1.68, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 660;
  } else if (shot.id === 'b7_s18a') {
    camZoom = lerp(1.02, 1.14, easeOutCubic(p));
    camPanX = Math.sin(p * Math.PI * 1.4) * 42;
    camPivotY = 980;
  } else if (shot.id === 'b7_s18') {
    camZoom = 1.05;
    camPivotY = 885;
  } else if (shot.id === 'b8_s01') {
    // Dramatic zoom plunge from plateau into snowy ground
    camZoom = lerp(1.0, 2.35, Math.pow(p, 1.75));
    camPivotX = 540;
    camPivotY = lerp(840, 1290, p);
  } else if (shot.id === 'b8_s02') {
    camZoom = lerp(1.06, 1.28, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 1040;
  } else if (shot.id === 'b8_s03') {
    camZoom = lerp(1.16, 1.46, easeOutCubic(p));
    camPanX = Math.sin(p * Math.PI * 3) * 14;
    camPivotY = 1120;
  } else if (shot.id === 'b8_s04') {
    camZoom = lerp(1.04, 1.24, easeOutCubic(p));
    camPivotX = 500;
    camPivotY = 1160;
  } else if (shot.id === 'b8_s05') {
    camZoom = lerp(1.15, 1.38, easeOutCubic(p));
    camPivotX = 580;
    camPivotY = 1230;
  } else if (shot.id === 'b8_s06') {
    camZoom = lerp(1.04, 1.22, p);
    camPanX = lerp(-45, 55, easeOutCubic(p));
    camPivotY = 1160;
  } else if (shot.id === 'b8_s07') {
    // Camera follows right behind them as they step through the seal into the dark tunnel corridor
    camZoom = lerp(1.04, 1.38, easeOutCubic(p));
    camPivotX = lerp(470, 725, p);
    camPivotY = 1130;
  } else if (shot.id === 'b8_s08') {
    // Tracking closely behind down the narrow stone corridor as walls open out
    camZoom = lerp(1.12, 1.48, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 1090;
  } else if (shot.id === 'b8_s09a') {
    // Tracking sweep revealing huge subterranean ceiling & pillars
    camZoom = lerp(1.04, 1.28, easeOutCubic(p));
    camPanX = lerp(-40, 40, p);
    camPivotY = lerp(1120, 910, p);
  } else if (shot.id === 'b8_s09b') {
    // Low tracking shot beside them past wet ice walls & cold breath
    camZoom = lerp(1.24, 1.46, easeOutCubic(p));
    camPivotX = 530;
    camPivotY = 1150;
  } else if (shot.id === 'b8_s10a') {
    // Tracking behind them past huge rusted hanging iron cages
    camZoom = lerp(1.06, 1.34, easeOutCubic(p));
    camPanX = lerp(50, -55, p);
    camPivotY = 920;
  } else if (shot.id === 'b8_s10b') {
    // Tracking behind them past creaking rotting wooden scaffolding
    camZoom = lerp(1.1, 1.38, easeOutCubic(p));
    camPanX = lerp(-55, 55, p);
    camPivotY = 980;
  } else if (shot.id === 'b8_s10c') {
    // Tracking forward through the pitch-black corridor exit doorway
    camZoom = lerp(1.18, 1.56, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 1040;
  } else if (shot.id === 'b8_s11') {
    // Whipping back toward the dark corridor doorway they just exited as echoing running footsteps chase!
    camZoom = lerp(1.04, 1.28, p);
    camPanX = lerp(65, -45, easeOutCubic(p));
    camPivotY = 1120;
  } else if (shot.id === 'b8_s12') {
    camZoom = lerp(1.05, 1.24, easeOutCubic(p));
    camPivotX = 585;
    camPivotY = 1190;
  } else if (shot.id === 'b8_s13') {
    camZoom = lerp(1.26, 1.62, easeOutCubic(p));
    camPivotX = 635;
    camPivotY = 1160;
  } else if (shot.id === 'b8_s14') {
    camZoom = lerp(1.12, 1.4, easeOutCubic(p));
    camPivotX = 665;
    camPivotY = 1010;
  } else if (shot.id === 'b8_s15') {
    camZoom = lerp(1.04, 1.26, easeOutCubic(p));
    camPivotX = 650;
    camPivotY = 1080;
  } else if (shot.id === 'b8_s16') {
    camZoom = lerp(1.05, 1.25, p);
    camPanX = lerp(-60, 55, p);
    camPivotY = 1020;
  } else if (shot.id === 'b8_s17') {
    camZoom = lerp(1.48, 1.82, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 960;
  } else if (shot.id === 'b8_s18a') {
    camZoom = lerp(1.25, 1.54, easeOutCubic(p));
    camPivotX = 480;
    camPivotY = 1230;
  } else if (shot.id === 'b8_s18b') {
    camZoom = lerp(1.16, 1.38, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 1160;
  } else if (shot.id === 'b8_s19a') {
    camZoom = lerp(1.14, 1.36, easeOutCubic(p));
    camPanX = lerp(35, -75, easeOutCubic(p));
    camPivotY = 980;
  } else if (shot.id === 'b8_s19b') {
    camZoom = lerp(1.14, 1.38, easeOutCubic(p));
    camPanX = lerp(-35, 75, easeOutCubic(p));
    camPivotY = 960;
  } else if (shot.id === 'b8_s20a') {
    camZoom = lerp(1.18, 1.44, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 1060;
  } else if (shot.id === 'b8_s20b') {
    camZoom = lerp(1.22, 1.55, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 1050;
  } else if (shot.id === 'b8_s21') {
    camZoom = lerp(1.15, 1.42, easeOutCubic(p));
    camPanX = lerp(-40, 40, easeOutCubic(p));
    camPivotY = 1120;
  } else if (shot.id === 'b8_s22') {
    camZoom = 1.02;
    camPivotY = 925;
  } else if (shot.id === 'b9_s01') {
    // Kanca 1a: Flashlight sweeping across wounded Avcı's bloody hunter coat collar & seams
    camZoom = lerp(1.06, 1.32, easeOutCubic(p));
    camPanX = lerp(-35, 15, p);
    camPivotX = 540;
    camPivotY = 930;
  } else if (shot.id === 'b9_s02') {
    // Kanca 1b: Tight push into parted inner coat pocket revealing yellowed sheet & iron key
    camZoom = lerp(1.32, 1.62, easeOutCubic(p));
    camPanX = lerp(0, 12, p);
    camPivotX = 540;
    camPivotY = 900;
  } else if (shot.id === 'b9_s03') {
    // Kanca 2: Whip snap to Kerem grounded on solid stone floor raising axe in shock
    camZoom = lerp(1.36, 1.72, easeOutCubic(p));
    camPanX = lerp(30, -6, p);
    camPivotX = 540;
    camPivotY = 1040;
  } else if (shot.id === 'b9_s04') {
    // 0.5s Tape Rewind back to Ep 8 split crossroads
    camZoom = lerp(1.22, 1.02, p);
    camPivotX = 540;
    camPivotY = 890;
  } else if (shot.id === 'b9_s05') {
    // 16. Gece · Siz B Dediniz: sweeping right toward chained ramp
    camZoom = lerp(1.04, 1.44, easeOutCubic(p));
    camPanX = lerp(0, 130, easeOutCubic(p));
    camPivotY = 845;
  } else if (shot.id === 'b9_s06') {
    // Moving past icy cistern water onto right rock passage
    camZoom = lerp(1.25, 1.56, easeOutCubic(p));
    camPanX = lerp(110, 185, easeOutCubic(p));
    camPivotY = 830;
  } else if (shot.id === 'b9_s07') {
    // Kerem glances suspiciously at wounded Avcı while gripping axe
    camZoom = lerp(1.24, 1.48, easeOutCubic(p));
    camPanX = lerp(-20, 18, p);
    camPivotX = 460;
    camPivotY = 1230;
  } else if (shot.id === 'b9_s08') {
    // Supporting wounded Avcı on lower end of chain-suspended ramp
    camZoom = lerp(1.08, 1.28, easeOutCubic(p));
    camPanX = lerp(-30, 30, p);
    camPivotY = 1170;
  } else if (shot.id === 'b9_s09') {
    // Low boot-level tracking shot following muddy bare footprints on wet planks
    camZoom = lerp(1.42, 1.68, easeOutCubic(p));
    camPanX = lerp(-55, 65, p);
    camPivotX = 480;
    camPivotY = 1365;
  } else if (shot.id === 'b9_s10') {
    // Steep climb up chain-hung wooden bridge
    camZoom = lerp(1.08, 1.32, p);
    camPanX = lerp(-40, 55, easeOutCubic(p));
    camPivotY = lerp(1180, 960, p);
  } else if (shot.id === 'b9_s11') {
    // Heavy overhead chains swaying past flashlight casting huge shadows
    camZoom = lerp(1.16, 1.44, p);
    camPanX = lerp(45, -45, p);
    camPivotY = 860;
  } else if (shot.id === 'b9_s12') {
    // Tension at mid-ramp over dark abyss
    camZoom = lerp(1.15, 1.38, easeOutCubic(p));
    camPivotX = 510;
    camPivotY = 1090;
  } else if (shot.id === 'b9_s13') {
    // Rotten center planks snap in two at 35.28s!
    camZoom = lerp(1.26, 1.54, easeOutCubic(p));
    camPivotX = 520;
    camPivotY = p > 0.35 ? 1150 : 1090;
  } else if (shot.id === 'b9_s14') {
    // Whip tilt UP to dark ceiling cross-beams as pitch-black shadow stretches down!
    camZoom = lerp(1.12, 1.38, easeOutCubic(p));
    camPivotX = 560;
    camPivotY = lerp(890, 620, easeOutCubic(p));
  } else if (shot.id === 'b9_s15') {
    // Pitch-black elongated shadow lunging onto chains above them!
    camZoom = lerp(1.14, 1.48, easeOutCubic(p));
    camPivotX = 560;
    camPivotY = lerp(740, 960, p);
  } else if (shot.id === 'b9_s16') {
    // Kerem planted solidly on ramp winding axe toward taut chain link
    camZoom = lerp(1.2, 1.52, easeOutCubic(p));
    camPanX = lerp(-30, 22, p);
    camPivotY = 1045;
  } else if (shot.id === 'b9_s17') {
    // Instant flash impact zoom on "Çın!" steel strike & sparks (49.32s)
    camZoom = lerp(1.52, 1.82, easeOutCubic(p));
    camPivotX = 595;
    camPivotY = 985;
  } else if (shot.id === 'b9_s18') {
    // Whip pan tracking severed chain & entangled black shadow plunging together into abyss!
    camZoom = lerp(1.26, 1.04, p);
    camPanX = lerp(45, -75, easeOutCubic(p));
    camPivotY = lerp(950, 1210, p);
  } else if (shot.id === 'b9_s19') {
    // Timber planks breaking off and tumbling down while ONLY bare empty chains remain swaying!
    camZoom = lerp(1.06, 1.24, easeOutCubic(p));
    camPivotX = 640;
    camPivotY = lerp(990, 1140, p);
  } else if (shot.id === 'b9_s20') {
    // Kerem braced on solid stone terrace hauling wounded Avcı up over the stone lip
    camZoom = lerp(1.14, 1.36, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 1140;
  } else if (shot.id === 'b9_s21') {
    // Wide reveal of high-vaulted stone winch room
    camZoom = lerp(1.0, 1.16, p);
    camPanX = lerp(-30, 30, p);
    camPivotY = 920;
  } else if (shot.id === 'b9_s22') {
    // Pan up steel ladder toward snow-rimmed sliding iron ceiling hatch
    camZoom = lerp(1.18, 1.46, easeOutCubic(p));
    camPivotX = 360;
    camPivotY = lerp(740, 500, easeOutCubic(p));
  } else if (shot.id === 'b9_s23') {
    // Spotlight across floor-mounted winch lever -> steel pull-rod -> giant wire-netted counterweight boulder!
    camZoom = lerp(1.04, 1.28, p);
    camPanX = lerp(-45, 75, easeOutCubic(p));
    camPivotY = lerp(1140, 880, easeOutCubic(p));
  } else if (shot.id === 'b9_s24') {
    // Slumped wounded Avcı clutching chest as detailed coat collar & inner pocket part open
    camZoom = lerp(1.18, 1.54, easeOutCubic(p));
    camPivotX = 415;
    camPivotY = 1150;
  } else if (shot.id === 'b9_s25') {
    // Macro zoom on yellowed notebook page & forged iron key inside inner pocket
    camZoom = lerp(1.14, 1.44, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 930;
  } else if (shot.id === 'b9_s26') {
    // Unfolded Ep 4 "BEKÇİ KURALLARI" handwriting comparison
    camZoom = lerp(1.08, 1.28, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 890;
  } else if (shot.id === 'b9_s27') {
    // Two-shot confrontation on solid stone floor: Kerem raising wood axe before Avcı
    camZoom = lerp(1.06, 1.28, easeOutCubic(p));
    camPivotX = 500;
    camPivotY = 1120;
  } else if (shot.id === 'b9_s28') {
    // Dead-silent BGM cut close-up on Kerem's eyes & axe: "Kimsin sen? Bu anahtar ne?"
    camZoom = lerp(1.42, 1.72, easeOutCubic(p));
    camPivotX = 635;
    camPivotY = 1045;
  } else if (shot.id === 'b9_s29') {
    // Avcı close-up confession 1 (detailed coat pocket + key visible!)
    camZoom = lerp(1.36, 1.62, p);
    camPivotX = 330;
    camPivotY = 1185;
  } else if (shot.id === 'b9_s30') {
    // Over-shoulder medium two-shot: "O geceden sağ kurtulan tek kişiydim."
    camZoom = lerp(1.14, 1.32, easeOutCubic(p));
    camPanX = lerp(25, -15, p);
    camPivotX = 520;
    camPivotY = 1105;
  } else if (shot.id === 'b9_s31') {
    // Wide-medium shot showing Avcı explaining the cabin rules
    camZoom = lerp(1.06, 1.24, p);
    camPivotX = 460;
    camPivotY = 1110;
  } else if (shot.id === 'b9_s32') {
    // Pointing up toward iron ladder & snowy ceiling hatch with key in pocket
    camZoom = lerp(1.12, 1.32, p);
    camPanX = lerp(-20, 20, p);
    camPivotY = 1030;
  } else if (shot.id === 'b9_s33') {
    // Urgent warning pointing toward floor winch lever & giant wire-netted boulder!
    camZoom = lerp(1.12, 1.38, easeOutCubic(p));
    camPivotX = 520;
    camPivotY = 1085;
  } else if (shot.id === 'b9_s34') {
    // Vertigo tilt downward into pit as chains thrash violently!
    camZoom = lerp(1.06, 1.34, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = lerp(840, 1120, easeOutCubic(p));
  } else if (shot.id === 'b9_s35') {
    // Dark shadow silhouettes climbing chains + "Tırmanıyorlar!"
    camZoom = lerp(1.24, 1.54, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = lerp(1120, 960, p);
  } else if (shot.id === 'b9_s36') {
    // Freezing pit darkness & crimson acoustic ripples from UNSEEN Ahmet's -2 voice (NO visual Ahmet)
    camZoom = lerp(1.28, 1.58, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 1040;
  } else if (shot.id === 'b9_s37') {
    // Whip back to platform stone rim as dark clawed shadow hands reach the stone edge!
    camZoom = lerp(1.22, 1.56, easeOutCubic(p));
    camPivotX = 540;
    camPivotY = 690;
  } else if (shot.id === 'b9_s38') {
    // Clean symmetrical upper-half framing above y=1020 so SEN SEÇ A/B cards stay crisp below
    camZoom = 1.02;
    camPivotX = 540;
    camPivotY = 925;
  }

  if (shot.whipIn && localT < 0.16 && shot.id !== 'b3_s10' && shot.id !== 'b3_s12') {
    camPanX = lerp(900, 0, easeOutCubic(localT / 0.16));
  }

  // Sub-scene set overrides inside continuous timeline beats
  let activeSetKey: SetKey = shot.set;
  if (shot.id === 'b3_s05' && t >= 48.0 && t < 51.85) {
    activeSetKey = 'yayla_giris';
  } else if (shot.id === 'b3_s07' && t >= 69.5 && t < 74.15) {
    activeSetKey = 'yayla_giris';
  } else if (shot.id === 'b3_s10') {
    activeSetKey = 'telsiz_konusma';
  } else if (shot.id === 'b3_s11') {
    if (t < 107.9 || (t >= 112.4 && t < 114.8)) activeSetKey = 'yer_yatagi';
  } else if (shot.id === 'b3_s12' && t < 127.65) {
    activeSetKey = 'telsiz_konusma';
  } else if (shot.id === 'b4_s02' && t >= 22.15) {
    activeSetKey = 'yer_yatagi';
  } else if (shot.id === 'b4_s03' && t >= 36.2) {
    activeSetKey = 'yayla_uzak';
  } else if (shot.id === 'b4_s07' && t >= 106.25) {
    activeSetKey = 'yer_yatagi';
  } else if (shot.id === 'b4_s08' && ((t >= 114.6 && t < 118.5) || t >= 124.2)) {
    activeSetKey = 'kangal_gece';
  } else if (shot.id === 'b5_s01' && t >= 3.05) {
    activeSetKey = 'tas_arsiv';
  } else if (shot.id === 'b5_s03' && t >= 22.55 && t < 24.3) {
    activeSetKey = 'kulube_barikat';
  } else if (shot.id === 'b5_s04') {
    activeSetKey = t < 30.8 ? 'gunduz_zaman' : t < 34.2 ? 'yer_yatagi' : 'kulube_barikat';
  } else if (shot.id === 'b5_s06' && t >= 51.3) {
    activeSetKey = 'tas_bina_dis';
  } else if (shot.id === 'b5_s09' && t >= 73.9) {
    activeSetKey = 'tas_oda1_bos';
  } else if (shot.id === 'b5_s12') {
    activeSetKey =
      t < 97.45
        ? 'tas_koridor'
        : t < 103.35
          ? 'tas_merdiven_tavan'
          : t < 105.65
            ? 'tas_salon'
            : t < 107.65
              ? 'tas_pencere_dis'
              : t < 108.55
                ? 'yayla_kulube_yonu'
                : 'kulube_veranda_giris';
  } else if (shot.id === 'b5_s14' && t >= 122.0) {
    activeSetKey = 'yer_yatagi';
  } else if (shot.id === 'b5_s15' && t >= 144.65) {
    activeSetKey = 'kulube_barikat';
  } else if (shot.id === 'b8_s01' && p > 0.78) {
    activeSetKey = 'mahzen_kirik_muhur';
  }

  const bgCanvas = buildSetCanvas(activeSetKey);

  targetCtx.save();
  targetCtx.translate(LOGICAL_W * 0.5 + shakeX, LOGICAL_H * 0.5 + shakeY);
  targetCtx.scale(camZoom, camZoom);
  targetCtx.translate(-camPivotX - camPanX, -camPivotY);
  targetCtx.drawImage(bgCanvas, -OVER_X, -OVER_Y);

  const talkOf = (id: ShotDef['speaker']) => talkInfo.active && shot.speaker === id;

  if (shot.id === 's01') {
    drawSnow(targetCtx, t, 115, false);
  } else if (shot.id === 's02') {
    drawChar(targetCtx, CHARS.kerem, {
      x: 685,
      y: 1470,
      t,
      face: -0.35,
      pose: 'slump',
      emotion: 'worried',
      isTalking: talkOf('kerem'),
      talkAmp: talkInfo.amp,
      mouthEnabled: opts.mouthEnabled,
    });
    drawPanelRect(targetCtx, 235, 1135, 270, 102, '#E5DAC0', 3);
    targetCtx.fillStyle = PAL.blood;
    targetCtx.font = '900 29px Impact, sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.fillText('200.000 TL BORÇ', 370, 1196);
  } else if (shot.id === 's03' || shot.id === 's04' || shot.id === 's05') {
    const showGhost = shot.id === 's05' && shot.flashAt !== undefined && t >= shot.flashAt;
    if (showGhost) {
      // Cinematic cold spring flashback: ONLY an empty winter coat lying in snow
      targetCtx.fillStyle = 'rgba(5,8,16,0.88)';
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
      drawEmptySpringCoat(targetCtx, 540, 1280);
    } else {
      const handingItems = shot.id === 's04' && t >= 28.8;
      const itemsGiven = shot.id === 's05' && !showGhost;

      drawChar(targetCtx, CHARS.kerem, {
        x: 345,
        y: 1470,
        t,
        face: 0.55,
        pose: handingItems || itemsGiven ? 'receive_items' : 'shiver',
        emotion: 'worried',
      });
      drawChar(targetCtx, CHARS.muhtar, {
        x: 745,
        y: 1470,
        t,
        face: -0.6,
        flip: true,
        pose: handingItems ? 'hand_over' : 'warn',
        emotion: 'stern',
        isTalking: talkOf('muhtar'),
        talkAmp: talkInfo.amp,
        mouthEnabled: opts.mouthEnabled,
      });

      // Muhtar clearly holds and hands over the Walkie-Talkie (28.8s+) and Yellow Envelope (30.4s+)
      if (handingItems) {
        const handProgress = easeOutCubic(clamp((t - 28.8) / 1.1, 0, 1));
        const radioX = lerp(540, 506, handProgress);
        drawWalkieTalkie(targetCtx, radioX, 1094, -0.14);
        if (t >= 30.2) {
          const envProgress = easeOutCubic(clamp((t - 30.2) / 0.9, 0, 1));
          const envX = lerp(545, 434, envProgress);
          drawYellowEnvelope(targetCtx, envX, 1116, 0.12, false);
        }
      } else if (itemsGiven) {
        // Items stay visibly held in Kerem's hands while Muhtar warns him
        drawWalkieTalkie(targetCtx, 506, 1096, -0.12);
        drawYellowEnvelope(targetCtx, 434, 1116, 0.14, false);
      }
      drawSnow(targetCtx, t, 120, false);
    }
  } else if (shot.id === 's06') {
    const fireWarmth = easeOutCubic(clamp((t - 39.8) / 2.6, 0.15, 1));
    const fireG = targetCtx.createRadialGradient(150, 1180, 20, 150, 1180, 560 * fireWarmth);
    fireG.addColorStop(
      0,
      `rgba(255,112,36,${((0.52 + Math.sin(t * 16) * 0.12) * fireWarmth).toFixed(2)})`
    );
    fireG.addColorStop(1, 'rgba(255,112,36,0)');
    targetCtx.fillStyle = fireG;
    targetCtx.fillRect(0, 660, 720, 880);
    drawPanelRect(
      targetCtx,
      112,
      1145,
      72,
      72,
      t < 40.6 ? '#4E1A0B' : '#FF6B1A',
      3
    );

    // Table props: gas lamp + radio + yellow envelope
    drawGasLamp(targetCtx, 740, 1210, true, t);
    drawWalkieTalkie(targetCtx, 585, 1195, -0.08);
    drawChar(targetCtx, CHARS.kerem, {
      x: 410,
      y: 1470,
      t,
      face: 0.45,
      pose: t > 43.0 ? 'hold_paper' : 'idle',
      emotion: 'worried',
    });
    if (t > 43.0) {
      drawYellowEnvelope(targetCtx, 474, 1082, -0.04, true);
    }
  } else if (shot.id === 's07' || shot.id === 's08' || shot.id === 's09') {
    const activeRule = shot.id === 's07' ? 1 : shot.id === 's08' ? 2 : 3;
    drawRulesCard(targetCtx, activeRule, localT);
  } else if (shot.id === 's10') {
    drawSnow(targetCtx, t, 205, true);
    const dayNum = Math.min(6, Math.floor(p * 6) + 1);
    drawPanelRect(targetCtx, 745, 220, 215, 235, '#EAE0C8', 4);
    drawPanelRect(targetCtx, 745, 220, 215, 54, PAL.blood, 4);
    targetCtx.fillStyle = '#FFFFFF';
    targetCtx.font = 'bold 28px sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.fillText('GECE', 852, 256);
    targetCtx.fillStyle = INK;
    targetCtx.font = '900 110px Impact, sans-serif';
    targetCtx.fillText(String(dayNum), 852, 398);
  } else if (shot.id === 's11' || shot.id === 's12') {
    drawGasLamp(targetCtx, 660, 1210, true, t);
    drawWalkieTalkie(targetCtx, 560, 1195, 0.04);
    drawPanelRect(targetCtx, 112, 1145, 72, 72, '#D95816', 3);

    if (shot.id === 's11') {
      drawPanelRect(targetCtx, 250, 520, 580, 245, '#070A14', 4);
      targetCtx.fillStyle = '#FF384B';
      targetCtx.font = '900 132px monospace';
      targetCtx.textAlign = 'center';
      targetCtx.fillText('02:17', 540, 682);
    } else {
      targetCtx.fillStyle = '#FFD452';
      gDot(targetCtx, 825, 675, 11 + Math.sin(t * 9) * 2);
      drawChar(targetCtx, CHARS.kerem, {
        x: 515,
        y: 1470,
        t,
        face: 0.7,
        pose: 'hold_lamp',
        emotion: 'shocked',
      });
    }
  } else if (shot.id === 's13') {
    drawSnow(targetCtx, t, 85, false);
    targetCtx.save();
    targetCtx.fillStyle = '#020409';
    targetCtx.beginPath();
    targetCtx.rect(-200, -200, LOGICAL_W + 400, LOGICAL_H + 400);
    targetCtx.arc(380, 940, 310, 0, Math.PI * 2, true);
    targetCtx.arc(700, 940, 310, 0, Math.PI * 2, true);
    targetCtx.fill('evenodd');
    targetCtx.strokeStyle = '#141B30';
    targetCtx.lineWidth = 14;
    targetCtx.beginPath();
    targetCtx.arc(380, 940, 310, 0, Math.PI * 2);
    targetCtx.stroke();
    targetCtx.beginPath();
    targetCtx.arc(700, 940, 310, 0, Math.PI * 2);
    targetCtx.stroke();
    targetCtx.restore();

    if (t >= 89.8) {
      targetCtx.strokeStyle = PAL.bloodBright;
      targetCtx.lineWidth = 7;
      targetCtx.beginPath();
      targetCtx.moveTo(745, 610);
      targetCtx.lineTo(665, 730);
      targetCtx.stroke();
    }
  } else if (shot.id === 's14') {
    const cutoff = shot.dogCutoffAt !== undefined && t >= shot.dogCutoffAt;
    const barking = !cutoff;
    drawKangalDog(targetCtx, 380, 1430, t, barking, 1.12, false);
    drawKangalDog(targetCtx, 730, 1450, t + 0.25, barking, 1.0, false);
    drawSnow(targetCtx, t, 90, false);

    if (cutoff) {
      targetCtx.fillStyle = 'rgba(3,5,14,0.48)';
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
      if (t >= 107.8) {
        const steps = Math.min(4, Math.floor((t - 107.8) / 0.75) + 1);
        for (let i = 0; i < steps; i++) {
          targetCtx.fillStyle = '#20304C';
          targetCtx.beginPath();
          targetCtx.ellipse(940 - i * 95, 1480 + (i % 2) * 32, 24, 11, 0.2, 0, Math.PI * 2);
          targetCtx.fill();
        }
      }
    }
  } else if (shot.id === 's15' || shot.id === 's16') {
    const lampOut =
      shot.id === 's16' || (shot.lampOffAt !== undefined && t >= shot.lampOffAt);
    const dimStove = shot.id === 's15' && !lampOut;

    if (dimStove) {
      drawPanelRect(targetCtx, 112, 1145, 72, 72, '#FF6B1A', 3);
    } else {
      drawPanelRect(targetCtx, 112, 1145, 72, 72, '#2B0D06', 3);
    }

    drawGasLamp(targetCtx, 460, 1220, !lampOut, t);

    drawChar(targetCtx, CHARS.kerem, {
      x: shot.id === 's16' ? 520 : 395,
      y: 1470,
      t,
      face: 0.45,
      pose: shot.id === 's15' ? 'blow_lamp' : 'freeze_door',
      emotion: 'terrified',
      darkSilhouette: lampOut,
    });

    if (lampOut) {
      targetCtx.fillStyle = 'rgba(2,4,10,0.74)';
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
    }

    if (knockAge >= 0) {
      const rp = knockAge / 0.45;
      targetCtx.strokeStyle = PAL.bloodBright;
      targetCtx.lineWidth = 9 * (1 - rp);
      for (let r = 0; r < 2; r++) {
        targetCtx.beginPath();
        targetCtx.arc(795, 950, 45 + rp * 250 + r * 55, 0, Math.PI * 2);
        targetCtx.stroke();
      }
    }
  } else if (shot.id === 's17') {
    drawSnow(targetCtx, t, 65, false);
    targetCtx.save();
    targetCtx.fillStyle = '#020409';
    targetCtx.beginPath();
    targetCtx.rect(-200, -200, LOGICAL_W + 400, LOGICAL_H + 400);
    targetCtx.arc(540, 880, 390, 0, Math.PI * 2, true);
    targetCtx.fill('evenodd');
    targetCtx.strokeStyle = '#6B5630';
    targetCtx.lineWidth = 18;
    targetCtx.beginPath();
    targetCtx.arc(540, 880, 390, 0, Math.PI * 2);
    targetCtx.stroke();
    // Subtle dying stove ember glow inside the dark cabin border ("İçeride soba sönmek üzere")
    if (t >= 135.5) {
      const emberFade = clamp(1 - (t - 136.5) / 4.8, 0.08, 0.35);
      const emberG = targetCtx.createRadialGradient(80, 1460, 10, 80, 1460, 380);
      emberG.addColorStop(0, `rgba(210,65,20,${(emberFade * (0.8 + 0.2 * Math.sin(t * 9))).toFixed(2)})`);
      emberG.addColorStop(1, 'rgba(210,65,20,0)');
      targetCtx.fillStyle = emberG;
      targetCtx.fillRect(0, 1060, 480, 860);
    }
    targetCtx.restore();
  } else if (shot.id === 's18') {
    drawSnow(targetCtx, t, 150, true);
    drawChar(targetCtx, CHARS.kerem, {
      x: 540,
      y: 860,
      t,
      face: 0,
      pose: 'shiver',
      emotion: 'terrified',
      customScale: 0.72,
    });

    const showChoice = t >= 148.8;
    if (showChoice) {
      const aActive = t >= 151.8 && t < 155.0;
      const bActive = t >= 155.0;

      drawPanelRect(
        targetCtx,
        90,
        915,
        900,
        270,
        aActive ? 'rgba(242,193,78,0.22)' : 'rgba(10,15,30,0.92)',
        aActive ? 6 : 4,
        aActive ? PAL.gold : '#2B385B'
      );

      drawPanelRect(targetCtx, 128, 955, 108, 108, PAL.gold, 3);
      targetCtx.fillStyle = '#14110A';
      targetCtx.font = '900 72px Impact, sans-serif';
      targetCtx.textAlign = 'center';
      targetCtx.fillText('A', 182, 1034);

      targetCtx.fillStyle = '#FFF6DC';
      targetCtx.font = 'bold 40px "Segoe UI", sans-serif';
      targetCtx.textAlign = 'left';
      targetCtx.fillText('Kurala uy', 272, 998);
      targetCtx.fillStyle = PAL.gold;
      targetCtx.font = '900 46px Impact, sans-serif';
      targetCtx.fillText('KAPIYI HEMEN AÇ', 272, 1066);

      drawPanelRect(
        targetCtx,
        90,
        1225,
        900,
        270,
        bActive ? 'rgba(214,40,57,0.22)' : 'rgba(10,15,30,0.92)',
        bActive ? 6 : 4,
        bActive ? PAL.bloodBright : '#2B385B'
      );

      drawPanelRect(targetCtx, 128, 1265, 108, 108, PAL.blood, 3);
      targetCtx.fillStyle = '#FFFFFF';
      targetCtx.font = '900 72px Impact, sans-serif';
      targetCtx.textAlign = 'center';
      targetCtx.fillText('B', 182, 1344);

      targetCtx.fillStyle = '#FFF6DC';
      targetCtx.font = 'bold 40px "Segoe UI", sans-serif';
      targetCtx.textAlign = 'left';
      targetCtx.fillText('Kuralı boz, açma', 272, 1308);
      targetCtx.fillStyle = '#FF5C6B';
      targetCtx.font = '900 46px Impact, sans-serif';
      targetCtx.fillText('SABAHI BEKLE', 272, 1376);
    }
  } else if (shot.id === 'b2_s01') {
    const doorOpen = shot.doorOpenAt !== undefined && t >= shot.doorOpenAt;
    const openAmt = doorOpen ? easeOutCubic(clamp((t - shot.doorOpenAt!) / 1.4, 0, 1)) : 0;

    // Dim dying stove ember on far left
    drawPanelRect(targetCtx, 112, 1145, 72, 72, '#351107', 3);

    // Door opens revealing freezing moonlight crack on right
    if (openAmt > 0.02) {
      const gapW = openAmt * 185;
      const coldBeam = targetCtx.createLinearGradient(940 - gapW, 600, 560, 1460);
      coldBeam.addColorStop(0, 'rgba(130,175,235,0.55)');
      coldBeam.addColorStop(1, 'rgba(130,175,235,0)');
      targetCtx.fillStyle = coldBeam;
      targetCtx.beginPath();
      targetCtx.moveTo(940 - gapW, 602);
      targetCtx.lineTo(940, 602);
      targetCtx.lineTo(940, 1460);
      targetCtx.lineTo(420, 1460);
      targetCtx.closePath();
      targetCtx.fill();
      drawPanelRect(targetCtx, 940 - gapW, 602, gapW, 858, '#0D1730', 3);
    }

    drawChar(targetCtx, CHARS.kerem, {
      x: 520,
      y: 1470,
      t,
      face: 0.6,
      pose: 'freeze_door',
      emotion: 'terrified',
      darkSilhouette: !doorOpen,
    });

    if (!doorOpen) {
      targetCtx.fillStyle = 'rgba(2,4,10,0.7)';
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
    }
  } else if (shot.id === 'b2_s02') {
    drawSnow(targetCtx, t, 185, true);
    // Faint icy frost breath wisps across the doorway ("Soğuk rüzgar yüzüne çarptı")
    targetCtx.save();
    for (let i = 0; i < 4; i++) {
      const gy = 520 + i * 190;
      const gx = ((t * 420 + i * 260) % 980) + 50;
      const gWind = targetCtx.createLinearGradient(gx - 180, gy, gx + 180, gy + 24);
      gWind.addColorStop(0, 'rgba(185,215,250,0)');
      gWind.addColorStop(0.5, 'rgba(185,215,250,0.16)');
      gWind.addColorStop(1, 'rgba(185,215,250,0)');
      targetCtx.fillStyle = gWind;
      targetCtx.fillRect(gx - 180, gy, 360, 14);
    }
    targetCtx.restore();
  } else if (shot.id === 'b2_s03') {
    drawSnow(targetCtx, t, 95, false);
    // Old unlit gas lamp resting in snow right on the cabin doorstep
    targetCtx.save();
    targetCtx.translate(540, 1140);
    targetCtx.scale(2.15, 2.15);
    drawGasLamp(targetCtx, 0, 0, false, t);
    targetCtx.restore();
    if (t >= 21.6) {
      drawHeatShimmer(targetCtx, 540, 995, t);
    }
  } else if (shot.id === 'b2_s04') {
    const fireG = targetCtx.createRadialGradient(150, 1180, 20, 150, 1180, 440);
    fireG.addColorStop(0, 'rgba(255,105,30,0.34)');
    fireG.addColorStop(1, 'rgba(255,105,30,0)');
    targetCtx.fillStyle = fireG;
    targetCtx.fillRect(0, 680, 660, 860);
    drawPanelRect(targetCtx, 112, 1145, 72, 72, '#D95816', 3);

    // Threshold unlit lamp placed on the table next to the yellow envelope
    drawGasLamp(targetCtx, 800, 1215, false, t);
    drawYellowEnvelope(targetCtx, 680, 1222, -0.1, true);

    const liftingRadio = t >= 27.0;
    if (!liftingRadio) {
      drawWalkieTalkie(targetCtx, 580, 1195, -0.06);
    } else {
      drawRadioWaves(targetCtx, 492, 950, t, false);
    }

    drawChar(targetCtx, CHARS.kerem, {
      x: 410,
      y: 1470,
      t,
      face: liftingRadio ? 0.25 : 0.65,
      pose: liftingRadio ? 'hold_radio' : 'freeze_door',
      emotion: 'worried',
    });
    if (liftingRadio) {
      drawWalkieTalkie(targetCtx, 494, 968, -0.18);
    }
  } else if (shot.id === 'b2_s05') {
    const fireG = targetCtx.createRadialGradient(150, 1180, 20, 150, 1180, 420);
    fireG.addColorStop(0, 'rgba(255,105,30,0.3)');
    fireG.addColorStop(1, 'rgba(255,105,30,0)');
    targetCtx.fillStyle = fireG;
    targetCtx.fillRect(0, 680, 660, 860);
    drawPanelRect(targetCtx, 112, 1145, 72, 72, '#C84C14', 3);

    drawGasLamp(targetCtx, 810, 1215, false, t);
    drawYellowEnvelope(targetCtx, 695, 1222, -0.08, true);

    const keremTalking = inRanges(t, shot.keremTalkRanges) && talkInfo.active;
    const muhtarTalking = inRanges(t, shot.muhtarTalkRanges) && talkInfo.active;

    drawChar(targetCtx, CHARS.kerem, {
      x: 385,
      y: 1470,
      t,
      face: 0.35,
      pose: 'hold_radio',
      emotion: t >= 42.9 ? 'terrified' : 'worried',
      isTalking: keremTalking,
      talkAmp: talkInfo.amp,
      mouthEnabled: opts.mouthEnabled,
    });
    drawWalkieTalkie(targetCtx, 470, 968, -0.16);
    drawRadioWaves(targetCtx, 470, 952, t, t >= 42.9);

    // Inset frame showing Muhtar speaking frantically over radio from his truck in snow
    targetCtx.save();
    drawPanelRect(
      targetCtx,
      575,
      205,
      440,
      430,
      '#091020',
      4,
      t >= 42.9 ? PAL.blood : '#384870'
    );
    targetCtx.beginPath();
    targetCtx.rect(579, 209, 432, 422);
    targetCtx.clip();
    drawChar(targetCtx, CHARS.muhtar, {
      x: 795,
      y: 890,
      t,
      face: -0.35,
      flip: true,
      pose: 'hold_radio',
      emotion: 'terrified',
      isTalking: muhtarTalking,
      talkAmp: talkInfo.amp,
      mouthEnabled: opts.mouthEnabled,
      customScale: 1.05,
    });
    drawWalkieTalkie(targetCtx, 712, 420, 0.16);
    targetCtx.restore();
  } else if (shot.id === 'b2_s06') {
    const inkReveal = shot.inkRevealAt !== undefined && t >= shot.inkRevealAt;
    const showInviteFlash = shot.flashAt !== undefined && t >= shot.flashAt;
    drawRulesCardB2(targetCtx, inkReveal, localT);

    if (showInviteFlash) {
      const flashAlpha = clamp((t - shot.flashAt!) / 1.1, 0, 0.78);
      targetCtx.fillStyle = `rgba(4,6,14,${flashAlpha.toFixed(2)})`;
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
      drawWallCoatedShadow(targetCtx, 540, 1370, 1.35, flashAlpha * 0.95);
    }
  } else if (shot.id === 'b2_s07') {
    const blueActive = shot.blueFireAt !== undefined && t >= shot.blueFireAt;
    const lampLit = shot.lampOnAt !== undefined && t >= shot.lampOnAt;

    // Eerie supernatural cold blue tint across the room as temperature plummets
    targetCtx.fillStyle = 'rgba(20,55,115,0.22)';
    targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);

    // Stove fire shifts from orange to electric cold blue!
    const stoveColor = blueActive ? '#3B9EFF' : '#FF6B1A';
    const stoveGlow = targetCtx.createRadialGradient(150, 1180, 20, 150, 1180, 560);
    if (blueActive) {
      stoveGlow.addColorStop(0, `rgba(59,158,255,${(0.65 + Math.sin(t * 18) * 0.12).toFixed(2)})`);
      stoveGlow.addColorStop(1, 'rgba(59,158,255,0)');
    } else {
      stoveGlow.addColorStop(0, 'rgba(255,112,36,0.48)');
      stoveGlow.addColorStop(1, 'rgba(255,112,36,0)');
    }
    targetCtx.fillStyle = stoveGlow;
    targetCtx.fillRect(0, 620, 740, 920);
    drawPanelRect(targetCtx, 112, 1145, 72, 72, stoveColor, 3);

    drawGasLamp(targetCtx, 740, 1210, lampLit, t);
    drawWalkieTalkie(targetCtx, 610, 1195, -0.05);
    drawChar(targetCtx, CHARS.kerem, {
      x: 410,
      y: 1470,
      t,
      face: 0.55,
      pose: 'shiver',
      emotion: 'shocked',
    });
  } else if (shot.id === 'b2_s08') {
    const shadowVisible = shot.shadowRevealAt !== undefined && t >= shot.shadowRevealAt;
    const muhtarTalking = inRanges(t, shot.muhtarTalkRanges) && talkInfo.active;

    // Harsh golden glow from the self-lit gas lamp casting wall shadows
    const lampWash = targetCtx.createRadialGradient(845, 1250, 20, 560, 1150, 820);
    lampWash.addColorStop(0, 'rgba(255,212,115,0.62)');
    lampWash.addColorStop(0.55, 'rgba(255,140,55,0.18)');
    lampWash.addColorStop(1, 'rgba(10,12,20,0)');
    targetCtx.fillStyle = lampWash;
    targetCtx.fillRect(-100, 420, LOGICAL_W + 200, 1200);

    // Shadow 1: Kerem's own wall shadow
    drawWallCoatedShadow(targetCtx, 325, 1455, 0.88, 0.62);

    // Shadow 2: The tall coated figure towering right behind Kerem!
    if (shadowVisible) {
      const shAlpha = clamp((t - shot.shadowRevealAt!) / 0.45, 0.25, 0.92);
      drawWallCoatedShadow(targetCtx, 625, 1465, 1.24, shAlpha);

      // Red warning pulse along the floor shadow border when Muhtar warns "Sakın gölgesine basma!"
      if (t >= 87.4) {
        const warnPulse = 0.45 + 0.55 * Math.sin(t * 11);
        targetCtx.strokeStyle = `rgba(255,48,68,${warnPulse.toFixed(2)})`;
        targetCtx.lineWidth = 6;
        targetCtx.beginPath();
        targetCtx.moveTo(410, 1595);
        targetCtx.lineTo(665, 1595);
        targetCtx.stroke();
      }
    }

    drawGasLamp(targetCtx, 850, 1345, true, t);
    drawChar(targetCtx, CHARS.kerem, {
      x: 410,
      y: 1470,
      t,
      face: 0.72,
      pose: 'hold_radio',
      emotion: 'terrified',
      isTalking: muhtarTalking,
      talkAmp: 0,
      mouthEnabled: false,
    });
    drawWalkieTalkie(targetCtx, 494, 968, -0.18);
    if (t >= 85.4) {
      drawRadioWaves(targetCtx, 494, 952, t, true);
    }
  } else if (shot.id === 'b2_s09') {
    const lampWash = targetCtx.createRadialGradient(745, 795, 12, 540, 740, 460);
    lampWash.addColorStop(0, 'rgba(255,210,115,0.48)');
    lampWash.addColorStop(1, 'rgba(10,12,20,0)');
    targetCtx.fillStyle = lampWash;
    targetCtx.fillRect(0, 260, LOGICAL_W, 900);

    drawWallCoatedShadow(targetCtx, 635, 860, 0.85, 0.9);
    drawGasLamp(targetCtx, 745, 795, true, t);
    drawChar(targetCtx, CHARS.kerem, {
      x: 495,
      y: 865,
      t,
      face: 0.55,
      pose: 'hold_radio',
      emotion: 'terrified',
      customScale: 0.72,
    });
    drawWalkieTalkie(targetCtx, 558, 550, -0.15);

    if (t >= 96.8) {
      const aActive = t >= 97.1 && t < 101.5;
      const bActive = t >= 101.5;

      drawPanelRect(
        targetCtx,
        90,
        915,
        900,
        270,
        aActive ? 'rgba(242,193,78,0.22)' : 'rgba(10,15,30,0.92)',
        aActive ? 6 : 4,
        aActive ? PAL.gold : '#2B385B'
      );

      drawPanelRect(targetCtx, 128, 955, 108, 108, PAL.gold, 3);
      targetCtx.fillStyle = '#14110A';
      targetCtx.font = '900 72px Impact, sans-serif';
      targetCtx.textAlign = 'center';
      targetCtx.fillText('A', 182, 1034);

      targetCtx.fillStyle = '#FFF6DC';
      targetCtx.font = 'bold 38px "Segoe UI", sans-serif';
      targetCtx.textAlign = 'left';
      targetCtx.fillText('Gaz lambasını kır ve', 272, 998);
      targetCtx.fillStyle = PAL.gold;
      targetCtx.font = '900 44px Impact, sans-serif';
      targetCtx.fillText('KULÜBEDEN DIŞARI FIRLAT', 272, 1066);

      drawPanelRect(
        targetCtx,
        90,
        1225,
        900,
        270,
        bActive ? 'rgba(214,40,57,0.22)' : 'rgba(10,15,30,0.92)',
        bActive ? 6 : 4,
        bActive ? PAL.bloodBright : '#2B385B'
      );

      drawPanelRect(targetCtx, 128, 1265, 108, 108, PAL.blood, 3);
      targetCtx.fillStyle = '#FFFFFF';
      targetCtx.font = '900 72px Impact, sans-serif';
      targetCtx.textAlign = 'center';
      targetCtx.fillText('B', 182, 1344);

      targetCtx.fillStyle = '#FFF6DC';
      targetCtx.font = 'bold 38px "Segoe UI", sans-serif';
      targetCtx.textAlign = 'left';
      targetCtx.fillText('Hiç kıpırdama,', 272, 1308);
      targetCtx.fillStyle = '#FF5C6B';
      targetCtx.font = '900 44px Impact, sans-serif';
      targetCtx.fillText("MUHTAR'A GÖLGEYİ SOR", 272, 1376);
    }
  } else if (
    shot.id === 'b3_s01' ||
    shot.id === 'b3_s02' ||
    shot.id === 'b3_s03' ||
    shot.id === 'b3_s04' ||
    shot.id === 'b3_s05' ||
    shot.id === 'b3_s06' ||
    shot.id === 'b3_s07' ||
    shot.id === 'b3_s08' ||
    shot.id === 'b3_s09'
  ) {
    // Sub-beats returning to Day-1 flashback scenes (Muhtar leaving Kerem / Muhtar warning / Empty spring coat)
    if (shot.id === 'b3_s05' && t >= 48.0 && t < 51.85) {
      // Live flashback: Muhtar walks away toward left truck headlights leaving shivering Kerem alone in blizzard!
      const leaveP = easeOutCubic(clamp((t - 48.0) / 3.4, 0, 1));
      const muhtarX = lerp(615, 225, leaveP);
      drawChar(targetCtx, CHARS.kerem, {
        x: 695,
        y: 1470,
        t,
        face: -0.65,
        flip: true,
        pose: 'receive_items',
        emotion: 'terrified',
      });
      drawWalkieTalkie(targetCtx, 534, 1096, 0.12, true);
      drawYellowEnvelope(targetCtx, 608, 1116, -0.14, false);
      drawChar(targetCtx, CHARS.muhtar, {
        x: muhtarX,
        y: 1470,
        t,
        face: -0.75,
        flip: true,
        pose: 'idle',
        emotion: 'stern',
        walkPhase: t * 10.5,
        walkAmp: 0.9,
        lean: 0.04,
      });
      drawSnow(targetCtx, t, 145, true);
      targetCtx.fillStyle = 'rgba(10,16,34,0.26)';
      targetCtx.fillRect(-200, -200, LOGICAL_W + 400, LOGICAL_H + 400);
    } else if (shot.id === 'b3_s07' && t >= 69.5 && t < 74.15) {
      if (t < 71.65) {
        // Live Day-1 flashback: Muhtar warning Kerem sternly in snowstorm!
        const mTalking = inRanges(t, shot.muhtarTalkRanges) && talkInfo.active;
        drawChar(targetCtx, CHARS.kerem, {
          x: 345,
          y: 1470,
          t,
          face: 0.55,
          pose: 'shiver',
          emotion: 'worried',
        });
        drawChar(targetCtx, CHARS.muhtar, {
          x: 735,
          y: 1470,
          t,
          face: -0.65,
          flip: true,
          pose: 'warn',
          emotion: 'stern',
          isTalking: mTalking,
          talkAmp: talkInfo.amp,
          mouthEnabled: opts.mouthEnabled,
          gestureAmp: mTalking ? 0.65 : 0.3,
        });
        drawSnow(targetCtx, t, 125, false);
      } else {
        // Cold spring flashback: ONLY empty winter coat crumpled in snow!
        targetCtx.fillStyle = 'rgba(5,8,16,0.84)';
        targetCtx.fillRect(-200, -200, LOGICAL_W + 400, LOGICAL_H + 400);
        drawEmptySpringCoat(targetCtx, 540, 1280);
      }
    } else {
      // CONTINUOUS FIXED CABIN SCENE (0.00s – 92.60s) until dawn
      const dawnProg = shot.id === 'b3_s09' ? easeOutCubic(clamp((t - 83.8) / 7.5, 0, 1)) : 0;

      // Morning sunlight inside the exact Bölüm 2 upper-right 4-pane window (688, 464, 239, 307)
      if (dawnProg > 0.01) {
        const winSky = targetCtx.createLinearGradient(0, 464, 0, 771);
        winSky.addColorStop(0, `rgba(130,175,230,${dawnProg.toFixed(2)})`);
        winSky.addColorStop(1, `rgba(255,222,165,${dawnProg.toFixed(2)})`);
        targetCtx.fillStyle = winSky;
        targetCtx.fillRect(688, 464, 239, 307);
        drawWindowFrost(targetCtx, 688, 464, 239, 307);
        targetCtx.strokeStyle = '#2B1E17';
        targetCtx.lineWidth = 10;
        targetCtx.beginPath();
        targetCtx.moveTo(807, 464);
        targetCtx.lineTo(807, 771);
        targetCtx.moveTo(688, 618);
        targetCtx.lineTo(927, 618);
        targetCtx.stroke();

        const sunBeam = targetCtx.createLinearGradient(860, 460, 260, 1460);
        sunBeam.addColorStop(0, `rgba(255,228,170,${(0.38 * dawnProg).toFixed(2)})`);
        sunBeam.addColorStop(1, `rgba(180,210,245,${(0.16 * dawnProg).toFixed(2)})`);
        targetCtx.fillStyle = sunBeam;
        targetCtx.beginPath();
        targetCtx.moveTo(688, 464);
        targetCtx.lineTo(927, 464);
        targetCtx.lineTo(927, 1460);
        targetCtx.lineTo(220, 1460);
        targetCtx.closePath();
        targetCtx.fill();
      }

      // Soft blue stove firelight glow (NO opaque blue square!) — fades out when dawn arrives
      const stoveFlicker = 0.88 + 0.12 * Math.sin(t * 17) * Math.cos(t * 9);
      const fireIntensity =
        shot.id === 'b3_s09'
          ? clamp(1 - dawnProg * 1.45, 0, 1)
          : t >= 8.2
            ? 1.08 * stoveFlicker
            : 0.72 * stoveFlicker;
      drawStoveGlow(targetCtx, fireIntensity, t, 'blue');

      // Warm yellow gas lamp wash on the cabin wall
      const lampLit = shot.id !== 'b3_s09' || dawnProg < 0.72;
      if (lampLit) {
        const lampStrength = shot.id === 'b3_s09' ? 1 - dawnProg * 0.7 : 1;
        const lampFlicker = 0.94 + 0.06 * Math.sin(t * 23 + 1.1);
        const lampWash = targetCtx.createRadialGradient(855, 1185, 20, 560, 1150, 820);
        lampWash.addColorStop(
          0,
          `rgba(255,212,115,${(0.62 * lampStrength * lampFlicker).toFixed(2)})`
        );
        lampWash.addColorStop(
          0.55,
          `rgba(255,140,55,${(0.2 * lampStrength * lampFlicker).toFixed(2)})`
        );
        lampWash.addColorStop(1, 'rgba(10,12,20,0)');
        targetCtx.fillStyle = lampWash;
        targetCtx.fillRect(-100, 380, LOGICAL_W + 200, 1220);
      }

      const radioOff = t >= 77.83;
      const keremTalking = shot.id === 'b3_s02' && inRanges(t, shot.keremTalkRanges) && talkInfo.active;
      const muhtarTalking =
        shot.id === 'b3_s04' && inRanges(t, shot.muhtarTalkRanges) && talkInfo.active;

      let kPose: ArmPose = radioOff ? 'freeze_door' : 'hold_radio';
      if (shot.id === 'b3_s09' && dawnProg > 0.45) kPose = 'slump';

      let kEmotion: Emotion = 'terrified';
      if (shot.id === 'b3_s02') kEmotion = t >= 20.0 ? 'shocked' : 'worried';
      else if (shot.id === 'b3_s03') kEmotion = t >= 36.4 ? 'terrified' : 'worried';
      else if (shot.id === 'b3_s09') kEmotion = dawnProg > 0.45 ? 'tired' : 'worried';

      let kFace = 0.48;
      let kHeadTilt = 0;
      let kLean = 0;
      let kGesture = 0;

      if (shot.id === 'b3_s01') {
        // Nervous eye/head glance toward creeping shadow on right, then frozen tense stillness
        kFace = t < 4.2 ? 0.38 + Math.sin(t * 2.5) * 0.14 : 0.68 + Math.sin(t * 1.4) * 0.08;
        kHeadTilt = t < 4.2 ? -0.05 + Math.sin(t * 2.9) * 0.02 : -0.03;
        kLean = t < 4.2 ? -0.025 : 0;
        kGesture = t < 4.2 ? 0.12 : 0.04;
      } else if (shot.id === 'b3_s02') {
        kFace = t >= 15.4 ? 0.25 : 0.45;
        kHeadTilt = keremTalking ? -0.03 * Math.sin(t * 4) : 0;
        kGesture = keremTalking ? 0.65 : t >= 15.0 && t < 17.5 ? 0.25 : 0;
      } else if (shot.id === 'b3_s03') {
        kFace = 0.32;
        kHeadTilt = t >= 28.4 && t < 31.0 ? 0.09 : -0.04;
        kLean = t >= 36.4 ? -0.025 : 0;
      } else if (shot.id === 'b3_s04') {
        kFace = t >= 43.1 ? 0.85 : 0.32;
        kHeadTilt = t >= 43.1 ? 0.08 : -0.03;
        kLean = t >= 43.1 ? -0.03 : 0;
      } else if (shot.id === 'b3_s05') {
        kFace = t >= 51.85 ? 0.2 : 0.36;
        kHeadTilt = t >= 51.85 ? -0.08 : -0.05;
        kLean = t >= 51.85 ? -0.035 : 0;
        kGesture = 0.35;
      } else if (shot.id === 'b3_s06') {
        kFace = t >= 65.5 ? 0.25 : t >= 59.8 ? 0.32 : 0.88;
        kHeadTilt = t >= 65.5 ? -0.07 : t >= 59.8 ? -0.05 : 0.07;
        kLean = t >= 59.6 ? -0.055 : t >= 55.6 ? -0.035 : 0;
      } else if (shot.id === 'b3_s07') {
        kFace = t >= 74.15 ? 0.84 : 0.28;
        kHeadTilt = -0.06;
        kGesture = t >= 74.15 ? 0.25 : 0.15;
      } else if (shot.id === 'b3_s08') {
        kFace = 0.42;
        kLean = 0.01;
      } else if (shot.id === 'b3_s09') {
        kFace = lerp(0.5, 0.2, dawnProg);
        kLean = lerp(0, 0.03, dawnProg);
      }

      // Shadow 1: Realistic Kerem wall/floor shadow
      const keremShadowAlpha = shot.id === 'b3_s09' ? 0.56 * (1 - dawnProg * 0.82) : 0.58;
      drawKeremShadow(targetCtx, 315, 1455, 0.9, keremShadowAlpha, t, {
        holdingRadio: kPose === 'hold_radio',
        headTilt: kHeadTilt,
        slumped: kPose === 'slump',
      });

      // Shadow 2: Tall coated entity shadow — slow 2.6s creepy point reaching OVER Kerem & slow 1x left -> 1x right 3D head turn!
      const slowPointAmt =
        shot.id === 'b3_s06' && t >= 59.6
          ? easeOutCubic(clamp((t - 59.6) / 2.6, 0, 1))
          : shot.id === 'b3_s07' && t >= 74.15
            ? 0.45
            : 0;
      const slowHeadShakeX =
        shot.id === 'b3_s06' && t >= 63.55 && t <= 65.45
          ? -36 * Math.sin(((t - 63.55) / 1.9) * Math.PI * 2)
          : 0;
      const shadowAlive = shot.id === 'b3_s06' || (shot.id === 'b3_s07' && t >= 74.15);
      const entityShadowAlpha =
        shot.id === 'b3_s09' ? clamp((1 - dawnProg * 1.28) * 0.92, 0, 0.92) : 0.92;

      const useForegroundHand = shot.id === 'b3_s06' && t >= 59.55 && slowPointAmt > 0.02;

      if (entityShadowAlpha > 0.02) {
        drawWallCoatedShadow(targetCtx, 610, 1465, 1.24, entityShadowAlpha, {
          pointAmount: useForegroundHand ? 0 : slowPointAmt,
          headShakeX: slowHeadShakeX,
          alive: shadowAlive,
          t,
          hideLeftArm: useForegroundHand,
        });
      }

      if (shot.id === 'b3_s01' || shot.id === 'b3_s08') {
        const pulse = 0.35 + 0.4 * Math.sin(t * 7.5);
        targetCtx.strokeStyle = `rgba(255,56,75,${pulse.toFixed(2)})`;
        targetCtx.lineWidth = 4.5;
        targetCtx.beginPath();
        targetCtx.moveTo(435, 1582);
        targetCtx.lineTo(660, 1582);
        targetCtx.stroke();
      }

      drawGasLamp(targetCtx, 855, 1215, lampLit, t);

      drawChar(targetCtx, CHARS.kerem, {
        x: 410,
        y: 1470,
        t,
        face: kFace,
        pose: kPose,
        emotion: kEmotion,
        isTalking: keremTalking,
        talkAmp: talkInfo.amp,
        mouthEnabled: opts.mouthEnabled,
        lean: kLean,
        headTilt: kHeadTilt,
        gestureAmp: kGesture,
      });

      // Dramatic horror chiaroscuro rim + floating illuminated dust motes & freezing breath mist in cabin!
      if (shot.id === 'b3_s01') {
        targetCtx.save();
        // Cold blue stove rim-light & sinister shadow falloff across left side of close-up
        const faceShade = targetCtx.createLinearGradient(220, 760, 560, 980);
        faceShade.addColorStop(0, 'rgba(30,90,170,0.22)');
        faceShade.addColorStop(0.55, 'rgba(5,8,16,0)');
        faceShade.addColorStop(1, 'rgba(3,5,12,0.44)');
        targetCtx.fillStyle = faceShade;
        targetCtx.fillRect(140, 520, 620, 860);

        // Cold misty breath puff in freezing cabin
        const puff = (t * 0.78) % 1;
        targetCtx.fillStyle = `rgba(215,232,250,${((1 - puff) * 0.28).toFixed(2)})`;
        targetCtx.beginPath();
        targetCtx.ellipse(438 + puff * 34, 946 - puff * 16, 10 + puff * 18, 6 + puff * 10, -0.2, 0, Math.PI * 2);
        targetCtx.fill();

        // Floating dust/ash motes caught in flickering lantern beam
        for (let m = 0; m < 18; m++) {
          const mx = 220 + ((m * 97 + Math.sin(t * 0.8 + m) * 26) % 520);
          const my = 620 + ((m * 131 + t * (12 + (m % 5) * 4)) % 680);
          const ma = 0.22 + 0.22 * Math.sin(t * 3.1 + m * 1.7);
          targetCtx.fillStyle = `rgba(255,218,145,${ma.toFixed(2)})`;
          targetCtx.beginPath();
          targetCtx.arc(mx, my, 1.4 + (m % 3) * 0.65, 0, Math.PI * 2);
          targetCtx.fill();
        }
        targetCtx.restore();
      }

      const rx = radioOff ? 760 : 494;
      const ry = radioOff ? 1200 : 968;
      const rRot = radioOff ? 0.05 : -0.18;
      drawWalkieTalkie(targetCtx, rx, ry, rRot, !radioOff);

      // Creepy overlapping shadow hand & pointed finger draped DIRECTLY ON TOP OF Kerem & walkie-talkie!
      if (useForegroundHand) {
        drawOverlappingShadowHand(targetCtx, slowPointAmt, t);
      }

      const radioWaveActive =
        (shot.id === 'b3_s02' && t >= 15.4) ||
        (shot.id === 'b3_s03' && (t <= 31.1 || t >= 36.4)) ||
        (shot.id === 'b3_s04' && t >= 40.0 && t <= 45.4);
      if (radioWaveActive) {
        drawRadioWaves(
          targetCtx,
          rx,
          ry - 16,
          t,
          shot.id === 'b3_s04' || (shot.id === 'b3_s03' && t >= 36.4)
        );
      }

      if (shot.id === 'b3_s06' && slowPointAmt > 0.55 && t < 63.55) {
        const rp = 0.45 + 0.55 * Math.sin(t * 10);
        targetCtx.strokeStyle = `rgba(255,212,82,${rp.toFixed(2)})`;
        targetCtx.lineWidth = 4;
        targetCtx.beginPath();
        targetCtx.arc(494, 968, 68 + Math.sin(t * 7) * 5, 0, Math.PI * 2);
        targetCtx.stroke();
      }

      // Smaller inset box for Muhtar / Day-1 Rules (ZERO "TELSİZ" text banners on screen!)
      const showDay1RulesInset = shot.id === 'b3_s02' && t >= 20.1 && t <= 27.4;
      const showMuhtarRadioInset = shot.id === 'b3_s04' && t >= 39.8 && t <= 45.8;

      if (showDay1RulesInset || showMuhtarRadioInset) {
        const bx = 730;
        const by = 195;
        const bw = 295;
        const bh = 275;
        const borderCol = showMuhtarRadioInset ? PAL.bloodBright : PAL.gold;

        if (showMuhtarRadioInset) {
          targetCtx.save();
          targetCtx.strokeStyle = 'rgba(255,92,107,0.52)';
          targetCtx.lineWidth = 3;
          targetCtx.setLineDash([10, 10]);
          targetCtx.lineDashOffset = -t * 48;
          targetCtx.beginPath();
          targetCtx.moveTo(494, 932);
          targetCtx.quadraticCurveTo(585, 620, bx + 20, by + bh);
          targetCtx.stroke();
          targetCtx.restore();
        }

        targetCtx.save();
        targetCtx.shadowColor = 'rgba(0,0,0,0.75)';
        targetCtx.shadowBlur = 24;
        drawPanelRect(targetCtx, bx, by, bw, bh, '#0A1020', 4, borderCol);
        targetCtx.shadowColor = 'transparent';
        targetCtx.beginPath();
        targetCtx.rect(bx + 4, by + 4, bw - 8, bh - 8);
        targetCtx.clip();

        const memBg = buildSetCanvas('yayla_giris');
        targetCtx.drawImage(memBg, bx - OVER_X - 380, by - OVER_Y - 760);
        const mTalking = showMuhtarRadioInset ? muhtarTalking : false;
        drawChar(targetCtx, CHARS.muhtar, {
          x: bx + bw * 0.54,
          y: by + bh + 265,
          t,
          face: -0.35,
          flip: true,
          pose: showMuhtarRadioInset ? 'hold_radio' : 'warn',
          emotion: 'stern',
          isTalking: mTalking,
          talkAmp: talkInfo.amp,
          mouthEnabled: opts.mouthEnabled,
          gestureAmp: mTalking ? 0.55 : 0.35,
          customScale: 0.78,
        });
        if (showMuhtarRadioInset) {
          drawWalkieTalkie(targetCtx, bx + bw * 0.54 - 66, by + 141, 0.16, true);
          if (mTalking) {
            drawRadioWaves(targetCtx, bx + bw * 0.54 - 66, by + 122, t, true);
          }
        } else {
          drawPanelRect(targetCtx, bx + 12, by + 12, bw - 24, 34, 'rgba(6,9,18,0.88)', 2, borderCol);
          targetCtx.fillStyle = borderCol;
          targetCtx.font = 'bold 18px "Segoe UI", sans-serif';
          targetCtx.textAlign = 'center';
          targetCtx.textBaseline = 'middle';
          targetCtx.fillText('1. GÜN · 3 KURAL', bx + bw * 0.5, by + 30);
        }
        targetCtx.restore();
      }
    }
  } else if (shot.id === 'b3_s10') {
    // Day 7/8 transition:
    // 1) 92.60–95.55: Close-up right beside the cabin's cobweb/frosted 4-pane window above the table! ONLY Kerem's head/shoulders & window visible!
    // 2) 95.55–99.90: Tight close-up IN PLACE on untouched unlit gas lamp & OFF walkie-talkie
    // 3) 99.90–102.25: Open wooden cabin doorway watching orange Sun sink behind ridge as day turns dark, then closing door
    // 4) 102.25–103.50: Inside closed dark cabin lighting cast-iron wood stove
    if (t < 95.55) {
      // Exact cabin 4-pane frosted/cobweb window RIGHT ABOVE the table (688, 464, 239, 307)
      const wx = 688;
      const wy = 464;
      const ww = 239;
      const wh = 307;

      targetCtx.save();
      targetCtx.beginPath();
      targetCtx.rect(wx, wy, ww, wh);
      targetCtx.clip();

      const daySky = targetCtx.createLinearGradient(0, wy, 0, wy + 170);
      daySky.addColorStop(0, '#6F8FB5');
      daySky.addColorStop(1, '#BED2E8');
      targetCtx.fillStyle = daySky;
      targetCtx.fillRect(wx, wy, ww, wh);

      // Snow ridge outside cabin window
      targetCtx.fillStyle = '#8FA6C3';
      targetCtx.beginPath();
      targetCtx.moveTo(wx - 10, wy + 165);
      targetCtx.lineTo(wx + 70, wy + 122);
      targetCtx.lineTo(wx + 150, wy + 152);
      targetCtx.lineTo(wx + 215, wy + 118);
      targetCtx.lineTo(wx + ww + 10, wy + 155);
      targetCtx.lineTo(wx + ww + 10, wy + wh);
      targetCtx.lineTo(wx - 10, wy + wh);
      targetCtx.closePath();
      targetCtx.fill();

      const hillG = targetCtx.createLinearGradient(0, wy + 168, 0, wy + wh);
      hillG.addColorStop(0, '#CDDCEB');
      hillG.addColorStop(1, '#8FA5C2');
      targetCtx.fillStyle = hillG;
      targetCtx.fillRect(wx, wy + 168, ww, wh - 168);

      for (let px = wx + 18; px <= wx + ww - 8; px += 38) {
        drawPineTree(targetCtx, px, wy + 180, 56 + (px % 18), '#17283E');
      }

      // Main Bölüm 2/3 wooden house + similar dark smokeless village houses outside the window — ZERO light, ZERO smoke!
      drawVillageHouse(targetCtx, wx + 54, wy + 225, 0.11, { litWindow: false, openDoor: false });
      drawVillageHouse(targetCtx, wx + 194, wy + 222, 0.115, { litWindow: false, openDoor: false });
      drawVillageHouse(targetCtx, wx + 132, wy + 252, 0.21, { litWindow: false, openDoor: false });

      targetCtx.fillStyle = 'rgba(185,215,245,0.08)';
      targetCtx.fillRect(wx, wy, ww, wh);
      drawWindowFrost(targetCtx, wx, wy, ww, wh);
      targetCtx.restore();

      // Exact 4-pane window muntins matching cabin continuity
      targetCtx.strokeStyle = '#2B1E17';
      targetCtx.lineWidth = 10;
      targetCtx.beginPath();
      targetCtx.moveTo(807, 464);
      targetCtx.lineTo(807, 771);
      targetCtx.moveTo(688, 618);
      targetCtx.lineTo(927, 618);
      targetCtx.stroke();

      // Untouched props on table below (visible at very bottom edge)
      drawGasLamp(targetCtx, 825, 1215, false, t);
      drawWalkieTalkie(targetCtx, 665, 1200, -0.04, false);

      // ONLY Kerem's head & upper shoulders leaning close beside the cabin window looking out!
      drawChar(targetCtx, CHARS.kerem, {
        x: 552,
        y: 1126,
        t,
        face: 0.92,
        pose: 'idle',
        emotion: 'worried',
        lean: 0.05,
        headTilt: -0.02,
      });

      // Subtle compact GÜN 7 stamp neatly placed in top-left of close-up frame
      drawPanelRect(targetCtx, 472, 230, 108, 108, '#EAE0C8', 3);
      drawPanelRect(targetCtx, 472, 230, 108, 28, PAL.blood, 3);
      targetCtx.fillStyle = '#FFFFFF';
      targetCtx.font = 'bold 16px sans-serif';
      targetCtx.textAlign = 'center';
      targetCtx.fillText('GÜN', 526, 250);
      targetCtx.fillStyle = INK;
      targetCtx.font = '900 48px Impact, sans-serif';
      targetCtx.fillText('7', 526, 314);
    } else if (t < 99.9) {
      // Exact Bölüm 2 cabin close-up IN PLACE on untouched unlit gas lamp & OFF walkie-talkie!
      const winSky = targetCtx.createLinearGradient(0, 464, 0, 771);
      winSky.addColorStop(0, '#7292B8');
      winSky.addColorStop(1, '#B8CEE6');
      targetCtx.fillStyle = winSky;
      targetCtx.fillRect(688, 464, 239, 307);
      drawWindowFrost(targetCtx, 688, 464, 239, 307);
      targetCtx.strokeStyle = '#2B1E17';
      targetCtx.lineWidth = 10;
      targetCtx.beginPath();
      targetCtx.moveTo(807, 464);
      targetCtx.lineTo(807, 771);
      targetCtx.moveTo(688, 618);
      targetCtx.lineTo(927, 618);
      targetCtx.stroke();

      drawGasLamp(targetCtx, 825, 1215, false, t);
      drawWalkieTalkie(targetCtx, 665, 1200, -0.04, false);
      drawChar(targetCtx, CHARS.kerem, {
        x: 345,
        y: 1470,
        t,
        face: 0.65,
        pose: 'slump',
        emotion: 'tired',
      });
    } else if (t < 102.25) {
      // Logical cabin interior open doorway looking outside as the real Sun sets and darkness falls!
      const sunP = clamp((t - 99.9) / 1.85, 0, 1);
      const closeP = t >= 101.65 ? easeOutCubic(clamp((t - 101.65) / 0.6, 0, 1)) : 0;

      // Cabin plank wall + open doorway on right (x: 495..935, y: 410..1460)
      targetCtx.fillStyle = '#140E0C';
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
      for (let py = 0; py < 1460; py += 88) {
        targetCtx.fillStyle = py % 176 === 0 ? 'rgba(0,0,0,0.22)' : 'rgba(255,215,165,0.015)';
        targetCtx.fillRect(0, py, LOGICAL_W, 88);
        targetCtx.strokeStyle = 'rgba(4,4,10,0.6)';
        targetCtx.lineWidth = 3;
        targetCtx.beginPath();
        targetCtx.moveTo(0, py);
        targetCtx.lineTo(LOGICAL_W, py);
        targetCtx.stroke();
      }
      drawPanelRect(targetCtx, -100, 1460, LOGICAL_W + 200, 560, '#1B130F', 3);

      // Exterior sky, sinking Sun, snowy ridge & pines seen cleanly through open cabin doorway
      const dx = 495;
      const dy = 410;
      const dw = 440;
      const dh = 1050;

      targetCtx.save();
      targetCtx.beginPath();
      targetCtx.rect(dx, dy, dw, dh);
      targetCtx.clip();

      const skyTop =
        sunP < 0.45 ? '#5E3852' : sunP < 0.78 ? '#1D1732' : '#050916';
      const skyMid =
        sunP < 0.45 ? '#D46A3C' : sunP < 0.78 ? '#572D45' : '#0C142B';
      const skyLow =
        sunP < 0.45 ? '#F5AC54' : sunP < 0.78 ? '#91463E' : '#16213F';
      const sky = targetCtx.createLinearGradient(0, dy, 0, dy + 680);
      sky.addColorStop(0, skyTop);
      sky.addColorStop(0.55, skyMid);
      sky.addColorStop(1, skyLow);
      targetCtx.fillStyle = sky;
      targetCtx.fillRect(dx, dy, dw, 700);

      // Actual setting Sun sinking down behind the Toros mountain ridge!
      const sunY = lerp(695, 1075, easeOutCubic(sunP));
      const sunX = 720;
      const sunAlpha = clamp(1 - Math.max(0, sunP - 0.68) * 3.0, 0, 1);
      if (sunAlpha > 0.02) {
        targetCtx.save();
        targetCtx.globalAlpha = sunAlpha;
        const halo = targetCtx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 190);
        halo.addColorStop(0, 'rgba(255,215,115,0.95)');
        halo.addColorStop(0.4, 'rgba(245,118,52,0.52)');
        halo.addColorStop(1, 'rgba(245,118,52,0)');
        targetCtx.fillStyle = halo;
        targetCtx.fillRect(dx, dy, dw, 720);
        targetCtx.fillStyle = '#FFD97D';
        targetCtx.beginPath();
        targetCtx.arc(sunX, sunY, 52, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.restore();
      }

      // Snowy mountain ridge & dark pines silhouetted against sunset
      targetCtx.fillStyle = sunP < 0.65 ? '#201B2D' : '#091022';
      targetCtx.beginPath();
      targetCtx.moveTo(dx - 20, 1020);
      targetCtx.lineTo(dx + 120, 915);
      targetCtx.lineTo(dx + 260, 975);
      targetCtx.lineTo(dx + 380, 900);
      targetCtx.lineTo(dx + dw + 20, 965);
      targetCtx.lineTo(dx + dw + 20, 1480);
      targetCtx.lineTo(dx - 20, 1480);
      targetCtx.closePath();
      targetCtx.fill();

      for (let px = dx + 25; px <= dx + dw - 10; px += 68) {
        drawPineTree(targetCtx, px, 1065, 150 + (px % 40), '#080E1B');
      }

      const snowG = targetCtx.createLinearGradient(0, 1040, 0, 1460);
      snowG.addColorStop(0, sunP < 0.65 ? '#A28E9A' : '#586D8E');
      snowG.addColorStop(1, sunP < 0.65 ? '#C4AEAC' : '#7E96B5');
      targetCtx.fillStyle = snowG;
      targetCtx.fillRect(dx, 1040, dw, 420);
      targetCtx.restore();

      // Cabin doorframe + wooden door leaf visibly swinging shut as dusk turns night
      targetCtx.strokeStyle = '#2B1E17';
      targetCtx.lineWidth = 22;
      targetCtx.strokeRect(dx, dy, dw, dh);
      const leafW = lerp(95, dw, closeP);
      drawPanelRect(targetCtx, dx + dw - leafW, dy, leafW, dh, '#221711', 4);
      // Brass latch handle on inner door face
      drawPanelRect(targetCtx, dx + dw - leafW + 18, dy + 540, 22, 16, '#8B794B', 2);

      // Ambient indoor evening -> night shadow matching sun descent
      targetCtx.fillStyle = `rgba(3,5,14,${lerp(0.16, 0.56, sunP).toFixed(2)})`;
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);

      // Real full-color Kerem standing inside doorway threshold watching the sunset -> grabbing latch to shut door!
      drawChar(targetCtx, CHARS.kerem, {
        x: 405,
        y: 1470,
        t,
        face: 0.78,
        pose: closeP > 0.05 ? 'hand_over' : 'idle',
        emotion: 'worried',
        lean: closeP > 0.05 ? 0.06 : 0.02,
      });
    } else {
      // 102.25–103.50: Door shut, night falls, Kerem bends to light cast-iron wood stove inside cabin!
      const lightP = easeOutCubic(clamp((t - 102.25) / 1.2, 0, 1));
      const winSky = targetCtx.createLinearGradient(0, 464, 0, 771);
      winSky.addColorStop(0, '#040812');
      winSky.addColorStop(1, '#121D38');
      targetCtx.fillStyle = winSky;
      targetCtx.fillRect(688, 464, 239, 307);
      drawWindowFrost(targetCtx, 688, 464, 239, 307);
      targetCtx.strokeStyle = '#2B1E17';
      targetCtx.lineWidth = 10;
      targetCtx.beginPath();
      targetCtx.moveTo(807, 464);
      targetCtx.lineTo(807, 771);
      targetCtx.moveTo(688, 618);
      targetCtx.lineTo(927, 618);
      targetCtx.stroke();

      targetCtx.fillStyle = 'rgba(3,5,14,0.68)';
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
      drawStoveGlow(targetCtx, 0.25 + lightP * 0.55, t, 'orange');
      drawGasLamp(targetCtx, 825, 1215, false, t);
      drawWalkieTalkie(targetCtx, 665, 1200, -0.04, false);
      drawChar(targetCtx, CHARS.kerem, {
        x: 265,
        y: 1470,
        t,
        face: -0.7,
        flip: true,
        pose: 'hand_over',
        emotion: 'tired',
        lean: 0.14,
      });
    }
  } else if (shot.id === 'b3_s11') {
    const muhtarTalking = inRanges(t, shot.muhtarTalkRanges) && talkInfo.active;
    if (t < 107.9) {
      // 1) Separate sleeping room ('yer_yatagi'): Dim warm stove light through left doorway ("hafif, tam değil aydınlık"), Kerem asleep!
      const warmSpill = targetCtx.createRadialGradient(45, 1180, 20, 190, 1180, 620);
      warmSpill.addColorStop(0, 'rgba(255,112,36,0.34)');
      warmSpill.addColorStop(1, 'rgba(255,112,36,0)');
      targetCtx.fillStyle = warmSpill;
      targetCtx.fillRect(0, 620, 780, 880);
      targetCtx.fillStyle = 'rgba(3,5,14,0.44)';
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);

      drawSleepingKerem(targetCtx, t, 0, 0, 0, 0);

      if (t >= 105.0) {
        drawPanelRect(targetCtx, 425, 910, 230, 86, '#070A14', 4, PAL.bloodBright);
        targetCtx.fillStyle = '#FF384B';
        targetCtx.font = '900 62px monospace';
        targetCtx.textAlign = 'center';
        targetCtx.fillText('02:17', 540, 974);
      } else {
        drawPanelRect(targetCtx, 480, 882, 120, 120, '#EAE0C8', 3);
        drawPanelRect(targetCtx, 480, 882, 120, 32, PAL.blood, 3);
        targetCtx.fillStyle = '#FFFFFF';
        targetCtx.font = 'bold 17px sans-serif';
        targetCtx.textAlign = 'center';
        targetCtx.fillText('GECE', 540, 904);
        targetCtx.fillStyle = INK;
        targetCtx.font = '900 60px Impact, sans-serif';
        targetCtx.fillText('8', 540, 980);
      }
    } else if (t < 112.4) {
      // 2) Main cabin room WITHOUT Kerem! Dim stove glow + self-igniting gas lamp + blaring OFF walkie-talkie!
      const lit = t >= 108.04;
      targetCtx.fillStyle = lit ? 'rgba(3,5,14,0.32)' : 'rgba(3,5,14,0.68)';
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);

      drawStoveGlow(targetCtx, 0.58, t, 'orange');

      if (lit) {
        const lampWash = targetCtx.createRadialGradient(825, 1185, 20, 560, 1150, 820);
        lampWash.addColorStop(0, 'rgba(255,212,115,0.66)');
        lampWash.addColorStop(0.55, 'rgba(255,140,55,0.2)');
        lampWash.addColorStop(1, 'rgba(10,12,20,0)');
        targetCtx.fillStyle = lampWash;
        targetCtx.fillRect(-100, 400, LOGICAL_W + 200, 1220);
      }

      drawGasLamp(targetCtx, 825, 1215, lit, t);
      drawWalkieTalkie(targetCtx, 665, 1200, -0.04, false);
      if (t >= 111.5) {
        drawRadioWaves(targetCtx, 665, 1175, t, true);
      }
    } else if (t < 114.8) {
      // 3) Cut back to close-up of sleeping Kerem: sudden light + static wave flood from left doorway -> eyes snap wide open -> sits up, stands & runs out!
      const flashPulse = 0.5 + 0.5 * Math.sin(t * 28);
      const suddenLight = targetCtx.createLinearGradient(0, 1150, 860, 1300);
      suddenLight.addColorStop(0, `rgba(255,218,125,${(0.62 + flashPulse * 0.14).toFixed(2)})`);
      suddenLight.addColorStop(0.65, 'rgba(255,180,85,0.24)');
      suddenLight.addColorStop(1, 'rgba(255,140,55,0)');
      targetCtx.fillStyle = suddenLight;
      targetCtx.fillRect(-40, 530, 920, 960);

      targetCtx.fillStyle = 'rgba(3,5,14,0.26)';
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);

      // Red static light pulse coming through left doorway
      targetCtx.strokeStyle = `rgba(255,70,84,${(0.32 + flashPulse * 0.4).toFixed(2)})`;
      targetCtx.lineWidth = 5;
      for (let wi = 0; wi < 3; wi++) {
        targetCtx.beginPath();
        targetCtx.arc(40, 1160, 120 + wi * 70 + ((t * 140) % 70), -0.45, 0.45);
        targetCtx.stroke();
      }

      const eyesOpenAmt = t >= 112.52 ? 1 : 0;
      const sitUpAmt = clamp((t - 112.82) / 0.56, 0, 1);
      const standAmt = clamp((t - 113.38) / 0.54, 0, 1);
      const runLeftAmt = clamp((t - 113.92) / 0.88, 0, 1);
      drawSleepingKerem(targetCtx, t, eyesOpenAmt, sitUpAmt, standAmt, runLeftAmt);
    } else {
      // 4) Back in main cabin: Kerem rushes in (114.8..116.1), picks up OFF walkie-talkie into his hand & hears Muhtar!
      targetCtx.fillStyle = 'rgba(3,5,14,0.28)';
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
      drawStoveGlow(targetCtx, 0.56, t, 'orange');

      const lampWash = targetCtx.createRadialGradient(825, 1185, 20, 560, 1150, 820);
      lampWash.addColorStop(0, 'rgba(255,212,115,0.68)');
      lampWash.addColorStop(0.55, 'rgba(255,140,55,0.2)');
      lampWash.addColorStop(1, 'rgba(10,12,20,0)');
      targetCtx.fillStyle = lampWash;
      targetCtx.fillRect(-100, 400, LOGICAL_W + 200, 1220);

      drawGasLamp(targetCtx, 825, 1215, true, t);

      const grabP = easeOutCubic(clamp((t - 114.8) / 1.15, 0, 1));
      const pickedUp = t >= 115.8;

      if (!pickedUp) {
        drawWalkieTalkie(targetCtx, 665, 1200, -0.04, false);
        drawRadioWaves(targetCtx, 665, 1175, t, true);
      }

      drawChar(targetCtx, CHARS.kerem, {
        x: lerp(180, 410, grabP),
        y: 1470,
        t,
        face: 0.45,
        pose: pickedUp ? 'hold_radio' : 'receive_items',
        emotion: 'terrified',
        walkPhase: pickedUp ? 0 : t * 16,
        walkAmp: pickedUp ? 0 : 0.9,
        lean: pickedUp ? -0.03 : 0.06,
        headTilt: -0.06,
        gestureAmp: t >= 117.0 ? 0.35 : 0.15,
      });

      if (pickedUp) {
        drawWalkieTalkie(targetCtx, 494, 968, -0.18, false);
        drawRadioWaves(targetCtx, 494, 952, t, true);
      }

      // Real Muhtar speaking inside compact top-right inset box (NO "TELSİZ" text label!)
      if (t >= 116.5 && t <= 125.0) {
        const bx = 730;
        const by = 185;
        const bw = 295;
        const bh = 275;

        targetCtx.save();
        targetCtx.strokeStyle = 'rgba(255,92,107,0.58)';
        targetCtx.lineWidth = 3;
        targetCtx.setLineDash([10, 10]);
        targetCtx.lineDashOffset = -t * 54;
        targetCtx.beginPath();
        targetCtx.moveTo(494, 932);
        targetCtx.quadraticCurveTo(640, 620, bx + bw * 0.5, by + bh);
        targetCtx.stroke();
        targetCtx.restore();

        targetCtx.save();
        targetCtx.shadowColor = 'rgba(0,0,0,0.75)';
        targetCtx.shadowBlur = 24;
        drawPanelRect(targetCtx, bx, by, bw, bh, '#0A1020', 4, PAL.bloodBright);
        targetCtx.shadowColor = 'transparent';
        targetCtx.beginPath();
        targetCtx.rect(bx + 4, by + 4, bw - 8, bh - 8);
        targetCtx.clip();

        const memBg = buildSetCanvas('yayla_giris');
        targetCtx.drawImage(memBg, bx - OVER_X - 380, by - OVER_Y - 760);
        drawChar(targetCtx, CHARS.muhtar, {
          x: bx + bw * 0.54,
          y: by + bh + 265,
          t,
          face: -0.35,
          flip: true,
          pose: 'hold_radio',
          emotion: 'terrified',
          isTalking: muhtarTalking,
          talkAmp: talkInfo.amp,
          mouthEnabled: opts.mouthEnabled,
          gestureAmp: muhtarTalking ? 0.72 : 0.25,
          customScale: 0.78,
        });
        drawWalkieTalkie(targetCtx, bx + bw * 0.54 - 66, by + 141, 0.16, true);
        if (muhtarTalking) {
          drawRadioWaves(targetCtx, bx + bw * 0.54 - 66, by + 122, t, true);
        }
        targetCtx.restore();
      }
    }
  } else if (shot.id === 'b3_s12') {
    // 125.60–126.75: Kerem rushes to cabin window -> 126.75–127.65: Kerem lifts binoculars -> 127.65–149.00: Full house visible inside clean binocular frame!
    if (t < 127.65) {
      const rushP = easeOutCubic(clamp((t - 125.6) / 1.15, 0, 1));
      const liftingBino = t >= 126.75;
      drawStoveGlow(targetCtx, 0.45, t, 'orange');
      drawGasLamp(targetCtx, 825, 1215, true, t);
      drawChar(targetCtx, CHARS.kerem, {
        x: lerp(410, 650, rushP),
        y: 1470,
        t,
        face: 0.75,
        pose: liftingBino ? 'binoculars' : 'idle',
        emotion: 'terrified',
        walkPhase: liftingBino ? 0 : t * 15,
        walkAmp: liftingBino ? 0 : 1.0,
        lean: liftingBino ? 0.02 : 0.07,
      });
      if (liftingBino) {
        drawBinocularsProp(targetCtx, 702, 924);
      }
    } else {
      const binoZoom = lerp(0.96, 1.04, easeOutCubic(clamp((t - 127.65) / 16.0, 0, 1)));
      drawBinocularsVillagePOV(targetCtx, t, {
        cy: 945,
        r: 345,
        zoom: binoZoom,
        showSmokeHint: t >= 132.4 && t <= 136.1,
        showDoorHint: t >= 136.4 && t <= 139.9,
      });

      if (shot.flashAt !== undefined && t >= shot.flashAt && t <= 144.2) {
        targetCtx.save();
        targetCtx.globalAlpha = 0.82;
        drawRulesCard(targetCtx, 1, localT);
        targetCtx.restore();
      }
    }
  } else if (shot.id === 'b3_s13') {
    // SEN SEÇ final A / B choice screen — stays directly on the open-door house + binoculars POV!
    drawBinocularsVillagePOV(targetCtx, t, {
      cy: 515,
      r: 315,
      zoom: 0.84,
      showSmokeHint: false,
      showDoorHint: t >= 156.1,
    });

    if (t >= 151.4) {
      const aActive = t >= 151.7 && t < 156.1;
      const bActive = t >= 156.1 && t < 166.9;

      drawPanelRect(
        targetCtx,
        90,
        915,
        900,
        270,
        aActive ? 'rgba(242,193,78,0.22)' : 'rgba(10,15,30,0.92)',
        aActive ? 6 : 4,
        aActive ? PAL.gold : '#2B385B'
      );

      drawPanelRect(targetCtx, 128, 955, 108, 108, PAL.gold, 3);
      targetCtx.fillStyle = '#14110A';
      targetCtx.font = '900 72px Impact, sans-serif';
      targetCtx.textAlign = 'center';
      targetCtx.fillText('A', 182, 1034);

      targetCtx.fillStyle = '#FFF6DC';
      targetCtx.font = 'bold 38px "Segoe UI", sans-serif';
      targetCtx.textAlign = 'left';
      targetCtx.fillText('1. Kurala uy, kulübede kal ve', 272, 998);
      targetCtx.fillStyle = PAL.gold;
      targetCtx.font = '900 44px Impact, sans-serif';
      targetCtx.fillText('GAZ LAMBASINI SÖNDÜR', 272, 1066);

      drawPanelRect(
        targetCtx,
        90,
        1225,
        900,
        270,
        bActive ? 'rgba(214,40,57,0.22)' : 'rgba(10,15,30,0.92)',
        bActive ? 6 : 4,
        bActive ? PAL.bloodBright : '#2B385B'
      );

      drawPanelRect(targetCtx, 128, 1265, 108, 108, PAL.blood, 3);
      targetCtx.fillStyle = '#FFFFFF';
      targetCtx.font = '900 72px Impact, sans-serif';
      targetCtx.textAlign = 'center';
      targetCtx.fillText('B', 182, 1344);

      targetCtx.fillStyle = '#FFF6DC';
      targetCtx.font = 'bold 38px "Segoe UI", sans-serif';
      targetCtx.textAlign = 'left';
      targetCtx.fillText('Kuralı boz, gaz lambasını al ve', 272, 1308);
      targetCtx.fillStyle = '#FF5C6B';
      targetCtx.font = '900 44px Impact, sans-serif';
      targetCtx.fillText('KAPISI AÇIK O EVE GİT', 272, 1376);
    }
  } else if (shot.id === 'b4_s01') {
    // 0.00-2.65: Short bleak bird's-eye overview of pine forest, Kerem's watch cabin & scattered ruined/burnt/intact 40 houses ->
    // 2.65-6.82: Live animated sequence of Kerem entering the dark abandoned houses (claw-marked walls, frozen tea, 02:17 clock) ->
    // 6.82-7.32: Horror rewind back into 8. Gece!
    if (t < 2.65) {
      const cabinFlicker = 0.72 + Math.sin(t * 17) * 0.14;
      const cabinGlow = targetCtx.createRadialGradient(258, 515, 4, 258, 520, 95);
      cabinGlow.addColorStop(0, `rgba(255,195,88,${(0.32 * cabinFlicker).toFixed(2)})`);
      cabinGlow.addColorStop(1, 'rgba(255,140,45,0)');
      targetCtx.fillStyle = cabinGlow;
      targetCtx.fillRect(150, 410, 220, 220);

      // Thin wind-blown gray smoke rising from Kerem's watch cabin chimney
      for (let sm = 0; sm < 8; sm++) {
        const life = (t * 0.55 + sm / 8) % 1;
        const sx = 276 + life * 92 + Math.sin(t * 2.8 + sm) * 8;
        const sy = 446 - life * 72;
        const sr = 6 + life * 18;
        const sa = Math.sin(life * Math.PI) * 0.34;
        targetCtx.fillStyle = `rgba(175,190,210,${sa.toFixed(2)})`;
        targetCtx.beginPath();
        targetCtx.arc(sx, sy, sr, 0, Math.PI * 2);
        targetCtx.fill();
      }

      // Circling dark crows over the gloomy village rooftops
      for (let cr = 0; cr < 4; cr++) {
        const cx = ((180 + cr * 240 + t * (58 + cr * 12)) % 1280) - 100;
        const cy = 610 + cr * 150 + Math.sin(t * 2.4 + cr * 1.7) * 26;
        const flap = Math.sin(t * 10.5 + cr * 2.1) * 7;
        targetCtx.strokeStyle = 'rgba(7,10,18,0.9)';
        targetCtx.lineWidth = 3;
        targetCtx.beginPath();
        targetCtx.moveTo(cx - 14, cy - flap);
        targetCtx.quadraticCurveTo(cx - 5, cy - 5, cx, cy);
        targetCtx.quadraticCurveTo(cx + 5, cy - 5, cx + 14, cy - flap);
        targetCtx.stroke();
      }

      const mist = targetCtx.createLinearGradient(0, 520, 0, 1780);
      mist.addColorStop(0, 'rgba(12,18,32,0.2)');
      mist.addColorStop(0.5, 'rgba(115,142,180,0.18)');
      mist.addColorStop(1, 'rgba(5,8,16,0.48)');
      targetCtx.fillStyle = mist;
      targetCtx.fillRect(-160, 480, LOGICAL_W + 320, 1340);

      drawSnow(targetCtx, t, 225, true);
    } else if (t < 4.45) {
      // Cut to Kerem entering a crooked abandoned ruined house: pushing open the heavy door as outdoor winter light floods inside
      const openP = easeOutCubic(clamp((t - 2.65) / 1.15, 0, 1));
      targetCtx.fillStyle = '#070910';
      targetCtx.fillRect(-120, -120, LOGICAL_W + 240, LOGICAL_H + 240);

      // Dark plank interior wall & doorway opening on left-center
      for (let y = 0; y < 1480; y += 84) {
        targetCtx.fillStyle = y % 168 === 0 ? '#0D1018' : '#12151F';
        targetCtx.fillRect(-100, y, LOGICAL_W + 200, 84);
      }
      drawPanelRect(targetCtx, -100, 1480, LOGICAL_W + 200, 520, '#140F0C', 3);

      // Swinging doorway gap widening as Kerem pushes it
      const doorW = lerp(38, 255, openP);
      drawPanelRect(targetCtx, 315, 455, doorW, 1025, '#8DA6C4', 3);
      // Cold outdoor winter light shaft pouring across floor & claw-scratched interior wall
      const shaft = targetCtx.createLinearGradient(315, 560, 890, 1480);
      shaft.addColorStop(0, `rgba(205,228,250,${(0.45 * openP).toFixed(2)})`);
      shaft.addColorStop(1, 'rgba(130,165,205,0)');
      targetCtx.fillStyle = shaft;
      targetCtx.beginPath();
      targetCtx.moveTo(315, 455);
      targetCtx.lineTo(315 + doorW, 455);
      targetCtx.lineTo(960, 1480);
      targetCtx.lineTo(280, 1480);
      targetCtx.closePath();
      targetCtx.fill();

      // Swinging timber door leaf pushed inward
      const leafW = lerp(240, 96, openP);
      drawPanelRect(targetCtx, 315 + doorW, 455, leafW, 1025, '#241812', 4);

      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: lerp(265, 445, openP),
        y: 1480,
        t,
        face: 0.65,
        pose: 'hand_over',
        emotion: 'worried',
        walkPhase: openP < 0.9 ? t * 9 : 0,
        walkAmp: openP < 0.9 ? 0.65 : 0,
      });
      drawAxeProp(targetCtx, lerp(265, 445, openP) - 48, 1280, -0.35);
      drawSnow(targetCtx, t, 80, true);
    } else {
      // Inside the eerie abandoned house ("hiçbiri normal terk edilmemiş"): swept room showing frozen tea, numbered 02:17 clock, wall claw scratches & sinister shadow!
      const interiorSet = buildSetCanvas(t < 5.75 ? 'terk_ev_cay_saat' : 'yikik_ev_palto');
      targetCtx.drawImage(interiorSet, -OVER_X, -OVER_Y);
      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: lerp(230, 340, clamp((t - 4.45) / 2.2, 0, 1)),
        y: 1475,
        t,
        face: 0.7,
        pose: 'hold_axe',
        emotion: 'terrified',
        darkSilhouette: false,
      });
      drawAxeProp(targetCtx, lerp(230, 340, clamp((t - 4.45) / 2.2, 0, 1)) + 115, 1265, 0.24);
    }

    if (shot.rewindAt !== undefined && t >= shot.rewindAt) {
      const rwP = clamp((t - shot.rewindAt) / (shot.end - shot.rewindAt), 0, 1);
      drawHorrorRewindOverlay(targetCtx, rwP, t);
    }
  } else if (shot.id === 'b4_s02') {
    // 8. Gece (Siz A dediniz): cabin with self-lit lamp & OFF radio -> Kerem leans & blows lamp -> pitch black + radio stops -> floor bed & dawn
    if (t < 22.15) {
      const lampLit = t < (shot.lampOffAt ?? 14.85);
      const radioBuzzing = t < (shot.radioOffAt ?? 21.35);
      const darkPhase = !lampLit;

      if (lampLit) {
        drawStoveGlow(targetCtx, 0.42, t, 'orange');
        const lampWash = targetCtx.createRadialGradient(825, 1185, 20, 560, 1150, 820);
        lampWash.addColorStop(0, 'rgba(255,212,115,0.65)');
        lampWash.addColorStop(0.55, 'rgba(255,140,55,0.2)');
        lampWash.addColorStop(1, 'rgba(10,12,20,0)');
        targetCtx.fillStyle = lampWash;
        targetCtx.fillRect(-100, 400, LOGICAL_W + 200, 1220);
      }

      if (darkPhase) {
        // Pitch-black blackout ("oda zifiri karanlığa gömülüyor") with only cold edge glint on window/objects
        targetCtx.fillStyle = 'rgba(2,3,8,0.93)';
        targetCtx.fillRect(-120, -120, LOGICAL_W + 240, LOGICAL_H + 240);
      }

      drawGasLamp(targetCtx, 825, 1215, lampLit, t);
      drawWalkieTalkie(targetCtx, 665, 1200, -0.04, false);
      if (radioBuzzing) {
        drawRadioWaves(targetCtx, 665, 1175, t, true);
      }

      const approachP = easeOutCubic(clamp((t - 11.15) / 1.4, 0, 1));
      const isBlowing = t >= 12.6 && t < 15.25;
      drawChar(targetCtx, CHARS.kerem, {
        x: lerp(420, 670, approachP),
        y: 1470,
        t,
        face: 0.65,
        pose: isBlowing ? 'blow_lamp' : 'idle',
        emotion: darkPhase ? 'terrified' : 'worried',
        darkSilhouette: darkPhase,
        lean: isBlowing ? 0.16 : 0.03,
        walkPhase: t < 12.5 && t >= 11.15 ? t * 12 : 0,
        walkAmp: t < 12.5 && t >= 11.15 ? 0.75 : 0,
      });

      // Puff of breath when blowing out the flame
      if (t >= 14.1 && t < 15.1) {
        drawColdBreathMist(targetCtx, 795, 1165, (t - 14.1) / 1.0);
      }
    } else {
      // Floor bed ("yer_yatagi") in dark night -> sunrise ("Güneş doğuyor, 8. gece bitiyor")
      const dawnP = clamp((t - (shot.dawnAt ?? 26.8)) / 2.6, 0, 1);
      if (dawnP > 0.02) {
        const sunGrad = targetCtx.createLinearGradient(880, 480, 180, 1520);
        sunGrad.addColorStop(0, `rgba(255,216,135,${(0.55 * dawnP).toFixed(2)})`);
        sunGrad.addColorStop(0.5, `rgba(255,190,105,${(0.24 * dawnP).toFixed(2)})`);
        sunGrad.addColorStop(1, 'rgba(255,180,95,0)');
        targetCtx.fillStyle = sunGrad;
        targetCtx.fillRect(-100, 320, LOGICAL_W + 200, 1400);
      } else {
        targetCtx.fillStyle = 'rgba(2,4,10,0.72)';
        targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
      }

      drawSleepingKerem(targetCtx, t, 0, 0, 0, 0);
    }
  } else if (shot.id === 'b4_s03') {
    // 9. Gün: Wakes up in indoor shirt -> steps to peg & puts on thick dark brown winter jacket -> grabs axe -> trudges through snow & pushes open first door
    if (t < 36.2) {
      const sunGrad = targetCtx.createLinearGradient(880, 480, 180, 1520);
      sunGrad.addColorStop(0, 'rgba(255,222,155,0.45)');
      sunGrad.addColorStop(1, 'rgba(255,180,95,0)');
      targetCtx.fillStyle = sunGrad;
      targetCtx.fillRect(-100, 320, LOGICAL_W + 200, 1400);

      // Leaning woodman axe resting beside wall peg until Kerem grabs it at 35.25s
      if (t < 35.25) {
        drawAxeProp(targetCtx, 195, 1360, -0.14);
      }

      // Thick dark brown quilted winter jacket hanging on wooden peg until Kerem lifts it off at 34.35s
      if (t < 34.35) {
        drawHangingBrownJacket(targetCtx, 232, 1085, 0, 1.05, true);
      } else if (t < 34.82) {
        // Wall peg stays visible empty while Kerem swings the thick brown jacket up around his shoulders
        drawPanelRect(targetCtx, 223, 1063, 18, 20, '#3D291C', 2.5, INK);
        const swingP = easeOutCubic(clamp((t - 34.35) / 0.45, 0, 1));
        drawHangingBrownJacket(
          targetCtx,
          lerp(232, 315, swingP),
          lerp(1085, 1005, swingP),
          lerp(0.18, -0.22, swingP),
          lerp(1.05, 1.18, swingP),
          false
        );
      } else {
        drawPanelRect(targetCtx, 223, 1063, 18, 20, '#3D291C', 2.5, INK);
      }

      const eyesOpenAmt = t >= 31.15 ? 1 : 0;
      const sitUpAmt = clamp((t - 32.5) / 0.85, 0, 1);
      const standAmt = clamp((t - 33.35) / 0.65, 0, 1);
      if (t < 33.95) {
        drawSleepingKerem(targetCtx, t, eyesOpenAmt, sitUpAmt, standAmt, 0, KEREM_INDOOR_SHIRT);
      } else if (t < 35.25) {
        drawQuiltBlanket(targetCtx, 342, 1425, 396, 152, true);
        const reachP = easeOutCubic(clamp((t - 33.95) / 0.4, 0, 1));
        const wearingBrownJacket = t >= 34.72;
        const kx = lerp(360, 295, reachP);
        drawChar(targetCtx, wearingBrownJacket ? KEREM_BROWN_JACKET : KEREM_INDOOR_SHIRT, {
          x: kx,
          y: 1470,
          t,
          face: wearingBrownJacket ? lerp(-0.65, -0.25, clamp((t - 34.72) / 0.45, 0, 1)) : -0.75,
          flip: true,
          pose: t < 34.55 ? 'hand_over' : t < 35.05 ? 'shiver' : 'idle',
          emotion: 'stern',
          lean: t < 34.6 ? 0.1 : 0.04,
          gestureAmp: wearingBrownJacket && t < 35.15 ? 0.55 : 0.25,
        });
      } else {
        drawQuiltBlanket(targetCtx, 342, 1425, 396, 152, true);
        const walkOut = clamp((t - 35.4) / 0.8, 0, 1);
        const kx = lerp(295, 175, walkOut);
        drawChar(targetCtx, KEREM_BROWN_JACKET, {
          x: kx,
          y: 1470,
          t,
          face: -0.65,
          flip: true,
          pose: 'hold_axe',
          emotion: 'stern',
          walkPhase: t * 11,
          walkAmp: walkOut > 0.05 ? 0.85 : 0,
        });
        drawAxeProp(targetCtx, kx - 88, 1255, -0.35);
      }
    } else if (t < 41.2) {
      // Overcast stormy morning blizzard haze over plateau snowdrifts approaching abandoned house
      targetCtx.fillStyle = 'rgba(110,136,172,0.24)';
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
      drawVillageHouse(targetCtx, 875, 1340, 0.92, { litWindow: false, openDoor: false });
      drawSnow(targetCtx, t, 175, true);

      const walkP = clamp((t - 36.2) / 5.0, 0, 1);
      const kx = lerp(155, 635, walkP);
      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: kx,
        y: 1515,
        t,
        face: 0.5,
        pose: 'hold_axe',
        emotion: 'stern',
        walkPhase: t * 10,
        walkAmp: 0.85,
        lean: 0.05,
      });
      targetCtx.fillStyle = '#9DB3CE';
      targetCtx.beginPath();
      targetCtx.moveTo(-100, 1445);
      targetCtx.quadraticCurveTo(540, 1420, LOGICAL_W + 100, 1455);
      targetCtx.lineTo(LOGICAL_W + 100, 1920);
      targetCtx.lineTo(-100, 1920);
      targetCtx.closePath();
      targetCtx.fill();

      drawAxeProp(targetCtx, kx + 112, 1290, 0.25);
    } else {
      // "İlk girdiği evin kapısını itiyor." — Kerem pushes door inward and outside daylight pours into dark room!
      const pushP = easeOutCubic(clamp((t - 41.2) / 1.9, 0, 1));
      const baseInterior = buildSetCanvas('terk_ev_cay_saat');
      targetCtx.drawImage(baseInterior, -OVER_X, -OVER_Y);

      // Dark shadow fading as open door admits outdoor winter daylight
      const darkCover = 0.84 * (1 - pushP * 0.88);
      targetCtx.fillStyle = `rgba(3,5,10,${darkCover.toFixed(2)})`;
      targetCtx.fillRect(-120, -120, LOGICAL_W + 240, LOGICAL_H + 240);

      // Swinging wooden doorway on left revealing outdoor snowy light
      const openW = lerp(16, 155, pushP);
      drawPanelRect(targetCtx, -35, 460, openW, 1020, '#8DA6C4', 3);
      drawPanelRect(targetCtx, -35 + openW, 460, lerp(165, 65, pushP), 1020, '#2B1D14', 4);

      const enterX = lerp(95, 235, pushP);
      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: enterX,
        y: 1475,
        t,
        face: 0.65,
        pose: 'hand_over',
        emotion: 'worried',
        walkPhase: t * 8,
        walkAmp: pushP < 0.9 ? 0.65 : 0,
        lean: 0.14,
      });
      drawAxeProp(targetCtx, enterX - 42, 1265, -0.35);
    }
  } else if (shot.id === 'b4_s04') {
    // Inside first empty house: dark yet visible room lit by open doorway light -> frozen half-drunk tea glasses & numbered 02:17 clock
    const frostHaze = targetCtx.createRadialGradient(540, 880, 40, 540, 880, 760);
    frostHaze.addColorStop(0, 'rgba(185,216,248,0.12)');
    frostHaze.addColorStop(1, 'rgba(4,7,14,0.48)');
    targetCtx.fillStyle = frostHaze;
    targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
  } else if (shot.id === 'b4_s05') {
    // 9. Gün Orman Sınırı: Kerem meets tüfekli Yaşlı Avcı! Cold breath, shadowed warning, vanish in white fog
    const keremTalking = inRanges(t, shot.keremTalkRanges) && talkInfo.active;
    const avciTalking = inRanges(t, shot.avciTalkRanges) && talkInfo.active;

    const approachP = easeOutCubic(clamp((t - 50.65) / 2.8, 0, 1));
    const hunterEnter = easeOutCubic(clamp((t - 53.1) / 2.6, 0, 1));
    const vanishP = shot.vanishAt !== undefined ? clamp((t - shot.vanishAt) / 2.4, 0, 1) : 0;

    // Kerem on left with woodman axe (wearing his thick dark brown winter jacket)
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: lerp(90, 315, approachP),
      y: 1475,
      t,
      face: 0.65,
      pose: 'hold_axe',
      emotion: t >= 73.4 ? 'terrified' : t >= 67.9 ? 'worried' : 'neutral',
      walkPhase: t < 53.4 ? t * 9 : 0,
      walkAmp: t < 53.4 ? 0.75 : 0,
      isTalking: keremTalking,
      talkAmp: talkInfo.amp,
      mouthEnabled: opts.mouthEnabled,
      gestureAmp: keremTalking ? 0.45 : 0,
    });
    drawAxeProp(targetCtx, lerp(90, 315, approachP) + 115, 1260, 0.22);

    // Yaşlı Avcı stepping out from misty pine woods on right with rifle
    if (t >= 53.05 && vanishP < 0.96) {
      const avciX = lerp(1030, 745, hunterEnter) + vanishP * 195;
      targetCtx.save();
      targetCtx.globalAlpha = 1 - vanishP;
      drawChar(targetCtx, CHARS.avci, {
        x: avciX,
        y: 1480,
        t,
        face: vanishP > 0.12 ? 0.45 : -0.65,
        flip: vanishP <= 0.12,
        pose: 'hold_rifle',
        emotion: 'stern',
        walkPhase: t < 55.8 || vanishP > 0.05 ? t * 8 : 0,
        walkAmp: t < 55.8 || vanishP > 0.05 ? 0.7 : 0,
        isTalking: avciTalking,
        talkAmp: talkInfo.amp,
        mouthEnabled: opts.mouthEnabled,
        darkSilhouette: false,
      });
      drawRifleProp(targetCtx, avciX - (vanishP > 0.12 ? -18 : 28), 1192, vanishP > 0.12 ? 0.55 : -0.52, 0.72);

      // Dramatic shadow crossing Avcı's upper face ("Avcının yüzü gölgeleniyor")
      if (t >= 73.4) {
        const shAmt = clamp((t - 73.4) / 1.4, 0, 1);
        const browShadow = targetCtx.createLinearGradient(avciX, 825, avciX, 980);
        browShadow.addColorStop(0, `rgba(4,6,12,${(0.86 * shAmt).toFixed(2)})`);
        browShadow.addColorStop(1, 'rgba(4,6,12,0)');
        targetCtx.fillStyle = browShadow;
        targetCtx.beginPath();
        targetCtx.arc(avciX, 920, 88, 0, Math.PI * 2);
        targetCtx.fill();
      }
      targetCtx.restore();

      // Cold mist exhale breath at 61.35..63.1
      if (t >= 61.35 && t < 63.15) {
        drawColdBreathMist(targetCtx, avciX - 38, 978, (t - 61.35) / 1.8);
      }
    }

    // Thick rolling white mountain fog engulfing forest edge when Avcı disappears
    const fogOp = 0.18 + vanishP * 0.72;
    const whiteMist = targetCtx.createLinearGradient(0, 860, 0, 1780);
    whiteMist.addColorStop(0, `rgba(180,204,228,${(fogOp * 0.4).toFixed(2)})`);
    whiteMist.addColorStop(0.55, `rgba(205,224,244,${fogOp.toFixed(2)})`);
    whiteMist.addColorStop(1, `rgba(155,180,208,${(fogOp * 0.7).toFixed(2)})`);
    targetCtx.fillStyle = whiteMist;
    targetCtx.fillRect(-100, 860, LOGICAL_W + 200, 940);
  } else if (shot.id === 'b4_s06') {
    // 10. Gün: Kerem enters ruined house -> reaches right into Ahmet's coat pocket -> pulls out & unfolds aged black-ink torn note!
    const enterP = easeOutCubic(clamp((t - 91.95) / 2.8, 0, 1));
    const reachingPocket = t >= 95.35 && t < 98.0;
    const pullingOut = t >= 98.0;
    const kx = pullingOut ? 505 : reachingPocket ? lerp(445, 505, clamp((t - 95.35) / 1.1, 0, 1)) : lerp(140, 445, enterP);

    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: kx,
      y: 1475,
      t,
      face: 0.7,
      pose: reachingPocket ? 'reach_pocket' : pullingOut ? 'hold_paper' : 'hold_axe',
      emotion: pullingOut ? 'shocked' : 'worried',
      walkPhase: enterP < 0.95 ? t * 8 : 0,
      walkAmp: enterP < 0.95 ? 0.65 : 0,
      lean: reachingPocket ? 0.12 : 0.03,
    });
    if (!reachingPocket && !pullingOut) {
      drawAxeProp(targetCtx, kx + 115, 1260, 0.25);
    }

    if (reachingPocket) {
      // Slightly lifted pocket flap as Kerem's fingers slide inside Ahmet's coat pocket
      const poke = easeOutCubic(clamp((t - 95.4) / 0.8, 0, 1));
      drawPanelRect(targetCtx, 678, 875 - poke * 6, 58, 16, '#2A313E', 2.5);
      if (t >= 97.1) {
        targetCtx.fillStyle = '#C8B282';
        targetCtx.strokeStyle = '#1B1611';
        targetCtx.lineWidth = 2;
        targetCtx.fillRect(690, 862, 26, 22);
        targetCtx.strokeRect(690, 862, 26, 22);
      }
    } else if (t >= 98.0 && t < 98.7) {
      // Torn paper scrap clutched in Kerem's hand being drawn up out of pocket
      const pull = easeOutCubic(clamp((t - 98.0) / 0.7, 0, 1));
      targetCtx.save();
      targetCtx.translate(lerp(694, 560, pull), lerp(875, 1020, pull));
      targetCtx.rotate(lerp(0.18, -0.08, pull));
      drawPanelRect(targetCtx, -36, -24, 72, 48, '#C8B282', 2.5, '#1B1611');
      targetCtx.restore();
    }

    if (t >= 98.5) {
      drawAhmetNoteCard(targetCtx, t >= 101.95, t, clamp((t - 98.5) / 0.65, 0, 1));
    }
  } else if (shot.id === 'b4_s07') {
    // Akşamüstü return: slam iron door bolt ("sürgülüyor") -> drop straight onto bed WITH boots on -> hours pass
    if (t < 106.25) {
      targetCtx.fillStyle = 'rgba(20,12,24,0.48)';
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);

      const boltP = easeOutCubic(clamp((t - (shot.boltSlideAt ?? 105.18)) / 0.55, 0, 1));
      const boltX = lerp(630, 560, boltP);
      drawPanelRect(targetCtx, 535, 948, 38, 44, '#363C4A', 3);
      drawPanelRect(targetCtx, boltX, 959, 128, 22, '#78849C', 3);
      drawPanelRect(targetCtx, boltX + 94, 944, 18, 52, '#5C6578', 3);

      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: 420,
        y: 1470,
        t,
        face: 0.72,
        pose: 'hand_over',
        emotion: 'tired',
        lean: 0.1,
      });
    } else {
      const nightPass = clamp((t - 111.7) / 1.5, 0, 1);
      targetCtx.fillStyle = `rgba(3,5,14,${(0.42 + nightPass * 0.35).toFixed(2)})`;
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);

      const moonX = lerp(695, 860, nightPass);
      const moonGlow = targetCtx.createRadialGradient(moonX, 555, 6, moonX, 555, 130);
      moonGlow.addColorStop(0, 'rgba(195,222,255,0.46)');
      moonGlow.addColorStop(1, 'rgba(195,222,255,0)');
      targetCtx.fillStyle = moonGlow;
      targetCtx.fillRect(675, 470, 210, 245);

      drawSleepingKeremWithBoots(targetCtx, t, KEREM_BROWN_JACKET);
    }
  } else if (shot.id === 'b4_s08') {
    // 11. Gece: Sleeping -> CUT OUTSIDE to fierce Anatolian Kangals barking -> Kerem snaps eyes open & bolts upright -> CUT OUTSIDE as Kangals freeze dead silent!
    const outdoorBarking = t >= 114.6 && t < 118.5;
    const outdoorFrozen = t >= 124.2;

    if (outdoorBarking || outdoorFrozen) {
      const barking = outdoorBarking;
      drawSnow(targetCtx, t, 85, true);

      // Fresh dark footprints approaching pine treeline on right when silent dread falls
      if (outdoorFrozen) {
        targetCtx.fillStyle = 'rgba(4,6,12,0.72)';
        for (const [fx, fy] of [
          [940, 1335], [895, 1352], [855, 1372], [815, 1392],
        ]) {
          targetCtx.beginPath();
          targetCtx.ellipse(fx, fy, 13, 6, -0.35, 0, Math.PI * 2);
          targetCtx.fill();
        }
        // Faint menacing dark mist creeping from treeline
        const edgeShadow = targetCtx.createLinearGradient(820, 920, 1140, 1520);
        edgeShadow.addColorStop(0, 'rgba(2,4,10,0)');
        edgeShadow.addColorStop(1, 'rgba(2,4,10,0.78)');
        targetCtx.fillStyle = edgeShadow;
        targetCtx.fillRect(720, 820, 440, 740);
      }

      drawKangalDog(targetCtx, 395, 1435, t, barking, 1.15, false);
      drawKangalDog(targetCtx, 710, 1455, t + 0.22, barking, 1.02, false);
    } else {
      targetCtx.fillStyle = 'rgba(2,4,12,0.52)';
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
      const eyesOpenAmt = t >= 118.55 ? 1 : 0;
      const sitUpAmt = clamp((t - 120.5) / 0.65, 0, 1);
      drawSleepingKerem(targetCtx, t, eyesOpenAmt, sitUpAmt, 0, 0, KEREM_BROWN_JACKET);
      if (t >= 120.6 && t < 124.2) {
        drawColdBreathMist(targetCtx, 428, 1085, ((t - 120.6) * 1.4) % 1);
      }
    }
  } else if (shot.id === 'b4_s09' || shot.id === 'b4_s10') {
    // True zero-angle window peek: Kerem flush against left jamb of exact small 4-pane cobwebbed window (688, 464, 239, 307),
    // looking straight along his cabin's exterior wall onto his locked front door, footprints, & knocking Avcı with proportioned rifle!
    const avciTalking = inRanges(t, shot.avciTalkRanges) && talkInfo.active;
    const isChoiceShot = shot.id === 'b4_s10';
    const creepP = isChoiceShot ? 1 : easeOutCubic(clamp((t - 126.8) / 3.6, 0, 1));
    const atWindow = isChoiceShot || t >= 130.4;
    const knockBeat = activeKnockAge(t, shot) >= 0 || isChoiceShot || t >= 131.2;

    const wx = 688;
    const wy = 464;
    const ww = 239;
    const wh = 307;

    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.rect(wx, wy, ww, wh);
    targetCtx.clip();

    const nightOutside = targetCtx.createLinearGradient(0, wy, 0, wy + 195);
    nightOutside.addColorStop(0, '#040812');
    nightOutside.addColorStop(1, '#142038');
    targetCtx.fillStyle = nightOutside;
    targetCtx.fillRect(wx, wy, ww, wh);
    drawPineTree(targetCtx, wx + 22, wy + 196, 114, '#08101C');
    drawPineTree(targetCtx, wx + 74, wy + 194, 92, '#0B1624');

    const snowYard = targetCtx.createLinearGradient(0, wy + 192, 0, wy + wh);
    snowYard.addColorStop(0, '#6B82A1');
    snowYard.addColorStop(1, '#8FA6C4');
    targetCtx.fillStyle = snowYard;
    targetCtx.fillRect(wx, wy + 192, ww, wh - 192);

    // Zero-angle footprints coming diagonally through the snow right up to Kerem's front cabin door!
    for (const [fx, fy] of [
      [wx + 20, wy + 286],
      [wx + 38, wy + 273],
      [wx + 56, wy + 262],
      [wx + 74, wy + 250],
      [wx + 94, wy + 238],
      [wx + 114, wy + 228],
    ]) {
      targetCtx.fillStyle = 'rgba(10,16,30,0.74)';
      targetCtx.beginPath();
      targetCtx.ellipse(fx, fy, 7.5, 3.6, -0.35, 0, Math.PI * 2);
      targetCtx.fill();
    }

    // Angled cabin exterior timber wall & front entrance porch door seen directly from Kerem's window!
    drawPanelRect(targetCtx, wx + 144, wy + 40, 102, 256, '#261A14', 3);
    drawPanelRect(targetCtx, wx + 156, wy + 82, 66, 180, '#19110D', 3);
    targetCtx.fillStyle = '#B8CBE0';
    targetCtx.beginPath();
    targetCtx.moveTo(wx + 136, wy + 40);
    targetCtx.lineTo(wx + 246, wy + 28);
    targetCtx.lineTo(wx + 246, wy + 48);
    targetCtx.lineTo(wx + 136, wy + 54);
    targetCtx.closePath();
    targetCtx.fill();

    // Panicked Yaşlı Avcı knocking hurriedly at the door, carrying a properly scaled compact hunting rifle!
    if (isChoiceShot || t >= 130.5) {
      drawChar(targetCtx, CHARS.avci, {
        x: wx + 124,
        y: wy + 262,
        t,
        face: 0.45,
        pose: knockBeat ? 'knock_door' : 'hold_rifle',
        emotion: 'terrified',
        isTalking: avciTalking,
        talkAmp: talkInfo.amp,
        mouthEnabled: opts.mouthEnabled,
        customScale: 0.41,
        lean: knockBeat ? 0.12 : 0.04,
      });
      // Proportionally scaled hunting rifle held naturally in Avcı's left hand/arm (0.25 scale -> ~66px vs 205px body!)
      drawRifleProp(targetCtx, wx + 106, wy + 162, -0.78, 0.25);
      if (avciTalking || knockBeat) {
        drawColdBreathMist(targetCtx, wx + 134, wy + 102, ((t * 1.1) % 1));
      }
    }

    drawSnow(targetCtx, t, 45, true);
    drawWindowFrost(targetCtx, wx, wy, ww, wh);
    targetCtx.restore();

    targetCtx.strokeStyle = '#2B1E17';
    targetCtx.lineWidth = 10;
    targetCtx.beginPath();
    targetCtx.moveTo(807, 464);
    targetCtx.lineTo(807, 771);
    targetCtx.moveTo(688, 618);
    targetCtx.lineTo(927, 618);
    targetCtx.stroke();

    // Kerem inside the dark cabin leaning his cheek & shoulder flush beside the left window jamb looking straight out at the door!
    const kx = atWindow ? 566 : lerp(340, 566, creepP);
    const ky = atWindow ? 1134 : lerp(1445, 1134, creepP);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: kx,
      y: ky,
      t,
      face: 0.94,
      pose: isChoiceShot || t >= 137.0 ? 'hold_axe' : 'idle',
      emotion: 'terrified',
      darkSilhouette: !atWindow,
      walkPhase: !atWindow ? t * 7 : 0,
      walkAmp: !atWindow ? 0.55 : 0,
      lean: atWindow ? 0.08 : 0,
    });
    if (isChoiceShot || t >= 137.0) {
      drawAxeProp(targetCtx, kx + 105, ky - 205, 0.36);
    }
  } else if (shot.id === 'b5_s01') {
    // 0.00–1.55: Tight dramatic close-up on Kerem's terrified face -> 1.55–3.05: Ominous stone village hall -> 3.05–4.72: Aged handwritten 40-year ledger -> 4.72–5.58: Rewind!
    if (t < 1.55) {
      drawPanelRect(targetCtx, 428, 852, 112, 403, '#2D1E16', 3.5);
      drawPanelRect(targetCtx, 540, 852, 112, 403, '#332319', 3.5);
      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: 540,
        y: 1475,
        t,
        face: 0.25,
        pose: 'hold_axe',
        emotion: 'terrified',
        customScale: 1.05,
      });
      drawColdBreathMist(targetCtx, 558, 922, (t * 0.9) % 1);
      drawSnow(targetCtx, t, 95, true);
    } else if (t < 3.05) {
      drawPanelRect(targetCtx, 428, 852, 112, 403, '#2D1E16', 3.5);
      drawPanelRect(targetCtx, 540, 852, 112, 403, '#332319', 3.5);
      const kx = lerp(310, 445, clamp((t - 1.55) / 1.5, 0, 1));
      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: kx,
        y: 1475,
        t,
        face: 0.45,
        pose: 'hold_axe',
        emotion: 'worried',
        walkPhase: t * 9,
        walkAmp: 0.8,
        customScale: 0.9,
      });
      drawAxeProp(targetCtx, kx + 98, 1280, 0.25);
      drawSnow(targetCtx, t, 85, false);
    } else {
      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: 345,
        y: 1510,
        t,
        face: 0.68,
        pose: 'hold_paper',
        emotion: 'terrified',
        customScale: 1.15,
      });
      drawEp5LedgerCloseUp(targetCtx, true, t, clamp((t - 3.05) / 0.5, 0, 1));
    }

    if (shot.rewindAt !== undefined && t >= shot.rewindAt) {
      const rwP = clamp((t - shot.rewindAt) / (shot.end - shot.rewindAt), 0, 1);
      drawEp5RewindOverlay(targetCtx, rwP, t);
    }
  } else if (shot.id === 'b5_s02') {
    // 11. Gece (Siz B dediniz): Pitch-dark cabin, shadow behind frosted cobwebbed window, Kerem bracing wall gripping axe two-handed & holding breath!
    const wx = 688;
    const wy = 464;
    const ww = 239;
    const wh = 307;
    drawWindowSilhouetteOutside(targetCtx, wx, wy, ww, wh, t, 0.95);

    // Pitch dark cabin ambient
    targetCtx.fillStyle = 'rgba(2,4,10,0.64)';
    targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);

    // Kerem in Ep 4 dark brown jacket braced against dark wood wall clutching axe with both hands & holding breath
    const gripping = t >= 9.8;
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 415,
      y: 1475,
      t,
      face: 0.72,
      pose: gripping ? 'hold_axe_two' : 'idle',
      emotion: 'terrified',
      darkSilhouette: t < 9.5,
      lean: -0.05,
    });
    if (gripping) {
      drawAxeProp(targetCtx, 465, 1135, -0.45);
    }
    if (t >= 13.15 && t < 15.0) {
      drawColdBreathMist(targetCtx, 452, 950, (t - 13.15) / 1.85);
    }
  } else if (shot.id === 'b5_s03') {
    // Voice cuts at 21.65s -> 22.55–24.30: Close-up on locked cabin front door -> 24.30–27.30: Window look-out like Ep 4, NOBODY outside, footprints stepping slowly away!
    if (t < 22.55) {
      const stopped = t >= 21.65;
      drawWindowSilhouetteOutside(targetCtx, 688, 464, 239, 307, t, stopped ? 0.55 : 1.0);
      targetCtx.fillStyle = 'rgba(2,4,10,0.68)';
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: 415,
        y: 1475,
        t,
        face: 0.85,
        pose: 'hold_axe_two',
        emotion: 'terrified',
      });
      drawAxeProp(targetCtx, 465, 1135, -0.45);
    } else if (t < 24.3) {
      // Close-up directly onto the locked cabin front door & iron bolt as heavy receding steps echo outside
      drawPanelRect(targetCtx, 535, 948, 38, 44, '#363C4A', 3);
      drawPanelRect(targetCtx, 560, 959, 128, 22, '#78849C', 3);
      targetCtx.fillStyle = 'rgba(2,4,10,0.45)';
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
      // Subtle acoustic tremor pulse around door planks
      const pulse = Math.abs(Math.sin((t - 22.55) * 6.5));
      targetCtx.strokeStyle = `rgba(180,210,245,${(0.18 * pulse).toFixed(2)})`;
      targetCtx.lineWidth = 4;
      targetCtx.strokeRect(388, 575, 244, 870);
    } else {
      // Exact Episode 4 b4_s09 zero-angle cobwebbed window peek: nobody at the door, footprints appearing step-by-step walking away!
      const wx = 688;
      const wy = 464;
      const ww = 239;
      const wh = 307;

      targetCtx.save();
      targetCtx.beginPath();
      targetCtx.rect(wx, wy, ww, wh);
      targetCtx.clip();

      const nightOutside = targetCtx.createLinearGradient(0, wy, 0, wy + 195);
      nightOutside.addColorStop(0, '#040812');
      nightOutside.addColorStop(1, '#142038');
      targetCtx.fillStyle = nightOutside;
      targetCtx.fillRect(wx, wy, ww, wh);
      drawPineTree(targetCtx, wx + 22, wy + 196, 114, '#08101C');
      drawPineTree(targetCtx, wx + 74, wy + 194, 92, '#0B1624');

      const snowYard = targetCtx.createLinearGradient(0, wy + 192, 0, wy + wh);
      snowYard.addColorStop(0, '#6B82A1');
      snowYard.addColorStop(1, '#8FA6C4');
      targetCtx.fillStyle = snowYard;
      targetCtx.fillRect(wx, wy + 192, ww, wh - 192);

      // Cabin exterior angled door (EMPTY — nobody standing there!)
      drawPanelRect(targetCtx, wx + 144, wy + 40, 102, 256, '#261A14', 3);
      drawPanelRect(targetCtx, wx + 156, wy + 82, 66, 180, '#19110D', 3);
      targetCtx.fillStyle = '#B8CBE0';
      targetCtx.beginPath();
      targetCtx.moveTo(wx + 136, wy + 40);
      targetCtx.lineTo(wx + 246, wy + 28);
      targetCtx.lineTo(wx + 246, wy + 48);
      targetCtx.lineTo(wx + 136, wy + 54);
      targetCtx.closePath();
      targetCtx.fill();

      // Footprints appearing step-by-step moving AWAY from the empty door toward the dark trees!
      const stepProg = clamp((t - 24.35) / 2.65, 0, 1);
      const trail: Array<[number, number]> = [
        [wx + 124, wy + 224],
        [wx + 104, wy + 236],
        [wx + 84, wy + 248],
        [wx + 64, wy + 260],
        [wx + 44, wy + 274],
        [wx + 22, wy + 288],
      ];
      trail.forEach(([fx, fy], idx) => {
        const appearAt = idx / trail.length;
        if (stepProg >= appearAt) {
          const alpha = clamp((stepProg - appearAt) * 4.5, 0, 0.85);
          targetCtx.fillStyle = `rgba(8,14,26,${alpha.toFixed(2)})`;
          targetCtx.beginPath();
          targetCtx.ellipse(fx, fy, 8, 3.8, -0.35, 0, Math.PI * 2);
          targetCtx.fill();
        }
      });

      drawSnow(targetCtx, t, 45, true);
      drawWindowFrost(targetCtx, wx, wy, ww, wh);
      targetCtx.restore();

      targetCtx.strokeStyle = '#2B1E17';
      targetCtx.lineWidth = 10;
      targetCtx.beginPath();
      targetCtx.moveTo(807, 464);
      targetCtx.lineTo(807, 771);
      targetCtx.moveTo(688, 618);
      targetCtx.lineTo(927, 618);
      targetCtx.stroke();

      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: 566,
        y: 1134,
        t,
        face: 0.94,
        pose: 'hold_axe',
        emotion: 'terrified',
        lean: 0.08,
      });
      drawAxeProp(targetCtx, 671, 929, 0.36);
    }
  } else if (shot.id === 'b5_s04') {
    // 27.3–30.8: Sunrise washes cabin window -> 30.8–34.2: Day 12 eyes open & rises -> 34.2–36.2: Slides bolt & opens cabin door!
    if (t < 30.8) {
      const dawnP = easeOutCubic(clamp((t - 27.5) / 2.6, 0, 1));
      const sunBeam = targetCtx.createLinearGradient(880, 480, 180, 1500);
      sunBeam.addColorStop(0, `rgba(255,222,155,${(0.6 * dawnP).toFixed(2)})`);
      sunBeam.addColorStop(1, 'rgba(255,195,120,0)');
      targetCtx.fillStyle = sunBeam;
      targetCtx.fillRect(-100, 320, LOGICAL_W + 200, 1400);
      drawGasLamp(targetCtx, 825, 1215, false, t);
      drawWalkieTalkie(targetCtx, 665, 1200, -0.04, false);
    } else if (t < 34.2) {
      const eyesOpenAmt = t >= 31.35 ? 1 : 0;
      const sitUpAmt = clamp((t - 32.85) / 0.85, 0, 1);
      const standAmt = clamp((t - 33.7) / 0.5, 0, 1);
      drawSleepingKerem(targetCtx, t, eyesOpenAmt, sitUpAmt, standAmt, 0, KEREM_BROWN_JACKET);
    } else {
      const openP = easeOutCubic(clamp((t - 34.85) / 1.2, 0, 1));
      const boltLockedP = 1 - easeOutCubic(clamp((t - 34.35) / 0.45, 0, 1));
      drawCabinInteriorSwingingDoor(targetCtx, openP, boltLockedP, '#A9C0DA');

      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: lerp(340, 395, openP),
        y: 1475,
        t,
        face: 0.72,
        pose: 'hand_over',
        emotion: 'worried',
        lean: 0.08,
      });
    }
  } else if (shot.id === 'b5_s05') {
    // 36.2–39.35: Tight close-up of Kerem's shocked face in front of the open cabin door ("donup kalıyor") ->
    // 39.35–48.50: Small 2-step wooden stairs touching the snow with bare footprints (Kerem removed!)
    if (t < 39.35) {
      // Cold snowy daylight yard + dark cabin doorway behind Kerem
      const sky = targetCtx.createLinearGradient(0, 0, 0, 860);
      sky.addColorStop(0, '#4E698A');
      sky.addColorStop(1, '#9EB7D3');
      targetCtx.fillStyle = sky;
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, 960);
      drawPineTree(targetCtx, 920, 950, 320, '#101C2B');
      drawPineTree(targetCtx, 805, 960, 260, '#162538');
      targetCtx.fillStyle = '#B9CDE2';
      targetCtx.fillRect(-100, 920, LOGICAL_W + 200, 1100);

      // Cabin exterior timber wall + open dark cabin doorway centered right behind Kerem
      drawPanelRect(targetCtx, -80, 180, 740, 1400, '#291C15', 4);
      for (let wy = 240; wy < 1520; wy += 68) {
        targetCtx.strokeStyle = 'rgba(7,4,3,0.45)';
        targetCtx.lineWidth = 3;
        targetCtx.beginPath();
        targetCtx.moveTo(-80, wy);
        targetCtx.lineTo(660, wy);
        targetCtx.stroke();
      }
      drawPanelRect(targetCtx, 250, 380, 360, 1180, '#1A110C', 4);
      drawPanelRect(targetCtx, 275, 408, 310, 1152, '#070A12', 3);

      // Kerem's shocked close-up face right in front of the open cabin doorway
      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: 540,
        y: 1485,
        t,
        face: 0.22,
        pose: 'freeze_door',
        emotion: 'shocked',
        headTilt: 0.08,
        customScale: 1.05,
      });
      drawColdBreathMist(targetCtx, 558, 925, ((t - 36.2) * 0.9) % 1);
      drawSnow(targetCtx, t, 85, true);
    } else {
      drawPorchBareFootprintsOTS(targetCtx, t);
    }
  } else if (shot.id === 'b5_s06') {
    // Tracking bare footprints across plateau -> arriving right at double wooden door of stone village hall
    if (t < 51.3) {
      const walkP = clamp((t - 48.5) / 2.8, 0, 1);
      for (let i = 0; i < 9; i++) {
        const fx = 280 + i * 74;
        const fy = 1488 + (i % 2 === 0 ? -12 : 12);
        drawBareFootprintMark(targetCtx, fx, fy, 1.0, 0.12);
      }
      const kx = lerp(165, 595, walkP);
      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: kx,
        y: 1495,
        t,
        face: 0.6,
        pose: 'hold_axe',
        emotion: 'stern',
        walkPhase: t * 10.5,
        walkAmp: 0.85,
        lean: 0.06,
      });
      drawAxeProp(targetCtx, kx + 112, 1275, 0.25);
      drawSnow(targetCtx, t, 95, false);
    } else {
      drawPanelRect(targetCtx, 428, 852, 112, 403, '#2D1E16', 3.5);
      drawPanelRect(targetCtx, 540, 852, 112, 403, '#332319', 3.5);
      for (const [fx, fy] of [
        [455, 1460], [492, 1410], [472, 1365], [512, 1320], [500, 1272],
      ]) {
        drawBareFootprintMark(targetCtx, fx, fy, 0.86, -0.3);
      }
      const walkEnd = easeOutCubic(clamp((t - 51.3) / 2.6, 0, 1));
      const kx = lerp(225, 420, walkEnd);
      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: kx,
        y: 1495,
        t,
        face: 0.55,
        pose: 'hold_axe',
        emotion: 'worried',
        walkPhase: walkEnd < 0.9 ? t * 8 : 0,
        walkAmp: walkEnd < 0.9 ? 0.65 : 0,
      });
      drawAxeProp(targetCtx, kx + 112, 1275, 0.25);
    }
  } else if (shot.id === 'b5_s07') {
    // 13. Gün: Kerem grabs door handle, swings heavy double wooden doors inward into dark interior, and walks straight inside!
    const openP = easeOutCubic(clamp((t - 58.0) / 2.2, 0, 1));
    const enterP = easeOutCubic(clamp((t - 59.4) / 2.8, 0, 1));

    // Pitch-dark stone interior revealed behind swinging doors
    drawPanelRect(targetCtx, 428, 852, 224, 403, '#06080E', 3);

    // Perspective-foreshortened double leaves swinging open inward WITH handles attached
    const leftScale = lerp(1.0, 0.2, openP);
    targetCtx.save();
    targetCtx.translate(428, 0);
    targetCtx.scale(leftScale, 1);
    drawPanelRect(targetCtx, 0, 852, 112, 403, '#2D1E16', 3.5);
    drawPanelRect(targetCtx, 82, 1038, 16, 36, '#7A6844', 2);
    targetCtx.restore();

    targetCtx.save();
    targetCtx.translate(652, 0);
    targetCtx.scale(leftScale, 1);
    drawPanelRect(targetCtx, -112, 852, 112, 403, '#332319', 3.5);
    drawPanelRect(targetCtx, -98, 1038, 16, 36, '#7A6844', 2);
    targetCtx.restore();

    const kx = lerp(420, 540, enterP);
    const ky = lerp(1490, 1275, enterP);
    const kScale = lerp(0.98, 0.72, enterP);
    targetCtx.save();
    targetCtx.globalAlpha = lerp(1.0, 0.18, clamp((enterP - 0.55) / 0.45, 0, 1));
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: kx,
      y: ky,
      t,
      face: 0.35,
      pose: openP < 0.7 ? 'hand_over' : 'hold_axe',
      emotion: 'worried',
      walkPhase: enterP > 0.05 ? t * 8.5 : 0,
      walkAmp: enterP > 0.05 ? 0.7 : 0,
      lean: 0.12,
      customScale: kScale,
    });
    if (openP >= 0.7) {
      drawAxeProp(targetCtx, kx + 82 * kScale, ky - 180 * kScale, 0.22);
    }
    targetCtx.restore();
  } else if (shot.id === 'b5_s08') {
    // Stone Main Hall: mold-darkened stone walls, overturned benches, snow piles under shattered windows, Kerem's cold breath mist
    const stepP = clamp((t - 62.3) / 8.5, 0, 1);
    const kx = lerp(225, 485, stepP);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: kx,
      y: 1495,
      t,
      face: 0.68,
      pose: 'hold_axe',
      emotion: 'worried',
      walkPhase: t * 6.5,
      walkAmp: 0.5,
    });
    drawAxeProp(targetCtx, kx + 112, 1275, 0.25);
    if (t >= 62.6 && t < 67.8) {
      drawColdBreathMist(targetCtx, kx + 52, 952, ((t - 62.6) * 0.95) % 1);
    }
  } else if (shot.id === 'b5_s09') {
    // 71.4–73.9: Long stone corridor -> 73.9–75.4: Peering into dusty empty first room ("İlk oda bomboş")
    if (t < 73.9) {
      drawPanelRect(targetCtx, 430, 590, 220, 670, '#2B1E17', 4);
      const walkP = clamp((t - 71.4) / 2.5, 0, 1);
      const kx = lerp(335, 455, walkP);
      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: kx,
        y: 1485,
        t,
        face: 0.45,
        pose: 'hold_axe',
        emotion: 'worried',
        walkPhase: t * 9,
        walkAmp: 0.7,
        customScale: lerp(1.0, 0.86, walkP),
      });
    } else {
      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: 235,
        y: 1525,
        t,
        face: 0.78,
        pose: 'hold_axe',
        emotion: 'worried',
      });
      drawAxeProp(targetCtx, 345, 1300, 0.28);
    }
  } else if (shot.id === 'b5_s10') {
    // Second room (Archive): kneeling beside rusty metal filing cabinet, pulling open drawer with hand, lifting out 40-year dusty ledger & holding it!
    const drawerOpen = easeOutCubic(clamp((t - 75.55) / 1.65, 0, 1));
    const pullBook = easeOutCubic(clamp((t - 77.25) / 1.85, 0, 1));
    const holdingBook = t >= 79.05;

    // Animated sliding rusty metal drawer extending out of the toppled cabinet!
    const drX = lerp(520, 660, drawerOpen);
    const drY = 1365;
    drawPanelRect(targetCtx, drX, drY, 175, 92, '#2B2D32', 3.5);
    drawPanelRect(targetCtx, drX + 162, drY + 34, 18, 24, '#7E7265', 2);

    // Extremely old leather ledger sitting inside metal drawer until Kerem pulls it out into his hands!
    if (!holdingBook) {
      const bx = lerp(drX + 75, 475, pullBook);
      const by = lerp(drY + 26, 1235, pullBook);
      drawOldLedgerProp(targetCtx, bx, by, lerp(0.18, -0.08, pullBook), 1.0);
    }

    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: lerp(290, 410, clamp((t - 75.4) / 2.2, 0, 1)),
      y: lerp(1485, 1570, clamp((t - 75.4) / 2.2, 0, 1)),
      t,
      face: 0.78,
      pose: holdingBook ? 'hold_paper' : 'reach_pocket',
      emotion: 'shocked',
      lean: holdingBook ? 0.08 : 0.24,
    });

    // When held, visibly render the old leather ledger right in Kerem's hands (never empty-handed!)
    if (holdingBook) {
      drawOldLedgerProp(targetCtx, 495, 1215, -0.1, 1.12);
    }
  } else if (shot.id === 'b5_s11') {
    // Close-up on open 40-year yellowed tattered handwritten ledger pages ("14. Gece" -> "Ahmet — 14. Gece"!)
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 340,
      y: 1520,
      t,
      face: 0.65,
      pose: 'hold_paper',
      emotion: 'terrified',
      customScale: 1.15,
    });
    drawEp5LedgerCloseUp(targetCtx, t >= 89.6, t, 1.0);
  } else if (shot.id === 'b5_s12') {
    // 92.6–97.45: Wide-open corridor door violently slams shut by itself (Kerem holding ledger + axe!) ->
    // 97.45–103.35: Empty wooden stairs & overhead ceiling joists shaking dust as pounding footsteps echo above (NO shadow!) ->
    // 103.35–105.65: Tucks ledger -> smashes glass panes -> grips sill, puts 1st leg over, then 2nd leg out window ->
    // 105.65–107.90: Drops into snowbank outside, crouches in deep snow crater leaving print, stands & walks briskly away leaving footprints ->
    // 107.90–109.10: Second return scene across snowy plateau toward watch cabin leaving clear footprints!
    if (t < 97.45) {
      // Door starts wide open, then slams shut violently at 93.6–93.82!
      const slamP = t < 93.6 ? 0 : easeOutCubic(clamp((t - 93.6) / 0.22, 0, 1));
      const leafW = lerp(24, 220, slamP);
      drawPanelRect(targetCtx, 430, 590, leafW, 670, '#2B1E17', 4);
      if (slamP > 0.85) {
        drawPanelRect(targetCtx, 616, 910, 26, 48, '#555E70', 2);
      }
      if (t >= 93.75 && t < 95.3) {
        const dp = (t - 93.75) / 1.55;
        targetCtx.fillStyle = `rgba(170,185,205,${((1 - dp) * 0.42).toFixed(2)})`;
        for (let d = 0; d < 9; d++) {
          const dx = 420 + (d / 8) * 240;
          const dy = 1235 - dp * 55 + Math.sin(d * 2.3) * 18;
          targetCtx.beginPath();
          targetCtx.arc(dx, dy, 16 + dp * 38, 0, Math.PI * 2);
          targetCtx.fill();
        }
      }

      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: 410,
        y: 1495,
        t,
        face: 0.18,
        pose: 'hold_paper',
        emotion: 'terrified',
        customScale: 0.92,
      });
      drawOldLedgerProp(targetCtx, 456, 1178, 0.14, 0.92);
    } else if (t < 103.35) {
      // EMPTY stairs & wooden ceiling joists above — NO shadow/figure! Dust sifts down from ceiling on every heavy overhead thud!
      for (const stepT of [97.72, 98.58, 99.45, 100.35, 101.25]) {
        const dt = t - stepT;
        if (dt >= 0 && dt < 0.72) {
          const fall = dt / 0.72;
          const alpha = (1 - fall) * 0.48;
          targetCtx.fillStyle = `rgba(185,195,210,${alpha.toFixed(2)})`;
          for (let pIdx = 0; pIdx < 12; pIdx++) {
            const px = 220 + ((pIdx * 83 + stepT * 90) % 680);
            const py = 260 + fall * (420 + (pIdx % 4) * 90);
            targetCtx.beginPath();
            targetCtx.arc(px, py, 2.5 + (pIdx % 3), 0, Math.PI * 2);
            targetCtx.fill();
          }
          targetCtx.fillStyle = `rgba(165,178,195,${((1 - fall) * 0.25).toFixed(2)})`;
          targetCtx.beginPath();
          targetCtx.ellipse(540 + Math.sin(stepT * 7) * 140, 290 + fall * 45, 52 + fall * 55, 14 + fall * 16, 0, 0, Math.PI * 2);
          targetCtx.fill();
        }
      }
    } else if (t < 105.65) {
      // Live cracked window panes that SHATTER violently at 103.85s!
      if (t < 103.88) {
        targetCtx.fillStyle = 'rgba(182,216,245,0.44)';
        targetCtx.fillRect(673, 558, 249, 504);
        targetCtx.strokeStyle = '#2B323E';
        targetCtx.lineWidth = 8;
        targetCtx.beginPath();
        targetCtx.moveTo(797, 558);
        targetCtx.lineTo(797, 1062);
        targetCtx.moveTo(673, 810);
        targetCtx.lineTo(922, 810);
        targetCtx.stroke();
        // Spiderweb cracks starting on pane
        targetCtx.strokeStyle = 'rgba(235,248,255,0.82)';
        targetCtx.lineWidth = 2.5;
        targetCtx.beginPath();
        targetCtx.moveTo(735, 810);
        targetCtx.lineTo(682, 740);
        targetCtx.moveTo(735, 810);
        targetCtx.lineTo(785, 760);
        targetCtx.moveTo(735, 810);
        targetCtx.lineTo(715, 905);
        targetCtx.stroke();
      } else {
        // Shattering glass fragments & snapped muntin pieces flying outward
        const gp = clamp((t - 103.85) / 1.05, 0, 1);
        if (gp < 1) {
          targetCtx.save();
          targetCtx.globalAlpha = 1 - gp * 0.85;
          for (let gIdx = 0; gIdx < 18; gIdx++) {
            const gx = 700 + (gIdx % 5) * 44 + gp * (110 + (gIdx % 3) * 45);
            const gy = 620 + ((gIdx * 57) % 360) + gp * gp * 380;
            targetCtx.save();
            targetCtx.translate(gx, gy);
            targetCtx.rotate(gp * (gIdx % 2 === 0 ? 3.5 : -3.5) + gIdx);
            targetCtx.fillStyle = 'rgba(218,240,255,0.86)';
            targetCtx.strokeStyle = 'rgba(35,55,78,0.65)';
            targetCtx.lineWidth = 1.5;
            targetCtx.beginPath();
            targetCtx.moveTo(-12, -8);
            targetCtx.lineTo(14, -4);
            targetCtx.lineTo(4, 14);
            targetCtx.closePath();
            targetCtx.fill();
            targetCtx.stroke();
            targetCtx.restore();
          }
          targetCtx.restore();
        }
      }

      if (t < 103.85) {
        // Tucking old ledger inside brown jacket & stepping onto bench to bash window glass!
        const prepP = easeOutCubic(clamp((t - 103.35) / 0.5, 0, 1));
        drawChar(targetCtx, KEREM_BROWN_JACKET, {
          x: lerp(475, 620, prepP),
          y: lerp(1465, 1345, prepP),
          t,
          face: 0.84,
          pose: 'reach_pocket',
          emotion: 'terrified',
          lean: lerp(0.05, 0.16, prepP),
        });
        drawOldLedgerProp(targetCtx, lerp(540, 628, prepP), lerp(1170, 1085, prepP), 0.14, lerp(0.95, 0.65, prepP));
      } else {
        // Sequential realistic climb out: grip sill -> 1st leg over -> 2nd leg over -> jump!
        const climbP = clamp((t - 103.85) / 1.8, 0, 1);
        drawKeremClimbingWindow(targetCtx, t, climbP, 770, 1062);
      }
    } else if (t < 107.65) {
      // Exterior stone wall & snowdrift: drop -> crouch into deep snowbank crater -> stand & walk briskly away leaving footprints!
      const landed = t >= 105.88;
      if (landed) {
        // Permanent disturbed snow crater & impact imprint under the broken window
        targetCtx.fillStyle = 'rgba(130,152,180,0.62)';
        targetCtx.beginPath();
        targetCtx.ellipse(315, 1472, 72, 22, 0.04, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.fillStyle = 'rgba(16,24,40,0.45)';
        targetCtx.beginPath();
        targetCtx.ellipse(298, 1474, 24, 10, 0.1, 0, Math.PI * 2);
        targetCtx.ellipse(336, 1470, 24, 10, -0.05, 0, Math.PI * 2);
        targetCtx.fill();
        drawBootFootprintMark(targetCtx, 362, 1456, 1.0, 0.9);
      }

      if (t < 106.85) {
        if (t < 105.92) {
          const dropP = clamp((t - 105.65) / 0.27, 0, 1);
          const kx = lerp(245, 315, dropP);
          const ky = lerp(975, 1472, dropP * dropP);
          drawKeremSnowLandingCrouch(targetCtx, kx, ky, t, lerp(0.4, 1.0, dropP));
        } else {
          const crouchAmt =
            t < 106.48 ? 1.0 : 1.0 - easeOutCubic(clamp((t - 106.48) / 0.37, 0, 1));
          drawKeremSnowLandingCrouch(targetCtx, 315, 1472, t, crouchAmt);
        }
        if (t >= 105.88 && t < 106.75) {
          const sp = (t - 105.88) / 0.87;
          targetCtx.fillStyle = `rgba(235,244,254,${((1 - sp) * 0.88).toFixed(2)})`;
          for (let sIdx = 0; sIdx < 14; sIdx++) {
            const ang = -Math.PI + (sIdx / 13) * Math.PI;
            const dist = 26 + sp * (110 + (sIdx % 3) * 32);
            targetCtx.beginPath();
            targetCtx.arc(315 + Math.cos(ang) * dist, 1465 + Math.sin(ang) * dist * 0.65, 11 - sp * 5, 0, Math.PI * 2);
            targetCtx.fill();
          }
        }
      } else {
        // Scene 1: Leaving the stone building at a measured brisk winter walk/jog with footprints behind every step!
        const leaveP = clamp((t - 106.85) / 0.8, 0, 1);
        const kx = lerp(315, 675, leaveP);
        const ky = lerp(1472, 1425, leaveP);
        for (const [fx, fy, th] of [
          [348, 1470, 0.08],
          [405, 1458, 0.28],
          [468, 1450, 0.48],
          [532, 1440, 0.68],
          [595, 1432, 0.86],
        ] as const) {
          if (leaveP >= th) {
            drawBootFootprintMark(targetCtx, fx, fy, 1.05, 1.45);
          }
        }
        drawChar(targetCtx, KEREM_BROWN_JACKET, {
          x: kx,
          y: ky,
          t,
          face: leaveP < 0.35 ? 0.35 : 0.78,
          pose: 'hold_axe',
          emotion: 'terrified',
          walkPhase: t * 9.5,
          walkAmp: 0.9,
          lean: 0.14,
          customScale: lerp(0.94, 0.88, leaveP),
        });
        drawAxeProp(targetCtx, kx + 86, ky - 188, 0.32);
      }
      drawSnow(targetCtx, t, 120, false);
    } else if (t < 108.55) {
      // Scene 2: Approaching his proportionally sized watch cabin across the snow plateau leaving boot footprints!
      const walkP = clamp((t - 107.65) / 0.9, 0, 1);
      const kx = lerp(225, 575, walkP);
      const ky = lerp(1555, 1275, walkP);
      const sc = lerp(0.72, 0.42, walkP);
      for (const [fx, fy, fsc, th] of [
        [185, 1585, 0.95, 0.02],
        [245, 1540, 0.88, 0.16],
        [305, 1495, 0.82, 0.32],
        [365, 1445, 0.76, 0.48],
        [425, 1398, 0.7, 0.64],
        [485, 1350, 0.64, 0.8],
      ] as const) {
        if (walkP >= th) {
          drawBootFootprintMark(targetCtx, fx, fy, fsc, 0.88);
        }
      }
      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: kx,
        y: ky,
        t,
        face: 0.72,
        pose: 'hold_axe',
        emotion: 'terrified',
        walkPhase: t * 9.5,
        walkAmp: 0.9,
        lean: 0.14,
        customScale: sc,
      });
      drawAxeProp(targetCtx, kx + 90 * sc, ky - 190 * sc, 0.34);
      drawSnow(targetCtx, t, 130, true);
    } else {
      // Scene 3: Close exterior porch shot ('kulube_veranda_giris') — climbs veranda steps, pushes cabin door open & steps inside!
      const climbP = easeOutCubic(clamp((t - 108.55) / 0.44, 0, 1));
      const openP = easeOutCubic(clamp((t - 108.96) / 0.34, 0, 1));
      const enterP = easeOutCubic(clamp((t - 109.12) / 0.33, 0, 1));

      // Animated wooden door leaf swinging open inward WITH handle attached to the door leaf!
      const doorScaleX = lerp(1.0, 0.13, openP);
      targetCtx.save();
      targetCtx.translate(328, 0);
      targetCtx.scale(doorScaleX, 1);
      drawPanelRect(targetCtx, 0, 640, 214, 634, '#2A1D15', 4);
      drawPanelRect(targetCtx, 22, 680, 170, 220, '#20150F', 3);
      drawPanelRect(targetCtx, 22, 935, 170, 285, '#20150F', 3);
      drawPanelRect(targetCtx, 172, 945, 24, 38, '#6A768C', 2.5);
      targetCtx.restore();

      // Snow footprints on bottom porch steps as Kerem climbs up
      if (climbP > 0.25) drawBootFootprintMark(targetCtx, 278, 1444, 0.92, 0.2);
      if (climbP > 0.55) drawBootFootprintMark(targetCtx, 315, 1392, 0.9, 0.15);

      const kx = openP > 0 ? lerp(375, 438, enterP) : lerp(255, 375, climbP);
      const ky = openP > 0 ? 1295 : lerp(1495, 1295, climbP);
      const sc = lerp(0.94, 0.84, enterP);
      targetCtx.save();
      if (enterP > 0.2) {
        targetCtx.globalAlpha = 1 - clamp((enterP - 0.55) / 0.45, 0, 1);
      }
      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: kx,
        y: ky,
        t,
        face: 0.72,
        pose: openP > 0.05 ? 'hand_over' : 'hold_axe',
        emotion: 'terrified',
        walkPhase: enterP > 0.02 || climbP < 0.98 ? t * 10 : 0,
        walkAmp: enterP > 0.02 || climbP < 0.98 ? 0.75 : 0,
        lean: 0.12,
        customScale: sc,
      });
      drawAxeProp(targetCtx, kx + 86 * sc, ky - 185 * sc, 0.3);
      targetCtx.restore();
      drawSnow(targetCtx, t, 110, false);
    }
  } else if (shot.id === 'b5_s13') {
    // 109.45–110.18: Inside cabin, door starts open -> Kerem pushes it shut -> 110.18–110.75: Snaps iron deadbolt -> 110.75–112.8: Drags table flush against door -> 112.8–116.4: Radio static
    if (t < 112.8) {
      const closeP = easeOutCubic(clamp((t - 109.52) / 0.44, 0, 1));
      const boltP = easeOutCubic(clamp((t - 110.18) / 0.42, 0, 1));
      const dragP = easeOutCubic(clamp((t - 110.75) / 1.55, 0, 1));

      // Door swings shut with its handle & sliding bolt attached cleanly to the door leaf!
      drawCabinInteriorSwingingDoor(targetCtx, 1 - closeP, boltP, '#9FB8D4');

      const tx = lerp(640, 355, dragP);
      drawPanelRect(targetCtx, tx, 1235, 315, 44, '#362418', 3.5);
      drawPanelRect(targetCtx, tx + 28, 1279, 32, 181, '#261911', 3);
      drawPanelRect(targetCtx, tx + 255, 1279, 32, 181, '#261911', 3);

      const kx = t < 110.75 ? lerp(485, 675, clamp((t - 109.52) / 1.0, 0, 1)) : lerp(675, 585, dragP);
      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: kx,
        y: 1475,
        t,
        face: -0.78,
        flip: true,
        pose: 'hand_over',
        emotion: 'terrified',
        lean: t < 110.1 ? 0.14 : 0.22,
        walkPhase: t >= 110.75 && dragP < 0.95 ? t * 9 : 0,
        walkAmp: t >= 110.75 && dragP < 0.95 ? 0.65 : 0,
      });
    } else {
      drawPanelRect(targetCtx, 355, 1235, 315, 44, '#362418', 3.5);
      drawPanelRect(targetCtx, 383, 1279, 32, 181, '#261911', 3);
      drawPanelRect(targetCtx, 610, 1279, 32, 181, '#261911', 3);
      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: 565,
        y: 1475,
        t,
        face: 0.45,
        pose: 'hold_radio',
        emotion: 'worried',
      });
      drawWalkieTalkie(targetCtx, 650, 960, -0.18, true);
      drawRadioWaves(targetCtx, 650, 945, t, true);
    }
  } else if (shot.id === 'b5_s14') {
    // 116.4–122.0: Dusk falls over main cabin room -> 122.0–135.2: Cut to BEDROOM ('yer_yatagi'), Kerem physically sitting on bed edge with axe resting horizontally across his knees watching the doorway!
    if (t < 122.0) {
      drawPanelRect(targetCtx, 355, 1235, 315, 44, '#362418', 3.5);
      drawPanelRect(targetCtx, 383, 1279, 32, 181, '#261911', 3);
      drawPanelRect(targetCtx, 610, 1279, 32, 181, '#261911', 3);

      const nightP = clamp((t - 116.4) / 5.2, 0, 1);
      const duskWash = targetCtx.createLinearGradient(0, 460, 0, 760);
      duskWash.addColorStop(0, `rgba(4,7,18,${(0.35 + nightP * 0.56).toFixed(2)})`);
      duskWash.addColorStop(1, `rgba(10,16,32,${(0.25 + nightP * 0.55).toFixed(2)})`);
      targetCtx.fillStyle = duskWash;
      targetCtx.fillRect(734, 462, 207, 286);

      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: 695,
        y: 1475,
        t,
        face: 0.65,
        pose: 'hold_axe',
        emotion: 'worried',
      });
      drawAxeProp(targetCtx, 785, 1260, 0.25);
    } else {
      targetCtx.fillStyle = 'rgba(2,4,12,0.52)';
      targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
      drawKeremSittingOnBedWithAxe(targetCtx, t, t >= 135.2 ? 'tired' : 'terrified');

      if (t >= 131.0) {
        const clkStr = t >= 133.4 ? '02:18' : '02:17';
        drawPanelRect(targetCtx, 675, 835, 235, 84, '#070A14', 4, t >= 133.4 ? '#4B729E' : PAL.bloodBright);
        targetCtx.fillStyle = t >= 133.4 ? '#9DC5F2' : '#FF384B';
        targetCtx.font = '900 60px monospace';
        targetCtx.textAlign = 'center';
        targetCtx.textBaseline = 'middle';
        targetCtx.fillText(clkStr, 792, 878);
      }
      if (t >= 135.3 && t < 137.5) {
        drawColdBreathMist(targetCtx, 435, 1025, ((t - 135.3) * 0.8) % 1);
      }
    }
  } else if (shot.id === 'b5_s15') {
    if (t < 144.65) {
      const turnP = clamp((t - (shot.lockTurnAt ?? 138.15)) / 5.8, 0, 1);
      drawEp5LockCloseUp(targetCtx, turnP, t);
    } else {
      const inAvciRange = inRanges(t, shot.avciTalkRanges);
      const avciTalking = inAvciRange && (talkInfo.active || t >= 148.35);
      const activeAvciAmp = avciTalking ? Math.max(talkInfo.amp, 0.42 + 0.42 * Math.abs(Math.sin(t * 14))) : 0;
      drawPanelRect(targetCtx, 355, 1235, 315, 44, '#362418', 3.5);
      drawPanelRect(targetCtx, 383, 1279, 32, 181, '#261911', 3);
      drawPanelRect(targetCtx, 610, 1279, 32, 181, '#261911', 3);

      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: 560,
        y: 1475,
        t,
        face: -0.45,
        flip: true,
        pose: 'hold_radio',
        emotion: 'terrified',
        gestureAmp: 0.45,
      });
      drawWalkieTalkie(targetCtx, 476, 960, 0.18, true);
      drawRadioWaves(targetCtx, 476, 944, t, true);

      if (t >= 146.7) {
        const bx = 700;
        const by = 175;
        const bw = 325;
        const bh = 305;
        targetCtx.save();
        targetCtx.strokeStyle = 'rgba(255,92,107,0.72)';
        targetCtx.lineWidth = 3.2;
        targetCtx.setLineDash([10, 10]);
        targetCtx.lineDashOffset = -t * 62;
        targetCtx.beginPath();
        targetCtx.moveTo(476, 926);
        targetCtx.quadraticCurveTo(635, 620, bx + bw * 0.5, by + bh);
        targetCtx.stroke();
        targetCtx.restore();

        targetCtx.save();
        targetCtx.shadowColor = 'rgba(0,0,0,0.82)';
        targetCtx.shadowBlur = 26;
        drawPanelRect(targetCtx, bx, by, bw, bh, '#0A1020', 4.5, PAL.bloodBright);
        targetCtx.shadowColor = 'transparent';
        targetCtx.beginPath();
        targetCtx.rect(bx + 4, by + 4, bw - 8, bh - 8);
        targetCtx.clip();
        const forestBg = buildSetCanvas('orman_siniri_avci');
        targetCtx.drawImage(forestBg, bx - OVER_X - 420, by - OVER_Y - 760);
        drawChar(targetCtx, CHARS.avci, {
          x: bx + bw * 0.48,
          y: by + bh + 225,
          t,
          face: -0.25,
          pose: 'hold_radio',
          emotion: 'terrified',
          isTalking: avciTalking,
          talkAmp: activeAvciAmp,
          mouthEnabled: opts.mouthEnabled,
          gestureAmp: avciTalking ? 0.95 : 0.35,
          customScale: 0.8,
        });
        drawWalkieTalkie(targetCtx, bx + bw * 0.48 + 62, by + 135, -0.16, true);
        if (avciTalking) {
          drawRadioWaves(targetCtx, bx + bw * 0.48 + 62, by + 118, t, true);
          drawColdBreathMist(targetCtx, bx + bw * 0.48 - 10, by + 95, (t * 1.4) % 1);
        }
        // Subtle VHF scanlines inside Avcı radio square
        targetCtx.fillStyle = 'rgba(180,220,255,0.06)';
        for (let sy = by + 12; sy < by + bh; sy += 9) {
          targetCtx.fillRect(bx + 4, sy, bw - 8, 2);
        }
        // Top-left live radio indicator badge inside PiP square
        drawPanelRect(targetCtx, bx + 12, by + 12, 162, 32, 'rgba(8,12,24,0.88)', 2, PAL.bloodBright);
        targetCtx.fillStyle = avciTalking ? '#FF384B' : '#A9B7D0';
        targetCtx.beginPath();
        targetCtx.arc(bx + 28, by + 28, 6, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.fillStyle = '#FFFFFF';
        targetCtx.font = 'bold 17px "Segoe UI", sans-serif';
        targetCtx.textAlign = 'left';
        targetCtx.textBaseline = 'middle';
        targetCtx.fillText('TELSİZ · AVCI', bx + 42, by + 29);
        targetCtx.restore();
      }
    }
  } else if (shot.id === 'b5_s16') {
    const doorPulse = 0.5 + 0.5 * Math.sin(t * 7.5);
    const doorRedGlow = targetCtx.createRadialGradient(286, 975, 8, 286, 975, 195);
    doorRedGlow.addColorStop(0, `rgba(255,56,75,${(0.45 + doorPulse * 0.25).toFixed(2)})`);
    doorRedGlow.addColorStop(1, 'rgba(255,56,75,0)');
    targetCtx.fillStyle = doorRedGlow;
    targetCtx.fillRect(60, 740, 440, 460);

    targetCtx.fillStyle = 'rgba(205,228,255,0.28)';
    targetCtx.fillRect(314, 560, 7, 898);

    const backWinGlow = targetCtx.createRadialGradient(857, 672, 20, 857, 672, 250);
    backWinGlow.addColorStop(0, 'rgba(127,200,248,0.28)');
    backWinGlow.addColorStop(1, 'rgba(127,200,248,0)');
    targetCtx.fillStyle = backWinGlow;
    targetCtx.fillRect(640, 420, 440, 520);

    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 540,
      y: 1485,
      t,
      face: t >= 169.75 && t < 174.1 ? 0.65 : -0.65,
      pose: 'hold_axe_two',
      emotion: 'terrified',
    });
    drawAxeProp(targetCtx, t >= 169.75 && t < 174.1 ? 595 : 485, 1140, t >= 169.75 && t < 174.1 ? 0.45 : -0.45);
  } else if (shot.id === 'b6_s01') {
    // Opening Hook (0.00–6.35): Rusted padlocked iron cellar hatch knocking 3 distinct times
    drawEp6IronHatchCloseUp(targetCtx, t, 1.0, knockAge >= 0 ? 1 - knockAge / 0.45 : 0, true);
    drawSnow(targetCtx, t, 90, false);
    const hookPulse = 0.25 + 0.2 * Math.sin(t * 9.0) + (knockAge >= 0 && knockAge < 0.45 ? 0.35 : 0);
    const hookGlow = targetCtx.createRadialGradient(540, 1210, 80, 540, 1210, 480);
    hookGlow.addColorStop(0, `rgba(220,25,42,${(hookPulse * 0.42).toFixed(2)})`);
    hookGlow.addColorStop(1, 'rgba(220,25,42,0)');
    targetCtx.fillStyle = hookGlow;
    targetCtx.fillRect(0, 720, LOGICAL_W, 960);
  } else if (shot.id === 'b6_s02') {
    // Hook Reaction AT THE SAME NIGHT STONE CELLAR (6.35–10.22): Two-handed axe grip -> crisp tape rewind!
    const rwAt = shot.rewindAt ?? 9.72;
    drawEp6IronHatchCloseUp(targetCtx, t, 1.0, 0.12, true);
    if (t < rwAt) {
      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: 495,
        y: 1365,
        t,
        face: 0.22,
        pose: 'hold_axe_two',
        emotion: 'terrified',
        isTalking: inRanges(t, shot.keremTalkRanges),
        talkAmp: talkInfo.amp,
        mouthEnabled: opts.mouthEnabled,
        axeRaise: 0.22,
        drawHeldAxe: true,
      });
      drawColdBreathMist(targetCtx, 515, 795, (t * 1.4) % 1);
      drawSnow(targetCtx, t, 85, false);
    } else {
      const rwP = clamp((t - rwAt) / 0.5, 0, 1);
      drawEp6RewindOverlay(targetCtx, rwP, t);
    }
  } else if (shot.id === 'b6_s03') {
    // 14. Night ("Siz A dediniz"): Kerem not fleeing, holding breath inside cabin before table-barricaded door
    drawPanelRect(targetCtx, 355, 1235, 315, 44, '#362418', 3.5);
    drawPanelRect(targetCtx, 383, 1279, 32, 181, '#261911', 3);
    drawPanelRect(targetCtx, 610, 1279, 32, 181, '#261911', 3);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 505,
      y: 1475,
      t,
      face: 0.35,
      pose: 'hold_axe_two',
      emotion: 'terrified',
      axeRaise: 0.14,
      drawHeldAxe: true,
    });
    if (shot.breathAt !== undefined && t >= shot.breathAt) {
      drawColdBreathMist(targetCtx, 535, 865, (t - shot.breathAt) * 0.7);
    }
  } else if (shot.id === 'b6_s04') {
    // Realistic two-handed axe raise + knee-bending crouch behind wooden table barricade
    const crouchP = easeOutCubic(clamp((t - 15.65) / 2.2, 0, 1));
    drawPanelRect(targetCtx, 355, 1235, 315, 44, '#362418', 3.5);
    drawPanelRect(targetCtx, 383, 1279, 32, 181, '#261911', 3);
    drawPanelRect(targetCtx, 610, 1279, 32, 181, '#261911', 3);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: lerp(505, 465, crouchP),
      y: 1475,
      t,
      face: 0.48,
      pose: 'hold_axe_two',
      emotion: 'terrified',
      lean: crouchP * 0.1,
      crouch: crouchP * 0.72,
      axeRaise: lerp(0.15, 0.58, crouchP),
      drawHeldAxe: true,
    });
  } else if (shot.id === 'b6_s05') {
    // Exterior brass lock cylinder turning ("ÇIT")
    const turnP = easeOutCubic(clamp((t - (shot.lockTurnAt ?? 19.74)) / 1.45, 0, 1));
    drawEp5LockCloseUp(targetCtx, turnP, t);
    if (t >= 21.2) {
      targetCtx.strokeStyle = '#FFE4A3';
      targetCtx.lineWidth = 4;
      for (const [dx, dy] of [[-120, -90], [120, -90], [-130, 80], [130, 80]]) {
        targetCtx.beginPath();
        targetCtx.moveTo(540 + dx, 920 + dy);
        targetCtx.lineTo(540 + dx * 1.4, 920 + dy * 1.4);
        targetCtx.stroke();
      }
    }
  } else if (shot.id === 'b6_s06') {
    // Someone outside pushes the unlocked door open until it slams into the heavy wooden barricade table!
    const slamT = shot.slamAt ?? 23.55;
    const slamDecay = t >= slamT ? Math.exp(-(t - slamT) * 6) : 0;
    const doorCrack = t < slamT ? clamp((t - 22.1) / 1.2, 0, 1) * 26 : 26 + slamDecay * 14;
    drawPanelRect(targetCtx, 355 + doorCrack, 562, 22, 898, '#050812', 2);
    const shoveOff = slamDecay * 22;
    drawPanelRect(targetCtx, 355 + shoveOff, 1235, 315, 44, '#362418', 3.5);
    drawPanelRect(targetCtx, 383 + shoveOff, 1279, 32, 181, '#261911', 3);
    drawPanelRect(targetCtx, 610 + shoveOff, 1279, 32, 181, '#261911', 3);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 455,
      y: 1475,
      t,
      face: 0.55,
      pose: 'hold_axe_two',
      emotion: 'shocked',
      lean: 0.1,
      crouch: 0.72,
      axeRaise: 0.62,
      drawHeldAxe: true,
    });
  } else if (shot.id === 'b6_s07') {
    // Kerem creeps right toward the right-side 4-pane frosted window; faint shivering shadow clipped inside glass!
    drawPanelRect(targetCtx, 355, 1235, 315, 44, '#362418', 3.5);
    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.rect(724, 540, 217, 295);
    targetCtx.clip();
    targetCtx.fillStyle = 'rgba(10,16,28,0.72)';
    const shiv = Math.sin(t * 36) * 2.5;
    targetCtx.beginPath();
    targetCtx.arc(828 + shiv, 668, 22, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.beginPath();
    targetCtx.roundRect(794 + shiv, 692, 68, 125, 14);
    targetCtx.fill();
    drawSnow(targetCtx, t, 40, false);
    targetCtx.restore();
    targetCtx.strokeStyle = '#2B1E17';
    targetCtx.lineWidth = 9;
    targetCtx.beginPath();
    targetCtx.moveTo(832, 540);
    targetCtx.lineTo(832, 835);
    targetCtx.moveTo(724, 688);
    targetCtx.lineTo(941, 688);
    targetCtx.stroke();
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: lerp(500, 568, easeOutCubic(p)),
      y: lerp(1425, 1142, easeOutCubic(p)),
      t,
      face: 0.88,
      pose: 'hold_axe',
      emotion: 'terrified',
      walkPhase: t * 5.2,
      walkAmp: 0.35,
      drawHeldAxe: true,
    });
  } else if (shot.id === 'b6_s08') {
    // Matching Window Angle OTS: Kerem inside-left foreground looking RIGHT through 4-pane glass at shivering gaunt Ahmet!
    drawEp6AhmetWindowScene(targetCtx, t, false, 0, false, 0, true);
  } else if (shot.id === 'b6_s09') {
    // Close-up on Ahmet's frostbitten purple-blue lips touching frosty pane whispering: "Kerem... anahtar bendeydi... aç..."
    drawEp6AhmetWindowScene(
      targetCtx,
      t,
      inRanges(t, shot.ahmetTalkRanges),
      talkInfo.amp,
      opts.mouthEnabled,
      0,
      false
    );
  } else if (shot.id === 'b6_s10') {
    // Matching Reverse Angle looking INWARD from outside glass at Kerem whispering "Ahmet?"
    drawEp6KeremWindowReverse(
      targetCtx,
      t,
      inRanges(t, shot.keremTalkRanges),
      talkInfo.amp,
      opts.mouthEnabled
    );
  } else if (shot.id === 'b6_s11') {
    // Kerem sets axe safely against cabin wall and reaches BOTH hands onto wooden barricade table edge!
    const pullP = easeOutCubic(p);
    drawAxeProp(targetCtx, 330, 1295, -0.22);
    drawPanelRect(targetCtx, 355 + pullP * 18, 1235, 315, 44, '#362418', 3.5);
    drawPanelRect(targetCtx, 383 + pullP * 18, 1279, 32, 181, '#261911', 3);
    drawPanelRect(targetCtx, 610 + pullP * 18, 1279, 32, 181, '#261911', 3);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 495,
      y: 1475,
      t,
      face: 0.55,
      pose: 'reach_table',
      emotion: 'worried',
      lean: 0.14,
      crouch: 0.25,
    });
  } else if (shot.id === 'b6_s12') {
    // Exterior night shot: both Anatolian Kangals freeze dead silent staring toward the pines!
    drawKangalDog(targetCtx, 390, 1435, t, false, 1.0, false);
    drawKangalDog(targetCtx, 730, 1445, t + 0.4, false, 0.94, true);
    drawSnow(targetCtx, t, 85, false);
  } else if (shot.id === 'b6_s13') {
    // Matching Window OTS: Ahmet whips his head back in terror, leaves crimson-ribboned key & runs into night!
    const fleeP = easeOutCubic(clamp((t - 46.6) / 2.6, 0, 1));
    drawEp6AhmetWindowScene(targetCtx, t, false, 0, false, fleeP, true);
  } else if (shot.id === 'b6_s14a') {
    // Dark vigil until dawn breaks: Kerem does not open door
    drawPanelRect(targetCtx, 355, 1235, 315, 44, '#362418', 3.5);
    drawPanelRect(targetCtx, 383, 1279, 32, 181, '#261911', 3);
    drawPanelRect(targetCtx, 610, 1279, 32, 181, '#261911', 3);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 495,
      y: 1475,
      t,
      face: 0.2,
      pose: 'hold_axe_two',
      emotion: 'tired',
      crouch: 0.45,
      axeRaise: 0.08,
      drawHeldAxe: true,
    });
  } else if (shot.id === 'b6_s14b') {
    // Dawn sunlight pouring into cabin + "15. GÜN"
    const sun = clamp((t - 52.25) / 2.8, 0, 1);
    const rays = targetCtx.createRadialGradient(805, 615, 25, 640, 820, 680);
    rays.addColorStop(0, `rgba(255,220,145,${(0.34 + sun * 0.36).toFixed(2)})`);
    rays.addColorStop(1, 'rgba(255,220,145,0)');
    targetCtx.fillStyle = rays;
    targetCtx.fillRect(0, 260, LOGICAL_W, 1340);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 470,
      y: 1475,
      t,
      face: 0.45,
      pose: 'hold_axe',
      emotion: 'tired',
      drawHeldAxe: true,
    });
    drawPanelRect(targetCtx, 375, 290, 330, 84, 'rgba(8,10,18,0.88)', 3.5, PAL.gold);
    targetCtx.fillStyle = PAL.gold;
    targetCtx.font = '900 46px Impact, sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.fillText('15. GÜN', 540, 348);
  } else if (shot.id === 'b6_s15') {
    // 15. Day Noon Sleep: Bright pale winter NOON daylight inside sleeping room
    drawPanelRect(targetCtx, 688, 480, 179, 225, '#9AB6D6', 3);
    drawPineTree(targetCtx, 735, 695, 115, '#19283B');
    drawPineTree(targetCtx, 825, 695, 125, '#142233');
    drawWindowFrost(targetCtx, 688, 480, 179, 225);
    targetCtx.strokeStyle = '#2B1E17';
    targetCtx.lineWidth = 8;
    targetCtx.beginPath();
    targetCtx.moveTo(777, 480);
    targetCtx.lineTo(777, 705);
    targetCtx.moveTo(688, 592);
    targetCtx.lineTo(867, 592);
    targetCtx.stroke();

    const noonSun = targetCtx.createLinearGradient(820, 480, 360, 1460);
    noonSun.addColorStop(0, 'rgba(220,236,255,0.42)');
    noonSun.addColorStop(1, 'rgba(220,236,255,0)');
    targetCtx.fillStyle = noonSun;
    targetCtx.fillRect(0, 480, LOGICAL_W, 1000);
    drawSleepingKeremWithBoots(targetCtx, t, KEREM_BROWN_JACKET);
  } else if (shot.id === 'b6_s16a') {
    // Bright daytime cabin: Kerem cracks wooden door slightly open
    const crackAmt = easeOutCubic(clamp((t - 59.5) / 1.4, 0, 1));
    drawPanelRect(targetCtx, 380, 560, 260, 900, '#1D1410', 4);
    drawPanelRect(targetCtx, 610 - crackAmt * 18, 565, 28 + crackAmt * 42, 895, '#9CB5D1', 3);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 475,
      y: 1475,
      t,
      face: 0.7,
      pose: 'hold_axe',
      emotion: 'worried',
      drawHeldAxe: true,
    });
  } else if (shot.id === 'b6_s16b') {
    // Macro spare brass key with crimson ribbon hanging inside keyhole!
    drawEp6KeyInDoorCloseUp(targetCtx, t, easeOutCubic(p));
  } else if (shot.id === 'b6_s17') {
    // 2-step veranda stairs touching snow with deep bare footprints leading toward forest
    drawPorchBareFootprintsOTS(targetCtx, t);
  } else if (shot.id === 'b6_s18a') {
    for (let i = 0; i < 6; i++) {
      drawBareFootprintMark(targetCtx, 515 + (i % 2 ? 32 : -32), 1480 - i * 82, 1.0 - i * 0.08, i % 2 ? 0.06 : -0.06);
    }
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 540,
      y: 1475,
      t,
      face: 0.12,
      pose: 'hold_axe',
      emotion: 'worried',
      walkPhase: t * 8,
      walkAmp: 0.72,
      drawHeldAxe: true,
    });
    drawSnow(targetCtx, t, 85, true);
  } else if (shot.id === 'b6_s18b') {
    drawEp6BloodyHatCasing(targetCtx, t, easeOutCubic(p));
  } else if (shot.id === 'b6_s19') {
    // Hunter gone; silent empty snowy forest + Kerem shaking head grimly
    drawEp6BloodyHatCasing(targetCtx, t, 0.35);
    targetCtx.fillStyle = 'rgba(8,14,26,0.28)';
    targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
    const shakeTilt =
      shot.headShakeAt !== undefined && t >= shot.headShakeAt && t < shot.headShakeAt + 1.5
        ? Math.sin((t - shot.headShakeAt) * 18) * 0.12
        : 0;
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 520,
      y: 1475,
      t,
      face: -0.22 + shakeTilt,
      pose: 'hold_axe',
      emotion: 'terrified',
      isTalking: inRanges(t, shot.keremTalkRanges),
      talkAmp: talkInfo.amp,
      mouthEnabled: opts.mouthEnabled,
      headTilt: shakeTilt * 0.5,
      drawHeldAxe: true,
    });
    drawColdBreathMist(targetCtx, 505, 815, (t * 1.2) % 1);
  } else if (shot.id === 'b6_s20a') {
    // Twilight return onto cabin porch steps before dark ("Hava kararmadan kulübesine dönüp...")
    const duskGrad = targetCtx.createLinearGradient(0, 0, 0, LOGICAL_H);
    duskGrad.addColorStop(0, 'rgba(18,22,48,0.52)');
    duskGrad.addColorStop(0.55, 'rgba(42,32,58,0.36)');
    duskGrad.addColorStop(1, 'rgba(10,14,32,0.44)');
    targetCtx.fillStyle = duskGrad;
    targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
    const stepP = clamp(p, 0, 1);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: lerp(395, 515, stepP),
      y: lerp(1425, 1280, stepP),
      t,
      face: 0.45,
      pose: 'hold_axe',
      emotion: 'worried',
      walkPhase: t * 7.2,
      walkAmp: 0.78,
      customScale: lerp(0.96, 0.84, stepP),
      drawHeldAxe: true,
    });
    drawSnow(targetCtx, t, 75, false);
  } else if (shot.id === 'b6_s20b') {
    // Inside cabin: sliding iron deadbolt shut
    const duskTint = targetCtx.createLinearGradient(0, 0, 0, LOGICAL_H);
    duskTint.addColorStop(0, 'rgba(10,16,36,0.45)');
    duskTint.addColorStop(1, 'rgba(6,10,24,0.3)');
    targetCtx.fillStyle = duskTint;
    targetCtx.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
    const boltP = easeOutCubic(clamp((t - (shot.boltSlideAt ?? 80.7)) / 0.85, 0, 1));
    drawPanelRect(targetCtx, lerp(520, 600, boltP), 978, 88, 22, '#7B879E', 2.5);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 470,
      y: 1475,
      t,
      face: 0.68,
      pose: 'hold_axe',
      emotion: 'worried',
      drawHeldAxe: true,
    });
  } else if (shot.id === 'b6_s20c') {
    // Sitting on bed edge with axe, turning head RIGHT & looking directly down at worn ledger & red-ribboned key!
    drawKeremSittingOnBedWithAxe(targetCtx, t, 'worried', KEREM_BROWN_JACKET, true);
  } else if (shot.id === 'b6_s21') {
    // Sleepless Night 15 INSIDE bolted cabin while blizzard wind howls ONLY OUTSIDE the frosted 4-pane window (ZERO indoor snow!)
    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.rect(724, 540, 217, 295);
    targetCtx.clip();
    drawSnow(targetCtx, t * 1.45, 75, true);
    drawWindowFrost(targetCtx, 724, 540, 217, 295);
    targetCtx.restore();
    targetCtx.strokeStyle = '#2B1E17';
    targetCtx.lineWidth = 9;
    targetCtx.beginPath();
    targetCtx.moveTo(832, 540);
    targetCtx.lineTo(832, 835);
    targetCtx.moveTo(724, 688);
    targetCtx.lineTo(941, 688);
    targetCtx.stroke();

    drawPanelRect(targetCtx, 600, 978, 88, 22, '#7B879E', 2.5);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 495,
      y: 1475,
      t,
      face: 0.25,
      pose: 'hold_axe_two',
      emotion: 'terrified',
      axeRaise: 0.18,
      drawHeldAxe: true,
    });
    drawColdBreathMist(targetCtx, 515, 865, (t * 0.9) % 1);
  } else if (shot.id === 'b6_s22a') {
    // 16. Gün INSIDE DAYTIME CABIN: Opening Ledger Page 1
    const openP = easeOutCubic(clamp((t - 91.5) / 1.4, 0, 1));
    drawEp6LedgerPageOne(targetCtx, t, openP, false);
  } else if (shot.id === 'b6_s22b') {
    // Focusing on Muhtar's seal & handwritten note about the northern ridge stone cellar
    drawEp6LedgerPageOne(targetCtx, t, 1.0, true);
  } else if (shot.id === 'b6_s22c') {
    // Closing ledger & Kerem speaking grimly ("Yetmiş dört gece daha beklersem beni de Ahmet'e çevirecekler.")
    drawAxeProp(targetCtx, 740, 1265, -0.32);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 515,
      y: 1475,
      t,
      face: -0.2,
      pose: 'hold_paper',
      emotion: 'terrified',
      isTalking: inRanges(t, shot.keremTalkRanges),
      talkAmp: talkInfo.amp,
      mouthEnabled: opts.mouthEnabled,
    });
    drawPanelRect(targetCtx, 430, 1085, 115, 152, '#2B170F', 4);
  } else if (shot.id === 'b6_s23') {
    // Pale winter afternoon trek: Kerem walking ahead while BOTH Kangals walk BEHIND him!
    const sunG = targetCtx.createRadialGradient(840, 420, 20, 840, 420, 520);
    sunG.addColorStop(0, 'rgba(255,215,155,0.28)');
    sunG.addColorStop(1, 'rgba(255,215,155,0)');
    targetCtx.fillStyle = sunG;
    targetCtx.fillRect(0, 0, LOGICAL_W, 980);
    const trekP = clamp(p, 0, 1);
    const kx = lerp(395, 695, trekP);
    const ky = lerp(1415, 1295, trekP);
    const kScale = lerp(0.96, 0.78, trekP);
    const dogBob = Math.abs(Math.sin(t * 7.5)) * 7;
    // Both Kangals clearly BEHIND Kerem (to the left along the trail, facing RIGHT flip=false following him)
    drawKangalDog(targetCtx, kx - 235, ky + 34 - dogBob * 0.8, t + 0.35, false, kScale * 0.84, false);
    drawKangalDog(targetCtx, kx - 135, ky + 24 - dogBob, t, false, kScale * 0.88, false);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: kx,
      y: ky,
      t,
      face: 0.65,
      pose: 'hold_axe',
      emotion: 'worried',
      walkPhase: t * 6.5,
      walkAmp: 0.9,
      customScale: kScale,
      drawHeldAxe: true,
    });
    applyEp6DayToNightWash(targetCtx, t, 'afternoon_sky');
    drawSnow(targetCtx, t, 95, true);
  } else if (shot.id === 'b6_s24a') {
    // Sub-shot 1: Kerem stops ahead on right and turns to look behind at the two Kangals trailing behind him
    drawKangalDog(targetCtx, 235, 1410, t + 0.3, false, 0.86, false);
    drawKangalDog(targetCtx, 375, 1398, t, false, 0.9, false);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 685,
      y: 1385,
      t,
      face: -0.78,
      pose: 'hold_axe',
      emotion: 'shocked',
      headTilt: -0.05,
      customScale: 0.92,
      drawHeldAxe: true,
    });
    applyEp6DayToNightWash(targetCtx, t, 'afternoon_sky');
    drawSnow(targetCtx, t, 85, false);
  } else if (shot.id === 'b6_s24b') {
    // Sub-shot 2: Two Kangals behind Kerem halt, growl fiercely, then BOTH turn LEFT (flip=true) & exit completely off the left side!
    const growlPhase = t < 114.2;
    const retP = easeOutCubic(clamp((t - 114.2) / 1.75, 0, 1));
    const dog1X = growlPhase ? 415 : lerp(415, -245, retP);
    const dog2X = growlPhase ? 260 : lerp(260, -345, retP);
    const dogBounce = growlPhase ? 0 : Math.abs(Math.sin(t * 16)) * 9;
    if (dog2X > -170) {
      drawKangalDog(targetCtx, dog2X, 1412 - dogBounce * 0.8, t + 0.3, growlPhase, 0.88, !growlPhase);
    }
    if (dog1X > -170) {
      drawKangalDog(targetCtx, dog1X, 1396 - dogBounce, t, growlPhase, 0.94, !growlPhase);
    }
    if (growlPhase) {
      drawColdBreathMist(targetCtx, 475, 1255, ((t - 112.9) * 1.8) % 1);
    }
    // Kerem stands watching in the right foreground looking back left as the Kangals flee off frame!
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 785,
      y: 1410,
      t,
      face: -0.82,
      pose: 'hold_axe',
      emotion: 'terrified',
      customScale: 0.95,
      drawHeldAxe: true,
    });
    applyEp6DayToNightWash(targetCtx, t, 'afternoon_sky');
    drawSnow(targetCtx, t, 85, false);
  } else if (shot.id === 'b6_s24c') {
    // Sub-shot 3: Stone fountain completely encircled 360° by dozens of bare footprints!
    drawEp6StoneFountainScene(targetCtx, t);
    applyEp6DayToNightWash(targetCtx, t, 'fountain_dusk');
    drawSnow(targetCtx, t, 85, false);
  } else if (shot.id === 'b6_s25a') {
    // Steep alpine pine slope climb as dying sunset deepens
    drawEp6SlopeTornSweater(targetCtx, t, false, false, 0, false);
    applyEp6DayToNightWash(targetCtx, t, 'sunset_slope');
  } else if (shot.id === 'b6_s25b') {
    // Torn sweater scrap snagged on briar + Kerem whispering "Ahmet buradan geçmiş."
    drawEp6SlopeTornSweater(
      targetCtx,
      t,
      true,
      inRanges(t, shot.keremTalkRanges),
      talkInfo.amp,
      opts.mouthEnabled
    );
    applyEp6DayToNightWash(targetCtx, t, 'sunset_slope');
  } else if (shot.id === 'b6_s26a') {
    // Dusk-to-night arrival at the north ridge stone cellar clearing
    drawEp6NorthRidgeCellar(targetCtx, t, 0, 0, 0, 'arrive');
    applyEp6DayToNightWash(targetCtx, t, 'night_cellar');
    drawSnow(targetCtx, t, 105, true);
  } else if (shot.id === 'b6_s26b') {
    // Realistic kneeling hand-scraping snow off the cellar hatch, piling snow mounds to the left & right!
    const clearP = clamp((t - (shot.snowClearAt ?? 134.55)) / 4.2, 0, 1);
    drawEp6NorthRidgeCellar(targetCtx, t, clearP, 0, 0, 'clear');
    applyEp6DayToNightWash(targetCtx, t, 'night_cellar');
    drawSnow(targetCtx, t, 105, true);
  } else if (shot.id === 'b6_s26c') {
    // Standing & slowly raising wood axe overhead with both hands
    const axeRaiseP = clamp(p, 0, 1);
    drawEp6NorthRidgeCellar(targetCtx, t, 1.0, axeRaiseP, 0, 'raise');
    applyEp6DayToNightWash(targetCtx, t, 'night_cellar');
    drawSnow(targetCtx, t, 105, true);
  } else if (shot.id === 'b6_s26d') {
    // Tight close-up on cleared padlocked iron hatch vibrating with 3 slow knocks ("TAK. TAK. TAK.")
    drawEp6NorthRidgeCellar(targetCtx, t, 1.0, 1.0, knockAge >= 0 ? 1 - knockAge / 0.45 : 0, 'knock');
    applyEp6DayToNightWash(targetCtx, t, 'night_cellar');
    drawSnow(targetCtx, t, 105, true);
  } else if (shot.id === 'b6_s27') {
    // Final Episode 6 standoff beside padlocked iron cellar hatch vs dark ridge path back
    const hatchGlow = targetCtx.createRadialGradient(315, 1345, 18, 315, 1345, 290);
    const pulse = 0.5 + 0.5 * Math.sin(t * 7.5);
    hatchGlow.addColorStop(0, `rgba(255,48,68,${(0.38 + pulse * 0.24).toFixed(2)})`);
    hatchGlow.addColorStop(1, 'rgba(255,48,68,0)');
    targetCtx.fillStyle = hatchGlow;
    targetCtx.fillRect(0, 960, 640, 620);

    drawPanelRect(targetCtx, 245, 1320, 68, 76, '#4E3428', 4, '#090B10');
    targetCtx.strokeStyle = '#6A5B52';
    targetCtx.lineWidth = 10;
    targetCtx.beginPath();
    targetCtx.arc(279, 1320, 24, Math.PI, 0);
    targetCtx.stroke();

    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 540,
      y: 1475,
      t,
      face: t >= 161.4 && t < 165.9 ? 0.65 : -0.65,
      pose: 'hold_axe_two',
      emotion: 'terrified',
      axeRaise: 0.35,
      drawHeldAxe: true,
    });
    drawSnow(targetCtx, t, 95, false);
  } else if (shot.id === 'b7_s01') {
    // Hook 1: Reddish-black sky & smaller blood moon over crisp winter plateau village + cinematic atmospheric effect
    drawEp7BloodNightVillage(targetCtx, t);
    drawSnow(targetCtx, t, 85, false);
    drawEp7CinematicHookEffect(targetCtx, t, 'b7_s01');
  } else if (shot.id === 'b7_s02') {
    // Hook 2: Weathered cracked standing stone monolith with engraved Arabic calligraphy & living dark tunnel behind
    drawEp7BrokenStoneSeal(targetCtx, t, 1.0, 0.56);
    drawEp7CinematicHookEffect(targetCtx, t, 'b7_s02');
  } else if (shot.id === 'b7_s03') {
    // Hook 3: Kerem shattering lock & looking down open cellar stairs -> sharp tape rewind!
    const rwAt = shot.rewindAt ?? 6.9;
    const strikeAt = shot.axeStrikeAt ?? 4.55;
    if (t < rwAt) {
      if (t < 5.2) {
        drawEp6IronHatchCloseUp(targetCtx, t, 1.0, 0.14, true);
        const swingP = clamp((t - shot.start) / Math.max(0.1, strikeAt - shot.start), 0, 1);
        drawChar(targetCtx, KEREM_BROWN_JACKET, {
          x: 425,
          y: 1375,
          t,
          face: 0.52,
          pose: 'hold_axe_two',
          emotion: 'terrified',
          lean: lerp(-0.04, 0.2, swingP),
          axeRaise: lerp(0.96, 0.08, easeOutCubic(swingP)),
          drawHeldAxe: true,
        });
        if (t >= strikeAt) {
          drawEp7PadlockShatter(targetCtx, t, clamp((t - strikeAt) / 0.65, 0, 1));
        }
      } else {
        // Open dark cellar lid swung back, Kerem shining beam down dark stone steps
        drawPanelRect(targetCtx, 200, 560, 680, 315, '#1D222B', 5, '#07090E');
        const cOpts = {
          x: 465,
          y: 1210,
          t,
          face: 0.32,
          pose: 'hold_flashlight' as const,
          emotion: 'terrified' as const,
          lean: 0.22,
          headTilt: 0.18,
          drawHeldAxe: true,
          drawHeldFlashlight: true,
          flashlightAngle: 0.72,
          flashlightLit: true,
        };
        const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 520 });
        drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.5, 0.82);
        drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
        drawColdBreathMist(targetCtx, 495, 690, (t * 1.3) % 1);
      }
      drawSnow(targetCtx, t, 85, false);
    } else {
      const rwP = clamp((t - rwAt) / Math.max(0.1, shot.end - rwAt), 0, 1);
      drawEp7RewindOverlay(targetCtx, rwP, t);
    }
  } else if (shot.id === 'b7_s04') {
    // 16. Night — "Siz A dediniz": Padlocked iron cellar hatch & determined Kerem in Ep 1-6 brown jacket
    drawEp6IronHatchCloseUp(targetCtx, t, 1.0, 0.06, true);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 425,
      y: 1385,
      t,
      face: 0.52,
      pose: 'hold_axe_two',
      emotion: 'stern',
      axeRaise: 0.2,
      drawHeldAxe: true,
    });
    drawColdBreathMist(targetCtx, 452, 835, (t * 1.1) % 1);
    drawSnow(targetCtx, t, 85, false);
  } else if (shot.id === 'b7_s05') {
    // Raising wood axe overhead with both hands before swinging onto rusted padlock
    drawEp6IronHatchCloseUp(targetCtx, t, 1.0, 0.04, true);
    const raiseP = easeOutCubic(clamp((t - shot.start) / Math.max(0.2, shot.end - shot.start - 0.35), 0, 1));
    const downWhip = clamp((t - (shot.end - 0.35)) / 0.35, 0, 1);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 420,
      y: 1380,
      t,
      face: 0.52,
      pose: 'hold_axe_two',
      emotion: 'stern',
      lean: lerp(0.02, -0.08, raiseP) + downWhip * 0.24,
      axeRaise: lerp(0.25, 1.0, raiseP) - downWhip * 0.85,
      drawHeldAxe: true,
    });
    drawColdBreathMist(targetCtx, 448, 825, (t * 1.2) % 1);
    drawSnow(targetCtx, t, 85, false);
  } else if (shot.id === 'b7_s06') {
    // "Çat!" Macro padlock shatter with bright metal sparks
    drawEp6IronHatchCloseUp(targetCtx, t, 1.0, clamp(1 - (t - (shot.axeStrikeAt ?? 14.92)) / 0.5, 0, 1), true);
    drawEp7PadlockShatter(targetCtx, t, clamp((t - (shot.axeStrikeAt ?? 14.92)) / 0.9, 0, 1));
    drawSnow(targetCtx, t, 75, false);
  } else if (shot.id === 'b7_s07a') {
    // Physical continuity: Kerem braces at stone collar and pushes heavy riveted iron lid open with both hands!
    drawEp7HatchPushOpen(targetCtx, t, easeOutCubic(p));
    drawSnow(targetCtx, t, 78, false);
  } else if (shot.id === 'b7_s07b') {
    // Physical continuity: Feet-first entry! Kerem grips the open stone/iron hatch rim while lowering legs & boots inside!
    drawEp7FeetFirstEntry(targetCtx, t, easeOutCubic(p));
    drawSnow(targetCtx, t, 72, false);
  } else if (shot.id === 'b7_s07c') {
    // Descending damp mossy stone steps inside aged cellar with flashlight illuminating steps ahead
    const kx = lerp(420, 520, p);
    const ky = lerp(975, 1345, p);
    const cOpts = {
      x: kx,
      y: ky,
      t,
      face: 0.36,
      pose: 'hold_flashlight' as const,
      emotion: 'worried' as const,
      walkPhase: t * 6.0,
      walkAmp: 0.72,
      lean: 0.08,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: 0.42,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 560 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.54, 0.9);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b7_s08') {
    // Freezing cellar air — tight close-up with misting cold breath & exact aligned beam
    const cOpts = {
      x: 475,
      y: 1455,
      t,
      face: 0.45,
      pose: 'hold_flashlight' as const,
      emotion: 'worried' as const,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: 0.25,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 620 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.48, 0.86);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
    if (t >= (shot.breathAt ?? 21.55)) {
      drawColdBreathMist(targetCtx, 512, 858, (t - (shot.breathAt ?? 21.55)) * 0.85);
    }
  } else if (shot.id === 'b7_s09') {
    // Flashlight beam sweeping slowly over aged handwritten scratched names (including 2026 KEREM!)
    drawEp7ScratchedNamesWall(targetCtx, t, p);
  } else if (shot.id === 'b7_s10') {
    // Deepest chamber: weathered cracked standing stone monolith + living dark mountain tunnel illuminated by flashlight sweep
    drawEp7BrokenStoneSeal(targetCtx, t, 1.0, 0.82);
    drawFlashlightCone(targetCtx, 180, 1260, 560 + Math.sin(t * 2.2) * 115, 915, 0.52, 0.9);
  } else if (shot.id === 'b7_s11') {
    // Kerem close-up whispering "Mühür kırılmış..."
    targetCtx.save();
    targetCtx.globalAlpha = 0.52;
    drawEp7BrokenStoneSeal(targetCtx, t, 0.8, 0.45);
    targetCtx.restore();
    const cOpts = {
      x: 415,
      y: 1470,
      t,
      face: 0.55,
      pose: 'hold_flashlight' as const,
      emotion: 'terrified' as const,
      isTalking: inRanges(t, shot.keremTalkRanges),
      talkAmp: talkInfo.amp,
      mouthEnabled: opts.mouthEnabled,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -0.18,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 620 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.4, 0.82);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
    drawColdBreathMist(targetCtx, 455, 868, (t * 1.15) % 1);
  } else if (shot.id === 'b7_s12') {
    // Dark cellar corner groan — Kerem swings flashlight beam toward room corner silhouette
    const beamSweep = easeOutCubic(p);
    drawSeatedWoundedAvci(targetCtx, {
      x: 690,
      y: 1475,
      t,
      darkSilhouette: true,
      shoveArmAmt: 0,
      isTalking: false,
      talkAmp: 0,
      mouthEnabled: false,
    });
    const cOpts = {
      x: 315,
      y: 1475,
      t,
      face: 0.65,
      pose: 'hold_flashlight' as const,
      emotion: 'terrified' as const,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: lerp(-0.32, 0.36, beamSweep),
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 560 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.46, 0.88);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b7_s13a') {
    // Flashlight reveals Avcı sitting in room corner, leaning on walls, legs stretched out, holding his lacerated bleeding arm
    drawSeatedWoundedAvci(targetCtx, {
      x: 690,
      y: 1475,
      t,
      darkSilhouette: false,
      shoveArmAmt: 0,
      isTalking: false,
      talkAmp: 0,
      mouthEnabled: false,
    });
    const cOpts = {
      x: 265,
      y: 1480,
      t,
      face: 0.68,
      pose: 'hold_flashlight' as const,
      emotion: 'terrified' as const,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: 0.36,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 620 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.48, 0.92);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b7_s13b') {
    // Kerem spots Avcı in the corner and walks quickly over to crouch right beside him!
    const walkP = easeOutCubic(clamp(p / 0.72, 0, 1));
    const crouchP = clamp((p - 0.68) / 0.32, 0, 1);
    const kx = lerp(265, 455, walkP);
    drawSeatedWoundedAvci(targetCtx, {
      x: 690,
      y: 1475,
      t,
      darkSilhouette: false,
      shoveArmAmt: 0,
      isTalking: false,
      talkAmp: 0,
      mouthEnabled: false,
    });
    const cOpts = {
      x: kx,
      y: 1480,
      t,
      face: 0.68,
      pose: 'hold_flashlight' as const,
      emotion: 'worried' as const,
      walkPhase: t * 6.8,
      walkAmp: p < 0.72 ? 0.85 : 0,
      crouch: crouchP * 0.48,
      lean: crouchP * 0.14,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: 0.34,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 480 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.46, 0.88);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b7_s14') {
    // Avcı reaches out from corner floor and shoves kneeling Kerem's flashlight downward: "Kapat ışığı!"
    const shoveAt = shot.shoveLightAt ?? 46.1;
    const shoveP = easeOutCubic(clamp((t - shoveAt) / 0.55, 0, 1));
    const lit = t < 47.25 || (t >= 47.25 && t < 47.55 && Math.sin(t * 70) > 0);
    const cOpts = {
      x: 440,
      y: 1480,
      t,
      face: 0.68,
      pose: 'hold_flashlight' as const,
      emotion: 'terrified' as const,
      crouch: 0.48,
      lean: 0.12,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: lerp(0.28, 1.18, shoveP),
      flashlightLit: lit,
    };
    drawSeatedWoundedAvci(targetCtx, {
      x: 690,
      y: 1475,
      t,
      darkSilhouette: false,
      shoveArmAmt: shoveP,
      isTalking: inRanges(t, shot.avciTalkRanges),
      talkAmp: talkInfo.amp,
      mouthEnabled: opts.mouthEnabled,
    });
    if (lit) {
      const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 440 });
      drawFlashlightCone(
        targetCtx,
        beam.sx,
        beam.sy,
        beam.tx,
        beam.ty,
        0.44 * (1 - shoveP * 0.45),
        0.86 * (1 - shoveP * 0.4)
      );
    } else {
      targetCtx.fillStyle = 'rgba(2,4,10,0.68)';
      targetCtx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b7_s15') {
    // Dim emergency twilight in corner: seated Avcı clutches lacerated arm & reveals Ahmet broke the seal
    targetCtx.fillStyle = 'rgba(2,4,10,0.62)';
    targetCtx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    const faintBeam = targetCtx.createRadialGradient(560, 1310, 30, 560, 1310, 420);
    faintBeam.addColorStop(0, 'rgba(130,175,230,0.22)');
    faintBeam.addColorStop(1, 'rgba(0,0,0,0)');
    targetCtx.fillStyle = faintBeam;
    targetCtx.fillRect(0, 860, LOGICAL_W, 840);

    drawSeatedWoundedAvci(targetCtx, {
      x: 690,
      y: 1475,
      t,
      darkSilhouette: false,
      shoveArmAmt: 0,
      isTalking: inRanges(t, shot.avciTalkRanges),
      talkAmp: talkInfo.amp,
      mouthEnabled: opts.mouthEnabled,
    });
    drawColdBreathMist(targetCtx, 650, 1145, (t * 1.4) % 1);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 420,
      y: 1480,
      t,
      face: 0.65,
      pose: 'hold_flashlight',
      emotion: 'terrified',
      crouch: 0.48,
      lean: 0.12,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: 1.18,
      flashlightLit: false,
    });
    if (shot.ahmetFlashAt !== undefined && t >= shot.ahmetFlashAt && t < shot.ahmetFlashAt + 2.3) {
      drawEp7AhmetCellarFlash(targetCtx, t, clamp((t - shot.ahmetFlashAt) / 2.3, 0, 1));
    }
  } else if (shot.id === 'b7_s16') {
    // Overhead heavy steel cellar hatch slamming violently shut at full gravity speed ("GÜM!")
    const slamAt = shot.hatchSlamAt ?? 57.88;
    const trembleP = clamp((t - shot.start) / Math.max(0.2, slamAt - 0.44 - shot.start), 0, 1);
    const slamP = clamp((t - (slamAt - 0.44)) / 0.44, 0, 1);
    drawEp7HatchSlamPOV(targetCtx, t, trembleP, slamP, t >= slamAt && t < slamAt + 0.65);
  } else if (shot.id === 'b7_s17a' || shot.id === 'b7_s17b') {
    // Collapsed stone ceiling vent fissure oozing cold mist & pitch-dropped subterranean threat voice
    drawEp7VentCrack(targetCtx, t, shot.crackMistAt ?? 60.4, t >= 65.05 && t < 74.15);
  } else if (shot.id === 'b7_s18a' || shot.id === 'b7_s18') {
    // Trapped decision chamber: realistic eerie dark mountain tunnel + seated Avcı + flashlight illuminating where it points
    drawEp7AnimatedTunnelBackdrop(targetCtx, t);
    drawSeatedWoundedAvci(targetCtx, {
      x: 315,
      y: 1485,
      t,
      flip: true,
      darkSilhouette: false,
      shoveArmAmt: 0,
      isTalking: false,
      talkAmp: 0,
      mouthEnabled: false,
    });

    let aimLeft = false;
    let fAngle = -0.18;
    let bDist = 520;
    if (shot.id === 'b7_s18a') {
      if (t < 76.6) {
        // Looking down-left toward wounded Avcı who can't walk
        aimLeft = true;
        fAngle = 2.65;
        bDist = 250;
      } else if (t < 79.3) {
        // Looking up-left at the locked iron hatch
        aimLeft = true;
        fAngle = -2.42;
        bDist = 305;
      } else {
        // Sweeping right into the eerie rocky mountain tunnel
        aimLeft = false;
        fAngle = lerp(-0.32, -0.04, easeOutCubic(clamp((t - 79.3) / 2.4, 0, 1)));
        bDist = 530;
      }
    } else {
      if (t >= 85.82 && t < 90.45) {
        aimLeft = true;
        fAngle = -2.42;
        bDist = 305;
      } else if (t >= 90.85 && t < 96.15) {
        aimLeft = false;
        fAngle = -0.06;
        bDist = 530;
      } else {
        const sw = Math.sin(t * 1.35);
        aimLeft = sw < -0.2;
        fAngle = aimLeft ? -2.42 : -0.1 + sw * 0.14;
        bDist = aimLeft ? 305 : 520;
      }
    }

    const cOpts = {
      x: 555,
      y: 1485,
      t,
      face: aimLeft ? -0.74 : 0.72,
      pose: 'hold_flashlight' as const,
      emotion: 'terrified' as const,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: fAngle,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: bDist });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.46, 0.9);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b8_s01') {
    // Ep 8 Opening Hook 1: Bird's-eye snowy winter village -> dramatic zoom/motion-blur plunge underground!
    if (p <= 0.78) {
      drawEp7BloodNightVillage(targetCtx, t);
      drawSnow(targetCtx, t, 85, false);
    } else {
      drawEp7BrokenStoneSeal(targetCtx, t, 1.0, 0.75);
    }
    drawEp8ZoomBlurPlunge(targetCtx, p);
  } else if (shot.id === 'b8_s02') {
    // Hook 2: Fractured Arabic stone seal in damp cellar & dark tunnel receding behind
    drawEp7BrokenStoneSeal(targetCtx, t, 1.0, 0.78);
    const sweepX = lerp(310, 770, p);
    drawFlashlightCone(targetCtx, 240, 1340, sweepX, 940, 0.48, 0.9);
  } else if (shot.id === 'b8_s03') {
    // Hook 3: Kerem swinging wood axe two-handed at rotting timber ceiling supports & triggering rockfall -> sharp rewind!
    const rwAt = shot.rewindAt ?? 8.56;
    const strikeAt = shot.axeStrikeAt ?? 7.45;
    if (t < rwAt) {
      const hitP = t >= strikeAt ? clamp((t - strikeAt) / 0.95, 0, 1) : 0;
      drawEp8TimberAxeAndCollapse(targetCtx, t, hitP > 0.35 ? 'collapse' : 'smash', hitP);
      const swingP = clamp((t - shot.start) / Math.max(0.15, strikeAt - shot.start), 0, 1);
      drawChar(targetCtx, KEREM_BROWN_JACKET, {
        x: 430,
        y: 1455,
        t,
        face: 0.56,
        pose: 'hold_axe_two',
        emotion: 'terrified',
        lean: lerp(-0.1, 0.22, swingP),
        axeRaise: lerp(0.95, 0.05, easeOutCubic(swingP)),
        drawHeldAxe: true,
      });
    } else {
      const rwP = clamp((t - rwAt) / Math.max(0.1, shot.end - rwAt), 0, 1);
      drawEp8RewindOverlay(targetCtx, rwP, t);
    }
  } else if (shot.id === 'b8_s04') {
    // 16. Night ("Siz B dediniz"): Kerem in locked Ep 1-6 brown jacket tucks axe firmly into waist belt beside broken seal
    drawEp7BrokenStoneSeal(targetCtx, t, 1.0, 0.65);
    const cOpts = {
      x: 420,
      y: 1475,
      t,
      face: 0.48,
      pose: 'hold_flashlight' as const,
      emotion: 'stern' as const,
      lean: 0.04,
      drawHeldAxe: false,
      drawBeltAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -0.22,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 560 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.45, 0.88);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b8_s05') {
    // Wounded capless Avcı slumped against wall; Kerem kneels down to hoist him onto his back
    drawSeatedWoundedAvci(targetCtx, {
      x: 745,
      y: 1465,
      t,
      flip: false,
      darkSilhouette: false,
      shoveArmAmt: 0.1,
      isTalking: false,
      talkAmp: 0,
      mouthEnabled: false,
    });
    const kOpts = {
      x: lerp(395, 535, easeOutCubic(p)),
      y: 1480,
      t,
      face: 0.62,
      pose: 'hold_flashlight' as const,
      emotion: 'worried' as const,
      crouch: lerp(0.15, 0.72, easeOutCubic(p)),
      lean: 0.18,
      drawBeltAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: 0.35,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...kOpts, beamDist: 420 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.44, 0.85);
    drawChar(targetCtx, KEREM_BROWN_JACKET, kOpts);
  } else if (shot.id === 'b8_s06') {
    // Hoisting wounded capless Avcı piggyback in realistic weight-balanced posture before the tunnel entrance
    drawEp7BrokenStoneSeal(targetCtx, t, 1.0, 0.55);
    drawEp8KeremCarryingAvci(targetCtx, {
      x: lerp(380, 485, easeOutCubic(p)),
      y: 1475,
      t,
      faceDir: 1,
      walkPhase: t * 3.8,
      walkAmp: 0.45,
      flashlightAngle: -0.2,
      beamDist: 560,
    });
    drawColdBreathMist(targetCtx, lerp(420, 520, easeOutCubic(p)), 975, (t * 1.1) % 1);
  } else if (shot.id === 'b8_s07') {
    // Physical continuity: realistic curved stone-arch tunnel mouth behind the split seal — Kerem & Avcı genuinely step inside!
    drawEp7BrokenStoneSeal(targetCtx, t, 1.0, 0.48);
    drawEp8RealisticPassageEntry(targetCtx, t, p, 'back');
    const stepP = easeOutCubic(p);
    const enterScale = lerp(1.02, 0.72, stepP);
    targetCtx.save();
    // Clip cleanly to the curved inner arch opening so characters disappear behind real curved masonry!
    targetCtx.beginPath();
    targetCtx.moveTo(0, 620);
    targetCtx.lineTo(760, 620);
    targetCtx.arc(765, 925, 225, -Math.PI * 0.48, 0);
    targetCtx.lineTo(990, 1510);
    targetCtx.lineTo(0, 1510);
    targetCtx.closePath();
    targetCtx.clip();
    drawEp8KeremCarryingAvci(targetCtx, {
      x: lerp(420, 755, stepP),
      y: lerp(1475, 1405, stepP),
      t,
      faceDir: 1,
      walkPhase: t * 5.0,
      walkAmp: 0.85,
      flashlightAngle: -0.16,
      beamDist: 560,
      customScale: enterScale,
    });
    targetCtx.restore();
    drawEp8RealisticPassageEntry(targetCtx, t, p, 'front');
  } else if (shot.id === 'b8_s08') {
    // Narrow corridor expanding overhead while camera tracks cinematically behind them
    drawEp8LabyrinthScenery(targetCtx, t, 'vault');
    drawEp8KeremCarryingAvci(targetCtx, {
      x: lerp(475, 535, p),
      y: lerp(1510, 1445, p),
      t,
      faceDir: 1,
      walkPhase: t * 5.2,
      walkAmp: 0.85,
      flashlightAngle: -0.24,
      beamDist: 660,
      customScale: lerp(1.04, 0.88, p),
    });
    drawEp8CorridorCinematicAtmosphere(targetCtx, t, p, 'vault');
  } else if (shot.id === 'b8_s09a') {
    // Tracking behind them as flashlight sweeps across colossal limestone cavern columns & vaulted ceiling
    drawEp8LabyrinthScenery(targetCtx, t, 'vault');
    const sweepAng = lerp(-0.84, -0.18, 0.5 + 0.5 * Math.sin(p * Math.PI));
    drawEp8KeremCarryingAvci(targetCtx, {
      x: lerp(425, 520, p),
      y: lerp(1495, 1455, p),
      t,
      faceDir: 1,
      walkPhase: t * 4.2,
      walkAmp: 0.65,
      flashlightAngle: sweepAng,
      beamDist: 740,
      customScale: lerp(1.02, 0.9, p),
    });
    if (t >= (shot.breathAt ?? 24.4)) {
      drawColdBreathMist(targetCtx, 515, 985, (t - (shot.breathAt ?? 24.4)) * 0.85);
    }
    drawEp8CorridorCinematicAtmosphere(targetCtx, t, p, 'vault');
  } else if (shot.id === 'b8_s09b') {
    // Low tracking shot past freezing crystalline icicles, damp walls & specular water ripples
    drawEp8LabyrinthScenery(targetCtx, t, 'drops');
    drawEp8KeremCarryingAvci(targetCtx, {
      x: lerp(430, 560, p),
      y: 1505,
      t,
      faceDir: 1,
      walkPhase: t * 4.8,
      walkAmp: 0.8,
      flashlightAngle: 0.08,
      beamDist: 580,
      customScale: 1.04,
    });
    drawColdBreathMist(targetCtx, lerp(495, 620, p), 980, (t * 1.35) % 1);
    drawEp8CorridorCinematicAtmosphere(targetCtx, t, p, 'drops');
  } else if (shot.id === 'b8_s10a') {
    // Cinematic tracking shot passing swaying rusted iron holding cages along both corridor walls
    drawEp8LabyrinthScenery(targetCtx, t, 'cages');
    drawEp8KeremCarryingAvci(targetCtx, {
      x: lerp(395, 540, p),
      y: 1475,
      t,
      faceDir: 1,
      walkPhase: t * 4.6,
      walkAmp: 0.78,
      flashlightAngle: -0.64,
      beamDist: 680,
      customScale: 0.95,
    });
    drawEp8CorridorCinematicAtmosphere(targetCtx, t, p, 'cages');
  } else if (shot.id === 'b8_s10b') {
    // Cinematic tracking shot under rotting mine timber scaffolding & foreground parallax beams
    drawEp8LabyrinthScenery(targetCtx, t, 'scaffolding');
    drawEp8KeremCarryingAvci(targetCtx, {
      x: lerp(415, 565, p),
      y: 1475,
      t,
      faceDir: 1,
      walkPhase: t * 4.8,
      walkAmp: 0.8,
      flashlightAngle: -0.36,
      beamDist: 650,
      customScale: 0.95,
    });
    drawEp8CorridorCinematicAtmosphere(targetCtx, t, p, 'scaffolding');
  } else if (shot.id === 'b8_s10c') {
    // Cinematic emergence through the arched timber-and-stone corridor exit doorway into the vast chamber
    drawEp8LabyrinthScenery(targetCtx, t, 'doorway_exit');
    drawEp8KeremCarryingAvci(targetCtx, {
      x: lerp(475, 575, easeOutCubic(p)),
      y: lerp(1415, 1495, easeOutCubic(p)),
      t,
      faceDir: 1,
      walkPhase: t * 5.4,
      walkAmp: 0.9,
      flashlightAngle: -0.18,
      beamDist: 620,
      customScale: lerp(0.84, 1.02, p),
    });
    drawEp8CorridorCinematicAtmosphere(targetCtx, t, p, 'doorway_exit');
  } else if (shot.id === 'b8_s11') {
    // Just exited the corridor doorway (visible on the right!); echoing running footsteps & scraping claws surge from inside — NO tiny monsters!
    drawEp8CorridorDoorwayRight(targetCtx, t, 'ominous');
    drawEp8KeremCarryingAvci(targetCtx, {
      x: lerp(665, 365, easeOutCubic(p)),
      y: 1485,
      t,
      faceDir: -1,
      walkPhase: t * 9.8,
      walkAmp: 0.95,
      flashlightAngle: -3.02 + Math.sin(t * 14) * 0.14,
      beamDist: 620,
    });
  } else if (shot.id === 'b8_s12') {
    // Corridor doorway on right (x=765..1080), rough limestone pillar left-center, Avcı on RIGHT close to doorway, Kerem beside him!
    drawEp8CorridorDoorwayRight(targetCtx, t, 'normal');
    drawPanelRect(targetCtx, 360, 230, 185, 1280, '#141B26', 6, '#030508');
    drawSeatedWoundedAvci(targetCtx, {
      x: 695,
      y: 1475,
      t,
      flip: false,
      darkSilhouette: false,
      shoveArmAmt: 0.08,
      isTalking: false,
      talkAmp: 0,
      mouthEnabled: false,
    });
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 470,
      y: 1480,
      t,
      face: 0.56,
      pose: 'hold_flashlight',
      emotion: 'terrified',
      crouch: 0.54,
      lean: 0.08,
      drawBeltAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -0.15,
      flashlightLit: false,
    });
  } else if (shot.id === 'b8_s13') {
    // Avcı on RIGHT near entrance; NO literal hand — an eerie creeping SHADOW stretches out of the right doorway toward Avcı's shoulder!
    const lungeAt = shot.lungeAt ?? 46.85;
    const lungeP = easeOutCubic(clamp((t - lungeAt) / 2.2, 0, 1));
    drawEp8CorridorDoorwayRight(targetCtx, t, 'normal');
    drawPanelRect(targetCtx, 320, 260, 195, 1280, '#141B26', 6, '#030508');
    drawSeatedWoundedAvci(targetCtx, {
      x: 695,
      y: 1485,
      t,
      flip: false,
      darkSilhouette: false,
      shoveArmAmt: 0.25,
      isTalking: false,
      talkAmp: 0,
      mouthEnabled: false,
    });
    drawEp8CreepingShadow(targetCtx, t, lungeP, p > 0.55, false);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 455,
      y: 1495,
      t,
      face: 0.68,
      pose: p > 0.55 ? 'hold_axe_two' : 'hold_axe',
      emotion: 'terrified',
      crouch: 0.28,
      axeRaise: lerp(0.1, 0.72, p),
      drawHeldAxe: p > 0.42,
      drawBeltAxe: p <= 0.42,
    });
  } else if (shot.id === 'b8_s14') {
    // Kerem lunges forward & swings wood axe two-handed at the rotting wooden support post of that RIGHT corridor doorway ("Çat!")
    const smashAt = shot.strutSmashAt ?? 54.68;
    const hitP = t >= smashAt ? clamp((t - smashAt) / 0.9, 0, 1) : 0;
    drawEp8CorridorDoorwayRight(targetCtx, t, 'normal');
    drawEp8TimberAxeAndCollapse(targetCtx, t, 'smash', hitP);
    const swingP = clamp((t - shot.start) / Math.max(0.2, smashAt - shot.start), 0, 1);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 565,
      y: 1485,
      t,
      face: 0.62,
      pose: 'hold_axe_two',
      emotion: 'stern',
      lean: lerp(-0.12, 0.24, swingP),
      axeRaise: lerp(0.98, 0.04, easeOutCubic(swingP)),
      drawHeldAxe: true,
    });
  } else if (shot.id === 'b8_s15') {
    // Realistic jagged multi-faceted boulders & timbers crash down violently, sealing the exact corridor doorway on the right!
    const colAt = shot.collapseAt ?? 55.85;
    const colP = clamp((t - colAt) / 2.2, 0.05, 1);
    drawEp8CorridorDoorwayRight(targetCtx, t, 'normal');
    drawEp8TimberAxeAndCollapse(targetCtx, t, 'collapse', colP);
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 310,
      y: 1505,
      t,
      face: 0.72,
      pose: 'hold_axe_two',
      emotion: 'terrified',
      crouch: 0.35,
      lean: -0.14,
      axeRaise: 0.2,
      drawHeldAxe: true,
    });
  } else if (shot.id === 'b8_s16') {
    // Catching breath beside rusted prison cage holding rotted watchman bags & broken flashlight
    drawEp8RustedCageDetails(targetCtx, t, 'packs', p);
    const cOpts = {
      x: 210,
      y: 1495,
      t,
      face: 0.65,
      pose: 'hold_flashlight' as const,
      emotion: 'worried' as const,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -0.22 + Math.sin(t * 1.9) * 0.14,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 640 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.46, 0.9);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b8_s17') {
    // Tight macro beam on the scratched steel warning: "KAN KOKUSU ALIRLARSA SAKLANAMAZSIN"
    drawEp8RustedCageDetails(targetCtx, t, 'warning', p);
  } else if (shot.id === 'b8_s18a') {
    // Kerem shines beam on Avcı's dripping bloody shoulder
    drawSeatedWoundedAvci(targetCtx, {
      x: 685,
      y: 1465,
      t,
      flip: false,
      darkSilhouette: false,
      shoveArmAmt: 0,
      isTalking: false,
      talkAmp: 0,
      mouthEnabled: false,
    });
    const cOpts = {
      x: 315,
      y: 1480,
      t,
      face: 0.65,
      pose: 'hold_flashlight' as const,
      emotion: 'worried' as const,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: 0.36,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 470 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.44, 0.88);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b8_s18b') {
    // Breathless Avcı pointing down the diverging dark cavern tunnels
    drawEp8SplitPathsDetails(targetCtx, t, 'both');
    drawSeatedWoundedAvci(targetCtx, {
      x: 360,
      y: 1455,
      t,
      flip: true,
      darkSilhouette: false,
      shoveArmAmt: 0.82,
      isTalking: talkOf('avci'),
      talkAmp: talkInfo.amp,
      mouthEnabled: opts.mouthEnabled,
    });
    const cOpts = {
      x: 660,
      y: 1485,
      t,
      face: -0.45,
      pose: 'hold_flashlight' as const,
      emotion: 'worried' as const,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -2.45,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 440 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.42, 0.85);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b8_s19a') {
    // Left flooded cistern tunnel: knee-deep freezing dark water & Avcı talking
    drawEp8SplitPathsDetails(targetCtx, t, 'left');
    drawSeatedWoundedAvci(targetCtx, {
      x: 755,
      y: 1465,
      t,
      flip: false,
      darkSilhouette: false,
      shoveArmAmt: 0.72,
      isTalking: talkOf('avci'),
      talkAmp: talkInfo.amp,
      mouthEnabled: opts.mouthEnabled,
    });
    drawFlashlightCone(targetCtx, 650, 1210, 260, 860, 0.48, 0.9);
  } else if (shot.id === 'b8_s19b') {
    // Right ascending mine timber ramp with hanging iron chains & distinct fresh muddy bootprints!
    drawEp8SplitPathsDetails(targetCtx, t, 'right');
    drawSeatedWoundedAvci(targetCtx, {
      x: 265,
      y: 1465,
      t,
      flip: true,
      darkSilhouette: false,
      shoveArmAmt: 0.76,
      isTalking: talkOf('avci'),
      talkAmp: talkInfo.amp,
      mouthEnabled: opts.mouthEnabled,
    });
    drawFlashlightCone(targetCtx, 380, 1210, 835, 800, 0.48, 0.9);
  } else if (shot.id === 'b8_s20a') {
    // Dead silence: flashlight beam steady on the collapsed limestone rubble wall
    drawEp8RubbleEntityAndLook(targetCtx, t, 'silence');
    drawFlashlightCone(targetCtx, 230, 1340, 545, 985, 0.48, 0.9);
  } else if (shot.id === 'b8_s20b') {
    // Entity voice seeping from behind the collapsed rocks with dark-crimson acoustic shockwaves!
    drawEp8RubbleEntityAndLook(targetCtx, t, 'voice');
    drawFlashlightCone(targetCtx, 230, 1340, 545, 985, 0.48, 0.85);
  } else if (shot.id === 'b8_s21') {
    // Rocks visibly shift and slip while Kerem whips a suspicious sideways glare at wounded Avcı!
    drawEp8RubbleEntityAndLook(targetCtx, t, 'shift');
    drawSeatedWoundedAvci(targetCtx, {
      x: 255,
      y: 1475,
      t,
      flip: true,
      darkSilhouette: false,
      shoveArmAmt: 0.06,
      isTalking: false,
      talkAmp: 0,
      mouthEnabled: false,
    });
    const cOpts = {
      x: 685,
      y: 1485,
      t,
      face: -0.78,
      pose: 'hold_flashlight' as const,
      emotion: 'terrified' as const,
      lean: -0.05,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -2.85,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 430 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.44, 0.88);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b8_s22') {
    // Final dilemma framed cleanly above y=1020 so SEN SEÇ A/B cards stay clear below!
    drawEp8SplitPathsDetails(targetCtx, t, 'crossroads');
    drawSeatedWoundedAvci(targetCtx, {
      x: 335,
      y: 970,
      t,
      flip: true,
      darkSilhouette: false,
      shoveArmAmt: 0.1,
      isTalking: false,
      talkAmp: 0,
      mouthEnabled: false,
    });
    const aFocus = t >= 124.99 && t < 130.6;
    const bFocus = t >= 131.1 && t < 137.7;
    const sw = Math.sin(t * 1.45);
    const aimLeft = aFocus || (!bFocus && sw < 0);
    const fAngle = aimLeft ? -2.62 : -0.45;
    const cOpts = {
      x: 565,
      y: 975,
      t,
      face: aimLeft ? -0.72 : 0.72,
      pose: 'hold_flashlight' as const,
      emotion: 'terrified' as const,
      customScale: 0.74,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: fAngle,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 410 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.44, 0.88);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s01') {
    // Kanca 1a: Flashlight sweeping across wounded Avcı's bloody winter coat collar & seams
    drawEp9PocketEvidenceMacro(targetCtx, t, 'collar_sweep');
  } else if (shot.id === 'b9_s02') {
    // Kanca 1b: Macro flashlight inspection of parted inner coat pocket, yellowed sheet & iron key
    drawEp9PocketEvidenceMacro(targetCtx, t, 'coat_open');
  } else if (shot.id === 'b9_s03') {
    // Kanca 2: Kerem grounded firmly on solid stone floor raising axe in shock
    drawEp9WinchRoomMachinery(targetCtx, t, { showHatch: false, showWinch: true, leverPulled: 0, ladderLit: 0.25 });
    const cOpts = {
      x: 545,
      y: 1485,
      t,
      face: -0.35,
      pose: 'hold_axe_two' as const,
      emotion: 'shocked' as const,
      axeRaise: lerp(0.45, 0.88, easeOutCubic(p)),
      customScale: 1.16,
      drawHeldAxe: true,
    };
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s04') {
    // Sharp 0.5s tape rewind back to Ep 8 split crossroads
    drawEp8SplitPathsDetails(targetCtx, t, 'crossroads');
    drawEp9RewindOverlay(targetCtx, p, t);
  } else if (shot.id === 'b9_s05') {
    // "16. Gece · Siz B Dediniz" — swift turn right away from icy water toward chained ramp
    drawEp8SplitPathsDetails(targetCtx, t, 'right');
    const walkPh = t * 6.4;
    const cOpts = {
      x: lerp(510, 680, easeOutCubic(p)),
      y: 995,
      t,
      face: 0.72,
      pose: 'hold_flashlight' as const,
      emotion: 'stern' as const,
      walkPhase: walkPh,
      walkAmp: 0.85,
      customScale: 0.78,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -0.34,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 440 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.44, 0.86);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s06') {
    // Refusing icy cistern water while rocks tremble, stepping onto right rock passage
    drawEp8SplitPathsDetails(targetCtx, t, 'right');
    const walkPh = t * 5.8;
    const cOpts = {
      x: lerp(640, 825, easeOutCubic(p)),
      y: 995,
      t,
      face: 0.76,
      pose: 'hold_flashlight' as const,
      emotion: 'worried' as const,
      walkPhase: walkPh,
      walkAmp: 0.8,
      customScale: 0.76,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -0.32,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 460 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.44, 0.88);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s07') {
    // Kerem glances warily back at wounded Avcı while gripping axe on lower chain-suspended ramp
    drawEp9TimberRampAndChains(targetCtx, t, {
      footprints: true,
      chainsSway: 0.35,
      breakAmt: 0,
      collapseAmt: 0,
      beamAngle: -0.45,
    });
    const avciX = 255;
    const keremX = 435;
    drawChar(targetCtx, AVCI_YARALI_SAPKASIZ, {
      x: avciX,
      y: getEp9RampY(avciX),
      t,
      face: 0.52,
      pose: 'shiver',
      emotion: 'tired',
      lean: 0.14,
      bloodyShoulder: true,
      customScale: 1.0,
    });
    const cOpts = {
      x: keremX,
      y: getEp9RampY(keremX),
      t,
      face: lerp(-0.62, -0.38, p),
      pose: 'hold_flashlight' as const,
      emotion: 'stern' as const,
      lean: -0.04,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: lerp(-2.6, -2.2, p),
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 420 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.44, 0.88);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s08') {
    // Supporting wounded Avcı on lower chain-hung ramp while holding axe tight
    drawEp9TimberRampAndChains(targetCtx, t, {
      footprints: true,
      chainsSway: 0.45,
      breakAmt: 0,
      collapseAmt: 0,
      beamAngle: -0.42,
    });
    const avciX = lerp(290, 360, p);
    const keremX = lerp(390, 465, p);
    const walkPh = t * 4.6;
    drawChar(targetCtx, AVCI_YARALI_SAPKASIZ, {
      x: avciX,
      y: getEp9RampY(avciX),
      t,
      face: 0.62,
      pose: 'shiver',
      emotion: 'tired',
      walkPhase: walkPh + 0.4,
      walkAmp: 0.52,
      lean: 0.2,
      bloodyShoulder: true,
      customScale: 0.98,
    });
    const cOpts = {
      x: keremX,
      y: getEp9RampY(keremX),
      t,
      face: 0.64,
      pose: 'hold_flashlight' as const,
      emotion: 'worried' as const,
      walkPhase: walkPh,
      walkAmp: 0.58,
      lean: 0.16,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -0.48,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 490 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.44, 0.88);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s09') {
    // Boot-level tracking of muddy bare human footprints directly on the wet wooden planks
    drawEp9TimberRampAndChains(targetCtx, t, {
      footprints: true,
      chainsSway: 0.48,
      breakAmt: 0,
      collapseAmt: 0,
      beamAngle: -0.35,
    });
    const stepX = lerp(355, 535, p);
    const walkPh = t * 5.2;
    drawChar(targetCtx, AVCI_YARALI_SAPKASIZ, {
      x: stepX - 90,
      y: getEp9RampY(stepX - 90),
      t,
      face: 0.65,
      pose: 'shiver',
      emotion: 'tired',
      walkPhase: walkPh + 0.5,
      walkAmp: 0.62,
      lean: 0.22,
      bloodyShoulder: true,
      customScale: 0.98,
    });
    const cOpts = {
      x: stepX,
      y: getEp9RampY(stepX),
      t,
      face: 0.65,
      pose: 'hold_flashlight' as const,
      emotion: 'worried' as const,
      walkPhase: walkPh,
      walkAmp: 0.68,
      lean: 0.2,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: 0.28,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 420 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.46, 0.92);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s10') {
    // Steep climb up the slippery chain-suspended timber ramp
    drawEp9TimberRampAndChains(targetCtx, t, {
      footprints: true,
      chainsSway: 0.55,
      breakAmt: 0,
      collapseAmt: 0,
      beamAngle: -0.45,
    });
    const climbX = lerp(420, 610, p);
    const walkPh = t * 5.4;
    drawChar(targetCtx, AVCI_YARALI_SAPKASIZ, {
      x: climbX - 95,
      y: getEp9RampY(climbX - 95),
      t,
      face: 0.65,
      pose: 'shiver',
      emotion: 'tired',
      walkPhase: walkPh + 0.5,
      walkAmp: 0.65,
      lean: 0.22,
      bloodyShoulder: true,
      customScale: 0.96,
    });
    const cOpts = {
      x: climbX,
      y: getEp9RampY(climbX),
      t,
      face: 0.65,
      pose: 'hold_flashlight' as const,
      emotion: 'worried' as const,
      walkPhase: walkPh,
      walkAmp: 0.72,
      lean: 0.22,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -0.46,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 520 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.44, 0.88);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s11') {
    // Heavy rusted ceiling chains clanking & casting moving shadows across stone wall in flashlight beam
    drawEp9TimberRampAndChains(targetCtx, t, {
      footprints: true,
      chainsSway: 1.25,
      breakAmt: 0,
      collapseAmt: 0,
      beamAngle: -0.38 + Math.sin(t * 2.2) * 0.22,
      castChainWallShadows: true,
    });
    drawChar(targetCtx, AVCI_YARALI_SAPKASIZ, {
      x: 375,
      y: getEp9RampY(375),
      t,
      face: 0.55,
      pose: 'shiver',
      emotion: 'worried',
      lean: 0.16,
      bloodyShoulder: true,
      customScale: 0.96,
    });
    const cOpts = {
      x: 490,
      y: getEp9RampY(490),
      t,
      face: 0.52,
      pose: 'hold_flashlight' as const,
      emotion: 'worried' as const,
      lean: 0.14,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -0.48 + Math.sin(t * 2.2) * 0.18,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 640 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.48, 0.92);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s12') {
    // Halfway across the chasm bridge: tense footing on narrow wet planks
    drawEp9TimberRampAndChains(targetCtx, t, {
      footprints: true,
      chainsSway: 0.95,
      breakAmt: 0,
      collapseAmt: 0,
      beamAngle: -0.32,
    });
    const avciX = lerp(410, 445, p);
    const keremX = lerp(520, 560, p);
    drawChar(targetCtx, AVCI_YARALI_SAPKASIZ, {
      x: avciX,
      y: getEp9RampY(avciX),
      t,
      face: 0.58,
      pose: 'shiver',
      emotion: 'terrified',
      lean: 0.2,
      bloodyShoulder: true,
      customScale: 0.96,
    });
    const cOpts = {
      x: keremX,
      y: getEp9RampY(keremX),
      t,
      face: 0.55,
      pose: 'hold_flashlight' as const,
      emotion: 'worried' as const,
      lean: 0.16,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -0.36,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 520 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.44, 0.88);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s13') {
    // Mid-ramp rotten planks snap in two with jolt & falling splinters at 35.28s!
    const snapProg = t >= 35.28 ? clamp((t - 35.28) / 0.95, 0, 1) : 0;
    const joltY = snapProg > 0 ? Math.sin(Math.min(1, snapProg * 2) * Math.PI) * 20 : 0;
    drawEp9TimberRampAndChains(targetCtx, t, {
      footprints: false,
      chainsSway: 1.35,
      breakAmt: snapProg,
      collapseAmt: 0,
      beamAngle: -0.25,
    });
    drawChar(targetCtx, AVCI_YARALI_SAPKASIZ, {
      x: 420,
      y: getEp9RampY(420) + joltY * 0.6,
      t,
      face: 0.5,
      pose: 'shiver',
      emotion: 'terrified',
      lean: 0.2 + snapProg * 0.12,
      bloodyShoulder: true,
      customScale: 0.96,
    });
    const cOpts = {
      x: 560,
      y: getEp9RampY(560) + joltY * 0.9,
      t,
      face: 0.4,
      pose: 'hold_flashlight' as const,
      emotion: 'terrified' as const,
      crouch: snapProg * 0.36,
      lean: 0.14,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -0.18 + snapProg * 0.35,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 520 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.45, 0.88);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s14') {
    // Flashlight sweeps upward to dark ceiling beams as pitch-black living shadow stretches downward!
    drawEp9TimberRampAndChains(targetCtx, t, {
      footprints: false,
      chainsSway: 1.45,
      breakAmt: 0.72,
      collapseAmt: 0,
      beamAngle: -1.12,
    });
    drawEp9ShadowEntityAndChainCombat(targetCtx, t, 'ceiling_stretch', p);
    drawChar(targetCtx, AVCI_YARALI_SAPKASIZ, {
      x: 345,
      y: getEp9RampY(345),
      t,
      face: 0.55,
      pose: 'shiver',
      emotion: 'terrified',
      headTilt: -0.25,
      bloodyShoulder: true,
      customScale: 0.96,
    });
    const cOpts = {
      x: 465,
      y: getEp9RampY(465),
      t,
      face: 0.62,
      pose: 'hold_flashlight' as const,
      emotion: 'terrified' as const,
      headTilt: -0.32,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -1.12,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 720 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.48, 0.94);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s15') {
    // Pitch-black elongated shadow entity leaps onto hanging chains stretching down toward them!
    drawEp9TimberRampAndChains(targetCtx, t, {
      footprints: false,
      chainsSway: 1.65,
      breakAmt: 0.8,
      collapseAmt: 0,
      beamAngle: -0.95,
    });
    drawEp9ShadowEntityAndChainCombat(targetCtx, t, 'lunge', p);
    drawChar(targetCtx, AVCI_YARALI_SAPKASIZ, {
      x: 345,
      y: getEp9RampY(345),
      t,
      face: 0.58,
      pose: 'shiver',
      emotion: 'terrified',
      bloodyShoulder: true,
      customScale: 0.96,
    });
    const cOpts = {
      x: 465,
      y: getEp9RampY(465),
      t,
      face: 0.65,
      pose: 'hold_flashlight' as const,
      emotion: 'terrified' as const,
      headTilt: -0.22,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -0.92,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 640 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.46, 0.92);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s16') {
    // Kerem planted solidly on ramp winding wood axe backward toward taut chain link
    const hitP = clamp((t - 44.5) / (49.25 - 44.5), 0, 1);
    drawEp9TimberRampAndChains(targetCtx, t, {
      footprints: false,
      chainsSway: 1.75,
      breakAmt: 0.85,
      collapseAmt: 0,
      beamAngle: -0.5,
    });
    drawEp9ShadowEntityAndChainCombat(targetCtx, t, 'strike', 0);
    drawChar(targetCtx, AVCI_YARALI_SAPKASIZ, {
      x: 345,
      y: getEp9RampY(345),
      t,
      face: 0.58,
      pose: 'shiver',
      emotion: 'terrified',
      bloodyShoulder: true,
      customScale: 0.96,
    });
    const cOpts = {
      x: 495,
      y: getEp9RampY(495),
      t,
      face: 0.72,
      pose: 'hold_axe_two' as const,
      emotion: 'stern' as const,
      lean: lerp(-0.18, 0.14, hitP),
      axeRaise: lerp(0.28, 0.96, hitP),
      customScale: 1.04,
      drawHeldAxe: true,
    };
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s17') {
    // Exact axe strike shearing taut rusted chain link ("Çın!" peak at 49.32s + sparks!)
    const afterStrike = clamp((t - 49.32) / 0.65, 0, 1);
    drawEp9TimberRampAndChains(targetCtx, t, {
      footprints: false,
      chainsSway: 1.95,
      breakAmt: 0.88,
      collapseAmt: 0,
      beamAngle: -0.5,
    });
    drawEp9ShadowEntityAndChainCombat(targetCtx, t, 'strike', afterStrike);
    const cOpts = {
      x: 505,
      y: getEp9RampY(505),
      t,
      face: 0.74,
      pose: 'hold_axe_two' as const,
      emotion: 'stern' as const,
      lean: lerp(0.16, 0.28, afterStrike),
      axeRaise: lerp(0.96, 0.26, afterStrike),
      customScale: 1.06,
      drawHeldAxe: true,
    };
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
    if (t >= 49.3) {
      drawEp9StrikeSparks(targetCtx, 645, 965, Math.max(0.08, afterStrike));
    }
  } else if (shot.id === 'b9_s18') {
    // Real physics: upper chain stump recoils & severed lower chain + entangled black shadow fall together into abyss!
    drawEp9TimberRampAndChains(targetCtx, t, {
      footprints: false,
      chainsSway: 1.55,
      breakAmt: 0.92,
      collapseAmt: 0,
      beamAngle: 0.22,
    });
    drawEp9ShadowEntityAndChainCombat(targetCtx, t, 'whip', p);
    drawChar(targetCtx, AVCI_YARALI_SAPKASIZ, {
      x: 615,
      y: getEp9RampY(615),
      t,
      face: -0.25,
      pose: 'shiver',
      emotion: 'terrified',
      bloodyShoulder: true,
      customScale: 0.94,
    });
    const cOpts = {
      x: 725,
      y: getEp9RampY(725),
      t,
      face: -0.68,
      pose: 'hold_flashlight' as const,
      emotion: 'terrified' as const,
      lean: 0.08,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: 2.35,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 560 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.44, 0.88);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s19') {
    // Suspended timber ramp planks snap away & fall into the pit behind them, leaving ONLY bare empty chains swaying!
    const colAmt = t >= 56.55 ? clamp((t - 56.55) / 1.8, 0, 1) : 0.08;
    drawEp9WinchRoomMachinery(targetCtx, t, { showHatch: false, showWinch: true, leverPulled: 0, ladderLit: 0.15 });
    drawEp9RampCollapseDebris(targetCtx, t, colAmt);
    // Avcı being pulled over the back-right stone pit curb onto solid terrace
    drawChar(targetCtx, AVCI_YARALI_SAPKASIZ, {
      x: lerp(725, 635, easeOutCubic(p)),
      y: lerp(1360, 1415, easeOutCubic(p)),
      t,
      face: -0.55,
      pose: 'shiver',
      emotion: 'terrified',
      lean: -0.22,
      bloodyShoulder: true,
      customScale: 0.98,
    });
    const cOpts = {
      x: lerp(515, 465, easeOutCubic(p)),
      y: 1455,
      t,
      face: 0.68,
      pose: 'hold_flashlight' as const,
      emotion: 'terrified' as const,
      lean: -0.14,
      crouch: 0.42,
      drawBeltAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: 0.15,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 460 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.44, 0.85);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s20') {
    // Realistic haul onto solid stone terrace: Kerem braced firmly on stone floor pulls Avcı over the lip!
    drawEp9WinchRoomMachinery(targetCtx, t, { showHatch: false, showWinch: true, leverPulled: 0, ladderLit: 0.15 });
    drawEp9RampCollapseDebris(targetCtx, t, 1.0);
    drawChar(targetCtx, AVCI_YARALI_SAPKASIZ, {
      x: lerp(645, 505, easeOutCubic(p)),
      y: lerp(1415, 1465, easeOutCubic(p)),
      t,
      face: -0.45,
      pose: 'shiver',
      emotion: 'tired',
      lean: -0.24,
      bloodyShoulder: true,
    });
    const cOpts = {
      x: lerp(455, 365, easeOutCubic(p)),
      y: 1465,
      t,
      face: 0.65,
      pose: 'hold_flashlight' as const,
      emotion: 'terrified' as const,
      lean: -0.16,
      crouch: lerp(0.45, 0.14, p),
      drawBeltAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: 0.1,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 480 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.44, 0.85);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s21') {
    // Wide reveal: high-vaulted stone winch room swept by Kerem's tactical flashlight
    drawEp9WinchRoomMachinery(targetCtx, t, { showHatch: true, showWinch: true, leverPulled: 0, ladderLit: 0.55 });
    const sweep = -0.75 + Math.sin(p * Math.PI) * 0.55;
    const cOpts = {
      x: 315,
      y: 1470,
      t,
      face: 0.55,
      pose: 'hold_flashlight' as const,
      emotion: 'worried' as const,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: sweep,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 760 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.48, 0.92);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s22') {
    // Flashlight beam shines directly up ladder onto the heavy snow-framed sliding iron ceiling hatch
    drawEp9WinchRoomMachinery(targetCtx, t, { showHatch: true, showWinch: false, leverPulled: 0, ladderLit: 1.0 });
    const cOpts = {
      x: 270,
      y: 1475,
      t,
      face: 0.25,
      pose: 'hold_flashlight' as const,
      emotion: 'worried' as const,
      headTilt: -0.35,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -1.32,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 860 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.44, 0.95);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s23') {
    // Spotlight on floor-mounted winch brake lever & giant wire-netted ("tel file") counterweight boulder!
    drawEp9WinchRoomMachinery(targetCtx, t, { showHatch: false, showWinch: true, leverPulled: 0, ladderLit: 0.25 });
    const cOpts = {
      x: 255,
      y: 1475,
      t,
      face: 0.72,
      pose: 'hold_flashlight' as const,
      emotion: 'shocked' as const,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -0.34,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 760 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.46, 0.94);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s24') {
    // Gasping Avcı slumps against wall; detailed winter coat lapels part open showing inner pocket key & note
    drawEp9WinchRoomMachinery(targetCtx, t, { showHatch: false, showWinch: true, leverPulled: 0, ladderLit: 0.15 });
    drawSeatedWoundedAvci(targetCtx, {
      x: 345,
      y: 1480,
      t,
      flip: true,
      darkSilhouette: false,
      shoveArmAmt: 0.04,
      isTalking: false,
      talkAmp: 0,
      mouthEnabled: false,
      openPocket: true,
    });
    const cOpts = {
      x: 685,
      y: 1495,
      t,
      face: -0.74,
      pose: 'hold_flashlight' as const,
      emotion: 'worried' as const,
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -2.74,
      flashlightLit: true,
    };
    const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 430 });
    drawFlashlightCone(targetCtx, beam.sx, beam.sy, beam.tx, beam.ty, 0.44, 0.88);
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s25') {
    // Macro inspection: yellowed notebook sheet & heavy iron key peeking out of torn inner coat pocket
    drawEp9PocketEvidenceMacro(targetCtx, t, 'coat_open');
  } else if (shot.id === 'b9_s26') {
    // Unfolded notebook sheet revealing EXACT Episode 4 "BEKÇİ KURALLARI" handwriting match!
    drawEp9PocketEvidenceMacro(targetCtx, t, 'rules_compare');
  } else if (shot.id === 'b9_s27') {
    // Kerem raises his wood axe in defensive stance towering over slumped Avcı on solid stone floor
    drawEp9WinchRoomMachinery(targetCtx, t, { showHatch: false, showWinch: true, leverPulled: 0, ladderLit: 0.2 });
    drawSeatedWoundedAvci(targetCtx, {
      x: 275,
      y: 1475,
      t,
      flip: true,
      darkSilhouette: false,
      shoveArmAmt: 0.12,
      isTalking: false,
      talkAmp: 0,
      mouthEnabled: false,
      openPocket: true,
    });
    const cOpts = {
      x: 620,
      y: 1485,
      t,
      face: -0.76,
      pose: 'hold_axe_two' as const,
      emotion: 'stern' as const,
      axeRaise: easeOutCubic(p) * 0.86,
      customScale: 1.08,
      drawHeldAxe: true,
    };
    drawChar(targetCtx, KEREM_BROWN_JACKET, cOpts);
  } else if (shot.id === 'b9_s28') {
    // Dead-silent BGM cut close-up on Kerem's face & raised axe: "Kimsin sen? Bu anahtar ne?"
    drawEp9WinchRoomMachinery(targetCtx, t, { showHatch: false, showWinch: false, leverPulled: 0, ladderLit: 0.12 });
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 635,
      y: 1485,
      t,
      face: -0.78,
      pose: 'hold_axe_two',
      emotion: 'stern',
      axeRaise: 0.84,
      isTalking: talkOf('kerem'),
      talkAmp: talkInfo.amp,
      mouthEnabled: opts.mouthEnabled,
      customScale: 1.15,
      drawHeldAxe: true,
    });
  } else if (shot.id === 'b9_s29') {
    // Avcı's painful confession 1: first watchman 40 years ago, inner pocket key & note visible
    drawEp9WinchRoomMachinery(targetCtx, t, { showHatch: false, showWinch: false, leverPulled: 0, ladderLit: 0.12 });
    drawSeatedWoundedAvci(targetCtx, {
      x: 330,
      y: 1485,
      t,
      flip: true,
      darkSilhouette: false,
      shoveArmAmt: 0.08,
      isTalking: talkOf('avci'),
      talkAmp: talkInfo.amp,
      mouthEnabled: opts.mouthEnabled,
      openPocket: true,
    });
  } else if (shot.id === 'b9_s30') {
    // Over-shoulder medium shot: "O geceden sağ kurtulan tek kişiydim."
    drawEp9WinchRoomMachinery(targetCtx, t, { showHatch: false, showWinch: true, leverPulled: 0, ladderLit: 0.15 });
    drawSeatedWoundedAvci(targetCtx, {
      x: 300,
      y: 1480,
      t,
      flip: true,
      darkSilhouette: false,
      shoveArmAmt: 0.16,
      isTalking: talkOf('avci'),
      talkAmp: talkInfo.amp,
      mouthEnabled: opts.mouthEnabled,
      openPocket: true,
    });
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 660,
      y: 1490,
      t,
      face: -0.76,
      pose: 'hold_axe_two',
      emotion: 'shocked',
      axeRaise: 0.65,
      customScale: 1.08,
      drawHeldAxe: true,
    });
  } else if (shot.id === 'b9_s31') {
    // Wide-medium confession: "Kuralları da sizin gibi gençler ölmesin diye deftere ben yazdım."
    drawEp9WinchRoomMachinery(targetCtx, t, { showHatch: true, showWinch: false, leverPulled: 0, ladderLit: 0.4 });
    drawSeatedWoundedAvci(targetCtx, {
      x: 295,
      y: 1480,
      t,
      flip: true,
      darkSilhouette: false,
      shoveArmAmt: 0.22,
      isTalking: talkOf('avci'),
      talkAmp: talkInfo.amp,
      mouthEnabled: opts.mouthEnabled,
      openPocket: true,
    });
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 680,
      y: 1485,
      t,
      face: -0.74,
      pose: 'hold_axe_two',
      emotion: 'worried',
      axeRaise: 0.42,
      drawHeldAxe: true,
    });
  } else if (shot.id === 'b9_s32') {
    // Avcı pointing up toward snowy ceiling hatch: "Bu anahtar tepedeki kapağı açar..."
    drawEp9WinchRoomMachinery(targetCtx, t, { showHatch: true, showWinch: false, leverPulled: 0, ladderLit: 0.72 });
    drawSeatedWoundedAvci(targetCtx, {
      x: 270,
      y: 1475,
      t,
      flip: true,
      darkSilhouette: false,
      shoveArmAmt: 0.45,
      isTalking: talkOf('avci'),
      talkAmp: talkInfo.amp,
      mouthEnabled: opts.mouthEnabled,
      openPocket: true,
    });
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 690,
      y: 1485,
      t,
      face: -0.72,
      pose: 'hold_axe_two',
      emotion: 'shocked',
      axeRaise: 0.36,
      drawHeldAxe: true,
    });
  } else if (shot.id === 'b9_s33') {
    // Avcı urgent warning pointing toward floor-mounted winch lever & giant wire-netted boulder!
    drawEp9WinchRoomMachinery(targetCtx, t, { showHatch: false, showWinch: true, leverPulled: 0, ladderLit: 0.3 });
    drawSeatedWoundedAvci(targetCtx, {
      x: 295,
      y: 1480,
      t,
      flip: true,
      darkSilhouette: false,
      shoveArmAmt: 0.68,
      isTalking: talkOf('avci'),
      talkAmp: talkInfo.amp,
      mouthEnabled: opts.mouthEnabled,
      openPocket: true,
    });
    drawChar(targetCtx, KEREM_BROWN_JACKET, {
      x: 710,
      y: 1485,
      t,
      face: -0.45,
      pose: 'hold_flashlight',
      emotion: 'terrified',
      drawHeldAxe: true,
      drawHeldFlashlight: true,
      flashlightAngle: -0.35,
      flashlightLit: true,
    });
  } else if (shot.id === 'b9_s34') {
    // Vertigo downward look into pit: chains thrashing violently in pitch darkness
    drawEp9AbyssClimbAndAhmet(targetCtx, t, 'b9_s34', {
      yShift: 20,
      showAhmet: false,
      handsCount: 2,
    });
  } else if (shot.id === 'b9_s35') {
    // Dark shadow silhouettes climbing rapidly up the pit chains + "Tırmanıyorlar!"
    drawEp9AbyssClimbAndAhmet(targetCtx, t, 'b9_s35', {
      yShift: 0,
      showAhmet: false,
      handsCount: 6,
    });
  } else if (shot.id === 'b9_s36') {
    // Freezing mist billowing upward & crimson acoustic waves from UNSEEN Ahmet's -2 pitch voice (NO visual Ahmet!)
    drawEp9AbyssClimbAndAhmet(targetCtx, t, 'b9_s36', {
      yShift: -40,
      showAhmet: false,
      voiceWaves: true,
      handsCount: 7,
    });
  } else if (shot.id === 'b9_s37') {
    // Dark smoky shadow hands & silhouettes latching onto stone pit rim just seconds away!
    drawEp9AbyssClimbAndAhmet(targetCtx, t, 'b9_s37', {
      yShift: -240,
      showAhmet: false,
      handsCount: 8,
      rimGrabAmt: easeOutCubic(p),
    });
  } else if (shot.id === 'b9_s38') {
    // Final dilemma cleanly framed above y=1020 so SEN SEÇ A/B cards stay crisp below
    const aFocus = t >= 152.35 && t < 157.82;
    const bFocus = t >= 158.02 && t < 163.48;
    drawEp9FinalChoiceDilemma(targetCtx, t, aFocus, bFocus);
  }

  targetCtx.restore();

  // Screen-space Episode 9 opening horror hook title ("AVCININ BÜYÜK SIRRI", NO border/box)
  if (shot.id.startsWith('b9_') && t <= 4.82) {
    drawEp9TopHookBanner(targetCtx, t);
  }

  // Screen-space Episode 8 opening horror hook title ("40 YILLIK YERALTI LABİRENTİ", NO border/box)
  if (shot.id.startsWith('b8_') && t <= 5.2) {
    drawEp8TopHookBanner(targetCtx, t);
  }

  // Screen-space Episode 7 opening 3-second high-contrast horror hook banner ("40 YILLIK MÜHÜR KIRILDI")
  if (shot.id.startsWith('b7_') && t <= 3.45) {
    drawEp7TopHookBanner(targetCtx, t);
  }

  // Render Episode 9 SEN SEÇ (A / B) choice cards in screen-space once choices are spoken (152.35s+)
  if (shot.id === 'b9_s38' && t >= 152.35) {
    const aActive = t >= 152.35 && t < 157.82;
    const bActive = t >= 158.02 && t < 163.48;

    drawPanelRect(
      targetCtx,
      90,
      1035,
      900,
      215,
      aActive ? 'rgba(242,193,78,0.24)' : 'rgba(8,12,24,0.92)',
      aActive ? 6 : 4,
      aActive ? PAL.gold : '#2B385B'
    );

    drawPanelRect(targetCtx, 126, 1088, 102, 102, PAL.gold, 3);
    targetCtx.fillStyle = '#14110A';
    targetCtx.font = '900 68px Impact, sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.fillText('A', 177, 1164);

    targetCtx.fillStyle = '#FFF6DC';
    targetCtx.font = 'bold 33px "Segoe UI", sans-serif';
    targetCtx.textAlign = 'left';
    targetCtx.fillText('Anahtarı al, tepedeki kapağı aç', 262, 1122);
    targetCtx.fillStyle = PAL.gold;
    targetCtx.font = '900 39px Impact, sans-serif';
    targetCtx.fillText('KARLI YÜZEYE KAÇ (Kuyuyu açık bırak)', 262, 1184);

    drawPanelRect(
      targetCtx,
      90,
      1275,
      900,
      215,
      bActive ? 'rgba(214,40,57,0.24)' : 'rgba(8,12,24,0.92)',
      bActive ? 6 : 4,
      bActive ? PAL.bloodBright : '#2B385B'
    );

    drawPanelRect(targetCtx, 126, 1328, 102, 102, PAL.blood, 3);
    targetCtx.fillStyle = '#FFFFFF';
    targetCtx.font = '900 68px Impact, sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.fillText('B', 177, 1404);

    targetCtx.fillStyle = '#FFF6DC';
    targetCtx.font = 'bold 33px "Segoe UI", sans-serif';
    targetCtx.textAlign = 'left';
    targetCtx.fillText('Kaçma, vinç koluna asılıp taşı düşür', 262, 1362);
    targetCtx.fillStyle = '#FF5C6B';
    targetCtx.font = '900 39px Impact, sans-serif';
    targetCtx.fillText('KUYUYU SONSUZA DEK MÜHÜRLE', 262, 1424);
  }

  // Render Episode 8 SEN SEÇ (A / B) choice cards in screen-space once choices are spoken (124.85s+)
  if (shot.id === 'b8_s22' && t >= 124.85) {
    const aActive = t >= 124.99 && t < 130.6;
    const bActive = t >= 131.1 && t < 137.7;

    drawPanelRect(
      targetCtx,
      90,
      1035,
      900,
      215,
      aActive ? 'rgba(242,193,78,0.24)' : 'rgba(8,12,24,0.92)',
      aActive ? 6 : 4,
      aActive ? PAL.gold : '#2B385B'
    );

    drawPanelRect(targetCtx, 126, 1088, 102, 102, PAL.gold, 3);
    targetCtx.fillStyle = '#14110A';
    targetCtx.font = '900 68px Impact, sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.fillText('A', 177, 1164);

    targetCtx.fillStyle = '#FFF6DC';
    targetCtx.font = 'bold 34px "Segoe UI", sans-serif';
    targetCtx.textAlign = 'left';
    targetCtx.fillText('Avcıyı sırtla, karanlık buz gibi', 262, 1122);
    targetCtx.fillStyle = PAL.gold;
    targetCtx.font = '900 41px Impact, sans-serif';
    targetCtx.fillText('SUYUN İÇİNE GİR', 262, 1184);

    drawPanelRect(
      targetCtx,
      90,
      1275,
      900,
      215,
      bActive ? 'rgba(214,40,57,0.24)' : 'rgba(8,12,24,0.92)',
      bActive ? 6 : 4,
      bActive ? PAL.bloodBright : '#2B385B'
    );

    drawPanelRect(targetCtx, 126, 1328, 102, 102, PAL.blood, 3);
    targetCtx.fillStyle = '#FFFFFF';
    targetCtx.font = '900 68px Impact, sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.fillText('B', 177, 1404);

    targetCtx.fillStyle = '#FFF6DC';
    targetCtx.font = 'bold 34px "Segoe UI", sans-serif';
    targetCtx.textAlign = 'left';
    targetCtx.fillText('Avcıya güvenme, izlerin olduğu', 262, 1362);
    targetCtx.fillStyle = '#FF5C6B';
    targetCtx.font = '900 41px Impact, sans-serif';
    targetCtx.fillText('ZİNCİRLİ RAMPAYA TIRMAN', 262, 1424);
  }

  // Render Episode 7 SEN SEÇ (A / B) choice cards in screen-space once choices are spoken (85.8s+)
  if (shot.id === 'b7_s18' && t >= 85.8) {
    const aActive = t >= 85.82 && t < 90.45;
    const bActive = t >= 90.85 && t < 96.15;

    drawPanelRect(
      targetCtx,
      90,
      1035,
      900,
      215,
      aActive ? 'rgba(242,193,78,0.24)' : 'rgba(8,12,24,0.92)',
      aActive ? 6 : 4,
      aActive ? PAL.gold : '#2B385B'
    );

    drawPanelRect(targetCtx, 126, 1088, 102, 102, PAL.gold, 3);
    targetCtx.fillStyle = '#14110A';
    targetCtx.font = '900 68px Impact, sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.fillText('A', 177, 1164);

    targetCtx.fillStyle = '#FFF6DC';
    targetCtx.font = 'bold 34px "Segoe UI", sans-serif';
    targetCtx.textAlign = 'left';
    targetCtx.fillText('Avcıyı bırak, baltayla kapağı zorla', 262, 1122);
    targetCtx.fillStyle = PAL.gold;
    targetCtx.font = '900 41px Impact, sans-serif';
    targetCtx.fillText('CANINI KURTARIP KÖYE KAÇ', 262, 1184);

    drawPanelRect(
      targetCtx,
      90,
      1275,
      900,
      215,
      bActive ? 'rgba(214,40,57,0.24)' : 'rgba(8,12,24,0.92)',
      bActive ? 6 : 4,
      bActive ? PAL.bloodBright : '#2B385B'
    );

    drawPanelRect(targetCtx, 126, 1328, 102, 102, PAL.blood, 3);
    targetCtx.fillStyle = '#FFFFFF';
    targetCtx.font = '900 68px Impact, sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.fillText('B', 177, 1404);

    targetCtx.fillStyle = '#FFF6DC';
    targetCtx.font = 'bold 34px "Segoe UI", sans-serif';
    targetCtx.textAlign = 'left';
    targetCtx.fillText('Avcıyı sırtla, kırık mührün arkasındaki', 262, 1362);
    targetCtx.fillStyle = '#FF5C6B';
    targetCtx.font = '900 41px Impact, sans-serif';
    targetCtx.fillText('KARANLIK TÜNELE GİR VE ÇIKIŞ ARA', 262, 1424);
  }

  // Render Episode 6 SEN SEÇ (A / B) choice cards in screen-space once choices are spoken (156.9s+)
  if (shot.id === 'b6_s27' && t >= 156.9) {
    const aActive = t >= 156.9 && t < 161.0;
    const bActive = t >= 161.4 && t < 165.9;

    drawPanelRect(
      targetCtx,
      90,
      1035,
      900,
      215,
      aActive ? 'rgba(242,193,78,0.24)' : 'rgba(8,12,24,0.92)',
      aActive ? 6 : 4,
      aActive ? PAL.gold : '#2B385B'
    );

    drawPanelRect(targetCtx, 126, 1088, 102, 102, PAL.gold, 3);
    targetCtx.fillStyle = '#14110A';
    targetCtx.font = '900 68px Impact, sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.fillText('A', 177, 1164);

    targetCtx.fillStyle = '#FFF6DC';
    targetCtx.font = 'bold 34px "Segoe UI", sans-serif';
    targetCtx.textAlign = 'left';
    targetCtx.fillText('Baltayla kilidi kır, mahsen kapağını', 262, 1122);
    targetCtx.fillStyle = PAL.gold;
    targetCtx.font = '900 41px Impact, sans-serif';
    targetCtx.fillText('AÇ VE AŞAĞI İN', 262, 1184);

    drawPanelRect(
      targetCtx,
      90,
      1275,
      900,
      215,
      bActive ? 'rgba(214,40,57,0.24)' : 'rgba(8,12,24,0.92)',
      bActive ? 6 : 4,
      bActive ? PAL.bloodBright : '#2B385B'
    );

    drawPanelRect(targetCtx, 126, 1328, 102, 102, PAL.blood, 3);
    targetCtx.fillStyle = '#FFFFFF';
    targetCtx.font = '900 68px Impact, sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.fillText('B', 177, 1404);

    targetCtx.fillStyle = '#FFF6DC';
    targetCtx.font = 'bold 34px "Segoe UI", sans-serif';
    targetCtx.textAlign = 'left';
    targetCtx.fillText('Gece kalma, mahseni bırak ve', 262, 1362);
    targetCtx.fillStyle = '#FF5C6B';
    targetCtx.font = '900 41px Impact, sans-serif';
    targetCtx.fillText('KARANLIKTA KULÜBENE DÖN', 262, 1424);
  }

  // Render Episode 5 SEN SEÇ (A / B) choice cards in screen-space once choices are spoken (164.4s+), pushing subtitles safely to 1665
  if (shot.id === 'b5_s16' && t >= 164.4) {
    const aActive = t >= 164.45 && t < 169.3;
    const bActive = t >= 169.75 && t < 174.1;

    drawPanelRect(
      targetCtx,
      90,
      1035,
      900,
      215,
      aActive ? 'rgba(242,193,78,0.24)' : 'rgba(8,12,24,0.92)',
      aActive ? 6 : 4,
      aActive ? PAL.gold : '#2B385B'
    );

    drawPanelRect(targetCtx, 126, 1088, 102, 102, PAL.gold, 3);
    targetCtx.fillStyle = '#14110A';
    targetCtx.font = '900 68px Impact, sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.fillText('A', 177, 1164);

    targetCtx.fillStyle = '#FFF6DC';
    targetCtx.font = 'bold 34px "Segoe UI", sans-serif';
    targetCtx.textAlign = 'left';
    targetCtx.fillText('Kulübeden çıkma, baltayı kaldır ve', 262, 1122);
    targetCtx.fillStyle = PAL.gold;
    targetCtx.font = '900 41px Impact, sans-serif';
    targetCtx.fillText('KİLİDİ AÇANI İÇERİDE BEKLE', 262, 1184);

    drawPanelRect(
      targetCtx,
      90,
      1275,
      900,
      215,
      bActive ? 'rgba(214,40,57,0.24)' : 'rgba(8,12,24,0.92)',
      bActive ? 6 : 4,
      bActive ? PAL.bloodBright : '#2B385B'
    );

    drawPanelRect(targetCtx, 126, 1328, 102, 102, PAL.blood, 3);
    targetCtx.fillStyle = '#FFFFFF';
    targetCtx.font = '900 68px Impact, sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.fillText('B', 177, 1404);

    targetCtx.fillStyle = '#FFF6DC';
    targetCtx.font = 'bold 34px "Segoe UI", sans-serif';
    targetCtx.textAlign = 'left';
    targetCtx.fillText('Arka pencereyi aç, karanlığa atla ve', 262, 1362);
    targetCtx.fillStyle = '#FF5C6B';
    targetCtx.font = '900 41px Impact, sans-serif';
    targetCtx.fillText('ORMANA DOĞRU KAÇ', 262, 1424);
  }

  // Render Episode 4 SEN SEÇ (A / B) interactive cards cleanly in screen-space at bottom so upper cobweb window & Avcı remain unblocked!
  if (shot.id === 'b4_s10' && t >= 147.9) {
    const aActive = t >= 148.0 && t < 151.75;
    const bActive = t >= 151.75 && t < 157.15;

    drawPanelRect(
      targetCtx,
      90,
      1035,
      900,
      215,
      aActive ? 'rgba(242,193,78,0.24)' : 'rgba(8,12,24,0.92)',
      aActive ? 6 : 4,
      aActive ? PAL.gold : '#2B385B'
    );

    drawPanelRect(targetCtx, 126, 1088, 102, 102, PAL.gold, 3);
    targetCtx.fillStyle = '#14110A';
    targetCtx.font = '900 68px Impact, sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.fillText('A', 177, 1164);

    targetCtx.fillStyle = '#FFF6DC';
    targetCtx.font = 'bold 35px "Segoe UI", sans-serif';
    targetCtx.textAlign = 'left';
    targetCtx.fillText('Sürgüyü çek, kapıyı aç ve', 262, 1122);
    targetCtx.fillStyle = PAL.gold;
    targetCtx.font = '900 42px Impact, sans-serif';
    targetCtx.fillText('AVCIYI İÇERİ AL', 262, 1184);

    drawPanelRect(
      targetCtx,
      90,
      1275,
      900,
      215,
      bActive ? 'rgba(214,40,57,0.24)' : 'rgba(8,12,24,0.92)',
      bActive ? 6 : 4,
      bActive ? PAL.bloodBright : '#2B385B'
    );

    drawPanelRect(targetCtx, 126, 1328, 102, 102, PAL.blood, 3);
    targetCtx.fillStyle = '#FFFFFF';
    targetCtx.font = '900 68px Impact, sans-serif';
    targetCtx.textAlign = 'center';
    targetCtx.fillText('B', 177, 1404);

    targetCtx.fillStyle = '#FFF6DC';
    targetCtx.font = 'bold 35px "Segoe UI", sans-serif';
    targetCtx.textAlign = 'left';
    targetCtx.fillText('Kapıyı açma, baltayı al ve', 262, 1362);
    targetCtx.fillStyle = '#FF5C6B';
    targetCtx.font = '900 42px Impact, sans-serif';
    targetCtx.fillText('KARANLIKTA SESSİZ BEKLE', 262, 1424);
  }

  const isEp9Dread =
    shot.id.startsWith('b9_') &&
    ((t >= 2.2 && t < 7.68) ||
      (t >= 34.4 && t < 56.1) ||
      (t >= 87.9 && t < 98.7) ||
      (t >= 120.2 && t < 165.12));
  const isEp8Dread =
    shot.id.startsWith('b8_') &&
    ((t >= 5.12 && t < 8.6) ||
      (t >= 29.95 && t < 59.35) ||
      (t >= 68.85 && t < 77.45) ||
      (t >= 108.45 && t < 142.41));
  const isEp7Dread =
    shot.id.startsWith('b7_') &&
    ((t >= 14.85 && t < 20.5) ||
      (t >= 33.4 && t < 74.65) ||
      (t >= 74.65 && t < 98.35));
  const isEp6Dread =
    shot.id.startsWith('b6_') &&
    ((t >= 0.0 && t < 48.9) ||
      (t >= 63.75 && t < 79.15) ||
      (t >= 111.0 && t < 129.0) ||
      (t >= 134.5 && t < 168.48));
  const isEp5Dread =
    shot.id.startsWith('b5_') &&
    ((t >= 2.2 && t < 26.8) ||
      (t >= 36.4 && t < 48.5) ||
      (t >= 81.6 && t < 109.1) ||
      (t >= 116.5 && t < 176.12));
  const isEp4Dread =
    shot.id.startsWith('b4_') &&
    ((t >= 0 && t < 26.8) ||
      (t >= 47.6 && t < 50.65) ||
      (t >= 73.4 && t < 91.95) ||
      (t >= 100.1 && t < 103.3) ||
      t >= 114.6);
  const dreadActive =
    isEp9Dread ||
    isEp8Dread ||
    isEp7Dread ||
    isEp6Dread ||
    isEp5Dread ||
    isEp4Dread ||
    (!shot.id.startsWith('b4_') &&
      !shot.id.startsWith('b5_') &&
      !shot.id.startsWith('b6_') &&
      !shot.id.startsWith('b7_') &&
      !shot.id.startsWith('b8_') &&
      !shot.id.startsWith('b9_') &&
      ((t >= 39.8 && t < 83.75) || (t >= 107.9 && shot.id !== 'b3_s09' && shot.id !== 'b3_s10')));
  if (dreadActive) {
    const highFear =
      shot.id.startsWith('b9_')
        ? (t >= 37.0 && t < 55.9) || (t >= 93.4 && t < 98.7) || (t >= 125.9 && t < 150.15)
        : shot.id.startsWith('b8_')
          ? (t >= 35.75 && t < 58.6) || (t >= 108.45 && t < 124.85) || t >= 137.7
          : shot.id.startsWith('b7_')
        ? (t >= 45.4 && t < 74.15) || (t >= 83.3 && t < 98.35)
        : shot.id.startsWith('b6_')
          ? (t >= 3.2 && t < 9.72) ||
            (t >= 32.5 && t < 48.8) ||
            (t >= 68.25 && t < 74.75) ||
            (t >= 142.0 && t < 168.48)
          : shot.id.startsWith('b5_')
            ? (t >= 4.7 && t < 5.6) ||
              (t >= 89.5 && t < 109.1) ||
              (t >= 135.5 && t < 157.8)
            : shot.id.startsWith('b4_')
              ? (t >= 6.6 && t < 7.35) ||
                (t >= 15.5 && t < 22.0) ||
                (t >= 73.4 && t < 88.8) ||
                (t >= 101.8 && t < 103.3) ||
                t >= 114.6
              : (t >= 51.85 && t < 69.5) || (t >= 112.4 && t < 125.6) || (t >= 77.8 && t < 83.75);
    const pulse = (0.5 + 0.5 * Math.sin(t * 7.5)) * (highFear ? 0.34 : 0.18);
    targetCtx.save();
    const dread = targetCtx.createRadialGradient(
      LOGICAL_W * 0.5,
      LOGICAL_H * 0.5,
      360,
      LOGICAL_W * 0.5,
      LOGICAL_H * 0.5,
      1060
    );
    dread.addColorStop(0, 'rgba(0,0,0,0)');
    dread.addColorStop(1, `rgba(170,15,30,${pulse.toFixed(2)})`);
    targetCtx.fillStyle = dread;
    targetCtx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    targetCtx.restore();
  }

  if (opts.subtitlesEnabled) {
    drawSubtitle(targetCtx, t, shot.id);
  }

  const grain = getPaperGrain();
  targetCtx.save();
  targetCtx.globalAlpha = 0.45;
  const pat = targetCtx.createPattern(grain, 'repeat');
  if (pat) {
    targetCtx.fillStyle = pat;
    targetCtx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  }
  targetCtx.restore();

  targetCtx.drawImage(getVignette(), 0, 0);
  targetCtx.restore();

  return shotIdx;
}

function gDot(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function drawEp5RewindOverlay(g: CanvasRenderingContext2D, prog: number, t: number) {
  const c = clamp(prog, 0, 1);
  g.save();
  g.fillStyle = `rgba(4,6,14,${(0.35 + Math.sin(c * Math.PI) * 0.48).toFixed(2)})`;
  g.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  const rnd = mulberry32(Math.floor(t * 95) + 41);
  for (let i = 0; i < 18; i++) {
    const by = rnd() * LOGICAL_H;
    const bh = 6 + rnd() * 26;
    g.fillStyle = i % 3 === 0 ? 'rgba(255,48,68,0.3)' : 'rgba(180,220,255,0.22)';
    g.fillRect(0, by, LOGICAL_W, bh);
  }

  g.strokeStyle = 'rgba(255,255,255,0.24)';
  g.lineWidth = 3;
  for (let sy = 40; sy < LOGICAL_H; sy += 92) {
    g.beginPath();
    g.moveTo(0, sy + Math.sin(t * 65 + sy) * 8);
    g.lineTo(LOGICAL_W, sy + Math.sin(t * 65 + sy) * 8);
    g.stroke();
  }

  const stepText = c < 0.34 ? '<< 13. GÜN' : c < 0.68 ? '<< 12. GÜN' : '<< 11. GECE';
  g.fillStyle = 'rgba(6,8,16,0.86)';
  g.fillRect(LOGICAL_W * 0.5 - 245, 290, 490, 92);
  g.strokeStyle = PAL.bloodBright;
  g.lineWidth = 4;
  g.strokeRect(LOGICAL_W * 0.5 - 245, 290, 490, 92);
  g.fillStyle = '#FFE4A3';
  g.font = '900 54px monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(stepText, LOGICAL_W * 0.5 + (rnd() - 0.5) * 14, 338);
  g.restore();
}

function drawWindowSilhouetteOutside(
  g: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  ww: number,
  wh: number,
  t: number,
  opacity: number
) {
  g.save();
  g.beginPath();
  g.rect(wx, wy, ww, wh);
  g.clip();
  g.fillStyle = '#040812';
  g.fillRect(wx, wy, ww, wh);
  const glow = g.createRadialGradient(wx + ww * 0.5, wy + wh * 0.6, 12, wx + ww * 0.5, wy + wh * 0.6, 175);
  glow.addColorStop(0, 'rgba(130,165,205,0.24)');
  glow.addColorStop(1, 'rgba(6,10,20,0)');
  g.fillStyle = glow;
  g.fillRect(wx, wy, ww, wh);

  // Creepy silhouette hunched outside frosted window glass
  const sway = Math.sin(t * 2.2) * 3;
  g.fillStyle = `rgba(3,5,10,${opacity.toFixed(2)})`;
  g.beginPath();
  g.arc(wx + ww * 0.5 + sway, wy + 135, 34, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(wx + 42, wy + wh);
  g.quadraticCurveTo(wx + ww * 0.5 + sway, wy + 152, wx + ww - 42, wy + wh);
  g.closePath();
  g.fill();

  drawWindowFrost(g, wx, wy, ww, wh);
  g.restore();
  g.strokeStyle = '#2B1E17';
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(wx + ww * 0.5, wy);
  g.lineTo(wx + ww * 0.5, wy + wh);
  g.moveTo(wx, wy + wh * 0.5);
  g.lineTo(wx + ww, wy + wh * 0.5);
  g.stroke();
}

function drawBareFootprintMark(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  rot = 0
) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(scale, scale);
  g.fillStyle = 'rgba(11,17,32,0.72)';
  g.strokeStyle = 'rgba(175,205,235,0.28)';
  g.lineWidth = 1.5;
  // Heel + curved sole arch + ball of bare foot
  g.beginPath();
  g.ellipse(0, 18, 11, 13, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.beginPath();
  g.ellipse(2, -8, 14, 15, 0.1, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  // Distinct 5 bare toes stamped clearly into frost/snow!
  for (const [tx, ty, tr] of [
    [-9, -26, 4.8],
    [-2, -29, 3.6],
    [4, -28, 3.2],
    [9, -26, 2.8],
    [13, -22, 2.4],
  ]) {
    g.beginPath();
    g.arc(tx, ty, tr, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawOldLedgerProp(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  rot = 0,
  scale = 1
) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(scale, scale);
  // Worn, cracked, dusty 40-year leather ledger with frayed yellowed page edges
  drawPanelRect(g, -46, -34, 92, 68, '#2C1810', 3.5, '#0F0907');
  // Thick aged yellowed pages block sticking out slightly
  drawPanelRect(g, -38, -28, 78, 56, '#CBB786', 2, '#2A1E15');
  // Top tattered dark leather cover
  drawPanelRect(g, -42, -26, 84, 54, '#3F2316', 3, '#120A07');
  // Scuffed spine ribbing & tarnished brass corner clips
  g.fillStyle = '#23120B';
  g.fillRect(-42, -26, 16, 54);
  g.fillStyle = '#8C7441';
  g.fillRect(28, -26, 14, 12);
  g.fillRect(28, 16, 14, 12);
  // Dust smudges & faint faded handwritten cover label
  g.fillStyle = 'rgba(210,195,160,0.45)';
  g.fillRect(-16, -10, 38, 16);
  g.restore();
}

function drawCabinInteriorSwingingDoor(
  g: CanvasRenderingContext2D,
  openP: number,
  boltLockedP: number,
  outsideSkyColor: string
) {
  // Always fill doorway cutout with outside snow scene so static door/handle from background never bleeds through
  drawPanelRect(g, 378, 562, 264, 898, outsideSkyColor, 3);
  if (openP > 0.02) {
    drawPineTree(g, 455, 1185, 220, '#16263A');
    drawPineTree(g, 565, 1200, 195, '#1D3048');
    g.fillStyle = '#C9DAEB';
    g.fillRect(380, 1185, 260, 273);
  }

  // Stationary strike catch mounted strictly on the right doorpost frame (x=642..664)
  drawPanelRect(g, 642, 952, 20, 86, '#353C4B', 2.5);

  // Wooden door leaf + recessed panels + iron lock handle + sliding bolt all hinged cleanly at x=378
  const doorScaleX = lerp(1.0, 0.14, clamp(openP, 0, 1));
  g.save();
  g.translate(378, 0);
  g.scale(doorScaleX, 1);

  drawPanelRect(g, 0, 562, 264, 898, '#281C15', 3);
  drawPanelRect(g, 34, 610, 196, 265, '#1E140F', 3);
  drawPanelRect(g, 34, 935, 196, 380, '#1E140F', 3);

  // Door handle & lock escutcheon fixed to the swinging leaf
  drawPanelRect(g, 224, 955, 32, 86, '#3D4454', 2.5);
  drawPanelRect(g, 206, 992, 40, 14, '#7E8BA3', 2);

  // Sliding iron deadbolt mounted on the swinging leaf (retracts left before swing, swings with door!)
  const localBoltX = lerp(112, 184, clamp(boltLockedP, 0, 1));
  drawPanelRect(g, 155, 948, 38, 44, '#363C4A', 3);
  drawPanelRect(g, localBoltX, 959, 122, 22, '#78849C', 3);
  drawPanelRect(g, localBoltX + 86, 946, 16, 48, '#5C6578', 2.5);

  g.restore();
}

function drawPorchBareFootprintsOTS(g: CanvasRenderingContext2D, t: number) {
  g.save();
  // Looking outside at the small 2-step wooden porch stairs touching the snowy yard (NO Kerem blocking the frame!)
  const snowYard = g.createLinearGradient(0, 0, 0, LOGICAL_H);
  snowYard.addColorStop(0, '#96AEC9');
  snowYard.addColorStop(0.42, '#C2D4E6');
  snowYard.addColorStop(1, '#859EBC');
  g.fillStyle = snowYard;
  g.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);

  // Snowy pines framing left & right edges beyond the cabin porch
  drawPineTree(g, 85, 520, 210, '#142336');
  drawPineTree(g, 995, 510, 220, '#142336');

  // Cabin exterior lower timber wall & open doorway threshold at top (consistent with esik_lamba / yayla_kulube_yonu)
  drawPanelRect(g, -60, -100, LOGICAL_W + 120, 555, '#251912', 4);
  for (let wy = 40; wy < 450; wy += 62) {
    g.strokeStyle = 'rgba(6,4,3,0.45)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-60, wy);
    g.lineTo(LOGICAL_W + 60, wy);
    g.stroke();
  }
  drawPanelRect(g, 295, -60, 490, 505, '#090C14', 4);
  // Wooden cabin threshold beam
  drawPanelRect(g, 195, 438, 690, 58, '#38271D', 4);

  // Small, proportional 2-step wooden porch stair whose bottom step sits directly on & touches the snow (y = 678)
  drawPanelRect(g, 265, 496, 550, 88, '#463226', 4);
  drawPanelRect(g, 235, 584, 610, 94, '#36261C', 4);
  // Subtle frost/snow dusting along the front edges of the 2 steps
  g.fillStyle = 'rgba(225,238,250,0.68)';
  g.fillRect(265, 496, 550, 12);
  g.fillRect(235, 584, 610, 12);

  // Soft snow banked directly around the bottom edge of step 2 so the stairs visibly sit in the snow
  g.fillStyle = '#C9DAEB';
  g.beginPath();
  g.ellipse(540, 684, 340, 20, 0, 0, Math.PI * 2);
  g.fill();

  // Deep bare 5-toe human footprints on the threshold, the 2 small steps, and leading across the snow yard!
  for (const [fx, fy, sc, rt] of [
    [575, 468, 0.78, 0.08],
    [505, 540, 0.86, -0.06],
    [580, 632, 0.94, 0.06],
    [500, 775, 1.02, -0.08],
    [585, 935, 1.08, 0.06],
    [495, 1110, 1.15, -0.06],
    [580, 1295, 1.22, 0.05],
    [490, 1485, 1.28, -0.05],
  ]) {
    g.fillStyle = 'rgba(20,34,58,0.22)';
    g.beginPath();
    g.ellipse(fx, fy + 4, 24 * sc, 36 * sc, rt, 0, Math.PI * 2);
    g.fill();
    drawBareFootprintMark(g, fx, fy, sc, rt);
  }

  drawSnow(g, t, 85, true);
  g.restore();
}

function drawEp5LedgerCloseUp(
  g: CanvasRenderingContext2D,
  highlightAhmet: boolean,
  t: number,
  openP: number
) {
  const e = easeOutCubic(clamp(openP, 0, 1));
  g.save();
  g.textBaseline = 'alphabetic';
  g.translate(LOGICAL_W * 0.5, lerp(1180, 910, e));
  g.scale(lerp(0.55, 1.0, e), lerp(0.55, 1.0, e));
  g.rotate(-0.02);

  g.shadowColor = 'rgba(0,0,0,0.92)';
  g.shadowBlur = 48;
  // Heavily worn, cracked, flaking 40-year dark leather-bound ledger cover
  drawPanelRect(g, -434, -298, 868, 596, '#2A170F', 6, '#120A07');
  g.shadowColor = 'transparent';

  // Frayed tarnished brass corner protectors & moldy leather scratches
  g.fillStyle = '#6B552B';
  for (const [bx, by] of [
    [-434, -298], [398, -298], [-434, 262], [398, 262],
  ]) {
    g.fillRect(bx, by, 36, 36);
  }

  // Left & right heavily aged, stained, yellowed, torn archival pages
  drawPanelRect(g, -404, -268, 394, 536, '#CBB585', 3, '#2D2118');
  drawPanelRect(g, 10, -268, 394, 536, '#C2AB79', 3, '#2D2118');

  // Water stains, foxing spots & aged crease grime on pages
  for (const [sx, sy, sr, sa] of [
    [-320, -180, 74, 0.14],
    [-110, 145, 92, 0.16],
    [290, -140, 82, 0.14],
    [135, 185, 68, 0.15],
  ]) {
    const stain = g.createRadialGradient(sx, sy, 8, sx, sy, sr);
    stain.addColorStop(0, `rgba(92,62,30,${sa})`);
    stain.addColorStop(1, 'rgba(92,62,30,0)');
    g.fillStyle = stain;
    g.beginPath();
    g.arc(sx, sy, sr, 0, Math.PI * 2);
    g.fill();
  }

  // Deep worn spine gutter shadow
  const spineG = g.createLinearGradient(-34, 0, 34, 0);
  spineG.addColorStop(0, 'rgba(20,12,8,0)');
  spineG.addColorStop(0.5, 'rgba(15,8,5,0.68)');
  spineG.addColorStop(1, 'rgba(20,12,8,0)');
  g.fillStyle = spineG;
  g.fillRect(-34, -268, 68, 536);

  // Uneven faded hand-drawn ink ledger rules
  g.strokeStyle = 'rgba(78,56,34,0.34)';
  g.lineWidth = 2;
  for (let ly = -195; ly <= 235; ly += 48) {
    g.beginPath();
    g.moveTo(-385, ly);
    g.lineTo(-26, ly + 1);
    g.moveTo(26, ly - 1);
    g.lineTo(385, ly);
    g.stroke();
  }

  // Authentic full handwritten cursive titles ("Caveat" script font loaded in index.html!)
  g.fillStyle = '#421614';
  g.font = '700 34px "Caveat", "Segoe Script", cursive, Georgia, serif';
  g.textAlign = 'center';
  g.fillText('Yayla Bekçi Kayıt Defteri', -206, -226);
  g.fillText('1986 — 2026', 206, -226);

  // Hand-drawn ink underline
  g.strokeStyle = 'rgba(66,22,20,0.65)';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(-360, -214);
  g.lineTo(-55, -216);
  g.moveTo(95, -216);
  g.lineTo(320, -214);
  g.stroke();

  const entries: Array<[string, string, number]> = [
    ['1989   Hasan D.', '— 14. Gece', -0.018],
    ['1995   Kemal T.', '— 14. Gece', 0.012],
    ['2003   Yusuf K.', '— 14. Gece', -0.01],
    ['2011   Süleyman B.', '— 14. Gece', 0.016],
    ['2018   Murat E.', '— 14. Gece', -0.014],
  ];

  g.textAlign = 'left';
  entries.forEach(([left, right, rot], idx) => {
    const ry = -156 + idx * 78;
    g.save();
    g.translate(-378, ry);
    g.rotate(rot);
    g.fillStyle = 'rgba(32,21,14,0.86)';
    g.font = '700 32px "Caveat", "Segoe Script", cursive, Georgia, serif';
    g.fillText(left, 0, 0);
    g.fillStyle = 'rgba(108,20,24,0.88)';
    g.fillText(right, 206, 2);
    g.restore();
  });

  // Right page handwritten entries ending with AHMET — 14. GECE!
  const rightEntries: Array<[string, string, boolean, number]> = [
    ['2020   İsmail Y.', '— 14. Gece', false, -0.012],
    ['2022   Orhan Ç.', '— 14. Gece', false, 0.015],
    ['2024   Halil S.', '— 14. Gece', false, -0.008],
    ['2025   Ahmet', '— 14. Gece', true, -0.015],
  ];
  rightEntries.forEach(([left, right, isAhmet, rot], idx) => {
    const ry = -138 + idx * 96;
    if (isAhmet && highlightAhmet) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 9.5);
      g.fillStyle = `rgba(214,40,57,${(0.2 + pulse * 0.14).toFixed(2)})`;
      g.fillRect(22, ry - 36, 368, 62);
      g.strokeStyle = PAL.bloodBright;
      g.lineWidth = 3;
      g.strokeRect(22, ry - 36, 368, 62);
    }
    const jitter = isAhmet && highlightAhmet ? Math.sin(t * 28) * 1.4 : 0;
    g.save();
    g.translate(36 + jitter, ry);
    g.rotate(rot);
    g.fillStyle = isAhmet ? '#8C0B17' : 'rgba(30,20,14,0.9)';
    g.font = isAhmet
      ? '700 38px "Caveat", "Segoe Script", cursive, Georgia, serif'
      : '700 32px "Caveat", "Segoe Script", cursive, Georgia, serif';
    g.fillText(left, 0, 0);
    g.fillStyle = isAhmet ? '#C81122' : 'rgba(112,20,24,0.9)';
    g.fillText(right, 198, 2);
    g.restore();
  });

  // Kerem's hands & brown-jacketed thumbs holding the open old ledger from bottom-left & bottom-right!
  g.fillStyle = KEREM_BROWN_JACKET.skin;
  g.strokeStyle = INK;
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(-365, 224, 92, 68, 22);
  g.fill();
  g.stroke();
  g.beginPath();
  g.roundRect(272, 224, 92, 68, 22);
  g.fill();
  g.stroke();
  g.fillStyle = KEREM_BROWN_JACKET.coat;
  g.fillRect(-382, 272, 118, 48);
  g.fillRect(264, 272, 118, 48);

  g.restore();
}

function drawEp5LockCloseUp(g: CanvasRenderingContext2D, turnP: number, t: number) {
  g.save();
  // Macro iron door lock plate + brass key cylinder rotating slowly from outside!
  const cx = LOGICAL_W * 0.5;
  const cy = LOGICAL_H * 0.48;

  // Heavy forged iron escutcheon lock plate
  g.shadowColor = 'rgba(0,0,0,0.85)';
  g.shadowBlur = 42;
  drawPanelRect(g, cx - 175, cy - 380, 350, 760, '#2C323E', 8, '#0D1017');
  g.shadowColor = 'transparent';

  // Rivet bolts on 4 corners of lock plate
  for (const [rx, ry] of [
    [cx - 130, cy - 335],
    [cx + 130, cy - 335],
    [cx - 130, cy + 335],
    [cx + 130, cy + 335],
  ]) {
    g.fillStyle = '#4B5466';
    g.strokeStyle = '#0D1017';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(rx, ry, 20, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }

  // Sliding heavy deadbolt bar on left side retracting smoothly as lock turns
  const boltRetract = lerp(0, 95, easeOutCubic(turnP));
  drawPanelRect(g, cx - 320 + boltRetract, cy - 42, 165, 84, '#6E798E', 5, '#12151E');

  // Central round brass lock cylinder rotating clockwise as exterior spare key turns!
  const pulse = 0.5 + 0.5 * Math.sin(t * 10);
  const dangerGlow = g.createRadialGradient(cx, cy + 30, 30, cx, cy + 30, 290);
  dangerGlow.addColorStop(0, `rgba(255,56,75,${(0.32 + pulse * 0.18).toFixed(2)})`);
  dangerGlow.addColorStop(1, 'rgba(255,56,75,0)');
  g.fillStyle = dangerGlow;
  g.fillRect(cx - 320, cy - 290, 640, 640);

  g.save();
  g.translate(cx, cy + 30);
  const clickJitter = Math.sin(turnP * Math.PI * 6) * 0.04;
  g.rotate(lerp(0, Math.PI * 0.52, easeOutCubic(turnP)) + clickJitter);

  // Outer brass barrel
  g.fillStyle = '#9B7C3B';
  g.strokeStyle = '#18140C';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(0, 0, 108, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Inner rotating keyhole plug + brass key bow/teeth silhouette turning inside!
  g.fillStyle = '#C7A24E';
  g.beginPath();
  g.arc(0, 0, 74, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  g.fillStyle = '#06080E';
  g.beginPath();
  g.arc(0, -18, 17, 0, Math.PI * 2);
  g.fill();
  g.fillRect(-9, -12, 18, 56);

  // Tip of brass spare key turning inside slot
  drawPanelRect(g, -6, -24, 12, 58, '#E6C267', 2.5, '#18140C');
  g.restore();

  // Cold frost around lock rim
  drawWindowFrost(g, cx - 175, cy - 380, 350, 760);
  g.restore();
}

function drawBootFootprintMark(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  rot = 0
) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(scale, scale);
  // Crisp deep snow impression left by Kerem's lugged winter boot
  g.fillStyle = 'rgba(20,30,48,0.68)';
  g.strokeStyle = 'rgba(235,245,255,0.45)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.roundRect(-10, 8, 20, 14, 5);
  g.fill();
  g.stroke();
  g.beginPath();
  g.roundRect(-12, -19, 24, 24, 9);
  g.fill();
  g.stroke();
  g.restore();
}

function drawKeremClimbingWindow(
  g: CanvasRenderingContext2D,
  t: number,
  phaseP: number,
  sillX: number,
  sillY: number
) {
  // Phase breakdown:
  // 0.00–0.32: hands grip the window sill & side frame firmly
  // 0.32–0.68: 1st (right) leg swings high & over the sill outside while left leg braces inside
  // 0.68–1.00: 2nd (left) leg swings over the sill & hands push off out the window!
  const cfg = KEREM_BROWN_JACKET;
  const lineCol = '#121018';
  const grabP = easeOutCubic(clamp(phaseP / 0.32, 0, 1));
  const leg1P = easeOutCubic(clamp((phaseP - 0.32) / 0.36, 0, 1));
  const leg2P = easeOutCubic(clamp((phaseP - 0.68) / 0.32, 0, 1));

  const hipX = lerp(sillX - 115, sillX + 35, clamp((phaseP - 0.2) / 0.8, 0, 1));
  const hipY = lerp(sillY + 125, sillY - 12, clamp(leg1P * 0.7 + leg2P * 0.3, 0, 1)) + leg2P * 42;
  const torsoAngle = lerp(0.18, 0.62, leg1P * 0.6 + leg2P * 0.4);

  g.save();
  // 1) Left leg (stays braced on step bench inside first, then swings over second!)
  const lKneeX = lerp(hipX - 24, sillX - 8, leg2P);
  const lKneeY = lerp(hipY + 95, sillY - 46, Math.sin(leg2P * Math.PI * 0.65));
  const lFootX = lerp(sillX - 140, sillX + 58, leg2P);
  const lFootY = lerp(sillY + 265, sillY - 10 + leg2P * 38, leg2P);
  g.fillStyle = '#181E2B';
  g.strokeStyle = lineCol;
  g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(hipX - 18, hipY - 10);
  g.lineTo(lKneeX - 16, lKneeY);
  g.lineTo(lFootX - 14, lFootY - 24);
  g.lineTo(lFootX + 14, lFootY - 24);
  g.lineTo(lKneeX + 16, lKneeY);
  g.lineTo(hipX + 12, hipY + 14);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#241A15';
  g.beginPath();
  g.roundRect(lFootX - 16, lFootY - 28, 44, 30, 8);
  g.fill();
  g.stroke();

  // 2) Right leg (swings OVER window sill FIRST during leg1P, then drops outside!)
  const rKneeX = lerp(hipX + 8, sillX + 16, leg1P) + leg2P * 55;
  const rKneeY = lerp(hipY + 88, sillY - 58, Math.sin(leg1P * Math.PI * 0.62)) + leg2P * 48;
  const rFootX = lerp(sillX - 95, sillX + 115, leg1P) + leg2P * 42;
  const rFootY = lerp(sillY + 262, sillY + 42, leg1P) + leg2P * 58;
  g.fillStyle = '#1E2534';
  g.beginPath();
  g.moveTo(hipX - 6, hipY - 8);
  g.lineTo(rKneeX - 16, rKneeY);
  g.lineTo(rFootX - 14, rFootY - 24);
  g.lineTo(rFootX + 14, rFootY - 24);
  g.lineTo(rKneeX + 16, rKneeY);
  g.lineTo(hipX + 20, hipY + 12);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#241A15';
  g.beginPath();
  g.roundRect(rFootX - 16, rFootY - 28, 46, 30, 8);
  g.fill();
  g.stroke();

  // 3) Torso & head leaning out through window
  g.save();
  g.translate(hipX, hipY);
  g.rotate(torsoAngle);
  g.fillStyle = cfg.coat;
  g.strokeStyle = lineCol;
  g.lineWidth = 3.4;
  g.beginPath();
  g.roundRect(-64, -210, 128, 215, 24);
  g.fill();
  g.stroke();
  if (cfg.scarf) {
    drawPanelRect(g, -48, -214, 96, 28, cfg.scarf, 2.8, lineCol);
  }
  // Head looking out & down
  g.save();
  g.translate(6, -264);
  g.scale(1.08, 1.08);
  drawCharHead(g, cfg, {
    face: 0.86,
    emotion: 'terrified',
    isTalking: false,
    talkAmp: 0,
    mouthEnabled: false,
    darkSilhouette: false,
    eyesClosed: false,
    pose: 'idle',
    lineCol,
  });
  g.restore();

  g.restore();

  // Draw arms gripping window sill directly in world space so hands stay planted on sill!
  const worldShX = hipX + 12 * Math.cos(torsoAngle) + 175 * Math.sin(torsoAngle);
  const worldShY = hipY + 12 * Math.sin(torsoAngle) - 175 * Math.cos(torsoAngle);
  const worldHand1X = lerp(worldShX + 55, sillX - 82, grabP);
  const worldHand1Y = lerp(worldShY + 45, sillY - 4, grabP);
  const worldHand2X = lerp(worldShX + 75, sillX + 52, grabP);
  const worldHand2Y = lerp(worldShY + 35, sillY - 4, grabP);
  for (const [hx, hy, shade] of [
    [worldHand2X, worldHand2Y, cfg.coatShade],
    [worldHand1X, worldHand1Y, cfg.coat],
  ] as const) {
    const ex = (worldShX + hx) * 0.5 - 18;
    const ey = (worldShY + hy) * 0.5 - 24;
    g.strokeStyle = lineCol;
    g.lineWidth = 34;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(worldShX, worldShY);
    g.lineTo(ex, ey);
    g.lineTo(hx, hy);
    g.stroke();
    g.strokeStyle = shade;
    g.lineWidth = 26;
    g.stroke();
    g.fillStyle = cfg.skin;
    g.strokeStyle = lineCol;
    g.lineWidth = 2.8;
    g.beginPath();
    g.arc(hx, hy, 14, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  // Keep subtle breath micro-motion active
  if (Math.abs(Math.sin(t * 6)) > 2) g.translate(0, 0);
  g.restore();
}

function drawKeremSnowLandingCrouch(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  crouchAmt: number
) {
  const cfg = KEREM_BROWN_JACKET;
  const lineCol = '#121018';
  const c = clamp(crouchAmt, 0, 1);

  g.save();
  g.translate(x, y);
  // Wide boots planted in snow
  for (const [bx, by] of [
    [-34, 0],
    [32, -4],
  ] as const) {
    g.fillStyle = '#221814';
    g.strokeStyle = lineCol;
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(bx - 18, by - 30, 48, 30, 8);
    g.fill();
    g.stroke();
  }

  // Bent knees pushing forward during crouch, straightening as crouchAmt -> 0
  const hipX = lerp(-8, -36, c);
  const hipY = lerp(-192, -112, c);
  const kneeX = lerp(4, 34, c);
  const kneeY = lerp(-98, -68, c);

  for (const [offX, col] of [
    [-16, '#171C28'],
    [16, '#1E2534'],
  ] as const) {
    g.fillStyle = col;
    g.strokeStyle = lineCol;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(hipX + offX - 15, hipY);
    g.lineTo(kneeX + offX + 16, kneeY);
    g.lineTo(offX * 1.8 + 14, -28);
    g.lineTo(offX * 1.8 - 14, -28);
    g.lineTo(kneeX + offX - 14, kneeY);
    g.closePath();
    g.fill();
    g.stroke();
  }

  // Forward-pitched torso absorbing snow landing impact
  g.save();
  g.translate(hipX, hipY);
  g.rotate(lerp(0.14, 0.56, c));
  g.fillStyle = cfg.coat;
  g.strokeStyle = lineCol;
  g.lineWidth = 3.3;
  g.beginPath();
  g.roundRect(-62, -198, 124, 202, 24);
  g.fill();
  g.stroke();
  if (cfg.scarf) {
    drawPanelRect(g, -46, -202, 92, 26, cfg.scarf, 2.6, lineCol);
  }
  g.save();
  g.translate(8, -248);
  g.scale(1.06, 1.06);
  drawCharHead(g, cfg, {
    face: 0.78,
    emotion: 'terrified',
    isTalking: false,
    talkAmp: 0,
    mouthEnabled: false,
    darkSilhouette: false,
    eyesClosed: false,
    pose: 'idle',
    lineCol,
  });
  g.restore();

  // Bracing arm reaching down toward snowbank on landing, axe gripped in other hand
  const handSnowX = lerp(48, 86, c);
  const handSnowY = lerp(-62, 72, c);
  g.strokeStyle = lineCol;
  g.lineWidth = 32;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(22, -158);
  g.lineTo(54, -92);
  g.lineTo(handSnowX, handSnowY);
  g.stroke();
  g.strokeStyle = cfg.coat;
  g.lineWidth = 24;
  g.stroke();
  g.fillStyle = cfg.skin;
  g.strokeStyle = lineCol;
  g.lineWidth = 2.6;
  g.beginPath();
  g.arc(handSnowX, handSnowY, 13, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.restore();

  drawAxeProp(g, lerp(68, 76, c), lerp(-180, -108, c) + Math.sin(t * 8) * 1.5, 0.42);
  g.restore();
}

function drawEp6RewindOverlay(g: CanvasRenderingContext2D, prog: number, t: number) {
  const c = clamp(prog, 0, 1);
  g.save();
  g.fillStyle = `rgba(4,6,14,${(0.38 + Math.sin(c * Math.PI) * 0.48).toFixed(2)})`;
  g.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  const rnd = mulberry32(Math.floor(t * 95) + 67);
  for (let i = 0; i < 18; i++) {
    const by = rnd() * LOGICAL_H;
    const bh = 6 + rnd() * 26;
    g.fillStyle = i % 3 === 0 ? 'rgba(255,48,68,0.32)' : 'rgba(180,220,255,0.22)';
    g.fillRect(0, by, LOGICAL_W, bh);
  }
  g.strokeStyle = 'rgba(255,255,255,0.24)';
  g.lineWidth = 3;
  for (let sy = 40; sy < LOGICAL_H; sy += 92) {
    g.beginPath();
    g.moveTo(0, sy + Math.sin(t * 65 + sy) * 8);
    g.lineTo(LOGICAL_W, sy + Math.sin(t * 65 + sy) * 8);
    g.stroke();
  }

  const stepText = c < 0.34 ? '<< 16. GÜN' : c < 0.68 ? '<< 15. GÜN' : '<< 14. GECE';
  g.fillStyle = 'rgba(6,8,16,0.88)';
  g.fillRect(LOGICAL_W * 0.5 - 245, 290, 490, 92);
  g.strokeStyle = PAL.bloodBright;
  g.lineWidth = 4;
  g.strokeRect(LOGICAL_W * 0.5 - 245, 290, 490, 92);
  g.fillStyle = '#FFE4A3';
  g.font = '900 54px monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(stepText, LOGICAL_W * 0.5 + (rnd() - 0.5) * 14, 338);
  g.restore();
}

function drawEp6IronHatchCloseUp(
  g: CanvasRenderingContext2D,
  t: number,
  clearSnowP: number,
  knockPulse: number,
  withSnowRim = true
) {
  g.save();
  const cx = LOGICAL_W * 0.5;
  const cy = 1210;
  const vib = knockPulse > 0 ? Math.sin(t * 140) * knockPulse * 7 : 0;

  // Heavy stone cellar masonry collar beneath the hatch
  drawPanelRect(g, cx - 320, cy - 205, 640, 385, '#333B48', 5, '#090C11');
  g.strokeStyle = 'rgba(10,14,22,0.55)';
  g.lineWidth = 3;
  for (let mx = cx - 230; mx <= cx + 230; mx += 115) {
    g.beginPath();
    g.moveTo(mx, cy - 205);
    g.lineTo(mx, cy + 180);
    g.stroke();
  }

  // Heavy rusted dark iron cellar lid & riveted framing
  drawPanelRect(g, cx - 285, cy - 185 + vib, 570, 320, '#272D36', 6, '#090C11');
  drawPanelRect(g, cx - 260, cy - 160 + vib, 520, 270, '#323842', 4, '#12151C');
  for (const [rx, ry, rr] of [
    [cx - 190, cy - 95, 58],
    [cx + 175, cy - 60, 72],
    [cx - 110, cy + 55, 64],
    [cx + 125, cy + 68, 54],
  ]) {
    const rust = g.createRadialGradient(rx, ry + vib, 4, rx, ry + vib, rr);
    rust.addColorStop(0, 'rgba(112,48,24,0.68)');
    rust.addColorStop(1, 'rgba(112,48,24,0)');
    g.fillStyle = rust;
    g.fillRect(rx - rr, ry - rr + vib, rr * 2, rr * 2);
  }
  for (let rx = cx - 235; rx <= cx + 235; rx += 94) {
    g.fillStyle = '#4B5362';
    g.beginPath();
    g.arc(rx, cy - 142 + vib, 6.5, 0, Math.PI * 2);
    g.arc(rx, cy + 92 + vib, 6.5, 0, Math.PI * 2);
    g.fill();
  }

  // Heavy iron clasp & weathered rusty padlock
  drawPanelRect(g, cx - 32, cy + 48 + vib, 64, 92, '#4A362E', 4, '#090B0E');
  drawPanelRect(g, cx - 44, cy + 96 + vib, 88, 98, '#533429', 4.5, '#0B090A');
  g.strokeStyle = '#6E5E54';
  g.lineWidth = 12;
  g.beginPath();
  g.arc(cx, cy + 96 + vib, 28, Math.PI, 0);
  g.stroke();
  g.fillStyle = '#07080C';
  g.beginPath();
  g.arc(cx, cy + 136 + vib, 8, 0, Math.PI * 2);
  g.fill();
  g.fillRect(cx - 4, cy + 136 + vib, 8, 22);

  // Realistic sculpted winter snow drift blanket on lid + growing swept snow mounds on LEFT & RIGHT sides!
  const clearP = clamp(clearSnowP, 0, 1);
  const snowRem = 1 - clearP;
  if (withSnowRim) {
    if (snowRem > 0.03) {
      g.save();
      g.globalAlpha = clamp(snowRem * 1.15, 0, 1);
      // Deep crusty blue-white underside shadow on lid
      g.fillStyle = '#7E99BA';
      g.strokeStyle = '#182436';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(cx - 280 * snowRem - 30, cy - 10 + vib);
      g.quadraticCurveTo(cx - 170 * snowRem, cy - 178 * snowRem - 18 + vib, cx - 25, cy - 152 * snowRem - 22 + vib);
      g.quadraticCurveTo(cx + 125 * snowRem, cy - 186 * snowRem - 15 + vib, cx + 275 * snowRem + 35, cy - 5 + vib);
      g.quadraticCurveTo(cx + 160 * snowRem, cy + 96 * snowRem + 18 + vib, cx + 10, cy + 72 * snowRem + 14 + vib);
      g.quadraticCurveTo(cx - 155 * snowRem, cy + 108 * snowRem + 12 + vib, cx - 280 * snowRem - 30, cy - 10 + vib);
      g.closePath();
      g.fill();
      g.stroke();

      // Upper moonlight snow crest ridges
      g.fillStyle = '#DCEAF8';
      g.beginPath();
      g.moveTo(cx - 250 * snowRem - 20, cy - 22 + vib);
      g.quadraticCurveTo(cx - 120 * snowRem, cy - 160 * snowRem - 24 + vib, cx + 10, cy - 135 * snowRem - 16 + vib);
      g.quadraticCurveTo(cx + 145 * snowRem, cy - 168 * snowRem - 14 + vib, cx + 245 * snowRem + 20, cy - 18 + vib);
      g.quadraticCurveTo(cx + 95 * snowRem, cy + 52 * snowRem + vib, cx - 20, cy + 38 * snowRem + vib);
      g.quadraticCurveTo(cx - 140 * snowRem, cy + 62 * snowRem + vib, cx - 250 * snowRem - 20, cy - 22 + vib);
      g.closePath();
      g.fill();

      // Hand-scraped wind clumps clinging along the clearing ridge
      const sRnd = mulberry32(417);
      g.fillStyle = '#B8D0EA';
      for (let c = 0; c < 14; c++) {
        const sx = cx + (sRnd() - 0.5) * 440 * snowRem;
        const sy = cy - 40 + (sRnd() - 0.5) * 180 * snowRem + vib;
        g.beginPath();
        g.ellipse(sx, sy, 12 + sRnd() * 24, 6 + sRnd() * 11, sRnd() * 0.8, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }

    // Side-piled snow mounds growing organically on left & right of hatch as Kerem sweeps snow aside!
    const bankScale = lerp(0.32, 1.18, easeOutCubic(clearP));
    for (const side of [-1, 1] as const) {
      const mx = cx + side * lerp(310, 345, clearP);
      const my = cy + 32;
      g.save();
      g.translate(mx, my);
      g.scale(side * bankScale, bankScale);
      g.fillStyle = '#8AA4C4';
      g.strokeStyle = '#182436';
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(-88, 72);
      g.quadraticCurveTo(-55, -72, 18, -86);
      g.quadraticCurveTo(78, -62, 112, 68);
      g.quadraticCurveTo(10, 92, -88, 72);
      g.closePath();
      g.fill();
      g.stroke();

      g.fillStyle = '#DCEBF9';
      g.beginPath();
      g.moveTo(-66, 36);
      g.quadraticCurveTo(-36, -68, 16, -78);
      g.quadraticCurveTo(64, -52, 92, 34);
      g.quadraticCurveTo(8, 52, -66, 36);
      g.closePath();
      g.fill();
      g.restore();
    }
  }

  if (knockPulse > 0.02) {
    for (const r of [95, 170, 250]) {
      g.strokeStyle = `rgba(255,56,75,${(knockPulse * 0.65).toFixed(2)})`;
      g.lineWidth = 5;
      g.beginPath();
      g.ellipse(cx, cy - 15 + vib, r * 1.35, r * 0.45, 0, 0, Math.PI * 2);
      g.stroke();
    }
    const rnd = mulberry32(Math.floor(t * 45) + 19);
    g.fillStyle = `rgba(225,240,255,${(knockPulse * 0.75).toFixed(2)})`;
    for (let i = 0; i < 16; i++) {
      g.beginPath();
      g.arc(cx + (rnd() - 0.5) * 380, cy - rnd() * 95 * knockPulse, 3 + rnd() * 5, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

function drawEp6AhmetWindowScene(
  g: CanvasRenderingContext2D,
  t: number,
  ahmetTalking: boolean,
  talkAmp: number,
  mouthEnabled: boolean,
  fleeP: number,
  showKeremOTS = false
) {
  const wx = 724;
  const wy = 540;
  const ww = 217;
  const wh = 295;

  g.save();
  // Exact small right-wall 4-pane window glass coordinates matching kulube_barikat & Ep 4/5 (724, 540, 217, 295)
  g.beginPath();
  g.rect(wx, wy, ww, wh);
  g.clip();

  // Exterior icy blue darkness + snowy pines + snowy yard right outside the cabin window
  const nightOutside = g.createLinearGradient(0, wy, 0, wy + 205);
  nightOutside.addColorStop(0, '#040812');
  nightOutside.addColorStop(1, '#142038');
  g.fillStyle = nightOutside;
  g.fillRect(wx, wy, ww, wh);
  drawPineTree(g, wx + 28, wy + 215, 118, '#08101C');
  drawPineTree(g, wx + 186, wy + 212, 128, '#07101C');
  const snowYard = g.createLinearGradient(0, wy + 206, 0, wy + wh);
  snowYard.addColorStop(0, '#607896');
  snowYard.addColorStop(1, '#849BB8');
  g.fillStyle = snowYard;
  g.fillRect(wx, wy + 206, ww, wh - 206);

  // Shivering gaunt frostbitten Ahmet outside pane -> turns in terror, leaves key & sprints completely off RIGHT edge!
  const shiverX = fleeP > 0.14 ? 0 : Math.sin(t * 44) * 2.4;
  const shiverY = fleeP > 0.14 ? 0 : Math.cos(t * 36) * 1.4;
  const runT = clamp((fleeP - 0.24) / 0.76, 0, 1);
  const runE = easeOutCubic(runT);
  const ahmetX = lerp(wx + 106 + shiverX, wx + 295, runE);
  const ahmetY = lerp(wy + 344 + shiverY, wy + 298, runE);
  const lookBehind = fleeP > 0.04;

  if (ahmetX < wx + ww + 55) {
    drawChar(g, AHMET_PALTOSUZ, {
      x: ahmetX,
      y: ahmetY,
      t,
      face: runT > 0.08 ? 0.96 : lookBehind ? 0.9 : -0.72,
      pose: runT > 0.08 ? 'idle' : 'shiver',
      emotion: 'terrified',
      isTalking: ahmetTalking,
      talkAmp,
      mouthEnabled,
      lean: runT > 0.08 ? 0.22 : 0.04,
      customScale: lerp(0.5, 0.34, runE),
      walkPhase: runT > 0.05 ? t * 22 : 0,
      walkAmp: runT > 0.05 ? 1.12 : 0,
    });
  }

  // Subtle icy breath vapor above/beside lips so purple-blue mouth animation remains crystal clear at zoom
  if (fleeP < 0.18) {
    const breathR = ahmetTalking ? 18 + Math.sin(t * 7.2) * 3 : 24 + Math.sin(t * 5.2) * 4;
    const frostFog = g.createRadialGradient(wx + 94, wy + 132, 3, wx + 94, wy + 132, breathR);
    frostFog.addColorStop(0, ahmetTalking ? 'rgba(215,235,255,0.22)' : 'rgba(215,235,255,0.36)');
    frostFog.addColorStop(1, 'rgba(215,235,255,0)');
    g.fillStyle = frostFog;
    g.fillRect(wx + 60, wy + 102, 70, 62);
  }

  drawSnow(g, t, 42, false);
  drawWindowFrost(g, wx, wy, ww, wh);
  g.restore();

  // Thick dark timber 4-pane window mullions matching Ep 4/5 right-wall window (center: 832, 688)
  g.strokeStyle = '#2B1E17';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(832, 540);
  g.lineTo(832, 835);
  g.moveTo(724, 688);
  g.lineTo(941, 688);
  g.stroke();

  if (showKeremOTS) {
    // Ep 4/5 zero-angle OTS: Kerem standing flush beside the left window jamb looking straight eye-to-eye at Ahmet!
    drawChar(g, KEREM_BROWN_JACKET, {
      x: 568,
      y: 1142,
      t,
      face: 0.94,
      pose: 'hold_axe',
      emotion: 'shocked',
      lean: 0.06,
      drawHeldAxe: true,
    });
  }
}

function drawEp6KeremWindowReverse(
  g: CanvasRenderingContext2D,
  t: number,
  keremTalking: boolean,
  talkAmp: number,
  mouthEnabled: boolean
) {
  g.save();
  // Reverse exterior POV looking INWARD through the matching small 4-pane cobwebbed cabin window at Kerem!
  g.fillStyle = '#060A15';
  g.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
  // Exterior dark cabin timber log wall surrounding the proportional 4-pane window
  drawPanelRect(g, 110, 280, 860, 1080, '#271C15', 5, '#090C12');
  for (let ly = 330; ly < 1340; ly += 66) {
    g.strokeStyle = 'rgba(8,6,4,0.52)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(110, ly);
    g.lineTo(970, ly);
    g.stroke();
  }

  const rx = 345;
  const ry = 490;
  const rw = 390;
  const rh = 495;
  drawPanelRect(g, rx - 22, ry - 22, rw + 44, rh + 44, '#2B1E17', 5, '#090B10');

  g.save();
  g.beginPath();
  g.rect(rx, ry, rw, rh);
  g.clip();
  const intBg = g.createLinearGradient(rx, ry, rx + rw, ry + rh);
  intBg.addColorStop(0, '#141720');
  intBg.addColorStop(1, '#090C14');
  g.fillStyle = intBg;
  g.fillRect(rx, ry, rw, rh);
  drawChar(g, KEREM_BROWN_JACKET, {
    x: 525,
    y: 1218,
    t,
    face: 0.24,
    pose: 'hold_axe',
    emotion: 'shocked',
    isTalking: keremTalking,
    talkAmp,
    mouthEnabled,
    customScale: 1.0,
  });
  drawColdBreathMist(g, 558, 765, (t * 1.3) % 1);
  drawWindowFrost(g, rx, ry, rw, rh);
  g.restore();

  // Exterior 4-pane mullions in foreground
  g.strokeStyle = '#2B1E17';
  g.lineWidth = 13;
  g.beginPath();
  g.moveTo(rx + rw * 0.5, ry);
  g.lineTo(rx + rw * 0.5, ry + rh);
  g.moveTo(rx, ry + rh * 0.5);
  g.lineTo(rx + rw, ry + rh * 0.5);
  g.stroke();
  drawSnow(g, t, 85, false);
  g.restore();
}

function drawEp6KeyInDoorCloseUp(g: CanvasRenderingContext2D, t: number, openAmt: number) {
  g.save();
  const cx = LOGICAL_W * 0.5;
  const cy = 920;
  const gapW = 28 + openAmt * 55;
  drawPanelRect(g, cx + 190, 260, gapW, 1340, '#8BA5C2', 4, '#0B0E14');
  drawPanelRect(g, cx - 140, cy - 310, 280, 620, '#2B313D', 7, '#0B0E14');
  g.fillStyle = '#06080E';
  g.beginPath();
  g.arc(cx, cy - 20, 26, 0, Math.PI * 2);
  g.fill();
  g.fillRect(cx - 12, cy - 10, 24, 68);

  drawPanelRect(g, cx - 10, cy - 26, 20, 56, '#D9B45A', 3, '#1A140B');
  g.fillStyle = '#E5C368';
  g.strokeStyle = '#1A140B';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(cx, cy + 52, 34, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#2B313D';
  g.beginPath();
  g.arc(cx, cy + 52, 13, 0, Math.PI * 2);
  g.fill();

  const sway = Math.sin(t * 4.5) * 14;
  g.strokeStyle = '#B81624';
  g.lineWidth = 14;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(cx - 8, cy + 78);
  g.quadraticCurveTo(cx - 42 + sway * 0.5, cy + 165, cx - 22 + sway, cy + 255);
  g.moveTo(cx + 8, cy + 78);
  g.quadraticCurveTo(cx + 38 + sway * 0.4, cy + 150, cx + 52 + sway * 0.8, cy + 235);
  g.stroke();
  g.restore();
}

function drawEp6BloodyHatCasing(g: CanvasRenderingContext2D, t: number, revealP: number) {
  g.save();
  const cx = LOGICAL_W * 0.5;
  const cy = 1320;
  const bRnd = mulberry32(913);

  // Organic scattered arterial blood spatter soaked deeply into trampled snow around hat & casing
  g.fillStyle = 'rgba(112,10,20,0.46)';
  for (let i = 0; i < 16; i++) {
    const ang = bRnd() * Math.PI * 2;
    const dist = 30 + bRnd() * 165;
    const bx = cx + Math.cos(ang) * dist * 1.35;
    const by = cy + 20 + Math.sin(ang) * dist * 0.55;
    g.beginPath();
    g.ellipse(bx, by, 26 + bRnd() * 44, 12 + bRnd() * 20, bRnd() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }

  // Jagged pooled crimson core soaked into packed snow crust
  g.fillStyle = 'rgba(132,8,18,0.86)';
  g.beginPath();
  g.moveTo(cx - 175, cy + 12);
  g.quadraticCurveTo(cx - 95, cy - 58, cx + 10, cy - 36);
  g.quadraticCurveTo(cx + 125, cy - 48, cx + 195, cy + 16);
  g.quadraticCurveTo(cx + 145, cy + 92, cx + 22, cy + 78);
  g.quadraticCurveTo(cx - 115, cy + 102, cx - 175, cy + 12);
  g.closePath();
  g.fill();

  // Dark clotted hemoglobin patches + directional spray streaks & droplets
  g.fillStyle = 'rgba(72,4,12,0.84)';
  for (const [px, py, rx, ry, rot] of [
    [cx - 48, cy + 10, 56, 26, -0.25],
    [cx + 62, cy + 22, 48, 22, 0.3],
    [cx - 125, cy + 32, 32, 14, -0.4],
  ]) {
    g.beginPath();
    g.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
    g.fill();
  }

  // Fine scattered arterial droplets & streaks across snow around impact
  for (let d = 0; d < 38; d++) {
    const ang = bRnd() * Math.PI * 2;
    const dist = 110 + bRnd() * 195;
    const dx = cx + Math.cos(ang) * dist * 1.25;
    const dy = cy + 15 + Math.sin(ang) * dist * 0.56;
    const dr = 2.5 + bRnd() * 8.5;
    g.fillStyle = d % 3 === 0 ? 'rgba(84,6,14,0.88)' : 'rgba(154,12,24,0.82)';
    g.beginPath();
    g.ellipse(dx, dy, dr * (1 + bRnd() * 0.9), dr * 0.7, ang, 0, Math.PI * 2);
    g.fill();
  }

  // Elder Hunter's blood-stained fur trapper cap lying crooked in snow
  g.save();
  g.translate(cx - 85, cy - 24);
  g.rotate(-0.24);
  g.fillStyle = '#333B34';
  g.strokeStyle = INK;
  g.lineWidth = 4.5;
  g.beginPath();
  g.roundRect(-86, -54, 172, 92, 34);
  g.fill();
  g.stroke();
  g.fillStyle = '#7B7F87';
  g.beginPath();
  g.roundRect(-94, -18, 46, 86, 16);
  g.roundRect(48, -18, 46, 86, 16);
  g.roundRect(-62, -52, 124, 42, 14);
  g.fill();
  g.stroke();
  // Realistic blood splatter across crown & fur earflap
  g.fillStyle = 'rgba(128,8,20,0.88)';
  g.beginPath();
  g.ellipse(22, -16, 28, 16, 0.3, 0, Math.PI * 2);
  g.ellipse(66, 22, 16, 24, -0.2, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Empty brass-rimmed red 12-gauge shotgun casing resting in bloody snow
  const glint = 0.65 + 0.35 * Math.sin(t * 5.2) * revealP;
  g.save();
  g.translate(cx + 145, cy + 44);
  g.rotate(0.48);
  drawPanelRect(g, -46, -15, 68, 30, '#8E1420', 3, INK);
  drawPanelRect(g, 22, -16, 24, 32, '#DFBA58', 3, INK);
  g.fillStyle = `rgba(255,248,205,${glint.toFixed(2)})`;
  g.fillRect(-30, -9, 44, 5);
  g.restore();
  g.restore();
}

function drawEp6LedgerPageOne(
  g: CanvasRenderingContext2D,
  t: number,
  openP: number,
  highlightSeal: boolean
) {
  const e = easeOutCubic(clamp(openP, 0, 1));
  g.save();
  g.textBaseline = 'alphabetic';
  g.translate(LOGICAL_W * 0.5, lerp(1180, 910, e));
  g.scale(lerp(0.55, 1.0, e), lerp(0.55, 1.0, e));
  g.rotate(-0.02);

  g.shadowColor = 'rgba(0,0,0,0.92)';
  g.shadowBlur = 46;
  drawPanelRect(g, -434, -298, 868, 596, '#2A170F', 6, '#120A07');
  g.shadowColor = 'transparent';

  drawPanelRect(g, -404, -268, 394, 536, '#CBB585', 3, '#2D2118');
  drawPanelRect(g, 10, -268, 394, 536, '#C5AF7D', 3, '#2D2118');

  const spineG = g.createLinearGradient(-34, 0, 34, 0);
  spineG.addColorStop(0, 'rgba(20,12,8,0)');
  spineG.addColorStop(0.5, 'rgba(15,8,5,0.68)');
  spineG.addColorStop(1, 'rgba(20,12,8,0)');
  g.fillStyle = spineG;
  g.fillRect(-34, -268, 68, 536);

  g.fillStyle = '#3E1614';
  g.font = '700 34px "Caveat", "Segoe Script", cursive, Georgia, serif';
  g.textAlign = 'center';
  g.fillText('Yayla Bekçi Defteri', -206, -214);
  g.font = '700 26px "Caveat", "Segoe Script", cursive, Georgia, serif';
  g.fillStyle = '#52402C';
  g.fillText('— Sayfa 1 · 1986 —', -206, -174);

  if (highlightSeal) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 8.5);
    g.fillStyle = `rgba(214,40,57,${(0.16 + pulse * 0.14).toFixed(2)})`;
    g.fillRect(28, -162, 358, 224);
    g.strokeStyle = PAL.bloodBright;
    g.lineWidth = 3;
    g.strokeRect(28, -162, 358, 224);
  }
  g.textAlign = 'left';
  g.fillStyle = '#2B1512';
  g.font = '700 32px "Caveat", "Segoe Script", cursive, Georgia, serif';
  g.fillText('“Yaylayı tutan mühür,', 46, -112);
  g.fillText('kuzey sırtındaki', 46, -54);
  g.fillText('eski taş mahsendedir.”', 46, 4);

  g.fillStyle = '#9E111E';
  g.strokeStyle = '#52070E';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(105, 165, 36, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#C8A44E';
  g.font = 'bold 20px Georgia, serif';
  g.textAlign = 'center';
  g.fillText('M', 105, 172);

  g.textAlign = 'right';
  g.fillStyle = '#1E1410';
  g.font = 'italic 700 34px "Caveat", "Segoe Script", cursive, Georgia, serif';
  g.fillText('Muhtar Rıza K.', 372, 168);

  g.fillStyle = KEREM_BROWN_JACKET.skin;
  g.strokeStyle = INK;
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(-365, 224, 92, 68, 22);
  g.fill();
  g.stroke();
  g.beginPath();
  g.roundRect(272, 224, 92, 68, 22);
  g.fill();
  g.stroke();
  g.fillStyle = KEREM_BROWN_JACKET.coat;
  g.fillRect(-382, 272, 118, 48);
  g.fillRect(264, 272, 118, 48);
  g.restore();
}

function drawEp6FountainMonument(g: CanvasRenderingContext2D, cx: number, cy: number) {
  g.save();
  // Ground shadow under stone fountain trough
  g.fillStyle = 'rgba(12,20,38,0.34)';
  g.beginPath();
  g.ellipse(cx, cy + 48, 215, 36, 0, 0, Math.PI * 2);
  g.fill();

  // Weathered cut-stone mountain fountain arch wall
  drawPanelRect(g, cx - 155, cy - 280, 310, 275, '#464E5C', 4, '#0D1017');
  drawPanelRect(g, cx - 172, cy - 300, 344, 34, '#CBD9E9', 3, '#0D1017');
  for (let sy = cy - 235; sy < cy - 25; sy += 52) {
    g.strokeStyle = 'rgba(10,13,20,0.48)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx - 155, sy);
    g.lineTo(cx + 155, sy);
    g.stroke();
  }
  drawPanelRect(g, cx - 85, cy - 210, 170, 175, '#333946', 3, '#0D1017');
  // Frozen iron pipe spout & icicles
  drawPanelRect(g, cx - 14, cy - 122, 28, 36, '#1E222B', 2);
  g.fillStyle = '#B7D4F0';
  g.beginPath();
  g.moveTo(cx - 12, cy - 88);
  g.lineTo(cx - 4, cy - 42);
  g.lineTo(cx + 4, cy - 88);
  g.closePath();
  g.fill();

  // Stone basin trough filled with ice & snow
  drawPanelRect(g, cx - 185, cy - 45, 370, 96, '#505968', 4, '#0D1017');
  drawPanelRect(g, cx - 165, cy - 34, 330, 38, '#90ADC9', 2.5, '#0D1017');
  g.restore();
}

function drawEp6StoneFountainScene(g: CanvasRenderingContext2D, t: number) {
  g.save();
  const cx = 540;
  const cy = 1020;
  const rx = 315;
  const ry = 138;
  const count = 28;

  const drawFoot = (ang: number, rMul: number) => {
    const fx = cx + Math.cos(ang) * rx * rMul;
    const fy = cy + Math.sin(ang) * ry * rMul;
    g.fillStyle = 'rgba(20,34,58,0.22)';
    g.beginPath();
    g.ellipse(fx, fy + 3, 18, 28, ang + Math.PI * 0.5, 0, Math.PI * 2);
    g.fill();
    drawBareFootprintMark(g, fx, fy, 0.86, ang + Math.PI * 0.5);
  };

  // 1) Back-half bare footprints passing BEHIND the stone fountain (sin(ang) < 0)
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    if (Math.sin(ang) < 0) {
      drawFoot(ang, i % 2 === 0 ? 1.03 : 0.94);
    }
  }

  // 2) Render stone fountain monument cleanly in midground over rear snow/footprints
  drawEp6FountainMonument(g, cx, cy);

  // 3) Front-half bare footprints circling IN FRONT OF & AROUND the fountain sides (sin(ang) >= 0)
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    if (Math.sin(ang) >= 0) {
      drawFoot(ang, i % 2 === 0 ? 1.03 : 0.94);
    }
  }

  void t;
  g.restore();
}

function drawEp6SlopeTornSweater(
  g: CanvasRenderingContext2D,
  t: number,
  focusSweater: boolean,
  keremTalking: boolean,
  talkAmp: number,
  mouthEnabled: boolean
) {
  g.save();
  const bx = 665;
  const by = 1130;
  g.strokeStyle = '#1E1510';
  g.lineWidth = 8;
  g.lineCap = 'round';
  for (const [dx, dy] of [[-75, -60], [65, -95], [95, -25], [-40, -110]]) {
    g.beginPath();
    g.moveTo(bx, by + 40);
    g.quadraticCurveTo(bx + dx * 0.5, by + dy * 0.5, bx + dx, by + dy);
    g.stroke();
  }
  const flutter = Math.sin(t * 5.4) * 5;
  g.fillStyle = AHMET_PALTOSUZ.coat;
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(bx - 12, by - 58);
  g.lineTo(bx + 36, by - 46);
  g.lineTo(bx + 42 + flutter, by + 8);
  g.lineTo(bx + 18 + flutter, by - 6);
  g.lineTo(bx - 4 + flutter, by + 16);
  g.lineTo(bx - 24, by - 12);
  g.closePath();
  g.fill();
  g.stroke();

  if (focusSweater) {
    drawChar(g, KEREM_BROWN_JACKET, {
      x: 415,
      y: 1475,
      t,
      face: 0.72,
      pose: 'hold_axe',
      emotion: 'terrified',
      isTalking: keremTalking,
      talkAmp,
      mouthEnabled,
      drawHeldAxe: true,
    });
    if (keremTalking) drawColdBreathMist(g, 455, 815, (t * 1.3) % 1);
  } else {
    const climbP = clamp((t - 120.2) / 3.75, 0, 1);
    drawChar(g, KEREM_BROWN_JACKET, {
      x: lerp(250, 445, climbP),
      y: lerp(1495, 1340, climbP),
      t,
      face: 0.65,
      pose: 'hold_axe',
      emotion: 'worried',
      walkPhase: t * 6.5,
      walkAmp: 0.9,
      lean: 0.14,
      customScale: 0.85,
      drawHeldAxe: true,
    });
  }
  drawSnow(g, t, 85, true);
  g.restore();
}

function drawEp6NorthRidgeCellar(
  g: CanvasRenderingContext2D,
  t: number,
  clearP: number,
  axeRaiseP: number,
  knockPulse: number,
  subMode: 'arrive' | 'clear' | 'raise' | 'knock'
) {
  g.save();
  drawEp6IronHatchCloseUp(g, t, clearP, knockPulse, true);

  if (subMode === 'arrive') {
    const arrP = clamp((t - 129.0) / 5.4, 0, 1);
    drawChar(g, KEREM_BROWN_JACKET, {
      x: lerp(220, 385, arrP),
      y: lerp(1430, 1365, arrP),
      t,
      face: 0.58,
      pose: 'hold_axe',
      emotion: 'worried',
      walkPhase: t * 6.0,
      walkAmp: 0.75,
      customScale: 0.92,
      drawHeldAxe: true,
    });
  } else if (subMode === 'clear') {
    // Axe planted upright in snowbank while Kerem kneels & visibly scrapes snow aside onto both left & right mounds!
    drawAxeProp(g, 265, 1280, -0.22);
    const sweep = Math.sin(t * 9.5);
    drawChar(g, KEREM_BROWN_JACKET, {
      x: 410 + sweep * 14,
      y: 1385,
      t,
      face: 0.55,
      pose: 'reach_table',
      emotion: 'worried',
      lean: 0.28,
      crouch: 0.84,
      gestureAmp: 0.95,
      customScale: 0.92,
    });
    // Flying snow clumps brushed outward toward side snow mounds
    const srnd = mulberry32(Math.floor(t * 28) + 33);
    g.fillStyle = 'rgba(225,240,255,0.88)';
    for (let i = 0; i < 14; i++) {
      const dir = i % 2 === 0 ? -1 : 1;
      const fx = 540 + dir * (65 + srnd() * 210);
      const fy = 1175 - srnd() * 85;
      g.beginPath();
      g.ellipse(fx, fy, 5 + srnd() * 8, 4 + srnd() * 6, srnd(), 0, Math.PI * 2);
      g.fill();
    }
  } else if (subMode === 'raise') {
    // Standing with two-handed axe lifting cleanly overhead
    drawChar(g, KEREM_BROWN_JACKET, {
      x: 410,
      y: 1365,
      t,
      face: 0.55,
      pose: 'hold_axe_two',
      emotion: axeRaiseP > 0.5 ? 'terrified' : 'worried',
      lean: 0.08,
      crouch: 0.14,
      axeRaise: easeOutCubic(axeRaiseP),
      customScale: 0.92,
      drawHeldAxe: true,
    });
  } else {
    // Macro knock close-up: Kerem stays visible holding raised axe above vibrating iron hatch
    drawChar(g, KEREM_BROWN_JACKET, {
      x: 410,
      y: 1365,
      t,
      face: 0.55,
      pose: 'hold_axe_two',
      emotion: 'terrified',
      lean: 0.08,
      crouch: 0.14,
      axeRaise: 1.0,
      customScale: 0.92,
      drawHeldAxe: true,
    });
  }
  g.restore();
}

function applyEp6DayToNightWash(
  g: CanvasRenderingContext2D,
  t: number,
  mode: 'afternoon_sky' | 'fountain_dusk' | 'sunset_slope' | 'night_cellar'
) {
  g.save();
  if (mode === 'afternoon_sky') {
    // 106.9 (bright afternoon) -> 116.1 (cooling late afternoon)
    const p = clamp((t - 106.9) / 9.2, 0, 1);
    const alpha = lerp(0.02, 0.28, p);
    g.fillStyle = `rgba(22,36,68,${alpha.toFixed(2)})`;
    g.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
  } else if (mode === 'fountain_dusk') {
    // 116.1 -> 120.2 fading cool blue dusk
    const p = clamp((t - 116.1) / 4.1, 0, 1);
    const alpha = lerp(0.28, 0.42, p);
    g.fillStyle = `rgba(18,28,58,${alpha.toFixed(2)})`;
    g.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
  } else if (mode === 'sunset_slope') {
    // 120.2 -> 129.0 dying orange sunset smoothly sinking into deep indigo twilight!
    const p = clamp((t - 120.2) / 8.8, 0, 1);
    const grad = g.createLinearGradient(0, 0, 0, LOGICAL_H);
    grad.addColorStop(0, `rgba(12,18,46,${lerp(0.18, 0.62, p).toFixed(2)})`);
    grad.addColorStop(0.55, `rgba(38,24,42,${lerp(0.1, 0.48, p).toFixed(2)})`);
    grad.addColorStop(1, `rgba(8,14,34,${lerp(0.16, 0.56, p).toFixed(2)})`);
    g.fillStyle = grad;
    g.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
  } else {
    // 129.0 -> 133.5 final twilight glow fading completely to pitch night right as he arrives at stone cellar!
    const rem = 1 - clamp((t - 129.0) / 4.5, 0, 1);
    if (rem > 0.02) {
      const duskWarm = g.createLinearGradient(0, 0, 0, LOGICAL_H * 0.65);
      duskWarm.addColorStop(0, `rgba(68,52,82,${(rem * 0.28).toFixed(2)})`);
      duskWarm.addColorStop(1, `rgba(145,86,58,${(rem * 0.16).toFixed(2)})`);
      g.fillStyle = duskWarm;
      g.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H * 0.72);
    }
  }
  g.restore();
}


function drawKeremSittingOnBedWithAxe(
  g: CanvasRenderingContext2D,
  t: number,
  emotion: 'terrified' | 'tired' | 'worried',
  cfgOverride: CharConfig = KEREM_BROWN_JACKET,
  lookAtBedItems = false
) {
  const cfg = cfgOverride;
  const lineCol = '#121018';
  const breath = Math.sin(t * 2.1) * 1.8;

  g.save();
  // Mask out the centered flat vertical mattress of yer_yatagi so the 3/4 side bed sits cleanly against right wall
  g.fillStyle = '#17100D';
  g.fillRect(320, 1155, 445, 450);
  g.strokeStyle = 'rgba(4,4,10,0.55)';
  g.lineWidth = 3;
  for (let py = 1200; py <= 1460; py += 88) {
    g.beginPath();
    g.moveTo(320, py);
    g.lineTo(765, py);
    g.stroke();
  }

  // Subtle moonlight/doorway spill coming from the interior doorway on far left
  const doorLight = g.createLinearGradient(0, 560, 480, 1460);
  doorLight.addColorStop(0, 'rgba(110,145,195,0.22)');
  doorLight.addColorStop(1, 'rgba(15,24,42,0)');
  g.fillStyle = doorLight;
  g.fillRect(0, 520, 520, 960);

  // Straight, level wooden bed & flat mattress along right half of sleeping room (x: 472..925)
  drawPanelRect(g, 892, 1120, 38, 345, '#2A1B12', 3.5, lineCol);
  drawPanelRect(g, 485, 1365, 34, 100, '#2A1B12', 3, lineCol);
  drawPanelRect(g, 865, 1365, 34, 100, '#2A1B12', 3, lineCol);
  drawPanelRect(g, 472, 1320, 435, 58, '#3B261A', 3.5, lineCol);

  // Straight level mattress (no diagonal skew)
  drawPanelRect(g, 476, 1228, 422, 96, '#C7BBA3', 3.5, lineCol);
  g.fillStyle = '#A79B83';
  g.fillRect(476, 1288, 422, 36);

  // Straight pillow at headboard right + straight thick quilt tucked behind Kerem
  g.fillStyle = '#E0D6C4';
  g.strokeStyle = lineCol;
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(780, 1192, 118, 46, 16);
  g.fill();
  g.stroke();
  drawQuiltBlanket(g, 645, 1216, 240, 96, true);

  if (lookAtBedItems) {
    // Open/worn 1986 watchman's ledger & crimson-ribboned spare brass key placed clearly beside Kerem on mattress!
    drawPanelRect(g, 682, 1204, 122, 74, '#2A160E', 3.5, lineCol);
    drawPanelRect(g, 692, 1212, 48, 58, '#C9B182', 1.8, '#2D2118');
    drawPanelRect(g, 746, 1212, 48, 58, '#C3AA78', 1.8, '#2D2118');
    g.strokeStyle = '#3B1E18';
    g.lineWidth = 2;
    for (let ly = 1224; ly <= 1254; ly += 10) {
      g.beginPath();
      g.moveTo(698, ly);
      g.lineTo(732, ly);
      g.moveTo(752, ly);
      g.lineTo(786, ly);
      g.stroke();
    }
    // Red-ribboned brass key right beside the ledger
    g.fillStyle = '#DFBA58';
    g.strokeStyle = '#18120B';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(834, 1236, 15, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#C7BBA3';
    g.beginPath();
    g.arc(834, 1236, 5.5, 0, Math.PI * 2);
    g.fill();
    drawPanelRect(g, 847, 1232, 44, 9, '#DFBA58', 2.2, '#18120B');
    g.strokeStyle = '#C41626';
    g.lineWidth = 6.5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(824, 1246);
    g.quadraticCurveTo(806, 1278, 834, 1292);
    g.moveTo(836, 1248);
    g.quadraticCurveTo(855, 1276, 872, 1286);
    g.stroke();
  }

  // --- KEREM PHYSICALLY SITTING ON THE FRONT-LEFT EDGE OF THE BED ---
  const seatX = 578;
  const seatY = 1262;
  const kneeX = 452;
  const kneeY = 1272;

  // Farther (right) leg + boot on floorboards
  g.fillStyle = '#171C28';
  g.strokeStyle = lineCol;
  g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(seatX - 10, seatY - 18);
  g.lineTo(kneeX - 18, kneeY - 14);
  g.lineTo(kneeX - 36, 1434);
  g.lineTo(kneeX + 2, 1434);
  g.lineTo(kneeX + 18, kneeY + 18);
  g.lineTo(seatX + 18, seatY + 20);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#211813';
  g.beginPath();
  g.roundRect(kneeX - 52, 1430, 56, 36, 9);
  g.fill();
  g.stroke();

  // Nearer (left/foreground) leg + heavy boot flat on floorboards
  g.fillStyle = '#1F2636';
  g.beginPath();
  g.moveTo(seatX + 4, seatY - 14);
  g.lineTo(kneeX + 6, kneeY - 12);
  g.lineTo(kneeX - 10, 1442);
  g.lineTo(kneeX + 26, 1442);
  g.lineTo(kneeX + 38, kneeY + 20);
  g.lineTo(seatX + 32, seatY + 24);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#281D17';
  g.beginPath();
  g.roundRect(kneeX - 24, 1438, 58, 36, 9);
  g.fill();
  g.stroke();

  // Seated torso in thick brown jacket & dark red scarf
  g.save();
  g.translate(seatX + 8, seatY + 6 + breath * 0.4);
  g.rotate(lookAtBedItems ? 0.04 : -0.08);
  g.fillStyle = cfg.coat;
  g.strokeStyle = lineCol;
  g.lineWidth = 3.3;
  g.beginPath();
  g.roundRect(-62, -214, 126, 222, 24);
  g.fill();
  g.stroke();
  g.strokeStyle = 'rgba(10,14,10,0.4)';
  g.lineWidth = 2.2;
  for (const qy of [-160, -112, -64]) {
    g.beginPath();
    g.moveTo(-58, qy);
    g.quadraticCurveTo(0, qy + 6, 58, qy);
    g.stroke();
  }
  if (cfg.scarf) {
    drawPanelRect(g, -50, -216, 100, 28, cfg.scarf, 2.8, lineCol);
    drawPanelRect(g, -28, -190, 22, 54, cfg.scarf, 2.5, lineCol);
  }
  // Head either looking LEFT toward doorway (Ep 5) or rotated RIGHT & tilted DOWN directly toward ledger & key (Ep 6)
  g.save();
  g.translate(lookAtBedItems ? 8 : -6, -268);
  if (lookAtBedItems) {
    g.rotate(0.28);
    g.scale(1.12, 1.12);
  } else {
    g.scale(-1.12, 1.12);
  }
  drawCharHead(g, cfg, {
    face: lookAtBedItems ? 0.82 : 0.78,
    emotion,
    isTalking: false,
    talkAmp: 0,
    mouthEnabled: false,
    darkSilhouette: false,
    eyesClosed: false,
    pose: 'idle',
    lineCol,
  });
  g.restore();
  g.restore();

  // --- HEAVY WOOD AXE LYING HORIZONTALLY ACROSS KEREM'S KNEES ---
  g.save();
  g.translate(kneeX + 46, kneeY - 16);
  g.rotate(-1.48);
  drawAxeProp(g, 0, 0, 0);
  g.restore();

  for (const [shX, shY, hx, hy, col] of [
    [seatX - 18, seatY - 168 + breath * 0.4, kneeX + 18, kneeY - 22, cfg.coatShade],
    [seatX + 18, seatY - 166 + breath * 0.4, kneeX + 64, kneeY - 18, cfg.coat],
  ] as const) {
    const ex = shX - 42;
    const ey = (shY + hy) * 0.5 + 16;
    g.strokeStyle = lineCol;
    g.lineWidth = 34;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(shX, shY);
    g.lineTo(ex, ey);
    g.lineTo(hx, hy);
    g.stroke();
    g.strokeStyle = col;
    g.lineWidth = 26;
    g.stroke();
    g.fillStyle = cfg.skin;
    g.strokeStyle = lineCol;
    g.lineWidth = 2.8;
    g.beginPath();
    g.arc(hx, hy, 14, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  g.restore();
}

function drawFlashlightProp(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle = -0.24,
  lit = true
) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  // Heavy brushed tactical metal flashlight body + flared bezel
  drawPanelRect(g, -22, -9, 44, 18, '#2B313C', 2.4, '#07090D');
  drawPanelRect(g, 18, -13, 16, 26, '#3C4454', 2.4, '#07090D');
  g.fillStyle = lit ? '#E8F6FF' : '#3E4858';
  g.beginPath();
  g.ellipse(34, 0, 4, 10, 0, 0, Math.PI * 2);
  g.fill();
  if (lit) {
    const lensGlow = g.createRadialGradient(35, 0, 2, 35, 0, 32);
    lensGlow.addColorStop(0, 'rgba(235,248,255,0.92)');
    lensGlow.addColorStop(1, 'rgba(180,225,255,0)');
    g.fillStyle = lensGlow;
    g.beginPath();
    g.arc(35, 0, 32, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function getFlashlightBeamFromChar(
  cfg: CharConfig,
  opts: {
    x: number;
    y: number;
    t: number;
    lean?: number;
    crouch?: number;
    customScale?: number;
    flip?: boolean;
    flashlightAngle?: number;
    beamDist?: number;
  }
) {
  const s = (opts.customScale ?? cfg.s ?? 1) * 1.15;
  const cr = clamp(opts.crouch ?? 0, 0, 1);
  const hipDrop = cr * 62;
  const lean = opts.lean ?? 0;
  const flip = opts.flip ?? false;
  const fAng = opts.flashlightAngle ?? -0.24;
  const lArm = getArmJoints('hold_flashlight', 'L', opts.t);
  const lx = lArm.hx - 4;
  const ly = lArm.hy + hipDrop - 4;
  const tipLocalX = lx + Math.cos(fAng) * 35;
  const tipLocalY = ly + Math.sin(fAng) * 35;
  const rx = tipLocalX * Math.cos(lean) - tipLocalY * Math.sin(lean);
  const ry = tipLocalX * Math.sin(lean) + tipLocalY * Math.cos(lean);
  const sx = opts.x + (flip ? -1 : 1) * rx * s;
  const sy = opts.y + ry * s;
  const worldAngle = flip ? Math.PI - (fAng + lean) : fAng + lean;
  const dist = opts.beamDist ?? 560;
  return {
    sx,
    sy,
    worldAngle,
    tx: sx + Math.cos(worldAngle) * dist,
    ty: sy + Math.sin(worldAngle) * dist,
  };
}

function drawFlashlightCone(
  g: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  spread = 0.44,
  alpha = 0.8
) {
  const dx = tx - sx;
  const dy = ty - sy;
  const dist = Math.max(180, Math.hypot(dx, dy));
  const ang = Math.atan2(dy, dx);
  const halfW = Math.tan(spread * 0.5) * dist;
  const innerHalfW = Math.tan(spread * 0.24) * dist;

  g.save();
  g.translate(sx, sy);
  g.rotate(ang);

  // Outer volumetric dust beam starting cleanly at the flashlight bezel (sx, sy)
  const grad = g.createLinearGradient(0, 0, dist, 0);
  grad.addColorStop(0, `rgba(232,248,255,${(alpha * 0.78).toFixed(2)})`);
  grad.addColorStop(0.55, `rgba(195,232,255,${(alpha * 0.38).toFixed(2)})`);
  grad.addColorStop(1, 'rgba(150,200,255,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, -7);
  g.lineTo(dist, -halfW);
  g.lineTo(dist, halfW);
  g.lineTo(0, 7);
  g.closePath();
  g.fill();

  // Bright core beam ray
  const core = g.createLinearGradient(0, 0, dist * 0.94, 0);
  core.addColorStop(0, `rgba(255,255,255,${(alpha * 0.65).toFixed(2)})`);
  core.addColorStop(0.6, `rgba(220,242,255,${(alpha * 0.28).toFixed(2)})`);
  core.addColorStop(1, 'rgba(200,235,255,0)');
  g.fillStyle = core;
  g.beginPath();
  g.moveTo(0, -4);
  g.lineTo(dist * 0.94, -innerHalfW);
  g.lineTo(dist * 0.94, innerHalfW);
  g.lineTo(0, 4);
  g.closePath();
  g.fill();

  // Real additive surface illumination pool wherever the beam hits (tx, ty)
  g.globalCompositeOperation = 'screen';
  const spotR = Math.max(115, halfW * 0.95);
  const spot = g.createRadialGradient(dist * 0.88, 0, 8, dist * 0.88, 0, spotR);
  spot.addColorStop(0, `rgba(235,248,255,${Math.min(0.88, alpha * 0.76).toFixed(2)})`);
  spot.addColorStop(0.42, `rgba(175,218,255,${Math.min(0.58, alpha * 0.44).toFixed(2)})`);
  spot.addColorStop(1, 'rgba(120,175,230,0)');
  g.fillStyle = spot;
  g.beginPath();
  g.arc(dist * 0.88, 0, spotR, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawEp7TopHookBanner(g: CanvasRenderingContext2D, t: number) {
  const fade = t > 3.0 ? clamp(1 - (t - 3.0) / 0.45, 0, 1) : 1;
  g.save();
  g.globalAlpha = fade;
  const cx = LOGICAL_W * 0.5;
  // Slightly above vertical center with ZERO box/frame, dark blood-obsidian horror typography
  g.textAlign = 'center';
  g.textBaseline = 'middle';

  g.shadowColor = 'rgba(0, 0, 0, 0.96)';
  g.shadowBlur = 26;
  g.shadowOffsetX = 0;
  g.shadowOffsetY = 8;

  // Darker crimson-to-black gradient leaning more heavily into black ("biraz daha siyaha çalsın")
  const grad1 = g.createLinearGradient(0, 645, 0, 742);
  grad1.addColorStop(0, '#7D0916');
  grad1.addColorStop(0.45, '#330208');
  grad1.addColorStop(0.85, '#090103');
  grad1.addColorStop(1, '#020001');

  g.font = '900 84px Impact, "Arial Black", sans-serif';
  g.lineWidth = 11;
  g.strokeStyle = 'rgba(3, 1, 2, 0.98)';
  g.strokeText('40 YILLIK MÜHÜR', cx, 692);
  g.fillStyle = grad1;
  g.fillText('40 YILLIK MÜHÜR', cx, 692);

  const grad2 = g.createLinearGradient(0, 742, 0, 845);
  grad2.addColorStop(0, '#8E0B1A');
  grad2.addColorStop(0.48, '#380209');
  grad2.addColorStop(0.88, '#080102');
  grad2.addColorStop(1, '#020001');

  g.font = '900 102px Impact, "Arial Black", sans-serif';
  g.strokeText('KIRILDI', cx, 788);
  g.fillStyle = grad2;
  g.fillText('KIRILDI', cx, 788);

  // Crisp subtle dark-crimson upper edge glint so letters pop cleanly against the winter backdrop
  g.shadowBlur = 0;
  g.shadowOffsetY = 0;
  g.strokeStyle = 'rgba(195, 32, 48, 0.28)';
  g.lineWidth = 2;
  g.font = '900 84px Impact, "Arial Black", sans-serif';
  g.strokeText('40 YILLIK MÜHÜR', cx, 692);
  g.font = '900 102px Impact, "Arial Black", sans-serif';
  g.strokeText('KIRILDI', cx, 788);
  g.restore();
}

function drawEp7BloodNightVillage(g: CanvasRenderingContext2D, t: number) {
  g.save();
  // ONLY upper sky atmosphere tinted reddish-blackish — mountains, pines, snow & village houses stay crisp night winter!
  const bloodSky = g.createLinearGradient(0, -100, 0, 272);
  bloodSky.addColorStop(0, 'rgba(6, 1, 4, 0.98)');
  bloodSky.addColorStop(0.48, 'rgba(34, 4, 11, 0.94)');
  bloodSky.addColorStop(0.82, 'rgba(68, 8, 19, 0.78)');
  bloodSky.addColorStop(1, 'rgba(42, 6, 14, 0)');
  g.fillStyle = bloodSky;
  g.fillRect(-100, -100, LOGICAL_W + 200, 380);

  // Subtle drifting dark storm clouds across the reddish-black sky
  for (let c = 0; c < 4; c++) {
    const cx = ((c * 310 + t * 18) % (LOGICAL_W + 360)) - 180;
    const cy = 95 + (c % 2) * 58;
    const cg = g.createRadialGradient(cx, cy, 20, cx, cy, 175);
    cg.addColorStop(0, 'rgba(10, 2, 5, 0.56)');
    cg.addColorStop(1, 'rgba(10, 2, 5, 0)');
    g.fillStyle = cg;
    g.fillRect(cx - 190, cy - 80, 380, 160);
  }

  // Scaled-down ominous Blood Moon hanging cleanly in the reddish-black sky above the ridge
  const moonX = 785;
  const moonY = 166;
  const moonR = 76;
  const pulse = 0.5 + 0.5 * Math.sin(t * 4.4);

  const halo = g.createRadialGradient(moonX, moonY, moonR * 0.75, moonX, moonY, moonR * 2.3);
  halo.addColorStop(0, `rgba(175, 18, 34, ${(0.38 + pulse * 0.1).toFixed(2)})`);
  halo.addColorStop(0.5, 'rgba(92, 8, 18, 0.18)');
  halo.addColorStop(1, 'rgba(20, 2, 6, 0)');
  g.fillStyle = halo;
  g.beginPath();
  g.arc(moonX, moonY, moonR * 2.3, 0, Math.PI * 2);
  g.fill();

  const disc = g.createRadialGradient(moonX - 16, moonY - 18, 10, moonX, moonY, moonR);
  disc.addColorStop(0, '#E3394A');
  disc.addColorStop(0.5, '#A40F20');
  disc.addColorStop(0.88, '#58050E');
  disc.addColorStop(1, '#260206');
  g.fillStyle = disc;
  g.beginPath();
  g.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  g.fill();

  // Subtle lunar craters on the smaller blood moon
  g.save();
  g.beginPath();
  g.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  g.clip();
  for (const [cx, cy, cr, rot] of [
    [moonX - 22, moonY - 12, 18, 0.3],
    [moonX + 20, moonY - 24, 14, -0.4],
    [moonX + 10, moonY + 18, 22, 0.2],
    [moonX - 28, moonY + 24, 12, -0.2],
  ]) {
    g.fillStyle = 'rgba(32, 2, 7, 0.4)';
    g.beginPath();
    g.ellipse(cx, cy, cr * 1.15, cr * 0.85, rot, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  g.restore();
}

function drawEp7CinematicHookEffect(g: CanvasRenderingContext2D, t: number, shotId: string) {
  g.save();
  // Smooth cinematic top/bottom dark vignette framing (no red wash!)
  const topFade = g.createLinearGradient(0, 0, 0, 240);
  topFade.addColorStop(0, 'rgba(2, 3, 7, 0.72)');
  topFade.addColorStop(1, 'rgba(2, 3, 7, 0)');
  g.fillStyle = topFade;
  g.fillRect(-100, -100, LOGICAL_W + 200, 340);

  const botFade = g.createLinearGradient(0, LOGICAL_H - 360, 0, LOGICAL_H + 100);
  botFade.addColorStop(0, 'rgba(2, 3, 7, 0)');
  botFade.addColorStop(1, 'rgba(2, 3, 7, 0.85)');
  g.fillStyle = botFade;
  g.fillRect(-100, LOGICAL_H - 360, LOGICAL_W + 200, 460);

  // Drifting cold silver-blue alpine valley fog ribbons gliding slowly across the scene
  for (let i = 0; i < 4; i++) {
    const prog = ((t * 0.18 + i * 0.26) % 1);
    const fx = lerp(-260, LOGICAL_W + 260, prog);
    const fy = shotId === 'b7_s01' ? 560 + i * 285 : 940 + i * 195;
    const fg = g.createRadialGradient(fx, fy, 18, fx, fy, 290);
    fg.addColorStop(0, 'rgba(175, 205, 240, 0.14)');
    fg.addColorStop(0.55, 'rgba(120, 158, 205, 0.06)');
    fg.addColorStop(1, 'rgba(90, 125, 175, 0)');
    g.fillStyle = fg;
    g.fillRect(fx - 310, fy - 130, 620, 260);
  }

  // Subtle volumetric anamorphic cold moonlight shimmer sweep
  const sweepX = lerp(-240, LOGICAL_W + 240, clamp(t / 4.15, 0, 1));
  g.save();
  g.globalCompositeOperation = 'screen';
  const beam = g.createLinearGradient(sweepX - 220, 0, sweepX + 220, 460);
  beam.addColorStop(0, 'rgba(180, 215, 255, 0)');
  beam.addColorStop(0.5, 'rgba(190, 222, 255, 0.13)');
  beam.addColorStop(1, 'rgba(180, 215, 255, 0)');
  g.fillStyle = beam;
  g.beginPath();
  g.moveTo(sweepX - 180, -100);
  g.lineTo(sweepX + 80, -100);
  g.lineTo(sweepX + 420, LOGICAL_H + 100);
  g.lineTo(sweepX + 120, LOGICAL_H + 100);
  g.closePath();
  g.fill();
  g.restore();
  g.restore();
}

function drawEp7AnimatedTunnelBackdrop(g: CanvasRenderingContext2D, t: number) {
  g.save();
  // Eerie subterranean frost mist, faint rim-lit rock floor & pitch-black abyss deep inside the tunnel
  const tx = 838;
  const ty = 1135;
  const breath = 0.5 + 0.5 * Math.sin(t * 2.2 + 1.0);

  // Faint cold cavernous depth rim near the entrance fading strictly to pitch-black (#010103) at the far end
  const abyss = g.createRadialGradient(tx, ty + 15, 18, tx, ty, 330);
  abyss.addColorStop(0, 'rgba(1, 1, 3, 0.98)');
  abyss.addColorStop(0.38, `rgba(12, 18, 28, ${(0.42 + breath * 0.08).toFixed(2)})`);
  abyss.addColorStop(0.75, 'rgba(32, 46, 68, 0.22)');
  abyss.addColorStop(1, 'rgba(2, 3, 7, 0)');
  g.fillStyle = abyss;
  g.fillRect(635, 740, 405, 730);

  // Subtle creeping cold ground mist drifting forward from the rocky tunnel throat
  for (let i = 0; i < 6; i++) {
    const shift = (t * 0.22 + i * 0.18) % 1;
    const mx = tx - 95 + shift * 155 + Math.sin(t * 1.7 + i) * 24;
    const my = 1365 - shift * 310;
    const mg = g.createRadialGradient(mx, my, 8, mx, my, 88);
    mg.addColorStop(0, `rgba(165, 205, 240, ${(0.22 * Math.sin(shift * Math.PI)).toFixed(2)})`);
    mg.addColorStop(1, 'rgba(165, 205, 240, 0)');
    g.fillStyle = mg;
    g.fillRect(mx - 95, my - 95, 190, 190);
  }

  // Slow cold ceiling water drops falling inside the tunnel mouth
  for (let d = 0; d < 3; d++) {
    const dp = (t * 0.72 + d * 0.34) % 1;
    const dx = 755 + d * 78;
    const dy = 835 + dp * 555;
    g.strokeStyle = `rgba(165, 205, 242, ${(0.46 * (1 - dp * 0.4)).toFixed(2)})`;
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(dx, dy - 16);
    g.lineTo(dx, dy);
    g.stroke();
  }
  g.restore();
}

function drawEp7BrokenStoneSeal(
  g: CanvasRenderingContext2D,
  t: number,
  splitAmt = 1.0,
  crimsonAlpha = 0.8
) {
  g.save();
  const cx = LOGICAL_W * 0.5;
  const baseFloorY = 1435;
  const gap = 8 + splitAmt * 10;

  // Living deep dark mountain tunnel receding behind the fractured standing monolith
  const pulse = 0.5 + 0.5 * Math.sin(t * 4.2);
  const tunnelDepth = g.createRadialGradient(cx, 1020, 25, cx, 1020, 380);
  tunnelDepth.addColorStop(0, '#010103');
  tunnelDepth.addColorStop(0.55, `rgba(145, 16, 32, ${(crimsonAlpha * (0.28 + pulse * 0.16)).toFixed(2)})`);
  tunnelDepth.addColorStop(1, 'rgba(3, 5, 10, 0)');
  g.fillStyle = tunnelDepth;
  g.fillRect(cx - 340, 520, 680, 920);

  // Drifting icy mist emerging from the deep mountain tunnel behind the cracked monolith
  for (let i = 0; i < 5; i++) {
    const mp = (t * 0.26 + i * 0.21) % 1;
    const mx = cx - 90 + i * 45 + Math.sin(t * 1.9 + i) * 24;
    const my = 1280 - mp * 440;
    const mg = g.createRadialGradient(mx, my, 10, mx, my, 120);
    mg.addColorStop(0, `rgba(155, 195, 235, ${(0.18 * Math.sin(mp * Math.PI)).toFixed(2)})`);
    mg.addColorStop(1, 'rgba(155, 195, 235, 0)');
    g.fillStyle = mg;
    g.fillRect(mx - 130, my - 130, 260, 260);
  }

  // Carved stone plinth socket anchored in the cellar floor
  drawPanelRect(g, cx - 285, baseFloorY - 38, 570, 54, '#202630', 4, '#05070B');

  const arabicLines: Array<[string, number]> = [
    ['فِي السَّنَةِ الأَرْبَعِينَ', 745],
    ['سَيَلْتَئِمُ الْخَتْمُ مِنْ جَدِيدٍ', 865],
    ['وَسَتَتَحَقَّقُ النُّبُوَّةُ', 985],
  ];

  const drawCarvedArabicOnSlab = () => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const [line, ly] of arabicLines) {
      g.font = 'italic bold 40px "Times New Roman", "Noto Naskh Arabic", serif';
      // Deep carved bevel shadow inset
      g.fillStyle = 'rgba(4, 6, 10, 0.94)';
      g.fillText(line, cx - 2, ly + 3);
      // Weathered pale limestone edge catchlight
      g.fillStyle = 'rgba(188, 170, 138, 0.66)';
      g.fillText(line, cx, ly);
    }
  };

  // LEFT HALF OF ANCIENT WEATHERED STANDING STONE MONOLITH (Dikili Taş — NO "XL", NO "1986")
  g.save();
  g.translate(-gap * 0.5, 2);
  g.rotate(-0.015 * splitAmt);
  const buildLeftPath = () => {
    g.beginPath();
    g.moveTo(cx - 210, 610);
    g.lineTo(cx - 115, 525);
    g.lineTo(cx - 8, 505);
    g.lineTo(cx - 16, 705);
    g.lineTo(cx + 8, 875);
    g.lineTo(cx - 14, 1060);
    g.lineTo(cx + 6, 1245);
    g.lineTo(cx - 10, baseFloorY - 22);
    g.lineTo(cx - 245, baseFloorY - 22);
    g.closePath();
  };
  const leftStone = g.createLinearGradient(cx - 260, 620, cx - 10, baseFloorY);
  leftStone.addColorStop(0, '#333A46');
  leftStone.addColorStop(0.55, '#252B36');
  leftStone.addColorStop(1, '#1B2029');
  g.fillStyle = leftStone;
  g.strokeStyle = '#06080D';
  g.lineWidth = 6;
  buildLeftPath();
  g.fill();
  g.stroke();

  g.save();
  buildLeftPath();
  g.clip();
  // Weathering pits, moss streaks & chisel cracks + left side of carved Arabic calligraphy
  g.fillStyle = 'rgba(22, 38, 22, 0.34)';
  g.beginPath();
  g.ellipse(cx - 165, 1265, 48, 84, 0.15, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(8, 11, 16, 0.72)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(cx - 210, 790);
  g.lineTo(cx - 135, 835);
  g.lineTo(cx - 110, 895);
  g.stroke();
  drawCarvedArabicOnSlab();
  g.restore();
  g.restore();

  // RIGHT HALF OF ANCIENT WEATHERED STANDING STONE MONOLITH
  g.save();
  g.translate(gap * 0.5, 4);
  g.rotate(0.016 * splitAmt);
  const buildRightPath = () => {
    g.beginPath();
    g.moveTo(cx + 8, 505);
    g.lineTo(cx + 125, 535);
    g.lineTo(cx + 218, 625);
    g.lineTo(cx + 252, baseFloorY - 22);
    g.lineTo(cx + 10, baseFloorY - 22);
    g.lineTo(cx - 6, 1245);
    g.lineTo(cx + 16, 1060);
    g.lineTo(cx - 8, 875);
    g.lineTo(cx + 12, 705);
    g.closePath();
  };
  const rightStone = g.createLinearGradient(cx + 10, 620, cx + 260, baseFloorY);
  rightStone.addColorStop(0, '#2C323E');
  rightStone.addColorStop(0.55, '#202630');
  rightStone.addColorStop(1, '#171C24');
  g.fillStyle = rightStone;
  g.strokeStyle = '#06080D';
  g.lineWidth = 6;
  buildRightPath();
  g.fill();
  g.stroke();

  g.save();
  buildRightPath();
  g.clip();
  g.fillStyle = 'rgba(22, 38, 22, 0.34)';
  g.beginPath();
  g.ellipse(cx + 172, 1190, 42, 92, -0.18, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(8, 11, 16, 0.72)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(cx + 195, 745);
  g.lineTo(cx + 128, 788);
  g.lineTo(cx + 95, 840);
  g.stroke();
  drawCarvedArabicOnSlab();
  g.restore();
  g.restore();

  // Sharp dark central fracture gap between the two split halves of the monolith
  g.strokeStyle = '#020306';
  g.lineWidth = 6 + splitAmt * 5;
  g.beginPath();
  g.moveTo(cx, 504);
  g.lineTo(cx - 4, 705);
  g.lineTo(cx + 3, 875);
  g.lineTo(cx - 2, 1060);
  g.lineTo(cx + 4, 1245);
  g.lineTo(cx, baseFloorY - 20);
  g.stroke();

  // Fallen shattered limestone rubble blocks scattered around the base of the monolith
  drawPanelRect(g, cx - 210, baseFloorY - 12, 105, 42, '#282E3A', 3, '#06080D');
  drawPanelRect(g, cx + 85, baseFloorY - 4, 118, 38, '#202530', 3, '#06080D');
  drawPanelRect(g, cx - 54, baseFloorY + 6, 84, 32, '#303846', 3, '#06080D');
  g.restore();
}

function drawEp7HatchPushOpen(g: CanvasRenderingContext2D, t: number, prog: number) {
  const p = clamp(prog, 0, 1);
  g.save();
  // Heavy stone collar & dark emerging stair throat beneath the rising iron door
  drawPanelRect(g, 195, 920, 690, 520, '#272D38', 5, '#06080D');
  drawPanelRect(g, 245, 975, 590, 425, '#04060B', 4, '#090C12');
  for (let st = 0; st < 5; st++) {
    drawPanelRect(g, 265 + st * 14, 1040 + st * 66, 550 - st * 28, 32, '#1A202B', 2.5, '#05070C');
  }

  // Heavy riveted iron hatch lid swinging upward from ~14deg to ~88deg as Kerem shoves it open
  const lidTilt = lerp(0.18, 1.38, p);
  const lidW = 590;
  const lidH = Math.max(46, Math.cos(lidTilt * 0.72) * 320);
  g.save();
  g.translate(540, 975);
  drawPanelRect(g, -lidW * 0.5, -lidH, lidW, lidH, '#2B313B', 5, '#07090D');
  drawPanelRect(g, -lidW * 0.45, -lidH + 14, lidW * 0.9, Math.max(20, lidH - 28), '#353C48', 3, '#10141C');
  g.restore();

  // Falling snow clumps sliding off the tilted iron lid
  const rnd = mulberry32(Math.floor(t * 24) + 55);
  g.fillStyle = 'rgba(220,235,250,0.82)';
  for (let i = 0; i < 12; i++) {
    const sx = 270 + rnd() * 540;
    const sy = 900 - lidH * 0.4 + p * 180 + rnd() * 90;
    g.beginPath();
    g.arc(sx, sy, 4 + rnd() * 7, 0, Math.PI * 2);
    g.fill();
  }

  // Kerem bracing both arms forward against the heavy iron lid to push it open
  drawChar(g, KEREM_BROWN_JACKET, {
    x: lerp(385, 420, p),
    y: 1410,
    t,
    face: 0.48,
    pose: 'reach_table',
    emotion: 'stern',
    lean: lerp(0.28, 0.14, p),
    crouch: lerp(0.45, 0.2, p),
    drawHeldAxe: false,
  });
  // Wood axe resting safely beside the snow collar while both hands shove the iron lid
  drawAxeProp(g, 225, 1345, -0.35);
  g.restore();
}

function drawEp7FeetFirstEntry(g: CanvasRenderingContext2D, t: number, prog: number) {
  const p = clamp(prog, 0, 1);
  g.save();
  // Heavy iron lid swung all the way open behind the collar
  drawPanelRect(g, 235, 620, 610, 260, '#232933', 5, '#06080D');
  // Cut stone collar & descending steps inside shaft (opening visible from y=895 to y=1125)
  drawPanelRect(g, 195, 880, 690, 560, '#2A303C', 5, '#06080D');
  drawPanelRect(g, 245, 925, 590, 475, '#03050A', 4, '#080B10');
  for (let st = 0; st < 6; st++) {
    drawPanelRect(g, 265 + st * 14, 995 + st * 68, 550 - st * 28, 34, '#181E29', 2.5, '#05070C');
  }

  // Kerem lowering his boots & legs FEET-FIRST down behind the front stone wall (y=1125),
  // while both arms/hands stay right along the stone collar rim (y ~ 1120) holding his weight!
  const dropY = lerp(1245, 1340, p);
  drawChar(g, KEREM_BROWN_JACKET, {
    x: 525,
    y: dropY,
    t,
    face: 0.14,
    pose: 'hold_axe',
    emotion: 'worried',
    lean: 0.08,
    crouch: lerp(0.14, 0.34, p),
    drawHeldAxe: false,
  });

  // Foreground stone collar front lip at y=1125 overlapping his lower legs/boots inside the shaft
  drawPanelRect(g, 195, 1125, 690, 315, '#2A303C', 5, '#06080D');
  drawPanelRect(g, 220, 1142, 640, 26, '#363D4C', 2, '#080B10');
  // Iron corner cleats along the collar rim where his hands brace
  drawPanelRect(g, 434, 1120, 36, 16, '#1E232B', 2, '#04060A');
  drawPanelRect(g, 628, 1120, 36, 16, '#1E232B', 2, '#04060A');
  // Wood axe resting right beside the cellar rim while both hands grip the stone opening
  drawAxeProp(g, 278, 1138, -1.35);
  g.restore();
}

function drawEp7PadlockShatter(g: CanvasRenderingContext2D, t: number, prog: number) {
  const p = clamp(prog, 0, 1);
  g.save();
  const cx = LOGICAL_W * 0.5;
  const cy = 1325;

  // Axe steel blade striking right down across the iron shackle
  g.save();
  g.translate(cx - 14 + p * 18, cy - 60 + easeOutCubic(p) * 35);
  g.rotate(-0.42 + p * 0.25);
  drawAxeProp(g, 0, 110, 0);
  g.restore();

  // Snapped shackle & flying broken padlock halves
  const spread = easeOutCubic(p) * 145;
  g.save();
  g.translate(cx - 26 - spread, cy + p * 120);
  g.rotate(-p * 1.4);
  drawPanelRect(g, -30, -34, 42, 78, '#533429', 4, '#090B0E');
  g.restore();

  g.save();
  g.translate(cx + 28 + spread, cy + p * 140);
  g.rotate(p * 1.6);
  drawPanelRect(g, -12, -34, 42, 78, '#462B22', 4, '#090B0E');
  g.restore();

  // Bright orange-gold metallic impact sparks radiating from shattered steel
  if (p < 0.78) {
    const sparkAlpha = 1 - p / 0.78;
    const rnd = mulberry32(Math.floor(t * 40) + 19);
    g.strokeStyle = `rgba(255,205,95,${sparkAlpha.toFixed(2)})`;
    g.lineWidth = 4;
    for (let i = 0; i < 18; i++) {
      const ang = rnd() * Math.PI * 2;
      const r1 = 18 + p * 60;
      const r2 = r1 + 35 + rnd() * 95;
      g.beginPath();
      g.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      g.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
      g.stroke();
    }
  }
  g.restore();
}

function drawEp7ScratchedNamesWall(g: CanvasRenderingContext2D, t: number, prog: number) {
  g.save();
  const beamX = lerp(220, 860, easeOutCubic(clamp(prog, 0, 1)));
  const beamY = 955 + Math.sin(t * 2.2) * 65;

  const entries: Array<[number, number, string, number, boolean]> = [
    [245, 720, '1986  Murat', -0.05, false],
    [540, 680, '1991  Kemal', 0.03, false],
    [810, 760, '1994  Hasan', -0.04, false],
    [280, 875, '2003  Cemil', 0.02, false],
    [565, 845, '2011  Kadir', -0.06, false],
    [830, 915, '2019  Mehmet', 0.04, false],
    [295, 1045, '2023  Yusuf', -0.03, false],
    [605, 1030, '2025  Ahmet', 0.03, false],
    [695, 1185, '2026  Kerem', -0.04, true],
  ];

  // Bright additive illumination right where the flashlight beam hits the stone wall
  g.save();
  g.globalCompositeOperation = 'screen';
  const beamLit = g.createRadialGradient(beamX, beamY, 25, beamX, beamY, 310);
  beamLit.addColorStop(0, 'rgba(215, 238, 255, 0.56)');
  beamLit.addColorStop(0.5, 'rgba(145, 192, 240, 0.24)');
  beamLit.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = beamLit;
  g.fillRect(beamX - 320, beamY - 320, 640, 640);
  g.restore();

  const spotMask = g.createRadialGradient(beamX, beamY, 110, beamX, beamY, 470);
  spotMask.addColorStop(0, 'rgba(210,235,255,0.06)');
  spotMask.addColorStop(0.55, 'rgba(30,50,80,0.22)');
  spotMask.addColorStop(1, 'rgba(3,5,10,0.95)');

  for (const [nx, ny, text, rot, isKerem] of entries) {
    const dist = Math.hypot(nx - beamX, ny - beamY);
    const vis = clamp(1 - dist / 430, 0.14, 1);
    g.save();
    g.translate(nx, ny);
    g.rotate(rot);
    // Handwritten cursive scratched strokes with weathered gouge double-pass
    g.font = isKerem
      ? 'italic bold 48px "Segoe Script", "Brush Script MT", cursive, serif'
      : 'italic 40px "Segoe Script", "Brush Script MT", cursive, serif';
    g.textAlign = 'center';
    g.lineWidth = isKerem ? 5 : 4;
    g.strokeStyle = `rgba(5,7,11,${(vis * 0.92).toFixed(2)})`;
    g.strokeText(text, 0, 0);
    g.fillStyle = isKerem
      ? `rgba(245, 205, 195, ${(vis * 0.98).toFixed(2)})`
      : `rgba(210, 222, 236, ${(vis * 0.88).toFixed(2)})`;
    g.fillText(text, 0, 0);
    // Uneven secondary fingernail scratch pass for raw hand-carved look
    g.fillStyle = `rgba(185, 200, 220, ${(vis * 0.36).toFixed(2)})`;
    g.fillText(text, 2, 1.5);

    if (isKerem) {
      // Fresh ragged bloody fingernail scratch tally marks beside "2026 Kerem"
      g.strokeStyle = `rgba(185, 28, 42, ${(vis * 0.88).toFixed(2)})`;
      g.lineWidth = 3.2;
      for (let s = -58; s <= 58; s += 24) {
        g.beginPath();
        g.moveTo(s, 20);
        g.lineTo(s + 9, 58);
        g.stroke();
      }
    }
    g.restore();
  }

  g.fillStyle = spotMask;
  g.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
  g.restore();
}

function drawSeatedWoundedAvci(
  g: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    t: number;
    flip?: boolean;
    darkSilhouette: boolean;
    shoveArmAmt: number;
    isTalking: boolean;
    talkAmp: number;
    mouthEnabled: boolean;
    openPocket?: boolean;
  }
) {
  const {
    x,
    y,
    t,
    flip = false,
    darkSilhouette,
    shoveArmAmt,
    isTalking,
    talkAmp,
    mouthEnabled,
    openPocket = false,
  } = opts;
  const cfg = AVCI_YARALI_SAPKASIZ;
  const lineCol = darkSilhouette ? '#04060D' : INK;
  const shiver = Math.sin(t * 28) * 1.8;

  g.save();
  g.translate(x + shiver, y);
  g.scale(flip ? -1 : 1, 1);

  // Dark blood pool seeping from wounded arm onto cold cellar stone floor
  if (!darkSilhouette) {
    const pool = g.createRadialGradient(-24, 6, 8, -24, 6, 128);
    pool.addColorStop(0, 'rgba(138, 10, 20, 0.92)');
    pool.addColorStop(0.6, 'rgba(85, 6, 14, 0.62)');
    pool.addColorStop(1, 'rgba(40, 2, 6, 0)');
    g.fillStyle = pool;
    g.fillRect(-155, -35, 260, 85);
  }

  // Grounded contact shadow under seated body & outstretched legs
  g.fillStyle = 'rgba(2,4,8,0.68)';
  g.beginPath();
  g.ellipse(-65, 8, 175, 22, 0, 0, Math.PI * 2);
  g.fill();

  // Legs stretched forward along the cold cellar floor (extending toward left/center unless flipped)
  const legCoat = darkSilhouette ? '#0B101E' : '#1E2533';
  const legShade = darkSilhouette ? '#070B16' : '#141924';
  for (const [hipY, kneeX, kneeY, footX, footY, col] of [
    [-26, -112, -20, -210, -8, legShade],
    [-16, -98, -8, -196, 8, legCoat],
  ] as const) {
    g.strokeStyle = lineCol;
    g.lineWidth = 40;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(14, hipY);
    g.lineTo(kneeX, kneeY);
    g.lineTo(footX, footY);
    g.stroke();
    g.strokeStyle = col;
    g.lineWidth = 30;
    g.stroke();

    // Heavy winter boot at end of outstretched leg
    g.fillStyle = darkSilhouette ? '#060810' : '#1B1410';
    g.strokeStyle = lineCol;
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(footX - 24, footY - 38, 36, 48, 8);
    g.fill();
    g.stroke();
  }

  // Torso slumped leaning back against the cellar corner wall (Ep 3-6 Avcı kaban #2E3B2B, NO rifle, NO fur cap)
  g.save();
  g.translate(18, -32);
  g.rotate(0.18);

  g.fillStyle = darkSilhouette ? '#0E1528' : cfg.coat;
  g.strokeStyle = lineCol;
  g.lineWidth = 3.6;
  g.beginPath();
  g.roundRect(-58, -192, 118, 200, 20);
  g.fill();
  g.stroke();

  // Detailed layered hunter winter coat lapels, stitching, brass buttons & open inner chest pocket
  if (!darkSilhouette) {
    // Dark inner quilted lining exposed when coat parts open
    g.fillStyle = '#182017';
    g.fillRect(-52, -186, 46, 188);
    // Left coat front panel & parted collar lapel
    g.fillStyle = cfg.coatShade;
    g.fillRect(-58, -192, 22, 198);
    g.fillStyle = '#384835';
    g.strokeStyle = lineCol;
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(-54, -190);
    g.lineTo(-28, -135);
    g.lineTo(-56, -110);
    g.closePath();
    g.fill();
    g.stroke();
    // Right coat panel parted back to show inner pocket clearly even in wide/medium shots
    g.fillStyle = '#354432';
    g.beginPath();
    g.moveTo(-6, -190);
    g.lineTo(14, -132);
    g.lineTo(-4, -98);
    g.lineTo(-10, 4);
    g.lineTo(-16, 4);
    g.closePath();
    g.fill();
    g.stroke();
    // Stitched canvas seams & weathered brass coat buttons
    g.strokeStyle = 'rgba(18, 24, 16, 0.65)';
    g.setLineDash([6, 4]);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(4, -124);
    g.lineTo(4, -2);
    g.stroke();
    g.setLineDash([]);
    for (const by of [-82, -46, -12]) {
      g.fillStyle = '#7C673D';
      g.strokeStyle = lineCol;
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(10, by, 4.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // Inner coat pocket welt visibly holding the yellowed rules sheet & forged iron key!
    if (openPocket) {
      g.fillStyle = '#111710';
      g.strokeStyle = '#080A07';
      g.lineWidth = 2.4;
      g.fillRect(-44, -134, 34, 48);
      g.strokeRect(-44, -134, 34, 48);

      // Folded yellowed rules paper protruding diagonally from inside the inner pocket
      g.save();
      g.translate(-30, -136);
      g.rotate(-0.18);
      drawPanelRect(g, -11, -18, 22, 26, '#EAD6A2', 1.8, '#1A130C');
      g.fillStyle = '#8C1C28';
      g.fillRect(-8, -14, 16, 3.5);
      g.strokeStyle = '#3A2C20';
      g.lineWidth = 1.2;
      for (let ly = -7; ly <= 3; ly += 4.5) {
        g.beginPath();
        g.moveTo(-8, ly);
        g.lineTo(7, ly);
        g.stroke();
      }
      g.restore();

      // Heavy forged antique iron key ring & shaft tucked right beside the paper inside the pocket
      g.save();
      g.translate(-16, -132);
      g.rotate(0.28);
      g.fillStyle = '#7E8BA0';
      g.strokeStyle = '#07090E';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, -14, 8, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#151B14';
      g.beginPath();
      g.arc(0, -14, 3.2, 0, Math.PI * 2);
      g.fill();
      drawPanelRect(g, -2.5, -6, 5, 22, '#748094', 1.5, '#07090E');
      // Metallic highlight glint from Kerem's flashlight
      g.strokeStyle = 'rgba(235, 248, 255, 0.78)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(-1.5, -15, 5.5, Math.PI * 0.9, Math.PI * 1.6);
      g.stroke();
      g.restore();

      // Stitched pocket lip over lower half so note & key visibly sit INSIDE the coat pocket
      drawPanelRect(g, -46, -124, 38, 38, '#1D251C', 2, '#080B07');
      g.strokeStyle = '#4B5947';
      g.setLineDash([4, 3]);
      g.lineWidth = 1.5;
      g.strokeRect(-43, -121, 32, 32);
      g.setLineDash([]);
    }
  }

  // Right (viewer-facing) injured arm resting awkwardly with realistic jagged tear & deep crimson wound!
  g.strokeStyle = lineCol;
  g.lineWidth = 32;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-26, -158);
  g.lineTo(-48, -92);
  g.lineTo(-22, -46);
  g.stroke();
  g.strokeStyle = darkSilhouette ? '#0B101E' : cfg.coat;
  g.lineWidth = 24;
  g.stroke();

  if (!darkSilhouette) {
    // Torn fabric sleeve gash & realistic open bleeding arm laceration
    g.fillStyle = '#4A0810';
    g.strokeStyle = lineCol;
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(-54, -124);
    g.lineTo(-32, -132);
    g.lineTo(-26, -86);
    g.lineTo(-50, -82);
    g.closePath();
    g.fill();
    g.stroke();

    // Glistening bright crimson wound line + blood soaking down forearm
    g.strokeStyle = '#B81020';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(-42, -120);
    g.lineTo(-35, -92);
    g.stroke();
    g.fillStyle = 'rgba(130, 10, 18, 0.88)';
    g.beginPath();
    g.ellipse(-36, -98, 14, 26, 0.25, 0, Math.PI * 2);
    g.fill();
    g.fillRect(-38, -82, 7, 34);
  }

  // Uninjured arm: either clutching the wounded forearm tightly OR reaching out to shove Kerem's flashlight!
  const reach = clamp(shoveArmAmt, 0, 1);
  const handX = lerp(-44, -155, reach);
  const handY = lerp(-98, -148, reach);
  g.strokeStyle = lineCol;
  g.lineWidth = 30;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(24, -156);
  g.lineTo(lerp(8, -76, reach), lerp(-102, -138, reach));
  g.lineTo(handX, handY);
  g.stroke();
  g.strokeStyle = darkSilhouette ? '#0A0E1B' : cfg.coatShade;
  g.lineWidth = 22;
  g.stroke();

  // Hand gripping wounded arm or pushing flashlight
  g.fillStyle = darkSilhouette ? '#12192E' : cfg.skin;
  g.strokeStyle = lineCol;
  g.lineWidth = 2.6;
  g.beginPath();
  g.ellipse(handX, handY, 14, 15, 0.2, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Head (NO fur cap — messy grey-silver hair, weathered mustache from previous episodes!)
  g.save();
  g.translate(-8, -238);
  g.rotate(-0.14);
  drawCharHead(g, cfg, {
    face: -0.64,
    emotion: 'terrified',
    isTalking,
    talkAmp,
    mouthEnabled,
    darkSilhouette,
    eyesClosed: false,
    pose: 'shiver',
    lineCol,
  });
  g.restore();

  g.restore();
  g.restore();
}

function drawEp7RewindOverlay(g: CanvasRenderingContext2D, prog: number, t: number) {
  const c = clamp(prog, 0, 1);
  g.save();
  g.fillStyle = `rgba(4,6,14,${(0.42 + Math.sin(c * Math.PI) * 0.48).toFixed(2)})`;
  g.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  const rnd = mulberry32(Math.floor(t * 95) + 77);
  for (let i = 0; i < 20; i++) {
    const by = rnd() * LOGICAL_H;
    const bh = 6 + rnd() * 28;
    g.fillStyle = i % 3 === 0 ? 'rgba(255,48,68,0.34)' : 'rgba(180,220,255,0.24)';
    g.fillRect(0, by, LOGICAL_W, bh);
  }
  g.strokeStyle = 'rgba(255,255,255,0.28)';
  g.lineWidth = 3;
  for (let sy = 40; sy < LOGICAL_H; sy += 88) {
    g.beginPath();
    g.moveTo(0, sy + Math.sin(t * 65 + sy) * 10);
    g.lineTo(LOGICAL_W, sy + Math.sin(t * 65 + sy) * 10);
    g.stroke();
  }

  g.fillStyle = 'rgba(6,8,16,0.9)';
  g.fillRect(LOGICAL_W * 0.5 - 245, 290, 490, 92);
  g.strokeStyle = PAL.bloodBright;
  g.lineWidth = 4;
  g.strokeRect(LOGICAL_W * 0.5 - 245, 290, 490, 92);
  g.fillStyle = '#FFE4A3';
  g.font = '900 54px monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('<< 16. GECE', LOGICAL_W * 0.5 + (rnd() - 0.5) * 14, 338);
  g.restore();
}

function drawEp7AhmetCellarFlash(g: CanvasRenderingContext2D, t: number, prog: number) {
  const alpha = Math.sin(clamp(prog, 0, 1) * Math.PI) * 0.84;
  if (alpha <= 0.02) return;
  g.save();
  g.globalAlpha = alpha;
  drawPanelRect(g, 110, 260, LOGICAL_W - 220, 560, 'rgba(6,8,15,0.95)', 5, PAL.bloodBright);
  drawEp7BrokenStoneSeal(g, t, 0.55, 0.9);
  drawChar(g, AHMET_PALTOSUZ, {
    x: 540,
    y: 785,
    t,
    face: 0.25,
    pose: 'hold_axe_two',
    emotion: 'terrified',
    customScale: 0.72,
    axeRaise: 0.85,
    drawHeldAxe: true,
  });
  g.restore();
}

function drawEp7HatchSlamPOV(
  g: CanvasRenderingContext2D,
  t: number,
  trembleP: number,
  slamP: number,
  impactFlash: boolean
) {
  g.save();
  const s = clamp(slamP, 0, 1);
  // True gravity acceleration: slow ominous slip, then violent full-speed steel slam!
  const dropP = Math.pow(s, 2.35);

  // Perspective damp stone cellar shaft walls looking STRAIGHT UP toward the sky opening
  g.fillStyle = '#090D14';
  g.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Outer shaft wall stone courses framing the overhead frame (230..850 x 430..930)
  const fx1 = 230;
  const fx2 = 850;
  const fy1 = 430;
  const fy2 = 930;
  const fw = fx2 - fx1;
  const fh = fy2 - fy1;

  for (const [x1, y1, x2, y2, col] of [
    [0, 0, fx1, fy1, '#141A24'],
    [LOGICAL_W, 0, fx2, fy1, '#111620'],
    [0, LOGICAL_H, fx1, fy2, '#0D121B'],
    [LOGICAL_W, LOGICAL_H, fx2, fy2, '#0B1018'],
  ] as const) {
    g.fillStyle = col;
    g.strokeStyle = '#04060A';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  }

  // Perspective corner stone ribs & rusted iron climbing rungs along left stairwell wall
  g.strokeStyle = '#04060A';
  g.lineWidth = 4;
  for (let r = 0; r < 4; r++) {
    const u = r / 4;
    const lx = lerp(25, fx1, u);
    const rx = lerp(LOGICAL_W - 25, fx2, u);
    const ty = lerp(60, fy1, u);
    const by = lerp(1820, fy2, u);
    g.strokeRect(lx, ty, rx - lx, by - ty);
    if (r < 3) {
      g.strokeStyle = '#3D261B';
      g.lineWidth = 9 - r * 2;
      g.beginPath();
      g.moveTo(lx + 16, lerp(1120, 820, u));
      g.lineTo(lx + 75, lerp(1120, 820, u));
      g.stroke();
      g.strokeStyle = '#04060A';
      g.lineWidth = 4;
    }
  }

  // Heavy iron perimeter collar frame bolted into the stone opening
  drawPanelRect(g, fx1 - 24, fy1 - 24, fw + 48, fh + 48, '#1B2029', 6, '#040508');
  // Night sky visible inside opening + silhouette pine tips BEFORE hatch closes
  drawPanelRect(g, fx1, fy1, fw, fh, '#081226', 4, '#030509');
  if (dropP < 0.97) {
    const skyGlow = g.createLinearGradient(540, fy1, 540, fy2);
    skyGlow.addColorStop(0, '#1B2E4F');
    skyGlow.addColorStop(1, '#091426');
    g.fillStyle = skyGlow;
    g.fillRect(fx1 + 4, fy1 + 4, fw - 8, fh - 8);
    // Faint pine silhouettes peeking over snow collar edge
    for (let px = fx1 + 45; px < fx2 - 30; px += 95) {
      drawPineTree(g, px, fy1 + 92, 95, '#040912');
    }
    // Cold light shaft pouring down from open hatch (shrinks rapidly as steel lid drops!)
    const lightFade = 1 - dropP;
    const shaft = g.createLinearGradient(540, fy2, 540, LOGICAL_H);
    shaft.addColorStop(0, `rgba(145,188,242,${(0.4 * lightFade).toFixed(2)})`);
    shaft.addColorStop(1, 'rgba(6,10,18,0)');
    g.fillStyle = shaft;
    g.beginPath();
    g.moveTo(fx1, fy2);
    g.lineTo(fx2, fy2);
    g.lineTo(LOGICAL_W, LOGICAL_H);
    g.lineTo(0, LOGICAL_H);
    g.closePath();
    g.fill();
  }

  // Helper to draw realistic heavy riveted steel cellar trapdoor in perspective swinging around top hinge (fy1)
  const drawSteelDoorPerspective = (progress: number, alpha = 1) => {
    const vib = progress < 0.08 ? Math.sin(t * 48) * 0.015 * trembleP : 0;
    const lidProg = clamp(progress + vib, 0, 1);
    // Swings down from top hinge fy1 (height 125px foreshortened open -> full 500px closed!)
    const bottomY = lerp(fy1 + 115, fy2, lidProg);
    const botSpread = lerp(52, 0, lidProg); // slight perspective flare of bottom edge toward camera while open
    const lipThick = lerp(26, 8, lidProg);

    g.save();
    g.globalAlpha = alpha;
    // Steel plate polygon
    const plateGrad = g.createLinearGradient(fx1, fy1, fx2, bottomY);
    plateGrad.addColorStop(0, '#272E38');
    plateGrad.addColorStop(0.5, '#333C49');
    plateGrad.addColorStop(1, '#1C222B');
    g.fillStyle = plateGrad;
    g.strokeStyle = '#05070B';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(fx1, fy1);
    g.lineTo(fx2, fy1);
    g.lineTo(fx2 + botSpread, bottomY);
    g.lineTo(fx1 - botSpread, bottomY);
    g.closePath();
    g.fill();
    g.stroke();

    // Heavy structural steel cross-braces welded to underside of hatch
    g.strokeStyle = '#181D26';
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(fx1 + 26, fy1 + 22);
    g.lineTo(fx2 + botSpread - 26, bottomY - 18);
    g.moveTo(fx2 - 26, fy1 + 22);
    g.lineTo(fx1 - botSpread + 26, bottomY - 18);
    g.stroke();
    g.strokeStyle = '#404B5C';
    g.lineWidth = 4;
    g.stroke();

    // Thick cold beveled steel front lip (visible as door swings toward camera!)
    g.fillStyle = '#465162';
    g.strokeStyle = '#05070B';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(fx1 - botSpread, bottomY);
    g.lineTo(fx2 + botSpread, bottomY);
    g.lineTo(fx2 + botSpread, bottomY + lipThick);
    g.lineTo(fx1 - botSpread, bottomY + lipThick);
    g.closePath();
    g.fill();
    g.stroke();

    // Steel rivets & heavy iron latch tongue at center bottom lip
    g.fillStyle = '#12161E';
    for (let i = 0; i <= 6; i++) {
      const rx = lerp(fx1 - botSpread + 24, fx2 + botSpread - 24, i / 6);
      g.beginPath();
      g.arc(rx, bottomY - 14, 5, 0, Math.PI * 2);
      g.fill();
    }
    drawPanelRect(g, 540 - 34, bottomY - 10, 68, 28, '#2C333F', 3, '#04060A');
    g.restore();
  };

  // High-speed motion blur afterimages + vertical speed air-rush lines during the violent drop!
  if (dropP > 0.08 && dropP < 0.98) {
    drawSteelDoorPerspective(Math.max(0, dropP - 0.24), 0.22);
    drawSteelDoorPerspective(Math.max(0, dropP - 0.12), 0.36);
    g.strokeStyle = 'rgba(185, 215, 248, 0.32)';
    g.lineWidth = 3;
    for (let sx = fx1 + 40; sx <= fx2 - 40; sx += 75) {
      const ly = lerp(fy1 + 115, fy2, dropP);
      g.beginPath();
      g.moveTo(sx, ly - 150);
      g.lineTo(sx, ly + 25);
      g.stroke();
    }
  }

  // Primary heavy steel hatch lid
  drawSteelDoorPerspective(dropP, 1);

  // Heavy top hinges bolted to frame
  for (const hx of [fx1 + 88, fx2 - 128]) {
    drawPanelRect(g, hx, fy1 - 14, 42, 34, '#3A4352', 3, '#04060A');
  }

  // Violent dust & frost shock-cloud bursting from all 4 sealed seams upon impact
  if (dropP >= 0.88) {
    const dustP = clamp((s - 0.88) / 0.12, 0, 1);
    const rnd = mulberry32(Math.floor(t * 30) + 91);
    for (let d = 0; d < 18; d++) {
      const ang = (d / 18) * Math.PI * 2;
      const dx = 540 + Math.cos(ang) * (240 + dustP * 140);
      const dy = 680 + Math.sin(ang) * (170 + dustP * 125);
      const dg = g.createRadialGradient(dx, dy, 6, dx, dy, 65);
      dg.addColorStop(0, `rgba(185, 205, 225, ${(0.34 * (1 - dustP * 0.5)).toFixed(2)})`);
      dg.addColorStop(1, 'rgba(185, 205, 225, 0)');
      g.fillStyle = dg;
      g.fillRect(dx - 70, dy - 70, 140, 140);
    }
    g.fillStyle = 'rgba(210, 225, 242, 0.45)';
    for (let k = 0; k < 14; k++) {
      g.fillRect(fx1 + rnd() * fw, fy2 + rnd() * 240, 5, 8);
    }
  }

  // Post-slam pitch darkness + frantic flashlight beam hitting the bolted steel ceiling lid!
  if (s >= 0.94) {
    g.fillStyle = 'rgba(2,3,7,0.88)';
    g.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    if (t >= 58.2) {
      const flicker = Math.sin(t * 42) > -0.75;
      if (flicker) {
        const aimX = 540 + Math.sin(t * 5.2) * 165;
        const aimY = 710 + Math.cos(t * 4.1) * 95;
        drawFlashlightCone(g, 390, 1650, aimX, aimY, 0.48, 0.72);
      }
    }
  }
  if (impactFlash) {
    g.fillStyle = `rgba(255,215,175,${(0.28 * (0.5 + 0.5 * Math.sin(t * 80))).toFixed(2)})`;
    g.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  }
  g.restore();
}

function drawEp7VentCrack(
  g: CanvasRenderingContext2D,
  t: number,
  mistStart: number,
  voiceActive: boolean
) {
  g.save();
  const cx = LOGICAL_W * 0.5;
  const cy = 625;

  // Deep shadow rim & radiating structural fracture cracks into surrounding stone masonry
  g.strokeStyle = 'rgba(3, 5, 9, 0.92)';
  g.lineWidth = 5;
  for (const [dx1, dy1, dx2, dy2] of [
    [-250, -70, -395, -145],
    [245, -25, 410, -85],
    [-190, 62, -335, 165],
    [155, 85, 295, 225],
    [18, -110, -24, -245],
  ]) {
    g.beginPath();
    g.moveTo(cx + dx1, cy + dy1);
    g.lineTo(cx + (dx1 + dx2) * 0.5 + 14, cy + (dy1 + dy2) * 0.5 - 12);
    g.lineTo(cx + dx2, cy + dy2);
    g.stroke();
  }

  // Jagged black collapsed stone ventilation void
  g.fillStyle = '#010205';
  g.strokeStyle = '#18202C';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(cx - 265, cy - 82);
  g.lineTo(cx - 115, cy - 125);
  g.lineTo(cx - 30, cy - 102);
  g.lineTo(cx + 125, cy - 86);
  g.lineTo(cx + 285, cy - 14);
  g.lineTo(cx + 195, cy + 78);
  g.lineTo(cx + 35, cy + 122);
  g.lineTo(cx - 105, cy + 96);
  g.lineTo(cx - 220, cy + 68);
  g.closePath();
  g.fill();
  g.stroke();

  // Snapped & bent rusted iron vent grate bars inside the collapsed hole
  g.strokeStyle = '#4B2D20';
  g.lineWidth = 8;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(cx - 145, cy - 112);
  g.lineTo(cx - 118, cy + 28);
  g.moveTo(cx - 15, cy - 98);
  g.lineTo(cx + 12, cy + 36);
  g.moveTo(cx + 120, cy - 84);
  g.lineTo(cx + 88, cy + 68);
  g.stroke();

  // Jutting collapsed limestone chunks & frost icicles hanging from upper lip
  drawPanelRect(g, cx - 225, cy - 110, 82, 48, '#262E3A', 3, '#05070B');
  drawPanelRect(g, cx + 145, cy + 22, 92, 54, '#202630', 3, '#05070B');
  g.fillStyle = 'rgba(185, 225, 255, 0.72)';
  for (const [ix, ilen] of [
    [cx - 165, 42],
    [cx - 88, 56],
    [cx + 34, 48],
    [cx + 150, 38],
  ]) {
    g.beginPath();
    g.moveTo(ix - 6, cy - 88);
    g.lineTo(ix + 6, cy - 88);
    g.lineTo(ix, cy - 88 + ilen);
    g.closePath();
    g.fill();
  }

  // Freezing mist pouring down from the cracked vent
  if (t >= mistStart) {
    const mistP = clamp((t - mistStart) / 3.5, 0.25, 1);
    for (let i = 0; i < 6; i++) {
      const shift = (t * 0.35 + i * 0.17) % 1;
      const mx = cx - 140 + i * 56 + Math.sin(t * 2 + i) * 18;
      const my = cy + 60 + shift * 540;
      const mg = g.createRadialGradient(mx, my, 12, mx, my, 130);
      mg.addColorStop(0, `rgba(170,210,245,${(0.2 * mistP * (1 - shift)).toFixed(2)})`);
      mg.addColorStop(1, 'rgba(170,210,245,0)');
      g.fillStyle = mg;
      g.fillRect(mx - 140, my - 140, 280, 280);
    }
  }

  // Acoustic dark-crimson pulses & falling grit vibrating out of the stone fissure while the entity speaks
  if (voiceActive) {
    for (let ring = 0; ring < 3; ring++) {
      const rp = (t * 1.45 + ring * 0.33) % 1;
      g.strokeStyle = `rgba(218,28,48,${((1 - rp) * 0.56).toFixed(2)})`;
      g.lineWidth = 6 * (1 - rp) + 2;
      g.beginPath();
      g.ellipse(cx, cy, 160 + rp * 340, 90 + rp * 230, 0, 0, Math.PI * 2);
      g.stroke();
    }
    const rnd = mulberry32(Math.floor(t * 20) + 11);
    g.fillStyle = 'rgba(125,135,150,0.65)';
    for (let p = 0; p < 10; p++) {
      g.fillRect(cx - 180 + rnd() * 360, cy + 70 + rnd() * 240, 4, 5);
    }
  }
  g.restore();
}

function drawRealisticBoulder(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number,
  rot = 0,
  baseCol = '#1D2532'
) {
  const rnd = mulberry32(seed);
  const pts: Array<[number, number]> = [];
  const sides = 9;
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + (rnd() - 0.5) * 0.24;
    const radScale = 0.72 + rnd() * 0.36;
    pts.push([Math.cos(a) * rx * radScale, Math.sin(a) * ry * radScale]);
  }

  g.save();
  g.translate(cx, cy);
  g.rotate(rot);

  // Shaded limestone rock body
  const rockGrad = g.createLinearGradient(-rx, -ry, rx, ry);
  rockGrad.addColorStop(0, '#313C4E');
  rockGrad.addColorStop(0.45, baseCol);
  rockGrad.addColorStop(1, '#0A0E15');

  g.fillStyle = rockGrad;
  g.strokeStyle = '#030508';
  g.lineWidth = 4.5;
  g.lineJoin = 'round';
  g.beginPath();
  pts.forEach(([px, py], idx) => {
    if (idx === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  });
  g.closePath();
  g.fill();
  g.stroke();

  // Upper-left cold highlight facet
  g.fillStyle = 'rgba(165, 192, 222, 0.14)';
  g.beginPath();
  g.moveTo(pts[0][0] * 0.75, pts[0][1] * 0.75);
  g.lineTo(pts[4][0] * 0.68, pts[4][1] * 0.68);
  g.lineTo(pts[6][0] * 0.88, pts[6][1] * 0.88);
  g.lineTo(pts[7][0] * 0.88, pts[7][1] * 0.88);
  g.closePath();
  g.fill();

  // Internal natural limestone fracture lines
  g.strokeStyle = 'rgba(3, 5, 10, 0.72)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(pts[1][0] * 0.7, pts[1][1] * 0.7);
  g.lineTo(pts[5][0] * 0.12, pts[5][1] * 0.12);
  g.lineTo(pts[6][0] * 0.72, pts[6][1] * 0.72);
  g.moveTo(pts[5][0] * 0.12, pts[5][1] * 0.12);
  g.lineTo(pts[3][0] * 0.65, pts[3][1] * 0.65);
  g.stroke();

  g.restore();
}

function drawEp8TopHookBanner(g: CanvasRenderingContext2D, t: number) {
  const fade = t > 4.6 ? clamp(1 - (t - 4.6) / 0.6, 0, 1) : 1;
  g.save();
  g.globalAlpha = fade;
  const cx = LOGICAL_W * 0.5;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0, 0, 0, 0.96)';
  g.shadowBlur = 26;
  g.shadowOffsetX = 0;
  g.shadowOffsetY = 8;

  const y1 = 465;
  const y2 = 562;

  const grad1 = g.createLinearGradient(0, y1 - 45, 0, y1 + 45);
  grad1.addColorStop(0, '#8A0B18');
  grad1.addColorStop(0.5, '#3A0208');
  grad1.addColorStop(1, '#070102');

  g.font = '900 74px Impact, "Arial Black", sans-serif';
  g.lineWidth = 11;
  g.strokeStyle = 'rgba(3, 1, 2, 0.98)';
  g.strokeText('40 YILLIK YERALTI', cx, y1);
  g.fillStyle = grad1;
  g.fillText('40 YILLIK YERALTI', cx, y1);

  const grad2 = g.createLinearGradient(0, y2 - 50, 0, y2 + 52);
  grad2.addColorStop(0, '#A11020');
  grad2.addColorStop(0.5, '#42030A');
  grad2.addColorStop(1, '#050102');

  g.font = '900 94px Impact, "Arial Black", sans-serif';
  g.strokeText('LABİRENTİ', cx, y2);
  g.fillStyle = grad2;
  g.fillText('LABİRENTİ', cx, y2);

  g.shadowBlur = 0;
  g.shadowOffsetY = 0;
  g.strokeStyle = 'rgba(210, 36, 52, 0.34)';
  g.lineWidth = 2;
  g.font = '900 74px Impact, "Arial Black", sans-serif';
  g.strokeText('40 YILLIK YERALTI', cx, y1);
  g.font = '900 94px Impact, "Arial Black", sans-serif';
  g.strokeText('LABİRENTİ', cx, y2);
  g.restore();
}

function drawEp8ZoomBlurPlunge(g: CanvasRenderingContext2D, p: number) {
  if (p < 0.45) return;
  const blurStrength = clamp((p - 0.45) / 0.55, 0, 1);
  g.save();
  // Radial speed lines plunging vertically from winter surface down underground
  const cx = LOGICAL_W * 0.5;
  const cy = LOGICAL_H * 0.52;
  g.strokeStyle = `rgba(175,210,245,${(0.32 * blurStrength).toFixed(2)})`;
  g.lineWidth = 4;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r1 = 180 + (1 - blurStrength) * 140;
    const r2 = 980;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    g.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
    g.stroke();
  }
  const plungeDark = g.createRadialGradient(cx, cy, 120 * (1 - blurStrength), cx, cy, 900);
  plungeDark.addColorStop(0, `rgba(2,4,9,${(0.2 + blurStrength * 0.65).toFixed(2)})`);
  plungeDark.addColorStop(1, `rgba(1,2,6,${(0.5 + blurStrength * 0.45).toFixed(2)})`);
  g.fillStyle = plungeDark;
  g.fillRect(-100, -100, LOGICAL_W + 200, LOGICAL_H + 200);
  g.restore();
}

function drawEp8RewindOverlay(g: CanvasRenderingContext2D, prog: number, t: number) {
  const c = clamp(prog, 0, 1);
  g.save();
  g.fillStyle = `rgba(4,6,14,${(0.45 + Math.sin(c * Math.PI) * 0.48).toFixed(2)})`;
  g.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  const rnd = mulberry32(Math.floor(t * 95) + 88);
  for (let i = 0; i < 22; i++) {
    const by = rnd() * LOGICAL_H;
    const bh = 6 + rnd() * 28;
    g.fillStyle = i % 3 === 0 ? 'rgba(255,48,68,0.36)' : 'rgba(180,220,255,0.24)';
    g.fillRect(0, by, LOGICAL_W, bh);
  }
  g.strokeStyle = 'rgba(255,255,255,0.3)';
  g.lineWidth = 3;
  for (let sy = 40; sy < LOGICAL_H; sy += 88) {
    g.beginPath();
    g.moveTo(0, sy + Math.sin(t * 65 + sy) * 10);
    g.lineTo(LOGICAL_W, sy + Math.sin(t * 65 + sy) * 10);
    g.stroke();
  }

  g.fillStyle = 'rgba(6,8,16,0.92)';
  g.fillRect(LOGICAL_W * 0.5 - 245, 290, 490, 92);
  g.strokeStyle = PAL.bloodBright;
  g.lineWidth = 4;
  g.strokeRect(LOGICAL_W * 0.5 - 245, 290, 490, 92);
  g.fillStyle = '#FFE4A3';
  g.font = '900 54px monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('<< 16. GECE', LOGICAL_W * 0.5 + (rnd() - 0.5) * 14, 338);
  g.restore();
}

function drawEp8KeremCarryingAvci(
  g: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    t: number;
    faceDir: 1 | -1;
    walkPhase: number;
    walkAmp: number;
    flashlightAngle: number;
    beamDist: number;
    customScale?: number;
  }
) {
  const { x, y, t, faceDir, walkPhase, walkAmp, flashlightAngle, beamDist, customScale = 1.0 } = opts;
  const kCfg = KEREM_BROWN_JACKET;
  const aCfg = AVCI_YARALI_SAPKASIZ;
  const s = 1.12 * customScale;
  const bob = Math.abs(Math.sin(walkPhase)) * (-5.5 * walkAmp);

  g.save();
  // Grounded contact shadow beneath Kerem carrying Avcı
  g.fillStyle = 'rgba(2,4,10,0.68)';
  g.beginPath();
  g.ellipse(x, y + 6, 98 * customScale, 19 * customScale, 0, 0, Math.PI * 2);
  g.fill();

  g.translate(x, y);
  g.scale(faceDir * s, s);
  g.translate(0, bob);

  // Back layer: Wounded capless Avcı flush against Kerem's upper back with bent legs & realistic center of gravity
  g.save();
  g.translate(-22, -226);
  g.rotate(0.18);

  // Avcı's torso pressed flush onto Kerem's shoulders + bloody right shoulder wound
  drawPanelRect(g, -40, -104, 82, 134, aCfg.coat, 3.2);
  g.fillStyle = 'rgba(138, 12, 24, 0.9)';
  g.beginPath();
  g.ellipse(16, -72, 24, 28, 0.2, 0, Math.PI * 2);
  g.fill();

  // Avcı's bent thigh hooking beside Kerem's waist & lower leg + boot hanging naturally downward
  g.fillStyle = '#192028';
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(-24, 16, 62, 28, 11);
  g.fill();
  g.stroke();
  g.beginPath();
  g.roundRect(10, 26, 28, 86, 10);
  g.fill();
  g.stroke();
  drawPanelRect(g, 8, 104, 40, 24, '#13161C', 3);

  // Avcı slumped pale head (capless, messy silver-grey hair) resting behind Kerem's shoulder
  g.save();
  g.translate(-6, -118);
  g.rotate(-0.14);
  drawCharHead(g, aCfg, {
    face: 0.42,
    emotion: 'terrified',
    isTalking: false,
    talkAmp: 0,
    mouthEnabled: false,
    darkSilhouette: false,
    eyesClosed: false,
    pose: 'shiver',
    lineCol: INK,
  });
  g.restore();
  g.restore();

  // Front layer: Kerem leaning forward (~20 deg) balancing Avcı's weight, grounded knees, aligned flashlight!
  const cOpts = {
    x: 0,
    y: 0,
    t,
    face: 0.64,
    pose: 'hold_flashlight' as const,
    emotion: 'worried' as const,
    walkPhase,
    walkAmp,
    lean: 0.2,
    crouch: 0.14,
    customScale: 1 / 1.15,
    drawHeldAxe: false,
    drawBeltAxe: true,
    drawHeldFlashlight: true,
    flashlightAngle,
    flashlightLit: true,
  };
  const localBeam = getFlashlightBeamFromChar(kCfg, { ...cOpts, beamDist: beamDist / s });
  drawFlashlightCone(g, localBeam.sx, localBeam.sy, localBeam.tx, localBeam.ty, 0.45, 0.88);
  drawChar(g, kCfg, cOpts);

  // Avcı's weakened arm wrapped firmly around Kerem's shoulders/neck
  g.strokeStyle = INK;
  g.lineWidth = 22;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(-24, -296);
  g.lineTo(14, -304);
  g.lineTo(36, -262);
  g.stroke();
  g.strokeStyle = aCfg.coatShade;
  g.lineWidth = 15;
  g.stroke();

  // Kerem's rear supporting arm reaching back & cradling beneath Avcı's bent thigh/knee
  g.strokeStyle = INK;
  g.lineWidth = 24;
  g.beginPath();
  g.moveTo(-6, -242);
  g.lineTo(-26, -182);
  g.lineTo(-2, -162);
  g.stroke();
  g.strokeStyle = kCfg.coat;
  g.lineWidth = 17;
  g.stroke();
  g.fillStyle = kCfg.skin;
  g.strokeStyle = INK;
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(2, -161, 11, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  g.restore();
}

function drawEp8RealisticPassageEntry(
  g: CanvasRenderingContext2D,
  t: number,
  p: number,
  layer: 'back' | 'front'
) {
  const cx = 765;
  const archY = 925;
  const rIn = 225;

  g.save();
  if (layer === 'back') {
    // Pitch-dark subterranean corridor arch behind the split monolith with receding stone ribs & cold mist
    const deepGrad = g.createRadialGradient(cx + 45, 1180, 20, cx + 10, 1140, 340);
    deepGrad.addColorStop(0, '#010103');
    deepGrad.addColorStop(0.55, '#04070D');
    deepGrad.addColorStop(1, '#101722');
    g.fillStyle = deepGrad;
    g.beginPath();
    g.moveTo(cx - rIn, 1500);
    g.lineTo(cx - rIn, archY);
    g.arc(cx, archY, rIn, Math.PI, 0);
    g.lineTo(cx + rIn, 1500);
    g.closePath();
    g.fill();

    // Perspective wet stone floor extending into the passage mouth
    g.fillStyle = '#090E16';
    g.beginPath();
    g.moveTo(cx - rIn, 1500);
    g.lineTo(cx - 40, 1290);
    g.lineTo(cx + 95, 1290);
    g.lineTo(cx + rIn, 1500);
    g.closePath();
    g.fill();

    // Inner stone vault ribs receding into darkness (illuminated slightly by Kerem's approaching beam!)
    for (let rib = 1; rib <= 5; rib++) {
      const u = rib / 5;
      const rr = lerp(rIn - 12, 56, u);
      const ry = lerp(archY, 1075, u);
      const botY = lerp(1495, 1300, u);
      const tone = Math.max(5, Math.floor(24 - rib * 3.5 + p * 8));
      g.strokeStyle = `rgb(${tone},${tone + 5},${tone + 11})`;
      g.lineWidth = lerp(18, 5, u);
      g.beginPath();
      g.moveTo(cx - rr, botY);
      g.lineTo(cx - rr, ry);
      g.arc(cx, ry, rr, Math.PI, 0);
      g.lineTo(cx + rr, botY);
      g.stroke();
    }

    // Left stone arch voussoir & jamb framing the inner doorway edge
    for (let v = 0; v < 6; v++) {
      const a1 = Math.PI + (v / 12) * Math.PI;
      const a2 = Math.PI + ((v + 1) / 12) * Math.PI;
      g.fillStyle = `rgb(${18 + (v % 2) * 5},${23 + (v % 2) * 5},${31 + (v % 2) * 5})`;
      g.strokeStyle = '#030508';
      g.lineWidth = 3.5;
      g.beginPath();
      g.arc(cx, archY, rIn + 38, a1, a2);
      g.arc(cx, archY, rIn - 2, a2, a1, true);
      g.closePath();
      g.fill();
      g.stroke();
    }
    for (let j = 0; j < 5; j++) {
      drawPanelRect(g, cx - rIn - 38, archY + j * 112, 42, 108, '#171E29', 3, '#030508');
    }
  } else {
    // Foreground right stone arch stones & hanging mist overlapping Kerem & Avcı as they disappear inside!
    for (let v = 6; v < 12; v++) {
      const a1 = Math.PI + (v / 12) * Math.PI;
      const a2 = Math.PI + ((v + 1) / 12) * Math.PI;
      g.fillStyle = `rgb(${17 + (v % 2) * 5},${22 + (v % 2) * 5},${30 + (v % 2) * 5})`;
      g.strokeStyle = '#030508';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(cx, archY, rIn + 74, a1, a2);
      g.arc(cx, archY, rIn - 4, a2, a1, true);
      g.closePath();
      g.fill();
      g.stroke();
    }
    for (let j = 0; j < 6; j++) {
      drawPanelRect(g, cx + rIn - 4, archY + j * 98, 118, 94, '#131A24', 3.5, '#030508');
    }
    // Delicate limestone icicles along upper tunnel lip
    g.fillStyle = 'rgba(170, 215, 245, 0.45)';
    for (const [ix, iy, len] of [
      [cx - 85, archY - 210, 34],
      [cx - 10, archY - 222, 42],
      [cx + 68, archY - 212, 30],
    ]) {
      g.beginPath();
      g.moveTo(ix - 5, iy);
      g.lineTo(ix + 5, iy);
      g.lineTo(ix, iy + len);
      g.closePath();
      g.fill();
    }
    // Cold subterranean mist drifting across the tunnel threshold
    for (let m = 0; m < 4; m++) {
      const mp = (t * 0.32 + m * 0.25) % 1;
      const mx = cx - 95 + m * 65 + Math.sin(t * 2 + m) * 18;
      const my = 1415 - mp * 120;
      const mg = g.createRadialGradient(mx, my, 8, mx, my, 95);
      mg.addColorStop(0, `rgba(155, 195, 232, ${(0.18 * Math.sin(mp * Math.PI)).toFixed(2)})`);
      mg.addColorStop(1, 'rgba(155, 195, 232, 0)');
      g.fillStyle = mg;
      g.fillRect(mx - 100, my - 100, 200, 200);
    }
  }
  g.restore();
}

function drawEp8CorridorCinematicAtmosphere(
  g: CanvasRenderingContext2D,
  t: number,
  p: number,
  variant: 'vault' | 'drops' | 'cages' | 'scaffolding' | 'doorway_exit'
) {
  g.save();
  // Floating subterranean dust motes shimmering inside the flashlight beam cone
  const rnd = mulberry32(317);
  for (let i = 0; i < 24; i++) {
    const mx = (rnd() * 880 + 100 + Math.sin(t * 0.9 + i) * 35) % 1080;
    const my = 420 + ((rnd() * 980 + t * (16 + (i % 4) * 6)) % 980);
    const alpha = 0.16 + 0.22 * Math.sin(t * 2.5 + i);
    g.fillStyle = `rgba(215, 232, 250, ${alpha.toFixed(2)})`;
    g.beginPath();
    g.arc(mx, my, 1.8 + (i % 3) * 1.1, 0, Math.PI * 2);
    g.fill();
  }

  // Out-of-focus foreground parallax stone ribs / timber frames sliding past camera lens edges!
  const parallaxShift = lerp(-85, 85, p);
  g.fillStyle = 'rgba(2, 4, 8, 0.86)';
  if (variant === 'scaffolding') {
    g.fillRect(lerp(-35, 18, p), 0, 72, LOGICAL_H);
    g.fillRect(LOGICAL_W - lerp(68, 22, p), 0, 78, LOGICAL_H);
    g.save();
    g.translate(115 + parallaxShift * 0.4, 210);
    g.rotate(-0.35);
    g.fillRect(-20, -40, 40, 390);
    g.restore();
  } else {
    // Rugged curved foreground silhouette stone edge passing near edges of frame
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(88 + parallaxShift * 0.3, 0);
    g.quadraticCurveTo(42, 760, 95 - parallaxShift * 0.25, LOGICAL_H);
    g.lineTo(0, LOGICAL_H);
    g.closePath();
    g.fill();

    g.beginPath();
    g.moveTo(LOGICAL_W, 0);
    g.lineTo(LOGICAL_W - (88 - parallaxShift * 0.3), 0);
    g.quadraticCurveTo(LOGICAL_W - 42, 760, LOGICAL_W - (95 + parallaxShift * 0.25), LOGICAL_H);
    g.lineTo(LOGICAL_W, LOGICAL_H);
    g.closePath();
    g.fill();
  }

  // Deep atmospheric cinema vignette framing the corridor
  const vig = g.createRadialGradient(540, 920, 260, 540, 920, 920);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(1, 2, 6, 0.62)');
  g.fillStyle = vig;
  g.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  g.restore();
}

function drawEp8LabyrinthScenery(
  g: CanvasRenderingContext2D,
  t: number,
  variant: 'vault' | 'drops' | 'cages' | 'scratches' | 'scaffolding' | 'doorway_exit'
) {
  g.save();
  if (variant === 'vault') {
    // Colossal carved limestone piers & vaulted ceiling ribs receding in depth with cold blue rim light
    for (let r = 0; r < 3; r++) {
      const topY = 175 + r * 92;
      const hw = 435 - r * 78;
      g.strokeStyle = 'rgba(8, 12, 20, 0.85)';
      g.lineWidth = 34 - r * 6;
      g.beginPath();
      g.moveTo(540 - hw, 1520);
      g.lineTo(540 - hw, topY + 260);
      g.arc(540, topY + 260, hw, Math.PI, 0);
      g.lineTo(540 + hw, 1520);
      g.stroke();

      g.strokeStyle = 'rgba(72, 102, 138, 0.28)';
      g.lineWidth = 4;
      g.stroke();
    }
    // Hanging distant ceiling stalactites caught softly in cold cavern bounce light
    g.fillStyle = '#0D131D';
    for (const [sx, sy, sh] of [
      [320, 240, 110],
      [445, 210, 135],
      [630, 220, 125],
      [755, 255, 95],
    ]) {
      g.beginPath();
      g.moveTo(sx - 18, sy);
      g.lineTo(sx + 18, sy);
      g.lineTo(sx + 3, sy + sh);
      g.closePath();
      g.fill();
    }
  } else if (variant === 'drops') {
    // Glistening crystalline ceiling icicles & wet icy cavern floor ripples
    for (const [ix, iy, len] of [
      [195, 235, 130],
      [310, 215, 165],
      [460, 205, 145],
      [625, 210, 175],
      [775, 225, 140],
      [895, 245, 115],
    ]) {
      const icGrad = g.createLinearGradient(ix, iy, ix, iy + len);
      icGrad.addColorStop(0, 'rgba(140, 195, 238, 0.72)');
      icGrad.addColorStop(1, 'rgba(205, 235, 255, 0.18)');
      g.fillStyle = icGrad;
      g.beginPath();
      g.moveTo(ix - 11, iy);
      g.lineTo(ix + 11, iy);
      g.lineTo(ix, iy + len);
      g.closePath();
      g.fill();
    }
    for (let d = 0; d < 5; d++) {
      const dp = (t * 1.15 + d * 0.21) % 1;
      const dx = 185 + d * 165;
      const dy = 290 + dp * 1190;
      g.strokeStyle = `rgba(175,215,250,${(0.58 * (1 - dp * 0.4)).toFixed(2)})`;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(dx, dy - 26);
      g.lineTo(dx, dy);
      g.stroke();
      if (dp > 0.9) {
        g.beginPath();
        g.ellipse(dx, 1495 + (d % 2) * 35, 32, 8, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
  } else if (variant === 'cages') {
    // Perspective-flanked swaying rusty iron holding cages along both sides of the corridor
    const sway = Math.sin(t * 1.45) * 0.035;
    for (const [cx, cy, sc, topAnchor] of [
      [285, 510, 1.08, 210],
      [810, 470, 1.02, 200],
      [415, 620, 0.65, 420],
      [675, 600, 0.65, 410],
    ]) {
      g.save();
      g.translate(cx, topAnchor);
      g.rotate(sway * (cx < 540 ? 1 : -1));
      g.scale(sc, sc);
      g.strokeStyle = '#4B3022';
      g.lineWidth = 6;
      const chainLen = (cy - topAnchor) / sc;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, chainLen);
      g.stroke();
      drawPanelRect(g, -68, chainLen, 136, 175, 'rgba(6,8,14,0.9)', 4, '#322017');
      drawPanelRect(g, -74, chainLen + 52, 148, 12, '#3D261C', 2, '#090605');
      drawPanelRect(g, -74, chainLen + 124, 148, 12, '#3D261C', 2, '#090605');
      for (let bx = -44; bx <= 44; bx += 22) {
        g.beginPath();
        g.moveTo(bx, chainLen);
        g.lineTo(bx, chainLen + 175);
        g.stroke();
      }
      g.restore();
    }
  } else if (variant === 'scaffolding') {
    // Multi-tiered rotting mine timber scaffolding bracing the corridor with bolted iron brackets
    const creak = Math.sin(t * 3.1) * 2.5;
    // Left & right main upright mine posts
    drawPanelRect(g, 135, 280, 58, 1270, '#2C1D14', 4, '#080504');
    drawPanelRect(g, 885 + creak, 270, 60, 1280, '#291B12', 4, '#080504');
    // Secondary deeper perspective timber posts
    drawPanelRect(g, 285, 480, 38, 860, '#21160F', 3, '#060403');
    drawPanelRect(g, 755, 480, 38, 860, '#21160F', 3, '#060403');
    // Overhead sagging horizontal cross-beams + diagonal braces
    drawPanelRect(g, 115, 430, 850, 50, '#352317', 4, '#080504');
    drawPanelRect(g, 265, 560, 550, 32, '#291B12', 3, '#070504');
    g.strokeStyle = '#2A1B12';
    g.lineWidth = 28;
    g.beginPath();
    g.moveTo(175, 625);
    g.lineTo(360, 455);
    g.moveTo(905, 625);
    g.lineTo(720, 455);
    g.stroke();
    // Bolted rusted iron brackets at beam joints
    drawPanelRect(g, 130, 428, 68, 54, '#362721', 3, '#070504');
    drawPanelRect(g, 880, 428, 68, 54, '#362721', 3, '#070504');
    // Side rotting plank catwalk braces
    drawPanelRect(g, 185, 935, 175, 28, '#281B12', 3, '#070504');
    drawPanelRect(g, 720, 915, 175, 28, '#281B12', 3, '#070504');
  } else if (variant === 'doorway_exit') {
    // Cinematic arched stone-and-timber exit doorway opening out into the massive misty cavern beyond
    const dx = 540;
    const archY = 740;
    const hw = 285;
    // Deep cold cavern glow beyond the exit doorway
    const mist = g.createRadialGradient(dx, 940, 35, dx, 940, 460);
    mist.addColorStop(0, 'rgba(42, 66, 98, 0.42)');
    mist.addColorStop(0.55, 'rgba(14, 22, 36, 0.25)');
    mist.addColorStop(1, 'rgba(4, 7, 13, 0)');
    g.fillStyle = mist;
    g.beginPath();
    g.moveTo(dx - hw, 1465);
    g.lineTo(dx - hw, archY);
    g.arc(dx, archY, hw, Math.PI, 0);
    g.lineTo(dx + hw, 1465);
    g.closePath();
    g.fill();

    // Stone arch voussoirs curving around the corridor exit doorway
    for (let v = 0; v < 10; v++) {
      const a1 = Math.PI + (v / 10) * Math.PI;
      const a2 = Math.PI + ((v + 1) / 10) * Math.PI;
      g.fillStyle = `rgb(${20 + (v % 2) * 5},${26 + (v % 2) * 5},${35 + (v % 2) * 5})`;
      g.strokeStyle = '#030508';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(dx, archY, hw + 44, a1, a2);
      g.arc(dx, archY, hw - 2, a2, a1, true);
      g.closePath();
      g.fill();
      g.stroke();
    }
    // Heavy rotting timber lintel & upright exit posts flanking the stone threshold
    drawPanelRect(g, dx - hw - 18, archY - 26, hw * 2 + 36, 48, '#332216', 4, '#060403');
    drawPanelRect(g, dx - hw - 18, archY + 12, 52, 720, '#2E1E14', 4, '#060403');
    drawPanelRect(g, dx + hw - 34, archY + 12, 52, 720, '#2E1E14', 4, '#060403');
  } else if (variant === 'scratches') {
    // Deep claw gouges glinting on wet dark limestone wall behind them
    g.strokeStyle = 'rgba(205,220,235,0.52)';
    g.lineWidth = 5;
    g.lineCap = 'round';
    for (let s = 0; s < 4; s++) {
      g.beginPath();
      g.moveTo(145 + s * 28, 845);
      g.lineTo(255 + s * 24, 1085);
      g.stroke();
    }
  }
  g.restore();
}

function drawEp8CorridorDoorwayRight(
  g: CanvasRenderingContext2D,
  t: number,
  mode: 'normal' | 'ominous'
) {
  g.save();
  // Arched rock-hewn stone corridor doorway on the RIGHT side (x=760..1080) from which Kerem & Avcı just exited
  const archCx = 945;
  const archY = 835;
  const archR = 185;
  const doorBot = 1495;

  // Pitch-black corridor tunnel interior receding behind the curved stone archway
  const darkGrad = g.createLinearGradient(archCx - archR, archY, 1080, doorBot);
  darkGrad.addColorStop(0, '#010205');
  darkGrad.addColorStop(0.65, '#04070E');
  darkGrad.addColorStop(1, '#090E17');
  g.fillStyle = darkGrad;
  g.beginPath();
  g.moveTo(archCx - archR, doorBot);
  g.lineTo(archCx - archR, archY);
  g.arc(archCx, archY, archR, Math.PI, 0);
  g.lineTo(1085, doorBot);
  g.closePath();
  g.fill();

  // Curved voussoir stone blocks & side masonry jambs framing the right corridor exit
  for (let v = 0; v < 8; v++) {
    const a1 = Math.PI + (v / 8) * Math.PI;
    const a2 = Math.PI + ((v + 1) / 8) * Math.PI;
    g.fillStyle = `rgb(${18 + (v % 2) * 5},${24 + (v % 2) * 5},${33 + (v % 2) * 5})`;
    g.strokeStyle = '#030508';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(archCx, archY, archR + 46, a1, a2);
    g.arc(archCx, archY, archR - 2, a2, a1, true);
    g.closePath();
    g.fill();
    g.stroke();
  }
  for (let j = 0; j < 6; j++) {
    drawPanelRect(g, archCx - archR - 44, archY + j * 110, 48, 106, '#151D28', 3.5, '#030508');
  }

  // Rotting timber support post & lintel bracing the corridor doorway (matches b8_s14 smash target!)
  drawPanelRect(g, 725, 650, 54, 845, '#332216', 4, '#070504');
  drawPanelRect(g, 725, 645, 355, 44, '#3A2619', 4, '#070504');

  // In ominous chase mode (b8_s11), unseen footsteps stir trembling dust & dark wisps from inside the dark corridor
  if (mode === 'ominous') {
    for (let i = 0; i < 6; i++) {
      const dp = (t * 0.62 + i * 0.17) % 1;
      const mx = lerp(1010, 745, dp);
      const my = 1120 + (i % 3) * 110 + Math.sin(t * 7 + i) * 14;
      const dg = g.createRadialGradient(mx, my, 10, mx, my, 120);
      dg.addColorStop(0, `rgba(120, 140, 165, ${(0.22 * (1 - dp * 0.6)).toFixed(2)})`);
      dg.addColorStop(1, 'rgba(20, 28, 38, 0)');
      g.fillStyle = dg;
      g.fillRect(mx - 125, my - 125, 250, 250);
    }
    const rnd = mulberry32(Math.floor(t * 24) + 51);
    g.fillStyle = 'rgba(135, 145, 158, 0.55)';
    for (let k = 0; k < 10; k++) {
      g.fillRect(775 + rnd() * 240, 685 + rnd() * 680, 4, 5);
    }
  }
  g.restore();
}

function drawEp8CreepingShadow(
  g: CanvasRenderingContext2D,
  t: number,
  lungeP: number,
  axeDrawn: boolean,
  coverMode = false
) {
  g.save();
  // Pure creeping entity SHADOW (NO hands, NO claws) stretching from inside the right doorway across the stone floor & wall over Avcı!
  const doorX = coverMode ? 1020 : 1030;
  const floorY = coverMode ? 1485 : 1505;
  const targetX = coverMode ? 520 : lerp(845, 655, lungeP);
  const targetTopY = coverMode ? 790 : lerp(1060, 1140, lungeP);
  const breathe = Math.sin(t * 4.6) * 12;

  // Soft outer umbra shadow creeping across stone floor & right doorway wall
  g.fillStyle = 'rgba(2, 4, 9, 0.62)';
  g.beginPath();
  g.moveTo(doorX + 60, floorY);
  g.lineTo(targetX - 75, floorY);
  g.quadraticCurveTo(targetX - 95, targetTopY + 120, targetX - 35, targetTopY - 30 + breathe);
  g.quadraticCurveTo(targetX + 55, targetTopY - 85, targetX + 125, targetTopY + 25);
  g.quadraticCurveTo(doorX - 15, 860, doorX + 60, 740);
  g.closePath();
  g.fill();

  // Sharp inner pitch-black looming silhouette figure cast across the stone behind Avcı's shoulder
  g.fillStyle = 'rgba(1, 2, 5, 0.88)';
  g.beginPath();
  g.moveTo(doorX + 55, floorY);
  g.lineTo(targetX - 42, floorY);
  // Hunched towering shadow torso & head leaning forward over Avcı
  g.quadraticCurveTo(targetX - 64, targetTopY + 115, targetX - 18, targetTopY + 18 + breathe * 0.6);
  // Shadow head silhouette
  g.ellipse(targetX + 26, targetTopY - 22 + breathe * 0.5, 44, 58, -0.22, Math.PI * 0.9, Math.PI * 2.1);
  // Shadow shoulder curving back into the dark corridor doorway
  g.quadraticCurveTo(targetX + 120, targetTopY + 40, doorX + 55, 810);
  g.closePath();
  g.fill();

  // Subtle cold dark-slate rim haze along the creeping shadow's contour so it reads unmistakably on screen
  g.strokeStyle = `rgba(68, 92, 124, ${(0.24 + lungeP * 0.14).toFixed(2)})`;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(targetX - 42, floorY - 25);
  g.quadraticCurveTo(targetX - 64, targetTopY + 115, targetX - 18, targetTopY + 18 + breathe * 0.6);
  g.stroke();

  if (axeDrawn && !coverMode) {
    const gl = g.createRadialGradient(545, 1140, 4, 545, 1140, 88);
    gl.addColorStop(0, 'rgba(220,240,255,0.42)');
    gl.addColorStop(1, 'rgba(220,240,255,0)');
    g.fillStyle = gl;
    g.fillRect(455, 1050, 180, 180);
  }
  g.restore();
}

function drawEp8TimberAxeAndCollapse(
  g: CanvasRenderingContext2D,
  t: number,
  mode: 'smash' | 'collapse',
  prog: number
) {
  g.save();
  const c = clamp(prog, 0, 1);

  if (mode === 'smash') {
    // Rotting timber support post positioned beside the right corridor doorway (x=710)
    const splitGap = c > 0.05 ? c * 28 : 0;
    drawPanelRect(g, 695, 225, 76, 485 - splitGap * 0.5, '#3B281B', 4, '#080605');
    drawPanelRect(g, 695, 715 + splitGap, 76, 775, '#312116', 4, '#080605');

    // Wood splinters & impact flash when Kerem's axe snaps the beam
    if (c > 0.02) {
      const rnd = mulberry32(Math.floor(c * 40) + 19);
      g.fillStyle = '#734F32';
      for (let i = 0; i < 16; i++) {
        const sx = 730 + (rnd() - 0.5) * (90 + c * 420);
        const sy = 710 + (rnd() - 0.35) * (70 + c * 380);
        g.save();
        g.translate(sx, sy);
        g.rotate(rnd() * Math.PI);
        g.fillRect(-16, -4, 32, 8);
        g.restore();
      }
      if (c < 0.25) {
        const spark = g.createRadialGradient(730, 712, 8, 730, 712, 140);
        spark.addColorStop(0, 'rgba(255,220,150,0.85)');
        spark.addColorStop(1, 'rgba(255,140,60,0)');
        g.fillStyle = spark;
        g.fillRect(580, 565, 300, 300);
      }
    }
  } else {
    // Realistic jagged multi-faceted boulders & splintered timbers crashing down over the right doorway
    const fallY = easeOutCubic(c);
    const boulders: Array<[number, number, number, number, number, number, string]> = [
      [740, lerp(230, 1210, fallY), 145, 110, 101, 0.22, '#1E2633'],
      [925, lerp(160, 1185, fallY), 160, 125, 202, -0.35, '#171E29'],
      [815, lerp(120, 1010, fallY), 155, 115, 303, 0.42, '#222B3A'],
      [985, lerp(260, 1345, fallY), 150, 112, 404, -0.18, '#151B25'],
      [755, lerp(290, 1375, fallY), 175, 115, 505, 0.14, '#19212E'],
      [875, lerp(70, 845, fallY), 165, 112, 606, -0.45, '#1D2534'],
      [660, lerp(180, 1390, fallY), 115, 85, 707, 0.55, '#1B2230'],
    ];
    for (const [bx, by, rx, ry, seed, rot, col] of boulders) {
      drawRealisticBoulder(g, bx, by, rx, ry, seed, rot, col);
    }

    // Broken jagged timber beam wedged diagonally across collapsed rock pile
    g.save();
    g.translate(825, lerp(260, 1110, fallY));
    g.rotate(0.46);
    drawPanelRect(g, -220, -26, 440, 52, '#3B271A', 4, '#070504');
    g.restore();

    // Falling loose limestone gravel & rock shards
    const shardRnd = mulberry32(Math.floor(t * 22) + 63);
    for (let s = 0; s < 16; s++) {
      const sx = 640 + shardRnd() * 410;
      const sy = lerp(180, 1460, (fallY + shardRnd() * 0.45) % 1);
      drawRealisticBoulder(g, sx, sy, 12 + shardRnd() * 16, 9 + shardRnd() * 12, 800 + s, shardRnd() * 3, '#252E3D');
    }

    // Thick billowing subterranean dust cloud filling doorway
    for (let d = 0; d < 8; d++) {
      const dx = 560 + d * 68 + Math.sin(t * 2 + d) * 26;
      const dy = 1180 + (d % 3) * 85;
      const dr = 140 + c * 150;
      const dg = g.createRadialGradient(dx, dy, 16, dx, dy, dr);
      dg.addColorStop(0, `rgba(145,155,170,${(0.36 * (1 - c * 0.35)).toFixed(2)})`);
      dg.addColorStop(1, 'rgba(90,100,115,0)');
      g.fillStyle = dg;
      g.fillRect(dx - dr, dy - dr, dr * 2, dr * 2);
    }
  }
  g.restore();
}

function drawEp8RustedCageDetails(
  g: CanvasRenderingContext2D,
  t: number,
  mode: 'packs' | 'warning',
  p: number
) {
  g.save();
  if (mode === 'packs') {
    // Rotted old leather watchman backpacks, torn wool cloth & cracked vintage flashlight on floor inside cage
    drawPanelRect(g, 330, 1185, 165, 185, '#31231B', 4, '#080605');
    drawPanelRect(g, 355, 1205, 115, 58, '#3E2B20', 3, '#080605');
    drawPanelRect(g, 565, 1240, 190, 135, '#252B32', 4, '#07090D');
    // Cracked rusted vintage flashlight lying on cold stone
    g.save();
    g.translate(690, 1355);
    g.rotate(-0.32);
    drawPanelRect(g, -42, -16, 84, 32, '#3B302A', 3, '#070504');
    drawPanelRect(g, 36, -22, 24, 44, '#4E443E', 3, '#070504');
    g.restore();
  } else {
    // Tight close-up of weathered dark iron plate with carved handwritten warning matching exact metal tone!
    drawPanelRect(g, 130, 745, 820, 410, '#272524', 7, '#060505');
    // Subtle brushed steel scratches across the dark iron plate
    g.strokeStyle = 'rgba(72, 70, 68, 0.25)';
    g.lineWidth = 2;
    for (let s = 0; s < 14; s++) {
      g.beginPath();
      g.moveTo(165 + (s * 43) % 180, 780 + s * 25);
      g.lineTo(740 + (s * 29) % 160, 774 + s * 25);
      g.stroke();
    }
    // Corner iron rivets
    for (const [rx, ry] of [
      [168, 782],
      [912, 782],
      [168, 1118],
      [912, 1118],
    ]) {
      g.fillStyle = '#363331';
      g.strokeStyle = '#0D0C0B';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(rx, ry, 12, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    // Flashlight beam pool grazing across the scratched iron surface
    const sweepX = lerp(350, 690, p);
    drawFlashlightCone(g, 210, 1360, sweepX, 955, 0.44, 0.78);

    // Scratched handwritten cursive carving directly in the iron (same metallic hue as plate!)
    g.save();
    g.translate(540, 950);
    g.rotate(-0.025);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const scriptFont1 = 'italic 600 56px "Caveat", "Segoe Script", "Brush Script MT", Georgia, serif';
    const scriptFont2 = 'italic 700 64px "Caveat", "Segoe Script", "Brush Script MT", Georgia, serif';

    // Scraped bare-iron glint rim (top-left bevel) + deep carved shadow groove + same-metal body
    g.font = scriptFont1;
    g.fillStyle = '#3F3C39';
    g.fillText('Kan kokusu alırlarsa', -1.5, -56.5);
    g.fillStyle = '#121110';
    g.fillText('Kan kokusu alırlarsa', 2, -53);
    g.fillStyle = '#2A2827';
    g.fillText('Kan kokusu alırlarsa', 0, -55);

    g.font = scriptFont2;
    g.fillStyle = '#423F3C';
    g.fillText('saklanamazsın...', -1.5, 43.5);
    g.fillStyle = '#11100F';
    g.fillText('saklanamazsın...', 2.5, 47.5);
    g.fillStyle = '#2B2928';
    g.fillText('saklanamazsın...', 0, 45);
    g.restore();
  }
  g.restore();
}

function drawEp8SplitPathsDetails(
  g: CanvasRenderingContext2D,
  t: number,
  focus: 'both' | 'left' | 'right' | 'crossroads'
) {
  g.save();
  // Match mahzen_iki_yol_ep8 left archway half-flooded waterline (halfWaterY = 715..965)
  const waterLineY = 715;

  // Animated icy shimmer meniscus & concentric ripples across the half-filled left cistern arch
  g.strokeStyle = 'rgba(165, 224, 255, 0.56)';
  g.lineWidth = 3.5;
  for (let w = 0; w < 3; w++) {
    const wy = waterLineY + 6 + w * 12;
    g.beginPath();
    g.moveTo(62, wy + Math.sin(t * 2.4 + w) * 2.5);
    g.quadraticCurveTo(245, wy - Math.sin(t * 2.4 + w) * 3, 428, wy + Math.cos(t * 2.1 + w) * 2.5);
    g.stroke();
  }

  g.strokeStyle = 'rgba(135, 205, 248, 0.42)';
  g.lineWidth = 2.8;
  for (let r = 0; r < 4; r++) {
    const rx = 240 + Math.sin(t * 1.8 + r) * 32;
    const ry = waterLineY + 55 + r * 42;
    g.beginPath();
    g.ellipse(rx, ry, 46 + ((t * 26 + r * 18) % 52), 9, 0, 0, Math.PI * 2);
    g.stroke();
  }

  // Swaying rusted iron chains & distinct fresh muddy bootprints ascending the right timber ramp
  const sway = Math.sin(t * 2.1) * 10;
  g.strokeStyle = '#4B3224';
  g.lineWidth = 8;
  for (const [cx, len] of [
    [740, 270],
    [885, 315],
  ]) {
    g.beginPath();
    g.moveTo(cx, focus === 'crossroads' ? 460 : 490);
    g.quadraticCurveTo(
      cx + sway,
      (focus === 'crossroads' ? 460 : 490) + len * 0.5,
      cx + sway * 1.4,
      (focus === 'crossroads' ? 460 : 490) + len
    );
    g.stroke();
  }

  // Fresh muddy bootprints leading upward along the right wooden planks
  const printBaseY = 905;
  g.fillStyle = '#18110B';
  for (let f = 0; f < 5; f++) {
    const px = 755 + f * 22 + (f % 2 === 0 ? -14 : 14);
    const py = printBaseY - f * 38;
    g.save();
    g.translate(px, py);
    g.rotate(0.28);
    g.beginPath();
    g.ellipse(0, 0, 10, 19, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  g.restore();
}

function drawEp8RubbleEntityAndLook(
  g: CanvasRenderingContext2D,
  t: number,
  mode: 'silence' | 'voice' | 'shift'
) {
  g.save();
  // Massive sealed jagged boulder wall filling the rear corridor
  const shiftY = mode === 'shift' ? Math.sin(t * 32) * 8 : 0;
  const shiftX = mode === 'shift' ? Math.cos(t * 26) * 6 : 0;
  const piles: Array<[number, number, number, number, number, number, string]> = [
    [285, 890, 175, 145, 901, -0.22, '#161C26'],
    [565 + shiftX * 0.5, 855 + shiftY, 190, 160, 902, 0.31, '#1D2532'],
    [820, 905, 170, 140, 903, -0.38, '#141A24'],
    [390, 1135, 200, 155, 904, 0.16, '#1A222E'],
    [715 + shiftX, 1115 + shiftY, 210, 165, 905, -0.14, '#151B25'],
    [535, 1015 + shiftY * 0.6, 165, 130, 906, 0.42, '#212938'],
  ];
  for (const [bx, by, rx, ry, seed, rot, col] of piles) {
    drawRealisticBoulder(g, bx, by, rx, ry, seed, rot, col);
  }

  // Cold mist seeping through jagged cracks between boulders
  for (let i = 0; i < 5; i++) {
    const mp = (t * 0.38 + i * 0.2) % 1;
    const mx = 360 + i * 95 + Math.sin(t * 2.4 + i) * 16;
    const my = 940 + mp * 340;
    const mg = g.createRadialGradient(mx, my, 10, mx, my, 110);
    mg.addColorStop(0, `rgba(175,212,245,${(0.22 * (1 - mp)).toFixed(2)})`);
    mg.addColorStop(1, 'rgba(175,212,245,0)');
    g.fillStyle = mg;
    g.fillRect(mx - 120, my - 120, 240, 240);
  }

  // Acoustic crimson ripples & falling limestone grit during entity speech (108.45–118.25s) or shifting rocks (118.85s+)
  if (mode === 'voice' || mode === 'shift') {
    const cx = 540;
    const cy = 980;
    if (mode === 'voice') {
      for (let ring = 0; ring < 3; ring++) {
        const rp = (t * 1.55 + ring * 0.33) % 1;
        g.strokeStyle = `rgba(218,28,48,${((1 - rp) * 0.58).toFixed(2)})`;
        g.lineWidth = 6 * (1 - rp) + 2;
        g.beginPath();
        g.ellipse(cx, cy, 140 + rp * 340, 95 + rp * 240, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
    const rnd = mulberry32(Math.floor(t * 24) + 37);
    for (let p = 0; p < 14; p++) {
      const px = cx - 210 + rnd() * 420;
      const py = cy + 30 + rnd() * 320;
      drawRealisticBoulder(g, px, py, 6 + rnd() * 7, 5 + rnd() * 5, 950 + p, rnd() * 3, '#252F3E');
    }
  }
  g.restore();
}

// =========================================================================
// EPISODE 9 CINEMATIC HELPERS ("AVCININ BÜYÜK SIRRI")
// =========================================================================

function drawEp9TopHookBanner(g: CanvasRenderingContext2D, t: number) {
  const fade = t > 4.2 ? clamp(1 - (t - 4.2) / 0.62, 0, 1) : 1;
  g.save();
  g.globalAlpha = fade;
  const cx = LOGICAL_W * 0.5;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0, 0, 0, 0.96)';
  g.shadowBlur = 28;
  g.shadowOffsetX = 0;
  g.shadowOffsetY = 9;

  const y1 = 445;
  const y2 = 542;

  const grad1 = g.createLinearGradient(0, y1 - 45, 0, y1 + 45);
  grad1.addColorStop(0, '#FFFFFF');
  grad1.addColorStop(0.65, '#E4D8D2');
  grad1.addColorStop(1, '#B88488');

  g.font = '900 76px Impact, "Arial Black", sans-serif';
  g.lineWidth = 12;
  g.strokeStyle = 'rgba(3, 1, 2, 0.98)';
  g.strokeText('AVCININ BÜYÜK', cx, y1);
  g.fillStyle = grad1;
  g.fillText('AVCININ BÜYÜK', cx, y1);

  const grad2 = g.createLinearGradient(0, y2 - 50, 0, y2 + 52);
  grad2.addColorStop(0, '#FF4757');
  grad2.addColorStop(0.5, '#C41224');
  grad2.addColorStop(1, '#58040C');

  g.font = '900 104px Impact, "Arial Black", sans-serif';
  g.strokeText('SIRRI', cx, y2);
  g.fillStyle = grad2;
  g.fillText('SIRRI', cx, y2);
  g.restore();
}

function drawEp9RewindOverlay(g: CanvasRenderingContext2D, prog: number, t: number) {
  const c = clamp(prog, 0, 1);
  g.save();
  g.fillStyle = `rgba(4,6,14,${(0.45 + Math.sin(c * Math.PI) * 0.48).toFixed(2)})`;
  g.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  const rnd = mulberry32(Math.floor(t * 95) + 99);
  for (let i = 0; i < 24; i++) {
    const by = rnd() * LOGICAL_H;
    const bh = 6 + rnd() * 28;
    g.fillStyle = i % 3 === 0 ? 'rgba(255,48,68,0.38)' : 'rgba(180,220,255,0.24)';
    g.fillRect(0, by, LOGICAL_W, bh);
  }
  g.strokeStyle = 'rgba(255,255,255,0.32)';
  g.lineWidth = 3;
  for (let sy = 40; sy < LOGICAL_H; sy += 88) {
    g.beginPath();
    g.moveTo(0, sy + Math.sin(t * 65 + sy) * 10);
    g.lineTo(LOGICAL_W, sy + Math.sin(t * 65 + sy) * 10);
    g.stroke();
  }

  g.fillStyle = 'rgba(6,8,16,0.92)';
  g.fillRect(LOGICAL_W * 0.5 - 245, 290, 490, 92);
  g.strokeStyle = PAL.bloodBright;
  g.lineWidth = 4;
  g.strokeRect(LOGICAL_W * 0.5 - 245, 290, 490, 92);
  g.fillStyle = '#FFE4A3';
  g.font = '900 54px monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('<< 16. GECE', LOGICAL_W * 0.5 + (rnd() - 0.5) * 14, 338);
  g.restore();
}

function drawEp9PocketKeyAndNoteBadge(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number
) {
  g.save();
  g.translate(x, y);
  g.rotate(-0.18 + Math.sin(t * 2.5) * 0.04);
  // Torn yellowed notebook scrap sticking out of Avcı's coat lining
  drawPanelRect(g, -22, -34, 48, 62, '#D9C28A', 2.2, '#1A130C');
  g.strokeStyle = '#6A141D';
  g.lineWidth = 2;
  for (let ly = -18; ly <= 14; ly += 10) {
    g.beginPath();
    g.moveTo(-14, ly);
    g.lineTo(18, ly);
    g.stroke();
  }
  // Heavy forged dark iron key catching moonlight glint
  g.translate(22, 10);
  g.rotate(0.45);
  g.fillStyle = '#5D6674';
  g.strokeStyle = '#0A0D12';
  g.lineWidth = 2.6;
  g.beginPath();
  g.arc(0, 0, 15, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#1E2530';
  g.beginPath();
  g.arc(0, 0, 6, 0, Math.PI * 2);
  g.fill();
  drawPanelRect(g, 13, -4, 48, 8, '#6B7484', 2, '#0A0D12');
  drawPanelRect(g, 46, 4, 14, 13, '#6B7484', 2, '#0A0D12');
  g.restore();
}

function getEp9RampY(x: number): number {
  return lerp(1565, 1130, clamp((x - 120) / (960 - 120), 0, 1));
}

function drawEp9WireNettedBoulder(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number
) {
  g.save();
  g.translate(cx, cy);
  drawRealisticBoulder(g, 0, 0, rx, ry, seed, 0.04, '#293342');

  // Heavy braided steel wire-mesh sling ("tel file") cradling the giant boulder
  g.save();
  g.beginPath();
  g.ellipse(0, 0, rx * 0.96, ry * 0.95, 0, 0, Math.PI * 2);
  g.clip();

  // Back wire shadow & crisp metallic braided steel strands curving over boulder surface
  const strandCount = 6;
  for (let i = -strandCount; i <= strandCount; i++) {
    const u = i / strandCount;
    const xOff = u * rx * 0.88;
    // Diagonal set A
    g.strokeStyle = 'rgba(8, 12, 18, 0.85)';
    g.lineWidth = 5.5;
    g.beginPath();
    g.moveTo(xOff - rx * 0.45, -ry * 1.05);
    g.quadraticCurveTo(xOff + rx * 0.14, 0, xOff + rx * 0.45, ry * 1.05);
    g.stroke();
    g.strokeStyle = '#6A7689';
    g.lineWidth = 2.6;
    g.stroke();

    // Diagonal set B (diamond wire mesh weave)
    g.strokeStyle = 'rgba(8, 12, 18, 0.85)';
    g.lineWidth = 5.5;
    g.beginPath();
    g.moveTo(xOff + rx * 0.45, -ry * 1.05);
    g.quadraticCurveTo(xOff - rx * 0.14, 0, xOff - rx * 0.45, ry * 1.05);
    g.stroke();
    g.strokeStyle = '#7C899D';
    g.lineWidth = 2.6;
    g.stroke();
  }

  // Horizontal tension hoops wrapping around the wire mesh
  for (const hy of [-ry * 0.46, 0, ry * 0.46]) {
    g.strokeStyle = 'rgba(8, 12, 18, 0.88)';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(-rx, hy - 8);
    g.quadraticCurveTo(0, hy + 18, rx, hy - 8);
    g.stroke();
    g.strokeStyle = '#637082';
    g.lineWidth = 2.8;
    g.stroke();
  }
  g.restore();

  // Top converging wire-rope bridle strands gathered into a forged steel shackle above the boulder
  for (const bx of [-rx * 0.62, -rx * 0.24, rx * 0.24, rx * 0.62]) {
    g.strokeStyle = '#090D14';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(bx, -ry * 0.72);
    g.lineTo(0, -ry - 48);
    g.stroke();
    g.strokeStyle = '#738094';
    g.lineWidth = 3;
    g.stroke();
  }
  // Forged iron apex shackle & crimp collar
  g.fillStyle = '#4B5565';
  g.strokeStyle = '#07090E';
  g.lineWidth = 3.5;
  g.beginPath();
  g.arc(0, -ry - 52, 18, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  // Bottom wire net gather knot
  drawPanelRect(g, -22, ry * 0.9, 44, 20, '#3C4656', 3, '#07090E');
  g.restore();
}

function drawEp9PocketEvidenceMacro(
  g: CanvasRenderingContext2D,
  t: number,
  mode: 'collar_sweep' | 'hook' | 'coat_open' | 'rules_compare'
) {
  g.save();
  const tremX = Math.sin(t * 14) * 3.5;
  const tremY = Math.cos(t * 11) * 2.8;

  if (mode === 'rules_compare') {
    // Full dramatic macro comparison onto the exact Episode 4 "BEKÇİ KURALLARI" handwriting sheet!
    g.fillStyle = 'rgba(2,4,8,0.86)';
    g.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    // Worn coat fabric framing edges beneath the unfolded yellowed sheet
    drawPanelRect(g, -40, 260, 1160, 1280, '#222D20', 4, '#0B100A');
    // Unfolded stained yellow pocket notebook sheet matching Episode 4
    g.save();
    g.translate(540 + tremX * 0.4, 860 + tremY * 0.4);
    g.rotate(-0.025);
    g.shadowColor = 'rgba(0,0,0,0.9)';
    g.shadowBlur = 45;
    drawPanelRect(g, -420, -490, 840, 960, '#E9D6A5', 5, '#19140E');
    g.shadowColor = 'transparent';

    // Notebook crease fold line & blue ink ruling lines
    g.strokeStyle = 'rgba(60, 75, 115, 0.25)';
    g.lineWidth = 3;
    for (let ry = -335; ry < 430; ry += 56) {
      g.beginPath();
      g.moveTo(-385, ry);
      g.lineTo(385, ry);
      g.stroke();
    }
    g.strokeStyle = 'rgba(70, 50, 30, 0.35)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-415, -10);
    g.lineTo(415, -10);
    g.stroke();

    // Dried dark blood thumbprint smudge on bottom corner
    const stain = g.createRadialGradient(280, 320, 15, 280, 320, 130);
    stain.addColorStop(0, 'rgba(110, 12, 22, 0.56)');
    stain.addColorStop(1, 'rgba(110, 12, 22, 0)');
    g.fillStyle = stain;
    g.fillRect(140, 180, 280, 280);

    // Exact Episode 4 "BEKÇİ KURALLARI" title & rules in aged handwritten ink
    g.fillStyle = '#8C1C28';
    g.font = '900 48px Impact, "Arial Black", sans-serif';
    g.textAlign = 'center';
    g.fillText('BEKÇİ KURALLARI', 0, -415);

    const rules = [
      { n: '1.', t: 'Baca tütmeyen evden ışık gelirse YAKLAŞMA.', s: 'Duman yoksa uzak dur.' },
      { n: '2.', t: 'Gece kapıyı 3 kere çalana AÇMA.', s: '2 kere çalan olursa HEMEN AÇ.' },
      { n: '3.', t: 'Köpekler havlamayı aniden keserse...', s: 'BÜTÜN IŞIKLARI SÖNDÜR.' },
    ];
    rules.forEach((r, idx) => {
      const y = -285 + idx * 238;
      g.fillStyle = idx === 1 ? '#7B0A16' : '#1E1A16';
      g.font = 'italic 700 39px "Caveat", Georgia, serif';
      g.textAlign = 'left';
      g.fillText(`${r.n} ${r.t}`, -372, y, 744);
      g.fillStyle = '#3E332A';
      g.font = 'italic 600 31px "Caveat", Georgia, serif';
      g.fillText(r.s, -330, y + 60, 690);
    });
    g.restore();

    // Heavy iron key resting across the bottom-right of the open rules sheet
    g.save();
    g.translate(780, 1180);
    g.rotate(-0.55);
    g.shadowColor = 'rgba(0,0,0,0.85)';
    g.shadowBlur = 22;
    g.fillStyle = '#6B7484';
    g.strokeStyle = '#0B0D12';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(-115, 0, 52, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#C9B484';
    g.beginPath();
    g.arc(-115, 0, 22, 0, Math.PI * 2);
    g.fill();
    drawPanelRect(g, -66, -12, 220, 24, '#6F798A', 3.5, '#0B0D12');
    drawPanelRect(g, 102, 12, 46, 44, '#6F798A', 3.5, '#0B0D12');
    drawPanelRect(g, 118, 12, 14, 30, '#3C4450', 2, '#0B0D12');
    g.restore();

    // Flashlight beam sweeping warmly across the handwriting
    drawFlashlightCone(g, 920 + tremX * 2, 1450 + tremY * 2, 450, 740, 0.65, 0.42);
    g.restore();
    return;
  }

  // 'collar_sweep' / 'hook' / 'coat_open' macro: Detailed hunter winter coat lapels, stitching & inner chest pocket
  g.save();
  g.translate(tremX, tremY);

  // Outer left & right coat panels parted open
  drawPanelRect(g, -20, 320, 560, 1240, '#2E3B2B', 5, '#0B100A');
  drawPanelRect(g, 540, 320, 560, 1240, '#273424', 5, '#0B100A');

  // Heavy folded notched lapels & canvas stitching on both sides
  g.fillStyle = '#384735';
  g.strokeStyle = '#0B100A';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(40, 320);
  g.lineTo(295, 590);
  g.lineTo(185, 860);
  g.lineTo(-10, 740);
  g.closePath();
  g.fill();
  g.stroke();

  g.beginPath();
  g.moveTo(1040, 320);
  g.lineTo(790, 590);
  g.lineTo(895, 860);
  g.lineTo(1090, 740);
  g.closePath();
  g.fill();
  g.stroke();

  // Torn inner coat pocket gap in center
  g.fillStyle = '#141A13';
  g.strokeStyle = '#070907';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(260, 480);
  g.lineTo(840, 450);
  g.lineTo(880, 1340);
  g.lineTo(230, 1360);
  g.closePath();
  g.fill();
  g.stroke();

  // Bloodstains soaked along Avcı's right shoulder seam
  const bloodSeam = g.createRadialGradient(220, 540, 25, 220, 540, 240);
  bloodSeam.addColorStop(0, 'rgba(138, 10, 20, 0.88)');
  bloodSeam.addColorStop(0.6, 'rgba(84, 5, 12, 0.52)');
  bloodSeam.addColorStop(1, 'rgba(40, 2, 6, 0)');
  g.fillStyle = bloodSeam;
  g.fillRect(0, 300, 480, 520);

  // Stitched inner coat pocket welt across y=960
  drawPanelRect(g, 330, 955, 420, 360, '#1B2219', 4, '#080B07');
  g.strokeStyle = '#4B5947';
  g.setLineDash([12, 8]);
  g.lineWidth = 3;
  g.strokeRect(342, 968, 396, 334);
  g.setLineDash([]);

  // Folded yellowed notebook sheet protruding diagonally from the inner pocket
  g.save();
  g.translate(455, 815);
  g.rotate(-0.14);
  g.shadowColor = 'rgba(0,0,0,0.82)';
  g.shadowBlur = 24;
  drawPanelRect(g, -135, -165, 270, 320, '#E8D5A3', 4, '#1A140C');
  g.shadowColor = 'transparent';
  g.fillStyle = '#8C1C28';
  g.font = '900 28px Impact, sans-serif';
  g.textAlign = 'center';
  g.fillText('BEKÇİ KURALLARI', 0, -120);
  g.fillStyle = '#2A211B';
  g.font = 'italic 600 22px "Caveat", Georgia, serif';
  g.textAlign = 'left';
  g.fillText('1. Baca tütmeyen evden...', -112, -62);
  g.fillText('2. Gece kapıyı 3 kere...', -112, -14);
  g.fillText('3. Köpekler havlamayı...', -112, 34);
  g.restore();

  // Heavy forged antique iron key hanging half out of the pocket beside the page!
  g.save();
  g.translate(650, 865);
  g.rotate(0.24 + Math.sin(t * 2.2) * 0.03);
  g.shadowColor = 'rgba(0,0,0,0.88)';
  g.shadowBlur = 26;
  g.fillStyle = '#758094';
  g.strokeStyle = '#0A0D12';
  g.lineWidth = 4.5;
  g.beginPath();
  g.arc(0, -135, 58, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#151B14';
  g.beginPath();
  g.arc(0, -135, 24, 0, Math.PI * 2);
  g.fill();
  drawPanelRect(g, -14, -80, 28, 250, '#6B7588', 4, '#0A0D12');
  drawPanelRect(g, 14, 108, 56, 52, '#6B7588', 4, '#0A0D12');
  drawPanelRect(g, 36, 124, 18, 22, '#1B2219', 2, '#0A0D12');
  g.strokeStyle = 'rgba(235, 248, 255, 0.72)';
  g.lineWidth = 3.5;
  g.beginPath();
  g.arc(-8, -142, 46, Math.PI * 0.9, Math.PI * 1.65);
  g.moveTo(-7, -72);
  g.lineTo(-7, 155);
  g.stroke();
  g.restore();

  // Pocket flap covering bottom third of key & paper
  drawPanelRect(g, 315, 965, 450, 370, '#222D20', 4, '#070907');

  // Sweeping flashlight cone across collar & pocket evidence
  const sweepY = mode === 'collar_sweep' ? 680 + Math.sin(t * 1.8) * 160 : 835;
  drawFlashlightCone(g, 1020 + tremX * 1.5, 1320 + tremY * 1.5, 525, sweepY, 0.56, 0.86);
  g.restore();
  g.restore();
}

function drawEp9TimberRampAndChains(
  g: CanvasRenderingContext2D,
  t: number,
  opts: {
    footprints: boolean;
    chainsSway: number;
    breakAmt: number;
    collapseAmt: number;
    beamAngle: number;
    castChainWallShadows?: boolean;
  }
) {
  const { footprints, chainsSway, breakAmt, collapseAmt, castChainWallShadows = false } = opts;
  g.save();

  // Heavy ceiling-to-bridge suspension chains hooked onto iron eye-brackets along the timber ramp!
  const chainAnchorsX = [300, 480, 645, 820];
  chainAnchorsX.forEach((cx, idx) => {
    const anchorTopY = 148 + (idx % 2) * 32;
    const bridgeHookY = getEp9RampY(cx) + (collapseAmt > 0 ? Math.sin(t * 3 + idx) * 16 : breakAmt * 10);
    const sway = Math.sin(t * (2.6 + idx * 0.45) + idx) * (10 * chainsSway);
    const linkEndY = collapseAmt > 0 ? lerp(bridgeHookY, bridgeHookY - 120, clamp(collapseAmt, 0, 1)) : bridgeHookY;

    if (castChainWallShadows) {
      g.strokeStyle = 'rgba(2, 3, 7, 0.72)';
      g.lineWidth = 22;
      g.beginPath();
      g.moveTo(cx + 95, anchorTopY + 30);
      g.quadraticCurveTo(cx + 125 + sway * 1.4, (anchorTopY + linkEndY) * 0.5, cx + 160 + sway * 2.1, linkEndY + 120);
      g.stroke();
    }

    // Individual iron chain links connecting ceiling beam to ramp bracket (or dangling empty on collapse!)
    g.strokeStyle = '#3F281E';
    g.lineWidth = 9.5;
    const steps = Math.max(8, Math.floor((linkEndY - anchorTopY) / 56));
    for (let k = 0; k < steps; k++) {
      const u1 = k / steps;
      const ly = lerp(anchorTopY, linkEndY, u1);
      const lx = cx + Math.sin(u1 * Math.PI) * sway * (collapseAmt > 0 ? 1.8 : 0.65);
      g.beginPath();
      g.ellipse(lx, ly, 9.5, 21, (k % 2 === 0 ? 0.1 : -0.1) + sway * 0.004, 0, Math.PI * 2);
      g.stroke();
    }

    // Iron bracket eye bolted onto the stringer beam (or dangling open shackle after planks fall away)
    const hookX = cx + (collapseAmt > 0 ? sway * 1.15 : 0);
    g.fillStyle = '#4B5565';
    g.strokeStyle = '#07090D';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(hookX, linkEndY, 13, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  });

  // Twin continuous diagonal timber stringer beams resting solidly on left shelf (120,1565) & right ledge (960,1130)
  if (collapseAmt < 0.92) {
    const beamDrop = collapseAmt * 420;
    const beamAlpha = clamp(1 - collapseAmt * 1.15, 0, 1);
    g.save();
    g.globalAlpha = beamAlpha;
    for (const yOff of [-10, 18]) {
      g.strokeStyle = '#070504';
      g.lineWidth = 28;
      g.beginPath();
      g.moveTo(110, getEp9RampY(110) + yOff + beamDrop);
      g.lineTo(965, getEp9RampY(965) + yOff + beamDrop * 0.65);
      g.stroke();
      g.strokeStyle = '#2B1D14';
      g.lineWidth = 20;
      g.stroke();
    }
    g.restore();
  }

  // Heavy cross-planks forming the continuous solid wooden bridge deck (NO floating gaps!)
  const plankCount = 13;
  for (let i = 0; i < plankCount; i++) {
    const u = i / (plankCount - 1);
    const isMidCrack = i >= 5 && i <= 7;
    const dropOffset = isMidCrack ? breakAmt * 205 : collapseAmt * (420 + (i % 3) * 85);
    const tilt = isMidCrack ? breakAmt * (i === 5 ? 0.36 : -0.4) : collapseAmt * (i % 2 === 0 ? 0.45 : -0.45);
    const px = lerp(145, 920, u);
    const py = getEp9RampY(px) + dropOffset;
    const pw = lerp(360, 220, u);
    const ph = lerp(42, 26, u);

    if (collapseAmt > 0.85 && py > LOGICAL_H + 100) continue;

    g.save();
    g.translate(px, py);
    g.rotate(-0.46 + tilt);
    drawPanelRect(g, -pw * 0.5, -ph * 0.5, pw, ph, '#3D2A1E', 3.5, '#070504');
    // Iron bolt studs anchoring plank to stringers
    g.fillStyle = '#535D6E';
    g.fillRect(-pw * 0.36, -4, 7, 7);
    g.fillRect(pw * 0.32, -4, 7, 7);

    // Muddy BARE HUMAN FOOTPRINTS ascending up the wet wooden planks!
    if (footprints && i % 2 === 0) {
      g.fillStyle = 'rgba(18, 12, 8, 0.88)';
      g.beginPath();
      g.ellipse(i % 4 === 0 ? -34 : 32, -2, 11, 20, 0.15, 0, Math.PI * 2);
      g.fill();
      for (let toe = -2; toe <= 2; toe++) {
        g.beginPath();
        g.arc((i % 4 === 0 ? -34 : 32) + toe * 4.5, -24, 2.8, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }

  // Splinter debris tumbling downward when planks crack at 35.28s
  if (breakAmt > 0.05) {
    const rnd = mulberry32(419);
    for (let s = 0; s < 14; s++) {
      const sy = 1320 + breakAmt * (140 + rnd() * 360);
      const sx = 505 + (rnd() - 0.5) * 260;
      g.save();
      g.translate(sx, sy);
      g.rotate(rnd() * 6 + breakAmt * 4);
      drawPanelRect(g, -22, -6, 44, 12, '#4A3425', 2, '#060403');
      g.restore();
    }
  }

  g.restore();
}

function drawPitchBlackLivingShadow(
  g: CanvasRenderingContext2D,
  ex: number,
  ey: number,
  rot: number,
  stretchScale: number,
  alpha: number,
  t: number
) {
  g.save();
  g.globalAlpha = alpha;
  g.translate(ex, ey);
  g.rotate(rot);

  // Smoky pitch-black outer shadow shroud
  const aura = g.createRadialGradient(0, 0, 14, 0, 0, 210);
  aura.addColorStop(0, 'rgba(2, 3, 7, 0.94)');
  aura.addColorStop(0.55, 'rgba(5, 8, 16, 0.65)');
  aura.addColorStop(1, 'rgba(2, 3, 7, 0)');
  g.fillStyle = aura;
  g.fillRect(-210, -240, 420, 480);

  // Elongated streaming black shadow wisps stretching downward toward Kerem & Avcı
  for (let w = -2; w <= 2; w++) {
    const wave = Math.sin(t * 7 + w * 1.4) * 14;
    g.fillStyle = 'rgba(2, 3, 6, 0.92)';
    g.beginPath();
    g.moveTo(w * 16 - 10, -85 * stretchScale);
    g.quadraticCurveTo(w * 32 + wave, 15 * stretchScale, w * 46 + wave * 1.4, 165 * stretchScale);
    g.quadraticCurveTo(w * 20, 75 * stretchScale, w * 12 + 12, -65 * stretchScale);
    g.closePath();
    g.fill();
  }

  // Long pitch-black stretched shadow arms & jagged shadow claws wrapping chains & reaching down
  g.strokeStyle = '#020306';
  g.lineWidth = 17;
  g.lineCap = 'round';
  for (const dir of [-1, 1]) {
    const reachWave = Math.sin(t * 6.5 + dir) * 10;
    g.beginPath();
    g.moveTo(dir * 16, -42);
    g.lineTo(dir * 86 + reachWave, 46 * stretchScale);
    g.lineTo(dir * 54, 162 * stretchScale);
    g.stroke();
    // Subtle cold rim along outer shadow arm edge so silhouette reads cleanly against dark background
    g.strokeStyle = 'rgba(42, 62, 92, 0.42)';
    g.lineWidth = 2.5;
    g.stroke();
    g.strokeStyle = '#020306';
    g.lineWidth = 5;
    for (let c = -1; c <= 1; c++) {
      g.beginPath();
      g.moveTo(dir * 54, 162 * stretchScale);
      g.lineTo(dir * 54 + c * 14, 196 * stretchScale);
      g.stroke();
    }
    g.lineWidth = 17;
  }

  // Pitch-black elongated shadow torso
  g.fillStyle = '#020307';
  g.strokeStyle = 'rgba(35, 52, 82, 0.48)';
  g.lineWidth = 2.6;
  g.beginPath();
  g.ellipse(0, 12, 30, 84 * stretchScale, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Tilted dark shadow head with eerie faint icy eye slits only
  g.save();
  g.translate(0, -76 * stretchScale);
  g.rotate(-0.14);
  g.fillStyle = '#020307';
  g.beginPath();
  g.ellipse(0, 0, 26, 38, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = 'rgba(150, 190, 255, 0.44)';
  g.beginPath();
  g.ellipse(-9, -4, 6, 2.5, 0.18, 0, Math.PI * 2);
  g.ellipse(9, -4, 6, 2.5, -0.18, 0, Math.PI * 2);
  g.fill();
  g.restore();

  g.restore();
}

function drawEp9ShadowEntityAndChainCombat(
  g: CanvasRenderingContext2D,
  t: number,
  mode: 'ceiling_stretch' | 'lunge' | 'strike' | 'whip',
  p: number
) {
  g.save();

  if (mode === 'ceiling_stretch') {
    // Pitch-black living shadow stretching downward from ceiling beams (y=145 -> 620)
    const stretch = lerp(0.55, 1.35, easeOutCubic(p));
    const ex = 665 + Math.sin(t * 4.5) * 8;
    const ey = lerp(240, 480, easeOutCubic(p));
    drawPitchBlackLivingShadow(g, ex, ey, 0.08, stretch, 0.94, t);
    g.restore();
    return;
  }

  if (mode === 'lunge') {
    const jump = easeOutCubic(clamp(p, 0, 1));
    const ex = lerp(740, 655, jump);
    const ey = lerp(420, 775, jump);
    const rot = lerp(-0.22, 0.16, jump);
    drawPitchBlackLivingShadow(g, ex, ey, rot, lerp(1.25, 1.05, jump), 0.96, t);
    g.restore();
    return;
  }

  if (mode === 'strike') {
    // Taut heavy rusted chain running from ceiling anchor (645, 148) through axe strike zone (645, 965) down to ramp
    g.strokeStyle = p > 0.1 ? '#7D8798' : '#4E372A';
    g.lineWidth = 13;
    g.beginPath();
    g.moveTo(645, 148);
    g.lineTo(645, p > 0.1 ? 945 : getEp9RampY(645));
    g.stroke();

    const ex = 675 + Math.sin(t * 18) * 6;
    const ey = 745;
    drawPitchBlackLivingShadow(g, ex, ey, 0.14, 1.08, 0.95, t);
    g.restore();
    return;
  }

  // 'whip': Realistic pendulum recoil on upper severed chain stump + gravity drop of severed lower chain & black shadow TOGETHER!
  const gravP = clamp(p, 0, 1);
  // 1. Upper severed chain stump swinging like a damped pendulum from ceiling anchor (645, 148)
  const stumpAng = 0.65 * Math.exp(-1.9 * gravP) * Math.cos(gravP * 11.5);
  const stumpLen = 295;
  const sx2 = 645 + Math.sin(stumpAng) * stumpLen;
  const sy2 = 148 + Math.cos(stumpAng) * stumpLen;
  g.strokeStyle = '#533A2C';
  g.lineWidth = 11;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(645, 148);
  g.quadraticCurveTo(645 + Math.sin(stumpAng * 0.6) * stumpLen * 0.55, 148 + stumpLen * 0.52, sx2, sy2);
  g.stroke();

  // 2. Lower severed heavy chain & entangled pitch-black shadow plummeting TOGETHER under gravity!
  const ex = lerp(665, 290, easeOutCubic(gravP));
  const ey = 745 + 160 * gravP + 960 * gravP * gravP;
  const rot = lerp(0.18, -2.35, gravP);
  const alpha = clamp(1 - Math.max(0, gravP - 0.55) * 1.9, 0, 1);

  // Whipping severed chain attached to the falling shadow creature
  const whipTailX = ex + Math.cos(rot - 1.2) * 260;
  const whipTailY = ey + Math.sin(rot - 1.2) * 260 - 140 * (1 - gravP);
  g.strokeStyle = '#6A7485';
  g.lineWidth = 13;
  for (let k = 0; k < 10; k++) {
    const u = k / 9;
    const cx = lerp(whipTailX, ex + 10, u) + Math.sin(u * Math.PI) * 48 * Math.sin(gravP * 8);
    const cy = lerp(whipTailY, ey - 10, u);
    g.beginPath();
    g.ellipse(cx, cy, 10, 20, rot + u * 0.5, 0, Math.PI * 2);
    g.stroke();
  }

  drawPitchBlackLivingShadow(g, ex, ey, rot, 1.04, alpha, t);
  g.restore();
}

function drawEp9StrikeSparks(g: CanvasRenderingContext2D, sx: number, sy: number, burstProg: number) {
  g.save();
  const rnd = mulberry32(991);
  const fade = clamp(1 - burstProg * 1.1, 0, 1);
  if (fade <= 0) {
    g.restore();
    return;
  }
  const flash = g.createRadialGradient(sx, sy, 4, sx, sy, 145 * (0.4 + fade * 0.6));
  flash.addColorStop(0, `rgba(255,250,210,${(0.95 * fade).toFixed(2)})`);
  flash.addColorStop(0.45, `rgba(255,155,45,${(0.65 * fade).toFixed(2)})`);
  flash.addColorStop(1, 'rgba(255,80,10,0)');
  g.fillStyle = flash;
  g.beginPath();
  g.arc(sx, sy, 150, 0, Math.PI * 2);
  g.fill();

  for (let i = 0; i < 24; i++) {
    const a = rnd() * Math.PI * 2;
    const spd = 120 + rnd() * 280;
    const px = sx + Math.cos(a) * spd * burstProg;
    const py = sy + Math.sin(a) * spd * burstProg + burstProg * burstProg * 210;
    g.strokeStyle = i % 2 === 0 ? `rgba(255,240,175,${fade.toFixed(2)})` : `rgba(255,135,35,${fade.toFixed(2)})`;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px - Math.cos(a) * 26, py - Math.sin(a) * 26);
    g.stroke();
  }
  g.restore();
}

function drawEp9RampCollapseDebris(g: CanvasRenderingContext2D, t: number, collapseAmt: number) {
  g.save();
  // Clip cleanly inside the back-right pit mouth (x=665..1075, y=420..1274) so broken planks fall into the chasm while ONLY bare empty chains remain swaying!
  g.beginPath();
  g.rect(665, 360, 415, 914);
  g.clip();

  // Bare empty rusted iron chains dangling & swaying freely from ceiling above the pit after planks snap off
  [735, 835, 930, 1015].forEach((cx, idx) => {
    const sway = Math.sin(t * (3.1 + idx * 0.5) + idx) * 24;
    g.strokeStyle = '#4B3224';
    g.lineWidth = 9;
    const links = 11 + (idx % 2) * 2;
    for (let k = 0; k < links; k++) {
      const u = k / links;
      const ly = 420 + k * 66;
      const lx = cx + u * sway;
      g.beginPath();
      g.ellipse(lx, ly, 9, 20, (k % 2 === 0 ? 0.12 : -0.12) + sway * 0.004, 0, Math.PI * 2);
      g.stroke();
    }
    // Empty open iron hook shackle at chain tip (wooden planks are gone!)
    const tipX = cx + sway;
    const tipY = 420 + links * 66;
    g.strokeStyle = '#5D6778';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(tipX, tipY + 10, 12, 0.2, Math.PI * 1.65);
    g.stroke();
  });

  // Broken wooden planks snapping & tumbling downward into the dark chasm
  if (collapseAmt < 0.98) {
    const alpha = clamp(1 - collapseAmt * 0.95, 0, 1);
    g.globalAlpha = alpha;
    for (let i = 0; i < 7; i++) {
      const y = 930 + i * 42 + collapseAmt * (340 + i * 55);
      const x = 710 + i * 42 + Math.sin(t * 8 + i) * 12;
      g.save();
      g.translate(x, y);
      g.rotate(0.32 + collapseAmt * (i % 2 === 0 ? 1.25 : -1.25));
      drawPanelRect(g, -92, -14, 184, 28, '#38261A', 3, '#070504');
      g.restore();
    }
  }

  g.restore();
}

function drawEp9WinchRoomMachinery(
  g: CanvasRenderingContext2D,
  t: number,
  opts: {
    showHatch: boolean;
    showWinch: boolean;
    leverPulled: number;
    ladderLit: number;
  }
) {
  const { showHatch, showWinch, leverPulled, ladderLit } = opts;
  g.save();

  if (showHatch) {
    // Iron ladder bolted against left stone wall ascending to heavy sliding iron hatch in vaulted ceiling
    const ladCol = ladderLit > 0.5 ? '#556070' : '#313946';
    drawPanelRect(g, 195, 310, 12, 1140, ladCol, 3, '#06080D');
    drawPanelRect(g, 305, 310, 12, 1140, ladCol, 3, '#06080D');
    for (let ry = 350; ry <= 1410; ry += 68) {
      drawPanelRect(g, 204, ry, 102, 10, ladCol, 2.5, '#06080D');
    }
    // Overhead heavy sliding iron hatch door + frosty snow blowing thinly through the seam!
    drawPanelRect(g, 130, 240, 285, 76, '#38414F', 5, '#07090E');
    drawPanelRect(g, 148, 256, 248, 44, '#465162', 3, '#07090E');
    g.fillStyle = 'rgba(210, 235, 255, 0.62)';
    g.fillRect(142, 312, 260, 8);
    const frostMist = g.createLinearGradient(0, 312, 0, 560);
    frostMist.addColorStop(0, 'rgba(190, 226, 255, 0.36)');
    frostMist.addColorStop(1, 'rgba(190, 226, 255, 0)');
    g.fillStyle = frostMist;
    g.fillRect(120, 312, 310, 250);
  }

  if (showWinch) {
    // Heavy cast-iron gantry & toothed gear drum suspended over right pit mouth (wx=855, wy=455)
    const wx = 855;
    const wy = 455;
    // Heavy ceiling girder beams supporting winch
    drawPanelRect(g, wx - 165, wy - 200, 330, 36, '#232833', 4, '#05070B');
    drawPanelRect(g, wx - 130, wy - 168, 28, 155, '#333B4A', 4, '#05070B');
    drawPanelRect(g, wx + 102, wy - 168, 28, 155, '#333B4A', 4, '#05070B');
    drawPanelRect(g, wx - 150, wy - 22, 300, 32, '#2B323E', 4, '#05070B');

    // Toothed iron ratchet gear wheel & coiled steel drum
    g.fillStyle = '#384150';
    g.strokeStyle = '#06080D';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(wx, wy - 92, 82, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // Gear teeth around rim
    for (let gIdx = 0; gIdx < 14; gIdx++) {
      const a = (gIdx / 14) * Math.PI * 2;
      drawPanelRect(
        g,
        wx + Math.cos(a) * 80 - 7,
        wy - 92 + Math.sin(a) * 80 - 7,
        14,
        14,
        '#465063',
        2.5,
        '#06080D'
      );
    }
    // Coiled steel drum core
    g.fillStyle = '#4B3224';
    g.beginPath();
    g.arc(wx, wy - 92, 48, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#252B36';
    g.beginPath();
    g.arc(wx, wy - 92, 20, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // Thick coiled taut chain dropping from winch down to GIANT wire-netted boulder!
    const sway = Math.sin(t * 1.4) * 5;
    g.strokeStyle = '#4E3829';
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(wx, wy - 30);
    g.lineTo(wx + sway, wy + 295);
    g.stroke();

    // COLOSSAL limestone counterweight boulder inside criss-cross braided wire mesh ("tel file")!
    drawEp9WireNettedBoulder(g, wx + sway, wy + 485, 166, 144, 887);

    // FLOOR-MOUNTED WINCH BRAKE RELEASE LEVER bolted solidly onto stone floor (x=605, y=1480)!
    const lx = 605;
    const ly = 1480;
    // Steel mechanical linkage rod rising from floor lever pedestal up to overhead winch brake pawl
    g.strokeStyle = '#07090D';
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(lx + 18, ly - 55);
    g.lineTo(wx - 115, wy - 55);
    g.stroke();
    g.strokeStyle = '#5C677A';
    g.lineWidth = 6;
    g.stroke();

    // Heavy cast-iron pedestal bolted into stone floor with 4 rivets + notched sector plate
    g.fillStyle = 'rgba(2,4,8,0.68)';
    g.beginPath();
    g.ellipse(lx, ly + 8, 86, 18, 0, 0, Math.PI * 2);
    g.fill();
    drawPanelRect(g, lx - 66, ly - 24, 132, 30, '#2C3340', 4, '#06080D');
    for (const bx of [lx - 50, lx - 22, lx + 22, lx + 50]) {
      g.fillStyle = '#6D778A';
      g.fillRect(bx - 4, ly - 18, 8, 10);
    }
    // Notched brake quadrant arc on stone floor
    g.fillStyle = '#363F4E';
    g.strokeStyle = '#06080D';
    g.lineWidth = 3.5;
    g.beginPath();
    g.arc(lx, ly - 22, 68, Math.PI, Math.PI * 2);
    g.closePath();
    g.fill();
    g.stroke();

    // Heavy red-rusted iron floor lever arm & knurled handle
    g.save();
    g.translate(lx, ly - 26);
    g.rotate(lerp(-0.42, 0.44, leverPulled));
    drawPanelRect(g, -11, -185, 22, 190, '#6B2F27', 3.5, '#070504');
    g.fillStyle = '#9E2B25';
    g.strokeStyle = '#070504';
    g.lineWidth = 3.5;
    g.beginPath();
    g.arc(0, -188, 22, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
  }

  g.restore();
}

function drawEp9AbyssClimbAndAhmet(
  g: CanvasRenderingContext2D,
  t: number,
  _shotId: string,
  opts: {
    yShift: number;
    showAhmet: boolean;
    voiceWaves?: boolean;
    isTalking?: boolean;
    talkAmp?: number;
    mouthEnabled?: boolean;
    handsCount: number;
    rimGrabAmt?: number;
  }
) {
  const {
    yShift,
    voiceWaves = false,
    handsCount,
    rimGrabAmt = 0,
  } = opts;
  g.save();

  // Freezing mist plumes billowing upward out of the deep pit
  for (let m = 0; m < 6; m++) {
    const mp = (t * 0.45 + m * 0.17) % 1;
    const mx = 280 + m * 105 + Math.sin(t * 2.5 + m) * 28;
    const my = 1520 - mp * 780 + yShift;
    const mg = g.createRadialGradient(mx, my, 12, mx, my, 150);
    mg.addColorStop(0, `rgba(185, 224, 255, ${(0.24 * Math.sin(mp * Math.PI)).toFixed(2)})`);
    mg.addColorStop(1, 'rgba(185, 224, 255, 0)');
    g.fillStyle = mg;
    g.fillRect(mx - 160, my - 160, 320, 320);
  }

  // Violently thrashing vertical chains plunging down into the pitch-black abyss
  [360, 540, 720].forEach((cx, idx) => {
    const thrash = Math.sin(t * (11 + idx * 2.5) + idx) * 26;
    g.strokeStyle = '#533A2C';
    g.lineWidth = 11;
    for (let k = 0; k < 16; k++) {
      const ly = 360 + yShift + k * 84;
      const lx = cx + Math.sin(k * 0.65 + t * 12) * thrash * 0.45;
      g.beginPath();
      g.ellipse(lx, ly, 11, 26, Math.sin(t * 9 + k) * 0.25, 0, Math.PI * 2);
      g.stroke();
    }
  });

  // Dark smoky elongated shadow silhouettes climbing rapidly up the thrashing pit chains (NO pale/blue cartoons!)
  for (let h = 0; h < handsCount; h++) {
    const climb = (t * 0.36 + h * 0.21) % 1;
    const hx = 360 + (h % 3) * 180 + Math.sin(t * 8 + h) * 16;
    const hy = 1560 - climb * 720 + yShift;

    // Dark smoky shadow aura & elongated torso crawling up the chain
    const sAura = g.createRadialGradient(hx, hy + 25, 8, hx, hy + 25, 92);
    sAura.addColorStop(0, 'rgba(2, 3, 7, 0.92)');
    sAura.addColorStop(1, 'rgba(2, 3, 7, 0)');
    g.fillStyle = sAura;
    g.fillRect(hx - 95, hy - 70, 190, 210);

    g.fillStyle = '#020307';
    g.strokeStyle = 'rgba(32, 48, 76, 0.45)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.ellipse(hx, hy + 22, 24, 58, Math.sin(t * 6 + h) * 0.12, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // Elongated black shadow arms gripping the chain above
    g.strokeStyle = '#020307';
    g.lineWidth = 12;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(hx - 14, hy - 14);
    g.lineTo(hx - 28, hy - 54);
    g.lineTo(hx - 4, hy - 86);
    g.moveTo(hx + 14, hy - 10);
    g.lineTo(hx + 28, hy - 46);
    g.lineTo(hx + 6, hy - 76);
    g.stroke();
  }

  // UNSEEN Ahmet's voice echoing UPWARD from deep bottomless darkness (Ahmet NEVER appears visually!)
  if (voiceWaves) {
    for (let r = 0; r < 4; r++) {
      const rp = (t * 1.55 + r * 0.25) % 1;
      g.strokeStyle = `rgba(218, 28, 48, ${((1 - rp) * 0.52).toFixed(2)})`;
      g.lineWidth = 5.5 * (1 - rp) + 2;
      g.beginPath();
      g.ellipse(540, 1340 - rp * 420 + yShift, 110 + rp * 340, 68 + rp * 190, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }

  // Dark smoky clawed shadow silhouettes reaching & latching onto the stone platform lip at b9_s37!
  if (rimGrabAmt > 0.05) {
    const lipY = lerp(520, 390, rimGrabAmt);
    for (const gx of [330, 540, 745]) {
      // Dark shadow silhouette torso rising just beneath the rim
      g.fillStyle = '#020307';
      g.strokeStyle = 'rgba(38, 56, 86, 0.5)';
      g.lineWidth = 2.8;
      g.beginPath();
      g.ellipse(gx, lipY + 52, 42, 65, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      for (let f = -2; f <= 2; f++) {
        g.beginPath();
        g.roundRect(gx + f * 15 - 5, lipY - 28, 10, 46, 5);
        g.fill();
        g.stroke();
      }
    }
  }

  g.restore();
}

function drawEp9FinalChoiceDilemma(
  g: CanvasRenderingContext2D,
  t: number,
  aFocus: boolean,
  bFocus: boolean
) {
  g.save();
  // Frame cleanly inside y=240..1020 so SEN SEÇ A/B cards stay crisp below!
  // Left: Iron ladder leading up to snowy surface hatch + wounded Avcı grounded on solid stone terrace
  const ladCol = aFocus ? '#7A8CA6' : '#3C4656';
  drawPanelRect(g, 118, 310, 10, 635, ladCol, 2.5, '#05070B');
  drawPanelRect(g, 198, 310, 10, 635, ladCol, 2.5, '#05070B');
  for (let ry = 355; ry <= 915; ry += 58) {
    drawPanelRect(g, 126, ry, 74, 8, ladCol, 2, '#05070B');
  }
  drawPanelRect(g, 85, 250, 170, 52, '#3D4858', 4, '#05070B');
  if (aFocus) {
    const goldAura = g.createRadialGradient(250, 760, 20, 250, 760, 260);
    goldAura.addColorStop(0, 'rgba(242,193,78,0.28)');
    goldAura.addColorStop(1, 'rgba(242,193,78,0)');
    g.fillStyle = goldAura;
    g.fillRect(20, 460, 460, 540);
  }

  // Right: Overhead geared winch gantry + GIANT wire-netted ("tel file") counterweight boulder over pit
  const wx = 920;
  const wy = 510;
  drawPanelRect(g, wx - 105, wy - 135, 210, 24, '#242A36', 3.5, '#05070B');
  drawPanelRect(g, wx - 80, wy - 115, 18, 100, '#363E4D', 3, '#05070B');
  drawPanelRect(g, wx + 62, wy - 115, 18, 100, '#363E4D', 3, '#05070B');
  drawPanelRect(g, wx - 92, wy - 18, 184, 24, '#2A303B', 3.5, '#05070B');
  g.fillStyle = '#4B3224';
  g.strokeStyle = '#070504';
  g.lineWidth = 3.5;
  g.beginPath();
  g.arc(wx, wy - 64, 46, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  g.strokeStyle = '#4E3829';
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(wx, wy - 18);
  g.lineTo(wx, wy + 165);
  g.stroke();

  drawEp9WireNettedBoulder(g, wx, wy + 270, 108, 94, 887);

  // FLOOR-BOLTED WINCH LEVER standing squarely on the solid stone terrace (x=715, y=946)!
  const lx = 715;
  const ly = 946;
  g.strokeStyle = '#07090D';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(lx + 10, ly - 32);
  g.lineTo(wx - 70, wy - 45);
  g.stroke();
  g.strokeStyle = '#5C677A';
  g.lineWidth = 4.5;
  g.stroke();

  drawPanelRect(g, lx - 42, ly - 16, 84, 20, '#2C3340', 3, '#06080D');
  g.save();
  g.translate(lx, ly - 18);
  g.rotate(-0.4);
  drawPanelRect(g, -7, -125, 14, 130, bFocus ? '#B8342A' : '#6B2F27', 3, '#070504');
  g.fillStyle = bFocus ? '#FF4757' : '#9E2B25';
  g.beginPath();
  g.arc(0, -128, 15, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.restore();

  if (bFocus) {
    const redAura = g.createRadialGradient(840, 780, 20, 840, 780, 260);
    redAura.addColorStop(0, 'rgba(255,56,75,0.28)');
    redAura.addColorStop(1, 'rgba(255,56,75,0)');
    g.fillStyle = redAura;
    g.fillRect(580, 480, 500, 520);
  }

  // Dark smoky shadow silhouettes gripping the stone pit rim on far right (x=860..975, y=942)
  for (const gx of [868, 945]) {
    g.fillStyle = '#020307';
    g.strokeStyle = 'rgba(38, 56, 86, 0.5)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.ellipse(gx, 972, 26, 34, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    for (let f = -1; f <= 1; f++) {
      g.beginPath();
      g.roundRect(gx + f * 12, 932 + Math.sin(t * 10 + gx) * 4, 8, 32, 4);
      g.fill();
      g.stroke();
    }
  }

  // Left Seated Wounded Avcı grounded firmly on solid stone floor with open inner pocket key & note visible!
  drawSeatedWoundedAvci(g, {
    x: 270,
    y: 954,
    t,
    flip: true,
    darkSilhouette: false,
    shoveArmAmt: 0.55,
    isTalking: false,
    talkAmp: 0,
    mouthEnabled: false,
    openPocket: true,
  });

  // Center Kerem grounded cleanly on stone terrace torn between A (left) and B (right)
  const sw = Math.sin(t * 1.65);
  const aimLeft = aFocus || (!bFocus && sw < 0);
  const cOpts = {
    x: 535,
    y: 958,
    t,
    face: aimLeft ? -0.72 : 0.72,
    pose: 'hold_flashlight' as const,
    emotion: 'terrified' as const,
    customScale: 0.74,
    drawHeldAxe: true,
    drawHeldFlashlight: true,
    flashlightAngle: aimLeft ? -2.68 : -0.45,
    flashlightLit: true,
  };
  const beam = getFlashlightBeamFromChar(KEREM_BROWN_JACKET, { ...cOpts, beamDist: 380 });
  drawFlashlightCone(g, beam.sx, beam.sy, beam.tx, beam.ty, 0.44, 0.88);
  drawChar(g, KEREM_BROWN_JACKET, cOpts);

  g.restore();
}
