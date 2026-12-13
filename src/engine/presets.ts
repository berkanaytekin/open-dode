import { GASILHANE_CODE, PLAN_GASILHANE, buildGasilhaneScene } from './gasilhaneScene';
import type { LookAPI, PreProductionPlan, ScenePreset } from './types';

export const MILK_SHOP_CODE = `export default function build(L) {
  L.scene({
    dur: 9.5,
    bg: '#1c2536',
    ground: '#2b241e',
    edge: 1.05,
    bloom: 0.36,
    fog: { color: '#1b2434', density: 0.022 },
    sun: 0.85,
    warm: 0.65,
    wet: true,
    dust: 0.55,
    dof: { focus: 4.8, range: 4.5, blur: 0.45 }
  });

  // Dükkan mimarisi (zengin alt parçalar: duvar, çerçeve, tente, raf, şişeler)
  L.box(5.6, 3.6, 2.4, '#e6d7c1', { x: 0, y: 1.8, z: -2.2, pbrType: 'plaster' });
  L.box(5.9, 0.28, 2.7, '#5a3a28', { x: 0, y: 3.68, z: -2.1, pbrType: 'wood' });
  // Çerçeveli vitrin penceresi ve sıcak iç parıltı
  L.box(3.4, 2.1, 0.14, '#ffd796', { x: 0, y: 1.85, z: -0.96, emissive: '#ffaa45', emissiveIntensity: 0.42 });
  L.box(3.55, 0.14, 0.24, '#3e271b', { x: 0, y: 2.92, z: -0.92, pbrType: 'wood' });
  L.box(3.55, 0.14, 0.24, '#3e271b', { x: 0, y: 0.78, z: -0.92, pbrType: 'wood' });
  // Kırmızı-beyaz çizgili tente parçaları
  for (let i = -2; i <= 2; i++) {
    L.box(0.85, 0.12, 1.05, i % 2 === 0 ? '#a83428' : '#efe5d6', {
      x: i * 0.86, y: 3.12, z: -0.58, rx: 0.28
    });
  }
  // Ahşap tezgah ve süt şişeleri
  L.box(2.5, 0.92, 0.82, '#6d4730', { x: 0.1, y: 0.46, z: -0.45, pbrType: 'wood' });
  L.box(2.62, 0.08, 0.92, '#8b5c3e', { x: 0.1, y: 0.94, z: -0.45, pbrType: 'wood' });
  for (let b = 0; b < 4; b++) {
    L.cyl(0.075, 0.085, 0.34, '#f6f2ea', { x: -0.55 + b * 0.26, y: 1.15, z: -0.42 });
    L.cyl(0.055, 0.055, 0.08, '#c94c38', { x: -0.55 + b * 0.26, y: 1.34, z: -0.42 });
  }
  // Kaldırım ve sokak lambası direği
  L.box(9.5, 0.14, 2.2, '#4a433d', { x: 0, y: 0.07, z: -0.6, pbrType: 'stone' });
  L.cyl(0.07, 0.09, 3.8, '#2b2826', { x: -2.35, y: 1.9, z: 0.65, pbrType: 'metal' });
  L.box(0.45, 0.08, 0.12, '#2b2826', { x: -2.15, y: 3.76, z: 0.65, pbrType: 'metal' });

  L.lamp(-1.95, 3.62, 0.65, '#ffbe66', 3.4);
  L.lamp(0.0, 2.45, -0.5, '#ffd08a', 2.4);

  // Karakterler
  const sutcu = L.person('sutcu', {
    x: 0.15, z: -0.82, scale: 1.0, coat: '#455a64', shirt: '#f4efe6', hair: '#3b2820', apron: true
  });
  sutcu.face(0, 'tired').face(4.2, 'smirk').face(6.8, 'happy');
  sutcu.lean(4.0, 0.08).reach(5.2, -0.22, 1.15, -0.42);

  const cocuk = L.person('cocuk', {
    x: -2.1, z: 0.9, scale: 0.88, flip: true, coat: '#9c4330', shirt: '#efe4d2', hair: '#231712'
  });
  cocuk.walk(0.3, 3.6, -2.1, 0.9, -0.55, 0.35);
  cocuk.face(0, 'down').face(3.8, 'shock').face(6.4, 'happy');
  cocuk.reach(5.4, -0.22, 1.15, -0.42);

  // Birinci şahıs (POV) bardak tutan eller (Plan 4'te)
  L.hands({
    left: { x: 0.32, y: 0.88, hold: 'coin', sleeve: '#9c4330', t0: 6.4, t1: 9.5 },
    right: { x: 0.68, y: 0.84, hold: 'cup', sleeve: '#9c4330', t0: 6.4, t1: 9.5 }
  });

  // Çekim listesi
  L.shot(0.0, 2.6, { cam: [0.2, 2.1, 5.2], at: [-0.2, 1.35, -0.4], fov: 42, creep: 0.05, label: 'Genel · Gece Sütçüsü' });
  L.shot(2.6, 5.0, { cam: [-1.4, 1.45, 3.0], at: [-0.35, 1.15, 0.15], fov: 38, creep: 0.06, punches: [[3.8, 0.25]], label: 'Orta · Tezgaha Yaklaşım' });
  L.shot(5.0, 6.4, { cam: [0.55, 1.52, 1.65], at: [-0.15, 1.18, -0.45], fov: 34, creep: 0.07, punches: [[5.4, 0.35]], label: 'Yakın · Süt Şişesi Uzatma' });
  L.shot(6.4, 9.5, { cam: [-0.25, 1.42, 1.2], at: [0.12, 1.28, -0.82], fov: 40, creep: 0.04, label: 'POV · Sıcak Süt ve Gülümseme' });

  // Zamanlanmış altyazılar (15-20 CPS okunaklı tempo)
  L.sub(0.3, 2.5, 'Gece yarısı tek açık cam burasıydı.');
  L.sub(2.7, 4.9, 'Cebimdeki son bozukluğu tezgaha koydum.');
  L.sub(5.0, 6.4, 'Eksik dedim, ustam gülümsedi.');
  L.sub(6.5, 9.2, 'Bazen bir bardak süt her şeyi kurtarır.');
}`;

