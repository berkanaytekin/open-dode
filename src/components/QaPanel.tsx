import React, { useEffect, useState } from 'react';
import { Camera, CheckCircle2, Download, Grid2x2, AlertCircle } from 'lucide-react';
import type { ContactSheetData, StillCapture } from '../engine/types';

interface QaPanelProps {
  duration: number;
  stills: StillCapture[];
  contactSheet: ContactSheetData | null;
  onCaptureStills: (timestamps: number[]) => void;
  onGenerateContactSheet: () => void;
  onSeekTo: (t: number) => void;
}

export const QaPanel: React.FC<QaPanelProps> = ({
  duration,
  stills,
  contactSheet,
  onCaptureStills,
  onGenerateContactSheet,
  onSeekTo,
}) => {
  const [stampInput, setStampInput] = useState<string>(
    duration > 30 ? '11.4, 38.5, 81.5, 108.2, 113.5, 124.5' : '0.5, 2.8, 5.2, 7.9'
  );

  useEffect(() => {
    setStampInput(
      duration > 30 ? '11.4, 38.5, 81.5, 108.2, 113.5, 124.5' : '0.5, 2.8, 5.2, 7.9'
    );
  }, [duration]);

  const handleCapture = () => {
    const parsed = stampInput
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n >= 0 && n <= duration);
    const finalTimes = parsed.length
      ? parsed.slice(0, 6)
      : [0.5, duration * 0.3, duration * 0.6, Math.max(0.5, duration - 0.8)];
    onCaptureStills(finalTimes);
  };

  const downloadDataUrl = (url: string, name: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Adım 1: Kritik Kare (Still) Ön İzlemesi */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[#f3eee7]">
              Adım 1 · Kritik Kare (Still) Ön İzlemesi
            </h2>
            <p className="text-xs text-[#9c9489] mt-0.5">
              Plan başlangıçlarını, el uzatma anlarını ve altyazı girişlerini tekil PNG olarak inceleyin.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={stampInput}
            onChange={(e) => setStampInput(e.target.value)}
            aria-label="Kritik kare saniyeleri"
            placeholder="0.5, 2.8, 5.2, 7.9"
            className="flex-1 min-w-[200px] bg-[#12100e] border border-[#2a2622] rounded-lg px-3 py-2 text-xs font-mono tabular-nums text-[#f3eee7] focus:outline-none focus:border-[#e59a38]"
          />
          <button
            type="button"
            onClick={handleCapture}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#e59a38] hover:bg-[#f0aa4c] text-[#17120c] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Kritik Kareleri Yakala</span>
          </button>
        </div>

        {stills.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {stills.map((st, idx) => (
              <div
                key={`${st.t}-${idx}`}
                className="rounded-lg border border-[#2a2622] bg-[#12100e] overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onSeekTo(st.t)}
                  className="aspect-[9/16] w-full overflow-hidden cursor-pointer bg-[#090807]"
                >
                  <img
                    src={st.dataUrl}
                    alt={`Kare ${st.t.toFixed(2)}s`}
                    className="w-full h-full object-cover"
                  />
                </button>
                <div className="p-2 flex items-center justify-between gap-1 text-xs">
                  <span className="font-mono tabular-nums text-[#e59a38]">{st.t.toFixed(2)}s</span>
                  <button
                    type="button"
                    onClick={() => downloadDataUrl(st.dataUrl, `still-${st.t.toFixed(2)}s.png`)}
                    className="text-[#c7bfb4] hover:text-[#f3eee7] cursor-pointer"
                    title="PNG İndir"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-[#2d2823] bg-[#12100e] p-4 text-xs text-[#9c9489]">
            Henüz kritik kare yakalanmadı. Zaman damgalarını girip &quot;Kritik Kareleri Yakala&quot; butonuna basın.
          </div>
        )}
      </div>

      {/* Adım 2: 5x4 Prova Tablosu (Contact Sheet) ve QA Kontrol Listesi */}
      <div className="flex flex-col gap-3 pt-4 border-t border-[#26221e]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#f3eee7]">
              Adım 2 · 5×4 Prova Tablosu (Contact Sheet) & QA
            </h2>
            <p className="text-xs text-[#9c9489] mt-0.5">
              20 karelik 1350×1920 prova tablosu üretir ve ayak teması, reach(), güvenli alan ve kontur ayrımını denetler.
            </p>
          </div>
          <button
            type="button"
            onClick={onGenerateContactSheet}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#1f1c19] hover:bg-[#2b2622] border border-[#3a342e] text-[#f3eee7] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Grid2x2 className="w-3.5 h-3.5 text-[#e59a38]" />
            <span>5×4 Prova Tablosu Oluştur</span>
          </button>
        </div>

        {contactSheet && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {contactSheet.checks.map((chk) => (
                <div
                  key={chk.id}
                  className="rounded-lg border border-[#2a2622] bg-[#12100e] px-3 py-2.5 flex items-start gap-2.5"
                >
                  {chk.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-[#86efac] shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-[#fbbf24] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#f3eee7]">
                      {chk.label} · {chk.passed ? 'Geçti' : 'Kontrol Gerekli'}
                    </div>
                    <div className="text-xs text-[#9c9489] mt-0.5">{chk.detail}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-[#2a2622] bg-[#12100e] p-3 flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-xs text-[#b5ada2]">
                <span>5×4 Prova Tablosu (1350×1920 · {contactSheet.createdAt})</span>
                <button
                  type="button"
                  onClick={() => downloadDataUrl(contactSheet.dataUrl, 'contact_sheet_5x4.png')}
                  className="inline-flex items-center gap-1.5 text-[#e59a38] hover:underline cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PNG İndir</span>
                </button>
              </div>
              <img
                src={contactSheet.dataUrl}
                alt="5x4 Prova Tablosu"
                className="w-full rounded border border-[#26221e]"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
