import * as THREE from 'three';

type PbrType =
  | 'wood'
  | 'stone'
  | 'plaster'
  | 'metal'
  | 'glass'
  | 'flat'
  | 'tile'
  | 'marble'
  | 'concrete'
  | 'rust';

export interface TexturePair {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

const CACHE = new Map<string, TexturePair>();
const DECAL_CACHE = new Map<string, THREE.CanvasTexture>();

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Generates zero-404 procedural PBR maps (albedo in SRGBColorSpace + linear roughness/bump maps)
 * including ceramic morgue tiles with dark grout, veined wet marble, peeled boiler concrete, and rusted metal.
 */
export function getProceduralPbrMaps(
  type: PbrType,
  baseHex: string,
  maxAnisotropy: number
): TexturePair | null {
  if (type === 'flat' || type === 'glass') return null;
  const key = `${type}:${baseHex}`;
  const cached = CACHE.get(key);
  if (cached) return cached;

  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const base = new THREE.Color(baseHex);
  const rBase = Math.round(base.r * 255);
  const gBase = Math.round(base.g * 255);
  const bBase = Math.round(base.b * 255);

  cCtx.fillStyle = `rgb(${rBase},${gBase},${bBase})`;
  cCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = type === 'metal' || type === 'tile' || type === 'marble' ? 'rgb(85,85,85)' : 'rgb(195,195,195)';
  rCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, size, size);