export const NIGHT_BAKER_CODE = `export default function build(L) {
  L.scene({
    dur: 10.5,
    bg: '#131b26',
    ground: '#222024',
    edge: 1.0,
    bloom: 0.42,
    fog: { color: '#141d28', density: 0.028 },
    sun: 0.55,
    warm: 0.72,
    wet: true,
    rain: 0.75,
    dust: 0.3,
    dof: { focus: 4.2, range: 4.0, blur: 0.42 }
  });

  // Taş fırın cephesi ve sıcak ekmek rafları
  L.box(6.2, 3.8, 2.2, '#8b735c', { x: 0, y: 1.9, z: -2.4, pbrType: 'stone' });
  L.box(3.8, 2.2, 0.2, '#ffb65c', { x: 0, y: 1.75, z: -1.25, emissive: '#ff8a2b', emissiveIntensity: 0.52 });
  L.box(4.0, 0.16, 0.28, '#3b2619', { x: 0, y: 2.86, z: -1.2, pbrType: 'wood' });

  // Ekmek rafları ve somunlar
  for (let s = 0; s < 2; s++) {
    L.box(2.8, 0.08, 0.5, '#68422a', { x: 0, y: 1.2 + s * 0.52, z: -1.05, pbrType: 'wood' });
    for (let k = -2; k <= 2; k++) {
      L.cyl(0.14, 0.16, 0.14, '#d18238', { x: k * 0.48, y: 1.31 + s * 0.52, z: -1.02 });
    }
  }

  // Ön tezgah ve taş eşik
  L.box(2.6, 0.88, 0.75, '#593926', { x: 0.1, y: 0.44, z: -0.35, pbrType: 'wood' });
  L.box(10.0, 0.14, 2.4, '#36343a', { x: 0, y: 0.07, z: -0.7, pbrType: 'stone' });
  L.cyl(0.06, 0.08, 3.6, '#242428', { x: 2.2, y: 1.8, z: 0.7, pbrType: 'metal' });

  L.lamp(2.0, 3.45, 0.7, '#ffaa4c', 3.2);
  L.lamp(0, 2.4, -0.7, '#ff9d3b', 3.0);

  const firinci = L.person('firinci', {
    x: 0.1, z: -0.78, scale: 1.04, coat: '#4e3f35', shirt: '#f2ece1', hair: '#2e221b', apron: true, hat: true
  });
  firinci.face(0, 'tired').face(4.6, 'smirk').face(7.2, 'happy');
  firinci.lean(4.5, 0.09).reach(5.6, -0.1, 1.08, -0.35);

  const yolcu = L.person('yolcu', {
    x: -2.4, z: 1.0, scale: 0.98, flip: true, coat: '#2f455c', shirt: '#d9dfe6', hair: '#1d1918'
  });
  yolcu.walk(0.4, 3.8, -2.4, 1.0, -0.58, 0.45);
  yolcu.face(0, 'down').face(4.8, 'shock').face(7.6, 'happy');
  yolcu.wave(4.0, 4.7).reach(5.8, -0.1, 1.08, -0.35);

  L.hands({
    left: { x: 0.28, y: 0.86, hold: 'bag', sleeve: '#2f455c', t0: 7.4, t1: 10.5 },
    right: { x: 0.72, y: 0.85, hold: 'bread', sleeve: '#2f455c', t0: 7.4, t1: 10.5 }
  });

  L.shot(0.0, 2.8, { cam: [-0.8, 2.05, 5.4], at: [0.0, 1.35, -0.6], fov: 44, creep: 0.05, label: 'Genel · Yağmurlu 04:00 Fırını' });
  L.shot(2.8, 5.4, { cam: [-1.5, 1.48, 3.1], at: [-0.25, 1.2, 0.0], fov: 38, creep: 0.06, label: 'Orta · Yağmur Altında Adımlar' });
  L.shot(5.4, 7.4, { cam: [0.65, 1.48, 1.7], at: [-0.08, 1.15, -0.35], fov: 35, creep: 0.07, punches: [[5.8, 0.3]], label: 'Yakın · Sıcak Somun Uzatma' });
  L.shot(7.4, 10.5, { cam: [-0.2, 1.44, 1.25], at: [0.1, 1.32, -0.78], fov: 40, creep: 0.04, label: 'POV · Taze Ekmek ve Selam' });

  L.sub(0.35, 2.7, 'Saat dörtte herkes uyurken fırın yanar.');
  L.sub(2.9, 5.3, 'Yağmurdan kaçıp sıcak cama sığındım.');
  L.sub(5.5, 7.3, 'Usta ilk somunu elime tutuşturdu.');
  L.sub(7.5, 10.2, 'Sabahın ilk ışığı bir ekmekte saklı.');
}`;

