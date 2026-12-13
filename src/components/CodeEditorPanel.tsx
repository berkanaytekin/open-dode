import React from 'react';
import { Play, RotateCcw } from 'lucide-react';
import type { SceneStats } from '../engine/types';

interface CodeEditorPanelProps {
  fileName: string;
  code: string;
  compileError: string | null;
  stats: SceneStats;
  onChangeCode: (next: string) => void;
  onCompile: () => void;
  onResetCode: () => void;
}

export const CodeEditorPanel: React.FC<CodeEditorPanelProps> = ({
  fileName,
  code,
  compileError,
  stats,
  onChangeCode,
  onCompile,
  onResetCode,
}) => {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-[#f3eee7]">
            02. Sahne DSL Editörü ({fileName})
          </h2>
          <p className="text-xs text-[#9c9489] mt-0.5 tabular-nums">
            {stats.meshCount} geometri · {stats.personCount} karakter · {stats.lampCount} lamba ·{' '}
            {stats.shotCount} plan · {stats.duration.toFixed(1)} sn
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onResetCode}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#1f1c19] hover:bg-[#2a2521] border border-[#35302a] text-[#e5dfd6] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Varsayılana Dön</span>
          </button>
          <button
            type="button"
            onClick={onCompile}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#e59a38] hover:bg-[#f0aa4c] text-[#17120c] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Sahneyi Derle ve Önizle</span>
          </button>
        </div>
      </div>

      {compileError && (
        <div className="rounded-lg border border-[#7f2929] bg-[#291414] px-3.5 py-2.5 text-xs text-[#fca5a5]">
          Derleme hatası: {compileError}
        </div>
      )}

      <textarea
        value={code}
        onChange={(e) => onChangeCode(e.target.value)}
        spellCheck={false}
        aria-label="Sahne Kodu"
        className="w-full min-h-[380px] bg-[#100e0d] border border-[#2a2622] rounded-lg p-3.5 font-mono text-xs leading-relaxed text-[#ece5db] focus:outline-none focus:border-[#e59a38] resize-y"
      />

      <div className="rounded-lg border border-[#2a2622] bg-[#12100e] p-3.5 text-xs text-[#b5ada2] flex flex-col gap-1.5">
        <div className="font-medium text-[#f3eee7]">2.5D Karikatür API Özeti (cartoon/look.js)</div>
        <div className="font-mono text-[11px] leading-relaxed text-[#a89f94]">
          L.scene({'{ dur, bg, ground, edge, bloom, fog, wet, dust, rain, dof }'}) · L.box / L.cyl /
          L.plane / L.lamp · p = L.person(id, opts) → p.face(t, &apos;smirk|happy|tired|shock|down|angry&apos;) ·
          p.walk(t0, t1, x0, z0, x1, z1) · p.reach(t, tx, ty, tz) · L.hands({'{ left, right }'}) ·
          L.shot(t0, t1, {'{ cam, at, fov, creep, punches }'}) · L.sub(t0, t1, text)
        </div>
      </div>
    </div>
  );
};
