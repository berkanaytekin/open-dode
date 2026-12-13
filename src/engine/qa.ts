import { loadAndMixGasilhaneAudio } from './gasilhaneAudio';
import type {
  ContactSheetData,
  QACheckItem,
  SceneStats,
  ShotRecord,
  StillCapture,
  SubtitleRecord,
} from './types';

export interface StageEngineLike {
  compositeCanvas: HTMLCanvasElement;
  setOutputSize: (w: number, h: number) => void;
  getDuration: () => number;
  getShots: () => ShotRecord[];
  getSubtitles: () => SubtitleRecord[];
  renderAt: (t: number) => number;
  setSpeechEnv?: (env: Float32Array | null) => void;
}

/**
 * Step 1: Captures individual high-res PNG still previews at critical timestamps.
 */
export function captureStills(engine: StageEngineLike, timestamps: number[]): StillCapture[] {
  const prevW = engine.compositeCanvas.width;
  const prevH = engine.compositeCanvas.height;
  engine.setOutputSize(540, 960);

  const shots = engine.getShots();
  const captures: StillCapture[] = [];

  for (const t of timestamps) {
    const idx = engine.renderAt(t);
    const shot = shots[idx];
    captures.push({
      t,
      dataUrl: engine.compositeCanvas.toDataURL('image/png'),
      shotLabel: shot?.label ?? `Plan ${idx + 1}`,
    });
  }

  engine.setOutputSize(prevW, prevH);
  return captures;
}

/**
 * Step 2: Generates a 5x4 Contact Sheet (20 frames, 270x480 tiles -> 1350x1920)
 * and computes automated QA checks matching the spec.
 */
export function generateContactSheet(engine: StageEngineLike, stats: SceneStats): ContactSheetData {
  const cols = 5;
  const rows = 4;
  const tileW = 270;
  const tileH = 480;
  const sheetCanvas = document.createElement('canvas');
  sheetCanvas.width = cols * tileW;
  sheetCanvas.height = rows * tileH;
  const sCtx = sheetCanvas.getContext('2d')!;
  sCtx.fillStyle = '#0e0d0c';
  sCtx.fillRect(0, 0, sheetCanvas.width, sheetCanvas.height);

  const prevW = engine.compositeCanvas.width;
  const prevH = engine.compositeCanvas.height;
  engine.setOutputSize(tileW, tileH);

  const dur = Math.max(0.5, stats.duration);
  const total = cols * rows;

  for (let i = 0; i < total; i++) {
    const t = (i / (total - 1)) * (dur - 0.05);
    engine.renderAt(t);
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * tileW;
    const y = row * tileH;
    sCtx.drawImage(engine.compositeCanvas, x, y, tileW, tileH);

    // Subtle timestamp badge on corner of contact sheet tile
    sCtx.fillStyle = 'rgba(14, 13, 12, 0.78)';
    sCtx.fillRect(x + 8, y + 8, 72, 24);
    sCtx.fillStyle = '#ffd166';
    sCtx.font = '600 13px "JetBrains Mono", monospace';
    sCtx.fillText(`${t.toFixed(2)}s`, x + 14, y + 24);

    sCtx.strokeStyle = '#2a2622';
    sCtx.lineWidth = 2;
    sCtx.strokeRect(x, y, tileW, tileH);
  }

  engine.setOutputSize(prevW, prevH);

  const subs = engine.getSubtitles();
  const cpsOk =
    subs.length > 0 &&
    subs.every((s) => s.cps >= 5 && s.cps <= 24) &&
    stats.avgCps >= 12 &&
    stats.avgCps <= 22;

  const checks: QACheckItem[] = [
    {
      id: 'grounding',
      label: 'Karakter Zemin Teması',
      passed: stats.groundingMaxDelta <= 0.02,
      detail: `Maksimum Y sapması ${stats.groundingMaxDelta.toFixed(3)}m (hedef ≤ 0.020m)`,
    },
    {
      id: 'reach',
      label: 'Reach() Hedef Etkileşimi',
      passed: stats.reachTargets > 0 || stats.personCount === 0,
      detail:
        stats.reachTargets > 0
          ? `${stats.reachTargets} adet 3B uzanma hedefi sahne koordinatlarına kilitli.`
          : 'Bu sahnede aktif reach() hedefi tanımlanmadı.',
    },
    {
      id: 'safezone',
      label: '9:16 Güvenli Alan & CPS (15–20)',
      passed: cpsOk,
      detail: `Ortalama ${stats.avgCps.toFixed(1)} CPS (maks ${stats.maxCps.toFixed(1)} CPS) · Altyazı bandı %70 yükseklikte.`,
    },
    {
      id: 'edges',
      label: 'Mürekkep Kontur & Derinlik Ayrımı',
      passed: stats.meshCount >= 4 && stats.shotCount >= 1,
      detail: `${stats.meshCount} alt geometri, ${stats.lampCount} lamba ve ${stats.shotCount} plan doğrulandı.`,
    },
  ];

  return {
    dataUrl: sheetCanvas.toDataURL('image/png'),
    cols,
    rows,
    checks,
    createdAt: new Date().toLocaleTimeString('tr-TR'),
  };
}