export const FIVE_CENTS_CODE = `export default function build(L) {
  L.scene({
    dur: 10.0,
    bg: '#384654',
    ground: '#4a4138',
    edge: 0.0,
    bloom: 0.22,
    fog: { color: '#3b4856', density: 0.016 },
    sun: 1.35,
    warm: 0.8,
    wet: false,
    dust: 0.45,
    dof: { focus: 3.8, range: 4.5, blur: 0.35 }
  });

  // Mod C: Gerçekçi PBR taş avlu, ahşap kepenk ve bakkal tezgahı
  L.box(6.4, 3.8, 2.0, '#c8b49b', { x: 0, y: 1.9, z: -2.2, pbrType: 'plaster', rough: 0.85 });
  L.box(6.7, 0.32, 2.3, '#6e452b', { x: 0, y: 3.85, z: -2.1, pbrType: 'wood', rough: 0.72 });
  L.box(2.4, 2.0, 0.16, '#3a2619', { x: -1.4, y: 1.4, z: -1.16, pbrType: 'wood' });
  L.box(2.4, 2.0, 0.16, '#3a2619', { x: 1.4, y: 1.4, z: -1.16, pbrType: 'wood' });

  // Taş basamaklar ve ahşap tezgah
  L.box(7.2, 0.18, 1.8, '#6e655c', { x: 0, y: 0.09, z: -0.9, pbrType: 'stone' });
  L.box(2.4, 0.92, 0.78, '#784e32', { x: 0, y: 0.46, z: -0.25, pbrType: 'wood', rough: 0.65 });
  L.cyl(0.18, 0.18, 0.06, '#d9a441', { x: -0.2, y: 0.95, z: -0.15, metal: 0.85, rough: 0.25 });

  L.lamp(0.0, 2.8, -0.8, '#ffd48a', 2.6);

  const esnaf = L.person('esnaf', {
    x: 0.25, z: -0.7, scale: 1.02, coat: '#5c4b3b', shirt: '#ece2d0', hair: '#5a5048', apron: true
  });
  esnaf.face(0, 'smirk').face(3.6, 'shock').face(6.8, 'happy');
  esnaf.reach(5.0, -0.2, 0.96, -0.15);

  const genc = L.person('genc', {
    x: -1.9, z: 0.9, scale: 0.96, flip: true, coat: '#3c5368', shirt: '#f0e7d8', hair: '#1f1916'
  });
  genc.walk(0.3, 3.4, -1.9, 0.9, -0.45, 0.35);
  genc.face(0, 'tired').face(4.2, 'down').face(7.0, 'happy');
  genc.reach(4.9, -0.2, 0.96, -0.15);

  L.shot(0.0, 2.7, { cam: [0.4, 1.95, 5.1], at: [0, 1.25, -0.5], fov: 40, creep: 0.05, label: 'PBR Genel · Taş Avlu' });
  L.shot(2.7, 5.4, { cam: [-1.25, 1.45, 2.8], at: [-0.2, 1.1, 0.0], fov: 36, creep: 0.06, label: 'PBR Orta · Beş Kuruş Eksik' });
  L.shot(5.4, 7.6, { cam: [0.5, 1.38, 1.6], at: [-0.1, 1.0, -0.2], fov: 32, creep: 0.06, punches: [[5.6, 0.3]], label: 'PBR Yakın · Pirinç Bozukluk' });
  L.shot(7.6, 10.0, { cam: [-0.45, 1.5, 2.3], at: [0.1, 1.3, -0.5], fov: 38, creep: 0.04, label: 'PBR Final · Güven Köprüsü' });

  L.sub(0.3, 2.6, 'Eski taş avluda altın saat ışığı vururdu.');
  L.sub(2.8, 5.3, 'Cebinden çıkan beş kuruş yetmiyordu.');
  L.sub(5.5, 7.5, 'Esnaf bozukluğu geri itti, helal olsun dedi.');
  L.sub(7.7, 9.8, 'İyilik her zaman tam hesapla ölçülmez.');
}`;

