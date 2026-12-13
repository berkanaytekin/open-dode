import React from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import type { PreProductionPlan, ProductionMode, ScenePreset } from '../engine/types';

interface PreProductionPanelProps {
  presets: ScenePreset[];
  selectedPresetId: string;
  plan: PreProductionPlan;
  onSelectPreset: (presetId: string) => void;
  onUpdatePlan: (next: PreProductionPlan) => void;
  onApproveAndBuild: () => void;
}

const MODES: Array<{ id: ProductionMode; name: string; timing: string; desc: string }> = [
  {
    id: 'A_25D',
    name: 'Mod A · Hızlı 2.5D Karikatür',
    timing: '< 30 sn render',
    desc: 'Three.js + #43291c mürekkep konturu + 2D kesit karakterler.',
  },
  {
    id: 'B_HYBRID_CYCLES',
    name: 'Mod B · Hibrit 2.5D + Cycles',
    timing: 'Gerçek sekme ışığı',
    desc: 'Cycles GI sıcak sekme gölgeleri + 2.5D el çizimi çizgileri.',
  },
  {
    id: 'C_PBR_BLENDER',
    name: 'Mod C · Sinematik PBR',
    timing: 'Poly Haven CC0',
    desc: 'Taranmış ahşap/taş PBR dokuları, ACES ışık ve HDRI gökyüzü.',
  },
];

