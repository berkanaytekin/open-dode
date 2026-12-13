import * as THREE from 'three';
import { GASILHANE_DURATION } from './gasilhaneAudio';
import { getGasilhaneDecalTexture, getProceduralPbrMaps } from './pbrTextures';
import type { LookAPI, PreProductionPlan } from './types';

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/**
 * Generates dynamic Kopya face portrait texture (closed eyes -> sudden open dark eyes + eerie smirk).
 */
function createKopyaFaceCanvas() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  let lastState = '';
  const draw = (eyesOpen: number, smirk: number) => {
    const key = `${eyesOpen.toFixed(2)}|${smirk.toFixed(2)}`;
    if (key === lastState) return;
    lastState = key;

    ctx.clearRect(0, 0, 512, 512);
    // Wet cotton shroud frame edge (balanced non-clipping tone)
    ctx.fillStyle = '#9aa4af';
    ctx.fillRect(0, 0, 512, 512);

    // Marble-pale face oval identical to Emre
    const skinGrad = ctx.createRadialGradient(236, 224, 24, 256, 256, 210);
    skinGrad.addColorStop(0, '#c0c7d0');
    skinGrad.addColorStop(0.68, '#9aa4b0');
    skinGrad.addColorStop(1, '#687280');
    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.ellipse(256, 256, 168, 212, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner wet shroud cloth folds framing chin & forehead
    ctx.strokeStyle = '#7e8996';
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.ellipse(256, 256, 194, 232, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Dark under-eye hollows
    ctx.fillStyle = 'rgba(20, 24, 38, 0.45)';
    ctx.beginPath();
    ctx.ellipse(194, 236, 36, 15, 0, 0, Math.PI * 2);
    ctx.ellipse(318, 236, 36, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes (closed calm corpse -> snaps open with dilated dark irises)
    [194, 318].forEach((ex) => {
      if (eyesOpen <= 0.05) {
        ctx.strokeStyle = '#181c22';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(ex - 28, 214);
        ctx.quadraticCurveTo(ex, 224, ex + 28, 214);
        ctx.stroke();
      } else {
        const h = 16 * eyesOpen;
        ctx.fillStyle = '#dce3ea';
        ctx.beginPath();
        ctx.ellipse(ex, 214, 28, h, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#090b0f';
        ctx.beginPath();
        ctx.arc(ex, 214, Math.min(13, h + 1), 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(ex + 4, 210, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#12151a';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(ex - 29, 214);
        ctx.quadraticCurveTo(ex, 214 - h - 4, ex + 29, 214);
        ctx.stroke();
      }
    });

    // Brows
    ctx.strokeStyle = '#1d1612';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(164, 182 - smirk * 6);
    ctx.quadraticCurveTo(194, 170 - smirk * 8, 224, 184);
    ctx.moveTo(288, 184);
    ctx.quadraticCurveTo(318, 170 - smirk * 8, 348, 182 - smirk * 6);
    ctx.stroke();

    // Nose shadow
    ctx.fillStyle = 'rgba(18, 22, 32, 0.30)';
    ctx.beginPath();
    ctx.moveTo(248, 210);
    ctx.lineTo(270, 280);
    ctx.lineTo(240, 288);
    ctx.closePath();
    ctx.fill();

    // Subtle stubble
    ctx.fillStyle = 'rgba(22, 22, 28, 0.30)';
    ctx.beginPath();
    ctx.moveTo(148, 288);
    ctx.quadraticCurveTo(166, 405, 256, 434);
    ctx.quadraticCurveTo(346, 405, 364, 288);
    ctx.quadraticCurveTo(300, 326, 256, 324);
    ctx.quadraticCurveTo(212, 326, 148, 288);
    ctx.closePath();
    ctx.fill();

    // Bluish pale lips morphing into cold eerie half-smile (smirk)
    ctx.strokeStyle = '#202632';
    ctx.lineWidth = 5;
    ctx.fillStyle = '#5e6d82';
    ctx.beginPath();
    ctx.moveTo(214, 342);
    ctx.quadraticCurveTo(256, 344 + smirk * 10, 302, 342 - smirk * 20);
    ctx.quadraticCurveTo(256, 356 + smirk * 8, 214, 342);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    tex.needsUpdate = true;
  };

  draw(0, 0);
  return { tex, draw };
}

/**
 * Programmatic builder for "GASİLHANE NÖBETİ — BÖLÜM 1: ÜÇ TÖRE KURALI".
 * Rebuilt with anti-glare dark cinematic PBR lighting (zero whiteout bloom) and
 * 42 dedicated voice-synced shots where every spoken phrase cuts to or animates
 * the exact subject, prop, or horror beat being described.
 */
export function buildGasilhaneScene(L: LookAPI) {
  L.scene({
    dur: GASILHANE_DURATION,
    bg: '#070a0e',
    ground: '#11161a',
    edge: 0.0,
    bloom: 0.0,
    fog: { color: '#080c10', density: 0.024 },
    sun: 0.12,
    warm: 0.25,
    wet: false,
    dust: 0.12,
    envIntensity: 0.05,
  });

  const root = L.getRoot?.() as THREE.Group | undefined;
  if (!root) return;

  const addMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D = root
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Balanced dark-horror PBR albedos (never clipped white under point lights)
  const pbrTile = getProceduralPbrMaps('tile', '#6f827c', 4);
  if (pbrTile) {
    pbrTile.map.repeat.set(5, 3);
    pbrTile.roughnessMap.repeat.set(5, 3);
    pbrTile.bumpMap.repeat.set(5, 3);
  }
  const tileMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: pbrTile?.map ?? null,
    roughnessMap: pbrTile?.roughnessMap ?? null,
    bumpMap: pbrTile?.bumpMap ?? null,
    bumpScale: 0.025,
    roughness: 0.44,
    metalness: 0.03,
    clearcoat: 0.16,
    clearcoatRoughness: 0.35,
  });

  const pbrMarble = getProceduralPbrMaps('marble', '#7e888e', 4);
  const marbleMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: pbrMarble?.map ?? null,
    roughnessMap: pbrMarble?.roughnessMap ?? null,
    bumpMap: pbrMarble?.bumpMap ?? null,
    bumpScale: 0.015,
    roughness: 0.36,
    metalness: 0.04,
    clearcoat: 0.24,
    clearcoatRoughness: 0.28,
  });

  const pbrConcrete = getProceduralPbrMaps('concrete', '#454c52', 4);
  if (pbrConcrete) {
    pbrConcrete.map.repeat.set(4, 3);
    pbrConcrete.bumpMap.repeat.set(4, 3);
  }
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbrConcrete?.map ?? null,
    roughnessMap: pbrConcrete?.roughnessMap ?? null,
    bumpMap: pbrConcrete?.bumpMap ?? null,
    bumpScale: 0.03,
    roughness: 0.92,
    metalness: 0.04,
  });

  const pbrRust = getProceduralPbrMaps('rust', '#683f2a', 4);
  const rustMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbrRust?.map ?? null,
    roughnessMap: pbrRust?.roughnessMap ?? null,
    bumpMap: pbrRust?.bumpMap ?? null,
    bumpScale: 0.035,
    roughness: 0.8,
    metalness: 0.45,
  });

  const copperMat = new THREE.MeshStandardMaterial({
    color: '#9c5f36',
    roughness: 0.34,
    metalness: 0.78,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: '#b08632',
    roughness: 0.36,
    metalness: 0.8,
  });

  const darkIronMat = new THREE.MeshStandardMaterial({
    color: '#182420',
    roughness: 0.58,
    metalness: 0.65,
  });

  const rawIronMat = new THREE.MeshStandardMaterial({
    color: '#2c3238',
    roughness: 0.52,
    metalness: 0.75,
  });

  // =========================================================================
  // ZONE A (x = 0): GASİLHANE YIKAMA SALONU
  // =========================================================================
  const zoneA = new THREE.Group();
  zoneA.name = 'ZoneA_Gasilhane';
  root.add(zoneA);

  // Tiled back wall, side walls, ceiling, floor slab
  addMesh(new THREE.BoxGeometry(6.8, 3.6, 0.2), tileMat, 0, 1.8, -3.4, zoneA);
  addMesh(new THREE.BoxGeometry(0.2, 3.6, 7.6), tileMat, -3.3, 1.8, 0.3, zoneA);
  addMesh(new THREE.BoxGeometry(0.2, 3.6, 7.6), tileMat, 3.3, 1.8, 0.3, zoneA);
  addMesh(new THREE.BoxGeometry(6.8, 0.2, 7.6), concreteMat, 0, 3.65, 0.3, zoneA);
  addMesh(new THREE.BoxGeometry(6.8, 0.04, 7.6), tileMat, 0, 0.02, 0.3, zoneA);

  // Stainless floor drain grating beside teneşir
  const drainMat = new THREE.MeshStandardMaterial({
    color: '#3f4b57',
    roughness: 0.42,
    metalness: 0.78,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  addMesh(new THREE.BoxGeometry(0.65, 0.015, 0.28), drainMat, 0.0, 0.045, 0.25, zoneA);

  // Enamel "GASİLHANE" sign on back wall (left-center)
  const signTex = getGasilhaneDecalTexture('sign', 4);
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.52, metalness: 0.12 });
  addMesh(new THREE.BoxGeometry(1.35, 0.48, 0.04), signMat, -0.05, 2.48, -3.28, zoneA);

  // Analog Wall Clock showing 02:40 right beside GASİLHANE sign
  const clockTex = getGasilhaneDecalTexture('clock', 4);
  const clockBody = addMesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 24), rawIronMat, 0.98, 2.48, -3.27, zoneA);
  clockBody.rotation.x = Math.PI / 2;
  addMesh(new THREE.CircleGeometry(0.2, 24), new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.7 }), 0.98, 2.48, -3.242, zoneA);

  // Interior bolted iron exit door on back-right wall ("İçeriden sürgülü gasilhanede")
  const innerDoorGroup = new THREE.Group();
  innerDoorGroup.position.set(2.15, 0, -3.26);
  zoneA.add(innerDoorGroup);
  addMesh(new THREE.BoxGeometry(1.12, 2.28, 0.08), rawIronMat, 0, 1.14, 0, innerDoorGroup);
  addMesh(new THREE.BoxGeometry(0.98, 2.16, 0.06), darkIronMat, 0, 1.12, 0.025, innerDoorGroup);
  // Slide-bolt firmly locked inside Zone A
  addMesh(new THREE.BoxGeometry(0.14, 0.11, 0.05), rawIronMat, -0.2, 1.12, 0.075, innerDoorGroup);
  addMesh(new THREE.BoxGeometry(0.14, 0.11, 0.05), rawIronMat, 0.2, 1.12, 0.075, innerDoorGroup);
  const innerBolt = addMesh(new THREE.CylinderGeometry(0.024, 0.024, 0.56, 12), brassMat, 0.0, 1.12, 0.085, innerDoorGroup);
  innerBolt.rotation.z = Math.PI / 2;

  // Copper wall faucets & stone trough on back-left wall
  for (const fx of [-1.42, -0.92]) {
    addMesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 12), copperMat, fx, 1.65, -3.24, zoneA);
    const spout = addMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 12), copperMat, fx, 1.48, -3.12, zoneA);
    spout.rotation.x = Math.PI / 2;
    addMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12), brassMat, fx, 1.56, -3.16, zoneA);
  }
  addMesh(new THREE.BoxGeometry(0.95, 0.72, 0.45), marbleMat, -1.17, 0.36, -3.05, zoneA);

  // Gravity water droplet falling from left copper faucet onto stone trough
  const dropletMat = new THREE.MeshPhysicalMaterial({ color: '#8acae0', roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.9 });
  const droplet = addMesh(new THREE.SphereGeometry(0.024, 12, 12), dropletMat, -1.42, 1.44, -2.98, zoneA);
  const rippleRing = new THREE.Mesh(
    new THREE.RingGeometry(0.03, 0.06, 24),
    new THREE.MeshBasicMaterial({ color: '#7abbd6', transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  rippleRing.rotation.x = -Math.PI / 2;
  rippleRing.position.set(-1.42, 0.735, -2.98);
  zoneA.add(rippleRing);

  // Copper bowl ("bakır tas") on wet floor foreground left (grounded at y=0.04)
  const bowlGroup = new THREE.Group();
  bowlGroup.position.set(-0.72, 0.04, 0.85);
  const bowlPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.11, 0.0),
    new THREE.Vector2(0.165, 0.06),
    new THREE.Vector2(0.18, 0.115),
    new THREE.Vector2(0.192, 0.122),
    new THREE.Vector2(0.172, 0.122),
    new THREE.Vector2(0.15, 0.065),
    new THREE.Vector2(0.095, 0.012),
    new THREE.Vector2(0.0, 0.012),
  ];
  const bowlGeo = new THREE.LatheGeometry(bowlPts, 28);
  const bowlMesh = new THREE.Mesh(bowlGeo, copperMat);
  bowlMesh.castShadow = true;
  bowlMesh.receiveShadow = true;
  bowlGroup.add(bowlMesh);
  zoneA.add(bowlGroup);

  // Overhead flickering fluorescent fixture (crisp tube, balanced intensity, NO blinding cone)
  addMesh(new THREE.BoxGeometry(1.5, 0.09, 0.22), rawIronMat, 0, 3.22, -0.75, zoneA);
  const fluorTubeMat = new THREE.MeshBasicMaterial({ color: '#bfe2eb' });
  addMesh(new THREE.CylinderGeometry(0.024, 0.024, 1.38, 14), fluorTubeMat, 0, 3.15, -0.75, zoneA).rotation.z = Math.PI / 2;
  const fluorLight = new THREE.PointLight('#cbe4ec', 1.55, 9.5, 1.6);
  fluorLight.position.set(0, 2.95, -0.75);
  zoneA.add(fluorLight);

  // Subtle cool fill inside Zone A so corners remain readable without washing shadows
  const zoneAFill = new THREE.PointLight('#526b75', 0.55, 10, 1.5);
  zoneAFill.position.set(-0.6, 2.1, 1.8);
  zoneA.add(zoneAFill);

  // Subtle low floor mist
  const floorMistMat = new THREE.MeshBasicMaterial({
    color: '#738b94',
    transparent: true,
    opacity: 0.045,
    depthWrite: false,
  });
  const mist1 = addMesh(new THREE.PlaneGeometry(6.2, 6.2), floorMistMat, 0, 0.12, -0.4, zoneA);
  mist1.rotation.x = -Math.PI / 2;
  mist1.castShadow = false;

  // Marble Teneşir Table (grounded at y = 0.04)
  const tenesirGroup = new THREE.Group();
  tenesirGroup.position.set(0, 0.04, -0.75);
  zoneA.add(tenesirGroup);
  [
    [-0.84, -0.32],
    [0.84, -0.32],
    [-0.84, 0.32],
    [0.84, 0.32],
  ].forEach(([lx, lz]) => {
    addMesh(new THREE.BoxGeometry(0.16, 0.76, 0.16), marbleMat, lx, 0.38, lz, tenesirGroup);
  });
  addMesh(new THREE.BoxGeometry(2.14, 0.11, 0.94), marbleMat, 0, 0.81, 0, tenesirGroup);
  addMesh(new THREE.BoxGeometry(2.14, 0.04, 0.05), marbleMat, 0, 0.885, -0.445, tenesirGroup);
  addMesh(new THREE.BoxGeometry(2.14, 0.04, 0.05), marbleMat, 0, 0.885, 0.445, tenesirGroup);
  addMesh(new THREE.BoxGeometry(0.05, 0.04, 0.94), marbleMat, -1.045, 0.885, 0, tenesirGroup);

  // Shrouded Body + Breathing Chest + Peeling Face Flap + Kopya Reveal Portrait
  const shroudGroup = new THREE.Group();
  shroudGroup.position.set(0, 0.88, 0);
  tenesirGroup.add(shroudGroup);

  const shroudMat = new THREE.MeshPhysicalMaterial({
    color: '#9faab5',
    roughness: 0.88,
    metalness: 0.02,
    sheen: 0.15,
    sheenRoughness: 0.75,
    sheenColor: new THREE.Color('#c2ccd6'),
    bumpMap: pbrConcrete?.bumpMap ?? null,
    bumpScale: 0.015,
  });

  const legsShroud = addMesh(new THREE.CylinderGeometry(0.14, 0.18, 0.95, 18), shroudMat, 0.36, 0.13, 0, shroudGroup);
  legsShroud.rotation.z = Math.PI / 2;
  legsShroud.scale.set(0.75, 1, 1.35);

  const chestShroud = addMesh(new THREE.CylinderGeometry(0.21, 0.17, 0.72, 20), shroudMat, -0.25, 0.15, 0, shroudGroup);
  chestShroud.rotation.z = Math.PI / 2;
  chestShroud.scale.set(0.76, 1, 1.38);

  const tieMat = new THREE.MeshStandardMaterial({ color: '#6b7580', roughness: 0.88 });
  [-0.54, 0.05, 0.62].forEach((bx) => {
    addMesh(new THREE.TorusGeometry(0.22, 0.014, 8, 22), tieMat, bx, 0.13, 0, shroudGroup).rotation.y = Math.PI / 2;
  });

  const headShroud = addMesh(new THREE.SphereGeometry(0.155, 20, 16), shroudMat, -0.74, 0.14, 0, shroudGroup);
  headShroud.scale.set(1.18, 0.85, 0.92);

  const kopyaPortrait = createKopyaFaceCanvas();
  const kopyaFaceMat = new THREE.MeshStandardMaterial({
    map: kopyaPortrait.tex,
    roughness: 0.74,
    metalness: 0.02,
  });
  const kopyaFacePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.31), kopyaFaceMat);
  kopyaFacePlane.position.set(-0.75, 0.272, 0);
  kopyaFacePlane.rotation.x = -Math.PI / 2;
  kopyaFacePlane.rotation.z = Math.PI / 2;
  shroudGroup.add(kopyaFacePlane);

  const faceFlapPivot = new THREE.Group();
  faceFlapPivot.position.set(-0.58, 0.275, 0);
  shroudGroup.add(faceFlapPivot);
  addMesh(new THREE.BoxGeometry(0.36, 0.028, 0.31), shroudMat, -0.18, 0.01, 0, faceFlapPivot);

  // Cold rising breath vapor puffs above shrouded face
  const breathPuffs: THREE.Mesh[] = [];
  const puffMat = new THREE.MeshBasicMaterial({ color: '#bdd8e3', transparent: true, opacity: 0.0, depthWrite: false });
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.055 + i * 0.012, 10, 10), puffMat.clone());
    p.position.set(-0.76, 0.32, 0);
    shroudGroup.add(p);
    breathPuffs.push(p);
  }

  // Emre in Gasilhane + calibrated Flashlight SpotLight
  const emreA = L.person('emre_a', {
    x: -1.45,
    z: 0.65,
    scale: 1.0,
    style: 'realistic',
    coat: '#1e2c44',
    shirt: '#7e8691',
    hair: '#2b1d15',
    skin: '#d9ac8a',
    stubble: true,
    underEyeDark: true,
    zipper: true,
    holdProp: 'flashlight',
    tremble: 0.9,
  });
  emreA.face(0, 'tired').face(16.4, 'shock').face(74.0, 'tired').face(96.0, 'shock').face(107.0, 'shock');
  emreA.walk(6.2, 8.1, -1.75, 1.35, -1.25, 0.5);
  emreA.walk(16.6, 18.8, -1.25, 0.5, -1.42, 0.68);
  emreA.walk(74.1, 76.2, -1.65, 1.35, -0.95, 0.55);
  emreA.walk(101.8, 104.5, -1.15, 0.55, -0.68, -0.22);
  emreA.walk(130.5, 132.2, -0.68, -0.22, -1.35, 0.45);
  emreA.lean(104.2, 0.14).reach(104.8, -0.62, 1.12, -0.75);

  const flashlightSpot = new THREE.SpotLight('#e8f2f8', 1.85, 8.5, Math.PI / 8, 0.7, 1.7);
  flashlightSpot.position.set(-1.1, 1.18, 0.45);
  const flashTarget = new THREE.Object3D();
  flashTarget.position.set(-0.3, 1.02, -0.75);
  zoneA.add(flashTarget);
  flashlightSpot.target = flashTarget;
  zoneA.add(flashlightSpot);

  // =========================================================================
  // ZONE D (x = -24): EMRE'NİN EVİ (Flashback 19.15s -> 37.10s)
  // =========================================================================
  const zoneD = new THREE.Group();
  zoneD.position.set(-24, 0, 0);
  root.add(zoneD);

  const pbrPlaster = getProceduralPbrMaps('plaster', '#3d342e', 4);
  const plasterMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbrPlaster?.map ?? null,
    bumpMap: pbrPlaster?.bumpMap ?? null,
    roughness: 0.92,
  });
  const pbrWood = getProceduralPbrMaps('wood', '#4f3320', 4);
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbrWood?.map ?? null,
    roughnessMap: pbrWood?.roughnessMap ?? null,
    bumpMap: pbrWood?.bumpMap ?? null,
    roughness: 0.72,
  });

  addMesh(new THREE.BoxGeometry(6.2, 3.4, 0.2), plasterMat, 0, 1.7, -2.6, zoneD);
  addMesh(new THREE.BoxGeometry(0.2, 3.4, 5.6), plasterMat, -3.0, 1.7, 0.1, zoneD);
  addMesh(new THREE.BoxGeometry(0.2, 3.4, 5.6), plasterMat, 3.0, 1.7, 0.1, zoneD);
  addMesh(new THREE.BoxGeometry(6.2, 0.04, 5.6), woodMat, 0, 0.02, 0.1, zoneD);

  // Wooden Table
  addMesh(new THREE.BoxGeometry(1.6, 0.06, 0.92), woodMat, 0, 0.76, -0.35, zoneD);
  [
    [-0.7, -0.72],
    [0.7, -0.72],
    [-0.7, 0.02],
    [0.7, 0.02],
  ].forEach(([lx, lz]) => addMesh(new THREE.BoxGeometry(0.07, 0.74, 0.07), woodMat, lx, 0.37, lz, zoneD));

  // Warm tungsten desk lamp (calibrated so paper & photo read clearly)
  addMesh(new THREE.CylinderGeometry(0.09, 0.11, 0.03, 16), brassMat, -0.58, 0.805, -0.58, zoneD);
  addMesh(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 10), brassMat, -0.58, 0.97, -0.58, zoneD);
  addMesh(new THREE.ConeGeometry(0.13, 0.14, 16), new THREE.MeshStandardMaterial({ color: '#9c4509', emissive: '#d97b24', emissiveIntensity: 0.25 }), -0.51, 1.12, -0.52, zoneD);
  const deskLampLight = new THREE.PointLight('#ffb15e', 1.38, 7.0, 1.6);
  deskLampLight.position.set(-0.42, 1.18, -0.38);
  zoneD.add(deskLampLight);

  const homeRoomFill = new THREE.PointLight('#4c5c70', 0.45, 9.0, 1.5);
  homeRoomFill.position.set(0.6, 1.9, 1.2);
  zoneD.add(homeRoomFill);

  // Framed Family Photo (Anne & Zeynep) angled on wooden desk ("duyacağın sesin kendi annene ait olacağını bilmiyordun")
  const photoTex = getGasilhaneDecalTexture('photo', 4);
  const photoFrame = addMesh(
    new THREE.BoxGeometry(0.22, 0.27, 0.02),
    new THREE.MeshStandardMaterial({ map: photoTex, roughness: 0.76 }),
    -0.46,
    0.925,
    -0.38,
    zoneD
  );
  photoFrame.rotation.y = 0.34;
  photoFrame.rotation.x = -0.14;

  // Hospital Invoice ("550.000 TL") resting flat on table
  const invTex = getGasilhaneDecalTexture('invoice', 4);
  const invMesh = addMesh(
    new THREE.BoxGeometry(0.32, 0.006, 0.41),
    new THREE.MeshStandardMaterial({ map: invTex, roughness: 0.88 }),
    -0.14,
    0.794,
    -0.22,
    zoneD
  );
  invMesh.rotation.y = 0.07;

  // Smartphone ("+250.000 TL Gelen Transfer") on table
  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(0.24, 0.795, -0.22);
  phoneGroup.rotation.y = -0.14;
  zoneD.add(phoneGroup);
  addMesh(new THREE.BoxGeometry(0.11, 0.012, 0.21), rawIronMat, 0, 0, 0, phoneGroup);
  const phoneTex = getGasilhaneDecalTexture('phone', 4);
  const phoneScreenMat = new THREE.MeshStandardMaterial({
    map: phoneTex,
    emissive: '#34d399',
    emissiveMap: phoneTex,
    emissiveIntensity: 0.14,
    roughness: 0.3,
  });
  const phoneScreen = addMesh(new THREE.PlaneGeometry(0.096, 0.185), phoneScreenMat, 0, 0.007, 0, phoneGroup);
  phoneScreen.rotation.x = -Math.PI / 2;

  // Antique Brass Key dropping onto table
  const tableKeyGroup = new THREE.Group();
  tableKeyGroup.position.set(0.04, 0.8, 0.02);
  zoneD.add(tableKeyGroup);
  const keyRing = addMesh(new THREE.TorusGeometry(0.024, 0.005, 8, 18), brassMat, -0.045, 0, 0, tableKeyGroup);
  keyRing.rotation.x = Math.PI / 2;
  addMesh(new THREE.CylinderGeometry(0.005, 0.005, 0.095, 10), brassMat, 0.015, 0, 0, tableKeyGroup).rotation.z = Math.PI / 2;
  addMesh(new THREE.BoxGeometry(0.018, 0.005, 0.018), brassMat, 0.052, 0, 0.01, tableKeyGroup);

  const emreHome = L.person('emre_d', {
    x: -24.55,
    z: -0.98,
    scale: 1.0,
    style: 'realistic',
    coat: '#1e2c44',
    shirt: '#7e8691',
    hair: '#2b1d15',
    skin: '#d9ac8a',
    stubble: true,
    underEyeDark: true,
    zipper: true,
  });
  emreHome.face(19.0, 'tired').face(31.2, 'shock');
  emreHome.lean(24.0, 0.12).reach(34.8, -23.95, 0.85, -0.2);

  // =========================================================================
  // ZONE E (x = -48): MEZARLIK İDARE ODASI (Salih Bey 37.10s -> 52.35s)
  // =========================================================================
  const zoneE = new THREE.Group();
  zoneE.position.set(-48, 0, 0);
  root.add(zoneE);

  addMesh(new THREE.BoxGeometry(6.4, 3.5, 0.2), plasterMat, 0, 1.75, -2.8, zoneE);
  addMesh(new THREE.BoxGeometry(6.4, 1.25, 0.24), woodMat, 0, 0.625, -2.76, zoneE);
  addMesh(new THREE.BoxGeometry(0.2, 3.5, 5.8), woodMat, -3.1, 1.75, 0, zoneE);
  addMesh(new THREE.BoxGeometry(0.2, 3.5, 5.8), woodMat, 3.1, 1.75, 0, zoneE);
  addMesh(new THREE.BoxGeometry(6.4, 0.04, 5.8), woodMat, 0, 0.02, 0, zoneE);
  addMesh(new THREE.BoxGeometry(1.7, 0.78, 0.85), woodMat, 0.15, 0.39, -0.35, zoneE);

  const officeLamp = new THREE.PointLight('#ffb966', 1.48, 8.5, 1.6);
  officeLamp.position.set(-0.1, 2.35, -0.2);
  zoneE.add(officeLamp);
  const officeFill = new THREE.PointLight('#594c3d', 0.45, 9.0, 1.5);
  officeFill.position.set(-0.8, 1.7, 1.4);
  zoneE.add(officeFill);

  const salih = L.person('salih_bey', {
    x: -47.72,
    z: -1.05,
    scale: 1.02,
    style: 'realistic',
    coat: '#2e333a',
    shirt: '#d6dade',
    hair: '#bfc6ce',
    skin: '#cfa182',
    mustache: 'gray_short',
    vest: true,
    collarless: true,
    holdProp: 'tespih',
  });
  salih.face(37.0, 'smirk').face(44.7, 'angry');
  salih.lean(44.8, 0.1);

  const emreE = L.person('emre_e', {
    x: -48.62,
    z: 0.45,
    scale: 1.0,
    flip: true,
    style: 'realistic',
    coat: '#1e2c44',
    shirt: '#7e8691',
    hair: '#2b1d15',
    skin: '#d9ac8a',
    stubble: true,
    underEyeDark: true,
    zipper: true,
  });
  emreE.face(37.0, 'down').face(41.5, 'tired');

  // =========================================================================
  // ZONE B (x = +24): KAZAN DAİRESİ KORİDORU
  // =========================================================================
  const zoneB = new THREE.Group();
  zoneB.position.set(24, 0, 0);
  root.add(zoneB);

  addMesh(new THREE.BoxGeometry(4.4, 3.4, 0.2), concreteMat, 0, 1.7, -2.5, zoneB);
  addMesh(new THREE.BoxGeometry(0.2, 3.4, 7.2), concreteMat, -2.1, 1.7, 0.8, zoneB);
  addMesh(new THREE.BoxGeometry(0.2, 3.4, 7.2), concreteMat, 2.1, 1.7, 0.8, zoneB);
  addMesh(new THREE.BoxGeometry(4.4, 0.2, 7.2), concreteMat, 0, 3.45, 0.8, zoneB);
  addMesh(new THREE.BoxGeometry(4.4, 0.04, 7.2), concreteMat, 0, 0.02, 0.8, zoneB);

  // Red emergency exit lamp (calibrated intensity so red doesn't clip details)
  addMesh(new THREE.BoxGeometry(0.38, 0.16, 0.1), new THREE.MeshBasicMaterial({ color: '#b91c1c' }), -0.75, 2.85, -2.36, zoneB);
  const redEmergencyLight = new THREE.PointLight('#dc2626', 1.85, 8.5, 1.6);
  redEmergencyLight.position.set(-0.55, 2.55, -1.95);
  zoneB.add(redEmergencyLight);

  const boilerSlateFill = new THREE.PointLight('#526273', 0.62, 8.5, 1.5);
  boilerSlateFill.position.set(0.45, 1.75, 0.1);
  zoneB.add(boilerSlateFill);

  // Overhead rusty hot-water pipes + vertical riser pipe
  const pipe1 = addMesh(new THREE.CylinderGeometry(0.11, 0.11, 6.8, 16), rustMat, -0.55, 2.55, 0.5, zoneB);
  pipe1.rotation.x = Math.PI / 2;
  const pipe2 = addMesh(new THREE.CylinderGeometry(0.085, 0.085, 6.8, 16), rustMat, 0.45, 2.7, 0.5, zoneB);
  pipe2.rotation.x = Math.PI / 2;
  addMesh(new THREE.CylinderGeometry(0.09, 0.09, 2.65, 16), rustMat, 0.0, 1.32, -2.28, zoneB);

  // Pressure Gauge next to valve
  const gaugeTex = getGasilhaneDecalTexture('gauge', 4);
  const gaugeBody = addMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 18), brassMat, 0.42, 1.72, -2.35, zoneB);
  gaugeBody.rotation.x = Math.PI / 2;
  addMesh(new THREE.CircleGeometry(0.095, 18), new THREE.MeshStandardMaterial({ map: gaugeTex, roughness: 0.72 }), 0.42, 1.72, -2.32, zoneB);
  const gaugeNeedle = addMesh(new THREE.BoxGeometry(0.01, 0.072, 0.008), new THREE.MeshBasicMaterial({ color: '#991b1b' }), 0.42, 1.72, -2.314, zoneB);

  // Rotating Chipped Red/Brass Wheel Valve
  const valveWheelGroup = new THREE.Group();
  valveWheelGroup.position.set(0.0, 1.38, -2.14);
  zoneB.add(valveWheelGroup);
  addMesh(new THREE.CylinderGeometry(0.032, 0.032, 0.16, 12), brassMat, 0, 0, -0.06, valveWheelGroup).rotation.x = Math.PI / 2;
  const redValveMat = new THREE.MeshStandardMaterial({ color: '#8f1d1d', roughness: 0.52, metalness: 0.4 });
  addMesh(new THREE.TorusGeometry(0.21, 0.026, 10, 24), redValveMat, 0, 0, 0.02, valveWheelGroup);
  addMesh(new THREE.BoxGeometry(0.4, 0.028, 0.02), brassMat, 0, 0, 0.02, valveWheelGroup);
  addMesh(new THREE.BoxGeometry(0.028, 0.4, 0.02), brassMat, 0, 0, 0.02, valveWheelGroup);

  const emreB = L.person('emre_b', {
    x: 23.42,
    z: -1.15,
    scale: 1.0,
    style: 'realistic',
    coat: '#1e2c44',
    shirt: '#7e8691',
    hair: '#2b1d15',
    skin: '#d9ac8a',
    stubble: true,
    underEyeDark: true,
    zipper: true,
    tremble: 1.0,
  });
  emreB.face(58.0, 'tired').face(78.2, 'shock');
  emreB.walk(76.3, 79.5, 23.1, 0.45, 23.58, -1.38);
  emreB.reach(80.35, 24.0, 1.38, -2.12);

  // =========================================================================
  // ZONE C (x = +48): BAHÇE DEMİR KAPISI & SELVİ BAHÇESİ
  // =========================================================================
  const zoneC = new THREE.Group();
  zoneC.position.set(48, 0, 0);
  root.add(zoneC);

  addMesh(new THREE.BoxGeometry(0.25, 3.6, 4.8), tileMat, -1.85, 1.8, 0.9, zoneC);
  addMesh(new THREE.BoxGeometry(0.25, 3.6, 4.8), tileMat, 1.85, 1.8, 0.9, zoneC);
  addMesh(new THREE.BoxGeometry(3.9, 0.9, 0.28), concreteMat, 0, 3.15, -1.4, zoneC);
  addMesh(new THREE.BoxGeometry(3.8, 0.04, 4.8), tileMat, 0, 0.02, 0.9, zoneC);

  const yardMat = new THREE.MeshStandardMaterial({ color: '#0f1417', roughness: 0.65, metalness: 0.04 });
  addMesh(new THREE.PlaneGeometry(32, 24), yardMat, 0, 0.015, -13.4, zoneC).rotation.x = -Math.PI / 2;

  const cypressMat = new THREE.MeshStandardMaterial({ color: '#070c0a', roughness: 0.94 });
  const cypressCoords: Array<[number, number, number]> = [
    [-2.8, -5.2, 4.8],
    [2.9, -5.6, 5.2],
    [-4.2, -8.5, 6.2],
    [4.4, -9.0, 5.8],
    [-1.4, -11.5, 6.5],
    [2.1, -12.0, 6.1],
  ];
  cypressCoords.forEach(([cx, cz, ch]) => {
    addMesh(new THREE.ConeGeometry(0.55, ch, 10), cypressMat, cx, ch / 2, cz, zoneC);
  });

  // Backlit moonlight outside & dim cool interior porch light
  const moonLight = new THREE.PointLight('#7ea9d4', 1.75, 14, 1.5);
  moonLight.position.set(0, 2.7, -4.2);
  zoneC.add(moonLight);

  const porchLight = new THREE.PointLight('#6a828c', 0.72, 7.5, 1.6);
  porchLight.position.set(0, 2.4, 0.6);
  zoneC.add(porchLight);

  const gateGroup = new THREE.Group();
  gateGroup.position.set(0, 0, -1.4);
  zoneC.add(gateGroup);

  const frostedGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#6e8491',
    roughness: 0.68,
    metalness: 0.03,
    transparent: true,
    opacity: 0.48,
  });

  [-0.78, 0.78].forEach((gx) => {
    const leaf = new THREE.Group();
    leaf.position.set(gx, 0, 0);
    gateGroup.add(leaf);
    addMesh(new THREE.BoxGeometry(1.52, 1.32, 0.08), darkIronMat, 0, 0.66, 0, leaf);
    addMesh(new THREE.BoxGeometry(0.14, 1.38, 0.09), darkIronMat, -0.69, 2.01, 0, leaf);
    addMesh(new THREE.BoxGeometry(0.14, 1.38, 0.09), darkIronMat, 0.69, 2.01, 0, leaf);
    addMesh(new THREE.BoxGeometry(1.52, 0.14, 0.09), darkIronMat, 0, 2.63, 0, leaf);
    addMesh(new THREE.PlaneGeometry(1.24, 1.18), frostedGlassMat, 0, 1.98, 0, leaf);
    [-0.38, 0, 0.38].forEach((bx) => {
      addMesh(new THREE.CylinderGeometry(0.016, 0.016, 1.2, 8), rawIronMat, bx, 1.98, 0.04, leaf);
    });
  });

  addMesh(new THREE.BoxGeometry(0.16, 0.14, 0.06), rawIronMat, -0.22, 1.18, 0.065, gateGroup);
  addMesh(new THREE.BoxGeometry(0.16, 0.14, 0.06), rawIronMat, 0.22, 1.18, 0.065, gateGroup);
  const boltBar = addMesh(new THREE.CylinderGeometry(0.026, 0.026, 0.66, 12), rawIronMat, 0.25, 1.18, 0.075, gateGroup);
  boltBar.rotation.z = Math.PI / 2;

  const shadow1 = L.person('outside_1', {
    x: 47.42,
    z: -2.28,
    scale: 1.09,
    style: 'realistic',
    silhouette: true,
  });
  const shadow2 = L.person('outside_2', {
    x: 48.55,
    z: -2.42,
    scale: 1.06,
    style: 'realistic',
    silhouette: true,
    flip: true,
  });
  shadow1.walk(114.2, 117.0, 47.2, -3.2, 47.45, -2.05);
  shadow2.walk(114.4, 117.2, 48.8, -3.4, 48.52, -2.18);

  // =========================================================================
  // DETERMINISTIC PER-FRAME PHYSICS & REALISM HOOKS
  // =========================================================================
  L.onTick?.((t) => {
    // 1. Copper bowl settling wobble in opening shot (0.35s -> 1.2s)
    if (t < 1.25) {
      const dt = Math.max(0, t - 0.35);
      bowlGroup.rotation.z = t >= 0.35 ? Math.sin(dt * 24) * 0.18 * Math.exp(-dt * 4.5) : 0.12;
      bowlGroup.rotation.x = t >= 0.35 ? Math.cos(dt * 19) * 0.12 * Math.exp(-dt * 4.5) : -0.08;
    } else {
      bowlGroup.rotation.set(0, 0, 0);
    }

    // 2. Gravity-driven water droplet falling from spout (repeats every ~2.2s, highlighted at 1.55s)
    const dropPeriod = 2.2;
    const dropPhase = ((t - 1.15 + dropPeriod * 10) % dropPeriod) / 0.39;
    if (dropPhase >= 0 && dropPhase <= 1) {
      const tau = dropPhase * 0.39;
      droplet.visible = true;
      droplet.position.y = Math.max(0.73, 1.44 - 0.5 * 9.8 * tau * tau);
      rippleRing.visible = false;
    } else {
      droplet.visible = false;
      const splashAge = ((t - 1.15 + dropPeriod * 10) % dropPeriod) - 0.39;
      if (splashAge >= 0 && splashAge < 0.75) {
        rippleRing.visible = true;
        const s = 1 + splashAge * 4.6;
        rippleRing.scale.set(s, s, 1);
        (rippleRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.55 * (1 - splashAge / 0.75));
      } else {
        rippleRing.visible = false;
      }
    }

    // 3. Morgue fluorescent tube flicker (intense sputter around 95.5s-100.1s)
    let flicker = 1.0;
    if (t >= 95.5 && t <= 100.2) {
      const fPulse = Math.sin(t * 42) * Math.cos(t * 67);
      flicker = fPulse > 0.35 ? 0.22 : 1.0;
    } else if (t >= 114.6 && t <= 126.2) {
      flicker = Math.sin(t * 28) > 0.75 ? 0.58 : 0.94;
    } else {
      flicker = 0.95 + Math.sin(t * 17) * 0.04;
    }
    fluorLight.intensity = 1.55 * flicker;
    fluorTubeMat.color.setRGB(0.74 * flicker, 0.86 * flicker, 0.92 * flicker);

    mist1.position.x = Math.sin(t * 0.25) * 0.45;
    mist1.position.z = -0.4 + Math.cos(t * 0.22) * 0.35;

    // 4. Shroud breathing chest physics (10.7s-19.1s, 95.4s-99.8s, 104.5s-126.3s)
    let breathAmt = 0;
    if (t >= 10.6 && t <= 19.15) {
      breathAmt = Math.max(0, Math.sin((t - 10.6) * 2.15));
    } else if (t >= 95.3 && t <= 126.35) {
      breathAmt = Math.max(0, Math.sin((t - 95.3) * 2.4)) * 0.85;
    }
    chestShroud.scale.y = 1 + breathAmt * 0.16;
    chestShroud.position.y = 0.15 + breathAmt * 0.022;

    // Cold rising breath vapor puffs from shrouded mouth during Anne's speech
    const breathTalk = (t >= 12.7 && t <= 19.12) || (t >= 95.6 && t <= 99.85);
    breathPuffs.forEach((p, idx) => {
      if (!breathTalk) {
        p.visible = false;
        return;
      }
      p.visible = true;
      const cycle = ((t * 0.75 + idx * 0.16) % 1);
      p.position.y = 0.29 + cycle * 0.52;
      p.position.x = -0.76 + Math.sin(t * 2 + idx) * 0.04;
      p.position.z = Math.cos(t * 1.7 + idx) * 0.03;
      const sc = 0.8 + cycle * 1.55;
      p.scale.set(sc, sc, sc);
      (p.material as THREE.MeshBasicMaterial).opacity = Math.sin(cycle * Math.PI) * 0.22;
    });

    // 5. Shroud face flap peeling back (105.25s -> 107.2s) & Kopya eyes opening + smirk (112.15s+)
    const peelU = smoothstep((t - 105.25) / 1.85);
    faceFlapPivot.rotation.z = -peelU * 1.95;
    faceFlapPivot.visible = peelU < 0.98;

    const eyesOpen = smoothstep((t - 112.15) / 0.35);
    const smirkAmt = smoothstep((t - 112.45) / 0.52);
    kopyaPortrait.draw(eyesOpen, smirkAmt);

    // 6. Emre's flashlight spotlight tracking & hand tremor
    const ep = emreA.pos(t);
    const tremX = Math.sin(t * 21) * 0.035;
    const tremY = Math.cos(t * 17) * 0.025;
    flashlightSpot.position.set(ep.x + 0.18, ep.y + 1.15, ep.z - 0.1);
    if (t >= 87.5 && t <= 114.6) {
      flashTarget.position.set(-0.2 + tremX, 1.08 + tremY, -0.75);
    } else {
      flashTarget.position.set(0.0 + tremX, 1.2 + tremY, -2.5);
    }

    // 7. Flashback Zone D phone illumination & key drop at 35.4s
    const phoneGlow = t >= 31.1 && t <= 34.6 ? 0.36 : 0.12;
    phoneScreenMat.emissiveIntensity = phoneGlow;
    if (t < 35.3) {
      tableKeyGroup.position.set(0.04, 0.96, 0.02);
      tableKeyGroup.rotation.z = 0.35;
    } else if (t < 35.7) {
      const u = (t - 35.3) / 0.4;
      tableKeyGroup.position.set(0.04, 0.8 + (1 - u * u) * 0.16, 0.02);
      tableKeyGroup.rotation.z = (1 - u) * 0.35;
    } else {
      tableKeyGroup.position.set(0.04, 0.8, 0.02);
      tableKeyGroup.rotation.z = 0;
    }

    // 8. Zone B boiler valve rotation (-380 deg counterclockwise at 80.35 -> 83.4s) & pressure needle
    const valveTurn = smoothstep((t - 80.35) / 3.0);
    valveWheelGroup.rotation.z = valveTurn * Math.PI * 2.15;
    const barDrop = t >= 78.0 ? smoothstep((t - 80.35) / 2.6) : 0;
    gaugeNeedle.rotation.z = 0.8 - barDrop * 1.9;
    redEmergencyLight.intensity = 1.75 + Math.sin(t * 6.5) * 0.25;

    // 9. Zone C iron bolt slide shut (73.1s -> 73.75s) + violent gate knocks
    const boltSlide = smoothstep((t - 73.1) / 0.65);
    boltBar.position.x = 0.28 - boltSlide * 0.28;

    let gateRattle = 0;
    for (const kt of [114.65, 115.22, 115.78, 125.9]) {
      const dt = t - kt;
      if (dt >= 0 && dt < 0.55) {
        gateRattle += Math.sin(dt * 54) * 0.045 * Math.exp(-dt * 8.5);
      }
    }
    gateGroup.position.z = -1.4 + gateRattle;
    gateGroup.rotation.y = gateRattle * 0.6;
  });

  // =========================================================================
  // INTERACTIVE A / B CHOICE OVERLAY AT FINALE (126.40s -> 138.60s)
  // =========================================================================
  L.onOverlay?.((t, { width: w, height: h, canvasCtx: ctx }) => {
    if (t < 126.4 || t >= 138.55) return;
    const scale = w / 1080;
    const appear = smoothstep((t - 126.4) / 0.45);
    const activeA = t >= 126.4 && t < 130.5;
    const activeB = t >= 130.5 && t < 134.5;

    ctx.save();
    ctx.globalAlpha = appear;

    const cardW = w * 0.84;
    const cardX = (w - cardW) / 2;
    const cardH = Math.round(108 * scale);

    const drawChoiceCard = (y: number, badge: string, title: string, highlighted: boolean, accent: string) => {
      ctx.fillStyle = highlighted ? 'rgba(26, 18, 16, 0.92)' : 'rgba(11, 14, 20, 0.86)';
      ctx.strokeStyle = highlighted ? accent : 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = Math.max(2, Math.round(4 * scale));
      ctx.beginPath();
      ctx.roundRect(cardX, y, cardW, cardH, Math.round(16 * scale));
      ctx.fill();
      ctx.stroke();

      const boxS = Math.round(68 * scale);
      const boxX = cardX + Math.round(20 * scale);
      const boxY = y + (cardH - boxS) / 2;
      ctx.fillStyle = highlighted ? accent : '#1f2937';
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxS, boxS, Math.round(12 * scale));
      ctx.fill();

      ctx.fillStyle = '#090b0e';
      ctx.font = `700 ${Math.round(38 * scale)}px "Bricolage Grotesque", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, boxX + boxS / 2, boxY + boxS / 2 + 1);

      ctx.fillStyle = '#f3eee7';
      ctx.font = `600 ${Math.round(32 * scale)}px "Public Sans", sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(title, boxX + boxS + Math.round(24 * scale), y + cardH / 2);
    };

    drawChoiceCard(Math.round(h * 0.16), 'A', 'Demir kapıyı aç ve yüzleş', activeA, '#ef4444');
    drawChoiceCard(Math.round(h * 0.16 + cardH + 20 * scale), 'B', 'Kopyanı konuştur, açma', activeB, '#e59a38');

    ctx.restore();
  });

  // =========================================================================
  // 42 VOICE-SYNCED CINEMATIC SHOTS (Every spoken phrase gets its exact scene)
  // =========================================================================
  // 1-2. Opening SFX: Copper bowl ring (0.35s) + Faucet water drop (1.55s)
  L.shot(0.0, 1.35, {
    cam: [-1.18, 0.3, 1.48],
    at: [-0.72, 0.12, 0.85],
    fov: 35,
    creep: 0.14,
    punches: [[0.35, 0.25]],
    fadeIn: 0.3,
    label: 'Açılış · Yerde Sallanan Bakır Tas',
  });
  L.shot(1.35, 2.8, {
    cam: [-1.12, 1.38, -2.05],
    at: [-1.42, 1.15, -2.98],
    fov: 32,
    creep: 0.12,
    punches: [[1.55, 0.24]],
    label: 'Makro · Bakır Musluktan Su Damlası',
  });

  // 3. "Saat gece iki kırk." -> Analog wall clock 02:40 + GASİLHANE enamel sign
  L.shot(2.8, 4.7, {
    cam: [0.42, 2.48, -1.78],
    at: [0.46, 2.48, -3.26],
    fov: 36,
    creep: 0.12,
    label: 'Detay · Saat 02:40 ve Gasilhane Tabelası',
  });

  // 4. "İçeriden sürgülü gasilhanede..." -> Locked bolted iron exit door inside Zone A
  L.shot(4.7, 6.4, {
    cam: [2.05, 1.24, -1.75],
    at: [2.15, 1.14, -3.26],
    fov: 34,
    creep: 0.12,
    label: 'Detay · İçeriden Sürgülü Demir Kapı',
  });

  // 5. "...tek bir canlı bile yok." -> Empty cold morgue hall with Emre's flashlight beam
  L.shot(6.4, 8.15, {
    cam: [-0.45, 1.72, 2.75],
    at: [-0.1, 1.12, -1.2],
    fov: 46,
    creep: 0.08,
    label: 'Genel · Bomboş Gasilhane Salonu',
  });

  // 6. "Ama mermer teneşir taşının üzerindeki beyaz kefen..." -> Marble teneşir & white shroud
  L.shot(8.15, 10.95, {
    cam: [1.1, 1.42, 0.62],
    at: [-0.15, 1.02, -0.75],
    fov: 36,
    creep: 0.12,
    label: 'Orta · Mermer Teneşir ve Beyaz Kefen',
  });

  // 7. "...az önce nefes aldı." -> Tight close-up on shrouded chest rising
  L.shot(10.95, 12.7, {
    cam: [-0.22, 1.26, 0.18],
    at: [-0.25, 1.04, -0.75],
    fov: 28,
    creep: 0.14,
    punches: [[11.15, 0.3]],
    label: 'Yakın · Kefenin Göğsü Nefes Aldı',
  });

  // 8. ANNE: "Oğlum... burası çok soğuk." -> Macro shrouded head with cold rising breath vapor
  L.shot(12.7, 16.5, {
    cam: [-0.72, 1.44, -0.02],
    at: [-0.75, 1.12, -0.75],
    fov: 28,
    creep: 0.09,
    label: 'Kefen · Soğuk Nefes Buharı',
  });

  // 9. ANNE: "Kapıyı aç..." -> Reverse shot on shocked Emre trembling with flashlight
  L.shot(16.5, 19.15, {
    cam: [-0.62, 1.54, 1.38],
    at: [-1.35, 1.36, 0.6],
    fov: 34,
    creep: 0.07,
    fadeOut: 0.22,
    label: 'Karşı Açı · Emre Şok İçinde',
  });

  // 10. Flashback: "Yirmi dört saat önce bu işe imza atarken..." -> Zone D home table
  L.shot(19.15, 22.6, {
    cam: [-23.1, 1.62, 1.58],
    at: [-24.28, 1.12, -0.6],
    fov: 42,
    creep: 0.08,
    fadeIn: 0.35,
    label: 'Flashback · 24 Saat Önce Evde',
  });

  // 11. "...duyacağın sesin kendi annene ait olacağını bilmiyordun." -> Framed Photo (Anne & Zeynep)
  L.shot(22.6, 25.85, {
    cam: [-24.22, 1.04, 0.12],
    at: [-24.46, 0.92, -0.38],
    fov: 25,
    creep: 0.12,
    label: 'Detay · Çerçeveli Anne Fotoğrafı',
  });

  // 12. "Kız kardeşinin ameliyatı için gereken 550.000 TL'yi..." -> 550.000 TL hospital invoice
  L.shot(25.85, 30.9, {
    cam: [-24.14, 1.34, 0.24],
    at: [-24.14, 0.8, -0.22],
    fov: 27,
    creep: 0.12,
    label: 'Detay · 550.000 TL Ameliyat Faturası',
  });

  // 13. "Salih Bey yarısını peşin yatırdı..." -> Smartphone +250.000 TL transfer
  L.shot(30.9, 34.4, {
    cam: [-23.76, 1.18, 0.14],
    at: [-23.76, 0.8, -0.22],
    fov: 25,
    creep: 0.1,
    punches: [[31.8, 0.2]],
    label: 'Detay · +250.000 TL Peşin Transfer',
  });

  // 14. "...ve eline tek bir pirinç anahtar bıraktı." -> Dropping brass key
  L.shot(34.4, 37.1, {
    cam: [-23.96, 1.06, 0.42],
    at: [-23.96, 0.8, 0.02],
    fov: 26,
    creep: 0.12,
    fadeOut: 0.2,
    label: 'Makro · Masadaki Pirinç Anahtar',
  });

  // 15. SALİH BEY: "Yirmi sekiz gece burada kalacaksın Emre." -> Office two-shot
  L.shot(37.1, 41.3, {
    cam: [-48.2, 1.56, 1.55],
    at: [-47.95, 1.34, -0.6],
    fov: 40,
    creep: 0.07,
    fadeIn: 0.25,
    label: 'Ofis · Salih Bey ve Emre',
  });

  // 16. "Gasilhaneye gece cenaze girmez, sadece bekleyeceksin." -> Reverse on Emre listening
  L.shot(41.3, 44.75, {
    cam: [-47.95, 1.52, -0.45],
    at: [-48.62, 1.38, 0.45],
    fov: 32,
    creep: 0.08,
    label: 'Ofis · Dinleyen Emre',
  });

  // 17. "Ama buranın üç töresi vardır..." -> Close-up Salih Bey + amber tespih
  L.shot(44.75, 48.55, {
    cam: [-47.55, 1.54, 0.38],
    at: [-47.72, 1.36, -1.05],
    fov: 31,
    creep: 0.08,
    label: 'Yakın · Salih Bey ve Kehribar Tespih',
  });

  // 18. "...sakın bozma." -> Extreme close-up Salih Bey's stern eyes
  L.shot(48.55, 52.35, {
    cam: [-47.62, 1.52, 0.02],
    at: [-47.72, 1.44, -1.05],
    fov: 25,
    creep: 0.1,
    fadeOut: 0.2,
    label: 'Ekstrem Yakın · Sakın Bozma Uyarısı',
  });

  // 19. "Birinci kural: Gece içeri kimliksiz bir cenaze bırakılırsa..." -> Zone A teneşir
  L.shot(52.35, 55.15, {
    cam: [1.15, 1.52, 0.88],
    at: [-0.15, 1.05, -0.75],
    fov: 38,
    creep: 0.09,
    punches: [[52.45, 0.28]],
    fadeIn: 0.18,
    label: '1. Kural · Kimliksiz Cenaze Teneşirde',
  });

  // 20. "...şafak ezanından önce yüz örtüsünü asla açma." -> Tight push on face shroud flap
  L.shot(55.15, 58.8, {
    cam: [-0.45, 1.48, -0.1],
    at: [-0.74, 1.15, -0.75],
    fov: 26,
    creep: 0.12,
    label: '1. Kural İkaz · Örtülü Yüz (Açma!)',
  });

  // 21. "İkinci kural: Kazan dairesinden su kaynama sesi kesilirse içeri girme..." -> Zone B pipes
  L.shot(58.8, 62.2, {
    cam: [24.65, 1.54, 0.25],
    at: [24.0, 1.65, -2.25],
    fov: 44,
    creep: 0.1,
    punches: [[58.95, 0.28]],
    fadeIn: 0.18,
    label: '2. Kural · Kazan Dairesi Boruları',
  });

  // 22. "...sadece duvardaki pirinç vanayı sola çevir." -> Tight on wall wheel valve & BAR gauge
  L.shot(62.2, 65.6, {
    cam: [24.38, 1.46, -0.95],
    at: [24.1, 1.46, -2.2],
    fov: 30,
    creep: 0.12,
    label: '2. Kural İkaz · Duvardaki Pirinç Vana',
  });

  // 23. "Üçüncü kural: Bahçe demir kapısından ... seslenen olursa kapıyı açma;" -> Zone C frosted gate
  L.shot(65.6, 70.2, {
    cam: [47.55, 1.52, 0.85],
    at: [48.0, 1.62, -1.4],
    fov: 42,
    creep: 0.08,
    punches: [[65.7, 0.28]],
    fadeIn: 0.18,
    label: '3. Kural · Bahçe Demir Kapısı',
  });

  // 24. "resmi araç sadece gündüz gelir." -> Tight macro on iron slide-bolt slamming shut
  L.shot(70.2, 74.1, {
    cam: [47.72, 1.24, -0.38],
    at: [48.05, 1.18, -1.34],
    fov: 27,
    creep: 0.14,
    fadeOut: 0.2,
    label: '3. Kural İkaz · Kapanan Demir Sürgü',
  });

  // 25. "İlk altı gece sessiz geçti." -> Zone A quiet hall patrol
  L.shot(74.1, 76.3, {
    cam: [-0.3, 1.62, 2.38],
    at: [-0.85, 1.25, -0.4],
    fov: 42,
    creep: 0.08,
    fadeIn: 0.2,
    label: 'İlk 6 Gece · Sessiz Nöbet',
  });

  // 26. "Üçüncü gece kazan dairesi sustuğunda içeri girmedin," -> Zone B corridor stop (hum cuts at 78.1s)
  L.shot(76.3, 79.9, {
    cam: [24.55, 1.52, 0.4],
    at: [23.65, 1.32, -1.4],
    fov: 40,
    creep: 0.09,
    fadeIn: 0.18,
    label: '3. Gece · Kazan Dairesi Sustu',
  });

  // 27. "sadece vanayı çevirdin ve ... hırıltıyı dinledin." -> Valve wheel rotating -380 deg & BAR gauge dropping
  L.shot(79.9, 84.6, {
    cam: [24.48, 1.48, -0.78],
    at: [23.95, 1.38, -2.14],
    fov: 34,
    creep: 0.1,
    label: '3. Gece · Sola Dönen Vana & Basınç',
  });

  // 28. "Ta ki yedinci geceye kadar." -> Cut back to Zone A 02:40 wall clock
  L.shot(84.6, 87.25, {
    cam: [0.65, 2.36, -1.75],
    at: [0.95, 2.45, -3.25],
    fov: 32,
    creep: 0.14,
    fadeIn: 0.2,
    label: '7. Gece · Uğursuz Gece Yarısı',
  });

  // 29. "Gece yarısı tutanaksız, kimliksiz bir cenaze teneşire bırakıldı." -> Zone A wide teneşir
  L.shot(87.25, 91.2, {
    cam: [1.35, 1.84, 1.55],
    at: [-0.2, 0.98, -0.75],
    fov: 44,
    creep: 0.08,
    label: '7. Gece · Kimliksiz Cenaze Geldi',
  });

  // 30. "Saat iki kırkta kafur kokusunun arasından annenin sesi yükseldi." -> Flickering ceiling tube & mist
  L.shot(91.2, 95.55, {
    cam: [-0.95, 1.54, 1.25],
    at: [-0.25, 1.95, -0.75],
    fov: 40,
    creep: 0.1,
    label: '02:40 · Floresan Cızırtısı ve Sis',
  });

  // 31. ANNE: "Emre... yavrum, üşüyorum..." -> Close-up shroud head + rising cold breath vapor + flicker
  L.shot(95.55, 100.1, {
    cam: [-0.88, 1.44, 0.15],
    at: [-0.74, 1.12, -0.75],
    fov: 28,
    creep: 0.1,
    label: 'Annenin Sesi · Titreyen Kefen',
  });

  // 32. "Annen o an evinde uyuyordu." -> Tight on Emre's troubled eyes
  L.shot(100.1, 102.25, {
    cam: [-0.62, 1.56, 1.05],
    at: [-1.15, 1.42, 0.35],
    fov: 32,
    creep: 0.08,
    label: 'Gerçek · Annen Evinde Uyuyordu',
  });

  // 33. "Bunu biliyordun ama elin titreyerek birinci kuralı bozdu." -> OTS Emre reaching to shroud
  L.shot(102.25, 105.1, {
    cam: [-1.15, 1.5, 0.18],
    at: [-0.65, 1.12, -0.75],
    fov: 33,
    creep: 0.1,
    label: '1. Kural İhlali · Titreyen El',
  });

  // 34. "Kefenin yüz örtüsünü araladın." -> Top macro peeling face flap (105.25s-107.1s)
  L.shot(105.1, 107.4, {
    cam: [-0.72, 1.72, -0.22],
    at: [-0.75, 1.08, -0.75],
    fov: 26,
    creep: 0.1,
    label: 'Kural İhlali · Yüz Örtüsü Aralandı',
  });

  // 35. "Ve altında nefes alan şeyin, senin kendi yüzün olduğunu gördün." -> Closed-eye Kopya macro
  L.shot(107.4, 112.1, {
    cam: [-0.74, 1.72, -0.35],
    at: [-0.75, 1.05, -0.75],
    fov: 25,
    creep: 0.12,
    label: 'Şok · Kefendeki Kendi Yüzün',
  });

  // 36. "Gözlerini açıp sana gülümsediği saniye..." -> Eyes snap open + eerie smirk punch-zoom (112.15s)
  L.shot(112.1, 114.62, {
    cam: [-0.74, 1.62, -0.44],
    at: [-0.75, 1.05, -0.75],
    fov: 24,
    creep: 0.14,
    punches: [[112.2, 0.35]],
    label: 'Dehşet · Kopya Gözlerini Açıp Gülümsedi!',
  });

  // 37. "...bahçe demir kapısı şiddetle yumruklandı." -> Triple violent knocks shaking Zone C gate
  L.shot(114.62, 116.85, {
    cam: [48.15, 1.48, 0.78],
    at: [47.98, 1.68, -1.45],
    fov: 42,
    creep: 0.08,
    shake: [
      [114.65, 0.45, 0.06],
      [115.22, 0.45, 0.065],
      [115.78, 0.55, 0.08],
    ],
    label: 'Saldırı · Demir Kapı Yumruklandı',
  });

  // 38. DIŞARIDAKİ SES: "Aç kapıyı bekçi! Emaneti almaya geldik!" -> Tight push on 2 looming coat figures
  L.shot(116.85, 120.15, {
    cam: [48.05, 1.72, -0.22],
    at: [47.95, 1.88, -2.05],
    fov: 32,
    creep: 0.12,
    label: 'Yakın · Buzlu Camdaki İki Siluet',
  });

  // 39. Dead silence: "Kefendeki kendi suretin fısıldıyor:" -> Return to Zone A Kopya open eyes
  L.shot(120.15, 122.35, {
    cam: [-0.74, 1.62, -0.42],
    at: [-0.75, 1.04, -0.75],
    fov: 25,
    creep: 0.1,
    label: 'Tam Sessizlik · Kopyaya Dönüş',
  });

  // 40. KOPYA: "Sakın açma, seni almaya geldiler." -> Extreme macro whispering lips + jolt at 125.9s
  L.shot(122.35, 126.35, {
    cam: [-0.74, 1.54, -0.48],
    at: [-0.75, 1.04, -0.75],
    fov: 23,
    creep: 0.12,
    shake: [[125.9, 0.48, 0.085]],
    label: 'Fısıltı · Sakın Açma!',
  });

  // 41. "Şimdi karar senin: A, demir kapıyı açıp dışarıdakilerle yüzleş." -> Zone C gate silhouettes + Card A
  L.shot(126.35, 130.5, {
    cam: [48.12, 1.58, 0.72],
    at: [47.98, 1.72, -1.65],
    fov: 40,
    creep: 0.07,
    label: 'Karar A · Dışarıdaki Karanlık',
  });

  // 42. "B, kapıyı açma ve kefendeki kopyanı konuştur. Yorumlara yaz..." -> Zone A trapped finale + Card B
  L.shot(130.5, 138.6, {
    cam: [0.95, 1.54, 1.85],
    at: [-0.55, 1.18, -0.65],
    fov: 44,
    creep: 0.05,
    fadeOut: 0.18,
    label: 'Final B · Gasilhanede Kopyayla Baş Başa',
  });

  // =========================================================================
  // EXACT WORD-SYNCED TURKISH SUBTITLES
  // =========================================================================
  L.sub(2.8, 4.35, 'Saat gece iki kırk.');
  L.sub(4.8, 7.68, 'İçeriden sürgülü gasilhanede tek bir canlı bile yok.');
  L.sub(8.2, 10.95, 'Ama mermer teneşir taşının üzerindeki beyaz kefen...');
  L.sub(11.15, 12.45, '...az önce nefes aldı.');

  L.sub(12.75, 14.08, 'Oğlum...');
  L.sub(14.4, 16.75, 'burası çok soğuk.');
  L.sub(17.0, 19.05, 'Kapıyı aç...');

  L.sub(19.95, 25.4, 'Yirmi dört saat önce bu işe imza atarken, duyacağın sesin kendi annene ait olacağını bilmiyordun.');
  L.sub(26.0, 30.65, 'Kız kardeşinin ameliyatı için gereken 550.000 TL’yi başka hiçbir yerde bulamazdın.');
  L.sub(31.05, 34.3, 'Belediye Mezarlığı Sorumlusu Salih Bey yarısını peşin yatırdı...');
  L.sub(34.45, 36.7, '...ve eline tek bir pirinç anahtar bıraktı.');

  L.sub(37.1, 40.85, 'Yirmi sekiz gece burada kalacaksın Emre.');
  L.sub(41.7, 44.65, 'Gasilhaneye gece cenaze girmez, sadece bekleyeceksin.');
  L.sub(44.9, 48.4, 'Ama buranın üç töresi vardır...');
  L.sub(48.7, 52.03, '...sakın bozma.');

  L.sub(52.45, 53.25, 'Birinci kural:');
  L.sub(53.45, 58.35, 'Gece içeri kimliksiz bir cenaze bırakılırsa, şafak ezanından önce yüz örtüsünü asla açma.');
  L.sub(58.95, 59.75, 'İkinci kural:');
  L.sub(59.9, 65.1, 'Kazan dairesinden su kaynama sesi kesilirse içeri girme, sadece duvardaki pirinç vanayı sola çevir.');
  L.sub(65.7, 66.5, 'Üçüncü kural:');
  L.sub(66.68, 71.4, 'Bahçe demir kapısından "Emaneti almaya geldik" diye seslenen olursa kapıyı açma;');
  L.sub(71.65, 73.6, 'resmi araç sadece gündüz gelir.');

  L.sub(74.5, 75.95, 'İlk altı gece sessiz geçti.');
  L.sub(76.3, 80.2, 'Üçüncü gece kazan dairesi sustuğunda içeri girmedin,');
  L.sub(80.25, 83.85, 'sadece vanayı çevirdin ve boruların içinden geçen o boğuk hırıltıyı dinledin.');
  L.sub(84.75, 86.4, 'Ta ki yedinci geceye kadar.');
  L.sub(87.5, 91.0, 'Gece yarısı tutanaksız, kimliksiz bir cenaze teneşire bırakıldı.');
  L.sub(91.3, 95.2, 'Saat iki kırkta kafur kokusunun arasından annenin sesi yükseldi.');

  L.sub(95.75, 97.0, 'Emre...');
  L.sub(97.3, 99.65, 'yavrum, üşüyorum...');

  L.sub(100.25, 101.6, 'Annen o an evinde uyuyordu.');
  L.sub(101.95, 104.85, 'Bunu biliyordun ama elin titreyerek birinci kuralı bozdu.');
  L.sub(105.25, 106.8, 'Kefenin yüz örtüsünü araladın.');
  L.sub(107.5, 111.5, 'Ve altında nefes alan şeyin, senin kendi yüzün olduğunu gördün.');
  L.sub(112.2, 114.6, 'Gözlerini açıp sana gülümsediği saniye,');
  L.sub(114.62, 116.65, 'bahçe demir kapısı şiddetle yumruklandı.');

  L.sub(116.95, 118.15, 'Aç kapıyı bekçi!');
  L.sub(118.45, 119.95, 'Emaneti almaya geldik!');

  L.sub(120.22, 122.05, 'Kefendeki kendi suretin fısıldıyor:');
  L.sub(122.48, 123.5, 'Sakın açma,');
  L.sub(123.98, 125.81, 'seni almaya geldiler.');

  L.sub(126.5, 130.2, 'Şimdi karar senin: A, demir kapıyı açıp dışarıdakilerle yüzleş.');
  L.sub(130.5, 133.85, 'B, kapıyı açma ve kefendeki kopyanı konuştur.');
  L.sub(134.55, 137.55, 'Yorumlara yaz, ikinci bölüm senin seçiminle başlayacak.');
}

