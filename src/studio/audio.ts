import { BASE_DURATION, HARD_AUDIO_CUT_AT, MAX_VIDEO_DURATION, SFX_CUES } from './data';
import { clamp, mulberry32 } from './renderer';
import type { SfxType } from './types';

export async function normalizeAudioDuration(
  decoded: AudioBuffer,
  maxDuration: number = MAX_VIDEO_DURATION
): Promise<AudioBuffer> {
  if (decoded.duration <= maxDuration) {
    return decoded;
  }
  const sr = decoded.sampleRate;
  const ch = decoded.numberOfChannels;
  const targetLen = Math.max(1, Math.floor(maxDuration * sr));
  const rate = decoded.duration / maxDuration;
  const offline = new OfflineAudioContext(ch, targetLen, sr);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.playbackRate.value = rate;
  src.connect(offline.destination);
  src.start(0);
  return await offline.startRendering();
}

/**
 * Gently levels and transparently safeguards peaks of the decoded voiceover buffer
 * so whispered narration stays clearly audible while peaks never clip or pump (0% cızırtı).
 */
export function cleanAndLevelVoiceBuffer(src: AudioBuffer): AudioBuffer {
  const sr = src.sampleRate;
  const chCount = src.numberOfChannels;
  const len = src.length;
  const out = new AudioBuffer({ length: len, numberOfChannels: chCount, sampleRate: sr });

  // Measure overall voice RMS above silence gate
  let sqSum = 0;
  let activeCount = 0;
  const ch0 = src.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const a = Math.abs(ch0[i]);
    if (a > 0.015) {
      sqSum += a * a;
      activeCount++;
    }
  }
  const activeRms = activeCount > 0 ? Math.sqrt(sqSum / activeCount) : 0.08;
  // Bring quiet speech cleanly up to ~0.16 RMS (max 2.1x gentle boost) without brickwall pumping
  const targetGain = clamp(0.16 / Math.max(0.035, activeRms), 1.0, 1.95);

  for (let ch = 0; ch < chCount; ch++) {
    const inp = src.getChannelData(ch);
    const dst = out.getChannelData(ch);
    // Remove any sub-18Hz DC rumble cleanly
    let dcX1 = 0;
    let dcY1 = 0;
    const r = 0.996;
    for (let i = 0; i < len; i++) {
      const x = inp[i];
      const hp = x - dcX1 + r * dcY1;
      dcX1 = x;
      dcY1 = hp;

      const s = hp * targetGain;
      // Ultra-smooth soft-knee ceiling only above 0.72 so no sample ever hits digital clip
      const mag = Math.abs(s);
      if (mag <= 0.72) {
        dst[i] = s;
      } else {
        const excess = mag - 0.72;
        const limited = 0.72 + (0.18 * excess) / (excess + 0.18);
        dst[i] = s < 0 ? -limited : limited;
      }
    }
  }
  return out;
}

export function applyCreepyRadioVoiceEffect(
  src: AudioBuffer,
  ranges: Array<[number, number]>,
  ratio = 1
): AudioBuffer {
  const leveled = cleanAndLevelVoiceBuffer(src);
  if (!ranges || ranges.length === 0) return leveled;

  const sr = leveled.sampleRate;
  const chCount = leveled.numberOfChannels;
  const len = leveled.length;
  const out = new AudioBuffer({ length: len, numberOfChannels: chCount, sampleRate: sr });

  for (let ch = 0; ch < chCount; ch++) {
    const inp = leveled.getChannelData(ch);
    const dst = out.getChannelData(ch);
    dst.set(inp);

    for (let rIdx = 0; rIdx < ranges.length; rIdx++) {
      const [rawS, rawE] = ranges[rIdx];
      const s = clamp(Math.floor(rawS * ratio * sr), 0, len - 1);
      const e = clamp(Math.ceil(rawE * ratio * sr), s + 1, len);
      let lp1 = 0;
      let lp2 = 0;
      let hpPrevIn = 0;
      let hpPrevOut = 0;
      const fadeSamp = Math.min(Math.floor(sr * 0.045), Math.floor((e - s) * 0.25));
      for (let i = s; i < e; i++) {
        const localIdx = i - s;
        const tLoc = localIdx / sr;
        const x = inp[i];
        // Crisp 420Hz high-pass + 2.4kHz walkie-talkie speaker bandpass + subtle analog drive
        const hp = 0.905 * (hpPrevOut + x - hpPrevIn);
        hpPrevIn = x;
        hpPrevOut = hp;
        lp1 = lp1 * 0.56 + hp * 0.44;
        lp2 = lp2 * 0.62 + lp1 * 0.38;
        const driven = Math.tanh(lp2 * 2.25) * 0.72;
        const carrierHum = Math.sin(2 * Math.PI * 116 * tLoc) * 0.012;
        const wet = clamp(driven + carrierHum, -0.88, 0.88);
        let blend = 1.0;
        if (localIdx < fadeSamp) blend = localIdx / Math.max(1, fadeSamp);
        else if (e - 1 - i < fadeSamp) blend = (e - 1 - i) / Math.max(1, fadeSamp);
        dst[i] = x + (wet - x) * blend;
      }
    }
  }
  return out;
}

/**
 * Lowers vocal pitch by ~2.7 semitones (0.855x) WITHOUT changing spoken duration/timing,
 * then blends a cold subterranean rock-crack echo/reverb tail for the Episode 7 entity voice.
 */
export function applyEntityPitchReverbEffect(
  src: AudioBuffer,
  ranges: Array<[number, number]>,
  ratio = 1
): AudioBuffer {
  if (!ranges || ranges.length === 0) return src;

  const sr = src.sampleRate;
  const chCount = src.numberOfChannels;
  const len = src.length;
  const out = new AudioBuffer({ length: len, numberOfChannels: chCount, sampleRate: sr });

  // Time-preserving dual-grain crossfaded pitch shifter (-2.1 semitones => 0.885x frequency)
  const pitchFactor = 0.885;
  const grainLen = Math.floor(sr * 0.068); // 68ms Hann window grain
  const halfGrain = grainLen * 0.5;
  const taps: Array<[number, number]> = [
    [Math.floor(sr * 0.062), 0.34],
    [Math.floor(sr * 0.138), 0.26],
    [Math.floor(sr * 0.235), 0.18],
    [Math.floor(sr * 0.355), 0.11],
    [Math.floor(sr * 0.485), 0.06],
  ];

  for (let ch = 0; ch < chCount; ch++) {
    const inp = src.getChannelData(ch);
    const dst = out.getChannelData(ch);
    dst.set(inp);

    for (let rIdx = 0; rIdx < ranges.length; rIdx++) {
      const [rawS, rawE] = ranges[rIdx];
      const s = clamp(Math.floor(rawS * ratio * sr), 0, len - 1);
      const e = clamp(Math.ceil(rawE * ratio * sr), s + 1, len);
      const tailExtend = Math.min(len, e + Math.floor(sr * 0.55));
      const span = e - s;
      const pitched = new Float32Array(tailExtend - s);

      const fadeSamp = Math.min(Math.floor(sr * 0.06), Math.floor(span * 0.2));
      for (let k = 0; k < span; k++) {
        const g1Idx = Math.floor(k / grainLen);
        const g1Local = k - g1Idx * grainLen;
        const read1 = s + g1Idx * grainLen + g1Local * pitchFactor;
        const w1 = 0.5 * (1 - Math.cos((2 * Math.PI * g1Local) / grainLen));

        const kShift = k + halfGrain;
        const g2Idx = Math.floor(kShift / grainLen);
        const g2Local = kShift - g2Idx * grainLen;
        const read2 = s + (g2Idx * grainLen - halfGrain) + g2Local * pitchFactor;
        const w2 = 0.5 * (1 - Math.cos((2 * Math.PI * g2Local) / grainLen));

        const sampleAt = (pos: number): number => {
          const p = clamp(pos, 0, len - 1.001);
          const i0 = Math.floor(p);
          const f = p - i0;
          return inp[i0] * (1 - f) + inp[i0 + 1] * f;
        };

        const pVal = sampleAt(read1) * w1 + sampleAt(read2) * w2;
        const subPos = clamp(s + g1Idx * grainLen + g1Local * 0.5, 0, len - 1.001);
        const s0 = Math.floor(subPos);
        const sf = subPos - s0;
        const subVal = (inp[s0] * (1 - sf) + inp[s0 + 1] * sf) * w1 * 0.06;
        pitched[k] = pVal * 0.96 + subVal;
      }

      // Muffled stone-barrier filtering + Cave/Hall reverb slightly softer (~0.78x) than narrator
      let revLp = 0;
      let bodyLp = 0;
      for (let k = 0; k < pitched.length; k++) {
        const dry = pitched[k];
        bodyLp = bodyLp * 0.86 + dry * 0.14;

        let echoSum = 0;
        for (const [dSamp, dGain] of taps) {
          if (k >= dSamp) echoSum += pitched[k - dSamp] * dGain;
        }
        revLp = revLp * 0.66 + echoSum * 0.34;

        const wet = clamp((dry * 0.58 + bodyLp * 0.22 + revLp * 0.58) * 0.78, -0.85, 0.85);
        const absIdx = s + k;
        if (k < span) {
          let blend = 1.0;
          if (k < fadeSamp) blend = k / Math.max(1, fadeSamp);
          else if (span - 1 - k < fadeSamp) blend = (span - 1 - k) / Math.max(1, fadeSamp);
          dst[absIdx] = inp[absIdx] + (wet - inp[absIdx]) * blend;
        } else {
          const tailFade = 1 - (k - span) / Math.max(1, pitched.length - span);
          dst[absIdx] = clamp(inp[absIdx] + revLp * 0.48 * tailFade, -0.85, 0.85);
        }
      }
    }
  }
  return out;
}

export function buildSpeechEnvelope(audioBuffer: AudioBuffer): Float32Array {
  const sr = audioBuffer.sampleRate;
  const ch0 = audioBuffer.getChannelData(0);
  const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : ch0;
  const step = Math.max(1, Math.floor(sr * 0.01));
  const bins = Math.ceil(ch0.length / step);
  const rmsArr = new Float32Array(bins);
  let maxRms = 0.0001;

  for (let i = 0; i < bins; i++) {
    let sum = 0;
    const start = i * step;
    const end = Math.min(ch0.length, start + step);
    for (let j = start; j < end; j++) {
      const v = 0.5 * (ch0[j] + ch1[j]);
      sum += v * v;
    }
    const r = Math.sqrt(sum / Math.max(1, end - start));
    rmsArr[i] = r;
    if (r > maxRms) maxRms = r;
  }

  const sorted = Array.from(rmsArr).sort((a, b) => a - b);
  const p10 = sorted[Math.floor(sorted.length * 0.1)] || 0;
  const p95 = sorted[Math.floor(sorted.length * 0.95)] || maxRms;
  const thresh = Math.max(p95 * 0.04, p10 * 2.0);
  const env = new Float32Array(bins);

  for (let i = 0; i < bins; i++) {
    env[i] = rmsArr[i] > thresh ? clamp((rmsArr[i] - thresh) / Math.max(0.001, p95 - thresh), 0, 1) : 0;
  }

  let silentRun = 0;
  for (let i = 0; i < bins; i++) {
    if (env[i] === 0) {
      silentRun++;
    } else {
      if (silentRun > 0 && silentRun < 12 && i - silentRun > 0) {
        const fillVal = (env[i - silentRun - 1] + env[i]) * 0.35;
        for (let k = i - silentRun; k < i; k++) env[k] = fillVal;
      }
      silentRun = 0;
    }
  }

  return env;
}

