import {
  GASILHANE_H,
  GASILHANE_SHOTS,
  GASILHANE_SUBTITLE_CUES,
  GASILHANE_TOTAL_DURATION,
  GASILHANE_W,
} from './gasilhaneData';
import { renderGasilhaneFrameTo } from './gasilhaneRenderer';
import type { SceneStats, ShotRecord, SubtitleRecord } from '../engine/types';

export class Gasilhane2DEngine {
  public compositeCanvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private subtitlesEnabled = true;
  private mouthEnabled = true;
  private speechEnv: Float32Array | null = null;
  public readonly isSoftwareGl = false;

  constructor(canvas: HTMLCanvasElement, w = GASILHANE_W, h = GASILHANE_H) {
    this.compositeCanvas = canvas;
    this.compositeCanvas.width = w;
    this.compositeCanvas.height = h;
    const ctx = this.compositeCanvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D Canvas bağlamı oluşturulamadı.');
    this.ctx = ctx;
  }

  public setOutputSize(w: number, h: number): void {
    if (this.compositeCanvas.width !== w || this.compositeCanvas.height !== h) {
      this.compositeCanvas.width = w;
      this.compositeCanvas.height = h;
    }
  }

  public setSubtitlesEnabled(enabled: boolean): void {
    this.subtitlesEnabled = enabled;
  }

  public setMouthEnabled(enabled: boolean): void {
    this.mouthEnabled = enabled;
  }

  public setSpeechEnv(env: Float32Array | null): void {
    this.speechEnv = env;
  }

  public getDuration(): number {
    return GASILHANE_TOTAL_DURATION;
  }

  public getShots(): ShotRecord[] {
    return GASILHANE_SHOTS.map((s) => ({
      t0: s.start,
      t1: s.end,
      cam: [0, 1.4, 4.2],
      at: [0, 1.1, 0],
      fov: 40,
      creep: 0.04,
      label: s.label,
    }));
  }

  public getSubtitles(): SubtitleRecord[] {
    return GASILHANE_SUBTITLE_CUES.map((c) => {
      const dur = Math.max(0.25, c.end - c.start);
      return {
        t0: c.start,
        t1: c.end,
        text: c.text,
        cps: c.text.length / dur,
      };
    });
  }

  public getStats(): SceneStats {
    const subs = this.getSubtitles();
    const cpsList = subs.map((s) => s.cps);
    const avgCps = cpsList.reduce((a, b) => a + b, 0) / Math.max(1, cpsList.length);
    const maxCps = Math.max(0, ...cpsList);
    return {
      duration: GASILHANE_TOTAL_DURATION,
      shotCount: GASILHANE_SHOTS.length,
      personCount: 4,
      lampCount: 6,
      meshCount: 35,
      subtitleCount: subs.length,
      avgCps,
      maxCps,
      groundingMaxDelta: 0,
      reachTargets: 5,
    };
  }

  public renderAt(t: number): number {
    const clamped = Math.max(0, Math.min(GASILHANE_TOTAL_DURATION, t));
    return renderGasilhaneFrameTo(
      this.ctx,
      this.compositeCanvas.width,
      this.compositeCanvas.height,
      clamped,
      GASILHANE_SHOTS,
      {
        subtitlesEnabled: this.subtitlesEnabled,
        mouthEnabled: this.mouthEnabled,
        speechEnv: this.speechEnv,
      }
    );
  }

  public dispose(): void {
    this.speechEnv = null;
  }
}