export const GASILHANE_CODE = `// Gasilhane Nöbeti — Bölüm 1: Üç Töre Kuralı (138.60 sn · 35 Sahne · Toros 2D Dudak Senkronu)
export default function build(L) {
  return buildGasilhaneScene(L);
}`;

export const PLAN_GASILHANE: PreProductionPlan = {
  id: 'gasilhane-nobeti',
  title: 'Gasilhane Nöbeti · Bölüm 1',
  mode: 'A_25D',
  approved: true,
  conceptSummary:
    'Kız kardeşinin ameliyatı için 550.000 TL borç altında gece bekçiliğini kabul eden Emre, üç töre kuralını çiğneyip teneşirdeki beyaz kefeni araladığında kendi yüzüyle ve dışarıdaki karanlık siluetlerle yüzleşir.',
  emotionTone: 'Soğuk psikolojik gerilim · Toros @sensec.tv1 SEN SEÇ kurgusu',
  visualMetaphor:
    'Parlama olmadan net görülen fayans gasilhane, mermer teneşir taşı üzerindeki gerçek kefenli cenaze, dudak senkronlu konuşan karakterler, kırmızı kazan dairesi vanası ve buzlu camdaki iki siluet.',
  totalDuration: GASILHANE_DURATION,
  paletteName: 'Koyu Fayans (#26353E) · Mermer (#96A2AC) · SEN SEÇ Altın (#FFD452) / Kırmızı (#FF384B)',
  atmosphereNotes:
    '1080×1920 Toros-stili 2D sahne motoru: 35 sese kilitli sahne, 100Hz WAV RMS dudak senkronu, sıfır parlama, gerçek yerçekimi ve el anatomisi fiziği.',
  characters: [
    {
      id: 'emre',
      role: 'Emre (24 · Gece Bekçisi)',
      exprFlow: 'tired (0s) → terrified (14.3s) → stern (79.7s) → terrified (102.7s)',
      actionNotes: 'Koyu lacivert fermuarlı polar, kirli sakal, fener, pirinç anahtar ve iki elle sola dönen vana.',
    },
    {
      id: 'kopya',
      role: 'Kefendeki Suret (İkinci Emre)',
      exprFlow: 'closed (0s) → smirk + open eyes (112.15s) → dudak senkronu fısıltı (122.35s)',
      actionNotes: 'Islak kefen içinde mermer solgun yüz, morarmış dudaklar, 122.35s’de sesle uyumlu fısıltı.',
    },
    {
      id: 'salih',
      role: 'Müdür Salih Bey (62)',
      exprFlow: 'neutral + tespih (37.05s) → stern + warn (47.00s)',
      actionNotes: 'Koyu gri yelekli takım, kır bıyık, kehribar tespih ve RMS dudak senkronlu uyarı.',
    },
    {
      id: 'anne',
      role: 'Anne (Kefen Sesi & Ev Paraleli)',
      exprFlow: 'kefen sesi (12.7s, 95.55s) → evinde uyuyan gerçek anne (100.1s)',
      actionNotes: '02:40’ta evinde mışıl mışıl uyurken gasilhaneden sesi duyulur.',
    },
    {
      id: 'disaridakiler',
      role: 'Bahçe Kapısı Arkasındaki İki Siluet',
      exprFlow: 'yumruk (114.4s) → tehdit sesleri (116.9s)',
      actionNotes: 'Buzlu cam ve demir parmaklık arkasında kapıyı yumruklayan uzun siyah paltolu iki figür.',
    },
  ],
  shots: [
    { t0: 0.0, t1: 4.6, scale: '2 Plan · Açılış & Saat', cameraMove: 'Bakır Tas + Su Damlası + 02:40', description: 'Zemine düşen bakır tas, bakır musluk damlası ve 02:40 duvar saati.' },
    { t0: 4.6, t1: 19.65, scale: '6 Plan · Nefes Alan Kefen', cameraMove: 'Sürgülü Salon + Teneşir + Kefen + Emre + Kapı', description: 'Teneşirde kefenli cenazenin nefes alışı, anne sesi ve Emre’nin şoku.' },
    { t0: 19.65, t1: 37.05, scale: '4 Plan · Flashback Ev', cameraMove: 'Sözleşme + Aile Foto + 550.000 TL + Telefon + Anahtar', description: 'Anne-kardeş fotoğrafı, ameliyat faturası, +250.000 TL havale ve pirinç anahtar.' },
    { t0: 37.05, t1: 52.35, scale: '3 Plan · Salih Bey Ofis', cameraMove: 'Dudak Senkronlu 28 Gece & 3 Töre', description: 'Salih Bey tespih çekip işaret parmağıyla dudak senkronlu uyarır.' },
    { t0: 52.35, t1: 73.9, scale: '3 Plan · 3 Töre Kartı', cameraMove: 'Resimli Kural 1 · 2 · 3', description: 'Her kural için özel çizimli yasak ve talimat sahnesi.' },
    { t0: 73.9, t1: 100.1, scale: '7 Plan · 3. & 7. Gece', cameraMove: 'Çizelge + Kazan Dairesi + Sola Vana + Kimliksiz Cenaze', description: 'Kazan dairesine girmeden vanayı sola çevirme ve 7. gece tutanaksız cenaze.' },
    { t0: 100.1, t1: 114.4, scale: '5 Plan · Paralel & İhlal', cameraMove: 'Uyuyan Anne + Makro Örtü + Kopya Göz Açışı', description: 'Evde uyuyan anne, titreyen ellerle örtünün açılması ve Kopya’nın gülümsemesi.' },
    { t0: 114.4, t1: 126.25, scale: '4 Plan · Kapı Saldırısı & Fısıltı', cameraMove: '3 Yumruk + 2 Siluet + Kopya Fısıltısı', description: 'Buzlu camda iki uzun siluet ve Kopya’nın dudak senkronlu fısıltısı.' },
    { t0: 126.25, t1: 138.6, scale: '1 Plan · SEN SEÇ Finali', cameraMove: 'A Demir Kapı / B Kopyayı Konuştur', description: 'SEN SEÇ A/B karar kartları ile izleyici seçimi.' },
  ],
  subtitles: [
    { t0: 2.8, t1: 4.45, text: 'SAAT GECE İKİ KIRK.' },
    { t0: 4.8, t1: 7.75, text: 'SÜRGÜLÜ GASİLHANE BOMBOŞ.' },
    { t0: 8.15, t1: 10.9, text: 'TENEŞİR TAŞINDAKİ BEYAZ KEFEN...' },
    { t0: 11.1, t1: 12.45, text: 'AZ ÖNCE NEFES ALDI!' },
    { t0: 12.75, t1: 14.15, text: '"OĞLUM..."' },
    { t0: 14.4, t1: 16.6, text: '"BURASI ÇOK SOĞUK."' },
    { t0: 16.95, t1: 18.9, text: '"KAPIYI AÇ..."' },
  ],
};