export const PreProductionPanel: React.FC<PreProductionPanelProps> = ({
  presets,
  selectedPresetId,
  plan,
  onSelectPreset,
  onUpdatePlan,
  onApproveAndBuild,
}) => {
  const updateSub = (idx: number, field: 't0' | 't1' | 'text', val: string) => {
    const nextSubs = plan.subtitles.map((s, i) => {
      if (i !== idx) return s;
      if (field === 'text') return { ...s, text: val };
      return { ...s, [field]: Math.max(0, Number(val) || 0) };
    });
    onUpdatePlan({ ...plan, approved: false, subtitles: nextSubs });
  };

  const addSub = () => {
    const lastEnd = plan.subtitles[plan.subtitles.length - 1]?.t1 ?? 0;
    onUpdatePlan({
      ...plan,
      approved: false,
      subtitles: [
        ...plan.subtitles,
        {
          t0: Number(lastEnd.toFixed(1)),
          t1: Number(Math.min(plan.totalDuration, lastEnd + 2.2).toFixed(1)),
          text: 'Yeni sahne repliği.',
        },
      ],
    });
  };

  const removeSub = (idx: number) => {
    onUpdatePlan({
      ...plan,
      approved: false,
      subtitles: plan.subtitles.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Hazır Referans Sahne Seçimi */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-base font-semibold text-[#f3eee7]">
            01. Ön-Prodüksiyon Onay Kapısı
          </h2>
          <span className="text-xs text-[#b5ada2] tabular-nums">
            {plan.approved ? 'Onaylandı · Üretime Hazır' : 'Onay Bekliyor'}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {presets.map((p) => {
            const active = p.id === selectedPresetId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPreset(p.id)}
                className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#25201b] border-[#e59a38] text-[#f3eee7]'
                    : 'bg-[#171513] border-[#2a2622] text-[#c7bfb4] hover:border-[#443d36]'
                }`}
              >
                <div className="text-sm font-semibold truncate">{p.title}</div>
                <div className="text-xs text-[#9c9489] truncate mt-0.5">{p.subtitle}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Üretim Modu Seçimi */}
      <div className="flex flex-col gap-2.5 pt-4 border-t border-[#26221e]">
        <div className="text-xs font-medium text-[#b5ada2]">Üretim Modu</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {MODES.map((m) => {
            const active = plan.mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onUpdatePlan({ ...plan, approved: false, mode: m.id })}
                className={`text-left px-3.5 py-3 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#261f18] border-[#e59a38] text-[#f3eee7]'
                    : 'bg-[#171513] border-[#2a2622] text-[#c7bfb4] hover:border-[#443d36]'
                }`}
              >
                <div className="text-xs font-semibold">{m.name}</div>
                <div className="text-xs text-[#e59a38] mt-0.5 tabular-nums">{m.timing}</div>
                <div className="text-xs text-[#9c9489] mt-1 leading-relaxed">{m.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Hikaye ve Atmosfer Özeti */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-[#26221e]">
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="text-xs font-medium text-[#b5ada2]">Hikaye ve Konsept Özeti</span>
          <textarea
            rows={2}
            value={plan.conceptSummary}
            onChange={(e) =>
              onUpdatePlan({ ...plan, approved: false, conceptSummary: e.target.value })
            }
            className="bg-[#12100e] border border-[#2a2622] rounded-lg px-3 py-2 text-sm text-[#f3eee7] focus:outline-none focus:border-[#e59a38]"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[#b5ada2]">Duygu Tonu & Görsel Metafor</span>
          <input
            type="text"
            value={plan.emotionTone}
            onChange={(e) => onUpdatePlan({ ...plan, approved: false, emotionTone: e.target.value })}
            className="bg-[#12100e] border border-[#2a2622] rounded-lg px-3 py-2 text-xs text-[#f3eee7] focus:outline-none focus:border-[#e59a38]"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[#b5ada2]">Renk Paleti & Atmosfer</span>
          <input
            type="text"
            value={plan.paletteName}
            onChange={(e) => onUpdatePlan({ ...plan, approved: false, paletteName: e.target.value })}
            className="bg-[#12100e] border border-[#2a2622] rounded-lg px-3 py-2 text-xs text-[#f3eee7] focus:outline-none focus:border-[#e59a38]"
          />
        </label>
      </div>

      {/* Çekim (Shot) Listesi ve Karakter Kadrosu */}
      <div className="flex flex-col gap-2.5 pt-4 border-t border-[#26221e]">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#b5ada2]">
            Çekim Listesi ({plan.shots.length} Plan · {plan.totalDuration.toFixed(1)} sn)
          </span>
          <span className="text-[#9c9489]">{plan.characters.map((c) => c.role).join(' · ')}</span>
        </div>
        <div className="rounded-lg border border-[#2a2622] overflow-hidden bg-[#12100e]">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[#1a1815] text-[#9c9489] border-b border-[#2a2622]">
                <th className="py-2 px-3 text-left font-medium">#</th>
                <th className="py-2 px-2 text-left font-medium">Aralık</th>
                <th className="py-2 px-2 text-left font-medium">Ölçek</th>
                <th className="py-2 px-2 text-left font-medium">Kamera</th>
                <th className="py-2 px-3 text-left font-medium">Eylem</th>
              </tr>
            </thead>
            <tbody>
              {plan.shots.map((s, idx) => (
                <tr key={idx} className="border-b border-[#201d1a] last:border-b-0">
                  <td className="py-2 px-3 font-mono tabular-nums text-[#9c9489]">{idx + 1}</td>
                  <td className="py-2 px-2 font-mono tabular-nums text-[#e59a38] whitespace-nowrap">
                    {s.t0.toFixed(1)}–{s.t1.toFixed(1)}s
                  </td>
                  <td className="py-2 px-2 text-[#f3eee7] whitespace-nowrap">{s.scale}</td>
                  <td className="py-2 px-2 text-[#b5ada2] whitespace-nowrap">{s.cameraMove}</td>
                  <td className="py-2 px-3 text-[#c7bfb4]">{s.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Zamanlanmış Altyazı ve 15-20 CPS Okuma Hızı Kontrolü */}
      <div className="flex flex-col gap-2.5 pt-4 border-t border-[#26221e]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#b5ada2]">
            Zamanlanmış Altyazılar (%70 Yükseklik · Hedef 15–20 CPS)
          </span>
          <button
            type="button"
            onClick={addSub}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#1f1c19] hover:bg-[#2a2521] border border-[#35302a] text-[#f3eee7] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Replik Ekle</span>
          </button>
        </div>

        <div className="flex flex-col gap-2">
          {plan.subtitles.map((sub, idx) => {
            const span = Math.max(0.2, sub.t1 - sub.t0);
            const cps = sub.text.trim().length / span;
            const cpsOk = cps >= 12 && cps <= 21;
            return (
              <div
                key={idx}
                className="grid grid-cols-[64px_64px_1fr_84px_32px] gap-2 items-center bg-[#12100e] border border-[#2a2622] rounded-lg p-2"
              >
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  value={sub.t0}
                  onChange={(e) => updateSub(idx, 't0', e.target.value)}
                  aria-label="Başlangıç"
                  className="bg-[#1a1815] border border-[#302b26] rounded px-2 py-1 text-xs font-mono tabular-nums text-[#f3eee7]"
                />
                <input
                  type="number"
                  step={0.1}
                  min={0.2}
                  value={sub.t1}
                  onChange={(e) => updateSub(idx, 't1', e.target.value)}
                  aria-label="Bitiş"
                  className="bg-[#1a1815] border border-[#302b26] rounded px-2 py-1 text-xs font-mono tabular-nums text-[#f3eee7]"
                />
                <input
                  type="text"
                  value={sub.text}
                  onChange={(e) => updateSub(idx, 'text', e.target.value)}
                  aria-label="Altyazı Metni"
                  className="bg-[#1a1815] border border-[#302b26] rounded px-2.5 py-1 text-xs text-[#f3eee7]"
                />
                <span
                  className={`text-xs font-mono tabular-nums text-right ${
                    cpsOk ? 'text-[#86efac]' : 'text-[#fbbf24]'
                  }`}
                >
                  {cps.toFixed(1)} CPS
                </span>
                <button
                  type="button"
                  onClick={() => removeSub(idx)}
                  aria-label="Repliği sil"
                  className="p-1 text-[#9c9489] hover:text-[#f87171] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Onay ve Derleme Aksiyonu */}
      <div className="pt-4 border-t border-[#26221e] flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[#9c9489]">
          Onayladığınızda plan deterministik <span className="font-mono text-[#e59a38]">scene.js</span> koduna dönüştürülüp 3B sahnede derlenir.
        </div>
        <button
          type="button"
          onClick={onApproveAndBuild}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[#e59a38] hover:bg-[#f0aa4c] text-[#17120c] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Check className="w-4 h-4" />
          <span>Planı Onayla ve Sahneyi Derle</span>
        </button>
      </div>
    </div>
  );
};
