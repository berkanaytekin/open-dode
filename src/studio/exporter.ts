import { renderMixedAudioBuffer } from './audio';
import { FPS, LOGICAL_H, LOGICAL_W, MAX_VIDEO_DURATION, SUBTITLE_CUES } from './data';
import { makeOffscreen, renderCoverTo, renderFrameTo } from './renderer';
import type { CoverConfig, ExportProgress, RenderOptions, ShotDef } from './types';

export interface Mp4ExportParams {
  outW: number;
  outH: number;
  duration: number;
  shots: ShotDef[];
  renderOpts: RenderOptions;
  audioBuffer: AudioBuffer | null;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  isCancelled: () => boolean;
  onProgress: (p: ExportProgress) => void;
}

export function exportCoverPNG(cover: CoverConfig) {
  const c = makeOffscreen(LOGICAL_W, LOGICAL_H);
  const ctx = c.getContext('2d', { alpha: false })!;
  renderCoverTo(ctx, LOGICAL_W, LOGICAL_H, cover);
  c.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `toros-yaylasi-bolum-${cover.episode}-kapak-1080x1920.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, 'image/png');
}

export async function exportMP4Video(params: Mp4ExportParams): Promise<number> {
  const {
    outW,
    outH,
    duration: rawDuration,
    shots,
    renderOpts,
    audioBuffer,
    musicEnabled,
    sfxEnabled,
    isCancelled,
    onProgress,
  } = params;
  const duration = Math.min(rawDuration, MAX_VIDEO_DURATION);

  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') {
    throw new Error(
      'Tarayıcınız WebCodecs (VideoEncoder/AudioEncoder) desteklemiyor. Güncel Chrome veya Edge kullanın ya da HTML İndir seçeneğini kullanın.'
    );
  }

  onProgress({ pct: 2, label: 'MP4 kodlayıcı yükleniyor...' });

  let videoEncoder: VideoEncoder | null = null;
  let audioEncoder: AudioEncoder | null = null;

  try {
    const modUrl = 'https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.2/build/mp4-muxer.mjs';
    const { Muxer, ArrayBufferTarget } = await import(/* @vite-ignore */ modUrl);

    const candidates = ['avc1.64002a', 'avc1.4d402a', 'avc1.640028', 'avc1.4d4028', 'avc1.42e028'];
    let chosenCodec: string | null = null;
    for (const codec of candidates) {
      const res = await VideoEncoder.isConfigSupported({
        codec,
        width: outW,
        height: outH,
        bitrate: outW >= 1080 ? 6_500_000 : 3_500_000,
        framerate: FPS,
      });
      if (res.supported) {
        chosenCodec = codec;
        break;
      }
    }
    if (!chosenCodec) throw new Error('Bu çözünürlük için uygun H.264 profili bulunamadı.');

    const audioSupport = await AudioEncoder.isConfigSupported({
      codec: 'mp4a.40.2',
      numberOfChannels: 2,
      sampleRate: 48000,
      bitrate: 192_000,
    });
    if (!audioSupport.supported) throw new Error('Tarayıcı AAC ses kodlamasını desteklemiyor.');

    onProgress({ pct: 5, label: 'Ses miksajı hazırlanıyor...' });
    const mixedAudio = await renderMixedAudioBuffer(
      duration,
      audioBuffer,
      renderOpts.speechEnv,
      musicEnabled,
      sfxEnabled
    );

    const muxer = new Muxer({
      target: new ArrayBufferTarget(),
      video: { codec: 'avc', width: outW, height: outH },
      audio: { codec: 'aac', numberOfChannels: 2, sampleRate: 48000 },
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset',
    });

    let encError: Error | null = null;
    videoEncoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (e) => {
        encError = e;
      },
    });
    videoEncoder.configure({
      codec: chosenCodec,
      width: outW,
      height: outH,
      bitrate: outW >= 1080 ? 6_500_000 : 3_500_000,
      framerate: FPS,
    });

    audioEncoder = new AudioEncoder({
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

    const exportCanvas = makeOffscreen(outW, outH);
    const eCtx = exportCanvas.getContext('2d', { alpha: false })!;
    const totalFrames = Math.ceil(duration * FPS);
    const frameDurUs = Math.round(1_000_000 / FPS);

    for (let i = 0; i < totalFrames; i++) {
      if (isCancelled() || encError) break;
      const t = i / FPS;
      renderFrameTo(eCtx, outW, outH, t, shots, renderOpts);

      while (videoEncoder.encodeQueueSize > 8 && !isCancelled()) {
        await new Promise((r) => setTimeout(r, 10));
      }
      const vf = new VideoFrame(exportCanvas, {
        timestamp: Math.round(t * 1_000_000),
        duration: frameDurUs,
      });
      videoEncoder.encode(vf, { keyFrame: i % (FPS * 2) === 0 });
      vf.close();

      if (i % 4 === 0 || i === totalFrames - 1) {
        const pct = 6 + Math.round(((i + 1) / totalFrames) * 82);
        onProgress({ pct, label: `Kare işleniyor: ${i + 1} / ${totalFrames}` });
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    if (isCancelled()) throw new Error('Dışa aktarma iptal edildi.');
    if (encError) throw encError;

    onProgress({ pct: 90, label: 'Ses kodlanıyor...' });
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
      while (audioEncoder.encodeQueueSize > 8) {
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

    onProgress({ pct: 96, label: 'MP4 paketleniyor...' });
    await videoEncoder.flush();
    await audioEncoder.flush();
    videoEncoder.close();
    audioEncoder.close();
    muxer.finalize();

    const blob = new Blob([muxer.target.buffer], { type: 'video/mp4' });
    if (blob.size < 1024) throw new Error('Oluşturulan MP4 dosyası boş.');

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `toros-yaylasi-bolum-${renderOpts.episodeNumber}-${outW}x${outH}.mp4`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);

    onProgress({ pct: 100, label: 'Tamamlandı!' });
    return blob.size;
  } finally {
    try {
      if (videoEncoder && videoEncoder.state !== 'closed') videoEncoder.close();
    } catch {
      // ignore cleanup error
    }
    try {
      if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
    } catch {
      // ignore cleanup error
    }
  }
}

export function triggerHtmlDownload(shots: ShotDef[], duration: number, episodeNumber: number) {
  const safeShotsJson = JSON.stringify(shots).replace(/</g, '\\u003c');
  const safeSubsJson = JSON.stringify(SUBTITLE_CUES).replace(/</g, '\\u003c');
  const scriptClose = '</scr' + 'ipt>';
  const html = `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Toros Yaylası — Bölüm ${episodeNumber} (9:16)</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#070a14;color:#f2efe9;font-family:"Segoe UI",system-ui,sans-serif;min-height:100vh;display:flex;justify-content:center;padding:18px}
  .wrap{width:100%;max-width:1060px;display:grid;grid-template-columns:minmax(290px,380px) 1fr;gap:18px;align-items:start}
  @media(max-width:860px){.wrap{grid-template-columns:1fr}}
  .panel{background:#121728;border:1px solid #262f4d;border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:12px}
  .frame{width:100%;aspect-ratio:9/16;background:#040711;border-radius:10px;overflow:hidden;border:1px solid #2a3454}
  canvas{width:100%;height:100%;display:block}
  .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  button,label.btn{border:1px solid #303b60;background:#1a2138;color:#f2efe9;font-weight:600;font-size:13px;padding:8px 14px;border-radius:8px;cursor:pointer}
  button.primary{background:#ffd478;color:#14110a;border-color:#ffd478}
  button.accent{background:#d62839;color:#ffffff;border-color:#d62839}
  input[type=file]{display:none}
  .meta{font-size:13px;color:#9da8c8;font-variant-numeric:tabular-nums}
  .seek{display:flex;align-items:center;gap:10px}
  .seek input{flex:1;accent-color:#ffd478}
</style>
</head>
<body>
<div class="wrap">
  <div class="panel">
    <div class="frame"><canvas id="stage" width="1080" height="1920"></canvas></div>
    <div class="meta" id="shotMeta">Bölüm ${episodeNumber} · Sahne 1 / ${shots.length} · 0.00 sn</div>
  </div>
  <div class="panel">
    <div style="font-size:18px;font-weight:700">Toros Yaylası · SEN SEÇ — Bölüm ${episodeNumber}</div>
    <div class="meta" id="audioMeta">Ses yüklenebilir (.wav/.mp3) · ${duration.toFixed(2)} sn</div>
    <div class="row">
      <label class="btn" for="mediaIn">Ses / Video Yükle</label>
      <input id="mediaIn" type="file" accept="audio/*,video/*">
      <button class="primary" id="playBtn">Oynat</button>
      <button id="restartBtn">Yeniden Başlat</button>
      <button id="muteBtn">Sesi Kapat</button>
    </div>
    <div class="seek">
      <input id="seekBar" type="range" min="0" max="${duration.toFixed(3)}" step="0.01" value="0">
      <span class="meta" id="timeTxt">00:00.0 / ${duration.toFixed(1)}s</span>
    </div>
    <div class="row">
      <label class="meta"><input type="checkbox" id="subChk" checked> Altyazılar (SEN SEÇ)</label>
      <label class="meta"><input type="checkbox" id="mouthChk" checked> Ağız Efekti</label>
    </div>
    <div class="row">
      <button class="accent" id="exp1080">MP4 İndir (1080×1920)</button>
      <button id="exp720">Taslak MP4 İndir (720×1280)</button>
    </div>
    <div class="meta" id="statusTxt">Kare 0 hazır.</div>
  </div>
</div>
<script>
(()=>{
  const SHOTS=${safeShotsJson};
  const SUBS=${safeSubsJson};
  const EP=${episodeNumber};
  window.DURATION=${duration};
  const W=1080,H=1920,INK='#100E16';
  const stage=document.getElementById('stage'),ctx=stage.getContext('2d',{alpha:false});
  const playBtn=document.getElementById('playBtn'),restartBtn=document.getElementById('restartBtn'),muteBtn=document.getElementById('muteBtn');
  const seekBar=document.getElementById('seekBar'),timeTxt=document.getElementById('timeTxt'),shotMeta=document.getElementById('shotMeta');
  const mediaIn=document.getElementById('mediaIn'),audioMeta=document.getElementById('audioMeta'),statusTxt=document.getElementById('statusTxt');
  const mouthChk=document.getElementById('mouthChk'),subChk=document.getElementById('subChk');
  let playing=false,t=0,muted=false,audioBuf=null,ac=null,playStartCtx=0,playStartOff=0,raf=0,nodes=[];
  const clamp=(v,a,b)=>v<a?a:v>b?b:v;
  function drawFrame(g,cw,ch,time){
    g.save();g.scale(cw/W,ch/H);
    let shot=SHOTS[SHOTS.length-1],idx=SHOTS.length-1;
    for(let i=0;i<SHOTS.length;i++)if(time>=SHOTS[i].start&&time<SHOTS[i].end){shot=SHOTS[i];idx=i;break;}
    g.fillStyle='#080C1B';g.fillRect(0,0,W,H);
    g.fillStyle='#8DA2C2';g.fillRect(0,1360,W,560);
    if(time<=3.4){g.fillStyle='#D62839';g.fillRect(58,62,232,68);g.fillStyle='#FFF';g.font='900 38px Impact,sans-serif';g.textAlign='center';g.fillText('BÖLÜM '+EP,174,108);}
    if(subChk.checked){
      let c=null;for(let i=0;i<SUBS.length;i++)if(time>=SUBS[i].start&&time<=SUBS[i].end){c=SUBS[i];break;}
      if(c){g.font='900 54px Impact,sans-serif';g.textAlign='center';g.lineWidth=14;g.strokeStyle='#05070E';g.fillStyle=c.tone==='red'?'#FF384B':c.tone==='gold'?'#FFD452':'#FFF';g.strokeText(c.text,540,1515,920);g.fillText(c.text,540,1515,920);}
    }
    g.restore();
    return idx;
  }
  window.renderAt=function(sec){
    sec=clamp(sec,0,window.DURATION);
    const idx=drawFrame(ctx,W,H,sec);
    shotMeta.textContent='Bölüm '+EP+' · Sahne '+(idx+1)+' / '+SHOTS.length+' · '+sec.toFixed(2)+' sn';
    seekBar.value=sec.toFixed(2);
    timeTxt.textContent=sec.toFixed(1)+'s / '+window.DURATION.toFixed(1)+'s';
  };
  function stopAudio(){nodes.forEach(n=>{try{n.stop()}catch(_){}});nodes=[];}
  async function startPlay(){
    playing=true;playBtn.textContent='Duraklat';
    if(!ac)ac=new(window.AudioContext||window.webkitAudioContext)();
    if(ac.state==='suspended')await ac.resume();
    stopAudio();
    const now=ac.currentTime+0.02;playStartCtx=now;playStartOff=t;
    if(audioBuf&&!muted){const s=ac.createBufferSource();s.buffer=audioBuf;s.connect(ac.destination);s.start(now,t);nodes.push(s);}
    const tick=()=>{
      if(!playing)return;
      t=playStartOff+(ac.currentTime-playStartCtx);
      if(t>=window.DURATION){t=window.DURATION;window.renderAt(t);playing=false;playBtn.textContent='Oynat';stopAudio();return;}
      window.renderAt(t);raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
  }
  playBtn.onclick=()=>{if(playing){playing=false;playBtn.textContent='Oynat';cancelAnimationFrame(raf);stopAudio();}else startPlay();};
  restartBtn.onclick=()=>{t=0;window.renderAt(0);if(playing)startPlay();};
  muteBtn.onclick=()=>{muted=!muted;muteBtn.textContent=muted?'Sesi Aç':'Sesi Kapat';if(playing)startPlay();};
  seekBar.oninput=()=>{t=Number(seekBar.value)||0;window.renderAt(t);if(playing)startPlay();};
  subChk.onchange=()=>window.renderAt(t);
  mediaIn.onchange=async(e)=>{
    const f=e.target.files[0];if(!f)return;
    try{
      if(!ac)ac=new(window.AudioContext||window.webkitAudioContext)();
      audioBuf=await ac.decodeAudioData(await f.arrayBuffer());
      window.DURATION=audioBuf.duration;seekBar.max=window.DURATION.toFixed(3);
      audioMeta.textContent='Ses hazır ('+audioBuf.duration.toFixed(2)+' sn)';
      statusTxt.textContent=f.name+' yüklendi.';window.renderAt(0);
    }catch(err){statusTxt.textContent='Ses çözülemedi: '+err.message;}
  };
  async function exp(ow,oh){
    if(typeof VideoEncoder==='undefined'){statusTxt.textContent='WebCodecs desteklenmiyor.';return;}
    statusTxt.textContent='MP4 hazırlanıyor...';
    const{Muxer,ArrayBufferTarget}=await import('https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.2/build/mp4-muxer.mjs');
    const muxer=new Muxer({target:new ArrayBufferTarget(),video:{codec:'avc',width:ow,height:oh},fastStart:'in-memory'});
    const ve=new VideoEncoder({output:(c,m)=>muxer.addVideoChunk(c,m),error:e=>{statusTxt.textContent=e.message;}});
    ve.configure({codec:'avc1.4d402a',width:ow,height:oh,bitrate:3500000,framerate:30});
    const c=document.createElement('canvas');c.width=ow;c.height=oh;const g=c.getContext('2d',{alpha:false});
    const frames=Math.ceil(window.DURATION*30);
    for(let i=0;i<frames;i++){
      drawFrame(g,ow,oh,i/30);
      while(ve.encodeQueueSize>8)await new Promise(r=>setTimeout(r,10));
      const vf=new VideoFrame(c,{timestamp:Math.round((i/30)*1e6),duration:33333});
      ve.encode(vf,{keyFrame:i%60===0});vf.close();
    }
    await ve.flush();ve.close();muxer.finalize();
    const b=new Blob([muxer.target.buffer],{type:'video/mp4'});
    const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download='toros-yaylasi-bolum-'+EP+'-'+ow+'x'+oh+'.mp4';a.click();
    statusTxt.textContent='MP4 indirildi.';
  }
  document.getElementById('exp1080').onclick=()=>exp(1080,1920);
  document.getElementById('exp720').onclick=()=>exp(720,1280);
  window.renderAt(0);
})();
${scriptClose}
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `toros-yaylasi-bolum-${episodeNumber}-9x16.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