const PLAN_MILK_SHOP: PreProductionPlan = {
  id: 'milk-shop',
  title: 'Gece Sütçüsü (Milk Shop)',
  mode: 'A_25D',
  approved: true,
  conceptSummary:
    'Gece yarısı ıslak kaldırımda tek açık kalan sütçü dükkanında, son bozukluğu eksik kalan bir çocuğa sütçünün gülümseyerek sıcak süt uzatması.',
  emotionTone: 'Sıcak nostalji · Sessiz şefkat',
  visualMetaphor: 'Karanlık soğuk sokağa karşı sıcak kehribar vitrin ışığı ve ıslak zemindeki yansımalar.',
  totalDuration: 9.5,
  paletteName: 'Gece Çivit (#1c2536) · Kehribar Lamba (#ffbe66) · Mürekkep (#43291c)',
  atmosphereNotes: 'wet: true, dust: 0.55, dof: { focus: 4.8, range: 4.5, blur: 0.45 }, EdgeShader 1.05',
  characters: [
    {
      id: 'sutcu',
      role: 'Sütçü Usta',
      exprFlow: 'tired (0s) → smirk (4.2s) → happy (6.8s)',
      actionNotes: 'Tezgahta hafif öne eğilir, 5.2 sn’de süt şişesine uzanır.',
    },
    {
      id: 'cocuk',
      role: 'Çocuk Müşteri',
      exprFlow: 'down (0s) → shock (3.8s) → happy (6.4s)',
      actionNotes: '0.3–3.6 sn arası tezgaha yürür, 5.4 sn’de şişeyi alır.',
    },
  ],
  shots: [
    { t0: 0.0, t1: 2.6, scale: 'Genel Plan', cameraMove: 'Creep 0.05 (FOV 42)', description: 'Dükkan cephesi, tente ve sokak lambası tanıtımı.' },
    { t0: 2.6, t1: 5.0, scale: 'Orta Plan', cameraMove: 'Creep 0.06 + Punch 3.8s', description: 'Çocuğun tezgaha yaklaşması ve bozukluğu koyması.' },
    { t0: 5.0, t1: 6.4, scale: 'Yakın Plan', cameraMove: 'Creep 0.07 + Punch 5.4s', description: 'Sütçü ve çocuğun ellerinin şişe üzerinde buluşması.' },
    { t0: 6.4, t1: 9.5, scale: 'POV Plan', cameraMove: 'Creep 0.04 (FOV 40)', description: 'Birinci şahıs ellerde süt bardağı ve sıcak veda.' },
  ],
  subtitles: [
    { t0: 0.3, t1: 2.5, text: 'Gece yarısı tek açık cam burasıydı.' },
    { t0: 2.7, t1: 4.9, text: 'Cebimdeki son bozukluğu tezgaha koydum.' },
    { t0: 5.0, t1: 6.4, text: 'Eksik dedim, ustam gülümsedi.' },
    { t0: 6.5, t1: 9.2, text: 'Bazen bir bardak süt her şeyi kurtarır.' },
  ],
};

