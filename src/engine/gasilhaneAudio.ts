// Multi-track Web Audio decoder, non-overlapping dialogue assembler, and procedural horror SFX synthesizer
// for "Gasilhane Nöbeti — Bölüm 1: Üç Töre Kuralı" (total duration: 138.60s < 180s).

export const GASILHANE_DURATION = 138.6;

export const GASILHANE_AUDIO_URLS = {
  narrator: '/assets/aistudio/Generated_Audio_December_13__2026_-_2_13PM_d949cb39.wav',
  anne: '/assets/aistudio/Generated_Audio_December_13__2026_-_2_14PM_8a189a4a.wav',
  salih: '/assets/aistudio/Generated_Audio_December_13__2026_-_2_15PM_623ac038.wav',
  outside: '/assets/aistudio/Generated_Audio_December_13__2026_-_2_16PM_ecca99b4.wav',
  kopya: '/assets/aistudio/Generated_Audio_December_13__2026_-_2_17PM_a23fd4ed.wav',
} as const;

export type VoiceKey = keyof typeof GASILHANE_AUDIO_URLS;

export interface VoiceSliceCue {
  voice: VoiceKey;
  srcStart: number;
  srcEnd: number;
  timelineStart: number;
  gain?: number;
  roomReverb?: 'none' | 'tile' | 'door' | 'whisper';
}

/**
 * Exact non-overlapping timeline alignment derived from 20ms RMS boundary analysis
 * across all 5 actor WAV files. Total length = 138.60s (strictly < 180s).
 */
export const GASILHANE_VOICE_CUES: VoiceSliceCue[] = [
  // N1: "Saat gece iki kırk... az önce nefes aldı." (0.00 -> 9.65)
  { voice: 'narrator', srcStart: 0.0, srcEnd: 9.65, timelineStart: 2.8, gain: 1.0, roomReverb: 'none' },
  // ANNE 1: "Oğlum... burası çok soğuk. Kapıyı aç..." (0.00 -> 6.42)
  { voice: 'anne', srcStart: 0.0, srcEnd: 6.42, timelineStart: 12.7, gain: 1.04, roomReverb: 'tile' },
  // N2: "Yirmi dört saat önce... pirinç anahtar bıraktı." (10.10 -> 27.05)
  { voice: 'narrator', srcStart: 10.1, srcEnd: 27.05, timelineStart: 19.85, gain: 1.0, roomReverb: 'none' },
  // SALİH BEY: "Yirmi sekiz gece... sakın bozma." (0.00 -> 14.93)
  { voice: 'salih', srcStart: 0.0, srcEnd: 14.93, timelineStart: 37.1, gain: 1.02, roomReverb: 'none' },
  // N3: "Birinci kural... resmi araç sadece gündüz gelir." (27.50 -> 48.85)
  { voice: 'narrator', srcStart: 27.5, srcEnd: 48.85, timelineStart: 52.35, gain: 1.0, roomReverb: 'none' },
  // N4: "İlk altı gece... annenin sesi yükseldi." (49.40 -> 70.30)
  { voice: 'narrator', srcStart: 49.4, srcEnd: 70.3, timelineStart: 74.4, gain: 1.0, roomReverb: 'none' },
  // ANNE 2: "Emre... yavrum, üşüyorum..." (6.55 -> 10.75)
  { voice: 'anne', srcStart: 6.55, srcEnd: 10.75, timelineStart: 95.6, gain: 1.05, roomReverb: 'tile' },
  // N5: "Annen o an evinde uyuyordu... şiddetle yumruklandı." (70.95 -> 87.55)
  { voice: 'narrator', srcStart: 70.95, srcEnd: 87.55, timelineStart: 100.15, gain: 1.0, roomReverb: 'none' },
  // DIŞARIDAKİ SES: "Aç kapıyı bekçi! Emaneti almaya geldik!" (0.00 -> 2.97)
  { voice: 'outside', srcStart: 0.0, srcEnd: 2.97, timelineStart: 116.95, gain: 1.06, roomReverb: 'door' },
  // N6: "Kefendeki kendi suretin fısıldıyor:" (88.05 -> 90.05)
  { voice: 'narrator', srcStart: 88.05, srcEnd: 90.05, timelineStart: 120.15, gain: 1.0, roomReverb: 'none' },
  // KEFENDEKİ KOPYA: "Sakın açma, seni almaya geldiler." (0.00 -> 3.41)
  { voice: 'kopya', srcStart: 0.0, srcEnd: 3.41, timelineStart: 122.4, gain: 1.08, roomReverb: 'whisper' },
  // N7: "Şimdi karar senin... senin seçiminle başlayacak." (90.65 -> 102.00)
  { voice: 'narrator', srcStart: 90.65, srcEnd: 102.0, timelineStart: 126.4, gain: 1.0, roomReverb: 'none' },
];