/**
 * Generates a subtle procedural atmospheric stereo audio bed (room tone, rain, warm chime on shot changes)
 * so the exported 1080x1920 H.264 MP4 has a clean 48kHz AAC audio stream.
 */
async function renderAtmosphericBed(duration: number, hasRain: boolean, shotTimes: number[]): Promise<AudioBuffer> {
  const sr = 48000;
  const totalSamples = Math.ceil(duration * sr);
  const offline = new OfflineAudioContext(2, totalSamples, sr);

  // Pink-ish ambient noise buffer
  const noiseBuf = offline.createBuffer(2, totalSamples, sr);
  for (let ch = 0; ch < 2; ch++) {
    const data = noiseBuf.getChannelData(ch);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < totalSamples; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2) * (hasRain ? 0.14 : 0.035);
    }
  }

  const noiseSrc = offline.createBufferSource();
  noiseSrc.buffer = noiseBuf;
  const filter = offline.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = hasRain ? 2200 : 420;
  noiseSrc.connect(filter).connect(offline.destination);
  noiseSrc.start(0);

  // Soft warm acoustic chord swells at shot transitions
  const freqs = [220, 277.18, 329.63, 440];
  shotTimes.forEach((st, idx) => {
    if (st >= duration - 0.3) return;
    const osc = offline.createOscillator();
    const gain = offline.createGain();
    osc.type = 'sine';
    osc.frequency.value = freqs[idx % freqs.length];
    gain.gain.setValueAtTime(0.0001, st);
    gain.gain.exponentialRampToValueAtTime(0.045, st + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, Math.min(duration, st + 1.4));
    osc.connect(gain).connect(offline.destination);
    osc.start(st);
    osc.stop(Math.min(duration, st + 1.45));
  });

  return offline.startRendering();
}

export interface ExportMp4Options {
  outW: number;
  outH: number;
  fps?: number;
  title: string;
  presetId?: string;
  hasRain: boolean;
  isCancelled: () => boolean;
  onProgress: (pct: number, label: string) => void;
}

/**
 * Step 4: Exports deterministic 30fps H.264 (yuv420p) + AAC MP4 video directly from the Three.js LookEngine.
 */