const PLAN_NIGHT_BAKER: PreProductionPlan = {
  id: 'night-baker',
  title: 'Gece Fırıncısı (Night Baker)',
  mode: 'B_HYBRID_CYCLES',
  approved: true,
  conceptSummary:
    'Sabah saat 04:00’te yağmur altında yürüyen yorgun bir yolcunun, sıcak fırın camından aldığı ilk somunla moral bulması.',
  emotionTone: 'Yağmurlu melankoli · Sıcak fırın umudu',
  visualMetaphor: 'Soğuk yağmur parçacıklarına karşı taş fırın portakal parıltısı ve Cycles sekme ışığı.',
  totalDuration: 10.5,
  paletteName: 'Yağmur Lacivert (#131b26) · Fırın Turuncu (#ff9d3b) · Taş (#8b735c)',
  atmosphereNotes: 'wet: true, rain: 0.75, dust: 0.3, bloom: 0.42, Cycles GI sekme ışığı',
  characters: [
    {
      id: 'firinci',
      role: 'Gece Fırıncısı',
      exprFlow: 'tired (0s) → smirk (4.6s) → happy (7.2s)',
      actionNotes: 'Önlük ve fırıncı şapkası; 5.6 sn’de sıcak somunu uzatır.',
    },
    {
      id: 'yolcu',
      role: 'Sabah Yolcusu',
      exprFlow: 'down (0s) → shock (4.8s) → happy (7.6s)',
      actionNotes: 'Yağmurda yürür, 4.0 sn’de el sallar, somunu alır.',
    },
  ],
  shots: [
    { t0: 0.0, t1: 2.8, scale: 'Genel Plan', cameraMove: 'Creep 0.05 (FOV 44)', description: 'Yağmurlu sokakta parlayan taş fırın cephesi.' },
    { t0: 2.8, t1: 5.4, scale: 'Orta Plan', cameraMove: 'Creep 0.06 (FOV 38)', description: 'Yolcunun yağmurdan fırın saçağına sığınması.' },
    { t0: 5.4, t1: 7.4, scale: 'Yakın Plan', cameraMove: 'Creep 0.07 + Punch 5.8s', description: 'Tezgahta sıcak ekmek değişimi.' },
    { t0: 7.4, t1: 10.5, scale: 'POV Plan', cameraMove: 'Creep 0.04 (FOV 40)', description: 'Birinci şahıs ellerde kese kağıdı ve taze somun.' },
  ],
  subtitles: [
    { t0: 0.35, t1: 2.7, text: 'Saat dörtte herkes uyurken fırın yanar.' },
    { t0: 2.9, t1: 5.3, text: 'Yağmurdan kaçıp sıcak cama sığındım.' },
    { t0: 5.5, t1: 7.3, text: 'Usta ilk somunu elime tutuşturdu.' },
    { t0: 7.5, t1: 10.2, text: 'Sabahın ilk ışığı bir ekmekte saklı.' },
  ],
};