/**
 * Episode 9 Signature Hollywood Action + Tension + Horror Hybrid Score:
 * - Distinct D-Phrygian / C#-Diminished dark orchestral brass & detuned bowed strings (NOT pure sine drones!)
 * - Driving 136 BPM hybrid action percussion (deep taiko sub-kicks, tight action rim/anvil hits)
 * - Eerie haunted celesta / music-box tension motif + terrifying low trailer brass "BRAAM" hits
 * - Stereo multi-tap cathedral/cavern hall reverb pass for genuine cinema score depth
 * - Exact silence cut at 95.90–98.60s ("Kimsin sen? Bu anahtar ne?") leaving heartbeat alone
 * - Clean drop to pulsing dark sub-bass bed at 150.25s ("Sıra sende")
 * - Knife-sharp absolute 0.0 silence at HARD_AUDIO_CUT_AT (165.12s)
 */
export function createMusicBuffer(
  ctxLike: BaseAudioContext,
  dur: number,
  speechEnv: Float32Array | null
): AudioBuffer {
  const sr = ctxLike.sampleRate;
  const len = Math.max(1, Math.ceil(dur * sr));
  const buf = ctxLike.createBuffer(2, len, sr);
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);
  const ratio = dur / BASE_DURATION;
  const hardCut = HARD_AUDIO_CUT_AT * ratio;

  // Helper: band-limited rich bowed brass/string waveform (harmonics 1..6) for genuine orchestral warmth
  const orchWave = (phase: number, brightness: number): number => {
    const w = 2 * Math.PI * phase;
    return (
      Math.sin(w) * 0.56 +
      Math.sin(w * 2) * (0.26 * brightness) +
      Math.sin(w * 3) * (0.14 * brightness * brightness) +
      Math.sin(w * 4) * (0.075 * brightness * brightness) +
      Math.sin(w * 5) * (0.036 * brightness * brightness)
    );
  };

  // 1) Continuous Detuned Dark Symphonic String Ensemble + Brass Swells (D Phrygian / Eb Minor)
  let phRootL = 0,
    phRootR = 0,
    phFifthL = 0,
    phFifthR = 0,
    phM2L = 0,
    phM2R = 0,
    phHighL = 0,
    phHighR = 0;

  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const bt = t / ratio;
    if (t >= hardCut || (bt >= 95.9 && bt <= 98.6)) {
      L[i] = 0;
      R[i] = 0;
      continue;
    }

    // D Phrygian dark trailer harmonic map (distinct key, rhythm & timbre vs Ep 1-8)
    let root = 36.71; // D1
    let fifth = 55.0; // A1
    let tension = 77.78; // Eb2 (Phrygian b2)
    let upper = 110.0; // A2

    if (bt < 7.68) {
      // Opening Shock Hook: D1 + ominous Eb2 b2 + Ab2 tritone
      root = 36.71;
      fifth = 51.91;
      tension = 77.78;
      upper = 103.83;
    } else if (bt < 36.95) {
      // Steep Ramp Climb: urgent driving D1 -> F2 -> A2 action pulse
      root = 36.71;
      fifth = 55.0;
      tension = 87.31;
      upper = 116.54; // Bb2
    } else if (bt < 62.6) {
      // Shadow Combat & Chain Snap: intense E1 -> Bb2 -> C#3 diminished combat surge
      root = 41.2;
      fifth = 58.27;
      tension = 103.83;
      upper = 138.59;
    } else if (bt < 95.9) {
      // Winch Hall & Pocket Evidence: cold C1 -> Db2 -> Gb2 suspense
      root = 32.7;
      fifth = 49.0;
      tension = 69.3;
      upper = 92.5;
    } else if (bt < 125.9) {
      // Tragic Avcı Confession: D1 -> F2 -> C3 emotional minor tension -> climbs at 119.5s
      root = bt >= 119.5 ? 41.2 : 36.71;
      fifth = bt >= 119.5 ? 61.74 : 55.0;
      tension = bt >= 119.5 ? 92.5 : 87.31;
      upper = bt >= 119.5 ? 123.47 : 130.81;
    } else if (bt < 150.25) {
      // Pit Swarm Climax: relentless G1 -> Ab2 -> D3 horror sprint
      root = 49.0;
      fifth = 69.3;
      tension = 103.83;
      upper = 146.83;
    } else {
      // 150.25s+: Clean sub-bass heartbeat pulse bed ONLY for crystal-clear A/B choice voiceover
      root = 36.71;
      fifth = 55.0;
      tension = 73.42;
      upper = 110.0;
    }

    const isChoiceBass = bt >= 150.25;
    const isAction = (bt >= 11.0 && bt < 62.6) || (bt >= 125.9 && bt < 150.25);

    phRootL = (phRootL + root / sr) % 1;
    phRootR = (phRootR + (root * 1.003) / sr) % 1;
    phFifthL = (phFifthL + fifth / sr) % 1;
    phFifthR = (phFifthR + (fifth * 0.997) / sr) % 1;

    if (isChoiceBass) {
      const throb = 0.72 + 0.28 * Math.sin(2 * Math.PI * 1.52 * t);
      const bL = (orchWave(phRootL, 0.28) * 0.34 + Math.sin(2 * Math.PI * phFifthL) * 0.14) * throb;
      const bR = (orchWave(phRootR, 0.28) * 0.34 + Math.sin(2 * Math.PI * phFifthR) * 0.14) * throb;
      L[i] = bL;
      R[i] = bR;
      continue;
    }

    const vib = Math.sin(2 * Math.PI * 3.4 * t) * 0.0045;
    phM2L = (phM2L + (tension * (1 + vib)) / sr) % 1;
    phM2R = (phM2R + (tension * (1.004 - vib)) / sr) % 1;
    phHighL = (phHighL + (upper * (1 - vib * 0.7)) / sr) % 1;
    phHighR = (phHighR + (upper * (0.996 + vib * 0.7)) / sr) % 1;

    const swell = 0.68 + 0.32 * Math.sin(2 * Math.PI * (isAction ? 0.45 : 0.22) * t);
    const bright = isAction ? 0.78 : 0.46;

    const subBedL = orchWave(phRootL, 0.42) * 0.24 + orchWave(phFifthL, 0.35) * 0.14;
    const subBedR = orchWave(phRootR, 0.42) * 0.24 + orchWave(phFifthR, 0.35) * 0.14;

    const ensL =
      (orchWave(phM2L, bright) * 0.15 + orchWave(phHighL, bright * 0.9) * 0.1) * swell;
    const ensR =
      (orchWave(phM2R, bright) * 0.15 + orchWave(phHighR, bright * 0.9) * 0.1) * swell;

    // Bowed horror sul-ponticello tremolo shimmer during peaks
    const isHorrorPeak =
      bt < 7.68 || (bt >= 36.9 && bt < 56.1) || (bt >= 87.9 && bt < 95.8) || (bt >= 125.9 && bt < 150.15);
    const trem = (0.45 + 0.55 * Math.sin(2 * Math.PI * 7.8 * t)) * (isHorrorPeak ? 1.0 : 0.25);
    const eerieShimmer =
      (Math.sin(2 * Math.PI * (upper * 3.0) * t) * 0.015 +
        Math.sin(2 * Math.PI * (upper * 3.18) * t) * 0.012) *
      trem;

    L[i] = subBedL + ensL + eerieShimmer;
    R[i] = subBedR + ensR - eerieShimmer * 0.9;
  }

  // 2) Trailer Brass "BRAAM" Impact Swells on Critical Horror & Action Turns
  const braamCues: Array<[number, number, number]> = [
    [0.02, 49.0, 0.38],
    [11.0, 36.71, 0.34],
    [35.28, 36.71, 0.44],
    [40.0, 41.2, 0.42],
    [50.1, 41.2, 0.45],
    [87.95, 32.7, 0.34],
    [125.95, 49.0, 0.44],
    [138.85, 43.65, 0.4],
  ];
  for (const [btHit, freq, gAmt] of braamCues) {
    const startSec = btHit * ratio;
    const s0 = Math.floor(startSec * sr);
    const bLen = Math.floor(2.6 * sr);
    let ph1 = 0,
      ph2 = 0;
    for (let k = 0; k < bLen && s0 + k < len; k++) {
      const st = (s0 + k) / sr;
      if (st >= hardCut) break;
      const sbt = st / ratio;
      if (sbt >= 95.9 && sbt <= 98.6) break;
      const lt = k / sr;
      ph1 = (ph1 + freq / sr) % 1;
      ph2 = (ph2 + (freq * 1.006) / sr) % 1;
      const env = Math.min(1, lt / 0.045) * Math.exp(-lt * 1.45);
      const bright = clamp(0.95 - lt * 0.28, 0.25, 0.95);
      const hornL = (orchWave(ph1, bright) * 0.65 + orchWave(ph2, bright) * 0.45) * gAmt * env;
      const hornR = (orchWave(ph2, bright) * 0.65 + orchWave(ph1, bright) * 0.45) * gAmt * env;
      L[s0 + k] += hornL;
      R[s0 + k] += hornR;
    }
  }

  // 3) Driving 136 BPM Aggressive Spiccato Action String Ostinato (D3 - Eb3 - F3 - A3 - Bb3 - Ab3)
  const spiccatoNotes = [146.83, 146.83, 155.56, 174.61, 146.83, 207.65, 196.0, 155.56];
  let ostT = 0;
  let ostIdx = 0;
  while (ostT < Math.min(dur, hardCut)) {
    const bt0 = ostT / ratio;
    const stepDur =
      bt0 >= 125.9 && bt0 < 150.25
        ? 0.195
        : bt0 >= 36.95 && bt0 < 62.6
          ? 0.21
          : bt0 >= 11.0 && bt0 < 36.95
            ? 0.225
            : 0.36;
    const isSilentOst =
      (bt0 >= 7.68 && bt0 <= 8.42) ||
      (bt0 >= 66.0 && bt0 <= 87.8) ||
      (bt0 >= 95.85 && bt0 <= 98.7) ||
      bt0 >= 150.2;

    if (!isSilentOst) {
      const pitchShift = bt0 >= 125.9 ? 1.189 : bt0 >= 36.95 && bt0 < 62.6 ? 1.122 : 1.0;
      const freq = spiccatoNotes[ostIdx % spiccatoNotes.length] * pitchShift;
      const s0 = Math.floor(ostT * sr);
      const nLen = Math.floor(stepDur * 0.9 * sr);
      const isAcc = ostIdx % 4 === 0 || ostIdx % 4 === 2;
      const gain =
        (bt0 >= 36.95 && bt0 < 62.6) || (bt0 >= 125.9 && bt0 < 150.25)
          ? isAcc
            ? 0.21
            : 0.13
          : bt0 >= 98.7 && bt0 < 125.9
            ? isAcc
              ? 0.1
              : 0.055
            : isAcc
              ? 0.16
              : 0.095;
      const pan = ostIdx % 2 === 0 ? 0.84 : 1.16;
      let ph = 0;
      for (let i = 0; i < nLen && s0 + i < len; i++) {
        const st = (s0 + i) / sr;
        if (st >= hardCut) break;
        const sbt = st / ratio;
        if (sbt >= 95.9 && sbt <= 98.6) break;
        const lt = i / sr;
        ph = (ph + freq / sr) % 1;
        const env =
          Math.exp(-lt * 11.8) * Math.min(1, lt * 160) * Math.min(1, (nLen - i) / Math.max(1, sr * 0.012));
        const bow = orchWave(ph, 0.88) * gain * env;
        L[s0 + i] += bow * pan;
        R[s0 + i] += bow * (2.0 - pan);
      }
    }
    ostT += stepDur;
    ostIdx++;
  }

  // 4) Hybrid Action Trailer Drums: Deep Taiko Sub-Kicks + Tight Action Snare/Anvil Ticks
  let beatT = 0;
  let beatIdx = 0;
  while (beatT < Math.min(dur, hardCut)) {
    const bt0 = beatT / ratio;
    const inQuiet = (bt0 >= 7.68 && bt0 <= 8.42) || (bt0 >= 95.85 && bt0 <= 98.65);
    const stepDur =
      bt0 >= 150.25
        ? 0.62
        : bt0 >= 125.9 && bt0 < 150.25
          ? 0.39
          : bt0 >= 36.95 && bt0 < 62.6
            ? 0.42
            : bt0 >= 11.0 && bt0 < 36.95
              ? 0.45
              : 0.72;

    if (!inQuiet) {
      const s0 = Math.floor(beatT * sr);
      const pLen = Math.floor(0.54 * sr);
      const isStrong = beatIdx % 2 === 0;
      const isAction = (bt0 >= 11.0 && bt0 < 62.6) || (bt0 >= 125.9 && bt0 < 150.25);
      const isChoice = bt0 >= 150.25;
      const baseAcc = isChoice ? (isStrong ? 0.28 : 0.14) : isAction ? (isStrong ? 0.34 : 0.2) : isStrong ? 0.22 : 0.12;

      for (let i = 0; i < pLen && s0 + i < len; i++) {
        const st = (s0 + i) / sr;
        if (st >= hardCut) break;
        const sbt = st / ratio;
        if (sbt >= 95.9 && sbt <= 98.6) break;
        const lt = i / sr;
        const tailWin = Math.sin(Math.PI * Math.min(1, lt / 0.54));
        const env = Math.exp(-lt * (isChoice ? 7.8 : 9.2)) * Math.min(1, lt * 180) * Math.pow(tailWin, 0.3);
        // Punchy action taiko kick
        const taiko =
          (Math.sin(2 * Math.PI * (64 - Math.min(0.11, lt) * 210) * lt) * 0.88 +
            Math.sin(2 * Math.PI * 124 * lt) * 0.28) *
          baseAcc;
        // Tight metallic action anvil/rim snap on alternating beats
        const anvil =
          isAction && !isStrong
            ? (Math.sin(2 * Math.PI * 520 * lt) * 0.2 +
                Math.sin(2 * Math.PI * 910 * lt) * 0.12 +
                Math.sin(2 * Math.PI * 1420 * lt) * 0.06) *
              Math.exp(-lt * 32) *
              baseAcc
            : 0;
        L[s0 + i] += taiko * env + anvil * 0.92;
        R[s0 + i] += taiko * env + anvil * 1.08;
      }
    }
    beatT += stepDur;
    beatIdx++;
  }

  // 5) Eerie Horror Music-Box / Detuned Glass Celesta Motif during Mystery & Confession
  const horrorChimes = [587.33, 622.25, 440.0, 415.3, 587.33, 523.25, 698.46, 622.25];
  const noteStep = 1.68;
  const totalNotes = Math.ceil(Math.min(dur, hardCut) / noteStep);
  for (let n = 0; n < totalNotes; n++) {
    const t0 = n * noteStep;
    const bt0 = t0 / ratio;
    if ((bt0 >= 95.4 && bt0 <= 98.7) || (bt0 >= 7.6 && bt0 <= 8.5) || bt0 >= 150.15) continue;
    const freq = horrorChimes[n % horrorChimes.length];
    const s0 = Math.floor(t0 * sr);
    const nLen = Math.floor(1.55 * sr);
    const stereo = n % 2 === 0 ? 0.82 : 1.18;
    const gain = bt0 >= 62.6 && bt0 < 95.8 ? 0.135 : bt0 >= 98.7 && bt0 < 125.9 ? 0.115 : 0.075;
    for (let i = 0; i < nLen && s0 + i < len; i++) {
      const st = (s0 + i) / sr;
      if (st >= hardCut) break;
      const sbt = st / ratio;
      if (sbt >= 95.9 && sbt <= 98.6) break;
      const lt = i / sr;
      const prog = i / nLen;
      const tailZero = prog > 0.82 ? (1 - prog) / 0.18 : 1;
      const env = Math.exp(-lt * 2.8) * Math.min(1, lt * 140) * tailZero;
      const tone =
        Math.sin(2 * Math.PI * freq * lt) * gain +
        Math.sin(2 * Math.PI * (freq * 2.003) * lt) * (gain * 0.28) * Math.exp(-lt * 4.5);
      L[s0 + i] += tone * env * stereo;
      R[s0 + i] += tone * env * (2.0 - stereo);
    }
  }

  // 6) Cinema Cavern / Concert Hall Stereo Reverb Tail + Dynamic Vocal Ducking + Exact Cuts
  const tap1 = Math.floor(sr * 0.044);
  const tap2 = Math.floor(sr * 0.092);
  const tap3 = Math.floor(sr * 0.158);
  const tap4 = Math.floor(sr * 0.235);
  const wetL = new Float32Array(len);
  const wetR = new Float32Array(len);
  let revLpL = 0;
  let revLpR = 0;
  for (let i = 0; i < len; i++) {
    const dryL = L[i];
    const dryR = R[i];
    const eL =
      (i >= tap1 ? R[i - tap1] * 0.26 : 0) +
      (i >= tap2 ? L[i - tap2] * 0.2 : 0) +
      (i >= tap3 ? R[i - tap3] * 0.14 : 0) +
      (i >= tap4 ? L[i - tap4] * 0.09 : 0);
    const eR =
      (i >= tap1 ? L[i - tap1] * 0.26 : 0) +
      (i >= tap2 ? R[i - tap2] * 0.2 : 0) +
      (i >= tap3 ? L[i - tap3] * 0.14 : 0) +
      (i >= tap4 ? R[i - tap4] * 0.09 : 0);
    revLpL = revLpL * 0.72 + eL * 0.28;
    revLpR = revLpR * 0.72 + eR * 0.28;
    wetL[i] = dryL * 0.86 + revLpL * 0.42;
    wetR[i] = dryR * 0.86 + revLpR * 0.42;
  }

  let duckSmooth = 0.48;
  const smoothAlpha = 1 / Math.max(1, sr * 0.065);
  for (let i = 0; i < len; i++) {
    const sec = i / sr;
    if (sec >= hardCut) {
      L[i] = 0;
      R[i] = 0;
      continue;
    }
    const bsec = sec / ratio;
    if (bsec >= 95.9 && bsec <= 98.6) {
      L[i] = 0;
      R[i] = 0;
      continue;
    }

    let dropWindow = 1.0;
    if (bsec > 95.84 && bsec < 95.9) dropWindow = clamp((95.9 - bsec) / 0.06, 0, 1);
    else if (bsec > 98.6 && bsec < 98.75) dropWindow = clamp((bsec - 98.6) / 0.15, 0, 1);
    else if (bsec >= 7.68 && bsec <= 8.42) dropWindow = 0.22;

    let tension = 1.05;
    if (bsec < 7.68) tension = 1.18;
    else if (bsec < 36.95) tension = 1.16;
    else if (bsec < 62.6) tension = 1.28;
    else if (bsec < 95.9) tension = 1.06;
    else if (bsec < 125.9) tension = 1.12;
    else if (bsec < 150.25) tension = 1.32;
    else tension = 0.94;

    let speechLvl = 0.35;
    if (speechEnv && speechEnv.length > 0) {
      const idx = clamp(Math.floor(sec * 100), 0, speechEnv.length - 1);
      speechLvl = speechEnv[idx];
    }

    const targetDuck = lerpSample(0.92, 0.5, clamp(speechLvl * 1.55, 0, 1));
    duckSmooth += (targetDuck - duckSmooth) * smoothAlpha;

    const cutWin = Math.min(1, Math.max(0, hardCut - sec) / 0.005);
    const edgeFade = Math.min(1, sec / 0.03) * cutWin * dropWindow;
    const finalGain = duckSmooth * tension * 1.02 * edgeFade;

    L[i] = clamp(wetL[i] * finalGain, -0.88, 0.88);
    R[i] = clamp(wetR[i] * finalGain, -0.88, 0.88);
  }
  return buf;
}

