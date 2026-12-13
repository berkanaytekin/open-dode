export type ProductionMode = 'A_25D' | 'B_HYBRID_CYCLES' | 'C_PBR_BLENDER';

export type FaceExpr = 'smirk' | 'happy' | 'tired' | 'shock' | 'down' | 'angry';

export interface FogConfig {
  color: string | number;
  density: number;
}

export interface DofConfig {
  focus: number;
  range: number;
  blur: number;
}

export interface SceneConfig {
  dur: number;
  bg?: string | number;
  ground?: string | number;
  edge?: number;
  bloom?: number;
  fog?: FogConfig;
  sun?: number;
  warm?: number;
  wet?: boolean;
  dust?: number;
  rain?: number;
  dof?: DofConfig;
  envIntensity?: number;
}

export interface MeshOpts {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  rough?: number;
  metal?: number;
  emissive?: string | number;
  emissiveIntensity?: number;
  opacity?: number;
  transparent?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
  pbrType?: 'wood' | 'stone' | 'plaster' | 'metal' | 'glass' | 'flat' | 'tile' | 'marble' | 'concrete' | 'rust';
}

export interface PersonOpts {
  x?: number;
  y?: number;
  z?: number;
  scale?: number;
  flip?: boolean;
  coat?: string;
  shirt?: string;
  hair?: string;
  skin?: string;
  apron?: boolean;
  hat?: boolean;
  style?: 'cartoon' | 'realistic';
  stubble?: boolean;
  mustache?: 'none' | 'gray_short';
  underEyeDark?: boolean;
  paleLips?: boolean;
  vest?: boolean;
  collarless?: boolean;
  zipper?: boolean;
  silhouette?: boolean;
  holdProp?: 'none' | 'flashlight' | 'key' | 'tespih';
  tremble?: number;
}

export interface PersonHandle {
  id: string;
  face: (t: number, expr: FaceExpr) => PersonHandle;
  walk: (t0: number, t1: number, x0: number, z0: number, x1: number, z1: number) => PersonHandle;
  lean: (t: number, angle: number) => PersonHandle;
  wave: (t0: number, t1: number) => PersonHandle;
  reach: (t: number, tx: number, ty: number, tz: number) => PersonHandle;
  reachL: (t: number, tx: number, ty: number, tz: number) => PersonHandle;
  pos: (t: number) => { x: number; y: number; z: number };
}

export interface HandsConfig {
  left?: {
    x?: number;
    y?: number;
    skin?: string;
    sleeve?: string;
    hold?: 'cup' | 'coin' | 'bag' | 'bread' | 'flashlight' | 'key' | 'none';
    bob?: number;
    t0?: number;
    t1?: number;
  };
  right?: {
    x?: number;
    y?: number;
    skin?: string;
    sleeve?: string;
    hold?: 'cup' | 'coin' | 'bag' | 'bread' | 'flashlight' | 'key' | 'none';
    bob?: number;
    t0?: number;
    t1?: number;
  };
}

export interface ShotConfig {
  cam: [number, number, number];
  at: [number, number, number];
  fov?: number;
  creep?: number;
  punches?: Array<[number, number]>;
  label?: string;
  fadeIn?: number;
  fadeOut?: number;
  shake?: Array<[number, number, number]>; // [time, duration, intensity]
}

export interface ShotRecord extends ShotConfig {
  t0: number;
  t1: number;
}

export interface SubtitleRecord {
  t0: number;
  t1: number;
  text: string;
  cps: number;
}

export interface LookAPI {
  scene: (cfg: SceneConfig) => void;
  box: (w: number, h: number, d: number, color: string | number, opts?: MeshOpts) => unknown;
  cyl: (rt: number, rb: number, h: number, color: string | number, opts?: MeshOpts) => unknown;
  plane: (w: number, h: number, color: string | number, opts?: MeshOpts) => unknown;
  lamp: (x: number, y: number, z: number, color?: string | number, intensity?: number) => unknown;
  person: (id: string, opts?: PersonOpts) => PersonHandle;
  hands: (cfg: HandsConfig) => void;
  shot: (t0: number, t1: number, cfg: ShotConfig) => void;
  sub: (t0: number, t1: number, text: string) => void;
  getRoot?: () => unknown;
  onTick?: (fn: (t: number) => void) => void;
  onOverlay?: (fn: (t: number, ctx: { width: number; height: number; canvasCtx: CanvasRenderingContext2D }) => void) => void;
}

export interface PreProductionPlan {
  id: string;
  title: string;
  mode: ProductionMode;
  approved: boolean;
  conceptSummary: string;
  emotionTone: string;
  visualMetaphor: string;
  totalDuration: number;
  paletteName: string;
  atmosphereNotes: string;
  characters: Array<{
    id: string;
    role: string;
    exprFlow: string;
    actionNotes: string;
  }>;
  shots: Array<{
    t0: number;
    t1: number;
    scale: string;
    cameraMove: string;
    description: string;
  }>;
  subtitles: Array<{
    t0: number;
    t1: number;
    text: string;
  }>;
}

export interface ScenePreset {
  id: string;
  fileName: string;
  title: string;
  subtitle: string;
  defaultMode: ProductionMode;
  plan: PreProductionPlan;
  code: string;
}

export interface StillCapture {
  t: number;
  dataUrl: string;
  shotLabel: string;
}

export interface QACheckItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface ContactSheetData {
  dataUrl: string;
  cols: number;
  rows: number;
  checks: QACheckItem[];
  createdAt: string;
}

export interface SceneStats {
  duration: number;
  shotCount: number;
  personCount: number;
  lampCount: number;
  meshCount: number;
  subtitleCount: number;
  avgCps: number;
  maxCps: number;
  groundingMaxDelta: number;
  reachTargets: number;
}