export type GasilhaneSfxKind =
  | 'copper_bowl'
  | 'water_drip'
  | 'shroud_breath'
  | 'whoosh'
  | 'paper_rustle'
  | 'phone_ding'
  | 'key_clink'
  | 'tespih_click'
  | 'sub_drop'
  | 'iron_bolt'
  | 'valve_squeak'
  | 'pipe_groan'
  | 'fluorescent_buzz'
  | 'cloth_peel'
  | 'heartbeat_fast'
  | 'horror_sting'
  | 'iron_gate_triple'
  | 'iron_gate_single'
  | 'wind_howl';

export interface SfxCue {
  t: number;
  kind: GasilhaneSfxKind;
  gain?: number;
}

export const GASILHANE_SFX_CUES: SfxCue[] = [
  { t: 0.35, kind: 'copper_bowl', gain: 0.85 },
  { t: 1.55, kind: 'water_drip', gain: 0.8 },
  { t: 11.1, kind: 'shroud_breath', gain: 0.92 },
  { t: 19.25, kind: 'whoosh', gain: 0.78 },
  { t: 26.2, kind: 'paper_rustle', gain: 0.65 },
  { t: 31.4, kind: 'phone_ding', gain: 0.68 },
  { t: 35.1, kind: 'key_clink', gain: 0.8 },
  { t: 38.6, kind: 'tespih_click', gain: 0.48 },
  { t: 42.3, kind: 'tespih_click', gain: 0.45 },
  { t: 46.5, kind: 'tespih_click', gain: 0.48 },
  { t: 50.2, kind: 'tespih_click', gain: 0.5 },
  { t: 52.45, kind: 'sub_drop', gain: 0.95 },
  { t: 58.95, kind: 'sub_drop', gain: 0.95 },
  { t: 65.7, kind: 'sub_drop', gain: 0.95 },
  { t: 73.72, kind: 'iron_bolt', gain: 0.9 },
  { t: 80.1, kind: 'valve_squeak', gain: 0.82 },
  { t: 81.8, kind: 'pipe_groan', gain: 0.85 },
  { t: 89.2, kind: 'water_drip', gain: 0.55 },
  { t: 96.0, kind: 'fluorescent_buzz', gain: 0.55 },
  { t: 98.2, kind: 'fluorescent_buzz', gain: 0.5 },
  { t: 102.9, kind: 'heartbeat_fast', gain: 0.74 },
  { t: 105.0, kind: 'heartbeat_fast', gain: 0.86 },
  { t: 107.45, kind: 'cloth_peel', gain: 0.9 },
  { t: 109.3, kind: 'horror_sting', gain: 0.84 },
  { t: 114.65, kind: 'iron_gate_triple', gain: 1.0 },
  { t: 116.85, kind: 'wind_howl', gain: 0.65 },
  { t: 125.9, kind: 'iron_gate_single', gain: 0.98 },
];

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function deterministicRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function levelSpeechBuffer(buf: AudioBuffer): Float32Array {
  const sr = buf.sampleRate;
  const ch0 = buf.getChannelData(0);
  const len = ch0.length;
  const out = new Float32Array(len);

  let sq = 0;
  let cnt = 0;
  for (let i = 0; i < len; i++) {
    const a = Math.abs(ch0[i]);
    if (a > 0.014) {
      sq += a * a;
      cnt++;
    }
  }
  const rms = cnt > 0 ? Math.sqrt(sq / cnt) : 0.08;
  const gain = clamp(0.18 / Math.max(0.035, rms), 0.95, 2.0);

  let dcX1 = 0;
  let dcY1 = 0;
  for (let i = 0; i < len; i++) {
    const x = ch0[i];
    const hp = x - dcX1 + 0.996 * dcY1;
    dcX1 = x;
    dcY1 = hp;
    const s = hp * gain;
    const mag = Math.abs(s);
    out[i] = mag <= 0.78 ? s : Math.sign(s) * (0.78 + (0.16 * (mag - 0.78)) / (mag - 0.78 + 0.16));
  }
  void sr;
  return out;
}