function lerpSample(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Generates clean acoustic/cinema SFX samples:
 * - Multi-formant realistic Kangal dog barks & menacing low growls
 * - Solid deep timber cabin door knocks
 * - Zero high-frequency white-noise static or comical synth artifacts
 */
export function createSfxSample(ctxLike: BaseAudioContext, type: SfxType): AudioBuffer {
  const sr = ctxLike.sampleRate;
  const dur =
    type === 'wind' || type === 'crack_wind'
      ? 2.8
      : type === 'whisper'
        ? 1.9
        : type === 'fire' || type === 'kangal_frantic'
          ? 2.15
          : type === 'sub_drone'
            ? 2.4
            : type === 'string_screech' || type === 'horror_chime'
              ? 1.75
              : type === 'dog_bark'
                ? 0.65
                : type === 'tension_riser' || type === 'hatch_scrape'
                  ? 1.85
                  : type === 'lock_turn' || type === 'hatch_slam'
                    ? 1.45
                    : type === 'sting' || type === 'shadow_boom' || type === 'table_drag'
                      ? 1.35
                      : type === 'door_slam' || type === 'radio_static' || type === 'wood_creak'
                        ? 1.15
                        : type === 'rewind_horror'
                          ? 0.48
                          : type === 'heavy_breath' ||
                              type === 'ice_creak' ||
                              type === 'heavy_steps' ||
                              type === 'glass_break' ||
                              type === 'pulse_throb' ||
                              type === 'avci_gasp'
                            ? 0.95
        : type === 'stone_steps' || type === 'stone_step' || type === 'dog_growl' || type === 'water_drip' || type === 'chain_clink' || type === 'ice_crackle'
          ? 0.88
          : type === 'snow_land' || type === 'snow_dig' || type === 'padlock_break' || type === 'wood_snap' || type === 'cloth_paper'
            ? 0.78
            : type === 'rock_collapse' || type === 'rubble_shift' || type === 'claw_scrape' || type === 'abyss_fall'
              ? 1.48
              : type === 'metal_clang' || type === 'chain_rattle'
                ? 1.32
                : type === 'chain_whip' || type === 'sub_hit'
                  ? 1.02
                  : type === 'metal_knock' ||
                      type === 'door_latch' ||
                      type === 'lamp_ignite' ||
                      type === 'match_fire'
                    ? 0.72
                    : type === 'heartbeat' || type === 'bolt_slide' || type === 'bush_rustle' || type === 'key_clink' || type === 'whoosh'
                      ? 0.68
                      : type === 'knock'
                        ? 0.64
                        : type === 'radio_click' ||
                            type === 'clock_tick' ||
                            type === 'axe_grab' ||
                            type === 'lock_click' ||
                            type === 'flashlight_click'
                          ? 0.34
                          : 0.4;
  const len = Math.max(1, Math.floor(dur * sr));
  const buf = ctxLike.createBuffer(2, len, sr);
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);

  if (type === 'dog_bark' || type === 'kangal_frantic') {
    // Realistic multi-formant Anatolian Kangal dog barks + low tense throat growl + winter valley echo
    const dogs: Array<{
      barks: Array<[number, number, number]>; // [startSec, durSec, pitchHz]
      pan: number;
      growlStart?: number;
      growlEnd?: number;
    }> =
      type === 'dog_bark'
        ? [
            {
              barks: [
                [0.02, 0.165, 132],
                [0.26, 0.175, 124],
              ],
              pan: 0.48,
            },
          ]
        : [
            // Dominant heavy male Kangal barking fiercely from left-center outside
            {
              barks: [
                [0.03, 0.16, 126],
                [0.27, 0.17, 118],
                [0.72, 0.165, 129],
                [0.98, 0.18, 120],
                [1.46, 0.175, 123],
                [1.72, 0.185, 115],
              ],
              pan: 0.38,
              growlStart: 0.46,
              growlEnd: 0.71,
            },
            // Second Kangal overlapping urgently from right flank
            {
              barks: [
                [0.16, 0.145, 162],
                [0.44, 0.15, 154],
                [0.86, 0.155, 166],
                [1.18, 0.15, 158],
                [1.62, 0.16, 160],
              ],
              pan: 0.64,
              growlStart: 1.34,
              growlEnd: 1.58,
            },
          ];

    const monoDry = new Float32Array(len);
    const monoPan = new Float32Array(len);

    for (let dIdx = 0; dIdx < dogs.length; dIdx++) {
      const dog = dogs[dIdx];
      // Synthesize each distinct bark burst via harmonic glottal train -> dual vocal-tract formants (F1/F2)
      for (const [bStart, bDur, pitchHz] of dog.barks) {
        const s0 = Math.floor(bStart * sr);
        const sLen = Math.floor(bDur * sr);
        let phase = 0;
        let f1_b1 = 0,
          f1_b2 = 0;
        let f2_b1 = 0,
          f2_b2 = 0;
        let f3_b1 = 0,
          f3_b2 = 0;

        for (let k = 0; k < sLen && s0 + k < len; k++) {
          const lt = k / sr;
          const u = lt / bDur;
          // Natural canine pitch rise-and-drop contour: "ha-OUW!"
          const f0 = pitchHz * (0.94 + 0.42 * Math.sin(Math.PI * Math.pow(u, 0.62)) - 0.16 * u);
          phase = (phase + f0 / sr) % 1;

          // Band-limited natural glottal chord impulse (warm harmonics 1..8, zero static)
          let glot = 0;
          for (let h = 1; h <= 8; h++) {
            glot += (Math.sin(2 * Math.PI * h * phase) / Math.pow(h, 0.85)) * Math.exp(-h * 0.14);
          }

          // F1 chest/throat resonance (~440 -> 580 -> 370 Hz)
          const f1 = 440 + 150 * Math.sin(Math.PI * u) - 85 * u;
          const k1 = 2 * Math.sin((Math.PI * f1) / sr);
          f1_b1 += k1 * (glot - f1_b2 - 0.34 * f1_b1);
          f1_b2 += k1 * f1_b1;

          // F2 open jaw cavity (~980 -> 1320 -> 820 Hz)
          const f2 = 980 + 340 * Math.sin(Math.PI * u) - 180 * u;
          const k2 = 2 * Math.sin((Math.PI * f2) / sr);
          f2_b1 += k2 * (glot - f2_b2 - 0.38 * f2_b1);
          f2_b2 += k2 * f2_b1;

          // F3 nasal bite (~1950 Hz damped softly)
          const k3 = 2 * Math.sin((Math.PI * 1920) / sr);
          f3_b1 += k3 * (glot - f3_b2 - 0.45 * f3_b1);
          f3_b2 += k3 * f3_b1;

          const barkEnv =
            Math.min(1, lt / 0.016) *
            Math.exp(-Math.max(0, lt - 0.032) * 14.5) *
            (1 - Math.pow(u, 4));
          const voice = (f1_b2 * 0.58 + f2_b2 * 0.34 + f3_b2 * 0.11 + glot * 0.08) * barkEnv * 0.46;

          monoDry[s0 + k] += voice;
          monoPan[s0 + k] += voice * (dog.pan - 0.5) * 1.4;
        }
      }

      // Low menacing canine chest snarl between barks
      if (dog.growlStart !== undefined && dog.growlEnd !== undefined) {
        const gs = Math.floor(dog.growlStart * sr);
        const ge = Math.min(len, Math.floor(dog.growlEnd * sr));
        let gPhase = 0;
        let gf1 = 0,
          gf2 = 0;
        for (let k = gs; k < ge; k++) {
          const u = (k - gs) / Math.max(1, ge - gs);
          const rumble = 68 + Math.sin(u * 19) * 5;
          gPhase = (gPhase + rumble / sr) % 1;
          const pulse =
            Math.sin(2 * Math.PI * gPhase) * 0.6 +
            Math.sin(2 * Math.PI * 2 * gPhase) * 0.35 +
            Math.sin(2 * Math.PI * 3 * gPhase) * 0.2;
          const kF = 2 * Math.sin((Math.PI * 260) / sr);
          gf1 += kF * (pulse - gf2 - 0.42 * gf1);
          gf2 += kF * gf1;
          const gEnv = Math.sin(Math.PI * u) * (0.72 + 0.28 * Math.sin(u * 42));
          monoDry[k] += gf2 * gEnv * 0.22;
        }
      }
    }

    // Add soft snow-muffled valley echoes (95ms & 205ms, smoothly low-passed)
    const d1 = Math.floor(sr * 0.095);
    const d2 = Math.floor(sr * 0.205);
    let eLpL = 0,
      eLpR = 0;
    for (let i = 0; i < len; i++) {
      const e1 = i >= d1 ? monoDry[i - d1] * 0.26 : 0;
      const e2 = i >= d2 ? monoDry[i - d2] * 0.12 : 0;
      eLpL = eLpL * 0.8 + (e1 + e2) * 0.2;
      eLpR = eLpR * 0.8 + (e1 * 0.9 + e2 * 1.1) * 0.2;

      const dry = monoDry[i];
      const off = monoPan[i];
      const edge = Math.min(1, i / (sr * 0.006)) * Math.min(1, (len - 1 - i) / (sr * 0.035));
      L[i] = clamp((dry - off * 0.5 + eLpL) * edge * 0.92, -0.88, 0.88);
      R[i] = clamp((dry + off * 0.5 + eLpR) * edge * 0.92, -0.88, 0.88);
    }
    return buf;
  }

  // Smooth multi-pole ultra-warm low-pass generator for non-bark cues (ZERO high-freq hiss/cızırtı)
  const rnd = mulberry32(type.charCodeAt(0) * 997 + type.length * 131);
  let lp1 = 0,
    lp2 = 0,
    lp3 = 0,
    lp4 = 0;
  let b1 = 0,
    b2 = 0;

  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const edgeWin = Math.min(1, t / 0.008) * Math.min(1, Math.max(0, dur - t) / 0.03);
    let vL = 0;
    let vR = 0;

    // 4-pole ultra-smooth air (< 260 Hz, 100% free of crackling hiss)
    const rawN = rnd() * 2 - 1;
    lp1 = lp1 * 0.94 + rawN * 0.06;
    lp2 = lp2 * 0.94 + lp1 * 0.06;
    lp3 = lp3 * 0.94 + lp2 * 0.06;
    lp4 = lp4 * 0.94 + lp3 * 0.06;

    if (type === 'wind') {
      // Distant smooth alpine pine howl (soft whistling resonance at 140Hz & 220Hz, zero microphone fizz)
      const env = Math.sin(Math.PI * (t / dur));
      const f = 148 + Math.sin(t * 1.4) * 32;
      const k = 2 * Math.sin((Math.PI * f) / sr);
      b1 += k * (lp4 * 1.2 - b2 - 0.38 * b1);
      b2 += k * b1;
      const howl = (b2 * 0.55 + lp4 * 1.45) * env * 0.52;
      vL = howl * (0.85 + 0.15 * Math.sin(t * 1.8));
      vR = howl * (0.85 - 0.15 * Math.sin(t * 1.8));
    } else if (type === 'whisper') {
      // Subtle ghostly choir-like hollow breath swell (pure harmonic chord + <250Hz sub air, zero white noise!)
      const env = Math.sin(Math.PI * (t / dur));
      const pad =
        (Math.sin(2 * Math.PI * 220 * t) * 0.12 +
          Math.sin(2 * Math.PI * 233.08 * t) * 0.1 +
          lp4 * 0.7) *
        env *
        0.48;
      const pan = 0.5 + 0.35 * Math.sin(t * 2.2);
      vL = pad * pan * 1.3;
      vR = pad * (1 - pan) * 1.3;
    } else if (type === 'paper') {
      const p = (lp4 * 1.8 + Math.sin(2 * Math.PI * 145 * t) * 0.12) * Math.exp(-t * 10) * Math.min(1, t * 45);
      vL = p * 0.55;
      vR = p * 0.55;
    } else if (type === 'radio') {
      const st = Math.sin(2 * Math.PI * 110 * t) * 0.08 * Math.sin(Math.PI * (t / dur));
      vL = st;
      vR = st;
    } else if (type === 'fire') {
      const f = lp4 * 1.2 * Math.sin(Math.PI * (t / dur)) * 0.45;
      vL = f;
      vR = f;
    } else if (type === 'snow_step') {
      // Crisp deep packed-snow crunch + muffled winter boot compression
      const heelThud =
        Math.sin(2 * Math.PI * (96 - Math.min(0.12, t) * 260) * t) *
        0.38 *
        Math.exp(-t * 16) *
        Math.min(1, t * 80);
      const crystalCrunch =
        ((lp2 - lp4) * 3.1 + lp4 * 1.45) *
        (0.7 + 0.3 * Math.sin(t * 92)) *
        Math.exp(-t * 11.5) *
        Math.min(1, t * 45);
      const crisp = clamp(heelThud + crystalCrunch, -0.84, 0.84);
      vL = crisp * 0.82;
      vR = crisp * 0.82;
    } else if (type === 'snow_land') {
      // Heavy body & boots plunging into deep snowbank + wide snow spray crunch
      const att = Math.min(1, t / 0.012);
      const bodyThud =
        (Math.sin(2 * Math.PI * (64 - Math.min(0.16, t) * 165) * t) * 0.65 +
          Math.sin(2 * Math.PI * 112 * t) * 0.25) *
        Math.exp(-t * 10.5) *
        att;
      const deepCrunch =
        ((lp2 - lp4) * 3.6 + lp4 * 2.1) *
        Math.exp(-Math.max(0, t - 0.03) * 6.8) *
        Math.min(1, t * 35);
      const slide = lp4 * 1.3 * Math.exp(-Math.max(0, t - 0.14) * 5.2);
      vL = clamp(bodyThud + deepCrunch + slide, -0.88, 0.88);
      vR = clamp(bodyThud + deepCrunch * 0.94 + slide, -0.88, 0.88);
    } else if (type === 'blow_out') {
      const air = lp4 * 2.4 * Math.exp(-t * 5.8) * Math.min(1, t * 28);
      vL = air * 0.65;
      vR = air * 0.65;
    } else if (type === 'knock') {
      // Eerie midnight knocking on thick frozen cabin wooden door (2 rapid urgent knocks + cold indoor cabin echoes)
      const hitAt = (hitT: number, gain: number): number => {
        const dt = t - hitT;
        if (dt < 0) return 0;
        const att = Math.min(1, dt / 0.0028);
        // Sharp frozen knuckle tap transients (1120Hz & 1840Hz) + hollow wood door panel resonances (245Hz & 395Hz) + heavy door thud (86Hz->54Hz)
        const knuckle =
          (Math.sin(2 * Math.PI * 1120 * dt) * 0.34 + Math.sin(2 * Math.PI * 1840 * dt) * 0.22) *
          Math.exp(-dt * 72);
        const woodPanel =
          (Math.sin(2 * Math.PI * 245 * dt) * 0.44 + Math.sin(2 * Math.PI * 395 * dt) * 0.26) *
          Math.exp(-dt * 28);
        const heavyThud =
          Math.sin(2 * Math.PI * (86 - Math.min(0.08, dt) * 400) * dt) *
          Math.exp(-dt * 15.5) *
          0.62;
        return (knuckle + woodPanel + heavyThud) * att * gain;
      };
      // Two desperate knocks per beat + subtle delayed cold cabin slapback echoes (+90ms, +195ms)
      const dryKnocks = hitAt(0.015, 0.96) + hitAt(0.215, 0.88);
      const cabinEcho =
        (hitAt(0.105, 0.22) + hitAt(0.305, 0.2) + hitAt(0.41, 0.11)) * 0.72;
      const k = clamp((dryKnocks + cabinEcho) * 0.86, -0.88, 0.88);
      vL = k * 1.02;
      vR = k * 0.94;
    } else if (type === 'heartbeat') {
      const lub = Math.sin(2 * Math.PI * 45 * t) * Math.exp(-t * 17) * Math.min(1, t * 95) * 0.4;
      const t2 = Math.max(0, t - 0.21);
      const dub =
        t >= 0.21
          ? Math.sin(2 * Math.PI * 41 * t2) * Math.exp(-t2 * 16) * Math.min(1, t2 * 95) * 0.32
          : 0;
      const hb = clamp(lub + dub, -0.58, 0.58);
      vL = hb;
      vR = hb;
    } else if (type === 'door_latch' || type === 'ice_creak') {
      // Realistic dry timber door groan (smooth pitch-gliding wood resonance + quiet latch click, NO 16Hz buzz)
      const env = Math.sin(Math.PI * (t / dur));
      const fGlide = 185 + Math.sin(t * 2.8) * 42;
      const groan =
        (Math.sin(2 * Math.PI * fGlide * t) * 0.24 +
          Math.sin(2 * Math.PI * (fGlide * 1.52) * t) * 0.14 +
          Math.sin(2 * Math.PI * 82 * t) * 0.16) *
        env;
      const latch = t < 0.08 ? Math.sin(2 * Math.PI * 240 * t) * Math.exp(-t * 45) * 0.26 : 0;
      vL = clamp(groan + latch, -0.78, 0.78);
      vR = vL;
    } else if (type === 'bolt_slide') {
      const slide =
        t < 0.24
          ? Math.sin(2 * Math.PI * (340 - t * 220) * t) * Math.sin(Math.PI * (t / 0.24)) * 0.24
          : 0;
      const dt = t - 0.24;
      const lockHit =
        dt >= 0 ? Math.sin(2 * Math.PI * (96 - dt * 95) * dt) * Math.exp(-dt * 22) * 0.78 : 0;
      vL = slide + lockHit;
      vR = slide + lockHit;
    } else if (type === 'axe_grab') {
      const clack = Math.sin(2 * Math.PI * 140 * t) * Math.exp(-t * 28) * 0.45;
      vL = clack;
      vR = clack;
    } else if (type === 'heavy_breath') {
      const env = Math.sin(Math.PI * (t / dur)) * Math.exp(-t * 1.3);
      const br = lp4 * 2.2 * env * 0.62;
      vL = br;
      vR = br;
    } else if (type === 'rewind_horror') {
      // Short, sharp 0.48s dark cinema tape-rewind zip + punchy low lock-in impact (0% cızırtı)
      const prog = t / dur;
      const zipEnv = prog < 0.72 ? Math.sin(Math.PI * (prog / 0.72)) : 0;
      const flutter = 0.68 + 0.32 * Math.sin(2 * Math.PI * 34 * t);
      const revFreq = 320 + Math.sin(prog * Math.PI) * 440 - prog * 180;
      const tapeZip =
        (Math.sin(2 * Math.PI * revFreq * t) * 0.38 +
          Math.sin(2 * Math.PI * (revFreq * 1.48) * t) * 0.22 +
          (lp2 - lp4) * 1.8) *
        zipEnv *
        flutter;
      const snapStart = dur * 0.66;
      const tailDt = Math.max(0, t - snapStart);
      const drop =
        t >= snapStart
          ? Math.sin(2 * Math.PI * (76 - tailDt * 110) * tailDt) *
            Math.exp(-tailDt * 18.0) *
            Math.min(1, tailDt * 240) *
            0.88
          : 0;
      vL = clamp(tapeZip + drop, -0.88, 0.88);
      vR = clamp(tapeZip * 0.94 + drop, -0.88, 0.88);
    } else if (type === 'lamp_ignite' || type === 'match_fire') {
      const whoosh = lp4 * 1.9 * Math.sin(Math.PI * Math.min(1, t / dur));
      vL = whoosh * 0.55;
      vR = whoosh * 0.55;
    } else if (type === 'shadow_boom' || type === 'sting') {
      const att = Math.min(1, t / 0.008);
      const sub =
        Math.sin(2 * Math.PI * (52 - t * 20) * t) * Math.exp(-t * 2.4) * 0.56;
      const cellLow = Math.sin(2 * Math.PI * 77.78 * t) * Math.exp(-t * 2.9) * 0.2;
      const shimmer = type === 'sting' ? Math.sin(2 * Math.PI * 233.08 * t) * Math.exp(-t * 3.8) * 0.14 : 0;
      vL = clamp((sub + cellLow + shimmer) * att, -0.78, 0.78);
      vR = clamp((sub + cellLow - shimmer * 0.85) * att, -0.78, 0.78);
    } else if (type === 'radio_click') {
      const clk = Math.sin(2 * Math.PI * 120 * t) * Math.exp(-t * 45) * 0.38;
      vL = clk;
      vR = clk;
    } else if (type === 'clock_tick') {
      const body =
        (Math.sin(2 * Math.PI * 165 * t) * 0.42 + Math.sin(2 * Math.PI * 520 * t) * 0.2) *
        Math.exp(-t * 36);
      vL = body;
      vR = body;
    } else if (type === 'tension_riser') {
      // Bowed contrabass + minor-2nd tension riser (smooth cinematic swell)
      const prog = t / dur;
      const rise =
        (Math.sin(2 * Math.PI * (52 + prog * 24) * t) * 0.36 +
          Math.sin(2 * Math.PI * (77.78 + prog * 19) * t) * 0.22 +
          Math.sin(2 * Math.PI * (155.56 + prog * 36) * t) * 0.1) *
        Math.pow(prog, 0.95) *
        Math.min(1, (dur - t) * 20);
      vL = clamp(rise, -0.68, 0.68);
      vR = clamp(rise * 0.96, -0.68, 0.68);
    } else if (type === 'door_slam') {
      // Massive heavy corridor timber slam + iron latch clack + dark stone hallway reverberant boom
      const hitAt = (ht: number, g: number) => {
        const dt = t - ht;
        if (dt < 0) return 0;
        const att = Math.min(1, dt / 0.0018);
        const sub = Math.sin(2 * Math.PI * (64 - Math.min(0.11, dt) * 280) * dt) * Math.exp(-dt * 5.8) * 0.95;
        const wood =
          (Math.sin(2 * Math.PI * 138 * dt) * 0.56 +
            Math.sin(2 * Math.PI * 268 * dt) * 0.36 +
            Math.sin(2 * Math.PI * 490 * dt) * 0.22) *
          Math.exp(-dt * 18);
        const latchSnap = Math.sin(2 * Math.PI * 920 * dt) * Math.exp(-dt * 48) * 0.32;
        return (sub + wood + latchSnap + lp4 * 1.55 * Math.exp(-dt * 9.5)) * att * g;
      };
      const dry = hitAt(0.008, 1.0);
      const echo = hitAt(0.115, 0.36) + hitAt(0.245, 0.2) + hitAt(0.39, 0.1);
      vL = clamp((dry + echo * 0.92) * 1.08, -0.92, 0.92);
      vR = clamp((dry + echo * 1.06) * 1.08, -0.92, 0.92);
    } else if (type === 'heavy_steps' || type === 'stone_steps') {
      // Weighted rushing footsteps on wooden ceiling/stairs or echoing stone hallway
      const stepHit = (st: number, g: number) => {
        const dt = t - st;
        if (dt < 0) return 0;
        const att = Math.min(1, dt / 0.003);
        if (type === 'stone_steps') {
          const click =
            (Math.sin(2 * Math.PI * 310 * dt) * 0.34 + Math.sin(2 * Math.PI * 540 * dt) * 0.2) *
            Math.exp(-dt * 42);
          const thud = Math.sin(2 * Math.PI * (96 - Math.min(0.05, dt) * 400) * dt) * Math.exp(-dt * 22) * 0.48;
          return (click + thud) * att * g;
        }
        const thump = Math.sin(2 * Math.PI * (76 - Math.min(0.08, dt) * 320) * dt) * Math.exp(-dt * 12.5) * 0.88;
        const plank =
          (Math.sin(2 * Math.PI * 168 * dt) * 0.36 + Math.sin(2 * Math.PI * 245 * dt) * 0.18) *
          Math.exp(-dt * 22);
        return (thump + plank + lp4 * 1.15 * Math.exp(-dt * 16)) * att * g;
      };
      const dry = stepHit(0.018, 0.98) + stepHit(0.41, 0.9);
      const room =
        type === 'stone_steps'
          ? stepHit(0.12, 0.25) + stepHit(0.56, 0.22)
          : stepHit(0.105, 0.24) + stepHit(0.505, 0.2);
      vL = clamp(dry + room * 0.94, -0.9, 0.9);
      vR = clamp(dry + room * 1.06, -0.9, 0.9);
    } else if (type === 'table_drag') {
      // Heavy rough wooden table sliding across cabin floor planks + thudding flush against front door
      const slideEnv = Math.sin(Math.PI * Math.min(1, t / 0.95)) * (t < 0.95 ? 1 : 0);
      const scrape =
        (lp4 * 2.1 +
          Math.sin(2 * Math.PI * (92 + Math.sin(t * 22) * 14) * t) * 0.22 +
          Math.sin(2 * Math.PI * 148 * t) * 0.1) *
        slideEnv *
        0.58;
      const dt = t - 0.96;
      const thud = dt >= 0 ? Math.sin(2 * Math.PI * (72 - dt * 95) * dt) * Math.exp(-dt * 16) * 0.78 : 0;
      vL = clamp(scrape + thud, -0.86, 0.86);
      vR = vL;
    } else if (type === 'lock_turn') {
      // Crisp metallic key sliding & rotating slowly in cold iron lock tumbler
      const clickAt = (ct: number, pitch: number, gain: number) => {
        const dt = t - ct;
        if (dt < 0) return 0;
        const att = Math.min(1, dt / 0.002);
        const metal =
          (Math.sin(2 * Math.PI * pitch * dt) * 0.42 +
            Math.sin(2 * Math.PI * (pitch * 1.62) * dt) * 0.28 +
            Math.sin(2 * Math.PI * 165 * dt) * 0.24) *
          Math.exp(-dt * 34);
        return metal * att * gain;
      };
      const turnScrape =
        Math.sin(2 * Math.PI * 285 * t) * 0.08 * Math.sin(Math.PI * (t / dur)) + lp4 * 0.45;
      const clicks = clickAt(0.18, 860, 0.75) + clickAt(0.64, 980, 0.85) + clickAt(1.12, 620, 0.92);
      vL = clamp(turnScrape + clicks, -0.86, 0.86);
      vR = vL;
    } else if (type === 'glass_break') {
      // Brittle cold windowpane smash + falling glass shards tinkling cleanly onto sill/snow
      const shatter =
        (Math.sin(2 * Math.PI * 1420 * t) * 0.28 * Math.exp(-t * 24) +
          Math.sin(2 * Math.PI * 2180 * t) * 0.24 * Math.exp(-t * 28) +
          Math.sin(2 * Math.PI * 940 * t) * 0.32 * Math.exp(-t * 20) +
          Math.sin(2 * Math.PI * 1760 * Math.max(0, t - 0.06)) *
            0.24 *
            (t >= 0.06 ? Math.exp(-(t - 0.06) * 26) : 0) +
          Math.sin(2 * Math.PI * 2640 * Math.max(0, t - 0.14)) *
            0.16 *
            (t >= 0.14 ? Math.exp(-(t - 0.14) * 28) : 0) +
          (lp2 - lp4) * 1.9 * Math.exp(-t * 14)) *
        Math.min(1, t * 260);
      const tinkle =
        (t >= 0.26
          ? Math.sin(2 * Math.PI * 1980 * (t - 0.26)) * 0.14 * Math.exp(-(t - 0.26) * 18)
          : 0) +
        (t >= 0.39
          ? Math.sin(2 * Math.PI * 2420 * (t - 0.39)) * 0.11 * Math.exp(-(t - 0.39) * 20)
          : 0);
      vL = clamp(shatter * 0.95 + tinkle, -0.86, 0.86);
      vR = clamp(shatter * 1.05 + tinkle * 0.9, -0.86, 0.86);
    } else if (type === 'radio_static') {
      // Subtle low-fatigue VHF squelch burst + soft carrier hum (NO loud digital white noise!)
      const env = Math.sin(Math.PI * (t / dur));
      const hum = Math.sin(2 * Math.PI * 118 * t) * 0.08 + Math.sin(2 * Math.PI * 245 * t) * 0.04;
      const warmAir = lp4 * 1.35 * (0.65 + 0.35 * Math.sin(t * 29));
      const sq = t < 0.06 ? Math.sin(2 * Math.PI * 760 * t) * Math.exp(-t * 55) * 0.16 : 0;
      vL = clamp((hum + warmAir) * env * 0.52 + sq, -0.7, 0.7);
      vR = vL;
    } else if (type === 'metal_knock') {
      // Heavy hollow iron cellar hatch knock + eerie subterranean stone echo (0% static)
      const hitAt = (dt: number, gain: number) => {
        if (dt < 0) return 0;
        const att = Math.min(1, dt / 0.0018);
        const ironModes =
          (Math.sin(2 * Math.PI * 228 * dt) * 0.48 +
            Math.sin(2 * Math.PI * 372 * dt) * 0.32 +
            Math.sin(2 * Math.PI * 645 * dt) * 0.22 +
            Math.sin(2 * Math.PI * 965 * dt) * 0.14) *
          Math.exp(-dt * 12.5);
        const cavernSub =
          Math.sin(2 * Math.PI * (82 - Math.min(0.14, dt) * 230) * dt) *
          Math.exp(-dt * 8.8) *
          0.74;
        return (ironModes + cavernSub) * att * gain;
      };
      const dry = hitAt(t - 0.004, 1.0);
      const vaultEcho = hitAt(t - 0.105, 0.3) + hitAt(t - 0.23, 0.15);
      vL = clamp(dry + vaultEcho * 0.92, -0.92, 0.92);
      vR = clamp(dry + vaultEcho * 1.06, -0.92, 0.92);
    } else if (type === 'lock_click') {
      // Crisp cold iron tumbler snap ("Çıt")
      const att = Math.min(1, t / 0.0018);
      const snap =
        (Math.sin(2 * Math.PI * 1080 * t) * 0.42 +
          Math.sin(2 * Math.PI * 1640 * t) * 0.28 +
          Math.sin(2 * Math.PI * 320 * t) * 0.34) *
        Math.exp(-t * 48) *
        att;
      vL = clamp(snap, -0.84, 0.84);
      vR = vL;
    } else if (type === 'dog_growl') {
      // Deep threatening Kangal throat growl backing away near the stone fountain (smooth sub-formants, zero static)
      const env = Math.sin(Math.PI * (t / dur)) * (0.72 + 0.28 * Math.sin(t * 28));
      const gHz = 78 - t * 14 + Math.sin(t * 16) * 4;
      const rumble =
        (Math.sin(2 * Math.PI * gHz * t) * 0.46 +
          Math.sin(2 * Math.PI * (gHz * 2) * t) * 0.3 +
          Math.sin(2 * Math.PI * (gHz * 3) * t) * 0.16 +
          lp4 * 0.55) *
        env *
        0.74;
      const whine =
        t > 0.45
          ? Math.sin(2 * Math.PI * (410 - (t - 0.45) * 140) * t) *
            Math.sin(Math.PI * Math.min(1, (t - 0.45) / (dur - 0.45))) *
            0.14
          : 0;
      vL = clamp((rumble + whine) * 0.95, -0.85, 0.85);
      vR = clamp((rumble + whine) * 1.04, -0.85, 0.85);
    } else if (type === 'snow_dig') {
      // Gloved brush sweeping frozen snow off metal hatch + light iron scrape
      const env = Math.sin(Math.PI * (t / dur));
      const crust = ((lp2 - lp4) * 2.8 + lp4 * 1.7) * env * (0.75 + 0.25 * Math.sin(t * 18));
      const scrape = Math.sin(2 * Math.PI * 260 * t) * 0.09 * Math.sin(Math.PI * (t / dur));
      vL = clamp(crust + scrape, -0.82, 0.82);
      vR = clamp(crust * 0.94 + scrape, -0.82, 0.82);
    } else if (type === 'bush_rustle') {
      // Frozen briar branch snap & wool cloth snag
      const snap =
        (Math.sin(2 * Math.PI * 520 * t) * 0.32 + Math.sin(2 * Math.PI * 1120 * t) * 0.18) *
        Math.exp(-t * 34) *
        Math.min(1, t * 220);
      const brush = ((lp2 - lp4) * 2.1 + lp4 * 1.3) * Math.sin(Math.PI * (t / dur));
      vL = clamp(snap + brush * 0.72, -0.82, 0.82);
      vR = vL;
    } else if (type === 'sub_drone') {
      // Deep atmospheric subterranean dread swell (soft sine swell, zero boom slam)
      const env = Math.sin(Math.PI * (t / dur)) * (0.85 + 0.15 * Math.sin(t * 2.2));
      const droneL =
        (Math.sin(2 * Math.PI * 38.9 * t) * 0.32 +
          Math.sin(2 * Math.PI * 58.3 * t) * 0.16 +
          Math.sin(2 * Math.PI * 77.8 * t) * 0.08) *
        env;
      const droneR =
        (Math.sin(2 * Math.PI * 39.2 * t + 0.3) * 0.32 +
          Math.sin(2 * Math.PI * 58.6 * t + 0.2) * 0.16 +
          Math.sin(2 * Math.PI * 77.6 * t + 0.4) * 0.08) *
        env;
      vL = clamp(droneL, -0.52, 0.52);
      vR = clamp(droneR, -0.52, 0.52);
    } else if (type === 'string_screech') {
      // Eerie ghostly minor-2nd bowed cello/viola shiver (subtle, cold, cinematic)
      const env = Math.sin(Math.PI * Math.pow(t / dur, 0.75)) * Math.exp(-Math.max(0, t - 0.55) * 1.15);
      const vib = Math.sin(2 * Math.PI * 5.2 * t) * 1.4;
      const bow =
        (Math.sin(2 * Math.PI * (220 + vib) * t) * 0.16 +
          Math.sin(2 * Math.PI * (233.08 - vib * 0.7) * t) * 0.14 +
          Math.sin(2 * Math.PI * (329.6 + vib) * t) * 0.06) *
        env;
      vL = clamp(bow * 0.92, -0.44, 0.44);
      vR = clamp(bow * 1.06, -0.44, 0.44);
    } else if (type === 'wood_creak') {
      // Cold cabin timber settling groan in freezing night wind
      const env = Math.sin(Math.PI * (t / dur));
      const f = 142 + Math.sin(t * 3.1) * 26 - t * 14;
      const groan =
        (Math.sin(2 * Math.PI * f * t) * 0.22 +
          Math.sin(2 * Math.PI * (f * 1.47) * t) * 0.12 +
          Math.sin(2 * Math.PI * 68 * t) * 0.14 +
          lp4 * 0.6) *
        env;
      vL = clamp(groan * 0.78, -0.5, 0.5);
      vR = clamp(groan * 0.84, -0.5, 0.5);
    } else if (type === 'horror_chime') {
      // Cold hollow alpine iron resonance / dread bell overtone
      const att = Math.min(1, t / 0.015);
      const decay = Math.exp(-t * 1.85);
      const chime =
        (Math.sin(2 * Math.PI * 196 * t) * 0.24 +
          Math.sin(2 * Math.PI * 293.66 * t) * 0.14 +
          Math.sin(2 * Math.PI * 415.3 * t) * 0.08 * Math.exp(-t * 1.1)) *
        att *
        decay;
      vL = clamp(chime * 0.95, -0.46, 0.46);
      vR = clamp(chime * 1.04, -0.46, 0.46);
    } else if (type === 'pulse_throb') {
      // Muffled dark suspense double-throb (warmer & deeper than heartbeat)
      const p1 = Math.sin(2 * Math.PI * 54 * t) * Math.exp(-t * 9.5) * Math.min(1, t * 70) * 0.34;
      const dt2 = t - 0.36;
      const p2 =
        dt2 >= 0
          ? Math.sin(2 * Math.PI * 50 * dt2) * Math.exp(-dt2 * 8.5) * Math.min(1, dt2 * 70) * 0.28
          : 0;
      const p3 = Math.sin(2 * Math.PI * 98 * t) * Math.sin(Math.PI * (t / dur)) * 0.06;
      vL = clamp(p1 + p2 + p3, -0.46, 0.46);
      vR = vL;
    } else if (type === 'padlock_break') {
      // Sharp heavy axe strike on rusted iron padlock ("ÇAT!") + metallic ring + flying fragment clinks
      const att = Math.min(1, t / 0.0014);
      const impact =
        Math.sin(2 * Math.PI * (145 - Math.min(0.08, t) * 950) * t) *
        Math.exp(-t * 15) *
        0.78;
      const metalSnap =
        (Math.sin(2 * Math.PI * 1340 * t) * 0.42 * Math.exp(-t * 28) +
          Math.sin(2 * Math.PI * 2180 * t) * 0.32 * Math.exp(-t * 32) +
          Math.sin(2 * Math.PI * 3140 * t) * 0.2 * Math.exp(-t * 38) +
          Math.sin(2 * Math.PI * 580 * t) * 0.36 * Math.exp(-t * 16)) *
        att;
      const sparkClink =
        (t >= 0.14
          ? Math.sin(2 * Math.PI * 1920 * (t - 0.14)) * 0.18 * Math.exp(-(t - 0.14) * 26)
          : 0) +
        (t >= 0.28
          ? Math.sin(2 * Math.PI * 2460 * (t - 0.28)) * 0.13 * Math.exp(-(t - 0.28) * 28)
          : 0);
      vL = clamp((impact + metalSnap) * 0.92 + sparkClink, -0.9, 0.9);
      vR = clamp((impact + metalSnap) * 0.96 + sparkClink * 0.85, -0.9, 0.9);
    } else if (type === 'hatch_scrape') {
      // Heavy rusted cellar iron hatch grating over wet stone rim + hinge groan
      const env = Math.sin(Math.PI * (t / dur)) * Math.min(1, t * 24);
      const hingeHz = 118 + Math.sin(t * 4.5) * 28 - t * 18;
      const ironGrate =
        (Math.sin(2 * Math.PI * hingeHz * t) * 0.24 +
          Math.sin(2 * Math.PI * (hingeHz * 2.18) * t) * 0.14 +
          Math.sin(2 * Math.PI * 56 * t) * 0.2 +
          (lp2 - lp4) * 2.4) *
        env;
      const dtEnd = t - (dur - 0.28);
      const stoneRest =
        dtEnd >= 0 ? Math.sin(2 * Math.PI * 74 * dtEnd) * Math.exp(-dtEnd * 14) * 0.45 : 0;
      vL = clamp(ironGrate + stoneRest, -0.84, 0.84);
      vR = clamp(ironGrate * 0.94 + stoneRest, -0.84, 0.84);
    } else if (type === 'flashlight_click') {
      // Crisp mechanical tactical flashlight switch click
      const s1 =
        (Math.sin(2 * Math.PI * 1680 * t) * 0.44 + Math.sin(2 * Math.PI * 420 * t) * 0.34) *
        Math.exp(-t * 68) *
        Math.min(1, t * 500);
      const dt2 = t - 0.045;
      const s2 =
        dt2 >= 0
          ? (Math.sin(2 * Math.PI * 2120 * dt2) * 0.32 + Math.sin(2 * Math.PI * 580 * dt2) * 0.24) *
            Math.exp(-dt2 * 74)
          : 0;
      vL = clamp(s1 + s2, -0.82, 0.82);
      vR = vL;
    } else if (type === 'stone_step') {
      // Wet boot footsteps descending damp stone cellar stairs with subterranean stone echoes
      const hitStep = (st: number, g: number) => {
        const dt = t - st;
        if (dt < 0) return 0;
        const att = Math.min(1, dt / 0.0022);
        const heel =
          Math.sin(2 * Math.PI * (105 - Math.min(0.06, dt) * 450) * dt) *
          Math.exp(-dt * 20) *
          0.62;
        const stone =
          (Math.sin(2 * Math.PI * 340 * dt) * 0.32 + Math.sin(2 * Math.PI * 620 * dt) * 0.18) *
          Math.exp(-dt * 36);
        const grit = (lp2 - lp4) * 1.4 * Math.exp(-dt * 22);
        return (heel + stone + grit) * att * g;
      };
      const dry = hitStep(0.015, 0.92) + hitStep(0.39, 0.85);
      const vault = hitStep(0.115, 0.3) + hitStep(0.51, 0.26);
      vL = clamp(dry + vault * 0.92, -0.88, 0.88);
      vR = clamp(dry + vault * 1.06, -0.88, 0.88);
    } else if (type === 'avci_gasp') {
      // Weak raspy wounded wheeze/inhale from dark cellar corner
      const env = Math.sin(Math.PI * Math.pow(t / dur, 0.7)) * Math.exp(-Math.max(0, t - 0.45) * 1.5);
      const rasp =
        (lp4 * 2.1 +
          Math.sin(2 * Math.PI * 168 * t) * 0.11 +
          Math.sin(2 * Math.PI * 255 * t) * 0.07) *
        env *
        (0.76 + 0.24 * Math.sin(t * 24));
      vL = clamp(rasp * 0.88, -0.78, 0.78);
      vR = clamp(rasp * 0.96, -0.78, 0.78);
    } else if (type === 'hatch_slam') {
      // Heavy overhead iron hatch slamming shut ("GÜM!") + subterranean pressure boom + metallic rattle echoes
      const hitAt = (ht: number, g: number) => {
        const dt = t - ht;
        if (dt < 0) return 0;
        const att = Math.min(1, dt / 0.0014);
        const sub =
          Math.sin(2 * Math.PI * (58 - Math.min(0.15, dt) * 210) * dt) *
          Math.exp(-dt * 4.8) *
          0.96;
        const ironClang =
          (Math.sin(2 * Math.PI * 195 * dt) * 0.56 +
            Math.sin(2 * Math.PI * 342 * dt) * 0.38 +
            Math.sin(2 * Math.PI * 610 * dt) * 0.24) *
          Math.exp(-dt * 12.5);
        const latchDrop = Math.sin(2 * Math.PI * 1120 * dt) * Math.exp(-dt * 38) * 0.28;
        return (sub + ironClang + latchDrop + lp4 * 1.3 * Math.exp(-dt * 7.5)) * att * g;
      };
      const dry = hitAt(0.008, 1.0);
      const cavern = hitAt(0.12, 0.42) + hitAt(0.28, 0.24) + hitAt(0.47, 0.13);
      vL = clamp((dry + cavern * 0.94) * 1.05, -0.92, 0.92);
      vR = clamp((dry + cavern * 1.06) * 1.05, -0.92, 0.92);
    } else if (type === 'crack_wind') {
      // Freezing cold draft whistling eerily through a narrow collapsed stone ventilation fissure
      const env = Math.sin(Math.PI * (t / dur));
      const f = 265 + Math.sin(t * 2.1) * 48;
      const k = 2 * Math.sin((Math.PI * f) / sr);
      b1 += k * (lp4 * 1.15 - b2 - 0.34 * b1);
      b2 += k * b1;
      const whistle = (b2 * 0.52 + lp4 * 1.35) * env * 0.52;
      vL = whistle * (0.86 + 0.14 * Math.sin(t * 2.4));
      vR = whistle * (0.86 - 0.14 * Math.sin(t * 2.4));
    } else if (type === 'claw_scrape') {
      // Rapid subterranean stone scratching & rushing steps closing in from dark tunnel
      const bursts = [0.04, 0.24, 0.45, 0.68, 0.92, 1.15];
      let sum = 0;
      for (let b = 0; b < bursts.length; b++) {
        const dt = t - bursts[b];
        if (dt >= 0 && dt < 0.19) {
          const att = Math.min(1, dt / 0.002);
          const scrape =
            (Math.sin(2 * Math.PI * (740 + b * 45) * dt) * 0.26 +
              Math.sin(2 * Math.PI * (1280 + b * 60) * dt) * 0.18 +
              (lp2 - lp4) * 2.4) *
            Math.exp(-dt * 22);
          const thud = Math.sin(2 * Math.PI * (110 - dt * 180) * dt) * Math.exp(-dt * 24) * 0.42;
          sum += (scrape + thud) * att * (0.65 + (b / bursts.length) * 0.45);
        }
      }
      vL = clamp(sum * 0.86, -0.88, 0.88);
      vR = clamp(sum * 0.94, -0.88, 0.88);
    } else if (type === 'wood_snap') {
      // Sharp axe impact + splintering crack ("ÇAT!") of rotting cavern support timber
      const att = Math.min(1, t / 0.0014);
      const axeHit = Math.sin(2 * Math.PI * (142 - Math.min(0.08, t) * 760) * t) * Math.exp(-t * 14) * 0.82;
      const crack =
        (Math.sin(2 * Math.PI * 860 * t) * 0.44 * Math.exp(-t * 26) +
          Math.sin(2 * Math.PI * 1490 * t) * 0.34 * Math.exp(-t * 32) +
          Math.sin(2 * Math.PI * 420 * t) * 0.38 * Math.exp(-t * 18)) *
        att;
      const splinter =
        t >= 0.09
          ? Math.sin(2 * Math.PI * 1180 * (t - 0.09)) * 0.28 * Math.exp(-(t - 0.09) * 24)
          : 0;
      vL = clamp(axeHit + crack + splinter, -0.9, 0.9);
      vR = clamp(axeHit + crack * 0.95 + splinter * 1.1, -0.9, 0.9);
    } else if (type === 'rock_collapse' || type === 'rubble_shift') {
      // Heavy falling boulders & grinding limestone chunks collapsing or shifting
      const isShift = type === 'rubble_shift';
      const hitAt = (ht: number, g: number, pitch: number) => {
        const dt = t - ht;
        if (dt < 0) return 0;
        const att = Math.min(1, dt / 0.003);
        const sub = Math.sin(2 * Math.PI * (pitch - Math.min(0.14, dt) * 160) * dt) * Math.exp(-dt * (isShift ? 8.5 : 5.2)) * 0.92;
        const crunch = (lp2 - lp4) * (isShift ? 2.2 : 3.2) * Math.exp(-dt * 9.5) + lp4 * 1.5 * Math.exp(-dt * 6.5);
        return (sub + crunch) * att * g;
      };
      const dry = isShift
        ? hitAt(0.02, 0.72, 74) + hitAt(0.36, 0.82, 66) + hitAt(0.78, 0.64, 82)
        : hitAt(0.01, 1.0, 56) + hitAt(0.18, 0.85, 68) + hitAt(0.42, 0.68, 60) + hitAt(0.72, 0.45, 76);
      vL = clamp(dry * 0.95, -0.92, 0.92);
      vR = clamp(dry * 1.03, -0.92, 0.92);
    } else if (type === 'water_drip') {
      // Hollow flooded cistern cavern water droplets with cold reverberant slapback
      const dripAt = (dt0: number, freq: number, g: number) => {
        const dt = t - dt0;
        if (dt < 0) return 0;
        const att = Math.min(1, dt / 0.002);
        const fRise = freq * (1 + Math.min(0.05, dt) * 8.5);
        return Math.sin(2 * Math.PI * fRise * dt) * Math.exp(-dt * 28) * att * g;
      };
      const d =
        dripAt(0.02, 980, 0.48) +
        dripAt(0.13, 980, 0.18) +
        dripAt(0.44, 1140, 0.44) +
        dripAt(0.56, 1140, 0.16);
      vL = clamp(d, -0.72, 0.72);
      vR = clamp(d * 0.92, -0.72, 0.72);
    } else if (type === 'chain_clink') {
      // Heavy rusted iron chains clinking & swaying in dark subterranean draft
      const linkAt = (ct0: number, pitch: number, g: number) => {
        const dt = t - ct0;
        if (dt < 0) return 0;
        const att = Math.min(1, dt / 0.0016);
        const ring =
          (Math.sin(2 * Math.PI * pitch * dt) * 0.36 +
            Math.sin(2 * Math.PI * (pitch * 1.78) * dt) * 0.24 +
            Math.sin(2 * Math.PI * (pitch * 2.94) * dt) * 0.14) *
          Math.exp(-dt * 24);
        return ring * att * g;
      };
      const clinks = linkAt(0.02, 1340, 0.72) + linkAt(0.19, 1520, 0.56) + linkAt(0.42, 1280, 0.48);
      vL = clamp(clinks, -0.78, 0.78);
      vR = clamp(clinks * 1.06, -0.78, 0.78);
    } else if (type === 'sub_hit') {
      // Deep cinema action sub-bass drop boom (68Hz -> 29Hz)
      const att = Math.min(1, t / 0.004);
      const subDrop =
        Math.sin(2 * Math.PI * (68 - Math.min(0.32, t) * 122) * t) * Math.exp(-t * 3.8) * 0.92;
      const bodyWarm = Math.sin(2 * Math.PI * 105 * t) * Math.exp(-t * 14) * 0.36;
      vL = clamp((subDrop + bodyWarm) * att, -0.92, 0.92);
      vR = vL;
    } else if (type === 'metal_clang') {
      // Axe hitting taut steel chain ("ÇIN!") + spark crackle pings + subterranean metallic ringout
      const att = Math.min(1, t / 0.0012);
      const strike = Math.sin(2 * Math.PI * (148 - Math.min(0.07, t) * 920) * t) * Math.exp(-t * 15) * 0.76;
      const steelBell =
        (Math.sin(2 * Math.PI * 1185 * t) * 0.42 * Math.exp(-t * 5.4) +
          Math.sin(2 * Math.PI * 1940 * t) * 0.34 * Math.exp(-t * 7.2) +
          Math.sin(2 * Math.PI * 2860 * t) * 0.24 * Math.exp(-t * 11.5) +
          Math.sin(2 * Math.PI * 3920 * t) * 0.14 * Math.exp(-t * 16.0)) *
        att;
      const snapLink =
        t >= 0.095
          ? (Math.sin(2 * Math.PI * 2340 * (t - 0.095)) * 0.22 +
              Math.sin(2 * Math.PI * 760 * (t - 0.095)) * 0.26) *
            Math.exp(-(t - 0.095) * 18)
          : 0;
      const echo =
        t >= 0.16
          ? Math.sin(2 * Math.PI * 1185 * (t - 0.16)) * 0.18 * Math.exp(-(t - 0.16) * 4.5)
          : 0;
      vL = clamp(strike + steelBell * 0.95 + snapLink + echo * 0.85, -0.92, 0.92);
      vR = clamp(strike + steelBell * 1.04 + snapLink * 0.9 + echo * 1.1, -0.92, 0.92);
    } else if (type === 'chain_whip') {
      // Heavy severed chain whipping swiftly through air + sharp crack + heavy smack!
      const prog = t / dur;
      const whooshEnv = Math.sin(Math.PI * Math.min(1, t / 0.42)) * (t < 0.42 ? 1 : 0);
      const whipAir = ((lp2 - lp4) * 3.1 + lp4 * 1.6) * whooshEnv;
      const linkAt = (ct0: number, freq: number, g: number) => {
        const dt = t - ct0;
        if (dt < 0) return 0;
        return (
          (Math.sin(2 * Math.PI * freq * dt) * 0.38 + Math.sin(2 * Math.PI * (freq * 1.72) * dt) * 0.22) *
          Math.exp(-dt * 24) *
          g
        );
      };
      const crackDt = t - 0.34;
      const impact =
        crackDt >= 0
          ? (Math.sin(2 * Math.PI * (128 - Math.min(0.08, crackDt) * 680) * crackDt) * 0.82 * Math.exp(-crackDt * 11) +
              linkAt(0.34, 1460, 0.75) +
              linkAt(0.46, 1720, 0.52) +
              linkAt(0.62, 1240, 0.42))
          : 0;
      const panL = 1.2 - prog * 0.45;
      const panR = 0.75 + prog * 0.45;
      vL = clamp((whipAir + linkAt(0.08, 1280, 0.48) + impact) * panL, -0.92, 0.92);
      vR = clamp((whipAir + linkAt(0.18, 1520, 0.48) + impact) * panR, -0.92, 0.92);
    } else if (type === 'chain_rattle') {
      // Frantic heavy pit chains violently shaking & colliding against dark rock shaft
      const hits = [0.02, 0.14, 0.28, 0.42, 0.58, 0.74, 0.91, 1.08];
      let sumL = 0;
      let sumR = 0;
      for (let h = 0; h < hits.length; h++) {
        const dt = t - hits[h];
        if (dt >= 0) {
          const att = Math.min(1, dt / 0.0018);
          const f = 980 + ((h * 271) % 620);
          const clatter =
            (Math.sin(2 * Math.PI * f * dt) * 0.32 +
              Math.sin(2 * Math.PI * (f * 1.66) * dt) * 0.22 +
              Math.sin(2 * Math.PI * 195 * dt) * 0.26) *
            Math.exp(-dt * 19) *
            att;
          const pan = h % 2 === 0 ? 1.08 : 0.9;
          sumL += clatter * pan;
          sumR += clatter * (2.0 - pan);
        }
      }
      vL = clamp(sumL * 0.95, -0.9, 0.9);
      vR = clamp(sumR * 0.95, -0.9, 0.9);
    } else if (type === 'whoosh') {
      // Fast aerodynamic axe swing / creature lunge swoosh
      const env = Math.sin(Math.PI * Math.pow(t / dur, 0.78));
      const fSweep = 210 + Math.sin(Math.PI * (t / dur)) * 180;
      const rush = ((lp2 - lp4) * 3.0 + lp4 * 2.1 + Math.sin(2 * Math.PI * fSweep * t) * 0.08) * env;
      vL = clamp(rush * 0.95, -0.86, 0.86);
      vR = clamp(rush * 1.04, -0.86, 0.86);
    } else if (type === 'abyss_fall') {
      // Creature plummeting down abyss + distant cavernous thud & fading rattle
      const rushEnv = Math.sin(Math.PI * Math.min(1, t / 0.85)) * (t < 0.85 ? 1 : 0);
      const dropWhistle = Math.sin(2 * Math.PI * (340 - t * 230) * t) * 0.16 * rushEnv;
      const airFall = lp4 * 2.1 * rushEnv;
      const dtHit = t - 0.72;
      const deepThud =
        dtHit >= 0
          ? (Math.sin(2 * Math.PI * (54 - Math.min(0.14, dtHit) * 140) * dtHit) * 0.88 * Math.exp(-dtHit * 4.5) +
              (lp2 - lp4) * 2.2 * Math.exp(-dtHit * 8.0))
          : 0;
      vL = clamp(dropWhistle + airFall + deepThud, -0.9, 0.9);
      vR = clamp(dropWhistle + airFall + deepThud * 0.95, -0.9, 0.9);
    } else if (type === 'cloth_paper') {
      // Heavy coat parting + dry yellowed notebook sheet rustle
      const env = Math.sin(Math.PI * (t / dur));
      const fabric = lp4 * 1.7 * env;
      const dtP = t - 0.18;
      const crinkle =
        dtP >= 0
          ? ((lp2 - lp4) * 2.4 + Math.sin(2 * Math.PI * 520 * dtP) * 0.08) *
            Math.exp(-dtP * 11.0) *
            Math.min(1, dtP * 60)
          : 0;
      vL = clamp(fabric + crinkle, -0.78, 0.78);
      vR = clamp(fabric * 0.95 + crinkle * 1.05, -0.78, 0.78);
    } else if (type === 'key_clink') {
      // Heavy forged iron cellar key cold metallic jingle
      const kHit = (kt0: number, freq: number, g: number) => {
        const dt = t - kt0;
        if (dt < 0) return 0;
        const att = Math.min(1, dt / 0.0014);
        return (
          (Math.sin(2 * Math.PI * freq * dt) * 0.4 +
            Math.sin(2 * Math.PI * (freq * 1.68) * dt) * 0.28 +
            Math.sin(2 * Math.PI * (freq * 2.75) * dt) * 0.14) *
          Math.exp(-dt * 18) *
          att *
          g
        );
      };
      const clink = kHit(0.02, 1680, 0.82) + kHit(0.16, 1940, 0.72) + kHit(0.32, 1580, 0.56);
      vL = clamp(clink, -0.84, 0.84);
      vR = clamp(clink * 0.96, -0.84, 0.84);
    } else if (type === 'ice_crackle') {
      // Freezing frost crystallizing along shaft rim & stone chill crackle
      const crackAt = (ct0: number, freq: number, g: number) => {
        const dt = t - ct0;
        if (dt < 0) return 0;
        return (
          (Math.sin(2 * Math.PI * freq * dt) * 0.3 +
            Math.sin(2 * Math.PI * (freq * 1.54) * dt) * 0.22 +
            (lp2 - lp4) * 1.9) *
          Math.exp(-dt * 32) *
          Math.min(1, dt * 300) *
          g
        );
      };
      const frost =
        crackAt(0.03, 1820, 0.74) +
        crackAt(0.21, 2260, 0.68) +
        crackAt(0.44, 1640, 0.72) +
        crackAt(0.63, 2480, 0.62) +
        lp4 * 0.7 * Math.sin(Math.PI * (t / dur));
      vL = clamp(frost, -0.82, 0.82);
      vR = clamp(frost * 1.05, -0.82, 0.82);
    }

    L[i] = clamp(vL * edgeWin, -0.88, 0.88);
    R[i] = clamp(vR * edgeWin, -0.88, 0.88);
  }
  return buf;
}

