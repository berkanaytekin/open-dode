import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { getProceduralPbrMaps } from './pbrTextures';
import { CutoutPerson, drawPovHandsOverlay } from './person';
import { DofShader, EdgeShader } from './shaders';
import type {
  HandsConfig,
  LookAPI,
  MeshOpts,
  PersonHandle,
  PersonOpts,
  ProductionMode,
  SceneConfig,
  SceneStats,
  ShotConfig,
  ShotRecord,
  SubtitleRecord,
} from './types';

const _vecTarget = new THREE.Vector3();
const _vecLook = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function toThreeColor(c: string | number | undefined, fallback: string): THREE.Color {
  return new THREE.Color(c !== undefined ? c : fallback);
}

export class LookEngine {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly compositeCanvas: HTMLCanvasElement;
  public readonly compositeCtx: CanvasRenderingContext2D;

  private readonly glCanvas: HTMLCanvasElement;
  private readonly composer: EffectComposer;
  private readonly renderPass: RenderPass;
  private readonly bloomPass: UnrealBloomPass;
  private readonly dofPass: ShaderPass;
  private readonly outputPass: OutputPass;
  private readonly edgePass: ShaderPass;
  private readonly pmremGenerator: THREE.PMREMGenerator;
  private readonly envTexture: THREE.Texture;

  private sceneGroup: THREE.Group;
  private people: CutoutPerson[] = [];
  private shots: ShotRecord[] = [];
  private subs: SubtitleRecord[] = [];
  private lamps: Array<{ x: number; y: number; z: number; color: string; intensity: number }> = [];
  private handsCfg: HandsConfig | null = null;
  private tickHooks: Array<(t: number) => void> = [];
  private overlayHooks: Array<(t: number, ctx: { width: number; height: number; canvasCtx: CanvasRenderingContext2D }) => void> = [];

  private rainPoints: THREE.Points | null = null;
  private rainBasePos: Float32Array | null = null;
  private dustPoints: THREE.Points | null = null;
  private dustBasePos: Float32Array | null = null;

  private sceneCfg: SceneConfig = {
    dur: 9.5,
    bg: '#1c2432',
    ground: '#2b241e',
    edge: 1.0,
    bloom: 0.3,
    sun: 0.9,
    warm: 0.55,
    wet: false,
    dust: 0,
    rain: 0,
  };

  private mode: ProductionMode = 'A_25D';
  private meshCount = 0;
  private subtitlesEnabled = true;
  private width = 540;
  private height = 960;
  private disposed = false;

  constructor(compositeCanvas: HTMLCanvasElement, w = 540, h = 960) {
    this.width = w;
    this.height = h;
    this.compositeCanvas = compositeCanvas;
    this.compositeCanvas.width = w;
    this.compositeCanvas.height = h;
    this.compositeCtx = compositeCanvas.getContext('2d', { alpha: false })!;

    this.glCanvas = document.createElement('canvas');
    this.glCanvas.width = w;
    this.glCanvas.height = h;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.glCanvas,
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.88;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#1c2432');

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 0.16;

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 160);
    this.camera.position.set(0, 1.7, 5.5);

    this.sceneGroup = new THREE.Group();
    this.sceneGroup.name = 'SenYapardinSceneRoot';
    this.scene.add(this.sceneGroup);