const PLAN_FIVE_CENTS: PreProductionPlan = {
  id: 'five-cents',
  title: 'Beş Kuruş (Five Cents · PBR)',
  mode: 'C_PBR_BLENDER',
  approved: true,
  conceptSummary:
    'Taş avlulu eski mahalle bakkalında, beş kuruşu eksik çıkan gencin bozukluğunu esnafın geri çevirip iyilikle uğurlaması.',
  emotionTone: 'Altın saat samimiyeti · Gerçekçi PBR doku',
  visualMetaphor: 'Poly Haven CC0 tarzı yıpranmış ahşap, taş avlu ve pirinç bozukluk parıltısı.',
  totalDuration: 10.0,
  paletteName: 'Altın Saat (#384654) · Yıpranmış Meşe (#784e32) · Pirinç (#d9a441)',
  atmosphereNotes: 'Mod C PBR dokuları (wood, stone, plaster, metal), sun: 1.35, warm: 0.8',
  characters: [
    {
      id: 'esnaf',
      role: 'Mahalle Esnafı',
      exprFlow: 'smirk (0s) → shock (3.6s) → happy (6.8s)',
      actionNotes: 'Ahşap tezgah arkasında durur, 5.0 sn’de bozukluğu geri iter.',
    },
    {
      id: 'genc',
      role: 'Genç Müşteri',
      exprFlow: 'tired (0s) → down (4.2s) → happy (7.0s)',
      actionNotes: 'Avludan tezgaha yürür, mahcup şekilde el uzatır.',
    },
  ],
  shots: [
    { t0: 0.0, t1: 2.7, scale: 'PBR Genel', cameraMove: 'Creep 0.05 (FOV 40)', description: 'Taş avlu, ahşap kepenk ve güneş ışığı.' },
    { t0: 2.7, t1: 5.4, scale: 'PBR Orta', cameraMove: 'Creep 0.06 (FOV 36)', description: 'Gencin tezgaha gelip cebini yoklaması.' },
    { t0: 5.4, t1: 7.6, scale: 'PBR Yakın', cameraMove: 'Creep 0.06 + Punch 5.6s', description: 'Tezgahtaki pirinç beş kuruş detayı.' },
    { t0: 7.6, t1: 10.0, scale: 'PBR Final', cameraMove: 'Creep 0.04 (FOV 38)', description: 'İki karakterin gülümseyerek selamlaşması.' },
  ],
  subtitles: [
    { t0: 0.3, t1: 2.6, text: 'Eski taş avluda altın saat ışığı vururdu.' },
    { t0: 2.8, t1: 5.3, text: 'Cebinden çıkan beş kuruş yetmiyordu.' },
    { t0: 5.5, t1: 7.5, text: 'Esnaf bozukluğu geri itti, helal olsun dedi.' },
    { t0: 7.7, t1: 9.8, text: 'İyilik her zaman tam hesapla ölçülmez.' },
  ],
};

export const SCENE_PRESETS: ScenePreset[] = [
  {
    id: 'gasilhane-nobeti',
    fileName: 'src/studio/gasilhaneRenderer.ts',
    title: 'Gasilhane Nöbeti · Böl. 1',
    subtitle: '5 Ses · 35 Sahne · Dudak Senkronu & SEN SEÇ',
    defaultMode: 'A_25D',
    plan: PLAN_GASILHANE,
    code: GASILHANE_CODE,
  },
  {
    id: 'milk-shop',
    fileName: 'cartoon/examples/milk-shop.js',
    title: 'Gece Sütçüsü',
    subtitle: 'Mod A · 2.5D Mürekkep & Islak Zemin',
    defaultMode: 'A_25D',
    plan: PLAN_MILK_SHOP,
    code: MILK_SHOP_CODE,
  },
  {
    id: 'night-baker',
    fileName: 'cartoon/examples/night-baker.js',
    title: 'Gece Fırıncısı',
    subtitle: 'Mod B · Hibrit 2.5D + Cycles Işık & Yağmur',
    defaultMode: 'B_HYBRID_CYCLES',
    plan: PLAN_NIGHT_BAKER,
    code: NIGHT_BAKER_CODE,
  },
  {
    id: 'five-cents',
    fileName: 'examples/five-cents/short.py',
    title: 'Beş Kuruş',
    subtitle: 'Mod C · Gerçekçi PBR Dokular & Altın Saat',
    defaultMode: 'C_PBR_BLENDER',
    plan: PLAN_FIVE_CENTS,
    code: FIVE_CENTS_CODE,
  },
];

/**
 * Compiles `export default function build(L) { ... }` JS scene source into an executable builder.
 */
export function compileSceneCode(source: string): (L: LookAPI) => void {
  const cleaned = source
    .replace(/^\s*export\s+default\s+/m, 'const __build = ')
    .trim();

  const wrapped = `
    "use strict";
    ${cleaned}
    if (typeof __build === "function") {
      return __build;
    }
    if (typeof build === "function") {
      return build;
    }
    throw new Error("Sahne kodu 'export default function build(L)' içermelidir.");
  `;

  const factory = new Function('buildGasilhaneScene', wrapped) as (
    gasilhaneBuilder: (L: LookAPI) => void
  ) => (L: LookAPI) => void;
  return factory(buildGasilhaneScene);
}

