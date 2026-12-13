import React, { useState } from 'react';
import { Box, Check, Copy, Download, Film, X } from 'lucide-react';
import type { ProductionMode } from '../engine/types';

interface ExportBridgePanelProps {
  sceneTitle: string;
  fileName: string;
  mode: ProductionMode;
  duration: number;
  exporting: boolean;
  exportProgress: { pct: number; label: string };
  onExportMp4: (w: number, h: number) => void;
  onCancelExport: () => void;
  onExportBlenderHandoff: () => void;
}

export const ExportBridgePanel: React.FC<ExportBridgePanelProps> = ({
  sceneTitle,
  fileName,
  mode,
  duration,
  exporting,
  exportProgress,
  onExportMp4,
  onCancelExport,
  onExportBlenderHandoff,
}) => {
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const cliCommands = [
    {
      label: 'Adım 1 · Kritik Kare (Still) Ön İzlemesi',
      cmd: `node cartoon/make.mjs ${fileName} --stills 0.5,2.8,5.2,7.9 --out out/`,
    },
    {
      label: 'Adım 2 · 2.5D Taslak Render & 5×4 Prova Tablosu',
      cmd: `node cartoon/make.mjs ${fileName} --out out/draft.mp4 && ffmpeg -y -i out/draft.mp4 -vf "fps=2,scale=270:480,tile=5x4" out/contact_sheet.png`,
    },
    {
      label: 'Adım 3 · Hibrit Blender Cycles Işıklandırma (Mod B)',
      cmd: `node cartoon/make.mjs ${fileName} --render blender --out out/final_cycles.mp4`,
    },
    {
      label: 'Adım 4 · ffprobe Teknik Standart Doğrulaması',
      cmd: `ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,pix_fmt -of default=nw=1 out/final.mp4`,
    },
  ];

  const copyCommand = async (label: string, cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(label);
      setTimeout(() => setCopiedCmd(null), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Adım 4: Tarayıcıdan Doğrudan 1080x1920 MP4 Teslimatı */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[#f3eee7]">
              Adım 4 · Nihai MP4 Çıktısı (1080×1920 · 30 fps · H.264)
            </h2>
            <p className="text-xs text-[#9c9489] mt-0.5 tabular-nums">
              Sahne: {sceneTitle} · Süre: {duration.toFixed(1)} sn · Format: yuv420p + AAC 48 kHz
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exporting}
            onClick={() => onExportMp4(1080, 1920)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#e59a38] hover:bg-[#f0aa4c] text-[#17120c] transition-colors disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Film className="w-4 h-4" />
            <span>Nihai MP4 İndir (1080×1920)</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={() => onExportMp4(720, 1280)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-[#1f1c19] hover:bg-[#2b2622] border border-[#35302a] text-[#f3eee7] transition-colors disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Taslak MP4 İndir (720×1280)</span>
          </button>

          {exporting && (
            <button
              type="button"
              onClick={onCancelExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-sm font-medium bg-[#3b1515] hover:bg-[#521e1e] border border-[#732a2a] text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <X className="w-4 h-4" />
              <span>İptal</span>
            </button>
          )}
        </div>

        {exporting && (
          <div className="rounded-lg border border-[#2a2622] bg-[#12100e] p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className="text-[#e5dfd6]">{exportProgress.label}</span>
              <span className="text-[#e59a38] font-semibold">{exportProgress.pct}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#24201c] overflow-hidden">
              <div
                className="h-full bg-[#e59a38] transition-all duration-100"
                style={{ width: `${exportProgress.pct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Adım 3: Blender Cycles Handoff (.GLB + .JSON) */}
      <div className="flex flex-col gap-3 pt-4 border-t border-[#26221e]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#f3eee7]">
              Adım 3 · Blender Cycles & PBR Sahne Köprüsü ({mode === 'C_PBR_BLENDER' ? 'Mod C' : 'Mod B'})
            </h2>
            <p className="text-xs text-[#9c9489] mt-0.5">
              Aktif Three.js sahnesini <span className="font-mono text-[#e59a38]">.glb + .json</span> paketi olarak dışa aktarır (cartoon/handoff.js → light.py).
            </p>
          </div>
          <button
            type="button"
            onClick={onExportBlenderHandoff}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#1f1c19] hover:bg-[#2b2622] border border-[#3a342e] text-[#f3eee7] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Box className="w-4 h-4 text-[#e59a38]" />
            <span>Blender Paketi İndir (.GLB + .JSON)</span>
          </button>
        </div>
      </div>

      {/* Komut Satırı Hattı */}
      <div className="flex flex-col gap-2.5 pt-4 border-t border-[#26221e]">
        <div className="text-xs font-medium text-[#b5ada2]">
          Kurulu Motor Dosyaları & CLI Komutları (cartoon/ · kit/ · examples/)
        </div>
        <div className="flex flex-col gap-2">
          {cliCommands.map((item) => (
            <div
              key={item.label}
              className="rounded-lg border border-[#2a2622] bg-[#12100e] px-3 py-2.5 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#d8d0c5]">{item.label}</div>
                <div className="font-mono text-[11px] text-[#9c9489] truncate mt-0.5">
                  {item.cmd}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void copyCommand(item.label, item.cmd)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#1f1c19] hover:bg-[#2a2521] border border-[#35302a] text-xs text-[#e5dfd6] shrink-0 cursor-pointer"
              >
                {copiedCmd === item.label ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#86efac]" />
                    <span>Kopyalandı</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Kopyala</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