    this.composer = new EffectComposer(this.renderer);
    this.composer.setSize(w, h);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.18, 0.22, 0.98);
    this.composer.addPass(this.bloomPass);

    this.dofPass = new ShaderPass(DofShader);
    this.dofPass.uniforms.uResolution.value.set(w, h);
    this.composer.addPass(this.dofPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.edgePass = new ShaderPass(EdgeShader);
    this.edgePass.uniforms.uResolution.value.set(w, h);
    this.composer.addPass(this.edgePass);
  }

  public setMode(mode: ProductionMode) {
    this.mode = mode;
    this.applyModeVisuals();
  }

  public setSubtitlesEnabled(enabled: boolean) {
    this.subtitlesEnabled = enabled;
  }

  public setOutputSize(w: number, h: number) {
    if (this.width === w && this.height === h) return;
    this.width = w;
    this.height = h;
    this.compositeCanvas.width = w;
    this.compositeCanvas.height = h;
    this.glCanvas.width = w;
    this.glCanvas.height = h;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(w, h);
    this.dofPass.uniforms.uResolution.value.set(w, h);
    this.edgePass.uniforms.uResolution.value.set(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private applyModeVisuals() {
    const baseEdge = this.sceneCfg.edge ?? 1.0;
    const baseBloom = this.sceneCfg.bloom ?? 0.3;

    if (baseBloom <= 0.01) {
      this.bloomPass.enabled = false;
      this.bloomPass.strength = 0;
    } else {
      this.bloomPass.enabled = true;
      this.bloomPass.threshold = 0.98;
      this.bloomPass.radius = 0.22;
    }

    if (this.mode === 'A_25D') {
      this.edgePass.enabled = baseEdge > 0.01;
      this.edgePass.uniforms.uEdgeStrength.value = baseEdge;
      this.edgePass.uniforms.uHybridCycles.value = 0.0;
      if (baseBloom > 0.01) this.bloomPass.strength = Math.min(0.24, baseBloom * 0.6);
    } else if (this.mode === 'B_HYBRID_CYCLES') {
      this.edgePass.enabled = baseEdge > 0.01;
      this.edgePass.uniforms.uEdgeStrength.value = Math.max(0.55, baseEdge * 0.9);
      this.edgePass.uniforms.uHybridCycles.value = 1.0;
      if (baseBloom > 0.01) this.bloomPass.strength = Math.min(0.3, baseBloom * 0.7);
    } else {
      // Mod C: Realistic PBR — crisp edges off, balanced ACES PBR lighting without bloom wash
      this.edgePass.enabled = false;
      this.edgePass.uniforms.uHybridCycles.value = 0.0;
      if (baseBloom > 0.01) this.bloomPass.strength = Math.min(0.2, baseBloom * 0.5);
    }
  }

  private clearSceneRoot() {
    this.sceneGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
    this.scene.remove(this.sceneGroup);
    this.sceneGroup = new THREE.Group();
    this.sceneGroup.name = 'SenYapardinSceneRoot';
    this.scene.add(this.sceneGroup);

    this.people = [];
    this.shots = [];
    this.subs = [];
    this.lamps = [];
    this.handsCfg = null;
    this.tickHooks = [];
    this.overlayHooks = [];
    this.rainPoints = null;
    this.rainBasePos = null;
    this.dustPoints = null;
    this.dustBasePos = null;
    this.meshCount = 0;
  }

  public compileFromBuilder(buildFn: (L: LookAPI) => void): SceneStats {
    this.clearSceneRoot();

    this.sceneCfg = {
      dur: 9.5,
      bg: '#1c2432',
      ground: '#2b241e',
      edge: 1.0,
      bloom: 0.3,
      sun: 0.9,
      warm: 0.55,
      wet: false,
      dust: 0,
      rain: 0,
    };

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const makeMaterial = (color: string | number, opts: MeshOpts = {}) => {
      const col = toThreeColor(color, '#a89f91');
      const hex = `#${col.getHexString()}`;
      const pbrKind =
        opts.pbrType ??
        (this.mode === 'C_PBR_BLENDER' ? 'plaster' : 'flat');
      const maps =
        this.mode === 'C_PBR_BLENDER' || opts.pbrType
          ? getProceduralPbrMaps(pbrKind, hex, maxAniso)
          : null;

      return new THREE.MeshStandardMaterial({
        color: maps ? 0xffffff : col,
        map: maps?.map ?? null,
        roughnessMap: maps?.roughnessMap ?? null,
        bumpMap: maps?.bumpMap ?? null,
        bumpScale: maps ? 0.025 : 0,
        roughness: opts.rough ?? (this.mode === 'C_PBR_BLENDER' ? 0.68 : 0.85),
        metalness: opts.metal ?? 0.06,
        emissive: opts.emissive !== undefined ? toThreeColor(opts.emissive, '#000000') : new THREE.Color(0x000000),
        emissiveIntensity: opts.emissiveIntensity ?? 1.0,
        transparent: opts.transparent ?? (opts.opacity !== undefined && opts.opacity < 1),
        opacity: opts.opacity ?? 1.0,
      });
    };

    const placeMesh = (mesh: THREE.Mesh, opts: MeshOpts = {}) => {
      mesh.position.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);
      mesh.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
      mesh.castShadow = opts.castShadow ?? true;
      mesh.receiveShadow = opts.receiveShadow ?? true;
      this.sceneGroup.add(mesh);
      this.meshCount += 1;
      return mesh;
    };

    const L: LookAPI = {
      scene: (cfg: SceneConfig) => {
        this.sceneCfg = { ...this.sceneCfg, ...cfg };
        this.setupEnvironment(this.sceneCfg);
      },
      box: (w, h, d, color, opts = {}) => {
        const geo = new THREE.BoxGeometry(w, h, d);
        const mat = makeMaterial(color, opts);
        return placeMesh(new THREE.Mesh(geo, mat), opts);
      },
      cyl: (rt, rb, h, color, opts = {}) => {
        const geo = new THREE.CylinderGeometry(rt, rb, h, 20);
        const mat = makeMaterial(color, opts);
        return placeMesh(new THREE.Mesh(geo, mat), opts);
      },
      plane: (w, h, color, opts = {}) => {
        const geo = new THREE.PlaneGeometry(w, h);
        const mat = makeMaterial(color, opts);
        mat.side = THREE.DoubleSide;
        return placeMesh(new THREE.Mesh(geo, mat), { castShadow: false, ...opts });
      },
      lamp: (x, y, z, color = '#ffbe6b', intensity = 2.8) => {
        const c = toThreeColor(color, '#ffbe6b');
        const light = new THREE.PointLight(c, intensity * (this.mode === 'B_HYBRID_CYCLES' ? 1.45 : 1.15), 14, 1.5);
        light.position.set(x, y, z);
        if (!this.isSoftwareGl && this.lamps.length < 2) {
          light.castShadow = true;
          light.shadow.bias = -0.001;
        }
        this.sceneGroup.add(light);

        // Visible glowing bulb + halo sphere
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 14, 14),
          new THREE.MeshBasicMaterial({ color: c })
        );
        bulb.position.set(x, y, z);
        this.sceneGroup.add(bulb);

        const halo = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 14, 14),
          new THREE.MeshBasicMaterial({
            color: c,
            transparent: true,
            opacity: 0.08,
            depthWrite: false,
          })
        );
        halo.position.set(x, y, z);
        this.sceneGroup.add(halo);

        this.lamps.push({ x, y, z, color: `#${c.getHexString()}`, intensity });
        return light;
      },
      person: (id: string, opts: PersonOpts = {}): PersonHandle => {
        const p = new CutoutPerson(id, opts, maxAniso);
        this.people.push(p);
        this.sceneGroup.add(p.group);
        return p;
      },
      hands: (cfg: HandsConfig) => {
        this.handsCfg = cfg;
      },
      shot: (t0: number, t1: number, cfg: ShotConfig) => {
        this.shots.push({ t0, t1, ...cfg });
        this.shots.sort((a, b) => a.t0 - b.t0);
      },
      sub: (t0: number, t1: number, text: string) => {
        const span = Math.max(0.2, t1 - t0);
        const cps = text.trim().length / span;
        this.subs.push({ t0, t1, text, cps });
        this.subs.sort((a, b) => a.t0 - b.t0);
      },
      getRoot: () => this.sceneGroup,
      onTick: (fn) => {
        this.tickHooks.push(fn);
      },
      onOverlay: (fn) => {
        this.overlayHooks.push(fn);
      },
    };

    buildFn(L);
    this.applyModeVisuals();

    if (!this.isSoftwareGl && !this.disposed) {
      this.renderer.compile(this.scene, this.camera);
    }

    return this.getStats();
  }

  private setupEnvironment(cfg: SceneConfig) {
    const bgColor = toThreeColor(cfg.bg, '#1c2432');
    this.scene.background = bgColor;

    if (cfg.fog) {
      this.scene.fog = new THREE.FogExp2(toThreeColor(cfg.fog.color, '#1c2432').getHex(), cfg.fog.density);
    } else {
      this.scene.fog = new THREE.FogExp2(bgColor.getHex(), 0.024);
    }

    const sunLevel = cfg.sun ?? 0.9;
    this.scene.environmentIntensity =
      cfg.envIntensity ?? Math.min(0.4, Math.max(0.05, sunLevel * 0.3));

    // Warm/cool 3-point rig scaled accurately by scene sunLevel (dark rooms stay dark)
    const hemiBase = this.mode === 'B_HYBRID_CYCLES' ? 0.75 : 0.62;
    const hemi = new THREE.HemisphereLight(
      bgColor.clone().lerp(new THREE.Color('#9fc4e8'), 0.4),
      toThreeColor(cfg.ground, '#2c221b'),
      hemiBase * Math.min(1, Math.max(0.14, sunLevel))
    );
    this.sceneGroup.add(hemi);

    const keySun = new THREE.DirectionalLight(
      new THREE.Color('#ffe5bd').lerp(new THREE.Color('#ffffff'), 1 - (cfg.warm ?? 0.55)),
      sunLevel * (this.mode === 'C_PBR_BLENDER' ? 1.15 : 1.0)
    );
    keySun.position.set(5.5, 9.5, 6.2);
    if (!this.isSoftwareGl) {
      keySun.castShadow = true;
      keySun.shadow.mapSize.set(1024, 1024);
      keySun.shadow.camera.left = -8;
      keySun.shadow.camera.right = 8;
      keySun.shadow.camera.top = 8;
      keySun.shadow.camera.bottom = -8;
      keySun.shadow.bias = -0.0005;
      keySun.shadow.normalBias = 0.02;
    }
    this.sceneGroup.add(keySun);

    // Subtle cool rim light scaled by sunLevel
    const rim = new THREE.DirectionalLight(0x88b4e6, 0.38 * Math.min(1, sunLevel));
    rim.position.set(-6, 4.5, -5);
    this.sceneGroup.add(rim);

    // Ground plane extending beyond playable zone (avoid floating void box)
    const groundColor = toThreeColor(cfg.ground, '#2b241e');
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const groundMaps = getProceduralPbrMaps('stone', `#${groundColor.getHexString()}`, maxAniso);
    if (groundMaps) {
      groundMaps.map.repeat.set(16, 16);
      groundMaps.roughnessMap.repeat.set(16, 16);
      groundMaps.bumpMap.repeat.set(16, 16);
    }

    const groundMat = new THREE.MeshPhysicalMaterial({
      color: cfg.wet ? groundColor.clone().multiplyScalar(0.85) : 0xffffff,
      map: groundMaps?.map ?? null,
      roughnessMap: groundMaps?.roughnessMap ?? null,
      bumpMap: groundMaps?.bumpMap ?? null,
      bumpScale: 0.018,
      roughness: cfg.wet ? 0.14 : 0.86,
      metalness: cfg.wet ? 0.18 : 0.04,
      clearcoat: cfg.wet ? 0.85 : 0.0,
      clearcoatRoughness: cfg.wet ? 0.12 : 0.8,
      envMapIntensity: cfg.wet ? 1.35 : 0.65,
    });
    const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = 0;
    groundMesh.receiveShadow = true;
    this.sceneGroup.add(groundMesh);

    // Optional wet sky reflection sheen plane slightly offset on Y to prevent Z-fighting
    if (cfg.wet) {
      const puddleMat = new THREE.MeshBasicMaterial({
        color: bgColor.clone().lerp(new THREE.Color('#ffd391'), 0.22),
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      });
      const puddle = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), puddleMat);
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.y = 0.022;
      this.sceneGroup.add(puddle);
    }

    // Rain particle field
    if (cfg.rain && cfg.rain > 0) {
      const count = Math.min(900, Math.round(cfg.rain * 700));
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        positions[i * 3 + 0] = (Math.random() - 0.5) * 18;
        positions[i * 3 + 1] = Math.random() * 10;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 14;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        color: 0xc9dff5,
        size: 0.045,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      });
      this.rainBasePos = new Float32Array(positions);
      this.rainPoints = new THREE.Points(geo, mat);
      this.rainPoints.frustumCulled = false;
      this.sceneGroup.add(this.rainPoints);
    }

    // Floating warm dust particles
    if (cfg.dust && cfg.dust > 0) {
      const count = Math.min(450, Math.round(cfg.dust * 300));
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        positions[i * 3 + 0] = (Math.random() - 0.5) * 12;
        positions[i * 3 + 1] = 0.25 + Math.random() * 5.2;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 10;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        color: 0xffe0a8,
        size: 0.04,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });
      this.dustBasePos = new Float32Array(positions);
      this.dustPoints = new THREE.Points(geo, mat);
      this.dustPoints.frustumCulled = false;
      this.sceneGroup.add(this.dustPoints);
    }

    // DOF uniform setup
    if (cfg.dof) {
      this.dofPass.enabled = true;
      this.dofPass.uniforms.uBlur.value = cfg.dof.blur;
      this.dofPass.uniforms.uRange.value = Math.max(0.18, cfg.dof.range * 0.08);
    } else {
      this.dofPass.enabled = false;
      this.dofPass.uniforms.uBlur.value = 0;
    }
  }

  public getDuration(): number {
    return this.sceneCfg.dur;
  }

  public getShots(): ShotRecord[] {
    return this.shots;
  }

  public getSubtitles(): SubtitleRecord[] {
    return this.subs;
  }

  public getStats(): SceneStats {
    const cpsList = this.subs.map((s) => s.cps);
    const avgCps = cpsList.length ? cpsList.reduce((a, b) => a + b, 0) / cpsList.length : 0;
    const maxCps = cpsList.length ? Math.max(...cpsList) : 0;

    let groundingMaxDelta = 0;
    let reachTargets = 0;
    for (const p of this.people) {
      groundingMaxDelta = Math.max(groundingMaxDelta, Math.abs(p.group.position.y));
      reachTargets += p.getReachTargets().length;
    }

    return {
      duration: this.sceneCfg.dur,
      shotCount: this.shots.length,
      personCount: this.people.length,
      lampCount: this.lamps.length,
      meshCount: this.meshCount,
      subtitleCount: this.subs.length,
      avgCps,
      maxCps,
      groundingMaxDelta,
      reachTargets,
    };
  }

  public getShotAt(t: number): { shot: ShotRecord | null; index: number } {
    for (let i = 0; i < this.shots.length; i++) {
      if (t >= this.shots[i].t0 && t <= this.shots[i].t1) {
        return { shot: this.shots[i], index: i };
      }
    }
    return {
      shot: this.shots[this.shots.length - 1] ?? null,
      index: Math.max(0, this.shots.length - 1),
    };
  }

  public renderAt(t: number): number {
    if (this.disposed) return 0;
    const dur = Math.max(0.1, this.sceneCfg.dur);
    const clampedT = Math.max(0, Math.min(dur, t));

    // Update camera from active shot + creep + punches
    const { shot, index } = this.getShotAt(clampedT);
    if (shot) {
      const span = Math.max(0.05, shot.t1 - shot.t0);
      const u = (clampedT - shot.t0) / span;
      const creep = shot.creep ?? 0.04;

      _vecTarget.set(shot.cam[0], shot.cam[1], shot.cam[2]);
      _vecLook.set(shot.at[0], shot.at[1], shot.at[2]);

      // Continuous micro-creep push-in along view ray
      _vecTarget.lerp(_vecLook, u * creep);

      // Subtle breathing sway
      _vecTarget.x += Math.sin(clampedT * 1.15) * 0.025;
      _vecTarget.y += Math.cos(clampedT * 0.9) * 0.015;

      // Punches: [[t, zoom], ...]
      let punchZoom = 0;
      if (shot.punches) {
        for (const [pt, pz] of shot.punches) {
          const dt = clampedT - pt;
          if (dt >= 0 && dt < 0.45) {
            const env = Math.sin((dt / 0.45) * Math.PI);
            punchZoom += pz * env;
          }
        }
      }

      // Impact camera shake: [[t, dur, intensity], ...]
      if (shot.shake) {
        for (const [st, sd, si] of shot.shake) {
          const dt = clampedT - st;
          if (dt >= 0 && dt < sd) {
            const decay = Math.exp(-dt * 7.5);
            const jx = Math.sin(dt * 74) * si * decay;
            const jy = Math.cos(dt * 91) * si * 0.85 * decay;
            _vecTarget.x += jx;
            _vecTarget.y += jy;
            _vecLook.x += jx * 0.5;
            _vecLook.y += jy * 0.5;
          }
        }
      }

      this.camera.position.copy(_vecTarget);
      this.camera.lookAt(_vecLook);
      const targetFov = Math.max(20, (shot.fov ?? 42) - punchZoom * 12);
      if (Math.abs(this.camera.fov - targetFov) > 0.01) {
        this.camera.fov = targetFov;
        this.camera.updateProjectionMatrix();
      }
    }

    // Animate particles deterministically by time `clampedT`
    if (this.rainPoints && this.rainBasePos) {
      const posAttr = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        const bx = this.rainBasePos[i];
        const by = this.rainBasePos[i + 1];
        arr[i] = bx - ((clampedT * 0.65) % 2.0);
        arr[i + 1] = ((by - clampedT * 9.5) % 10 + 10) % 10;
      }
      posAttr.needsUpdate = true;
    }

    if (this.dustPoints && this.dustBasePos) {
      const posAttr = this.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] = this.dustBasePos[i] + Math.sin(clampedT * 0.7 + i) * 0.14;
        arr[i + 1] = this.dustBasePos[i + 1] + Math.cos(clampedT * 0.55 + i) * 0.12;
      }
      posAttr.needsUpdate = true;
    }

    // Update all 2D cutout characters deterministically
    for (const p of this.people) {
      p.update(clampedT, this.camera.position);
    }

    // Run custom deterministic 3D world physics/animation hooks before 3D render
    const g = this.compositeCtx;
    const W = this.width;
    const H = this.height;
    for (const hook of this.tickHooks) {
      hook(clampedT);
    }

    // Render 3D pass (use direct renderer on software WebGL for steady pacing, EffectComposer on GPU)
    if (this.isSoftwareGl) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }

    // Composite onto final 9:16 2D canvas with POV hands & 70%-band word-highlighted subtitles
    g.clearRect(0, 0, W, H);
    g.drawImage(this.glCanvas, 0, 0, W, H);

    // Optional warm Cycles bounce vignette in Mod B
    if (this.mode === 'B_HYBRID_CYCLES') {
      const vig = g.createRadialGradient(W * 0.5, H * 0.45, W * 0.25, W * 0.5, H * 0.5, H * 0.72);
      vig.addColorStop(0, 'rgba(255, 200, 120, 0.04)');
      vig.addColorStop(1, 'rgba(18, 12, 8, 0.28)');
      g.fillStyle = vig;
      g.fillRect(0, 0, W, H);
    }

    drawPovHandsOverlay(g, W, H, clampedT, this.handsCfg);

    for (const ov of this.overlayHooks) {
      ov(clampedT, { width: W, height: H, canvasCtx: g });
    }

    // Smooth cinematic cross-dissolve / black fade curtain per shot
    if (shot) {
      let fadeAlpha = 0;
      if (shot.fadeIn && clampedT - shot.t0 < shot.fadeIn) {
        fadeAlpha = Math.max(fadeAlpha, 1 - (clampedT - shot.t0) / Math.max(0.01, shot.fadeIn));
      }
      if (shot.fadeOut && shot.t1 - clampedT < shot.fadeOut) {
        fadeAlpha = Math.max(fadeAlpha, 1 - (shot.t1 - clampedT) / Math.max(0.01, shot.fadeOut));
      }
      if (fadeAlpha > 0.005) {
        g.fillStyle = `rgba(6, 7, 10, ${Math.min(1, Math.max(0, fadeAlpha)).toFixed(3)})`;
        g.fillRect(0, 0, W, H);
      }
    }

    if (this.subtitlesEnabled) {
      this.drawSubtitleAt(g, W, H, clampedT);
    }

    return index;
  }

  private drawSubtitleAt(g: CanvasRenderingContext2D, w: number, h: number, t: number) {
    let active: SubtitleRecord | null = null;
    for (const sub of this.subs) {
      if (t >= sub.t0 && t <= sub.t1) {
        active = sub;
        break;
      }
    }
    if (!active) return;

    const words = active.text.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return;

    const progress = (t - active.t0) / Math.max(0.05, active.t1 - active.t0);
    const activeWordIdx = Math.min(words.length - 1, Math.floor(progress * words.length));

    // Spec: Screen height 70% band, bold outlined cartoon captions
    const scale = w / 1080;
    const fontSize = Math.round(54 * scale);
    const lineHeight = Math.round(68 * scale);
    const maxLineW = w * 0.84;

    g.save();
    g.font = `700 ${fontSize}px "Bricolage Grotesque", "Public Sans", sans-serif`;
    g.textBaseline = 'middle';
    g.textAlign = 'left';

    // Wrap into max 2 lines
    const lines: Array<Array<{ word: string; idx: number; width: number }>> = [[]];
    const spaceW = g.measureText(' ').width;
    let curW = 0;

    words.forEach((word, idx) => {
      const ww = g.measureText(word).width;
      if (curW > 0 && curW + spaceW + ww > maxLineW && lines.length < 2) {
        lines.push([]);
        curW = 0;
      }
      lines[lines.length - 1].push({ word, idx, width: ww });
      curW += (curW > 0 ? spaceW : 0) + ww;
    });

    const baseY = h * 0.7 - ((lines.length - 1) * lineHeight) / 2;

    lines.forEach((line, li) => {
      const totalLineW =
        line.reduce((acc, item) => acc + item.width, 0) + Math.max(0, line.length - 1) * spaceW;
      let cursorX = (w - totalLineW) / 2;
      const y = baseY + li * lineHeight;

      line.forEach((item) => {
        const isCurrent = item.idx === activeWordIdx;
        const isSpoken = item.idx < activeWordIdx;
        g.lineWidth = Math.max(4, Math.round(12 * scale));
        g.lineJoin = 'round';
        g.strokeStyle = '#24140d';
        g.strokeText(item.word, cursorX, y);

        g.fillStyle = isCurrent ? '#ffd166' : isSpoken ? '#f6efe4' : '#ded4c6';
        g.fillText(item.word, cursorX, y);
        cursorX += item.width + spaceW;
      });
    });

    g.restore();
  }

  public async exportBlenderHandoff(sceneName: string): Promise<{ glbBlob: Blob; manifestJson: string }> {
    const exporter = new GLTFExporter();
    const glbBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      exporter.parse(
        this.sceneGroup,
        (result) => {
          if (result instanceof ArrayBuffer) {
            resolve(result);
          } else {
            const jsonStr = JSON.stringify(result);
            resolve(new TextEncoder().encode(jsonStr).buffer);
          }
        },
        (err) => reject(err),
        { binary: true }
      );
    });

    const manifest = {
      generator: 'Sen Yapardın Handoff v3.0',
      sceneName,
      resolution: [1080, 1920],
      fps: 30,
      duration: this.sceneCfg.dur,
      atmosphere: {
        bg: this.sceneCfg.bg,
        ground: this.sceneCfg.ground,
        fog: this.sceneCfg.fog ?? null,
        wet: Boolean(this.sceneCfg.wet),
        sun: this.sceneCfg.sun ?? 0.9,
        warm: this.sceneCfg.warm ?? 0.55,
      },
      lamps: this.lamps,
      shots: this.shots,
      subtitles: this.subs,
    };

    return {
      glbBlob: new Blob([glbBuffer], { type: 'model/gltf-binary' }),
      manifestJson: JSON.stringify(manifest, null, 2),
    };
  }

  public dispose() {
    this.disposed = true;
    this.clearSceneRoot();
    this.envTexture.dispose();
    this.pmremGenerator.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