/**
 * Generates or updates a valid `scene.js` script from an approved PreProductionPlan.
 */
export function generateSceneCodeFromPlan(plan: PreProductionPlan, basePreset?: ScenePreset): string {
  // If subtitles/duration changed on an existing preset, inject updated shots/subs cleanly
  const isRain = plan.atmosphereNotes.toLowerCase().includes('rain') || plan.atmosphereNotes.toLowerCase().includes('yağmur');
  const isWet = plan.atmosphereNotes.toLowerCase().includes('wet') || plan.atmosphereNotes.toLowerCase().includes('ıslak') || plan.mode !== 'C_PBR_BLENDER';
  const edge = plan.mode === 'C_PBR_BLENDER' ? 0.0 : 1.0;

  if (basePreset && basePreset.id === plan.id) {
    if (plan.id === 'gasilhane-nobeti') {
      return GASILHANE_CODE;
    }
    // Update duration & subtitles in the existing architecture while keeping custom props
    let code = basePreset.code.replace(/dur:\s*[\d.]+/, `dur: ${plan.totalDuration.toFixed(1)}`);
    code = code.replace(/^\s*L\.sub\([^)]*\);\s*\n?/gm, '');
    const subLines = plan.subtitles
      .map((s) => `  L.sub(${s.t0.toFixed(2)}, ${s.t1.toFixed(2)}, ${JSON.stringify(s.text)});`)
      .join('\n');
    const lastBrace = code.lastIndexOf('}');
    return `${code.slice(0, lastBrace)}\n${subLines}\n}`;
  }

  const shotLines = plan.shots
    .map((s, idx) => {
      const z = idx === 0 ? 5.2 : idx === 1 ? 3.2 : idx === 2 ? 1.8 : 2.5;
      const x = idx === 1 ? -1.2 : idx === 2 ? 0.55 : 0.0;
      return `  L.shot(${s.t0.toFixed(2)}, ${s.t1.toFixed(2)}, { cam: [${x}, 1.55, ${z}], at: [0, 1.25, -0.4], fov: ${idx === 2 ? 34 : 40}, creep: 0.05, label: ${JSON.stringify(s.scale)} });`;
    })
    .join('\n');

  const subLines = plan.subtitles
    .map((s) => `  L.sub(${s.t0.toFixed(2)}, ${s.t1.toFixed(2)}, ${JSON.stringify(s.text)});`)
    .join('\n');

  const charLines = plan.characters
    .map((c, idx) => {
      const cx = idx === 0 ? 0.2 : -1.4;
      const cz = idx === 0 ? -0.75 : 0.7;
      return `  const p${idx} = L.person(${JSON.stringify(c.id)}, { x: ${cx}, z: ${cz}, flip: ${idx > 0}, coat: ${idx === 0 ? "'#455a64'" : "'#9c4330'"} });
  p${idx}.face(0, 'smirk').face(${(plan.totalDuration * 0.5).toFixed(1)}, 'happy');`;
    })
    .join('\n');

  return `export default function build(L) {
  L.scene({
    dur: ${plan.totalDuration.toFixed(1)},
    bg: '#1c2536',
    ground: '#2b241e',
    edge: ${edge},
    bloom: 0.35,
    fog: { color: '#1b2434', density: 0.022 },
    sun: 0.9,
    warm: 0.65,
    wet: ${isWet},
    rain: ${isRain ? 0.65 : 0.0},
    dust: 0.4,
    dof: { focus: 4.5, range: 4.2, blur: 0.4 }
  });

  L.box(5.6, 3.6, 2.2, '#e2d2bc', { x: 0, y: 1.8, z: -2.2, pbrType: 'plaster' });
  L.box(3.4, 2.0, 0.14, '#ffd796', { x: 0, y: 1.8, z: -1.05, emissive: '#ffaa45', emissiveIntensity: 0.4 });
  L.box(2.5, 0.9, 0.8, '#6d4730', { x: 0, y: 0.45, z: -0.35, pbrType: 'wood' });
  L.lamp(-1.8, 3.4, 0.6, '#ffbe66', 3.0);

${charLines}

${shotLines}

${subLines}
}`;
}
