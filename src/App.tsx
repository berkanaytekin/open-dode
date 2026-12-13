import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Film,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Subtitles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CodeEditorPanel } from './components/CodeEditorPanel';
import { ExportBridgePanel } from './components/ExportBridgePanel';
import { PreProductionPanel } from './components/PreProductionPanel';
import { QaPanel } from './components/QaPanel';
import { loadAndMixGasilhaneAudio } from './engine/gasilhaneAudio';
import { LookEngine } from './engine/look';
import {
  SCENE_PRESETS,
  compileSceneCode,
  generateSceneCodeFromPlan,
} from './engine/presets';
import { captureStills, exportShortsMP4, generateContactSheet, type StageEngineLike } from './engine/qa';
import { Gasilhane2DEngine } from './studio/gasilhaneEngine';
import type {
  ContactSheetData,
  PreProductionPlan,
  ProductionMode,
  SceneStats,
  StillCapture,
} from './engine/types';

type StudioTab = 'preprod' | 'code' | 'qa' | 'export';

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(1).padStart(4, '0');
  return `${String(m).padStart(2, '0')}:${s}`;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvas2dRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<LookEngine | null>(null);
  const gasilhaneEngineRef = useRef<Gasilhane2DEngine | null>(null);

  const [activeTab, setActiveTab] = useState<StudioTab>('preprod');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(SCENE_PRESETS[0].id);
  const [plan, setPlan] = useState<PreProductionPlan>(() =>
    JSON.parse(JSON.stringify(SCENE_PRESETS[0].plan))
  );
  const [code, setCode] = useState<string>(SCENE_PRESETS[0].code);
  const [mode, setMode] = useState<ProductionMode>(SCENE_PRESETS[0].defaultMode);

  const [compileError, setCompileError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [stats, setStats] = useState<SceneStats>({
    duration: 9.5,
    shotCount: 4,
    personCount: 2,
    lampCount: 2,
    meshCount: 14,
    subtitleCount: 4,
    avgCps: 16.5,
    maxCps: 18.2,
    groundingMaxDelta: 0,
    reachTargets: 2,
  });

  const [currentTime, setCurrentTime] = useState<number>(0);
  const [currentShotIdx, setCurrentShotIdx] = useState<number>(0);
  const [currentShotLabel, setCurrentShotLabel] = useState<string>('Plan 1');
  const [playing, setPlaying] = useState<boolean>(false);
  const [subtitlesEnabled, setSubtitlesEnabled] = useState<boolean>(true);
  const [muted, setMuted] = useState<boolean>(false);
  const [audioLoading, setAudioLoading] = useState<boolean>(false);

  const [stills, setStills] = useState<StillCapture[]>([]);
  const [contactSheet, setContactSheet] = useState<ContactSheetData | null>(null);
  const [exporting, setExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<{ pct: number; label: string }>({
    pct: 0,
    label: '',
  });
  const [statusNote, setStatusNote] = useState<string>(
    '2.5D Three.js sahne motoru hazır. Ön-prodüksiyon planını inceleyip oynatabilirsiniz.'
  );

  const playingRef = useRef<boolean>(false);
  const selectedPresetIdRef = useRef<string>(SCENE_PRESETS[0].id);
  const mutedRef = useRef<boolean>(false);
  const timeRef = useRef<number>(0);
  const loopHandleRef = useRef<number>(0);
  const lastTsRef = useRef<number>(0);
  const cancelExportRef = useRef<boolean>(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioGainRef = useRef<GainNode | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const audioPlayingRef = useRef<boolean>(false);
  const audioStartCtxTimeRef = useRef<number>(0);
  const audioStartOffsetRef = useRef<number>(0);

  const getActiveEngine = useCallback((): StageEngineLike | null => {
    if (selectedPresetIdRef.current === 'gasilhane-nobeti' && gasilhaneEngineRef.current) {
      return gasilhaneEngineRef.current;
    }
    return engineRef.current;
  }, []);

  const renderAtTime = useCallback(
    (t: number) => {
      const engine = getActiveEngine();
      if (!engine) return;
      const dur = engine.getDuration();
      const clamped = Math.max(0, Math.min(dur, t));
      const idx = engine.renderAt(clamped);
      const shots = engine.getShots();
      timeRef.current = clamped;
      setCurrentTime(clamped);
      setCurrentShotIdx(idx);
      setCurrentShotLabel(shots[idx]?.label ?? `Plan ${idx + 1}`);
    },
    [getActiveEngine]
  );

  const compileAndRun = useCallback(
    (source: string, nextMode: ProductionMode, presetIdOverride?: string) => {
      const pid = presetIdOverride ?? selectedPresetIdRef.current;
      if (pid === 'gasilhane-nobeti' && gasilhaneEngineRef.current) {
        const g2d = gasilhaneEngineRef.current;
        const nextStats = g2d.getStats();
        setStats(nextStats);
        setCompileError(null);
        setStills([]);
        setContactSheet(null);
        renderAtTime(0);
        setStatusNote(
          `Toros 2D motoru hazır (${nextStats.duration.toFixed(1)} sn · ${nextStats.shotCount} sahne · dudak senkronu & SEN SEÇ altyazı).`
        );
        return;
      }

      const engine = engineRef.current;
      if (!engine) return;
      try {
        const builder = compileSceneCode(source);
        engine.setMode(nextMode);
        const nextStats = engine.compileFromBuilder(builder);
        setStats(nextStats);
        setCompileError(null);
        setStills([]);
        setContactSheet(null);
        renderAtTime(0);
        setStatusNote(
          `Sahne derlendi (${nextStats.duration.toFixed(1)} sn · ${nextStats.shotCount} plan · ${nextStats.meshCount} geometri).`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setCompileError(msg);
      }
    },
    [renderAtTime]
  );

  // Initialize both LookEngine (3D presets) and Gasilhane2DEngine (Toros-style 2D thriller) once on mount
  useEffect(() => {
    const canvas = canvasRef.current;
    const canvas2d = canvas2dRef.current;
    if (!canvas || !canvas2d) return;

    const handleLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
      playingRef.current = false;
      setPlaying(false);
    };
    const handleRestored = () => {
      setContextLost(false);
      renderAtTime(timeRef.current);
    };
    canvas.addEventListener('webglcontextlost', handleLost);
    canvas.addEventListener('webglcontextrestored', handleRestored);

    const g2d = new Gasilhane2DEngine(canvas2d, 1080, 1920);
    gasilhaneEngineRef.current = g2d;

    const engine = new LookEngine(canvas, 540, 960);
    engineRef.current = engine;
    compileAndRun(SCENE_PRESETS[0].code, SCENE_PRESETS[0].defaultMode, SCENE_PRESETS[0].id);

    return () => {
      cancelAnimationFrame(loopHandleRef.current);
      clearTimeout(loopHandleRef.current);
      audioPlayingRef.current = false;
      if (audioSourceRef.current) {
        try {
          audioSourceRef.current.stop();
          audioSourceRef.current.disconnect();
        } catch {
          // ignore
        }
        audioSourceRef.current = null;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      canvas.removeEventListener('webglcontextlost', handleLost);
      canvas.removeEventListener('webglcontextrestored', handleRestored);
      engine.dispose();
      engineRef.current = null;
      g2d.dispose();
      gasilhaneEngineRef.current = null;
    };
  }, [compileAndRun, renderAtTime]);

  useEffect(() => {
    selectedPresetIdRef.current = selectedPresetId;
    if (selectedPresetId === 'gasilhane-nobeti') {
      void loadAndMixGasilhaneAudio()
        .then((bundle) => {
          audioBufferRef.current = bundle.masterBuffer;
          gasilhaneEngineRef.current?.setSpeechEnv(bundle.speechEnv);
          renderAtTime(timeRef.current);
        })
        .catch(() => {
          // Will retry on Play if offline/transient
        });
    }
  }, [selectedPresetId, renderAtTime]);

  useEffect(() => {
    mutedRef.current = muted;
    if (audioGainRef.current && audioCtxRef.current) {
      audioGainRef.current.gain.setTargetAtTime(muted ? 0 : 1, audioCtxRef.current.currentTime, 0.015);
    }
  }, [muted]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setMode(mode);
    renderAtTime(timeRef.current);
  }, [mode, renderAtTime]);

  useEffect(() => {
    engineRef.current?.setSubtitlesEnabled(subtitlesEnabled);
    gasilhaneEngineRef.current?.setSubtitlesEnabled(subtitlesEnabled);
    renderAtTime(timeRef.current);
  }, [subtitlesEnabled, renderAtTime]);

  const stopAudio = useCallback(() => {
    audioPlayingRef.current = false;
    const src = audioSourceRef.current;
    if (src) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
      audioSourceRef.current = null;
    }
  }, []);

  const stopPlayback = useCallback(() => {
    stopAudio();
    playingRef.current = false;
    setPlaying(false);
    cancelAnimationFrame(loopHandleRef.current);
    clearTimeout(loopHandleRef.current);
  }, [stopAudio]);

  const afterSoftwareDraw = useCallback((cb: () => void) => {
    const engine = engineRef.current;
    if (!engine) return;
    const gl = engine.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!playingRef.current) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          loopHandleRef.current = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          loopHandleRef.current = window.setTimeout(cb, 80);
        }
      };
      loopHandleRef.current = window.setTimeout(poll, 5);
    } else {
      loopHandleRef.current = window.setTimeout(cb, 80);
    }
  }, []);

  const tick = useCallback(() => {
    if (!playingRef.current) return;
    const engine = getActiveEngine();
    if (!engine) return;

    const now = performance.now();
    const dt = Math.min(0.15, (now - lastTsRef.current) / 1000);
    lastTsRef.current = now;

    const ctx = audioCtxRef.current;
    const nextT =
      audioPlayingRef.current && ctx && ctx.state === 'running'
        ? audioStartOffsetRef.current + Math.max(0, ctx.currentTime - audioStartCtxTimeRef.current)
        : timeRef.current + dt;

    const dur = engine.getDuration();
    if (nextT >= dur) {
      renderAtTime(dur);
      stopPlayback();
      return;
    }

    renderAtTime(nextT);
    const isSoftGl =
      selectedPresetIdRef.current !== 'gasilhane-nobeti' && (engineRef.current?.isSoftwareGl ?? false);
    if (isSoftGl) {
      afterSoftwareDraw(tick);
    } else {
      loopHandleRef.current = requestAnimationFrame(tick);
    }
  }, [afterSoftwareDraw, getActiveEngine, renderAtTime, stopPlayback]);

  const togglePlay = async () => {
    if (exporting || audioLoading) return;
    if (playingRef.current) {
      stopPlayback();
      return;
    }
    const engine = getActiveEngine();
    if (!engine) return;
    if (timeRef.current >= engine.getDuration() - 0.05) {
      renderAtTime(0);
    }

    playingRef.current = true;
    setPlaying(true);

    if (selectedPresetIdRef.current === 'gasilhane-nobeti') {
      try {
        if (!audioCtxRef.current) {
          const ctx = new AudioContext();
          const gain = ctx.createGain();
          gain.gain.value = mutedRef.current ? 0 : 1;
          gain.connect(ctx.destination);
          audioCtxRef.current = ctx;
          audioGainRef.current = gain;
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        if (!audioBufferRef.current) {
          setAudioLoading(true);
          setStatusNote('5 ses dosyası ve korku SFX kanalları senkronize ediliyor...');
          const bundle = await loadAndMixGasilhaneAudio();
          audioBufferRef.current = bundle.masterBuffer;
          gasilhaneEngineRef.current?.setSpeechEnv(bundle.speechEnv);
          setAudioLoading(false);
        }
        if (!playingRef.current || selectedPresetIdRef.current !== 'gasilhane-nobeti') {
          setAudioLoading(false);
          return;
        }
        stopAudio();
        const src = ctx.createBufferSource();
        src.buffer = audioBufferRef.current;
        if (audioGainRef.current) {
          src.connect(audioGainRef.current);
        } else {
          src.connect(ctx.destination);
        }
        const offset = Math.max(0, Math.min(engine.getDuration() - 0.05, timeRef.current));
        audioStartCtxTimeRef.current = ctx.currentTime;
        audioStartOffsetRef.current = offset;
        audioPlayingRef.current = true;
        src.start(0, offset);
        audioSourceRef.current = src;
        setStatusNote('5 ses kanalı, 35 sahne ve dudak senkronu aktif oynatılıyor.');
      } catch (err) {
        setAudioLoading(false);
        const msg = err instanceof Error ? err.message : String(err);
        setStatusNote(`Ses senkronizasyonu uyarısı: ${msg}`);
      }
    }

    if (!playingRef.current) return;
    lastTsRef.current = performance.now();
    const isSoftGl =
      selectedPresetIdRef.current !== 'gasilhane-nobeti' && (engineRef.current?.isSoftwareGl ?? false);
    if (isSoftGl) {
      afterSoftwareDraw(tick);
    } else {
      loopHandleRef.current = requestAnimationFrame(tick);
    }
  };

  const handleRestart = () => {
    stopPlayback();
    renderAtTime(0);
  };

  const handleStepShot = (delta: number) => {
    const engine = getActiveEngine();
    if (!engine) return;
    stopPlayback();
    const shots = engine.getShots();
    if (shots.length === 0) return;
    const nextIdx = Math.max(0, Math.min(shots.length - 1, currentShotIdx + delta));
    renderAtTime(shots[nextIdx].t0 + 0.02);
  };

  const handleSelectPreset = (presetId: string) => {
    const preset = SCENE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    stopPlayback();
    selectedPresetIdRef.current = preset.id;
    setSelectedPresetId(preset.id);
    setPlan(JSON.parse(JSON.stringify(preset.plan)));
    setCode(preset.code);
    setMode(preset.defaultMode);
    compileAndRun(preset.code, preset.defaultMode, preset.id);
  };

  const handleApproveAndBuild = () => {
    stopPlayback();
    const approvedPlan: PreProductionPlan = { ...plan, approved: true };
    setPlan(approvedPlan);
    const preset = SCENE_PRESETS.find((p) => p.id === selectedPresetId);
    const generated = generateSceneCodeFromPlan(approvedPlan, preset);
    setCode(generated);
    setMode(approvedPlan.mode);
    compileAndRun(generated, approvedPlan.mode, preset?.id);
    setActiveTab('qa');
  };

  const handleCaptureStills = (timestamps: number[]) => {
    const engine = getActiveEngine();
    if (!engine) return;
    stopPlayback();
    const captured = captureStills(engine, timestamps);
    setStills(captured);
    renderAtTime(timeRef.current);
    setStatusNote(`${captured.length} adet kritik kare PNG önizlemesi yakalandı.`);
  };

  const handleGenerateContactSheet = () => {
    const engine = getActiveEngine();
    if (!engine) return;
    stopPlayback();
    const sheet = generateContactSheet(engine, stats);
    setContactSheet(sheet);
    renderAtTime(timeRef.current);
    setStatusNote('5×4 Prova Tablosu (1350×1920) ve 4 QA denetimi tamamlandı.');
  };

  const handleExportMp4 = async (outW: number, outH: number) => {
    const engine = getActiveEngine();
    if (!engine || exporting) return;
    stopPlayback();
    cancelExportRef.current = false;
    setExporting(true);
    setActiveTab('export');
    setExportProgress({ pct: 0, label: 'MP4 aktarımı başlatılıyor...' });

    try {
      const hasRain = code.includes('rain:') && !code.includes('rain: 0');
      const bytes = await exportShortsMP4(engine, {
        outW,
        outH,
        fps: 30,
        title: plan.title,
        presetId: selectedPresetId,
        hasRain,
        isCancelled: () => cancelExportRef.current,
        onProgress: (pct, label) => setExportProgress({ pct, label }),
      });
      setStatusNote(
        `MP4 (${outW}×${outH} · 30 fps · H.264) indirildi (${(bytes / (1024 * 1024)).toFixed(2)} MB).`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatusNote(`Dışa aktarma durduruldu: ${msg}`);
    } finally {
      setExporting(false);
      renderAtTime(timeRef.current);
    }
  };

  const handleExportBlenderHandoff = async () => {
    const engine = engineRef.current;
    if (!engine) return;
    try {
      const { glbBlob, manifestJson } = await engine.exportBlenderHandoff(plan.title);
      const downloadBlob = (blob: Blob, filename: string) => {
        const u = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = u;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 3000);
      };
      downloadBlob(glbBlob, `${selectedPresetId}_handoff.glb`);
      downloadBlob(
        new Blob([manifestJson], { type: 'application/json' }),
        `${selectedPresetId}_handoff.json`
      );
      setStatusNote('Blender Cycles paketi (.GLB + .JSON) indirildi.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatusNote(`Blender paket hatası: ${msg}`);
    }
  };

  const activePreset = SCENE_PRESETS.find((p) => p.id === selectedPresetId) ?? SCENE_PRESETS[0];

  return (
    <div className="min-h-screen bg-[#0e0d0c] text-[#f3eee7] flex flex-col">
      {/* Top Bar Contract: 3 zones, gap-8, single-line */}
      <header className="border-b border-[#25211d] bg-[#141210]">
        <div className="max-w-[1440px] mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-[#f3eee7] whitespace-nowrap shrink-0"
          >
            Sen Yapardın
          </a>

          <nav className="flex items-center gap-6 overflow-x-auto">
            {(
              [
                { id: 'preprod', label: 'Ön-Prodüksiyon' },
                { id: 'code', label: 'Sahne & Kod' },
                { id: 'qa', label: 'QA & Prova' },
                { id: 'export', label: 'Blender & Çıktı' },
              ] as Array<{ id: StudioTab; label: string }>
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#e59a38] text-[#f3eee7]'
                      : 'border-transparent text-[#9c9489] hover:text-[#e5dfd6]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportMp4(1080, 1920)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[#e59a38] hover:bg-[#f0aa4c] text-[#17120c] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 cursor-pointer"
          >
            <Film className="w-4 h-4" />
            <span>MP4 Dışa Aktar</span>
          </button>
        </div>
      </header>

      {/* Main 1440px Two-Column Studio Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-[410px_1fr] gap-6 items-start">
        {/* Left Anchor: Unobstructed 9:16 Stage + Docked Transport */}
        <section className="bg-[#171513] border border-[#2a2622] rounded-xl p-4 flex flex-col gap-3.5">
          {/* Isolated 9:16 Stage Container (Toros 2D Canvas for Gasilhane, WebGL for 3D presets) */}
          <div className="w-full max-w-[376px] mx-auto aspect-[9/16] bg-[#090807] rounded-lg overflow-hidden border border-[#2d2823] relative">
            <canvas
              ref={canvas2dRef}
              className={selectedPresetId === 'gasilhane-nobeti' ? 'w-full h-full block' : 'hidden'}
            />
            <canvas
              ref={canvasRef}
              className={selectedPresetId === 'gasilhane-nobeti' ? 'hidden' : 'w-full h-full block'}
            />
            {contextLost && selectedPresetId !== 'gasilhane-nobeti' && (
              <div className="absolute inset-0 bg-[#141210] flex items-center justify-center p-6 text-center text-xs text-[#c7bfb4]">
                WebGL bağlamı yeniden başlatılıyor...
              </div>
            )}
          </div>

          {/* Segmented Production Mode Switcher */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#110f0d] border border-[#26221e]">
            {(
              [
                { id: 'A_25D', label: 'Mod A · 2.5D' },
                { id: 'B_HYBRID_CYCLES', label: 'Mod B · Cycles' },
                { id: 'C_PBR_BLENDER', label: 'Mod C · PBR' },
              ] as Array<{ id: ProductionMode; label: string }>
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  mode === m.id
                    ? 'bg-[#2a241d] text-[#e59a38]'
                    : 'text-[#9c9489] hover:text-[#e5dfd6]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Docked Transport Controls */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void togglePlay()}
                disabled={exporting || audioLoading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#e59a38] hover:bg-[#f0aa4c] text-[#17120c] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{audioLoading ? 'Ses...' : playing ? 'Duraklat' : 'Oynat'}</span>
              </button>

              <button
                type="button"
                onClick={handleRestart}
                disabled={exporting}
                aria-label="Başa sar"
                className="p-2 rounded-lg bg-[#1f1c19] hover:bg-[#2a2521] border border-[#322d28] text-[#e5dfd6] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setSubtitlesEnabled((s) => !s)}
                aria-label="Altyazıları aç veya kapat"
                className={`p-2 rounded-lg border cursor-pointer ${
                  subtitlesEnabled
                    ? 'bg-[#262018] border-[#e59a38] text-[#e59a38]'
                    : 'bg-[#1f1c19] border-[#322d28] text-[#9c9489]'
                }`}
              >
                <Subtitles className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
                className={`p-2 rounded-lg border cursor-pointer ${
                  !muted
                    ? 'bg-[#262018] border-[#e59a38] text-[#e59a38]'
                    : 'bg-[#1f1c19] border-[#322d28] text-[#9c9489]'
                }`}
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>

              <div className="ml-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleStepShot(-1)}
                  aria-label="Önceki plan"
                  className="p-2 rounded-lg bg-[#1f1c19] hover:bg-[#2a2521] border border-[#322d28] text-[#e5dfd6] cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStepShot(1)}
                  aria-label="Sonraki plan"
                  className="p-2 rounded-lg bg-[#1f1c19] hover:bg-[#2a2521] border border-[#322d28] text-[#e5dfd6] cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 bg-[#110f0d] border border-[#26221e] rounded-lg px-3 py-2">
              <input
                type="range"
                min={0}
                max={stats.duration}
                step={0.02}
                value={currentTime}
                onChange={(e) => {
                  stopPlayback();
                  renderAtTime(Number(e.target.value));
                }}
                aria-label="Sahne zaman çizelgesi"
                className="flex-1 accent-[#e59a38] cursor-pointer"
              />
              <span className="font-mono text-xs tabular-nums text-[#c7bfb4] min-w-[98px] text-right">
                {fmtTime(currentTime)} / {fmtTime(stats.duration)}
              </span>
            </div>

            {/* Clean unboxed metadata strip (no pills, no pulsing dots) */}
            <div className="flex items-center justify-between text-xs text-[#9c9489] tabular-nums pt-0.5">
              <span className="truncate">
                Plan {currentShotIdx + 1} / {Math.max(1, stats.shotCount)} · {currentShotLabel}
              </span>
              <span className="shrink-0">1080×1920 · 30 fps</span>
            </div>
          </div>
        </section>

        {/* Right Workspace Panel */}
        <section className="bg-[#171513] border border-[#2a2622] rounded-xl p-6 flex flex-col gap-5">
          {activeTab === 'preprod' && (
            <PreProductionPanel
              presets={SCENE_PRESETS}
              selectedPresetId={selectedPresetId}
              plan={plan}
              onSelectPreset={handleSelectPreset}
              onUpdatePlan={setPlan}
              onApproveAndBuild={handleApproveAndBuild}
            />
          )}

          {activeTab === 'code' && (
            <CodeEditorPanel
              fileName={activePreset.fileName}
              code={code}
              compileError={compileError}
              stats={stats}
              onChangeCode={setCode}
              onCompile={() => compileAndRun(code, mode)}
              onResetCode={() => {
                setCode(activePreset.code);
                compileAndRun(activePreset.code, mode);
              }}
            />
          )}

          {activeTab === 'qa' && (
            <QaPanel
              duration={stats.duration}
              stills={stills}
              contactSheet={contactSheet}
              onCaptureStills={handleCaptureStills}
              onGenerateContactSheet={handleGenerateContactSheet}
              onSeekTo={(t) => {
                stopPlayback();
                renderAtTime(t);
              }}
            />
          )}

          {activeTab === 'export' && (
            <ExportBridgePanel
              sceneTitle={plan.title}
              fileName={activePreset.fileName}
              mode={mode}
              duration={stats.duration}
              exporting={exporting}
              exportProgress={exportProgress}
              onExportMp4={(w, h) => void handleExportMp4(w, h)}
              onCancelExport={() => {
                cancelExportRef.current = true;
              }}
              onExportBlenderHandoff={() => void handleExportBlenderHandoff()}
            />
          )}

          <div className="pt-3 border-t border-[#26221e] text-xs text-[#9c9489]">
            {statusNote}
          </div>
        </section>
      </main>
    </div>
  );
}