function resampleLinear(src: Float32Array, srcRate: number, dstRate: number): Float32Array {
  if (srcRate === dstRate) return src;
  const ratio = srcRate / dstRate;
  const dstLen = Math.max(1, Math.floor(src.length / ratio));
  const dst = new Float32Array(dstLen);
  for (let i = 0; i < dstLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const a = src[idx] ?? 0;
    const b = src[Math.min(src.length - 1, idx + 1)] ?? a;
    dst[i] = a + (b - a) * frac;
  }
  return dst;
}

function synthesizeSfxMono(kind: GasilhaneSfxKind, sr: number): Float32Array {
  const durMap: Record<GasilhaneSfxKind, number> = {
    copper_bowl: 1.75,
    water_drip: 0.65,
    shroud_breath: 1.65,
    whoosh: 0.85,
    paper_rustle: 0.7,
    phone_ding: 0.65,
    key_clink: 0.55,
    tespih_click: 0.25,
    sub_drop: 1.35,
    iron_bolt: 0.8,
    valve_squeak: 1.5,
    pipe_groan: 2.1,
    fluorescent_buzz: 0.9,
    cloth_peel: 1.1,
    heartbeat_fast: 1.1,
    horror_sting: 1.9,
    iron_gate_triple: 1.75,
    iron_gate_single: 0.95,
    wind_howl: 2.6,
  };
  const dur = durMap[kind];
  const len = Math.floor(dur * sr);
  const out = new Float32Array(len);
  const rnd = deterministicRand(kind.length * 1337 + kind.charCodeAt(0) * 97);

  let lp1 = 0;
  let lp2 = 0;
  let lp3 = 0;

  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const fade = Math.min(1, t / 0.005) * Math.min(1, Math.max(0, dur - t) / 0.03);
    const n = rnd() * 2 - 1;
    lp1 = lp1 * 0.9 + n * 0.1;
    lp2 = lp2 * 0.92 + lp1 * 0.08;
    lp3 = lp3 * 0.94 + lp2 * 0.06;

    let v = 0;
    if (kind === 'copper_bowl') {
      const f1 = 412;
      const f2 = 1138;
      const f3 = 1860;
      const ring =
        Math.sin(2 * Math.PI * f1 * t) * Math.exp(-t * 2.2) * 0.42 +
        Math.sin(2 * Math.PI * f2 * t) * Math.exp(-t * 3.8) * 0.28 +
        Math.sin(2 * Math.PI * f3 * t) * Math.exp(-t * 6.5) * 0.14;
      const clatter = t < 0.08 ? Math.sin(2 * Math.PI * 165 * t) * Math.exp(-t * 38) * 0.45 : 0;
      const bounce =
        t > 0.18 && t < 0.28
          ? (Math.sin(2 * Math.PI * f1 * (t - 0.18)) * 0.22 + Math.sin(2 * Math.PI * f2 * (t - 0.18)) * 0.16) *
            Math.exp(-(t - 0.18) * 9)
          : 0;
      v = ring + clatter + bounce;
    } else if (kind === 'water_drip') {
      const f = 980 + 820 * (1 - Math.exp(-t * 28));
      v = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 22) * 0.48;
      if (t > 0.11) {
        const dt = t - 0.11;
        v += Math.sin(2 * Math.PI * (1240 + dt * 650) * dt) * Math.exp(-dt * 18) * 0.16;
      }
    } else if (kind === 'shroud_breath') {
      const env = Math.sin(Math.PI * (t / dur)) * (0.65 + 0.35 * Math.sin(t * 9));
      const rustle = (lp1 - lp3) * 2.8 * env;
      const inhale = (Math.sin(2 * Math.PI * 135 * t) * 0.08 + lp2 * 1.4) * env;
      v = (rustle * 0.45 + inhale * 0.55) * 0.85;
    } else if (kind === 'whoosh') {
      const env = Math.pow(Math.sin(Math.PI * (t / dur)), 1.3);
      const swish = (lp1 - lp3) * 3.2 + Math.sin(2 * Math.PI * (95 - t * 48) * t) * 0.35;
      v = swish * env * 0.65;
    } else if (kind === 'paper_rustle') {
      const env = Math.sin(Math.PI * (t / dur)) * (0.5 + 0.5 * Math.sin(t * 28));
      v = (lp1 - lp2) * 4.5 * env;
    } else if (kind === 'phone_ding') {
      const ping1 = Math.sin(2 * Math.PI * 1174.66 * t) * Math.exp(-t * 9) * 0.36;
      const ping2 = t > 0.09 ? Math.sin(2 * Math.PI * 1567.98 * (t - 0.09)) * Math.exp(-(t - 0.09) * 7.5) * 0.38 : 0;
      v = ping1 + ping2;
    } else if (kind === 'key_clink') {
      const hit1 =
        (Math.sin(2 * Math.PI * 2420 * t) * 0.25 +
          Math.sin(2 * Math.PI * 3840 * t) * 0.22 +
          Math.sin(2 * Math.PI * 5210 * t) * 0.12) *
        Math.exp(-t * 28);
      const hit2 =
        t > 0.09
          ? (Math.sin(2 * Math.PI * 2680 * (t - 0.09)) * 0.2 + Math.sin(2 * Math.PI * 4120 * (t - 0.09)) * 0.18) *
            Math.exp(-(t - 0.09) * 32)
          : 0;
      v = hit1 + hit2;
    } else if (kind === 'tespih_click') {
      v = (Math.sin(2 * Math.PI * 1420 * t) * 0.25 + Math.sin(2 * Math.PI * 2850 * t) * 0.18) * Math.exp(-t * 68);
    } else if (kind === 'sub_drop') {
      const f = 82 * Math.exp(-t * 2.4) + 34;
      v = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 2.2) * 0.72 + Math.sin(2 * Math.PI * 44 * t) * Math.exp(-t * 1.9) * 0.35;
    } else if (kind === 'iron_bolt') {
      const slide = t < 0.28 ? (lp1 - lp3) * 2.6 + Math.sin(2 * Math.PI * (340 - t * 240) * t) * 0.16 : 0;
      const clank =
        t >= 0.28
          ? (Math.sin(2 * Math.PI * 112 * (t - 0.28)) * 0.55 +
              Math.sin(2 * Math.PI * 465 * (t - 0.28)) * 0.35 +
              Math.sin(2 * Math.PI * 1240 * (t - 0.28)) * 0.22) *
            Math.exp(-(t - 0.28) * 14)
          : 0;
      v = slide + clank;
    } else if (kind === 'valve_squeak') {
      const env = Math.sin(Math.PI * (t / dur)) * (0.55 + 0.45 * Math.sin(t * 7.5));
      const f = 480 + Math.sin(t * 5.2) * 140;
      v = (Math.sin(2 * Math.PI * f * t) * 0.28 + Math.sin(2 * Math.PI * f * 2.02 * t) * 0.16 + Math.sin(2 * Math.PI * 110 * t) * 0.14) * env;
    } else if (kind === 'pipe_groan') {
      const env = Math.sin(Math.PI * (t / dur));
      const f = 74 + Math.sin(t * 3.1) * 11;
      v =
        (Math.sin(2 * Math.PI * f * t) * 0.44 +
          Math.sin(2 * Math.PI * (f * 1.49) * t) * 0.25 +
          lp3 * 1.4) *
        env;
    } else if (kind === 'fluorescent_buzz') {
      const sputter = Math.sin(t * 48) > -0.2 ? 1.0 : 0.15;
      const hum = (Math.sin(2 * Math.PI * 100 * t) * 0.18 + Math.sin(2 * Math.PI * 300 * t) * 0.12 + (lp1 - lp2) * 1.2) * sputter;
      v = hum * Math.sin(Math.PI * (t / dur));
    } else if (kind === 'cloth_peel') {
      const env = Math.sin(Math.PI * (t / dur));
      v = ((lp1 - lp3) * 3.2 + lp2 * 0.9) * env;
    } else if (kind === 'heartbeat_fast') {
      const b1 = Math.sin(2 * Math.PI * 46 * t) * Math.exp(-t * 16) * 0.55;
      const b2 = t > 0.22 ? Math.sin(2 * Math.PI * 42 * (t - 0.22)) * Math.exp(-(t - 0.22) * 15) * 0.45 : 0;
      const b3 = t > 0.56 ? Math.sin(2 * Math.PI * 48 * (t - 0.56)) * Math.exp(-(t - 0.56) * 16) * 0.58 : 0;
      v = b1 + b2 + b3;
    } else if (kind === 'horror_sting') {
      const env = Math.min(1, t / 0.03) * Math.exp(-t * 1.45);
      v =
        (Math.sin(2 * Math.PI * 55 * t) * 0.42 +
          Math.sin(2 * Math.PI * 58.27 * t) * 0.35 +
          Math.sin(2 * Math.PI * 311.13 * t) * 0.16 +
          Math.sin(2 * Math.PI * 466.16 * t) * 0.14) *
        env;
    } else if (kind === 'iron_gate_triple' || kind === 'iron_gate_single') {
      const hits = kind === 'iron_gate_triple' ? [0.02, 0.58, 1.12] : [0.02];
      let sum = 0;
      for (const ht of hits) {
        const dt = t - ht;
        if (dt < 0) continue;
        const att = Math.min(1, dt / 0.002);
        const thud = Math.sin(2 * Math.PI * (62 - Math.min(0.1, dt) * 240) * dt) * Math.exp(-dt * 8.5) * 0.85;
        const clang =
          (Math.sin(2 * Math.PI * 194 * dt) * 0.45 +
            Math.sin(2 * Math.PI * 412 * dt) * 0.3 +
            Math.sin(2 * Math.PI * 860 * dt) * 0.18) *
          Math.exp(-dt * 14);
        const rattle = (lp1 - lp3) * 1.6 * Math.exp(-dt * 9.5);
        sum += (thud + clang + rattle) * att;
      }
      v = clamp(sum * 0.88, -0.94, 0.94);
    } else if (kind === 'wind_howl') {
      const env = Math.sin(Math.PI * (t / dur));
      const f = 152 + Math.sin(t * 2.1) * 38;
      v = (lp3 * 1.6 + Math.sin(2 * Math.PI * f * t) * 0.12) * env;
    }

    out[i] = clamp(v * fade, -0.95, 0.95);
  }
  return out;
}