  if (type === 'wood') {
    for (let y = 0; y < size; y += 2) {
      const n = (hash(y * 1.7) - 0.5) * 26;
      cCtx.fillStyle = `rgba(${n > 0 ? 255 : 24}, ${n > 0 ? 235 : 14}, ${n > 0 ? 205 : 8}, ${Math.abs(n) / 140})`;
      cCtx.fillRect(0, y, size, 2);

      const rv = Math.round(170 + hash(y * 3.1) * 60);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(0, y, size, 2);

      const bv = Math.round(115 + hash(y * 2.3) * 35);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(0, y, size, 2);
    }
    for (let p = 64; p < size; p += 64) {
      cCtx.fillStyle = 'rgba(35, 20, 12, 0.35)';
      cCtx.fillRect(0, p - 1, size, 2);
      bCtx.fillStyle = 'rgb(60,60,60)';
      bCtx.fillRect(0, p - 1, size, 2);
    }
  } else if (type === 'stone') {
    const step = 32;
    for (let row = 0; row < size / step; row++) {
      const offset = (row % 2) * (step / 2);
      for (let col = -1; col < size / step + 1; col++) {
        const x = col * step + offset;
        const y = row * step;
        const tone = (hash(row * 31 + col * 17) - 0.5) * 32;
        cCtx.fillStyle = `rgba(${tone > 0 ? 240 : 20}, ${tone > 0 ? 235 : 20}, ${tone > 0 ? 225 : 24}, ${Math.abs(tone) / 120})`;
        cCtx.fillRect(x + 2, y + 2, step - 4, step - 4);
        cCtx.strokeStyle = 'rgba(28, 22, 18, 0.38)';
        cCtx.lineWidth = 2;
        cCtx.strokeRect(x + 1, y + 1, step - 2, step - 2);

        const rv = Math.round(150 + hash(row * 11 + col * 7) * 80);
        rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rCtx.fillRect(x + 2, y + 2, step - 4, step - 4);

        bCtx.fillStyle = 'rgb(155,155,155)';
        bCtx.fillRect(x + 2, y + 2, step - 4, step - 4);
      }
    }
  } else if (type === 'tile') {
    // Cold pale-green/white ceramic hospital/morgue tiles with darkened damp grout & water streaks
    const step = 32;
    for (let row = 0; row < size / step; row++) {
      for (let col = 0; col < size / step; col++) {
        const x = col * step;
        const y = row * step;
        const stain = (hash(row * 19 + col * 37) - 0.5) * 20;
        cCtx.fillStyle = stain > 0 ? `rgba(255,255,255,${stain / 220})` : `rgba(26,42,38,${Math.abs(stain) / 150})`;
        cCtx.fillRect(x + 2, y + 2, step - 4, step - 4);

        // Darkened damp grout lines
        cCtx.strokeStyle = 'rgba(24, 30, 28, 0.72)';
        cCtx.lineWidth = 2.5;
        cCtx.strokeRect(x + 1, y + 1, step - 2, step - 2);

        // Glossy wet tile surface vs rough grout
        const rv = Math.round(44 + hash(row * 7 + col * 13) * 38);
        rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rCtx.fillRect(x + 2, y + 2, step - 4, step - 4);
        rCtx.strokeStyle = 'rgb(225,225,225)';
        rCtx.lineWidth = 3;
        rCtx.strokeRect(x + 1, y + 1, step - 2, step - 2);

        bCtx.fillStyle = 'rgb(168,168,168)';
        bCtx.fillRect(x + 2, y + 2, step - 4, step - 4);
        bCtx.strokeStyle = 'rgb(64,64,64)';
        bCtx.lineWidth = 3;
        bCtx.strokeRect(x + 1, y + 1, step - 2, step - 2);
      }
    }
    // Vertical damp streaks
    for (let i = 0; i < 12; i++) {
      const sx = hash(i * 7.3) * size;
      const sh = 40 + hash(i * 3.1) * 140;
      const sy = hash(i * 9.7) * (size - sh);
      cCtx.fillStyle = 'rgba(32, 46, 40, 0.08)';
      cCtx.fillRect(sx, sy, 3, sh);
    }
  } else if (type === 'marble') {
    // Cold wet veined gray-white marble slab
    for (let i = 0; i < 42; i++) {
      let x = hash(i * 1.9) * size;
      let y = hash(i * 4.3) * size;
      cCtx.strokeStyle = i % 3 === 0 ? 'rgba(65, 76, 82, 0.24)' : 'rgba(110, 122, 128, 0.16)';
      cCtx.lineWidth = 1 + hash(i * 8.1) * 2.2;
      cCtx.beginPath();
      cCtx.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += (hash(i * 11 + s * 3) - 0.35) * 42;
        y += (hash(i * 17 + s * 5) - 0.35) * 34;
        cCtx.lineTo(x, y);
      }
      cCtx.stroke();
    }
    rCtx.fillStyle = 'rgb(42,42,42)';
    rCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 20; i++) {
      rCtx.fillStyle = 'rgba(130,130,130,0.22)';
      rCtx.beginPath();
      rCtx.arc(hash(i * 2.7) * size, hash(i * 6.3) * size, 12 + hash(i) * 24, 0, Math.PI * 2);
      rCtx.fill();
    }
  } else if (type === 'concrete' || type === 'plaster') {
    for (let i = 0; i < 750; i++) {
      const x = hash(i * 1.13) * size;
      const y = hash(i * 2.71) * size;
      const rad = 2 + hash(i * 4.19) * 11;
      const bright = hash(i * 5.91) > 0.5;
      cCtx.fillStyle = bright
        ? type === 'concrete'
          ? 'rgba(220,224,228,0.06)'
          : 'rgba(255,248,236,0.05)'
        : 'rgba(22,20,18,0.08)';
      cCtx.beginPath();
      cCtx.arc(x, y, rad, 0, Math.PI * 2);
      cCtx.fill();

      const bv = bright ? 148 : 104;
      bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.3)`;
      bCtx.beginPath();
      bCtx.arc(x, y, rad, 0, Math.PI * 2);
      bCtx.fill();
    }
    if (type === 'concrete') {
      // Peeled paint patches & hairline cracks
      for (let i = 0; i < 8; i++) {
        const px = hash(i * 5.7) * size;
        const py = hash(i * 9.1) * size;
        cCtx.fillStyle = 'rgba(54, 58, 62, 0.25)';
        cCtx.fillRect(px, py, 16 + hash(i) * 28, 10 + hash(i * 2) * 22);
      }
    }
  } else if (type === 'rust') {
    for (let i = 0; i < 520; i++) {
      const x = hash(i * 1.7) * size;
      const y = hash(i * 3.9) * size;
      const r = 2 + hash(i * 6.1) * 9;
      cCtx.fillStyle = hash(i * 2.3) > 0.45 ? 'rgba(116, 46, 20, 0.24)' : 'rgba(42, 22, 16, 0.28)';
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();
      bCtx.fillStyle = 'rgba(85,85,85,0.45)';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
    rCtx.fillStyle = 'rgb(205,205,205)';
    rCtx.fillRect(0, 0, size, size);
  } else if (type === 'metal') {
    for (let y = 0; y < size; y++) {
      const v = Math.round(78 + hash(y * 9.3) * 45);
      rCtx.fillStyle = `rgb(${v},${v},${v})`;
      rCtx.fillRect(0, y, size, 1);
      cCtx.fillStyle = hash(y * 5.1) > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
      cCtx.fillRect(0, y, size, 1);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  const pair = { map, roughnessMap, bumpMap };
  CACHE.set(key, pair);
  return pair;
}

/**
 * Generates crisp procedural sign / prop textures (GASİLHANE enamel sign, 550.000 TL hospital invoice,
 * 250.000 TL phone bank transfer notification, and boiler pressure gauge dial).
 */
export function getGasilhaneDecalTexture(
  kind: 'sign' | 'invoice' | 'phone' | 'gauge' | 'clock' | 'photo',
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const cached = DECAL_CACHE.get(kind);
  if (cached) return cached;

  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;

  if (kind === 'sign') {
    c.width = 512;
    c.height = 192;
    // Aged dark green enamel background
    ctx.fillStyle = '#144432';
    ctx.fillRect(0, 0, c.width, c.height);
    // White inner enamel border
    ctx.strokeStyle = '#e7ece8';
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, c.width - 28, c.height - 28);
    // Corner rust chips & screw heads
    ctx.fillStyle = '#47281d';
    [
      [26, 26],
      [c.width - 26, 26],
      [26, c.height - 26],
      [c.width - 26, c.height - 26],
    ].forEach(([sx, sy]) => {
      ctx.beginPath();
      ctx.arc(sx, sy, 8, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = 'rgba(58, 34, 22, 0.35)';
    ctx.fillRect(0, 0, 26, 38);
    ctx.fillRect(c.width - 34, c.height - 28, 34, 28);

    ctx.fillStyle = '#f2f6f3';
    ctx.font = 'bold 68px "Public Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GASİLHANE', c.width / 2, c.height / 2 + 4);
  } else if (kind === 'invoice') {
    c.width = 512;
    c.height = 640;
    ctx.fillStyle = '#cfc7b6';
    ctx.fillRect(0, 0, c.width, c.height);
    // Fold crease line across middle
    ctx.fillStyle = 'rgba(40, 32, 24, 0.14)';
    ctx.fillRect(0, 316, c.width, 6);
    ctx.fillStyle = '#1f2937';
    ctx.font = 'bold 28px Arial, sans-serif';
    ctx.fillText('ÖZEL ŞİFA HASTANESİ', 38, 66);
    ctx.font = '20px Arial, sans-serif';
    ctx.fillStyle = '#4b5563';
    ctx.fillText('ACİL CERRAHİ VE AMELİYAT FATURASI', 38, 102);
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(38, 126);
    ctx.lineTo(474, 126);
    ctx.stroke();

    const rows = [
      ['Hasta Adı:', 'Zeynep Kaya (Kardeş)'],
      ['İşlem:', 'Acil Kalp Kapakçığı'],
      ['Ameliyathane:', '380.000 TL'],
      ['Yoğun Bakım:', '170.000 TL'],
    ];
    ctx.font = '22px monospace';
    rows.forEach(([k, v], i) => {
      ctx.fillStyle = '#374151';
      ctx.fillText(k, 38, 180 + i * 44);
      ctx.fillStyle = '#111827';
      ctx.fillText(v, 225, 180 + i * 44);
    });

    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 392, 440, 118);
    ctx.fillStyle = '#7f1d1d';
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.fillText('ÖDENMESİ GEREKEN TOPLAM', 56, 430);
    ctx.font = 'bold 52px monospace';
    ctx.fillText('550.000 TL', 56, 486);

    ctx.fillStyle = '#6b7280';
    ctx.font = '18px Arial, sans-serif';
    ctx.fillText('Son Ödeme: 24 Saat İçinde', 38, 560);
  } else if (kind === 'phone') {
    c.width = 360;
    c.height = 680;
    ctx.fillStyle = '#090e17';
    ctx.fillRect(0, 0, c.width, c.height);
    // Clock
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 56px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('02:38', 180, 120);
    ctx.font = '20px Arial, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Gece Vardiyası · Salı', 180, 158);
    // Glowing bank transfer card
    ctx.fillStyle = '#132a24';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(22, 240, 316, 210, 20);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText('GELEN HAVALE / PEŞİN', 42, 284);
    ctx.fillStyle = '#ecfdf5';
    ctx.font = 'bold 42px monospace';
    ctx.fillText('+250.000 TL', 42, 344);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = '18px Arial, sans-serif';
    ctx.fillText('Gönderen: Salih Bey', 42, 392);
    ctx.fillText('Açıklama: 28 Gece Nöbet', 42, 422);
  } else if (kind === 'clock') {
    c.width = 256;
    c.height = 256;
    ctx.fillStyle = '#1d2226';
    ctx.beginPath();
    ctx.arc(128, 128, 124, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c5c1b6';
    ctx.beginPath();
    ctx.arc(128, 128, 108, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#31383f';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Hour & minute ticks
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.strokeStyle = '#181c20';
      ctx.lineWidth = i % 3 === 0 ? 5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
      ctx.lineTo(128 + Math.cos(a) * 98, 128 + Math.sin(a) * 98);
      ctx.stroke();
    }

    // Hour hand at ~2:40 -> (2 + 40/60)/12 * 2PI - PI/2
    const hAng = ((2 + 40 / 60) / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = '#11161a';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + Math.cos(hAng) * 52, 128 + Math.sin(hAng) * 52);
    ctx.stroke();

    // Minute hand at 40 -> 8 o'clock (8/12 * 2PI - PI/2)
    const mAng = (8 / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + Math.cos(mAng) * 78, 128 + Math.sin(mAng) * 78);
    ctx.stroke();

    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.arc(128, 128, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'photo') {
    c.width = 320;
    c.height = 400;
    // Wooden vintage picture frame border + warm matte portrait
    ctx.fillStyle = '#3b2517';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#c4b8a4';
    ctx.fillRect(18, 18, c.width - 36, c.height - 36);
    const bgG = ctx.createLinearGradient(0, 26, 0, c.height - 26);
    bgG.addColorStop(0, '#5a635e');
    bgG.addColorStop(1, '#3c3832');
    ctx.fillStyle = bgG;
    ctx.fillRect(28, 28, c.width - 56, c.height - 56);

    // Mother (Anne) on left with warm cream headscarf
    ctx.fillStyle = '#3c4a46';
    ctx.beginPath();
    ctx.ellipse(122, 330, 62, 85, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d4cbb8';
    ctx.beginPath();
    ctx.ellipse(120, 178, 50, 64, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cfa788';
    ctx.beginPath();
    ctx.ellipse(120, 176, 33, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241b17';
    ctx.beginPath();
    ctx.arc(109, 172, 3.5, 0, Math.PI * 2);
    ctx.arc(131, 172, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#734234';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(120, 186, 11, 0.2, Math.PI - 0.2);
    ctx.stroke();

    // Younger sister (Zeynep) on right smiling gently
    ctx.fillStyle = '#703d3c';
    ctx.beginPath();
    ctx.ellipse(212, 342, 50, 74, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#291c15';
    ctx.beginPath();
    ctx.ellipse(212, 206, 36, 46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d8b091';
    ctx.beginPath();
    ctx.ellipse(212, 212, 28, 35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241b17';
    ctx.beginPath();
    ctx.arc(202, 208, 3.2, 0, Math.PI * 2);
    ctx.arc(222, 208, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#734234';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(212, 222, 9, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else {
    c.width = 256;
    c.height = 256;
    ctx.fillStyle = '#c8c2b4';
    ctx.beginPath();
    ctx.arc(128, 128, 124, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#383028';
    ctx.lineWidth = 10;
    ctx.stroke();
    for (let i = 0; i <= 10; i++) {
      const ang = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      const x1 = 128 + Math.cos(ang) * 92;
      const y1 = 128 + Math.sin(ang) * 92;
      const x2 = 128 + Math.cos(ang) * 108;
      const y2 = 128 + Math.sin(ang) * 108;
      ctx.strokeStyle = i >= 8 ? '#b91c1c' : '#1f2937';
      ctx.lineWidth = i % 2 === 0 ? 5 : 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.fillStyle = '#1f2937';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BAR', 128, 185);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  DECAL_CACHE.set(kind, tex);
  return tex;
}
