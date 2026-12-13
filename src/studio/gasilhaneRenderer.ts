import {
  GASILHANE_CHARS,
  GASILHANE_H,
  GASILHANE_PAL,
  GASILHANE_SUBTITLE_CUES,
  GASILHANE_W,
  type GasilhaneCharConfig,
  type GasilhaneShotDef,
  type GasilhaneSubtitleCue,
} from './gasilhaneData';

export interface GasilhaneRenderOptions {
  subtitlesEnabled: boolean;
  mouthEnabled: boolean;
  speechEnv: Float32Array | null;
}

function clamp(v: number, lo: number, hi: number): number {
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

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let grainCanvas: HTMLCanvasElement | null = null;
let vignetteCanvas: HTMLCanvasElement | null = null;

function getGrain(): HTMLCanvasElement {
  if (grainCanvas) return grainCanvas;
  const c = document.createElement('canvas');
  c.width = 360;
  c.height = 360;
  const g = c.getContext('2d')!;
  const rnd = mulberry32(9117);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(3,5,10,0.07)' : 'rgba(180,210,230,0.025)';
    g.fillRect(rnd() * 360, rnd() * 360, 2, 2);
  }
  grainCanvas = c;
  return c;
}

function getVignette(): HTMLCanvasElement {
  if (vignetteCanvas) return vignetteCanvas;
  const c = document.createElement('canvas');
  c.width = GASILHANE_W;
  c.height = GASILHANE_H;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(
    GASILHANE_W * 0.5,
    GASILHANE_H * 0.45,
    240,
    GASILHANE_W * 0.5,
    GASILHANE_H * 0.5,
    1140
  );
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.62, 'rgba(3,5,10,0.36)');
  grad.addColorStop(1, 'rgba(2,3,7,0.84)');
  g.fillStyle = grad;
  g.fillRect(0, 0, GASILHANE_W, GASILHANE_H);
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
  lw = 2.6,
  stroke = 'rgba(8,10,16,0.92)'
) {
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  g.strokeStyle = stroke;
  g.lineWidth = lw;
  g.lineJoin = 'round';
  g.strokeRect(x, y, w, h);
}

function inRanges(t: number, ranges?: Array<[number, number]>): boolean {
  if (!ranges) return false;
  for (const [s, e] of ranges) {
    if (t >= s && t <= e) return true;
  }
  return false;
}

function getTalkAmp(
  t: number,
  shot: GasilhaneShotDef,
  opts: GasilhaneRenderOptions
): { active: boolean; amp: number } {
  if (!opts.mouthEnabled || shot.speaker === 'none' || shot.speaker === 'anlatici') {
    return { active: false, amp: 0 };
  }
  if (shot.talkRanges && shot.talkRanges.length > 0 && !inRanges(t, shot.talkRanges)) {
    return { active: false, amp: 0 };
  }
  let env = 0.72;
  if (opts.speechEnv && opts.speechEnv.length > 0) {
    const idx = clamp(Math.floor(t * 100), 0, opts.speechEnv.length - 1);
    const raw = opts.speechEnv[idx];
    env = clamp(raw * 2.4, 0.28, 1.0);
  } else {
    env = Math.sin(t * 7.2) > -0.75 ? 0.85 : 0.14;
  }
  const syll = 0.56 + 0.44 * Math.sin(t * 25.0 + Math.sin(t * 8.5) * 1.4);
  return { active: true, amp: clamp(env * syll, 0, 1) };
}

function activeKnockAge(t: number, shot: GasilhaneShotDef): number {
  const list = shot.knockList;
  if (!list) return -1;
  let best = -1;
  for (const kt of list) {
    if (t >= kt && t - kt < 0.44) best = t - kt;
  }
  return best;
}

// ---------------------------------------------------------------------------
// 1. TOROS YAYLASI STYLE CHARACTER RIG (EMRE, SALİH BEY, KOPYA, ANNE, SİLUET)
// ---------------------------------------------------------------------------
type Emotion = 'neutral' | 'tired' | 'worried' | 'shocked' | 'terrified' | 'stern' | 'smirk';
type ArmPose =
  | 'idle'
  | 'hold_flashlight'
  | 'hold_key'
  | 'tespih'
  | 'warn'
  | 'reach_shroud'
  | 'valve_two_hands'
  | 'pound_door';