export async function renderMixedAudioBuffer(
  dur: number,
  audioBuffer: AudioBuffer | null,
  speechEnv: Float32Array | null,
  musicEnabled: boolean,
  sfxEnabled: boolean
): Promise<AudioBuffer> {
  const sr = 48000;
  const totalSamples = Math.max(1, Math.ceil(dur * sr));
  const offline = new OfflineAudioContext(2, totalSamples, sr);

  // Transparent gentle mastering ceiling limiter so voice & suspense score stay loud and 100% free of clipping/cızırtı
  const compressor = offline.createDynamicsCompressor();
  compressor.threshold.value = -6;
  compressor.knee.value = 10;
  compressor.ratio.value = 3.5;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.18;
  compressor.connect(offline.destination);

  const master = offline.createGain();
  master.gain.value = 0.94;
  master.connect(compressor);

  if (audioBuffer) {
    const src = offline.createBufferSource();
    src.buffer = audioBuffer;
    const vGain = offline.createGain();
    vGain.gain.value = 1.05;
    src.connect(vGain).connect(master);
    src.start(0);
  }

  if (musicEnabled) {
    const mBuf = createMusicBuffer(offline, dur, speechEnv);
    const mSrc = offline.createBufferSource();
    mSrc.buffer = mBuf;
    const mGain = offline.createGain();
    mGain.gain.value = 1.15;
    mSrc.connect(mGain).connect(master);
    mSrc.start(0);
  }

  if (sfxEnabled) {
    const ratio = dur / BASE_DURATION;
    const hardCut = HARD_AUDIO_CUT_AT * ratio;
    const sfxMaster = offline.createGain();
    sfxMaster.gain.setValueAtTime(1.0, 0);
    sfxMaster.gain.setValueAtTime(1.0, Math.max(0, hardCut - 0.006));
    sfxMaster.gain.linearRampToValueAtTime(0, hardCut);
    sfxMaster.connect(master);

    const sfxCache = new Map<SfxType, AudioBuffer>();
    for (const cue of SFX_CUES) {
      const ct = cue.t * ratio;
      if (ct >= 0 && ct < hardCut) {
        let sBuf = sfxCache.get(cue.type);
        if (!sBuf) {
          sBuf = createSfxSample(offline, cue.type);
          sfxCache.set(cue.type, sBuf);
        }
        const sSrc = offline.createBufferSource();
        sSrc.buffer = sBuf;
        const sGain = offline.createGain();
        sGain.gain.value = (cue.gain ?? 0.75) * 0.84;
        sSrc.connect(sGain).connect(sfxMaster);
        sSrc.start(ct);
      }
    }
  }

  const rendered = await offline.startRendering();
  let peak = 0;
  for (let ch = 0; ch < rendered.numberOfChannels; ch++) {
    const data = rendered.getChannelData(ch);
    for (let i = 0; i < data.length; i++) {
      const a = Math.abs(data[i]);
      if (a > peak) peak = a;
    }
  }
  if (peak > 0.92) {
    const scale = 0.92 / peak;
    for (let ch = 0; ch < rendered.numberOfChannels; ch++) {
      const data = rendered.getChannelData(ch);
      for (let i = 0; i < data.length; i++) data[i] *= scale;
    }
  }
  return rendered;
}
