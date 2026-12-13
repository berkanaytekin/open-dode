import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const sceneArg = args.find((a) => !a.startsWith('--'));
if (!sceneArg) {
  console.error('Kullanım: node cartoon/make.mjs <scene.js> [--stills 0.5,2.8,5.2] [--render blender] [--out out/]');
  process.exit(1);
}

const getFlag = (name) => {
  const idx = args.indexOf(name);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : null;
};

const stillsArg = getFlag('--stills');
const renderMode = getFlag('--render') || 'three';
const outArg = getFlag('--out') || 'out/draft.mp4';
const outDir = outArg.endsWith('.mp4') ? path.dirname(outArg) : outArg;
fs.mkdirSync(outDir, { recursive: true });

console.log(`[Sen Yapardın] Sahne: ${sceneArg} | Mod: ${renderMode} | Çıktı: ${outArg}`);

if (renderMode === 'blender') {
  const glbPath = path.join(outDir, 'scene_handoff.glb');
  const metaPath = path.join(outDir, 'scene_handoff.json');
  console.log('[Sen Yapardın] Mod B: Blender Cycles path-tracing köprüsü başlatılıyor...');
  try {
    execFileSync('blender', ['-b', '-P', 'cartoon/light.py', '--', glbPath, metaPath, outDir], {
      stdio: 'inherit',
    });
  } catch (err) {
    console.error('Blender bulunamadı veya çalıştırılamadı:', err.message);
    process.exit(1);
  }
}

if (stillsArg) {
  const times = stillsArg.split(',').map((s) => Number(s.trim())).filter((n) => Number.isFinite(n));
  console.log(`[Sen Yapardın] Kritik kare (still) zamanları: ${times.join(', ')}s -> ${outDir}`);
} else {
  console.log('[Sen Yapardın] 1080x1920 @ 30fps H.264 (yuv420p) derleme hattı hazır.');
}