export interface GasilhaneAudioBundle {
  masterBuffer: AudioBuffer;
  speechEnv: Float32Array;
  duration: number;
}

let cachedBundlePromise: Promise<GasilhaneAudioBundle> | null = null;

export function loadAndMixGasilhaneAudio(): Promise<GasilhaneAudioBundle> {
  if (cachedBundlePromise) return cachedBundlePromise;
  cachedBundlePromise = buildGasilhaneMasterAudio().catch((err) => {
    cachedBundlePromise = null;
    throw err;
  });
  return cachedBundlePromise;
}

async function buildGasilhaneMasterAudio(): Promise<GasilhaneAudioBundle> {
  const targetSr = 48000;
  const totalSamples = Math.ceil(GASILHANE_DURATION * targetSr);

  // Decode all 5 WAV assets in parallel
  const tempCtx = new OfflineAudioContext(1, targetSr, targetSr);
  const entries = await Promise.all(
    (Object.keys(GASILHANE_AUDIO_URLS) as VoiceKey[]).map(async (key) => {
      const resp = await fetch(GASILHANE_AUDIO_URLS[key]);
      if (!resp.ok) throw new Error(`Ses dosyası yüklenemedi: ${GASILHANE_AUDIO_URLS[key]}`);
      const arr = await resp.arrayBuffer();
      const decoded = await tempCtx.decodeAudioData(arr);
      const leveled = levelSpeechBuffer(decoded);
      const resampled = resampleLinear(leveled, decoded.sampleRate, targetSr);
      return [key, resampled] as const;
    })
  );

  const voices = Object.fromEntries(entries) as Record<VoiceKey, Float32Array>;

  // Create stereo master buffer
  const masterBuffer = new AudioBuffer({
    length: totalSamples,
    numberOfChannels: 2,
    sampleRate: targetSr,
  });
  const L = masterBuffer.getChannelData(0);
  const R = masterBuffer.getChannelData(1);

  // 1) Subtle cold morgue room tone + low horror tension bed (explicitly ZEROED at dead silence 120.00-122.25s and after 138.2s)
  const rnd = deterministicRand(90210);
  let rLp1 = 0;
  let rLp2 = 0;
  let rLp3 = 0;
  for (let i = 0; i < totalSamples; i++) {
    const t = i / targetSr;
    if (t >= 138.25) continue;
    // Dead silence window right before Kefendeki Kopya whispers ("Kefendeki kendi suretin fısıldıyor:")
    if (t >= 120.0 && t <= 122.3) continue;

    const w = rnd() * 2 - 1;
    rLp1 = rLp1 * 0.96 + w * 0.04;
    rLp2 = rLp2 * 0.96 + rLp1 * 0.04;
    rLp3 = rLp3 * 0.96 + rLp2 * 0.04;

    // Boiler room hum fades out abruptly at 78.1s ("Üçüncü gece kazan dairesi sustuğunda...")
    const boilerAlive = t >= 58.8 && t <= 78.1 ? 0.055 : 0;
    const boilerHum = boilerAlive * (Math.sin(2 * Math.PI * 58 * t) * 0.7 + Math.sin(2 * Math.PI * 116 * t) * 0.3);

    // Dark sub drone swelling smoothly in horror sections and final A/B choice
    const droneLvl =
      t < 19.1
        ? 0.042
        : t < 52.3
          ? 0.025
          : t < 74.0
            ? 0.048
            : t < 95.5
              ? 0.042
              : t < 120.0
                ? 0.068
                : t >= 126.35
                  ? 0.075
                  : 0.02;

    const droneL =
      (Math.sin(2 * Math.PI * 41.2 * t) * 0.65 +
        Math.sin(2 * Math.PI * 61.74 * t) * 0.35 +
        Math.sin(2 * Math.PI * 82.4 * t) * 0.18) *
      droneLvl;
    const droneR =
      (Math.sin(2 * Math.PI * 41.45 * t) * 0.65 +
        Math.sin(2 * Math.PI * 61.5 * t) * 0.35 +
        Math.sin(2 * Math.PI * 82.9 * t) * 0.18) *
      droneLvl;

    const roomNoise = rLp3 * 0.065;
    const fadeOutEnd = t > 137.9 ? Math.max(0, (138.25 - t) / 0.35) : 1;
    L[i] += (roomNoise + boilerHum + droneL) * fadeOutEnd;
    R[i] += (roomNoise + boilerHum + droneR) * fadeOutEnd;
  }

  // 2) Place SFX cues
  const sfxCache = new Map<GasilhaneSfxKind, Float32Array>();
  for (const cue of GASILHANE_SFX_CUES) {
    let mono = sfxCache.get(cue.kind);
    if (!mono) {
      mono = synthesizeSfxMono(cue.kind, targetSr);
      sfxCache.set(cue.kind, mono);
    }
    const startIdx = Math.floor(cue.t * targetSr);
    const gain = cue.gain ?? 0.8;
    for (let k = 0; k < mono.length; k++) {
      const idx = startIdx + k;
      if (idx < 0 || idx >= totalSamples) continue;
      // Keep dead-silence window sacred except its own edge
      const sec = idx / targetSr;
      if (sec > 120.0 && sec < 122.25) continue;
      const sample = mono[k] * gain;
      L[idx] += sample;
      R[idx] += sample;
    }
  }

  // 3) Track spoken vocal amplitude envelope (100Hz = 10ms bins) & mix all 5 voice slices cleanly
  const envBins = Math.ceil(totalSamples / (targetSr * 0.01));
  const speechEnv = new Float32Array(envBins);
  const voiceMono = new Float32Array(totalSamples);

  const tap1 = Math.floor(targetSr * 0.048);
  const tap2 = Math.floor(targetSr * 0.112);
  const tap3 = Math.floor(targetSr * 0.195);

  for (const cue of GASILHANE_VOICE_CUES) {
    const src = voices[cue.voice];
    if (!src) continue;
    const s0 = clamp(Math.floor(cue.srcStart * targetSr), 0, src.length);
    const s1 = clamp(Math.ceil(cue.srcEnd * targetSr), s0, src.length);
    const span = s1 - s0;
    const dst0 = Math.floor(cue.timelineStart * targetSr);
    const fadeLen = Math.min(Math.floor(targetSr * 0.025), Math.floor(span * 0.15));
    const gain = cue.gain ?? 1.0;

    // Extract clean slice with edge de-click fade
    const slice = new Float32Array(span + Math.floor(targetSr * 0.45));
    for (let k = 0; k < span; k++) {
      let env = 1.0;
      if (k < fadeLen) env = k / Math.max(1, fadeLen);
      else if (span - 1 - k < fadeLen) env = (span - 1 - k) / Math.max(1, fadeLen);
      slice[k] = src[s0 + k] * env * gain;
    }

    for (let k = 0; k < slice.length; k++) {
      const dstIdx = dst0 + k;
      if (dstIdx < 0 || dstIdx >= totalSamples) continue;

      const dry = slice[k];
      voiceMono[dstIdx] += dry;

      if (cue.roomReverb === 'tile') {
        const rev =
          (k >= tap1 ? slice[k - tap1] * 0.28 : 0) +
          (k >= tap2 ? slice[k - tap2] * 0.18 : 0) +
          (k >= tap3 ? slice[k - tap3] * 0.09 : 0);
        L[dstIdx] += dry * 0.92 + rev * 0.55;
        R[dstIdx] += dry * 0.92 + rev * 0.62;
      } else if (cue.roomReverb === 'door') {
        const rev = (k >= tap1 ? slice[k - tap1] * 0.34 : 0) + (k >= tap2 ? slice[k - tap2] * 0.22 : 0);
        L[dstIdx] += dry * 0.85 + rev * 0.52;
        R[dstIdx] += dry * 0.96 + rev * 0.48;
      } else if (cue.roomReverb === 'whisper') {
        const rev = (k >= tap1 ? slice[k - tap1] * 0.32 : 0) + (k >= tap2 ? slice[k - tap2] * 0.2 : 0);
        L[dstIdx] += dry * 1.02 + rev * 0.58;
        R[dstIdx] += dry * 0.98 + rev * 0.64;
      } else {
        L[dstIdx] += dry;
        R[dstIdx] += dry;
      }
    }
  }

  // Compute speech envelope for character lip / breath reactivity
  const binSamp = Math.floor(targetSr * 0.01);
  for (let b = 0; b < envBins; b++) {
    let sq = 0;
    const start = b * binSamp;
    const end = Math.min(totalSamples, start + binSamp);
    for (let i = start; i < end; i++) {
      sq += voiceMono[i] * voiceMono[i];
    }
    const rms = Math.sqrt(sq / Math.max(1, end - start));
    speechEnv[b] = clamp((rms - 0.015) / 0.22, 0, 1);
  }

  // Final master soft-limiter so zero sample ever clips
  for (let i = 0; i < totalSamples; i++) {
    const t = i / targetSr;
    if (t >= GASILHANE_DURATION - 0.05) {
      const k = Math.max(0, (GASILHANE_DURATION - t) / 0.05);
      L[i] *= k;
      R[i] *= k;
    }
    L[i] = Math.tanh(L[i] * 0.92);
    R[i] = Math.tanh(R[i] * 0.92);
  }

  return { masterBuffer, speechEnv, duration: GASILHANE_DURATION };
}