function getArmJoints(
  pose: ArmPose,
  side: 'L' | 'R',
  t: number,
  valveGrip?: { lx: number; ly: number; rx: number; ry: number }
) {
  const dir = side === 'L' ? -1 : 1;
  const sx = dir * 56;
  const sy = -376;
  let ex = dir * 82;
  let ey = -286;
  let hx = dir * 78;
  let hy = -198;

  if (pose === 'hold_flashlight') {
    if (side === 'R') {
      ex = 104;
      ey = -322;
      hx = 148;
      hy = -356;
    } else {
      ex = -82;
      ey = -290;
      hx = -72;
      hy = -205;
    }
  } else if (pose === 'hold_key') {
    if (side === 'R') {
      ex = 104;
      ey = -320;
      hx = 148;
      hy = -330;
    } else {
      ex = -82;
      ey = -290;
      hx = -72;
      hy = -205;
    }
  } else if (pose === 'tespih') {
    if (side === 'R') {
      const click = Math.sin(t * 4.4) * 7;
      ex = 96;
      ey = -298;
      hx = 58 + click * 0.4;
      hy = -274 + click;
    } else {
      ex = -84;
      ey = -292;
      hx = -66;
      hy = -214;
    }
  } else if (pose === 'warn') {
    if (side === 'R') {
      ex = 106;
      ey = -348;
      hx = 146;
      hy = -428 + Math.sin(t * 7.5) * 9;
    } else {
      const click = Math.sin(t * 4.4) * 6;
      ex = -94;
      ey = -304;
      hx = -52;
      hy = -280 + click;
    }
  } else if (pose === 'reach_shroud') {
    if (side === 'R') {
      const trem = Math.sin(t * 32) * 2.5;
      ex = 110 + trem;
      ey = -335;
      hx = 178 + trem;
      hy = -342 + Math.cos(t * 27) * 2.2;
    } else {
      ex = -44;
      ey = -312;
      hx = 48;
      hy = -324;
    }
  } else if (pose === 'valve_two_hands') {
    if (valveGrip) {
      hx = side === 'L' ? valveGrip.lx : valveGrip.rx;
      hy = side === 'L' ? valveGrip.ly : valveGrip.ry;
      ex = side === 'L' ? -6 : 108;
      ey = side === 'L' ? -316 : -328;
    } else {
      ex = 96;
      ey = -335;
      hx = 132;
      hy = side === 'L' ? -415 : -355;
    }
  } else if (pose === 'pound_door') {
    if (side === 'R') {
      const hit = Math.sin(t * 14) * 26;
      ex = 102;
      ey = -345;
      hx = 148 + hit;
      hy = -418 + hit * 0.3;
    }
  }
  return { sx, sy, ex, ey, hx, hy };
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
  drawPanelRect(g, -22, -9, 44, 18, '#282E38', 2.4, '#07090D');
  drawPanelRect(g, 18, -13, 16, 26, '#3C4554', 2.4, '#07090D');
  g.fillStyle = lit ? '#D9EEFF' : '#3E4858';
  g.beginPath();
  g.ellipse(34, 0, 4, 10, 0, 0, Math.PI * 2);
  g.fill();
  if (lit) {
    const lensGlow = g.createRadialGradient(35, 0, 2, 35, 0, 28);
    lensGlow.addColorStop(0, 'rgba(220,242,255,0.78)');
    lensGlow.addColorStop(1, 'rgba(150,205,245,0)');
    g.fillStyle = lensGlow;
    g.beginPath();
    g.arc(35, 0, 28, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawFlashlightCone(
  g: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  spread = 0.42,
  alpha = 0.62
) {
  const dx = tx - sx;
  const dy = ty - sy;
  const dist = Math.max(160, Math.hypot(dx, dy));
  const ang = Math.atan2(dy, dx);
  const halfW = Math.tan(spread * 0.5) * dist;
  const innerHalfW = Math.tan(spread * 0.22) * dist;

  g.save();
  g.translate(sx, sy);
  g.rotate(ang);

  const grad = g.createLinearGradient(0, 0, dist, 0);
  grad.addColorStop(0, `rgba(210,236,255,${(alpha * 0.68).toFixed(2)})`);
  grad.addColorStop(0.55, `rgba(165,212,245,${(alpha * 0.3).toFixed(2)})`);
  grad.addColorStop(1, 'rgba(130,185,230,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, -7);
  g.lineTo(dist, -halfW);
  g.lineTo(dist, halfW);
  g.lineTo(0, 7);
  g.closePath();
  g.fill();

  const core = g.createLinearGradient(0, 0, dist * 0.92, 0);
  core.addColorStop(0, `rgba(240,250,255,${(alpha * 0.52).toFixed(2)})`);
  core.addColorStop(0.6, `rgba(205,232,250,${(alpha * 0.22).toFixed(2)})`);
  core.addColorStop(1, 'rgba(180,220,245,0)');
  g.fillStyle = core;
  g.beginPath();
  g.moveTo(0, -4);
  g.lineTo(dist * 0.92, -innerHalfW);
  g.lineTo(dist * 0.92, innerHalfW);
  g.lineTo(0, 4);
  g.closePath();
  g.fill();

  g.globalCompositeOperation = 'screen';
  const spotR = Math.max(110, halfW * 0.92);
  const spot = g.createRadialGradient(dist * 0.88, 0, 8, dist * 0.88, 0, spotR);
  spot.addColorStop(0, `rgba(205,232,255,${Math.min(0.58, alpha * 0.62).toFixed(2)})`);
  spot.addColorStop(0.45, `rgba(145,195,235,${Math.min(0.36, alpha * 0.34).toFixed(2)})`);
  spot.addColorStop(1, 'rgba(110,165,220,0)');
  g.fillStyle = spot;
  g.beginPath();
  g.arc(dist * 0.88, 0, spotR, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawTespihProp(g: CanvasRenderingContext2D, hx: number, hy: number, t: number) {
  g.save();
  g.translate(hx, hy + 8);
  const swing = Math.sin(t * 4.4) * 0.14;
  g.rotate(swing);
  g.strokeStyle = '#2B1608';
  g.lineWidth = 2.4;
  g.beginPath();
  g.ellipse(0, 28, 13, 28, 0, 0, Math.PI * 2);
  g.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const bx = Math.cos(a) * 13;
    const by = 28 + Math.sin(a) * 28;
    g.fillStyle = i % 3 === 0 ? '#D98624' : '#B86214';
    g.strokeStyle = '#241205';
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(bx, by, 4.4, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  // İmame tassel
  g.fillStyle = '#C9721A';
  g.fillRect(-3, 56, 6, 16);
  g.restore();
}

function drawBrassKeyProp(g: CanvasRenderingContext2D, x: number, y: number, scale = 1, rot = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(scale, scale);

  g.fillStyle = '#D9A744';
  g.strokeStyle = '#2A1D08';
  g.lineWidth = 3;
  // Ornate bow ring
  g.beginPath();
  g.arc(-28, 0, 15, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#18130D';
  g.beginPath();
  g.arc(-28, 0, 6.5, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Shaft & teeth
  g.fillStyle = '#D9A744';
  g.fillRect(-13, -4.5, 48, 9);
  g.strokeRect(-13, -4.5, 48, 9);
  g.fillRect(19, 4, 7, 13);
  g.strokeRect(19, 4, 7, 13);
  g.fillRect(29, 4, 6, 10);
  g.strokeRect(29, 4, 6, 10);
  // Highlight gleam
  g.fillStyle = 'rgba(255,244,195,0.65)';
  g.fillRect(-10, -3, 40, 2.5);
  g.restore();
}

function drawCharHead(
  g: CanvasRenderingContext2D,
  cfg: GasilhaneCharConfig,
  opts: {
    face: number;
    emotion: Emotion;
    isTalking: boolean;
    talkAmp: number;
    mouthEnabled: boolean;
    darkSilhouette: boolean;
    eyesClosed: boolean;
    lineCol: string;
  }
) {
  const { face, emotion, isTalking, talkAmp, mouthEnabled, darkSilhouette, eyesClosed, lineCol } = opts;
  const isGaunt = !darkSilhouette && cfg.faceShape === 'gaunt';
  const earX = isGaunt ? 45 : 51;

  // Ears
  g.fillStyle = darkSilhouette ? '#080C16' : cfg.shade;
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

  // Cranium + Jaw
  g.beginPath();
  if (isGaunt) {
    g.moveTo(-44, -16);
    g.bezierCurveTo(-46, -62, 46, -62, 44, -16);
    g.lineTo(39, 15);
    g.lineTo(32, 34);
    g.quadraticCurveTo(16, 61, 0, 65);
    g.quadraticCurveTo(-16, 61, -32, 34);
    g.lineTo(-39, 15);
  } else {
    g.moveTo(-50, -14);
    g.bezierCurveTo(-52, -64, 52, -64, 50, -14);
    g.lineTo(44, 30);
    g.quadraticCurveTo(22, 60, 0, 63);
    g.quadraticCurveTo(-22, 60, -44, 30);
  }
  g.closePath();

  if (darkSilhouette) {
    g.fillStyle = '#090D18';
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

  // Hair
  if (!darkSilhouette && cfg.hair !== 'none') {
    g.fillStyle = cfg.hairCol;
    g.strokeStyle = lineCol;
    g.lineWidth = 2.8;
    if (cfg.hair === 'short') {
      g.beginPath();
      g.moveTo(-52, -14);
      g.bezierCurveTo(-54, -70, 54, -70, 52, -14);
      g.quadraticCurveTo(24, -40, -6, -37);
      g.quadraticCurveTo(-34, -40, -52, -14);
      g.closePath();
      g.fill();
      g.stroke();
    } else if (cfg.hair === 'messy') {
      g.beginPath();
      g.moveTo(-48, -14);
      g.bezierCurveTo(-50, -70, 50, -70, 48, -14);
      g.lineTo(36, -32);
      g.lineTo(24, -16);
      g.lineTo(12, -36);
      g.lineTo(-2, -14);
      g.lineTo(-16, -34);
      g.lineTo(-28, -16);
      g.lineTo(-38, -30);
      g.closePath();
      g.fill();
      g.stroke();
    }
  }

  const fx = face * (isGaunt ? 16 : 19);
  const ey = -5;
  const eL = fx - (isGaunt ? 16 : 18.5);
  const eR = fx + (isGaunt ? 16 : 18.5);

  if (darkSilhouette) {
    // Faint ominous pinpoints of light in shadow
    g.fillStyle = 'rgba(180,205,235,0.45)';
    g.beginPath();
    g.ellipse(eL, ey, 4.2, 2.8, 0, 0, Math.PI * 2);
    g.ellipse(eR, ey, 4.2, 2.8, 0, 0, Math.PI * 2);
    g.fill();
    return;
  }

  // Under-eye dark hollows (tired night-guard Emre / Kopya)
  if (cfg.tiredEyes || isGaunt) {
    g.fillStyle = isGaunt ? 'rgba(34,40,66,0.48)' : 'rgba(56,36,48,0.34)';
    g.beginPath();
    g.ellipse(eL, ey + 5.5, 11, 6, 0, 0, Math.PI * 2);
    g.ellipse(eR, ey + 5.5, 11, 6, 0, 0, Math.PI * 2);
    g.fill();
  }

  // Eyebrows
  const browTilt =
    emotion === 'stern'
      ? 0.24
      : emotion === 'worried' || emotion === 'terrified' || emotion === 'shocked'
        ? -0.22
        : emotion === 'smirk'
          ? 0.14
          : 0.04;
  const browY = eyesClosed ? ey - 9 : emotion === 'shocked' || emotion === 'terrified' ? ey - 15 : ey - 11;
  g.strokeStyle = cfg.id === 'salih' ? '#A8AEB8' : lineCol;
  g.lineWidth = 3.2;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(eL - 10, browY - browTilt * 10);
  g.lineTo(eL + 10, browY + browTilt * 10);
  g.moveTo(eR - 10, browY + browTilt * 10);
  g.lineTo(eR + 10, browY - browTilt * 10);
  g.stroke();

  // Eyes
  if (eyesClosed) {
    g.strokeStyle = lineCol;
    g.lineWidth = 3.2;
    for (const ex of [eL, eR]) {
      g.beginPath();
      g.moveTo(ex - 9, ey - 1);
      g.quadraticCurveTo(ex, ey + 5, ex + 9, ey - 1);
      g.stroke();
    }
  } else {
    for (const ex of [eL, eR]) {
      g.fillStyle = '#EEF2F6';
      g.strokeStyle = lineCol;
      g.lineWidth = 2.2;
      g.beginPath();
      g.ellipse(ex, ey, 8.5, emotion === 'terrified' ? 7.4 : 5.4, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      g.fillStyle = cfg.id === 'kopya' ? '#07090E' : '#141720';
      g.beginPath();
      g.arc(ex + face * 2.1, ey, cfg.id === 'kopya' ? 4.8 : emotion === 'terrified' ? 3.5 : 4.2, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.beginPath();
      g.arc(ex + face * 2.1 + 1.4, ey - 1.5, 1.3, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Nose bridge & tip shadow
  g.strokeStyle = 'rgba(28,18,14,0.45)';
  g.lineWidth = 2.2;
  g.beginPath();
  g.moveTo(fx, ey + 5);
  g.lineTo(fx + face * 3.5, ey + 20);
  g.stroke();

  // Subtle stubble on jaw
  if (cfg.stubble) {
    g.fillStyle = 'rgba(22, 18, 22, 0.22)';
    g.beginPath();
    g.moveTo(-40, 18);
    g.quadraticCurveTo(-36, 56, 0, 62);
    g.quadraticCurveTo(36, 56, 40, 18);
    g.quadraticCurveTo(18, 28, 0, 27);
    g.quadraticCurveTo(-18, 28, -40, 18);
    g.closePath();
    g.fill();
  }

  // Graying mustache (Salih Bey)
  if (cfg.mustache) {
    g.fillStyle = cfg.hairCol;
    g.strokeStyle = lineCol;
    g.lineWidth = 2.0;
    g.beginPath();
    g.moveTo(fx - 22, 28);
    g.quadraticCurveTo(fx, 18, fx + 22, 28);
    g.quadraticCurveTo(fx, 23, fx - 22, 28);
    g.closePath();
    g.fill();
    g.stroke();
  }

  const my = cfg.mustache ? 35 : 33;
  if (cfg.lipColor && !isTalking && emotion !== 'smirk') {
    g.fillStyle = 'rgba(91,106,134,0.45)';
    g.beginPath();
    g.ellipse(fx, my + 0.5, 11, 3.6, 0, 0, Math.PI * 2);
    g.fill();
  }

  // Active Lip-Sync Mouth (Toros style driven by RMS speechEnv!)
  if (isTalking && mouthEnabled) {
    const tv = clamp(talkAmp, 0, 1);
    const mh = 2.4 + tv * 7.6;
    const mw = 7.5 + tv * 4.8;
    g.fillStyle = '#2A1016';
    g.strokeStyle = cfg.lipColor ?? lineCol;
    g.lineWidth = cfg.lipColor ? 2.2 : 2.5;
    g.beginPath();
    g.ellipse(fx, my + mh * 0.1, mw, mh * 0.56, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  } else if (emotion === 'smirk') {
    g.fillStyle = 'rgba(91,106,134,0.42)';
    g.beginPath();
    g.moveTo(fx - 12, my + 2);
    g.quadraticCurveTo(fx + 2, my + 4, fx + 14, my - 5);
    g.quadraticCurveTo(fx + 2, my + 9, fx - 12, my + 2);
    g.closePath();
    g.fill();
    g.strokeStyle = '#1E2430';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(fx - 12, my + 2);
    g.quadraticCurveTo(fx + 2, my + 4, fx + 14, my - 5);
    g.stroke();
  } else if (emotion === 'shocked' || emotion === 'terrified' || emotion === 'worried' || emotion === 'stern') {
    g.strokeStyle = cfg.lipColor ?? lineCol;
    g.lineWidth = 2.8;
    g.beginPath();
    g.arc(fx, my + 7, 9.5, Math.PI + 0.3, -0.3);
    g.stroke();
  } else {
    g.strokeStyle = cfg.lipColor ?? lineCol;
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(fx - 9, my);
    g.lineTo(fx + 9, my);
    g.stroke();
  }
}

interface DrawGasilhaneCharOpts {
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
  drawHeldFlashlight?: boolean;
  flashlightAngle?: number;
  flashlightLit?: boolean;
  drawHeldTespih?: boolean;
  drawHeldKey?: boolean;
  valveGrip?: { lx: number; ly: number; rx: number; ry: number };
}

function drawGasilhaneChar(
  g: CanvasRenderingContext2D,
  cfg: GasilhaneCharConfig,
  opts: DrawGasilhaneCharOpts
) {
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
    drawHeldFlashlight = false,
    flashlightAngle = -0.22,
    flashlightLit = true,
    drawHeldTespih = false,
    drawHeldKey = false,
    valveGrip,
  } = opts;

  const s = (customScale ?? cfg.s ?? 1) * 1.12;
  const breath = Math.sin(t * 2.4 + cfg.id.length) * 1.8;
  const bob = Math.abs(Math.sin(walkPhase)) * (-5.5 * walkAmp);
  const activeGest = clamp((isTalking ? 0.45 + talkAmp * 0.72 : 0) + gestureAmp, 0, 1.35);

  g.save();
  g.translate(x, y);

  // Ground contact shadow strictly at y = floorY
  g.fillStyle = 'rgba(3,5,10,0.62)';
  g.beginPath();
  g.ellipse(0, 4, 72 * s, 15 * s, 0, 0, Math.PI * 2);
  g.fill();

  g.scale((flip ? -1 : 1) * s, s);
  g.rotate(lean);
  g.translate(0, bob);

  const lStep = Math.sin(walkPhase) * 32 * walkAmp;
  const rStep = -Math.sin(walkPhase) * 32 * walkAmp;
  const lLift = Math.max(0, Math.cos(walkPhase)) * 14 * walkAmp;
  const rLift = Math.max(0, -Math.cos(walkPhase)) * 14 * walkAmp;
  const lineCol = darkSilhouette ? '#04060D' : '#100E15';

  // Grounded legs & boots/shoes
  for (const [legIdx, step, lift, hipX] of [
    [0, lStep, lLift, -24],
    [1, rStep, rLift, 24],
  ] as const) {
    const footX = hipX + step;
    const footY = -lift;
    const kneeX = (hipX + footX) * 0.5 + (legIdx === 0 ? -4 : 4);
    const kneeY = -105 - lift * 0.5;
    g.fillStyle = darkSilhouette ? '#060914' : cfg.id === 'salih' ? '#20242C' : '#181E28';
    g.strokeStyle = lineCol;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(hipX - 19, -198);
    g.lineTo(kneeX - 15, kneeY);
    g.lineTo(footX - 13, footY - 34);
    g.lineTo(footX + 13, footY - 34);
    g.lineTo(kneeX + 15, kneeY);
    g.lineTo(hipX + 19, -198);
    g.closePath();
    g.fill();
    g.stroke();

    // Cargo pocket on Emre
    if (!darkSilhouette && cfg.id === 'emre') {
      drawPanelRect(g, kneeX - 12, kneeY - 12, 20, 26, '#141922', 2, lineCol);
    }

    // Boot / Dress Shoe anchored at footY = 0
    g.fillStyle = darkSilhouette ? '#04060C' : '#1C1614';
    g.beginPath();
    g.roundRect(footX - 17, footY - 36, 46, 36, 9);
    g.fill();
    g.stroke();
  }

  // Torso (Navy Zip Fleece for Emre, 3-piece Vest Suit for Salih Bey, Overcoat for Silhouette)
  const bTop = -402 + breath;
  const bBot = -182 + breath * 0.4;
  const shoulderW = 66;
  const hemW = darkSilhouette ? 82 : 74;

  g.save();
  g.beginPath();
  g.moveTo(-shoulderW, bTop + 18);
  g.quadraticCurveTo(0, bTop - 8, shoulderW, bTop + 18);
  g.lineTo(hemW, bBot - 16);
  g.quadraticCurveTo(0, bBot + 8, -hemW, bBot - 16);
  g.closePath();

  if (darkSilhouette) {
    g.fillStyle = '#070B14';
  } else {
    const cg = g.createLinearGradient(-shoulderW, bTop, hemW, bBot);
    cg.addColorStop(0, cfg.coat);
    cg.addColorStop(0.7, cfg.coat);
    cg.addColorStop(1, cfg.coatShade);
    g.fillStyle = cg;
  }
  g.fill();
  g.strokeStyle = lineCol;
  g.lineWidth = 3.2;
  g.stroke();

  if (!darkSilhouette) {
    g.save();
    g.clip();
    if (cfg.id === 'emre') {
      // Gray crew-neck t-shirt V peeking under unzipped navy fleece collar
      g.fillStyle = cfg.shirt;
      g.beginPath();
      g.moveTo(-22, bTop - 6);
      g.lineTo(22, bTop - 6);
      g.lineTo(0, bTop + 62);
      g.closePath();
      g.fill();
      g.stroke();
      // Fleece zipper track
      g.strokeStyle = '#6B7788';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, bTop + 60);
      g.lineTo(0, bBot);
      g.stroke();
      // Fleece collar
      drawPanelRect(g, -42, bTop - 8, 84, 22, cfg.coatShade, 2.4, lineCol);
    } else if (cfg.id === 'salih') {
      // Collarless white shirt + dark gray tailored vest & suit lapels
      g.fillStyle = cfg.shirt;
      g.beginPath();
      g.moveTo(-24, bTop - 6);
      g.lineTo(24, bTop - 6);
      g.lineTo(0, bTop + 95);
      g.closePath();
      g.fill();
      g.stroke();
      if (cfg.vest) {
        g.fillStyle = cfg.vest;
        g.beginPath();
        g.moveTo(-26, bTop + 14);
        g.lineTo(0, bTop + 88);
        g.lineTo(26, bTop + 14);
        g.lineTo(36, bBot);
        g.lineTo(-36, bBot);
        g.closePath();
        g.fill();
        g.stroke();
      }
      // Collarless crisp band collar
      drawPanelRect(g, -18, bTop - 8, 36, 14, cfg.shirt, 2.2, lineCol);
    }
    g.restore();
  }
  g.restore();

  // Neck
  g.fillStyle = darkSilhouette ? '#080C16' : cfg.shade;
  g.strokeStyle = lineCol;
  g.lineWidth = 2.8;
  g.fillRect(-16, -432 + breath, 32, 36);
  g.strokeRect(-16, -432 + breath, 32, 36);

  // Arms
  const drawArm = (side: 'L' | 'R') => {
    const arm = getArmJoints(pose, side, t, valveGrip);
    const sx = arm.sx;
    const sy = arm.sy + breath * 0.6;
    let ex = arm.ex;
    let ey = arm.ey;
    let hx = arm.hx;
    let hy = arm.hy;

    if (walkAmp > 0.05 && !(drawHeldFlashlight && side === 'R')) {
      const swing = Math.sin(walkPhase) * 24 * walkAmp * (side === 'L' ? 1 : -1);
      hx += swing;
      ex += swing * 0.45;
    } else if (
      activeGest > 0.04 &&
      side === 'L' &&
      pose !== 'hold_flashlight' &&
      pose !== 'valve_two_hands' &&
      pose !== 'reach_shroud'
    ) {
      const wave = Math.sin(t * 6.5 + 0.5);
      ey -= activeGest * (16 + wave * 9);
      hx += activeGest * (14 + Math.cos(t * 5.0) * 10);
      hy -= activeGest * (44 + wave * 18);
    }

    g.strokeStyle = lineCol;
    g.lineWidth = 25;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(sx, sy);
    g.lineTo(ex, ey);
    g.lineTo(hx, hy);
    g.stroke();

    g.strokeStyle = darkSilhouette ? '#070B14' : side === 'R' ? cfg.coatShade : cfg.coat;
    g.lineWidth = 18;
    g.stroke();

    g.fillStyle = darkSilhouette ? '#090D18' : cfg.skin;
    g.strokeStyle = lineCol;
    g.lineWidth = 2.5;
    g.beginPath();
    g.ellipse(hx, hy, 12, 13.5, 0.18, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    return { hx, hy };
  };

  const lHand = drawArm('L');
  const rHand = drawArm('R');

  if (drawHeldFlashlight) {
    const fHand = pose === 'reach_shroud' ? lHand : rHand;
    drawFlashlightProp(g, fHand.hx + 4, fHand.hy - 4, flashlightAngle, flashlightLit);
  }
  if (drawHeldTespih) {
    drawTespihProp(g, rHand.hx, rHand.hy, t);
  }
  if (drawHeldKey) {
    const kHand = drawHeldFlashlight ? lHand : rHand;
    drawBrassKeyProp(g, kHand.hx + (drawHeldFlashlight ? -8 : 10), kHand.hy + 4, 0.72, 0.25);
  }

  // Head with authentic speech talkNod
  const talkNod = isTalking ? Math.sin(t * 9.6) * (0.024 + talkAmp * 0.042) : 0;
  g.save();
  g.translate(0, -482 + breath + (isTalking ? talkAmp * 2.4 : 0));
  g.rotate(headTilt + talkNod);
  drawCharHead(g, cfg, {
    face,
    emotion,
    isTalking,
    talkAmp,
    mouthEnabled,
    darkSilhouette,
    eyesClosed,
    lineCol,
  });
  g.restore();

  g.restore();
}

function getCharFlashlightTip(
  cfg: GasilhaneCharConfig,
  opts: DrawGasilhaneCharOpts & { beamDist?: number }
) {
  const s = (opts.customScale ?? cfg.s ?? 1) * 1.12;
  const lean = opts.lean ?? 0;
  const flip = opts.flip ?? false;
  const fAng = opts.flashlightAngle ?? -0.22;
  const pose = opts.pose ?? 'hold_flashlight';
  const side: 'L' | 'R' = pose === 'reach_shroud' ? 'L' : 'R';
  const arm = getArmJoints(pose, side, opts.t, opts.valveGrip);
  const walkAmp = opts.walkAmp ?? 0;
  const walkPhase = opts.walkPhase ?? 0;
  const bob = Math.abs(Math.sin(walkPhase)) * (-5.5 * walkAmp);
  const lx = arm.hx + 4 + Math.cos(fAng) * 35;
  const ly = arm.hy - 4 + Math.sin(fAng) * 35 + bob;
  const rx = lx * Math.cos(lean) - ly * Math.sin(lean);
  const ry = lx * Math.sin(lean) + ly * Math.cos(lean);
  const sx = opts.x + (flip ? -1 : 1) * rx * s;
  const sy = opts.y + ry * s;
  const worldAng = flip ? Math.PI - (fAng + lean) : fAng + lean;
  const dist = opts.beamDist ?? 540;
  return {
    sx,
    sy,
    tx: sx + Math.cos(worldAng) * dist,
    ty: sy + Math.sin(worldAng) * dist,
  };
}

// ---------------------------------------------------------------------------
// 2. AUTHENTIC TURKISH GASİLHANE SETS, TENEŞİR TAŞI & KEFENLİ CENAZE ANATOMY
// ---------------------------------------------------------------------------
function drawMorgueTiledBackdrop(
  g: CanvasRenderingContext2D,
  t: number,
  opts: {
    floorY: number;
    flickerAmt?: number;
    showClock?: boolean;
    clockMinute?: number;
    showSign?: boolean;
    showFaucet?: boolean;
    dropT?: number;
    showBoltDoorLeft?: boolean;
    doorKnockAge?: number;
  }
) {
  const {
    floorY,
    flickerAmt = 0,
    showClock = true,
    clockMinute = 40,
    showSign = true,
    showFaucet = true,
    dropT = -1,
    showBoltDoorLeft = true,
    doorKnockAge = -1,
  } = opts;

  // Cold damp tiled walls (strictly controlled dark-cyan/slate luminance — zero blinding glare!)
  const wallGrad = g.createLinearGradient(0, 0, 0, floorY);
  wallGrad.addColorStop(0, '#121B22');
  wallGrad.addColorStop(0.45, '#26353E');
  wallGrad.addColorStop(1, '#1A262E');
  g.fillStyle = wallGrad;
  g.fillRect(0, 0, GASILHANE_W, floorY);

  // Tiled masonry grid with dark damp grout
  const tileW = 108;
  const tileH = 74;
  g.strokeStyle = 'rgba(10,16,22,0.72)';
  g.lineWidth = 3;
  for (let ty = 120; ty <= floorY; ty += tileH) {
    g.beginPath();
    g.moveTo(0, ty);
    g.lineTo(GASILHANE_W, ty);
    g.stroke();
  }
  for (let tx = 0; tx <= GASILHANE_W; tx += tileW) {
    g.beginPath();
    g.moveTo(tx, 120);
    g.lineTo(tx, floorY);
    g.stroke();
  }
  // Subtle damp grout staining on lower wall tiles
  const dampGrad = g.createLinearGradient(0, floorY - 280, 0, floorY);
  dampGrad.addColorStop(0, 'rgba(6,10,14,0)');
  dampGrad.addColorStop(1, 'rgba(6,10,14,0.58)');
  g.fillStyle = dampGrad;
  g.fillRect(0, floorY - 280, GASILHANE_W, 280);

  // Hanging overhead cool fluorescent fixture (soft controlled pool — NO whiteout!)
  const fSputter =
    flickerAmt > 0
      ? Math.sin(t * 47) * Math.cos(t * 23) > -0.25
        ? 1.0
        : 0.18
      : 0.92 + 0.08 * Math.sin(t * 3.1);
  g.strokeStyle = '#1B222A';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(390, 0);
  g.lineTo(390, 145);
  g.moveTo(690, 0);
  g.lineTo(690, 145);
  g.stroke();
  drawPanelRect(g, 330, 142, 420, 28, '#263038', 3);
  g.fillStyle = `rgba(175,214,226,${(0.75 * fSputter).toFixed(2)})`;
  g.fillRect(352, 154, 376, 12);

  // Soft volumetric cone from fluorescent down onto center slab
  const lightCone = g.createRadialGradient(540, 210, 40, 540, 680, 740);
  lightCone.addColorStop(0, `rgba(145,195,215,${(0.24 * fSputter).toFixed(2)})`);
  lightCone.addColorStop(0.55, `rgba(92,135,160,${(0.11 * fSputter).toFixed(2)})`);
  lightCone.addColorStop(1, 'rgba(10,16,24,0)');
  g.fillStyle = lightCone;
  g.fillRect(0, 140, GASILHANE_W, floorY - 140);

  // Green enamel GASİLHANE wall sign
  if (showSign) {
    drawPanelRect(g, 365, 224, 350, 74, '#133829', 3.5, '#070B0E');
    g.strokeStyle = '#C9D3CC';
    g.lineWidth = 2;
    g.strokeRect(373, 232, 334, 58);
    g.fillStyle = '#E5ECE7';
    g.font = '900 38px "Segoe UI", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('GASİLHANE', 540, 263);
  }

  // Analog Wall Clock fixed on 02:40
  if (showClock) {
    const cx = 858;
    const cy = 286;
    g.fillStyle = '#181E24';
    g.strokeStyle = '#070A0D';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(cx, cy, 70, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    g.fillStyle = '#BDC6CA';
    g.beginPath();
    g.arc(cx, cy, 58, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * Math.PI * 2 - Math.PI * 0.5;
      g.strokeStyle = '#1B2026';
      g.lineWidth = h % 3 === 0 ? 4 : 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44);
      g.lineTo(cx + Math.cos(a) * 53, cy + Math.sin(a) * 53);
      g.stroke();
    }
    // Hour hand (~2:40 -> 2.66/12)
    const hAng = ((2 + clockMinute / 60) / 12) * Math.PI * 2 - Math.PI * 0.5;
    g.strokeStyle = '#101418';
    g.lineWidth = 5.5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(hAng) * 32, cy + Math.sin(hAng) * 32);
    g.stroke();

    // Minute hand (40 min -> 240 deg - 90 = 150 deg)
    const mAng = (clockMinute / 60) * Math.PI * 2 - Math.PI * 0.5;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(mAng) * 46, cy + Math.sin(mAng) * 46);
    g.stroke();

    // Subtle ticking second hand
    const sAng = ((Math.floor(t) % 60) / 60) * Math.PI * 2 - Math.PI * 0.5;
    g.strokeStyle = '#B82330';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(sAng) * 48, cy + Math.sin(sAng) * 48);
    g.stroke();
  }

  // Left Bolted Interior Iron Door (Demir Kapı)
  if (showBoltDoorLeft) {
    const dx = 36;
    const dy = 450;
    const dw = 195;
    const dh = floorY - dy;
    const rattle = doorKnockAge >= 0 && doorKnockAge < 0.36 ? Math.sin(doorKnockAge * 75) * 6 : 0;
    drawPanelRect(g, dx - 12, dy - 12, dw + 24, dh + 12, '#1A2422', 4);
    drawPanelRect(g, dx + rattle, dy, dw, dh, '#1E332C', 3.5);
    // Frosted upper grille window
    drawPanelRect(g, dx + 26 + rattle, dy + 42, dw - 52, 210, '#101C26', 3);
    for (let bar = 1; bar <= 3; bar++) {
      g.fillStyle = '#12181E';
      g.fillRect(dx + 26 + rattle + ((dw - 52) * bar) / 4 - 3, dy + 42, 6, 210);
    }
    // Heavy horizontal sliding iron bolt ("içeriden sürgülü")
    drawPanelRect(g, dx + dw - 66 + rattle, dy + 340, 88, 22, '#4A545E', 2.6);
    drawPanelRect(g, dx + dw - 24 + rattle, dy + 324, 16, 52, '#626D78', 2.4);
  }

  // Wall Copper Faucet & Gravity Water Drop
  if (showFaucet) {
    const fx = 918;
    const fy = 695;
    drawPanelRect(g, fx - 14, fy - 24, 34, 48, '#5E3820', 2.5);
    drawPanelRect(g, fx - 64, fy - 8, 56, 16, GASILHANE_PAL.copper, 2.5);
    drawPanelRect(g, fx - 68, fy - 2, 16, 22, GASILHANE_PAL.copper, 2.5);
    // Cross tap handle
    drawPanelRect(g, fx - 44, fy - 24, 24, 8, GASILHANE_PAL.copperBright, 2);

    if (dropT >= 0) {
      const p = clamp(dropT, 0, 1);
      // Real gravity acceleration y = y0 + 0.5*g*p^2
      const dy = lerp(fy + 22, floorY - 12, p * p);
      if (p < 0.92) {
        g.fillStyle = 'rgba(175,220,245,0.85)';
        g.beginPath();
        g.moveTo(fx - 60, dy - 14);
        g.quadraticCurveTo(fx - 51, dy, fx - 60, dy + 8);
        g.quadraticCurveTo(fx - 69, dy, fx - 60, dy - 14);
        g.fill();
      } else {
        const rp = (p - 0.92) / 0.08;
        g.strokeStyle = `rgba(175,220,245,${(1 - rp).toFixed(2)})`;
        g.lineWidth = 2.5;
        g.beginPath();
        g.ellipse(fx - 60, floorY - 8, 12 + rp * 38, 4 + rp * 12, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
  }

  // Wet Tiled Morgue Floor
  const flGrad = g.createLinearGradient(0, floorY, 0, GASILHANE_H);
  flGrad.addColorStop(0, '#1D2930');
  flGrad.addColorStop(0.55, '#131C22');
  flGrad.addColorStop(1, '#090E13');
  g.fillStyle = flGrad;
  g.fillRect(0, floorY, GASILHANE_W, GASILHANE_H - floorY);

  g.strokeStyle = 'rgba(8,12,18,0.75)';
  g.lineWidth = 3;
  for (let row = 0; row < 5; row++) {
    const y = floorY + row * 72;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(GASILHANE_W, y);
    g.stroke();
  }
  for (let col = -2; col <= 8; col++) {
    g.beginPath();
    g.moveTo(540 + col * 140, floorY);
    g.lineTo(540 + col * 240, GASILHANE_H);
    g.stroke();
  }

  // Subtle wet floor puddle under copper tap
  g.fillStyle = 'rgba(130,175,205,0.12)';
  g.beginPath();
  g.ellipse(856, floorY + 28, 72, 18, 0, 0, Math.PI * 2);
  g.fill();
}

function drawCopperBowl(g: CanvasRenderingContext2D, x: number, y: number, scale = 1, tilt = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.scale(scale, scale);

  // Contact shadow
  g.fillStyle = 'rgba(2,4,8,0.58)';
  g.beginPath();
  g.ellipse(0, 14, 52, 13, 0, 0, Math.PI * 2);
  g.fill();

  // Outer hammered copper bowl ("bakır tas")
  const cGrad = g.createLinearGradient(-46, -24, 46, 12);
  cGrad.addColorStop(0, '#D48A52');
  cGrad.addColorStop(0.5, '#A65B2D');
  cGrad.addColorStop(1, '#683516');
  g.fillStyle = cGrad;
  g.strokeStyle = '#180E08';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-46, -22);
  g.quadraticCurveTo(-42, 16, 0, 16);
  g.quadraticCurveTo(42, 16, 46, -22);
  g.closePath();
  g.fill();
  g.stroke();

  // Rolled rim + interior water gleam
  g.fillStyle = '#532D15';
  g.beginPath();
  g.ellipse(0, -22, 46, 11, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  g.fillStyle = 'rgba(175,220,245,0.34)';
  g.beginPath();
  g.ellipse(-4, -20, 32, 6, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/**
 * Draws the realistic veined marble Teneşir Taşı AND a clearly recognizable
 * traditional shrouded corpse (Kefenli Cenaze) lying supine on top with:
 * - Skull crown, brow dip, nose bridge ridge, chin, head knot (baş bağı)
 * - Draped shoulders, crossed forearms over chest, rising ribcage when breathing
 * - 3 traditional cotton ties (head, chest/waist, ankles) & upright wrapped feet
 * - Optional face-fold peeling to reveal Kopya inside!
 */
function drawTenesirAndCenaze(
  g: CanvasRenderingContext2D,
  cx: number,
  floorY: number,
  t: number,
  opts: {
    scale?: number;
    breathAmp?: number;
    vaporAmp?: number;
    facePeel?: number;
    kopyaEyesOpen?: number;
    kopyaSmirk?: number;
    kopyaTalking?: boolean;
    kopyaTalkAmp?: number;
    kimliksizTag?: boolean;
  }
) {
  const {
    scale = 1,
    breathAmp = 0,
    vaporAmp = 0,
    facePeel = 0,
    kopyaEyesOpen = 0,
    kopyaSmirk = 0,
    kopyaTalking = false,
    kopyaTalkAmp = 0,
    kimliksizTag = false,
  } = opts;

  g.save();
  g.translate(cx, floorY);
  g.scale(scale, scale);

  // Floor puddle & table shadow directly beneath marble pedestals
  g.fillStyle = 'rgba(3,5,10,0.68)';
  g.beginPath();
  g.ellipse(0, 8, 355, 36, 0, 0, Math.PI * 2);
  g.fill();

  // Marble pedestals anchored solidly on floorY = 0
  for (const px of [-210, 210]) {
    drawPanelRect(g, px - 52, -255, 104, 255, GASILHANE_PAL.marbleDark, 3.2, '#0A0D12');
    // Vertical stone flutes
    g.fillStyle = GASILHANE_PAL.marbleMid;
    g.fillRect(px - 36, -245, 22, 236);
  }
  // Stone base plinths
  drawPanelRect(g, -276, -28, 132, 28, '#3B444D', 3, '#0A0D12');
  drawPanelRect(g, 144, -28, 132, 28, '#3B444D', 3, '#0A0D12');

  // --- MARBLE TENEŞİR TAŞI SLAB (slightly tilted toward foot drain at right) ---
  const slabL = -345;
  const slabR = 345;
  const topY = -305;

  // Front stone apron (vertical bevel)
  g.fillStyle = GASILHANE_PAL.marbleDark;
  g.strokeStyle = '#0A0D12';
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(slabL, topY + 32);
  g.lineTo(slabR, topY + 38);
  g.lineTo(slabR, topY + 86);
  g.lineTo(slabL, topY + 80);
  g.closePath();
  g.fill();
  g.stroke();

  // Top marble perspective plane
  const mGrad = g.createLinearGradient(slabL, topY - 42, slabR, topY + 42);
  mGrad.addColorStop(0, '#96A2AC');
  mGrad.addColorStop(0.5, '#ABB6BF');
  mGrad.addColorStop(1, '#798590');
  g.fillStyle = mGrad;
  g.beginPath();
  g.moveTo(slabL + 44, topY - 42);
  g.lineTo(slabR - 36, topY - 36);
  g.lineTo(slabR, topY + 38);
  g.lineTo(slabL, topY + 32);
  g.closePath();
  g.fill();
  g.stroke();

  // Veined marble texture lines & carved drainage groove ("gider kanalı")
  g.strokeStyle = 'rgba(45,56,66,0.34)';
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(-260, topY - 12);
  g.quadraticCurveTo(-90, topY + 18, 80, topY - 16);
  g.moveTo(90, topY + 12);
  g.quadraticCurveTo(210, topY - 14, 305, topY + 20);
  g.stroke();

  // Carved perimeter drain channel + foot drain hole
  g.strokeStyle = 'rgba(28,36,44,0.52)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(slabL + 48, topY - 26);
  g.lineTo(slabR - 44, topY - 20);
  g.lineTo(slabR - 22, topY + 22);
  g.lineTo(slabL + 22, topY + 16);
  g.closePath();
  g.stroke();

  g.fillStyle = '#1E262E';
  g.beginPath();
  g.ellipse(294, topY - 2, 16, 7, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // --- TRADITIONAL KEFENLİ CENAZE (REAL HUMAN WRAPPED CORPSE ON SLAB) ---
  // Head at left (-242), Chest/Crossed Arms (-125..-25), Knees/Legs (40..195), Upright Wrapped Feet (225)
  const chestLift = breathAmp * 15;
  const bodyBaseY = topY - 6;

  // Cast shadow of wrapped body onto wet marble
  g.fillStyle = 'rgba(12,18,24,0.45)';
  g.beginPath();
  g.ellipse(-18, bodyBaseY + 9, 272, 24, 0, 0, Math.PI * 2);
  g.fill();

  // Main white cotton shroud ("lifafe") outer silhouette following real supine anatomy
  const kGrad = g.createLinearGradient(0, bodyBaseY - 96, 0, bodyBaseY + 18);
  kGrad.addColorStop(0, '#D4DCE2');
  kGrad.addColorStop(0.55, '#AAB5BF');
  kGrad.addColorStop(1, '#717D88');
  g.fillStyle = kGrad;
  g.strokeStyle = '#141920';
  g.lineWidth = 3.2;

  g.beginPath();
  // Head crown tuft (baş ucu bağı)
  g.moveTo(-292, bodyBaseY - 18);
  g.quadraticCurveTo(-276, bodyBaseY - 52, -248, bodyBaseY - 62);
  // Forehead -> Nose bridge -> Chin -> Neck dip
  g.quadraticCurveTo(-228, bodyBaseY - 66, -214, bodyBaseY - 76); // Nose ridge peak!
  g.lineTo(-198, bodyBaseY - 54); // Mouth/chin
  g.quadraticCurveTo(-182, bodyBaseY - 40, -166, bodyBaseY - 44); // Throat dip
  // Broad shoulders & rising ribcage / folded forearms
  g.quadraticCurveTo(-132, bodyBaseY - 82 - chestLift * 0.6, -78, bodyBaseY - 84 - chestLift);
  g.quadraticCurveTo(-18, bodyBaseY - 78 - chestLift * 0.85, 34, bodyBaseY - 58); // Waist
  // Pelvis -> Thighs -> Knees -> Shins
  g.quadraticCurveTo(96, bodyBaseY - 54, 152, bodyBaseY - 42);
  g.lineTo(206, bodyBaseY - 38);
  // Upright wrapped feet sticking up at foot end!
  g.quadraticCurveTo(228, bodyBaseY - 82, 248, bodyBaseY - 76);
  g.quadraticCurveTo(260, bodyBaseY - 38, 274, bodyBaseY - 12);
  // Foot tie knot tuft ("ayak ucu bağı")
  g.lineTo(290, bodyBaseY - 4);
  g.lineTo(272, bodyBaseY + 8);
  // Bottom edge resting squarely on marble surface
  g.lineTo(-270, bodyBaseY + 6);
  g.lineTo(-292, bodyBaseY - 8);
  g.closePath();
  g.fill();
  g.stroke();

  // Cotton fabric fold creases & crossed arms bulge over chest
  g.strokeStyle = 'rgba(42,54,66,0.52)';
  g.lineWidth = 2.6;
  g.beginPath();
  // Folded arms silhouette beneath kefen
  g.moveTo(-142, bodyBaseY - 32 - chestLift * 0.4);
  g.quadraticCurveTo(-86, bodyBaseY - 66 - chestLift * 0.9, -24, bodyBaseY - 34 - chestLift * 0.4);
  // Diagonal cloth wraps across thighs/shins
  g.moveTo(12, bodyBaseY - 52);
  g.quadraticCurveTo(58, bodyBaseY - 14, 102, bodyBaseY + 2);
  g.moveTo(86, bodyBaseY - 46);
  g.quadraticCurveTo(142, bodyBaseY - 14, 184, bodyBaseY + 2);
  g.stroke();

  // THREE TRADITIONAL KEFEN TIES ("BAĞLAR": Baş, Göğüs/Bel, Ayak)
  const tieXList = [-268, -58, 258];
  for (let i = 0; i < tieXList.length; i++) {
    const tx = tieXList[i];
    const topTie = i === 0 ? bodyBaseY - 34 : i === 1 ? bodyBaseY - 78 - chestLift * 0.8 : bodyBaseY - 42;
    const botTie = bodyBaseY + 6;
    g.strokeStyle = '#53606C';
    g.lineWidth = 6.5;
    g.beginPath();
    g.moveTo(tx, topTie);
    g.quadraticCurveTo(tx + 8, (topTie + botTie) * 0.5, tx, botTie);
    g.stroke();
    // Tie knot bow
    g.fillStyle = '#9BA7B2';
    g.strokeStyle = '#182028';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(tx + 6, (topTie + botTie) * 0.5, 8, 5, 0.3, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }

  // Optional "KİMLİKSİZ / TUTANAKSIZ" empty toe tag tied to foot knot
  if (kimliksizTag) {
    g.save();
    g.translate(274, bodyBaseY + 6);
    g.rotate(0.18 + Math.sin(t * 2.4) * 0.05);
    g.strokeStyle = '#C2C9D0';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(8, 28);
    g.stroke();
    drawPanelRect(g, -18, 28, 56, 32, '#CFC5AE', 2, '#1A1815');
    g.fillStyle = '#8F1622';
    g.font = 'bold 11px monospace';
    g.textAlign = 'center';
    g.fillText('KİMLİKSİZ', 10, 48);
    g.restore();
  }

  // Optional Uncovered Face inside Head Shroud (when Emre peels cloth back!)
  if (facePeel > 0.05) {
    const p = clamp(facePeel, 0, 1);
    g.save();
    g.translate(-220, bodyBaseY - 46);
    g.rotate(-0.18);
    // Open cotton shroud collar framing pale face
    g.fillStyle = '#6E7A86';
    g.beginPath();
    g.ellipse(0, 0, 32 * p + 6, 26 * p + 4, 0, 0, Math.PI * 2);
    g.fill();

    // Kopya pale face peeking out horizontally
    g.fillStyle = '#C6CFD9';
    g.beginPath();
    g.ellipse(0, 0, 26 * p, 20 * p, 0, 0, Math.PI * 2);
    g.fill();

    if (p > 0.45) {
      // Closed or snapped-open dark eyes
      if (kopyaEyesOpen < 0.3) {
        g.strokeStyle = '#181D24';
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(-10, -7);
        g.lineTo(-4, -5);
        g.moveTo(-10, 7);
        g.lineTo(-4, 5);
        g.stroke();
      } else {
        g.fillStyle = '#EEF4F9';
        g.beginPath();
        g.ellipse(-7, -6, 4.5, 3, 0, 0, Math.PI * 2);
        g.ellipse(-7, 6, 4.5, 3, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#07090D';
        g.beginPath();
        g.arc(-7, -6, 2.4, 0, Math.PI * 2);
        g.arc(-7, 6, 2.4, 0, Math.PI * 2);
        g.fill();
      }
      // Morarmış lips (moving if whispering!)
      g.fillStyle = '#53627D';
      const mh = kopyaTalking ? 2 + kopyaTalkAmp * 3.5 : 1.8;
      g.beginPath();
      g.ellipse(11, kopyaSmirk > 0.4 ? -2 : 0, 3, 7 + mh * 0.4, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  // Cold rising breath vapor ("nefes buharı" / kafur mist) above face & chest
  if (vaporAmp > 0.02) {
    for (let v = 0; v < 5; v++) {
      const vp = (t * 0.65 + v * 0.21) % 1;
      const vx = -215 + Math.sin(t * 2.8 + v) * 16 + vp * 24;
      const vy = bodyBaseY - 68 - vp * 115;
      const vr = 18 + vp * 48;
      const vg = g.createRadialGradient(vx, vy, 4, vx, vy, vr);
      vg.addColorStop(0, `rgba(205,230,248,${(0.32 * vaporAmp * Math.sin(vp * Math.PI)).toFixed(2)})`);
      vg.addColorStop(1, 'rgba(205,230,248,0)');
      g.fillStyle = vg;
      g.beginPath();
      g.arc(vx, vy, vr, 0, Math.PI * 2);
      g.fill();
    }
  }

  g.restore();
}

function drawColdVaporOverlay(g: CanvasRenderingContext2D, t: number, floorY: number, intensity = 0.5) {
  g.save();
  for (let i = 0; i < 6; i++) {
    const mx = ((i * 230 + t * 28) % (GASILHANE_W + 320)) - 160;
    const my = floorY - 35 + Math.sin(t * 1.4 + i) * 24;
    const mg = g.createRadialGradient(mx, my, 12, mx, my, 195);
    mg.addColorStop(0, `rgba(170,210,235,${(0.14 * intensity).toFixed(2)})`);
    mg.addColorStop(1, 'rgba(170,210,235,0)');
    g.fillStyle = mg;
    g.fillRect(mx - 200, my - 130, 400, 260);
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 3. BESPOKE SCENE RENDERERS (100% MATCHED TO SPOKEN SCRIPT & PHYSICS)
// ---------------------------------------------------------------------------
function drawSceneTasVeDamla(g: CanvasRenderingContext2D, localT: number, t: number) {
  const floorY = 1440;
  drawMorgueTiledBackdrop(g, t, {
    floorY,
    showClock: true,
    showSign: true,
    showFaucet: true,
    dropT: localT > 1.2 ? (localT - 1.2) / 0.85 : -1,
  });

  // Teneşir + cenaze visible behind
  drawTenesirAndCenaze(g, 520, floorY, t, { scale: 0.94 });

  // Copper bowl bouncing once at 0.35s and settling cleanly on wet stone floor
  const bounce = localT < 0.7 ? Math.abs(Math.sin(localT * 12)) * Math.max(0, 1 - localT / 0.7) * 48 : 0;
  const bowlX = lerp(680, 745, easeOutCubic(localT / 0.9));
  drawCopperBowl(g, bowlX, floorY + 60 - bounce, 1.45, Math.sin(localT * 14) * Math.max(0, 1 - localT / 0.7) * 0.28);

  drawColdVaporOverlay(g, t, floorY, 0.55);
}

function drawSceneDuvarSaati(g: CanvasRenderingContext2D, t: number) {
  const floorY = 1440;
  drawMorgueTiledBackdrop(g, t, {
    floorY,
    showClock: true,
    clockMinute: 40,
    showSign: true,
    showFaucet: false,
    showBoltDoorLeft: false,
  });
  // Emphasize the 02:40 wall clock in crisp framing
  drawPanelRect(g, 330, 480, 420, 420, '#162129', 4, '#080C10');
  const cx = 540;
  const cy = 690;
  g.fillStyle = '#181F26';
  g.strokeStyle = '#07090D';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(cx, cy, 178, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#B8C2C8';
  g.beginPath();
  g.arc(cx, cy, 152, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2 - Math.PI * 0.5;
    g.strokeStyle = '#121820';
    g.lineWidth = h % 3 === 0 ? 7 : 3;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 120, cy + Math.sin(a) * 120);
    g.lineTo(cx + Math.cos(a) * 142, cy + Math.sin(a) * 142);
    g.stroke();
  }
  const hAng = ((2 + 40 / 60) / 12) * Math.PI * 2 - Math.PI * 0.5;
  const mAng = (40 / 60) * Math.PI * 2 - Math.PI * 0.5;
  const sAng = ((Math.floor(t) % 60) / 60) * Math.PI * 2 - Math.PI * 0.5;
  g.strokeStyle = '#0F141A';
  g.lineCap = 'round';
  g.lineWidth = 11;
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx + Math.cos(hAng) * 86, cy + Math.sin(hAng) * 86);
  g.stroke();
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx + Math.cos(mAng) * 124, cy + Math.sin(mAng) * 124);
  g.stroke();
  g.strokeStyle = '#B8202E';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx + Math.cos(sAng) * 130, cy + Math.sin(sAng) * 130);
  g.stroke();

  g.fillStyle = '#0F141A';
  g.beginPath();
  g.arc(cx, cy, 10, 0, Math.PI * 2);
  g.fill();
}

function drawSceneSurguluGasilhane(g: CanvasRenderingContext2D, t: number) {
  const floorY = 1440;
  drawMorgueTiledBackdrop(g, t, { floorY, showClock: true, showSign: true, showBoltDoorLeft: true });
  drawTenesirAndCenaze(g, 600, floorY, t, { scale: 0.96 });
  drawCopperBowl(g, 835, floorY + 48, 1.0);

  // Emre standing guard on left near bolted gate sweeping flashlight
  const sweep = -0.25 + Math.sin(t * 1.4) * 0.14;
  const emreOpts: DrawGasilhaneCharOpts = {
    x: 245,
    y: floorY + 26,
    t,
    face: 0.45,
    pose: 'hold_flashlight',
    emotion: 'tired',
    customScale: 0.92,
    drawHeldFlashlight: true,
    flashlightAngle: sweep,
    flashlightLit: true,
    drawHeldKey: true,
  };
  const beam = getCharFlashlightTip(GASILHANE_CHARS.emre, { ...emreOpts, beamDist: 560 });
  drawFlashlightCone(g, beam.sx, beam.sy, beam.tx, beam.ty, 0.4, 0.56);
  drawGasilhaneChar(g, GASILHANE_CHARS.emre, emreOpts);
  drawColdVaporOverlay(g, t, floorY, 0.45);
}

function drawSceneKefenVeNefes(
  g: CanvasRenderingContext2D,
  t: number,
  breathing: boolean,
  talkAmp: number,
  anneSpeaking: boolean
) {
  const floorY = 1450;
  drawMorgueTiledBackdrop(g, t, {
    floorY,
    flickerAmt: anneSpeaking ? 0.8 : 0,
    showClock: true,
    showSign: true,
    showBoltDoorLeft: false,
  });

  const breathAmt = breathing ? 0.55 + 0.45 * Math.sin(t * 3.8) : 0;
  const vapor = anneSpeaking ? 0.95 : breathing ? 0.72 : 0;
  drawTenesirAndCenaze(g, 560, floorY, t, {
    scale: 1.18,
    breathAmp: breathAmt,
    vaporAmp: vapor,
  });

  // Sound wave ripple radiating softly from inside the head cloth when Anne speaks
  if (anneSpeaking) {
    const wave = (t * 1.6) % 1;
    g.strokeStyle = `rgba(175,220,248,${((1 - wave) * (0.35 + talkAmp * 0.35)).toFixed(2)})`;
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(305, floorY - 408, 42 + wave * 120, 32 + wave * 90, 0, 0, Math.PI * 2);
    g.stroke();
  }
  drawColdVaporOverlay(g, t, floorY, 0.6);
}

function drawSceneEmreTepkisi(g: CanvasRenderingContext2D, t: number) {
  const floorY = 1470;
  drawMorgueTiledBackdrop(g, t, { floorY, flickerAmt: 0.7, showClock: true, showSign: false, showBoltDoorLeft: true });

  // Emre wide-eyed in cold shock, breath puffing from parted lips, looking back toward bolted door
  const emreOpts: DrawGasilhaneCharOpts = {
    x: 540,
    y: floorY + 20,
    t,
    face: 0.25,
    flip: true,
    pose: 'hold_flashlight',
    emotion: 'terrified',
    customScale: 1.38,
    drawHeldFlashlight: true,
    flashlightAngle: -0.35,
    flashlightLit: true,
  };
  drawGasilhaneChar(g, GASILHANE_CHARS.emre, emreOpts);

  // Cold breath mist from Emre's shocked face
  for (let i = 0; i < 3; i++) {
    const p = (t * 0.85 + i * 0.33) % 1;
    const vx = 522 - p * 46;
    const vy = 770 - p * 38;
    const vg = g.createRadialGradient(vx, vy, 4, vx, vy, 22 + p * 30);
    vg.addColorStop(0, `rgba(205,232,250,${(0.36 * (1 - p)).toFixed(2)})`);
    vg.addColorStop(1, 'rgba(205,232,250,0)');
    g.fillStyle = vg;
    g.beginPath();
    g.arc(vx, vy, 22 + p * 30, 0, Math.PI * 2);
    g.fill();
  }
}

function drawSceneDemirKapiIcYakin(g: CanvasRenderingContext2D, t: number) {
  const floorY = 1460;
  drawMorgueTiledBackdrop(g, t, { floorY, showClock: false, showSign: false, showBoltDoorLeft: false, showFaucet: false });

  // Close-up on the heavy locked dark-green double iron door with thick interior iron bolt
  drawPanelRect(g, 140, 250, 800, 1210, '#131D1A', 5);
  drawPanelRect(g, 175, 290, 360, 1170, '#1B3028', 4);
  drawPanelRect(g, 545, 290, 360, 1170, '#1B3028', 4);

  // Frosted upper window panes + iron bars
  for (const px of [215, 585]) {
    drawPanelRect(g, px, 355, 280, 350, '#0E1924', 4);
    for (let b = 1; b <= 3; b++) {
      g.fillStyle = '#0B1016';
      g.fillRect(px + (280 * b) / 4 - 5, 355, 10, 350);
    }
  }
  // Heavy thick horizontal iron sliding bolt ("içeriden sürgülü")
  drawPanelRect(g, 385, 920, 310, 42, '#535F6A', 4);
  drawPanelRect(g, 370, 905, 50, 72, '#343D46', 3);
  drawPanelRect(g, 660, 905, 50, 72, '#343D46', 3);
  drawPanelRect(g, 515, 875, 28, 95, '#6C7884', 3.5);
}

// ---------------------------------------------------------------------------
// 4. FLASHBACK DESK: FAMILY PHOTO, 550.000 TL INVOICE, +250.000 TL PHONE, BRASS KEY
// ---------------------------------------------------------------------------
function drawDeskBackdrop(g: CanvasRenderingContext2D) {
  // Warm dim room wall + wood table
  const bg = g.createLinearGradient(0, 0, 0, 1120);
  bg.addColorStop(0, '#0E0B0A');
  bg.addColorStop(1, '#1F1712');
  g.fillStyle = bg;
  g.fillRect(0, 0, GASILHANE_W, 1120);

  // Overhead warm tungsten desk-lamp pool
  const glow = g.createRadialGradient(540, 480, 30, 540, 780, 620);
  glow.addColorStop(0, 'rgba(255,200,120,0.28)');
  glow.addColorStop(1, 'rgba(40,24,14,0)');
  g.fillStyle = glow;
  g.fillRect(0, 120, GASILHANE_W, 1120);

  // Heavy oak tabletop
  const desk = g.createLinearGradient(0, 960, 0, GASILHANE_H);
  desk.addColorStop(0, '#462D1E');
  desk.addColorStop(0.5, '#352115');
  desk.addColorStop(1, '#22140C');
  g.fillStyle = desk;
  g.fillRect(0, 960, GASILHANE_W, GASILHANE_H - 960);
  g.strokeStyle = '#120A05';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(0, 960);
  g.lineTo(GASILHANE_W, 960);
  g.stroke();
}

function drawSceneEvMasaFoto(g: CanvasRenderingContext2D, t: number) {
  drawDeskBackdrop(g);

  // Left: Signed night-watch contract paper & pen
  g.save();
  g.translate(315, 1165);
  g.rotate(-0.06);
  drawPanelRect(g, -185, -220, 370, 440, '#D4CBB8', 3.5);
  g.fillStyle = '#1D1B18';
  g.font = '900 28px "Segoe UI", sans-serif';
  g.textAlign = 'center';
  g.fillText('NÖBET SÖZLEŞMESİ', 0, -165);
  g.fillStyle = '#4A433A';
  for (let i = 0; i < 6; i++) {
    g.fillRect(-145, -110 + i * 38, 290, 6);
  }
  // Ink signature scribble
  g.strokeStyle = '#14234A';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(-70, 152);
  g.bezierCurveTo(-30, 125, 15, 175, 85, 140);
  g.stroke();
  g.restore();

  // Right/Top: Framed photo of Mother + Little Sister Zeynep on the desk
  g.save();
  g.translate(745, 760);
  drawPanelRect(g, -185, -230, 370, 450, '#2B1B12', 5);
  drawPanelRect(g, -155, -200, 310, 390, '#6B7E8C', 3);
  // Mother portrait silhouette + head scarf
  g.fillStyle = '#473642';
  g.beginPath();
  g.arc(-48, -32, 46, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#C9A48C';
  g.beginPath();
  g.arc(-48, -28, 34, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#382B34';
  g.fillRect(-98, 12, 100, 175);
  // Little sister Zeynep beside mother
  g.fillStyle = '#C9A48C';
  g.beginPath();
  g.arc(54, 18, 26, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#3B5468';
  g.fillRect(14, 46, 80, 141);
  // Gentle smiles
  g.strokeStyle = '#2A1A14';
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(-48, -18, 12, 0.2, Math.PI - 0.2);
  g.stroke();
  g.beginPath();
  g.arc(54, 24, 9, 0.2, Math.PI - 0.2);
  g.stroke();
  g.restore();

  void t;
}

function drawSceneHastaneFaturasi(g: CanvasRenderingContext2D, t: number) {
  drawDeskBackdrop(g);
  g.save();
  g.translate(540, 880);
  g.rotate(-0.025 + Math.sin(t * 2.2) * 0.006);
  drawPanelRect(g, -330, -390, 660, 780, '#DCD4C2', 4);
  // Red hospital header strip
  g.fillStyle = '#8F1A24';
  g.fillRect(-330, -390, 660, 82);
  g.fillStyle = '#FFF6EC';
  g.font = '900 34px "Segoe UI", sans-serif';
  g.textAlign = 'center';
  g.fillText('HASTANE AMELİYAT FATURASI', 0, -336);

  g.fillStyle = '#2A2520';
  g.font = 'bold 28px monospace';
  g.textAlign = 'left';
  g.fillText('HASTA: ZEYNEP (KIZ KARDEŞ)', -275, -225);
  g.fillText('İŞLEM: ACİL KALP AMELİYATI', -275, -172);
  g.fillRect(-275, -135, 550, 3);
  g.fillText('TOPLAM ÖDEME TUTARI:', -275, -60);

  // Highlighted 550.000 TL stamp box
  drawPanelRect(g, -240, 12, 480, 130, '#EAE1CE', 4, '#8F1A24');
  g.fillStyle = '#B81B2A';
  g.font = '900 72px Impact, sans-serif';
  g.textAlign = 'center';
  g.fillText('550.000 TL', 0, 102);

  g.fillStyle = '#751822';
  g.font = '900 32px Impact, sans-serif';
  g.fillText('ÖDEME BEKLİYOR · ACİL', 0, 238);
  g.restore();
}

function drawSceneTelefonTransfer(g: CanvasRenderingContext2D, localT: number, t: number) {
  drawDeskBackdrop(g);
  // Smartphone centered on desk lighting up when transfer arrives
  const px = 540;
  const py = 860;
  drawPanelRect(g, px - 210, py - 390, 420, 780, '#13161D', 6, '#050608');
  drawPanelRect(g, px - 188, py - 355, 376, 710, '#162032', 2);

  // Clock on lock screen
  g.fillStyle = '#DDE6F0';
  g.font = '900 74px "Segoe UI", sans-serif';
  g.textAlign = 'center';
  g.fillText('18:42', px, py - 215);

  // Notification pop
  const pop = easeOutBack(clamp(localT / 0.35, 0, 1));
  g.save();
  g.translate(px, py - 35);
  g.scale(pop, pop);
  drawPanelRect(g, -170, -85, 340, 175, '#193629', 3.5, '#3AD17A');
  g.fillStyle = '#6CF29E';
  g.font = '900 24px "Segoe UI", sans-serif';
  g.textAlign = 'left';
  g.fillText('GELEN HAVALE BİLDİRİMİ', -144, -44);
  g.fillStyle = '#FFFFFF';
  g.font = '900 44px Impact, sans-serif';
  g.fillText('+250.000 TL', -144, 14);
  g.fillStyle = '#B7E4C7';
  g.font = 'bold 22px "Segoe UI", sans-serif';
  g.fillText('Gönderen: Salih Bey (Peşin)', -144, 58);
  g.restore();

  // Gentle screen glow
  const sg = g.createRadialGradient(px, py, 40, px, py, 320);
  sg.addColorStop(0, `rgba(60,210,120,${(0.14 + 0.04 * Math.sin(t * 5)).toFixed(2)})`);
  sg.addColorStop(1, 'rgba(20,40,30,0)');
  g.fillStyle = sg;
  g.fillRect(px - 320, py - 320, 640, 640);
}

function drawScenePirincAnahtar(g: CanvasRenderingContext2D, localT: number, t: number) {
  drawDeskBackdrop(g);
  // Hand releasing / brass key landing & gleaming on wooden desk
  const drop = easeOutCubic(clamp(localT / 0.65, 0, 1));
  const ky = lerp(740, 1085, drop);
  const krot = lerp(-0.45, 0.16, drop);

  // Key shadow
  g.fillStyle = 'rgba(0,0,0,0.52)';
  g.beginPath();
  g.ellipse(540, 1118, 120 * drop + 20, 24, 0, 0, Math.PI * 2);
  g.fill();

  drawBrassKeyProp(g, 540, ky, 3.3, krot);

  // Subtle gold rim gleam sweeping across brass teeth
  const gleamX = 480 + ((t * 140) % 160);
  g.fillStyle = 'rgba(255,244,180,0.45)';
  g.beginPath();
  g.arc(gleamX, ky, 14, 0, Math.PI * 2);
  g.fill();
}

// ---------------------------------------------------------------------------
// 5. SALİH BEY BRIEFING (LIP-SYNCED SPEAKING + TESPİH)
// ---------------------------------------------------------------------------
function drawSceneMudurOfis(
  g: CanvasRenderingContext2D,
  t: number,
  salihTalking: boolean,
  salihTalkAmp: number,
  warnPose: boolean
) {
  const floorY = 1450;
  // Wood-paneled municipal cemetery office
  const wall = g.createLinearGradient(0, 0, 0, floorY);
  wall.addColorStop(0, '#13161C');
  wall.addColorStop(0.6, '#232830');
  wall.addColorStop(1, '#191B20');
  g.fillStyle = wall;
  g.fillRect(0, 0, GASILHANE_W, floorY);

  // Wood wainscoting panels + warm sconce
  drawPanelRect(g, 0, 920, GASILHANE_W, floorY - 920, '#2B1E16', 3);
  const lamp = g.createRadialGradient(540, 380, 25, 540, 640, 620);
  lamp.addColorStop(0, 'rgba(245,195,115,0.22)');
  lamp.addColorStop(1, 'rgba(20,24,32,0)');
  g.fillStyle = lamp;
  g.fillRect(0, 120, GASILHANE_W, floorY - 120);

  // Window with night cypress trees outside
  drawPanelRect(g, 130, 260, 280, 400, '#070E18', 5);
  g.strokeStyle = '#2B1E16';
  g.lineWidth = 8;
  g.strokeRect(270, 260, 2, 400);
  g.strokeRect(130, 460, 280, 2);

  // Office floor
  drawPanelRect(g, 0, floorY, GASILHANE_W, GASILHANE_H - floorY, '#1C1410', 3);

  // Emre standing on left listening attentively
  drawGasilhaneChar(g, GASILHANE_CHARS.emre, {
    x: 290,
    y: floorY + 12,
    t,
    face: 0.55,
    pose: 'hold_key',
    emotion: warnPose ? 'worried' : 'tired',
    customScale: 0.96,
    drawHeldKey: true,
  });

  // Salih Bey standing on right facing Emre, speaking with real lip-sync + amber tespih!
  drawGasilhaneChar(g, GASILHANE_CHARS.salih, {
    x: 720,
    y: floorY + 14,
    t,
    face: 0.65,
    flip: true,
    pose: warnPose ? 'warn' : 'tespih',
    emotion: warnPose ? 'stern' : 'neutral',
    isTalking: salihTalking,
    talkAmp: salihTalkAmp,
    mouthEnabled: true,
    customScale: 1.04,
    drawHeldTespih: !warnPose,
  });
}

// ---------------------------------------------------------------------------
// 6. THREE RULES CARDS + ILLUSTRATED VIGNETTES
// ---------------------------------------------------------------------------
function drawSceneKuralKarti(
  g: CanvasRenderingContext2D,
  ruleNum: 1 | 2 | 3,
  localT: number,
  t: number
) {
  // Dark thriller background
  g.fillStyle = '#090D14';
  g.fillRect(0, 0, GASILHANE_W, GASILHANE_H);

  // Top Parchment Rule Header Card
  const pop = easeOutBack(clamp(localT / 0.25, 0, 1));
  g.save();
  g.translate(540, 320);
  g.scale(pop, pop);
  drawPanelRect(g, -455, -165, 910, 310, '#E0D1B1', 5, '#12100E');
  g.fillStyle = '#8F1622';
  g.font = '900 44px Impact, sans-serif';
  g.textAlign = 'center';
  g.fillText(`GASİLHANE TÖRESİ · KURAL ${ruleNum}`, 0, -92);

  g.fillStyle = '#181410';
  g.font = '900 38px "Segoe UI", sans-serif';
  if (ruleNum === 1) {
    g.fillText('Şafak ezanından önce kimliksiz', 0, -14);
    g.fillText('cenazenin YÜZ ÖRTÜSÜNÜ ASLA AÇMA!', 0, 44);
  } else if (ruleNum === 2) {
    g.fillText('Kazan dairesi susarsa İÇERİ GİRME,', 0, -14);
    g.fillText('sadece duvardaki vanayı SOLA ÇEVİR!', 0, 44);
  } else {
    g.fillText('"Emaneti almaya geldik" diyene', 0, -14);
    g.fillText('KAPIYI AÇMA! Resmi araç gündüz gelir.', 0, 44);
  }
  g.restore();

  // Bottom Large Live Illustrated Rule Frame (y = 530..1380)
  drawPanelRect(g, 85, 535, 910, 845, '#121B22', 4, '#2A3846');
  g.save();
  g.beginPath();
  g.rect(87, 537, 906, 841);
  g.clip();

  if (ruleNum === 1) {
    drawTenesirAndCenaze(g, 540, 1280, t, { scale: 1.04 });
    // Sleeved arm & articulated hand reaching toward face shroud beneath prohibition sign
    const hx = 344 + Math.sin(t * 3) * 10;
    const hy = 758 + Math.cos(t * 3) * 8;
    g.strokeStyle = '#0B101A';
    g.lineWidth = 38;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(hx - 230, hy - 230);
    g.lineTo(hx - 26, hy - 26);
    g.stroke();
    g.strokeStyle = GASILHANE_CHARS.emre.coat;
    g.lineWidth = 30;
    g.stroke();
    // Skin hand + fingers
    g.fillStyle = GASILHANE_CHARS.emre.skin;
    g.strokeStyle = '#14100E';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(hx, hy, 22, 16, 0.78, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    for (let f = -1; f <= 2; f++) {
      g.beginPath();
      g.roundRect(hx + 8 + f * 5, hy + 6 - f * 4, 18, 9, 4);
      g.fill();
      g.stroke();
    }
    // Red prohibition emblem
    g.strokeStyle = GASILHANE_PAL.bloodBright;
    g.lineWidth = 14;
    g.beginPath();
    g.arc(375, 865, 86, 0, Math.PI * 2);
    g.moveTo(315, 805);
    g.lineTo(435, 925);
    g.stroke();
  } else if (ruleNum === 2) {
    // Red boiler corridor + spinning counterclockwise arrow around wall valve
    g.fillStyle = '#181014';
    g.fillRect(85, 535, 910, 845);
    const rg = g.createRadialGradient(300, 740, 30, 300, 840, 420);
    rg.addColorStop(0, 'rgba(210,30,45,0.34)');
    rg.addColorStop(1, 'rgba(20,10,14,0)');
    g.fillStyle = rg;
    g.fillRect(85, 535, 910, 845);
    // Pipe & brass/red wheel
    drawPanelRect(g, 480, 535, 42, 845, '#3E2B24', 3);
    drawPanelRect(g, 85, 890, 910, 38, '#3B2822', 3);
    const vx = 670;
    const vy = 908;
    g.save();
    g.translate(vx, vy);
    g.rotate(-t * 1.8);
    g.strokeStyle = '#B82830';
    g.lineWidth = 18;
    g.beginPath();
    g.arc(0, 0, 96, 0, Math.PI * 2);
    g.stroke();
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(a) * 94, Math.sin(a) * 94);
      g.stroke();
    }
    g.restore();
    // Gold counterclockwise arrow ("SOLA ÇEVİR")
    g.strokeStyle = GASILHANE_PAL.gold;
    g.lineWidth = 12;
    g.beginPath();
    g.arc(vx, vy, 146, -0.3, Math.PI + 0.5, true);
    g.stroke();
  } else {
    // Split night iron gate vs daytime official van
    drawPanelRect(g, 115, 575, 415, 765, '#192E26', 4);
    drawPanelRect(g, 155, 625, 335, 290, '#0D1824', 3);
    // Silhouettes behind frosted glass
    g.fillStyle = '#04060B';
    g.beginPath();
    g.arc(255, 760, 36, 0, Math.PI * 2);
    g.arc(385, 750, 38, 0, Math.PI * 2);
    g.fill();
    g.fillRect(210, 798, 90, 117);
    g.fillRect(338, 790, 94, 125);
    // Red X over night opening
    g.strokeStyle = GASILHANE_PAL.bloodBright;
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(220, 1020);
    g.lineTo(420, 1210);
    g.moveTo(420, 1020);
    g.lineTo(220, 1210);
    g.stroke();

    // Right: Daytime sky + white municipal van ("RESMİ ARAÇ GÜNDÜZ")
    drawPanelRect(g, 550, 575, 415, 765, '#6288A8', 4);
    drawPanelRect(g, 550, 1120, 415, 220, '#363D44', 3);
    // Sun
    g.fillStyle = '#FFE48A';
    g.beginPath();
    g.arc(870, 675, 48, 0, Math.PI * 2);
    g.fill();
    // Official municipal funeral vehicle
    drawPanelRect(g, 600, 945, 305, 165, '#DFE5EA', 4);
    drawPanelRect(g, 615, 965, 96, 62, '#283E52', 3);
    g.fillStyle = '#18242E';
    g.font = 'bold 20px "Segoe UI", sans-serif';
    g.textAlign = 'center';
    g.fillText('BELEDİYE', 808, 1025);
    for (const wx of [665, 845]) {
      g.fillStyle = '#15181E';
      g.beginPath();
      g.arc(wx, 1115, 34, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 7. NIGHTS 1-6 TALLY & NIGHT 3 BOILER ROOM VALVE TURN
// ---------------------------------------------------------------------------
function drawSceneAltiGeceTakvim(g: CanvasRenderingContext2D, t: number, markSeventh: boolean) {
  const floorY = 1450;
  drawMorgueTiledBackdrop(g, t, { floorY, showClock: false, showSign: false, showBoltDoorLeft: false, showFaucet: false });

  // Wall slate tally plaque
  drawPanelRect(g, 195, 420, 690, 440, '#1B252C', 5);
  g.fillStyle = '#9BA8B0';
  g.font = '900 36px Impact, sans-serif';
  g.textAlign = 'center';
  g.fillText('NÖBET ÇİZELGESİ', 540, 490);

  // 6 calm white chalk tally marks + optional 7th red mark
  for (let i = 0; i < 6; i++) {
    const tx = 285 + i * 74;
    g.strokeStyle = i === 4 ? '#D6DCDF' : '#C8D2D8';
    g.lineWidth = 10;
    g.lineCap = 'round';
    g.beginPath();
    if (i === 4) {
      g.moveTo(270, 725);
      g.lineTo(595, 575);
    } else {
      g.moveTo(tx, 560);
      g.lineTo(tx, 740);
    }
    g.stroke();
  }
  if (markSeventh) {
    g.strokeStyle = GASILHANE_PAL.bloodBright;
    g.lineWidth = 13;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(775, 550);
    g.lineTo(775, 760);
    g.stroke();
    g.fillStyle = GASILHANE_PAL.bloodBright;
    g.font = '900 42px Impact, sans-serif';
    g.fillText('7. GECE', 775, 818);
  }

  drawGasilhaneChar(g, GASILHANE_CHARS.emre, {
    x: 420,
    y: floorY + 12,
    t,
    face: 0.35,
    pose: 'hold_flashlight',
    emotion: markSeventh ? 'terrified' : 'tired',
    customScale: 0.94,
    drawHeldFlashlight: true,
    flashlightAngle: -0.22,
    flashlightLit: true,
  });
}

function drawSceneKazanKoridor(
  g: CanvasRenderingContext2D,
  localT: number,
  t: number,
  turningValve: boolean
) {
  const floorY = 1460;
  // Dark peeling gray concrete corridor + red emergency exit light
  const bg = g.createLinearGradient(0, 0, 0, floorY);
  bg.addColorStop(0, '#100C10');
  bg.addColorStop(0.55, '#1D181C');
  bg.addColorStop(1, '#120E12');
  g.fillStyle = bg;
  g.fillRect(0, 0, GASILHANE_W, floorY);

  // Dark boiler doorway on left (Emre NEVER enters!)
  drawPanelRect(g, 85, 420, 320, floorY - 420, '#040508', 5);
  drawPanelRect(g, 115, 340, 260, 56, '#480D12', 3);
  g.fillStyle = '#FF5462';
  g.font = '900 26px Impact, sans-serif';
  g.textAlign = 'center';
  g.fillText('KAZAN DAİRESİ', 245, 378);

  // Red emergency light fixture glow
  const redPulse = 0.24 + 0.08 * Math.sin(t * 5.2);
  const redGlow = g.createRadialGradient(245, 360, 20, 245, 620, 580);
  redGlow.addColorStop(0, `rgba(220,30,45,${redPulse.toFixed(2)})`);
  redGlow.addColorStop(1, 'rgba(20,5,8,0)');
  g.fillStyle = redGlow;
  g.fillRect(0, 120, GASILHANE_W, floorY - 120);

  // Rusty overhead hot-water pipes trembling during pipe_groan
  const vibe = turningValve ? Math.sin(t * 48) * 3.5 : 0;
  for (const py of [210, 275]) {
    drawPanelRect(g, 0, py + vibe, GASILHANE_W, 34, '#4B2E24', 3);
    drawPanelRect(g, 380, py - 6 + vibe, 26, 46, '#2D1D17', 2.5);
    drawPanelRect(g, 760, py - 6 + vibe, 26, 46, '#2D1D17', 2.5);
  }
  drawPanelRect(g, 710, 275 + vibe, 38, floorY - 275, '#4B2E24', 3);

  // Wall BAR pressure gauge (needle drops to 0 when boiler falls silent)
  const gx = 890;
  const gy = 650;
  g.fillStyle = '#1C2228';
  g.strokeStyle = '#07090C';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(gx, gy, 72, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#D6D4CC';
  g.beginPath();
  g.arc(gx, gy, 56, 0, Math.PI * 2);
  g.fill();
  for (let k = 0; k <= 6; k++) {
    const ta = lerp(-2.4, -0.35, k / 6);
    g.strokeStyle = k === 0 ? '#B81C28' : '#242A30';
    g.lineWidth = k % 2 === 0 ? 3.2 : 2;
    g.beginPath();
    g.moveTo(gx + Math.cos(ta) * 41, gy + Math.sin(ta) * 41);
    g.lineTo(gx + Math.cos(ta) * 51, gy + Math.sin(ta) * 51);
    g.stroke();
  }
  g.fillStyle = '#222830';
  g.font = 'bold 15px monospace';
  g.textAlign = 'center';
  g.fillText('BAR', gx, gy + 32);
  const barDrop = turningValve ? 1 : easeOutCubic(clamp(localT / 1.4, 0, 1));
  const nAng = lerp(-0.5, -2.4, barDrop);
  g.strokeStyle = '#B81C28';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(gx, gy);
  g.lineTo(gx + Math.cos(nAng) * 44, gy + Math.sin(nAng) * 44);
  g.stroke();
  g.fillStyle = '#181D22';
  g.beginPath();
  g.arc(gx, gy, 6, 0, Math.PI * 2);
  g.fill();

  // Floor
  drawPanelRect(g, 0, floorY, GASILHANE_W, GASILHANE_H - floorY, '#141216', 3);

  // Emre outside the doorway (NEVER crossing threshold!) turning the brass/red valve wheel LEFT
  const vx = 725;
  const vy = 1045 + vibe * 0.5;
  const emreX = turningValve ? 572 : 624;
  const emreY = floorY + 14;
  const emreScale = 1.0 * 1.12;

  // Realistic two-stroke counterclockwise turn (-145 deg -> regrip -> -145 deg) so wrists never twist 360 deg!
  let wheelRot = 0;
  let gripAngL = -2.25;
  let gripAngR = 0.75;
  if (turningValve) {
    const p1 = clamp(localT / 1.6, 0, 1);
    const regrip = clamp((localT - 1.6) / 0.45, 0, 1);
    const p2 = clamp((localT - 2.05) / 1.85, 0, 1);
    const stroke1 = easeOutCubic(p1) * -2.35;
    const stroke2 = easeOutCubic(p2) * -2.35;
    wheelRot = stroke1 + stroke2;
    const activeTurn = localT < 1.6 ? stroke1 : localT < 2.05 ? lerp(stroke1, 0, regrip) : stroke2;
    gripAngL = -2.35 + activeTurn;
    gripAngR = 0.78 + activeTurn;
  }

  const toLocal = (wx: number, wy: number) => ({
    x: (wx - emreX) / emreScale,
    y: (wy - emreY) / emreScale,
  });
  const rimL = toLocal(vx + Math.cos(gripAngL) * 72, vy + Math.sin(gripAngL) * 72);
  const rimR = toLocal(vx + Math.cos(gripAngR) * 72, vy + Math.sin(gripAngR) * 72);

  // Large rusty-red & brass valve wheel on outside pipe (drawn behind Emre's gripping hands)
  g.save();
  g.translate(vx, vy);
  g.rotate(wheelRot);
  g.strokeStyle = '#9E2B2A';
  g.lineWidth = 14;
  g.beginPath();
  g.arc(0, 0, 74, 0, Math.PI * 2);
  g.stroke();
  for (let s = 0; s < 4; s++) {
    const a = (s * Math.PI) / 2;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a) * 72, Math.sin(a) * 72);
    g.stroke();
  }
  g.fillStyle = '#B8893A';
  g.beginPath();
  g.arc(0, 0, 18, 0, Math.PI * 2);
  g.fill();
  g.restore();

  if (turningValve) {
    // Counterclockwise gold indicator arc
    g.strokeStyle = 'rgba(255,212,82,0.72)';
    g.lineWidth = 8;
    g.beginPath();
    g.arc(vx, vy, 108, -0.2, Math.PI + 0.3, true);
    g.stroke();
  }

  const emreOpts: DrawGasilhaneCharOpts = {
    x: emreX,
    y: emreY,
    t,
    face: turningValve ? 0.58 : 0.48,
    flip: !turningValve,
    pose: turningValve ? 'valve_two_hands' : 'hold_flashlight',
    emotion: turningValve ? 'stern' : 'terrified',
    customScale: 1.0,
    drawHeldFlashlight: !turningValve,
    flashlightAngle: -0.15,
    flashlightLit: true,
    valveGrip: turningValve ? { lx: rimL.x, ly: rimL.y, rx: rimR.x, ry: rimR.y } : undefined,
  };
  if (!turningValve) {
    const beam = getCharFlashlightTip(GASILHANE_CHARS.emre, { ...emreOpts, beamDist: 420 });
    drawFlashlightCone(g, beam.sx, beam.sy, beam.tx, beam.ty, 0.42, 0.52);
  }
  drawGasilhaneChar(g, GASILHANE_CHARS.emre, emreOpts);
}

// ---------------------------------------------------------------------------
// 8. NIGHT 7 REVEAL, PARALLEL SLEEPING MOTHER, SHROUD PEEL, KOPYA WHISPER, KNOCKS
// ---------------------------------------------------------------------------
function drawSceneNight7Morgue(
  g: CanvasRenderingContext2D,
  t: number,
  opts: {
    kimliksiz?: boolean;
    kafur?: boolean;
    emreWalkP?: number;
    anneSpeakAmp?: number;
    emreReach?: boolean;
  }
) {
  const floorY = 1450;
  drawMorgueTiledBackdrop(g, t, {
    floorY,
    flickerAmt: opts.emreWalkP !== undefined ? 1.0 : 0.35,
    showClock: true,
    clockMinute: 40,
    showSign: true,
    showBoltDoorLeft: true,
  });

  drawTenesirAndCenaze(g, 600, floorY, t, {
    scale: 1.04,
    breathAmp: opts.kafur || opts.emreWalkP !== undefined ? 0.5 + 0.5 * Math.sin(t * 4.0) : 0.25,
    vaporAmp: opts.kafur || opts.emreWalkP !== undefined ? 0.95 : 0.35,
    kimliksizTag: opts.kimliksiz,
  });

  if (opts.emreWalkP !== undefined || opts.emreReach) {
    const walkP = opts.emreWalkP ?? 1;
    const ex = lerp(195, 290, easeOutCubic(walkP));
    const emreOpts: DrawGasilhaneCharOpts = {
      x: ex,
      y: floorY + 18,
      t,
      face: 0.55,
      pose: opts.emreReach ? 'reach_shroud' : 'hold_flashlight',
      emotion: 'terrified',
      walkPhase: walkP * Math.PI * 3,
      walkAmp: walkP < 0.96 && !opts.emreReach ? 1 : 0,
      customScale: 0.94,
      drawHeldFlashlight: true,
      flashlightAngle: -0.18,
      flashlightLit: true,
    };
    const beam = getCharFlashlightTip(GASILHANE_CHARS.emre, { ...emreOpts, beamDist: 420 });
    drawFlashlightCone(g, beam.sx, beam.sy, beam.tx, beam.ty, 0.38, 0.52);
    drawGasilhaneChar(g, GASILHANE_CHARS.emre, emreOpts);
  }

  if (opts.anneSpeakAmp && opts.anneSpeakAmp > 0.05) {
    const wave = (t * 1.7) % 1;
    g.strokeStyle = `rgba(175,220,248,${((1 - wave) * 0.55).toFixed(2)})`;
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(365, floorY - 360, 44 + wave * 120, 32 + wave * 90, 0, 0, Math.PI * 2);
    g.stroke();
  }

  drawColdVaporOverlay(g, t, floorY, opts.kafur ? 0.92 : 0.55);
}

function drawSceneEvYatakAnne(g: CanvasRenderingContext2D, t: number) {
  // Parallel cutaway: Emre's real mother sleeping peacefully at home at 02:40!
  const bg = g.createLinearGradient(0, 0, 0, 1450);
  bg.addColorStop(0, '#121015');
  bg.addColorStop(1, '#221C1A');
  g.fillStyle = bg;
  g.fillRect(0, 0, GASILHANE_W, GASILHANE_H);

  // Soft bedside nightlight
  const glow = g.createRadialGradient(845, 760, 15, 760, 880, 560);
  glow.addColorStop(0, 'rgba(255,195,120,0.34)');
  glow.addColorStop(1, 'rgba(20,16,18,0)');
  g.fillStyle = glow;
  g.fillRect(0, 240, GASILHANE_W, 1200);

  // Nightstand & bedside digital clock reading 02:40
  drawPanelRect(g, 765, 920, 210, 480, '#2E1F16', 3.5);
  drawPanelRect(g, 795, 845, 150, 72, '#101418', 3);
  g.fillStyle = '#E87058';
  g.font = '900 42px monospace';
  g.textAlign = 'center';
  g.fillText('02:40', 870, 895);

  // Horizontal wooden bed & soft pillow on left
  drawPanelRect(g, 115, 900, 34, 520, '#362318', 3.5);
  drawPanelRect(g, 145, 1080, 610, 120, '#B9AFA0', 3.5);
  drawPanelRect(g, 145, 1200, 610, 220, '#362318', 3.5);
  // Pillow
  g.fillStyle = '#DCD4C8';
  g.strokeStyle = '#181412';
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(160, 1025, 155, 62, 22);
  g.fill();
  g.stroke();

  // Mother's peaceful sleeping head on pillow (eyesClosed: true!)
  g.save();
  g.translate(238, 1022);
  g.scale(1.06, 1.06);
  g.rotate(-0.18);
  drawCharHead(g, GASILHANE_CHARS.anne, {
    face: 0.25,
    emotion: 'neutral',
    isTalking: false,
    talkAmp: 0,
    mouthEnabled: false,
    darkSilhouette: false,
    eyesClosed: true,
    lineCol: '#161214',
  });
  g.restore();

  // Warm quilted blanket gently breathing
  const b = Math.sin(t * 2.0) * 4;
  drawPanelRect(g, 295, 1035 - b, 455, 145 + b, '#5A3A44', 3.5);
}

function drawDetailedGrippingHand(
  g: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  dir: -1 | 1,
  trem: number
) {
  g.save();
  g.translate(hx, hy);
  g.rotate(dir * 0.14);

  // Navy fleece cuff & forearm entering cleanly from off-screen lower corner
  g.strokeStyle = '#0F1522';
  g.lineWidth = 68;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(dir * 320, 680);
  g.lineTo(dir * 42, 68);
  g.stroke();
  g.strokeStyle = GASILHANE_CHARS.emre.coat;
  g.lineWidth = 56;
  g.stroke();

  // Wrist & Palm
  g.fillStyle = GASILHANE_CHARS.emre.skin;
  g.strokeStyle = '#120E0C';
  g.lineWidth = 3.5;
  g.beginPath();
  g.roundRect(-28, -32, 56, 98, 22);
  g.fill();
  g.stroke();

  // Articulated 4 fingers curling inward over the shroud fold
  const fOffsets = [-32, -12, 8, 28];
  for (let i = 0; i < fOffsets.length; i++) {
    const fy = fOffsets[i];
    const fx = -dir * (22 + (i === 1 || i === 2 ? 10 : 4));
    g.fillStyle = i % 2 === 0 ? GASILHANE_CHARS.emre.skin : '#BC9174';
    g.beginPath();
    g.roundRect(fx - 16, fy - 9, 32, 18, 9);
    g.fill();
    g.stroke();
  }

  // Opposing thumb bracing outer cotton fold
  g.fillStyle = GASILHANE_CHARS.emre.skin;
  g.beginPath();
  g.ellipse(dir * 16 + trem * 0.2, -36, 15, 24, dir * 0.45, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  g.restore();
}

function drawSceneKefenMakroArala(g: CanvasRenderingContext2D, localT: number, t: number) {
  // Macro top-down view: Veined wet marble slab beneath, full-drape cotton shroud peeled apart!
  const mBg = g.createLinearGradient(0, 0, GASILHANE_W, GASILHANE_H);
  mBg.addColorStop(0, '#444F59');
  mBg.addColorStop(0.5, '#596570');
  mBg.addColorStop(1, '#37414A');
  g.fillStyle = mBg;
  g.fillRect(0, 0, GASILHANE_W, GASILHANE_H);

  const openP = easeOutCubic(clamp(localT / 1.45, 0, 1));
  const split = openP * 215;

  // Shroud lower torso & wrapped shoulders beneath the open hood
  g.fillStyle = '#9BA6B0';
  g.strokeStyle = '#182028';
  g.lineWidth = 4;
  g.beginPath();
  g.ellipse(540, 1460, 440, 480, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Exposed pale face beneath (shroud hood shadow framing pale face)
  g.fillStyle = '#1D242C';
  g.beginPath();
  g.ellipse(540, 860, 235, 315, 0, 0, Math.PI * 2);
  g.fill();

  g.save();
  g.translate(540, 860);
  g.scale(3.8, 3.8);
  drawCharHead(g, GASILHANE_CHARS.kopya, {
    face: 0,
    emotion: 'neutral',
    isTalking: false,
    talkAmp: 0,
    mouthEnabled: false,
    darkSilhouette: false,
    eyesClosed: true,
    lineCol: '#12151C',
  });
  g.restore();

  // Left & Right wet white shroud flaps draping seamlessly over full frame height
  for (const dir of [-1, 1] as const) {
    g.fillStyle = '#B8C2CC';
    g.strokeStyle = '#182028';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(540 + dir * Math.max(0, split - 25), -20);
    g.lineTo(540 + dir * 580, -20);
    g.lineTo(540 + dir * 580, 1940);
    g.lineTo(540 + dir * Math.max(0, split - 25), 1940);
    g.quadraticCurveTo(540 + dir * (split + 58), 890, 540 + dir * Math.max(0, split - 25), -20);
    g.closePath();
    g.fill();
    g.stroke();

    // Bunched cotton fold ridge under fingers
    g.strokeStyle = '#73808C';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(540 + dir * (split + 10), 120);
    g.quadraticCurveTo(540 + dir * (split + 54), 890, 540 + dir * (split + 10), 1780);
    g.stroke();
  }

  // Trembling anatomical hands gripping the left & right cloth edges
  const trem = Math.sin(t * 36) * 4;
  for (const dir of [-1, 1] as const) {
    const hx = 540 + dir * (split + 34) + trem * dir;
    const hy = 900 + Math.cos(t * 29) * 3.5;
    drawDetailedGrippingHand(g, hx, hy, dir, trem);
  }
}

function drawSceneKopyaYuz(
  g: CanvasRenderingContext2D,
  t: number,
  opts: {
    eyesOpen: boolean;
    smirk: boolean;
    isTalking: boolean;
    talkAmp: number;
    mouthEnabled: boolean;
  }
) {
  // Intense close-up inside damp cotton kefen hood framing Kopya's identical pale face!
  g.fillStyle = '#53606C';
  g.fillRect(0, 0, GASILHANE_W, GASILHANE_H);

  // Draped wet cotton shroud folds framing the head from all sides
  const hoodGrad = g.createRadialGradient(540, 830, 210, 540, 830, 580);
  hoodGrad.addColorStop(0, '#444F5A');
  hoodGrad.addColorStop(0.55, '#9DA8B2');
  hoodGrad.addColorStop(1, '#68737E');
  g.fillStyle = hoodGrad;
  g.fillRect(0, 0, GASILHANE_W, GASILHANE_H);

  // Shroud neckline cloth folds
  g.fillStyle = '#B4BEC8';
  g.strokeStyle = '#182028';
  g.lineWidth = 4;
  g.beginPath();
  g.ellipse(540, 835, 305, 395, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  g.fillStyle = '#1E252E';
  g.beginPath();
  g.ellipse(540, 835, 250, 330, 0, 0, Math.PI * 2);
  g.fill();

  // Kopya's full detailed Toros head scaled crisp & centered!
  g.save();
  g.translate(540, 825);
  g.scale(4.15, 4.15);
  drawCharHead(g, GASILHANE_CHARS.kopya, {
    face: 0,
    emotion: opts.smirk ? 'smirk' : 'neutral',
    isTalking: opts.isTalking,
    talkAmp: opts.talkAmp,
    mouthEnabled: opts.mouthEnabled,
    darkSilhouette: false,
    eyesClosed: !opts.eyesOpen,
    lineCol: '#11141C',
  });
  g.restore();

  // Icy whisper breath mist when Kopya speaks ("Sakın açma, seni almaya geldiler.")
  if (opts.isTalking) {
    for (let i = 0; i < 4; i++) {
      const vp = (t * 0.9 + i * 0.24) % 1;
      const vx = 540 + Math.sin(t * 4 + i) * 28;
      const vy = 985 - vp * 90;
      const vr = 36 + vp * 74;
      const vg = g.createRadialGradient(vx, vy, 8, vx, vy, vr);
      vg.addColorStop(0, `rgba(195,228,248,${(0.32 * (1 - vp)).toFixed(2)})`);
      vg.addColorStop(1, 'rgba(195,228,248,0)');
      g.fillStyle = vg;
      g.beginPath();
      g.arc(vx, vy, vr, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function drawSceneDemirKapiDisari(
  g: CanvasRenderingContext2D,
  t: number,
  knockAge: number,
  outsideTalking: boolean,
  talkAmp: number
) {
  const floorY = 1460;
  // Dark night morgue entry framing the heavy green double iron gate with frosted glass
  g.fillStyle = '#080D12';
  g.fillRect(0, 0, GASILHANE_W, GASILHANE_H);

  // Cold moonlight spilling through the frosted upper panes
  const moonSpill = g.createRadialGradient(540, 560, 40, 540, 620, 560);
  moonSpill.addColorStop(0, 'rgba(130,170,210,0.28)');
  moonSpill.addColorStop(1, 'rgba(10,16,24,0)');
  g.fillStyle = moonSpill;
  g.fillRect(0, 120, GASILHANE_W, 1300);

  const bow = knockAge >= 0 && knockAge < 0.36 ? Math.sin(knockAge * 82) * 14 : 0;
  drawPanelRect(g, 135 + bow, 250, 810, 1210, '#182C25', 5);
  drawPanelRect(g, 536 + bow, 250, 8, 1210, '#0C1412', 2);

  // Frosted upper panes revealing two tall black-overcoat silhouettes & cypress silhouettes outside!
  for (const [px, silX] of [
    [185, 325],
    [565, 725],
  ] as const) {
    const pw = 330;
    const ph = 450;
    const py = 320;
    g.save();
    g.beginPath();
    g.rect(px + bow, py, pw, ph);
    g.clip();
    g.fillStyle = '#0F1C2A';
    g.fillRect(px + bow, py, pw, ph);

    // Tall black-overcoat silhouette ("uzun siyah paltolu iki uzun siluet")
    const sway = Math.sin(t * 2.5 + silX) * 5;
    g.fillStyle = '#03050A';
    g.beginPath();
    g.arc(silX + bow + sway, py + 150, 44, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(silX - 82 + bow + sway, py + ph);
    g.lineTo(silX - 66 + bow + sway, py + 205);
    g.quadraticCurveTo(silX + bow + sway, py + 185, silX + 66 + bow + sway, py + 205);
    g.lineTo(silX + 82 + bow + sway, py + ph);
    g.closePath();
    g.fill();

    // Raised fists banging against glass on knock or speech
    if (knockAge >= 0 || outsideTalking) {
      g.fillStyle = '#03050A';
      g.beginPath();
      g.arc(silX + (silX < 540 ? 48 : -48) + bow, py + 275 + Math.sin(t * 18) * 8, 22, 0, Math.PI * 2);
      g.fill();
    }

    // Frosted glass streaks
    g.fillStyle = 'rgba(180,210,235,0.12)';
    g.fillRect(px + bow, py, pw, ph);
    g.restore();

    // Iron bars over frosted pane
    g.strokeStyle = '#090D12';
    g.lineWidth = 10;
    g.strokeRect(px + bow, py, pw, ph);
    for (let b = 1; b <= 3; b++) {
      g.fillStyle = '#0A0F14';
      g.fillRect(px + bow + (pw * b) / 4 - 5, py, 10, ph);
    }
  }

  // Heavy sliding iron bolt vibrating
  drawPanelRect(g, 385 + bow, 955, 310, 40, '#4E5964', 4);
  drawPanelRect(g, 515 + bow, 912, 26, 92, '#6A7682', 3);

  // Knock impact shockwave rings ("GÜM! GÜM! GÜM!")
  if (knockAge >= 0 && knockAge < 0.42) {
    const kp = knockAge / 0.42;
    g.strokeStyle = `rgba(255,64,78,${((1 - kp) * 0.85).toFixed(2)})`;
    g.lineWidth = 8 * (1 - kp) + 2;
    g.beginPath();
    g.arc(540, 560, 45 + kp * 340, 0, Math.PI * 2);
    g.stroke();
  }

  // Acoustic shout waves when outside voice speaks ("Aç kapıyı bekçi! Emaneti almaya geldik!")
  if (outsideTalking) {
    for (let r = 0; r < 3; r++) {
      const rp = (t * 2.1 + r * 0.33) % 1;
      g.strokeStyle = `rgba(255,56,75,${((1 - rp) * (0.42 + talkAmp * 0.35)).toFixed(2)})`;
      g.lineWidth = 5;
      g.beginPath();
      g.arc(540, 520, 60 + rp * 260, 0, Math.PI * 2);
      g.stroke();
    }
  }

  drawPanelRect(g, 0, floorY, GASILHANE_W, GASILHANE_H - floorY, '#10181D', 3);
}

// ---------------------------------------------------------------------------
// 9. FINAL DILEMMA + TOROS "SEN SEÇ" A/B CHOICE CARDS
// ---------------------------------------------------------------------------
function drawSceneFinalIkilem(g: CanvasRenderingContext2D, t: number) {
  const floorY = 985;
  drawMorgueTiledBackdrop(g, t, {
    floorY,
    flickerAmt: 0.55,
    showClock: false,
    showSign: true,
    showBoltDoorLeft: true,
    showFaucet: false,
    doorKnockAge: t % 3.2 < 0.35 ? t % 3.2 : -1,
  });

  const aFocus = t >= 128.25 && t < 132.15;
  const bFocus = t >= 132.15 && t < 134.5;

  // Left highlight aura (Iron Gate)
  if (aFocus) {
    const gA = g.createRadialGradient(165, 690, 20, 165, 690, 280);
    gA.addColorStop(0, 'rgba(255,212,82,0.28)');
    gA.addColorStop(1, 'rgba(255,212,82,0)');
    g.fillStyle = gA;
    g.fillRect(0, 380, 440, 620);
  }

  // Right: Marble teneşir with uncovered grinning Kopya
  drawTenesirAndCenaze(g, 775, floorY, t, {
    scale: 0.66,
    breathAmp: 0.4,
    vaporAmp: 0.85,
    facePeel: 1.0,
    kopyaEyesOpen: 1.0,
    kopyaSmirk: 1.0,
  });

  if (bFocus) {
    const gB = g.createRadialGradient(745, 740, 20, 745, 740, 280);
    gB.addColorStop(0, 'rgba(255,56,75,0.28)');
    gB.addColorStop(1, 'rgba(255,56,75,0)');
    g.fillStyle = gB;
    g.fillRect(520, 440, 540, 560);
  }

  // Center Emre torn between Left Gate & Right Shroud
  const lookLeft = aFocus || (!bFocus && Math.sin(t * 2.2) < 0);
  const emreOpts: DrawGasilhaneCharOpts = {
    x: 425,
    y: floorY + 14,
    t,
    face: 0.65,
    flip: lookLeft,
    pose: 'hold_flashlight',
    emotion: 'terrified',
    customScale: 0.72,
    drawHeldFlashlight: true,
    flashlightAngle: -0.28,
    flashlightLit: true,
    drawHeldKey: true,
  };
  const beam = getCharFlashlightTip(GASILHANE_CHARS.emre, { ...emreOpts, beamDist: 330 });
  drawFlashlightCone(g, beam.sx, beam.sy, beam.tx, beam.ty, 0.42, 0.56);
  drawGasilhaneChar(g, GASILHANE_CHARS.emre, emreOpts);
}

function drawChoiceCardsOverlay(g: CanvasRenderingContext2D, t: number) {
  const aActive = t >= 128.25 && t < 132.15;
  const bActive = t >= 132.15 && t < 134.5;

  // Card A (Gold)
  drawPanelRect(
    g,
    90,
    1035,
    900,
    210,
    aActive ? 'rgba(242,193,78,0.24)' : 'rgba(8,12,24,0.92)',
    aActive ? 6 : 4,
    aActive ? GASILHANE_PAL.gold : '#2B385B'
  );
  drawPanelRect(g, 126, 1088, 102, 102, GASILHANE_PAL.gold, 3);
  g.fillStyle = '#14110A';
  g.font = '900 68px Impact, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillText('A', 177, 1164);

  g.fillStyle = '#FFF6DC';
  g.font = 'bold 27px "Segoe UI", sans-serif';
  g.textAlign = 'left';
  g.fillText('Sürgüyü çek ve dışarıdakilerin kim olduğunu gör', 262, 1122);
  g.fillStyle = GASILHANE_PAL.gold;
  g.font = '900 39px Impact, sans-serif';
  g.fillText('DEMİR KAPIYI AÇ VE YÜZLEŞ', 262, 1184);

  // Card B (Crimson Red)
  drawPanelRect(
    g,
    90,
    1272,
    900,
    210,
    bActive ? 'rgba(214,40,57,0.24)' : 'rgba(8,12,24,0.92)',
    bActive ? 6 : 4,
    bActive ? GASILHANE_PAL.bloodBright : '#2B385B'
  );
  drawPanelRect(g, 126, 1325, 102, 102, GASILHANE_PAL.blood, 3);
  g.fillStyle = '#FFFFFF';
  g.font = '900 68px Impact, sans-serif';
  g.textAlign = 'center';
  g.fillText('B', 177, 1401);

  g.fillStyle = '#FFF6DC';
  g.font = 'bold 27px "Segoe UI", sans-serif';
  g.textAlign = 'left';
  g.fillText('Kapıyı açma, içerideki kendi suretini dinle', 262, 1359);
  g.fillStyle = '#FF5C6B';
  g.font = '900 39px Impact, sans-serif';
  g.fillText('KEFENDEKİ KOPYANI KONUŞTUR', 262, 1421);
}

// ---------------------------------------------------------------------------
// 10. @sensec.tv1 ("SEN SEÇ") BOLD DYNAMIC SUBTITLE SYSTEM
// ---------------------------------------------------------------------------
function drawGasilhaneSubtitle(g: CanvasRenderingContext2D, t: number, isChoiceScreen: boolean) {
  let cue: GasilhaneSubtitleCue | null = null;
  for (let i = 0; i < GASILHANE_SUBTITLE_CUES.length; i++) {
    const c = GASILHANE_SUBTITLE_CUES[i];
    if (t >= c.start && t <= c.end) {
      cue = c;
      break;
    }
  }
  if (!cue) return;

  const age = t - cue.start;
  const popScale = lerp(0.9, 1.0, easeOutBack(clamp(age / 0.1, 0, 1)));
  const baseY = isChoiceScreen ? 1665 : 1530;

  g.save();
  g.translate(GASILHANE_W * 0.5, baseY);

  const fontSize = cue.text.length > 28 ? 48 : 56;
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

  // Soft wide readability band (zero pill/box!)
  const scrimH = lines.length * fontSize * 1.45 + 64;
  const scrimGrad = g.createLinearGradient(0, -scrimH * 0.55, 0, scrimH * 0.55);
  scrimGrad.addColorStop(0, 'rgba(3,5,12,0)');
  scrimGrad.addColorStop(0.5, 'rgba(3,5,12,0.58)');
  scrimGrad.addColorStop(1, 'rgba(3,5,12,0)');
  g.fillStyle = scrimGrad;
  g.fillRect(-GASILHANE_W * 0.5, -scrimH * 0.55, GASILHANE_W, scrimH);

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
        g.shadowColor = 'rgba(0,0,0,0.92)';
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
      g.shadowColor = 'rgba(0,0,0,0.92)';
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

function drawOpeningEpisodeBanner(g: CanvasRenderingContext2D, t: number) {
  if (t > 2.8) return;
  const fade = t > 2.3 ? clamp(1 - (t - 2.3) / 0.5, 0, 1) : 1;
  g.save();
  g.globalAlpha = fade;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,0.95)';
  g.shadowBlur = 24;
  g.shadowOffsetY = 7;

  g.font = '900 72px Impact, "Arial Black", sans-serif';
  g.lineWidth = 12;
  g.strokeStyle = '#04060B';
  g.strokeText('GASİLHANE NÖBETİ', 540, 390);
  g.fillStyle = '#D9E4EC';
  g.fillText('GASİLHANE NÖBETİ', 540, 390);

  g.font = '900 48px Impact, "Arial Black", sans-serif';
  g.strokeText('BÖLÜM 1 · ÜÇ TÖRE KURALI', 540, 462);
  g.fillStyle = GASILHANE_PAL.bloodBright;
  g.fillText('BÖLÜM 1 · ÜÇ TÖRE KURALI', 540, 462);
  g.restore();
}

// ---------------------------------------------------------------------------
// 11. MAIN TOROS-STYLE FRAME ORCHESTRATOR
// ---------------------------------------------------------------------------
export function renderGasilhaneFrameTo(
  targetCtx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  shots: GasilhaneShotDef[],
  opts: GasilhaneRenderOptions
): number {
  targetCtx.save();
  if (W !== GASILHANE_W || H !== GASILHANE_H) {
    targetCtx.scale(W / GASILHANE_W, H / GASILHANE_H);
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

  // Camera shake on iron-gate knocks & high-tension horror beats
  let shakeX = 0;
  let shakeY = 0;
  if (knockAge >= 0 && knockAge < 0.36) {
    const mag = (1 - knockAge / 0.36) * 34;
    shakeX = Math.sin(t * 135) * mag;
    shakeY = Math.cos(t * 115) * mag;
  } else if (shot.id === 'g27' || shot.id === 'g28' || shot.id === 'g30' || shot.id === 'g34') {
    shakeX = Math.sin(t * 22) * 2.2;
    shakeY = Math.cos(t * 18) * 2.2;
  }

  const camZoom = lerp(shot.cam.z0, shot.cam.z1, easeOutCubic(p));
  const camPivotX = lerp(shot.cam.px0 ?? 540, shot.cam.px1 ?? 540, p);
  const camPivotY = lerp(shot.cam.py0 ?? 960, shot.cam.py1 ?? 960, p);
  const camPanX = lerp(shot.cam.panX0 ?? 0, shot.cam.panX1 ?? 0, p);
  const whipX = shot.transition === 'whip' && localT < 0.16 ? (1 - easeOutCubic(localT / 0.16)) * 85 : 0;

  targetCtx.fillStyle = GASILHANE_PAL.bgDeep;
  targetCtx.fillRect(0, 0, GASILHANE_W, GASILHANE_H);

  targetCtx.save();
  targetCtx.translate(camPivotX + camPanX + shakeX + whipX, camPivotY + shakeY);
  targetCtx.scale(camZoom, camZoom);
  targetCtx.translate(-camPivotX, -camPivotY);

  switch (shot.set) {
    case 'tas_ve_damla':
      drawSceneTasVeDamla(targetCtx, localT, t);
      break;
    case 'duvar_saati':
      drawSceneDuvarSaati(targetCtx, t);
      break;
    case 'surgulu_gasilhane':
      drawSceneSurguluGasilhane(targetCtx, t);
      break;
    case 'tenesir_kefen':
      drawSceneKefenVeNefes(targetCtx, t, false, 0, false);
      break;
    case 'kefen_nefes':
      drawSceneKefenVeNefes(targetCtx, t, true, talkInfo.amp, shot.speaker === 'anne');
      break;
    case 'emre_tepkisi':
      drawSceneEmreTepkisi(targetCtx, t);
      break;
    case 'demir_kapi_ic_yakin':
      drawSceneDemirKapiIcYakin(targetCtx, t);
      break;
    case 'ev_masa_foto':
      drawSceneEvMasaFoto(targetCtx, t);
      break;
    case 'hastane_faturasi':
      drawSceneHastaneFaturasi(targetCtx, t);
      break;
    case 'telefon_transfer':
      drawSceneTelefonTransfer(targetCtx, localT, t);
      break;
    case 'pirinc_anahtar':
      drawScenePirincAnahtar(targetCtx, localT, t);
      break;
    case 'mudur_ofis_konusma':
      drawSceneMudurOfis(
        targetCtx,
        t,
        talkInfo.active,
        talkInfo.amp,
        shot.id === 'g15'
      );
      break;
    case 'kural_1_yuz':
      drawSceneKuralKarti(targetCtx, 1, localT, t);
      break;
    case 'kural_2_vana':
      drawSceneKuralKarti(targetCtx, 2, localT, t);
      break;
    case 'kural_3_kapi_ve_arac':
      drawSceneKuralKarti(targetCtx, 3, localT, t);
      break;
    case 'alti_gece_takvim':
      drawSceneAltiGeceTakvim(targetCtx, t, false);
      break;
    case 'kazan_koridor_dur':
      drawSceneKazanKoridor(targetCtx, localT, t, false);
      break;
    case 'kazan_vana_cevir':
      drawSceneKazanKoridor(targetCtx, localT, t, true);
      break;
    case 'yedinci_gece_giris':
      drawSceneAltiGeceTakvim(targetCtx, t, true);
      break;
    case 'kimliksiz_cenaze':
      drawSceneNight7Morgue(targetCtx, t, { kimliksiz: true });
      break;
    case 'kafur_saat_0240':
      drawSceneNight7Morgue(targetCtx, t, { kimliksiz: true, kafur: true });
      break;
    case 'floresan_emre_yaklasim':
      drawSceneNight7Morgue(targetCtx, t, {
        kimliksiz: true,
        kafur: true,
        emreWalkP: p,
        anneSpeakAmp: talkInfo.active ? talkInfo.amp : 0.3,
      });
      break;
    case 'ev_yatak_anne':
      drawSceneEvYatakAnne(targetCtx, t);
      break;
    case 'titreyen_el_kural':
      drawSceneNight7Morgue(targetCtx, t, {
        kimliksiz: true,
        kafur: true,
        emreWalkP: 1,
        emreReach: true,
      });
      break;
    case 'kefen_makro_arala':
      drawSceneKefenMakroArala(targetCtx, localT, t);
      break;
    case 'kopya_kapali_yuz':
      drawSceneKopyaYuz(targetCtx, t, {
        eyesOpen: false,
        smirk: false,
        isTalking: false,
        talkAmp: 0,
        mouthEnabled: opts.mouthEnabled,
      });
      break;
    case 'kopya_goz_acilisi':
      drawSceneKopyaYuz(targetCtx, t, {
        eyesOpen: true,
        smirk: true,
        isTalking: false,
        talkAmp: 0,
        mouthEnabled: opts.mouthEnabled,
      });
      break;
    case 'demir_kapi_yumruk':
      drawSceneDemirKapiDisari(targetCtx, t, knockAge, false, 0);
      break;
    case 'disari_siluetler':
      drawSceneDemirKapiDisari(targetCtx, t, knockAge, talkInfo.active, talkInfo.amp);
      break;
    case 'kopya_fisilti_yakin':
      drawSceneKopyaYuz(targetCtx, t, {
        eyesOpen: true,
        smirk: true,
        isTalking: talkInfo.active,
        talkAmp: talkInfo.amp,
        mouthEnabled: opts.mouthEnabled,
      });
      break;
    case 'final_ikilem':
      drawSceneFinalIkilem(targetCtx, t);
      break;
  }

  targetCtx.restore();

  // Subtle Crimson Dread Edge Pulse on tense horror beats (strictly outer rim, zero whiteout!)
  const dread = shot.dreadLevel ?? 0;
  if (dread >= 0.65) {
    const pulse = (0.5 + 0.5 * Math.sin(t * 7.2)) * (dread >= 0.9 ? 0.28 : 0.15);
    const dg = targetCtx.createRadialGradient(
      GASILHANE_W * 0.5,
      GASILHANE_H * 0.5,
      360,
      GASILHANE_W * 0.5,
      GASILHANE_H * 0.5,
      1060
    );
    dg.addColorStop(0, 'rgba(0,0,0,0)');
    dg.addColorStop(1, `rgba(165,14,28,${pulse.toFixed(2)})`);
    targetCtx.fillStyle = dg;
    targetCtx.fillRect(0, 0, GASILHANE_W, GASILHANE_H);
  }

  // Subtle paper grain & vignette applied to scene BEFORE UI overlays & subtitles so text stays 100% vivid!
  const grain = getGrain();
  targetCtx.save();
  targetCtx.globalAlpha = 0.4;
  const pat = targetCtx.createPattern(grain, 'repeat');
  if (pat) {
    targetCtx.fillStyle = pat;
    targetCtx.fillRect(0, 0, GASILHANE_W, GASILHANE_H);
  }
  targetCtx.restore();

  targetCtx.drawImage(getVignette(), 0, 0);

  if (shot.id === 'g01') {
    drawOpeningEpisodeBanner(targetCtx, t);
  }

  if (shot.id === 'g35') {
    const enterP = easeOutBack(clamp((t - 126.25) / 0.28, 0, 1));
    targetCtx.save();
    targetCtx.translate(540, 1260);
    targetCtx.scale(enterP, enterP);
    targetCtx.translate(-540, -1260);
    drawChoiceCardsOverlay(targetCtx, t);
    targetCtx.restore();
  }

  if (opts.subtitlesEnabled) {
    drawGasilhaneSubtitle(targetCtx, t, shot.id === 'g35');
  }

  targetCtx.restore();

  return shotIdx;
}
