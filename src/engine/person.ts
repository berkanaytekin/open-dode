import * as THREE from 'three';
import type { FaceExpr, HandsConfig, PersonHandle, PersonOpts } from './types';

const INK = '#43291c';

interface TimedEvent<T> {
  t: number;
  val: T;
}

interface WalkSegment {
  t0: number;
  t1: number;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

interface WaveSegment {
  t0: number;
  t1: number;
}

interface ReachTarget {
  t: number;
  tx: number;
  ty: number;
  tz: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function shadeHex(hex: string, factor: number): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
}

export class CutoutPerson implements PersonHandle {
  public readonly id: string;
  public readonly group: THREE.Group;
  public readonly mesh: THREE.Mesh;
  public readonly shadowDisc: THREE.Mesh;

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private readonly opts: Required<PersonOpts>;

  private faces: Array<TimedEvent<FaceExpr>> = [{ t: 0, val: 'smirk' }];
  private walks: WalkSegment[] = [];
  private leans: Array<TimedEvent<number>> = [{ t: 0, val: 0 }];
  private waves: WaveSegment[] = [];
  private reachesR: ReachTarget[] = [];
  private reachesL: ReachTarget[] = [];

  private lastSignature = '';

  constructor(id: string, opts: PersonOpts = {}, maxAnisotropy = 4) {
    this.id = id;
    this.opts = {
      x: opts.x ?? 0,
      y: opts.y ?? 0,
      z: opts.z ?? 0,
      scale: opts.scale ?? 1,
      flip: opts.flip ?? false,
      coat: opts.coat ?? '#4a5c74',
      shirt: opts.shirt ?? '#e9dfd0',
      hair: opts.hair ?? '#2b1c15',
      skin: opts.skin ?? '#eec7a3',
      apron: opts.apron ?? false,
      hat: opts.hat ?? false,
      style: opts.style ?? 'cartoon',
      stubble: opts.stubble ?? false,
      mustache: opts.mustache ?? 'none',
      underEyeDark: opts.underEyeDark ?? false,
      paleLips: opts.paleLips ?? false,
      vest: opts.vest ?? false,
      collarless: opts.collarless ?? false,
      zipper: opts.zipper ?? false,
      silhouette: opts.silhouette ?? false,
      holdProp: opts.holdProp ?? 'none',
      tremble: opts.tremble ?? 0,
    };

    // Logical spec resolution 1400x2100 (rendered at 700x1050 logical buffer for fast real-time 60fps updates with crisp vector strokes)
    this.canvas = document.createElement('canvas');
    this.canvas.width = 700;
    this.canvas.height = 1050;
    this.ctx = this.canvas.getContext('2d')!;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = maxAnisotropy;

    const aspect = 1400 / 2100;
    const heightWorld = 1.72 * this.opts.scale;
    const widthWorld = heightWorld * aspect;

    // Grounded bottom-center pivot (y = 0 at feet)
    const geo = new THREE.PlaneGeometry(widthWorld, heightWorld);
    geo.translate(0, heightWorld / 2, 0);

    const mat = new THREE.MeshStandardMaterial({
      map: this.texture,
      transparent: true,
      alphaTest: 0.12,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;

    // Soft grounding contact shadow disc right under the shoes
    const discCanvas = document.createElement('canvas');
    discCanvas.width = 128;
    discCanvas.height = 128;
    const dCtx = discCanvas.getContext('2d')!;
    const grad = dCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0, 'rgba(24, 15, 10, 0.52)');
    grad.addColorStop(0.55, 'rgba(24, 15, 10, 0.22)');
    grad.addColorStop(1, 'rgba(24, 15, 10, 0)');
    dCtx.fillStyle = grad;
    dCtx.fillRect(0, 0, 128, 128);
    const discTex = new THREE.CanvasTexture(discCanvas);
    discTex.colorSpace = THREE.SRGBColorSpace;

    const discGeo = new THREE.PlaneGeometry(0.95 * this.opts.scale, 0.6 * this.opts.scale);
    discGeo.rotateX(-Math.PI / 2);
    const discMat = new THREE.MeshBasicMaterial({
      map: discTex,
      transparent: true,
      depthWrite: false,
    });
    this.shadowDisc = new THREE.Mesh(discGeo, discMat);
    this.shadowDisc.position.y = 0.012;

    this.group = new THREE.Group();
    this.group.name = `Person_${id}`;
    this.group.add(this.shadowDisc);
    this.group.add(this.mesh);
    this.group.position.set(this.opts.x, this.opts.y, this.opts.z);

    this.update(0);
  }

  public face(t: number, expr: FaceExpr): PersonHandle {
    this.faces.push({ t, val: expr });
    this.faces.sort((a, b) => a.t - b.t);
    return this;
  }

  public walk(t0: number, t1: number, x0: number, z0: number, x1: number, z1: number): PersonHandle {
    this.walks.push({ t0, t1, x0, z0, x1, z1 });
    this.walks.sort((a, b) => a.t0 - b.t0);
    return this;
  }

  public lean(t: number, angle: number): PersonHandle {
    this.leans.push({ t, val: angle });
    this.leans.sort((a, b) => a.t - b.t);
    return this;
  }

  public wave(t0: number, t1: number): PersonHandle {
    this.waves.push({ t0, t1 });
    return this;
  }

  public reach(t: number, tx: number, ty: number, tz: number): PersonHandle {
    this.reachesR.push({ t, tx, ty, tz });
    this.reachesR.sort((a, b) => a.t - b.t);
    return this;
  }

  public reachL(t: number, tx: number, ty: number, tz: number): PersonHandle {
    this.reachesL.push({ t, tx, ty, tz });
    this.reachesL.sort((a, b) => a.t - b.t);
    return this;
  }

  public pos(t: number): { x: number; y: number; z: number } {
    let x = this.opts.x;
    let z = this.opts.z;
    for (const w of this.walks) {
      if (t >= w.t0 && t <= w.t1) {
        const u = smoothstep((t - w.t0) / Math.max(0.001, w.t1 - w.t0));
        x = w.x0 + (w.x1 - w.x0) * u;
        z = w.z0 + (w.z1 - w.z0) * u;
      } else if (t > w.t1) {
        x = w.x1;
        z = w.z1;
      }
    }
    return { x, y: this.opts.y, z };
  }

  public getReachTargets(): ReachTarget[] {
    return [...this.reachesR, ...this.reachesL];
  }

  private getFaceAt(t: number): FaceExpr {
    let expr: FaceExpr = 'smirk';
    for (const f of this.faces) {
      if (t >= f.t) expr = f.val;
    }
    return expr;
  }

  private getLeanAt(t: number): number {
    let val = this.leans[0]?.val ?? 0;
    for (let i = 0; i < this.leans.length; i++) {
      const cur = this.leans[i];
      const next = this.leans[i + 1];
      if (t >= cur.t) {
        if (next && t < next.t) {
          const span = Math.min(0.45, next.t - cur.t);
          if (next.t - t < span) {
            const u = smoothstep(1 - (next.t - t) / span);
            val = cur.val + (next.val - cur.val) * u;
          } else {
            val = cur.val;
          }
        } else {
          val = cur.val;
        }
      }
    }
    return val;
  }

  private getWalkPhase(t: number): { walking: boolean; phase: number; stride: number } {
    for (const w of this.walks) {
      if (t >= w.t0 && t <= w.t1) {
        const elapsed = t - w.t0;
        return { walking: true, phase: elapsed * 8.2, stride: Math.sin(elapsed * 8.2) };
      }
    }
    return { walking: false, phase: 0, stride: 0 };
  }

  private getWaveAmount(t: number): number {
    for (const w of this.waves) {
      if (t >= w.t0 && t <= w.t1) {
        const edgeIn = clamp01((t - w.t0) / 0.2);
        const edgeOut = clamp01((w.t1 - t) / 0.2);
        return Math.min(edgeIn, edgeOut) * Math.sin((t - w.t0) * 14);
      }
    }
    return 0;
  }

  private getReachVector(list: ReachTarget[], t: number, px: number, py: number): { active: number; dx: number; dy: number } {
    if (list.length === 0) return { active: 0, dx: 0, dy: 0 };
    let activeTarget: ReachTarget | null = null;
    for (const r of list) {
      if (t >= r.t - 0.35 && t <= r.t + 1.15) {
        activeTarget = r;
      }
    }
    if (!activeTarget) return { active: 0, dx: 0, dy: 0 };

    const rampIn = clamp01((t - (activeTarget.t - 0.35)) / 0.35);
    const rampOut = clamp01((activeTarget.t + 1.15 - t) / 0.35);
    const amt = smoothstep(Math.min(rampIn, rampOut));
    const dx = activeTarget.tx - px;
    const dy = activeTarget.ty - (py + 1.08 * this.opts.scale);
    return { active: amt, dx, dy };
  }

  public update(t: number, cameraPos?: THREE.Vector3) {
    const p = this.pos(t);
    const walkState = this.getWalkPhase(t);
    const bob = walkState.walking ? Math.abs(Math.sin(walkState.phase)) * 0.032 : Math.sin(t * 2.1) * 0.006;

    // Grounded: group y sits on opts.y (0), visual mesh bobs gently upwards only
    this.group.position.set(p.x, p.y, p.z);
    this.mesh.position.y = bob;

    // Subtle billboard toward camera on Y axis so 2D cutout reads crisp from angled shots
    if (cameraPos) {
      const dx = cameraPos.x - p.x;
      const dz = cameraPos.z - p.z;
      const angle = Math.atan2(dx, dz);
      this.group.rotation.y = THREE.MathUtils.clamp(angle, -0.55, 0.55);
    }

    const expr = this.getFaceAt(t);
    const lean = this.getLeanAt(t);
    const wave = this.getWaveAmount(t);
    const reachR = this.getReachVector(this.reachesR, t, p.x, p.y);
    const reachL = this.getReachVector(this.reachesL, t, p.x, p.y);
    const blink = (t % 3.6) > 3.46 ? 1 : 0;

    // Quantize dynamic signature to avoid redundant CanvasTexture uploads on identical frames
    const sig = [
      expr,
      lean.toFixed(2),
      walkState.stride.toFixed(2),
      wave.toFixed(2),
      reachR.active.toFixed(2),
      reachR.dx.toFixed(2),
      reachR.dy.toFixed(2),
      reachL.active.toFixed(2),
      blink,
      this.opts.tremble > 0 ? Math.round(Math.sin(t * 24) * 3) : 0,
      Math.round(Math.sin(t * 2.1) * 4),
    ].join('|');

    if (sig !== this.lastSignature) {
      this.lastSignature = sig;
      if (this.opts.style === 'realistic') {
        this.redrawRealisticCharacter({
          t,
          expr,
          lean,
          stride: walkState.stride,
          wave,
          reachR,
          reachL,
          blink,
        });
      } else {
        this.redrawCharacter({
          t,
          expr,
          lean,
          stride: walkState.stride,
          wave,
          reachR,
          reachL,
          blink,
        });
      }
      this.texture.needsUpdate = true;
    }
  }

  private redrawRealisticCharacter(state: {
    t: number;
    expr: FaceExpr;
    lean: number;
    stride: number;
    wave: number;
    reachR: { active: number; dx: number; dy: number };
    reachL: { active: number; dx: number; dy: number };
    blink: number;
  }) {
    const g = this.ctx;
    const W = this.canvas.width; // 700
    const H = this.canvas.height; // 1050
    g.clearRect(0, 0, W, H);

    g.save();
    g.translate(W / 2, H - 14);
    if (this.opts.flip) {
      g.scale(-1, 1);
    }
    g.scale(0.5, 0.5); // 1400x2100 logical canvas

    const isSil = this.opts.silhouette;
    const coat = isSil ? '#0b0d12' : this.opts.coat;
    const coatDark = isSil ? '#050608' : shadeHex(coat, 0.62);
    const coatLight = isSil ? '#171b24' : shadeHex(coat, 1.18);
    const shirt = isSil ? '#0b0d12' : this.opts.shirt;
    const skin = isSil ? '#0d0f14' : this.opts.skin;
    const skinMid = isSil ? '#090a0e' : shadeHex(skin, 0.84);
    const skinDeep = isSil ? '#06070a' : shadeHex(skin, 0.66);
    const hair = isSil ? '#07080b' : this.opts.hair;
    const pants = isSil ? '#090b0f' : '#1f232c';
    const inkEdge = isSil ? 'rgba(0,0,0,0.9)' : 'rgba(18, 14, 12, 0.55)';

    g.lineCap = 'round';
    g.lineJoin = 'round';

    const hipY = -740;
    const legSpread = state.stride * 92;

    // Realistic Legs & Boots (firmly grounded at y=0 in local bottom-origin space)
    const drawRealisticLeg = (isBack: boolean, rot: number, offsetX: number) => {
      g.save();
      g.translate(offsetX, hipY);
      g.rotate(rot);
      const legGrad = g.createLinearGradient(-46, 0, 46, 0);
      legGrad.addColorStop(0, shadeHex(pants, isBack ? 0.65 : 0.82));
      legGrad.addColorStop(0.45, isBack ? shadeHex(pants, 0.85) : pants);
      legGrad.addColorStop(1, shadeHex(pants, 0.58));
      g.fillStyle = legGrad;
      g.strokeStyle = inkEdge;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(-44, 0);
      g.lineTo(-40, 340);
      g.lineTo(-34, 665);
      g.lineTo(34, 665);
      g.lineTo(42, 340);
      g.lineTo(46, 0);
      g.closePath();
      g.fill();
      g.stroke();

      // Cargo pocket crease
      if (!isSil) {
        g.strokeStyle = 'rgba(0,0,0,0.32)';
        g.lineWidth = 3;
        g.strokeRect(-32, 220, 64, 88);
      }

      // Leather Boot grounded flush at bottom
      const bootGrad = g.createLinearGradient(-45, 650, 88, 738);
      bootGrad.addColorStop(0, '#181412');
      bootGrad.addColorStop(0.5, '#2b2420');
      bootGrad.addColorStop(1, '#100d0b');
      g.fillStyle = bootGrad;
      g.beginPath();
      g.moveTo(-40, 652);
      g.lineTo(36, 652);
      g.quadraticCurveTo(86, 682, 82, 732);
      g.lineTo(-44, 732);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    };

    drawRealisticLeg(true, state.stride * 0.22, -52 - legSpread * 0.4);
    drawRealisticLeg(false, -state.stride * 0.22, 52 + legSpread * 0.4);

    // Upper body pivot
    g.save();
    g.translate(0, hipY);
    g.rotate(state.lean * (this.opts.flip ? -1 : 1));
    const leftFlip = this.opts.flip ? -1 : 1;
    const trem = this.opts.tremble > 0 ? Math.sin(state.t * 28) * 0.045 * this.opts.tremble : 0;

    // Realistic Arm helper
    const drawRealisticArm = (isBack: boolean, stretch: number, hold: PersonOpts['holdProp']) => {
      const len = 360 * stretch;
      const sleeveGrad = g.createLinearGradient(-42, 0, 42, 0);
      sleeveGrad.addColorStop(0, coatDark);
      sleeveGrad.addColorStop(0.42, isBack ? coatDark : coat);
      sleeveGrad.addColorStop(1, shadeHex(coat, 0.52));
      g.fillStyle = sleeveGrad;
      g.strokeStyle = inkEdge;
      g.lineWidth = 4;

      g.beginPath();
      g.moveTo(-36, -10);
      g.quadraticCurveTo(-44, len * 0.5, -30, len);
      g.lineTo(30, len);
      g.quadraticCurveTo(44, len * 0.5, 36, -10);
      g.closePath();
      g.fill();
      g.stroke();

      // Sleeve folds
      if (!isSil) {
        g.strokeStyle = 'rgba(0,0,0,0.28)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(-22, len * 0.48);
        g.quadraticCurveTo(0, len * 0.54, 24, len * 0.46);
        g.stroke();
      }

      // Realistic shaded hand
      const handGrad = g.createRadialGradient(-8, len + 18, 6, 0, len + 24, 38);
      handGrad.addColorStop(0, isBack ? skinMid : skin);
      handGrad.addColorStop(1, skinDeep);
      g.fillStyle = handGrad;
      g.beginPath();
      g.ellipse(0, len + 22, 29, 36, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // Held physical prop directly anchored to hand
      if (!isSil && hold === 'flashlight') {
        g.save();
        g.translate(4, len + 26);
        g.rotate(0.32);
        const fGrad = g.createLinearGradient(-14, -46, 14, 46);
        fGrad.addColorStop(0, '#30363e');
        fGrad.addColorStop(1, '#111418');
        g.fillStyle = fGrad;
        g.fillRect(-13, -38, 26, 76);
        g.fillStyle = '#475569';
        g.fillRect(-19, -56, 38, 22);
        // Glowing warm-cool lens rim
        g.fillStyle = '#e0f2fe';
        g.fillRect(-15, -60, 30, 6);
        g.restore();
      } else if (!isSil && hold === 'key') {
        g.save();
        g.translate(6, len + 34);
        g.rotate(0.45);
        g.fillStyle = '#cfa048';
        g.strokeStyle = '#5c4116';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(0, 0, 14, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillRect(-4, 12, 8, 42);
        g.fillRect(4, 38, 12, 6);
        g.fillRect(4, 48, 9, 6);
        g.restore();
      } else if (!isSil && hold === 'tespih') {
        g.save();
        g.translate(0, len + 36);
        for (let b = 0; b < 11; b++) {
          const ang = (b / 10) * Math.PI;
          const bx = Math.cos(ang) * 28;
          const by = Math.sin(ang) * 46;
          g.fillStyle = b % 2 === 0 ? '#d97706' : '#b45309';
          g.beginPath();
          g.arc(bx, by, 7, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }
    };

    // Left / Back Arm
    g.save();
    g.translate(-156, -500);
    let armAngleL = 0.14 + state.stride * 0.25 + trem;
    let armExtendL = 1.0;
    if (state.reachL.active > 0.01) {
      const targetAngle = Math.atan2(state.reachL.dx * leftFlip, -state.reachL.dy);
      armAngleL = THREE.MathUtils.lerp(armAngleL, THREE.MathUtils.clamp(targetAngle, -2.2, 2.2), state.reachL.active);
      armExtendL = 1 + state.reachL.active * 0.16;
    }
    g.rotate(armAngleL);
    drawRealisticArm(true, armExtendL, 'none');
    g.restore();

    // Realistic Torso / Coat / Fleece / Suit
    const torsoW = isSil ? 176 : 158;
    const torsoGrad = g.createLinearGradient(-torsoW, -540, torsoW, 20);
    torsoGrad.addColorStop(0, coatDark);
    torsoGrad.addColorStop(0.45, coatLight);
    torsoGrad.addColorStop(1, coatDark);
    g.fillStyle = torsoGrad;
    g.strokeStyle = inkEdge;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-torsoW, -535);
    g.quadraticCurveTo(-torsoW - 22, -260, isSil ? -195 : -154, isSil ? 240 : 28);
    g.lineTo(isSil ? 195 : 154, isSil ? 240 : 28);
    g.quadraticCurveTo(torsoW + 22, -260, torsoW, -535);
    g.closePath();
    g.fill();
    g.stroke();

    if (!isSil) {
      // Shirt collar / T-shirt inside
      g.fillStyle = shirt;
      g.beginPath();
      g.moveTo(-64, -535);
      g.lineTo(0, -355);
      g.lineTo(64, -535);
      g.closePath();
      g.fill();

      if (this.opts.vest) {
        // 3-piece dark gray suit vest + buttons (Salih Bey)
        g.fillStyle = shadeHex(coat, 0.72);
        g.beginPath();
        g.moveTo(-78, -515);
        g.lineTo(0, -370);
        g.lineTo(78, -515);
        g.lineTo(98, 22);
        g.lineTo(-98, 22);
        g.closePath();
        g.fill();
        g.fillStyle = shirt;
        g.beginPath();
        g.moveTo(-48, -535);
        g.lineTo(0, -395);
        g.lineTo(48, -535);
        g.closePath();
        g.fill();
        // Vest buttons
        g.fillStyle = '#18191c';
        for (let b = 0; b < 4; b++) {
          g.beginPath();
          g.arc(0, -340 + b * 78, 7, 0, Math.PI * 2);
          g.fill();
        }
      }

      if (this.opts.zipper) {
        // Fleece jacket center metallic zipper + stand-up collar
        g.strokeStyle = '#64748b';
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(0, -355);
        g.lineTo(0, 26);
        g.stroke();
        g.fillStyle = '#94a3b8';
        g.fillRect(-7, -365, 14, 24);
      }

      // Jacket lapel & fabric crease shadows
      g.strokeStyle = 'rgba(0,0,0,0.34)';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(-98, -525);
      g.lineTo(-42, -375);
      g.moveTo(98, -525);
      g.lineTo(42, -375);
      g.stroke();
    }

    // Neck with sternocleidomastoid shading
    const neckGrad = g.createLinearGradient(-44, -625, 44, -515);
    neckGrad.addColorStop(0, skinDeep);
    neckGrad.addColorStop(0.5, skinMid);
    neckGrad.addColorStop(1, skinDeep);
    g.fillStyle = neckGrad;
    g.beginPath();
    g.roundRect(-42, -620, 84, 105, 22);
    g.fill();

    // Realistic Head
    g.save();
    g.translate(0, -765);
    g.rotate(Math.sin(state.t * 1.2) * 0.018 + state.lean * 0.2);

    if (isSil) {
      g.fillStyle = '#07090d';
      g.beginPath();
      g.ellipse(0, 0, 128, 162, 0, 0, Math.PI * 2);
      g.fill();
    } else {
      // Shaded Ears
      g.fillStyle = skinDeep;
      g.beginPath();
      g.ellipse(-128, 14, 22, 42, -0.1, 0, Math.PI * 2);
      g.ellipse(128, 14, 22, 42, 0.1, 0, Math.PI * 2);
      g.fill();

      // Anatomical Jaw + Cranium
      const faceGrad = g.createRadialGradient(-24, -42, 20, 0, 0, 190);
      faceGrad.addColorStop(0, skin);
      faceGrad.addColorStop(0.65, skinMid);
      faceGrad.addColorStop(1, skinDeep);
      g.fillStyle = faceGrad;
      g.strokeStyle = 'rgba(20,14,10,0.45)';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(-124, -46);
      g.quadraticCurveTo(-130, -172, 0, -178);
      g.quadraticCurveTo(130, -172, 124, -46);
      g.quadraticCurveTo(118, 92, 66, 142);
      g.quadraticCurveTo(0, 184, -66, 142);
      g.quadraticCurveTo(-118, 92, -124, -46);
      g.closePath();
      g.fill();
      g.stroke();

      // Cheekbone hollow shading & brow shadow
      g.fillStyle = 'rgba(24, 18, 22, 0.14)';
      g.beginPath();
      g.ellipse(-68, 42, 34, 22, 0.25, 0, Math.PI * 2);
      g.ellipse(68, 42, 34, 22, -0.25, 0, Math.PI * 2);
      g.fill();

      // Realistic textured hair strands
      const hairGrad = g.createLinearGradient(0, -195, 0, -40);
      hairGrad.addColorStop(0, shadeHex(hair, 1.25));
      hairGrad.addColorStop(1, shadeHex(hair, 0.72));
      g.fillStyle = hairGrad;
      g.beginPath();
      g.moveTo(-128, -28);
      g.quadraticCurveTo(-138, -190, 0, -194);
      g.quadraticCurveTo(138, -190, 128, -28);
      g.quadraticCurveTo(84, -108, 12, -92);
      g.quadraticCurveTo(-36, -116, -78, -86);
      g.quadraticCurveTo(-108, -74, -128, -28);
      g.closePath();
      g.fill();

      // Messy front locks
      g.strokeStyle = shadeHex(hair, 0.65);
      g.lineWidth = 5;
      for (let h = -3; h <= 3; h++) {
        g.beginPath();
        g.moveTo(h * 26, -135);
        g.quadraticCurveTo(h * 28 + 10, -96, h * 22 - 4, -74);
        g.stroke();
      }

      // Under-eye dark circles (sleepless Emre / hollow Kopya)
      const eyeY = -12;
      const eyeX = 50;
      if (this.opts.underEyeDark) {
        g.fillStyle = 'rgba(32, 26, 44, 0.34)';
        g.beginPath();
        g.ellipse(-eyeX, eyeY + 18, 30, 13, 0, 0, Math.PI * 2);
        g.ellipse(eyeX, eyeY + 18, 30, 13, 0, 0, Math.PI * 2);
        g.fill();
      }

      // Almond Eyes with sclera, iris, dark pupil, and catchlight
      if (state.blink > 0) {
        g.strokeStyle = '#1f1612';
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(-eyeX - 24, eyeY);
        g.quadraticCurveTo(-eyeX, eyeY + 6, -eyeX + 24, eyeY);
        g.moveTo(eyeX - 24, eyeY);
        g.quadraticCurveTo(eyeX, eyeY + 6, eyeX + 24, eyeY);
        g.stroke();
      } else {
        const openH = state.expr === 'shock' ? 19 : 13;
        [-eyeX, eyeX].forEach((ex) => {
          // Sclera
          g.fillStyle = '#eef1f4';
          g.beginPath();
          g.ellipse(ex, eyeY, 24, openH, 0, 0, Math.PI * 2);
          g.fill();
          // Iris
          g.fillStyle = this.opts.paleLips ? '#18141a' : '#2d1c14';
          g.beginPath();
          g.arc(ex + 2, eyeY, state.expr === 'shock' ? 10 : 12, 0, Math.PI * 2);
          g.fill();
          // Pupil
          g.fillStyle = '#070709';
          g.beginPath();
          g.arc(ex + 2, eyeY, this.opts.paleLips ? 8 : 6, 0, Math.PI * 2);
          g.fill();
          // Cornea highlight
          g.fillStyle = 'rgba(255,255,255,0.85)';
          g.beginPath();
          g.arc(ex + 6, eyeY - 4, 3, 0, Math.PI * 2);
          g.fill();
          // Upper lash crease
          g.strokeStyle = '#1b1410';
          g.lineWidth = 4.5;
          g.beginPath();
          g.moveTo(ex - 25, eyeY + 1);
          g.quadraticCurveTo(ex, eyeY - openH - 4, ex + 25, eyeY + 1);
          g.stroke();
        });
      }

      // Eyebrows
      g.strokeStyle = shadeHex(hair, 0.85);
      g.lineWidth = 8;
      g.beginPath();
      if (state.expr === 'angry') {
        g.moveTo(-eyeX - 28, eyeY - 34);
        g.lineTo(-eyeX + 22, eyeY - 19);
        g.moveTo(eyeX + 28, eyeY - 34);
        g.lineTo(eyeX - 22, eyeY - 19);
      } else if (state.expr === 'shock') {
        g.moveTo(-eyeX - 26, eyeY - 40);
        g.quadraticCurveTo(-eyeX, eyeY - 52, -eyeX + 26, eyeY - 38);
        g.moveTo(eyeX - 26, eyeY - 38);
        g.quadraticCurveTo(eyeX, eyeY - 52, eyeX + 26, eyeY - 40);
      } else if (state.expr === 'tired' || state.expr === 'down') {
        g.moveTo(-eyeX - 26, eyeY - 24);
        g.lineTo(-eyeX + 22, eyeY - 34);
        g.moveTo(eyeX + 26, eyeY - 24);
        g.lineTo(eyeX - 22, eyeY - 34);
      } else {
        g.moveTo(-eyeX - 26, eyeY - 30);
        g.quadraticCurveTo(-eyeX, eyeY - 38, -eyeX + 24, eyeY - 28);
        g.moveTo(eyeX - 24, eyeY - 28);
        g.quadraticCurveTo(eyeX, eyeY - 38, eyeX + 26, eyeY - 30);
      }
      g.stroke();

      // Realistic shaded nose bridge & nostrils
      g.fillStyle = 'rgba(0,0,0,0.16)';
      g.beginPath();
      g.moveTo(-8, -14);
      g.lineTo(12, 42);
      g.lineTo(-14, 50);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(28, 18, 14, 0.55)';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(-16, 48);
      g.quadraticCurveTo(0, 56, 16, 48);
      g.stroke();

      // Stubble beard texture (Emre & Kopya)
      if (this.opts.stubble) {
        g.fillStyle = 'rgba(26, 22, 20, 0.24)';
        g.beginPath();
        g.moveTo(-102, 40);
        g.quadraticCurveTo(-96, 134, 0, 166);
        g.quadraticCurveTo(96, 134, 102, 40);
        g.quadraticCurveTo(46, 78, 0, 74);
        g.quadraticCurveTo(-46, 78, -102, 40);
        g.closePath();
        g.fill();
      }

      // Short gray mustache (Salih Bey)
      if (this.opts.mustache === 'gray_short') {
        g.fillStyle = '#9ca3af';
        g.beginPath();
        g.moveTo(-48, 72);
        g.quadraticCurveTo(0, 52, 48, 72);
        g.quadraticCurveTo(32, 86, 0, 78);
        g.quadraticCurveTo(-32, 86, -48, 72);
        g.closePath();
        g.fill();
      }

      // Realistic Lips & Expression
      const lipCol = this.opts.paleLips ? '#788496' : '#a8695a';
      g.strokeStyle = '#381e1a';
      g.lineWidth = 4.5;
      g.fillStyle = lipCol;
      if (state.expr === 'shock') {
        g.beginPath();
        g.ellipse(0, 96, 20, 26, 0, 0, Math.PI * 2);
        g.fillStyle = '#2d1314';
        g.fill();
        g.stroke();
      } else if (state.expr === 'smirk') {
        g.beginPath();
        g.moveTo(-34, 92);
        g.quadraticCurveTo(10, 98, 44, 78);
        g.stroke();
      } else if (state.expr === 'happy') {
        g.beginPath();
        g.moveTo(-38, 86);
        g.quadraticCurveTo(0, 114, 38, 86);
        g.closePath();
        g.fillStyle = '#e5e0d8';
        g.fill();
        g.stroke();
      } else {
        g.beginPath();
        g.moveTo(-34, 94);
        g.quadraticCurveTo(0, 88, 34, 94);
        g.quadraticCurveTo(0, 106, -34, 94);
        g.closePath();
        g.fill();
        g.stroke();
      }
    }
    g.restore();

    // Right / Front Arm holding flashlight / brass key / tespih
    g.save();
    g.translate(158, -500);
    let armAngleR = -0.14 - state.stride * 0.25 - trem;
    let armExtendR = 1.0;
    if (Math.abs(state.wave) > 0.01) {
      armAngleR = -2.25 + state.wave * 0.45;
    }
    if (state.reachR.active > 0.01) {
      const targetAngle = Math.atan2(state.reachR.dx * leftFlip, -state.reachR.dy);
      armAngleR = THREE.MathUtils.lerp(armAngleR, THREE.MathUtils.clamp(-targetAngle, -2.35, 2.35), state.reachR.active);
      armExtendR = 1 + state.reachR.active * 0.18;
    }
    g.rotate(armAngleR);
    drawRealisticArm(false, armExtendR, this.opts.holdProp);
    g.restore();

    g.restore(); // upper body
    g.restore();
  }

  private redrawCharacter(state: {
    t: number;
    expr: FaceExpr;
    lean: number;
    stride: number;
    wave: number;
    reachR: { active: number; dx: number; dy: number };
    reachL: { active: number; dx: number; dy: number };
    blink: number;
  }) {
    const g = this.ctx;
    const W = this.canvas.width; // 700
    const H = this.canvas.height; // 1050
    g.clearRect(0, 0, W, H);

    g.save();
    g.translate(W / 2, H - 14);
    if (this.opts.flip) {
      g.scale(-1, 1);
    }
    g.scale(0.5, 0.5); // Coordinate space matches 1400x2100 spec cleanly

    const coat = this.opts.coat;
    const coatDark = shadeHex(coat, 0.78);
    const shirt = this.opts.shirt;
    const skin = this.opts.skin;
    const skinShade = shadeHex(skin, 0.87);
    const hair = this.opts.hair;
    const pants = '#2a2d36';

    g.lineCap = 'round';
    g.lineJoin = 'round';

    const legSpread = state.stride * 95;
    const hipY = -680;

    // Back leg
    g.save();
    g.translate(-52 - legSpread * 0.45, hipY);
    g.rotate(state.stride * 0.22);
    this.drawLeg(g, pants, true);
    g.restore();

    // Front leg
    g.save();
    g.translate(52 + legSpread * 0.45, hipY);
    g.rotate(-state.stride * 0.22);
    this.drawLeg(g, pants, false);
    g.restore();

    // Upper body pivot (lean)
    g.save();
    g.translate(0, hipY);
    g.rotate(state.lean * (this.opts.flip ? -1 : 1));

    // Back Arm (Left arm in character space)
    const leftFlip = this.opts.flip ? -1 : 1;
    g.save();
    g.translate(-145, -455);
    let armAngleL = 0.18 + state.stride * 0.28;
    let armExtendL = 1.0;
    if (state.reachL.active > 0.01) {
      const targetAngle = Math.atan2(state.reachL.dx * leftFlip, -state.reachL.dy);
      armAngleL = THREE.MathUtils.lerp(armAngleL, THREE.MathUtils.clamp(targetAngle, -2.2, 2.2), state.reachL.active);
      armExtendL = 1 + state.reachL.active * 0.16;
    }
    g.rotate(armAngleL);
    this.drawArm(g, coatDark, skinShade, armExtendL);
    g.restore();

    // Torso / Coat
    g.beginPath();
    g.moveTo(-148, -505);
    g.quadraticCurveTo(-185, -240, -162, 18);
    g.lineTo(162, 18);
    g.quadraticCurveTo(185, -240, 148, -505);
    g.closePath();
    g.fillStyle = coat;
    g.fill();
    g.lineWidth = 14;
    g.strokeStyle = INK;
    g.stroke();

    // Shirt V-neck & collar
    g.beginPath();
    g.moveTo(-66, -505);
    g.lineTo(0, -345);
    g.lineTo(66, -505);
    g.closePath();
    g.fillStyle = shirt;
    g.fill();
    g.lineWidth = 10;
    g.strokeStyle = INK;
    g.stroke();

    // Optional baker/shop apron
    if (this.opts.apron) {
      g.beginPath();
      g.moveTo(-98, -365);
      g.lineTo(98, -365);
      g.lineTo(126, 26);
      g.lineTo(-126, 26);
      g.closePath();
      g.fillStyle = '#f5efe4';
      g.fill();
      g.lineWidth = 10;
      g.strokeStyle = INK;
      g.stroke();
    }

    // Coat lapels & seam lines for EdgeShader depth
    g.beginPath();
    g.moveTo(0, -345);
    g.lineTo(0, 14);
    g.moveTo(-92, -495);
    g.lineTo(-42, -370);
    g.moveTo(92, -495);
    g.lineTo(42, -370);
    g.lineWidth = 9;
    g.strokeStyle = INK;
    g.stroke();

    // Neck & Head
    g.fillStyle = skinShade;
    g.strokeStyle = INK;
    g.lineWidth = 12;
    g.beginPath();
    g.roundRect(-38, -578, 76, 86, 22);
    g.fill();
    g.stroke();

    g.save();
    g.translate(0, -725);
    g.rotate(Math.sin(state.t * 1.4) * 0.025 + state.lean * 0.25);
    this.drawHead(g, skin, skinShade, hair, state.expr, state.blink > 0);
    g.restore();

    // Front Arm (Right arm in character space)
    g.save();
    g.translate(148, -455);
    let armAngleR = -0.18 - state.stride * 0.28;
    let armExtendR = 1.0;
    if (Math.abs(state.wave) > 0.01) {
      armAngleR = -2.25 + state.wave * 0.45;
    }
    if (state.reachR.active > 0.01) {
      const targetAngle = Math.atan2(state.reachR.dx * leftFlip, -state.reachR.dy);
      armAngleR = THREE.MathUtils.lerp(armAngleR, THREE.MathUtils.clamp(-targetAngle, -2.35, 2.35), state.reachR.active);
      armExtendR = 1 + state.reachR.active * 0.18;
    }
    g.rotate(armAngleR);
    this.drawArm(g, coat, skin, armExtendR);
    g.restore();

    g.restore(); // end upper body
    g.restore();
  }

  private drawLeg(g: CanvasRenderingContext2D, pants: string, isBack: boolean) {
    g.fillStyle = isBack ? shadeHex(pants, 0.78) : pants;
    g.strokeStyle = INK;
    g.lineWidth = 13;
    g.beginPath();
    g.roundRect(-42, 0, 84, 595, 34);
    g.fill();
    g.stroke();

    // Shoe
    g.fillStyle = isBack ? '#2c1e16' : '#3a271d';
    g.beginPath();
    g.moveTo(-48, 575);
    g.lineTo(74, 575);
    g.quadraticCurveTo(106, 595, 92, 636);
    g.lineTo(-52, 636);
    g.closePath();
    g.fill();
    g.stroke();
  }

  private drawArm(g: CanvasRenderingContext2D, coatColor: string, skinColor: string, stretch: number) {
    const len = 340 * stretch;
    g.fillStyle = coatColor;
    g.strokeStyle = INK;
    g.lineWidth = 12;
    g.beginPath();
    g.roundRect(-36, -18, 72, len, 32);
    g.fill();
    g.stroke();

    // Hand
    g.fillStyle = skinColor;
    g.beginPath();
    g.arc(0, len + 20, 36, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }

  private drawHead(
    g: CanvasRenderingContext2D,
    skin: string,
    skinShade: string,
    hair: string,
    expr: FaceExpr,
    blinking: boolean
  ) {
    // Ears
    g.fillStyle = skinShade;
    g.strokeStyle = INK;
    g.lineWidth = 11;
    g.beginPath();
    g.arc(-152, 15, 30, 0, Math.PI * 2);
    g.arc(152, 15, 30, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // Head silhouette
    g.fillStyle = skin;
    g.lineWidth = 14;
    g.beginPath();
    g.ellipse(0, 0, 150, 174, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // Cheek warmth
    g.fillStyle = 'rgba(214, 108, 76, 0.22)';
    g.beginPath();
    g.ellipse(-74, 42, 32, 18, 0, 0, Math.PI * 2);
    g.ellipse(74, 42, 32, 18, 0, 0, Math.PI * 2);
    g.fill();

    // Hair cap
    g.fillStyle = hair;
    g.beginPath();
    g.moveTo(-152, -26);
    g.quadraticCurveTo(-162, -185, 0, -196);
    g.quadraticCurveTo(162, -185, 152, -26);
    g.quadraticCurveTo(88, -96, -15, -72);
    g.quadraticCurveTo(-96, -86, -152, -26);
    g.closePath();
    g.fill();
    g.stroke();

    // Baker / flat cap
    if (this.opts.hat) {
      g.fillStyle = '#f6efe2';
      g.beginPath();
      g.ellipse(0, -172, 138, 64, 0, Math.PI, 0);
      g.rect(-122, -172, 244, 52);
      g.fill();
      g.stroke();
    }

    // Eyes
    const eyeY = -12;
    const eyeX = 56;
    if (blinking) {
      g.lineWidth = 10;
      g.strokeStyle = INK;
      g.beginPath();
      g.moveTo(-eyeX - 24, eyeY);
      g.lineTo(-eyeX + 24, eyeY);
      g.moveTo(eyeX - 24, eyeY);
      g.lineTo(eyeX + 24, eyeY);
      g.stroke();
    } else {
      const eyeR = expr === 'shock' ? 26 : 19;
      g.fillStyle = '#fff9f2';
      g.strokeStyle = INK;
      g.lineWidth = 8;
      g.beginPath();
      g.arc(-eyeX, eyeY, eyeR, 0, Math.PI * 2);
      g.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      g.fillStyle = INK;
      const pupilR = expr === 'shock' ? 9 : 11;
      g.beginPath();
      g.arc(-eyeX + 4, eyeY, pupilR, 0, Math.PI * 2);
      g.arc(eyeX + 4, eyeY, pupilR, 0, Math.PI * 2);
      g.fill();
    }

    // Eyebrows per expression
    g.strokeStyle = INK;
    g.lineWidth = 11;
    g.beginPath();
    if (expr === 'angry') {
      g.moveTo(-eyeX - 32, eyeY - 46);
      g.lineTo(-eyeX + 24, eyeY - 24);
      g.moveTo(eyeX + 32, eyeY - 46);
      g.lineTo(eyeX - 24, eyeY - 24);
    } else if (expr === 'tired' || expr === 'down') {
      g.moveTo(-eyeX - 32, eyeY - 24);
      g.lineTo(-eyeX + 24, eyeY - 40);
      g.moveTo(eyeX + 32, eyeY - 24);
      g.lineTo(eyeX - 24, eyeY - 40);
    } else if (expr === 'shock') {
      g.moveTo(-eyeX - 28, eyeY - 52);
      g.quadraticCurveTo(-eyeX, eyeY - 68, -eyeX + 28, eyeY - 52);
      g.moveTo(eyeX - 28, eyeY - 52);
      g.quadraticCurveTo(eyeX, eyeY - 68, eyeX + 28, eyeY - 52);
    } else {
      g.moveTo(-eyeX - 28, eyeY - 40);
      g.quadraticCurveTo(-eyeX, eyeY - 50, -eyeX + 26, eyeY - 38);
      g.moveTo(eyeX - 26, eyeY - 38);
      g.quadraticCurveTo(eyeX, eyeY - 50, eyeX + 28, eyeY - 40);
    }
    g.stroke();

    // Nose
    g.beginPath();
    g.moveTo(6, -12);
    g.quadraticCurveTo(28, 30, 4, 46);
    g.lineWidth = 9;
    g.stroke();

    // Mouth per expression
    g.beginPath();
    g.lineWidth = 11;
    if (expr === 'happy') {
      g.moveTo(-48, 74);
      g.quadraticCurveTo(0, 122, 52, 74);
      g.closePath();
      g.fillStyle = '#fff5ea';
      g.fill();
      g.stroke();
    } else if (expr === 'smirk') {
      g.moveTo(-36, 84);
      g.quadraticCurveTo(18, 96, 52, 68);
      g.stroke();
    } else if (expr === 'shock') {
      g.ellipse(0, 92, 26, 36, 0, 0, Math.PI * 2);
      g.fillStyle = '#5c2620';
      g.fill();
      g.stroke();
    } else if (expr === 'tired' || expr === 'down') {
      g.moveTo(-40, 96);
      g.quadraticCurveTo(0, 74, 40, 96);
      g.stroke();
    } else if (expr === 'angry') {
      g.moveTo(-44, 96);
      g.lineTo(-14, 80);
      g.lineTo(14, 94);
      g.lineTo(44, 80);
      g.stroke();
    }
  }
}

/**
 * Draws first-person POV hands on the 2D overlay canvas when `L.hands(...)` is active.
 */
export function drawPovHandsOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  hands: HandsConfig | null
) {
  if (!hands) return;

  const drawSingleHand = (
    side: 'left' | 'right',
    cfg: NonNullable<HandsConfig['left']>
  ) => {
    const t0 = cfg.t0 ?? 0;
    const t1 = cfg.t1 ?? 999;
    if (t < t0 || t > t1) return;

    const fadeIn = clamp01((t - t0) / 0.25);
    const fadeOut = clamp01((t1 - t) / 0.25);
    const vis = Math.min(fadeIn, fadeOut);
    if (vis <= 0.01) return;

    const bob = Math.sin(t * 4.5) * (cfg.bob ?? 14);
    const baseX = (cfg.x ?? (side === 'left' ? 0.26 : 0.74)) * w;
    const baseY = (cfg.y ?? 0.86) * h + (1 - vis) * 260 + bob;
    const dir = side === 'left' ? 1 : -1;

    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.rotate(dir * -0.18);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 10;

    // Sleeve
    ctx.fillStyle = cfg.sleeve ?? '#3b4a5e';
    ctx.beginPath();
    ctx.roundRect(-78, 80, 156, 360, 44);
    ctx.fill();
    ctx.stroke();

    // Hand palm & thumb
    ctx.fillStyle = cfg.skin ?? '#eec7a3';
    ctx.beginPath();
    ctx.ellipse(0, 26, 76, 86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Held prop
    if (cfg.hold === 'cup') {
      ctx.fillStyle = '#f8f4ec';
      ctx.beginPath();
      ctx.roundRect(-58, -116, 116, 146, 16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e7eef4';
      ctx.fillRect(-46, -98, 92, 108);
    } else if (cfg.hold === 'bread') {
      ctx.fillStyle = '#d98a3c';
      ctx.beginPath();
      ctx.ellipse(0, -48, 84, 54, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (cfg.hold === 'coin') {
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath();
      ctx.arc(0, -48, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (cfg.hold === 'bag') {
      ctx.fillStyle = '#c49a6c';
      ctx.beginPath();
      ctx.roundRect(-70, -120, 140, 150, 14);
      ctx.fill();
      ctx.stroke();
    } else if (cfg.hold === 'flashlight') {
      ctx.fillStyle = '#1f2937';
      ctx.beginPath();
      ctx.roundRect(-24, -135, 48, 150, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.fillRect(-34, -172, 68, 42);
      ctx.strokeRect(-34, -172, 68, 42);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(-26, -180, 52, 10);
    } else if (cfg.hold === 'key') {
      ctx.fillStyle = '#d4a345';
      ctx.beginPath();
      ctx.arc(0, -45, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-8, -110, 16, 70);
      ctx.fillRect(8, -108, 20, 10);
      ctx.fillRect(8, -90, 15, 10);
    }

    // Wrapping fingers
    ctx.fillStyle = cfg.skin ?? '#eec7a3';
    for (let f = 0; f < 3; f++) {
      ctx.beginPath();
      ctx.roundRect(dir * 26 - 24, -18 + f * 30, 56, 24, 12);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  };

  if (hands.left) drawSingleHand('left', hands.left);
  if (hands.right) drawSingleHand('right', hands.right);
}