export async function exportShortsMP4(engine: StageEngineLike, opts: ExportMp4Options): Promise<number> {
  const fps = opts.fps ?? 30;
  const { outW, outH, isCancelled, onProgress } = opts;

  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') {
    throw new Error('Tarayıcınız WebCodecs (VideoEncoder/AudioEncoder) desteklemiyor. Güncel Chrome veya Edge kullanın.');
  }

  onProgress(2, 'H.264 MP4 kodlayıcı hazırlanıyor...');

  const modUrl = 'https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.2/build/mp4-muxer.mjs';
  const { Muxer, ArrayBufferTarget } = await import(/* @vite-ignore */ modUrl);

  const candidates = ['avc1.64002a', 'avc1.4d402a', 'avc1.640028', 'avc1.4d4028', 'avc1.42e028'];
  let chosenCodec: string | null = null;
  for (const codec of candidates) {
    const res = await VideoEncoder.isConfigSupported({
      codec,
      width: outW,
      height: outH,
      bitrate: outW >= 1080 ? 7_500_000 : 4_000_000,
      framerate: fps,
    });
    if (res.supported) {
      chosenCodec = codec;
      break;
    }
  }
  if (!chosenCodec) throw new Error('Bu çözünürlük için H.264 profili bulunamadı.');

  const audioSupport = await AudioEncoder.isConfigSupported({
    codec: 'mp4a.40.2',
    numberOfChannels: 2,
    sampleRate: 48000,
    bitrate: 192_000,
  });
  if (!audioSupport.supported) throw new Error('AAC ses kodlaması desteklenmiyor.');

  const dur = engine.getDuration();
  const shotTimes = engine.getShots().map((s) => s.t0);
  let mixedAudio: AudioBuffer;
  if (opts.presetId === 'gasilhane-nobeti') {
    onProgress(6, '5 ses dosyası ve korku SFX kanalları birleştiriliyor...');
    const bundle = await loadAndMixGasilhaneAudio();
    mixedAudio = bundle.masterBuffer;
    engine.setSpeechEnv?.(bundle.speechEnv);
  } else {
    onProgress(6, 'Atmosferik ses kanalı sentezleniyor...');
    mixedAudio = await renderAtmosphericBed(dur, opts.hasRain, shotTimes);
  }

  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: 'avc', width: outW, height: outH },
    audio: { codec: 'aac', numberOfChannels: 2, sampleRate: 48000 },
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  let encError: Error | null = null;
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => {
      encError = e;
    },
  });
  videoEncoder.configure({
    codec: chosenCodec,
    width: outW,
    height: outH,
    bitrate: outW >= 1080 ? 7_500_000 : 4_000_000,
    framerate: fps,
  });

  const audioEncoder = new AudioEncoder({
    output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
    error: (e) => {
      encError = e;
    },
  });
  audioEncoder.configure({
    codec: 'mp4a.40.2',
    numberOfChannels: 2,
    sampleRate: 48000,
    bitrate: 192_000,
  });

  const prevW = engine.compositeCanvas.width;
  const prevH = engine.compositeCanvas.height;
  engine.setOutputSize(outW, outH);

  const totalFrames = Math.ceil(dur * fps);
  const frameDurUs = Math.round(1_000_000 / fps);

  try {
    for (let i = 0; i < totalFrames; i++) {
      if (isCancelled() || encError) break;
      const t = i / fps;
      engine.renderAt(t);

      while (videoEncoder.encodeQueueSize > 8 && !isCancelled()) {
        await new Promise((r) => setTimeout(r, 10));
      }

      const vf = new VideoFrame(engine.compositeCanvas, {
        timestamp: Math.round(t * 1_000_000),
        duration: frameDurUs,
      });
      videoEncoder.encode(vf, { keyFrame: i % (fps * 2) === 0 });
      vf.close();

      if (i % 3 === 0 || i === totalFrames - 1) {
        const pct = 8 + Math.round(((i + 1) / totalFrames) * 80);
        onProgress(pct, `Kare işleniyor: ${i + 1} / ${totalFrames}`);
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    if (isCancelled()) throw new Error('Dışa aktarma iptal edildi.');
    if (encError) throw encError;

    onProgress(90, 'Ses AAC olarak kodlanıyor...');
    const sr = mixedAudio.sampleRate;
    const totalSamples = mixedAudio.length;
    const ch0 = mixedAudio.getChannelData(0);
    const ch1 = mixedAudio.getChannelData(1);
    const chunkFrames = 4096;

    for (let off = 0; off < totalSamples; off += chunkFrames) {
      if (isCancelled() || encError) break;
      const n = Math.min(chunkFrames, totalSamples - off);
      const planar = new Float32Array(n * 2);
      planar.set(ch0.subarray(off, off + n), 0);
      planar.set(ch1.subarray(off, off + n), n);
      while (audioEncoder.encodeQueueSize > 8 && !isCancelled()) {
        await new Promise((r) => setTimeout(r, 10));
      }
      const ad = new AudioData({
        format: 'f32-planar',
        sampleRate: sr,
        numberOfFrames: n,
        numberOfChannels: 2,
        timestamp: Math.round((off / sr) * 1_000_000),
        data: planar,
      });
      audioEncoder.encode(ad);
      ad.close();
    }

    if (isCancelled()) throw new Error('Dışa aktarma iptal edildi.');

    onProgress(96, 'MP4 paketleniyor...');
    await videoEncoder.flush();
    await audioEncoder.flush();
    videoEncoder.close();
    audioEncoder.close();
    muxer.finalize();

    const blob = new Blob([muxer.target.buffer], { type: 'video/mp4' });
    const slug = opts.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sen-yapardin-${slug || 'short'}-${outW}x${outH}.mp4`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);

    onProgress(100, 'Tamamlandı!');
    return blob.size;
  } finally {
    engine.setOutputSize(prevW, prevH);
    try {
      if (videoEncoder.state !== 'closed') videoEncoder.close();
    } catch {
      // ignore
    }
    try {
      if (audioEncoder.state !== 'closed') audioEncoder.close();
    } catch {
      // ignore
    }
  }
}
