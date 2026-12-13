export const GASILHANE_W = 1080;
export const GASILHANE_H = 1920;
export const GASILHANE_FPS = 30;
export const GASILHANE_TOTAL_DURATION = 138.6;

export const GASILHANE_PAL = {
  bgDeep: '#060A10',
  morgueWall: '#152028',
  tileBase: '#4E626A',
  tileDark: '#384A52',
  tileGrout: '#11181E',
  marbleLight: '#AEB8BF',
  marbleMid: '#7F8B94',
  marbleDark: '#4F5A63',
  shroudLight: '#CBD2D8',
  shroudMid: '#9CA6B0',
  shroudShadow: '#6A7580',
  copper: '#B86E3E',
  copperBright: '#D9935B',
  gold: '#FFD452',
  blood: '#D62839',
  bloodBright: '#FF384B',
  ice: '#98D4F5',
  ink: '#0E1016',
} as const;

export type GasilhaneSpeaker = 'none' | 'anlatici' | 'anne' | 'salih' | 'outside' | 'kopya';

export type GasilhaneSetKey =
  | 'tas_ve_damla'
  | 'duvar_saati'
  | 'surgulu_gasilhane'
  | 'tenesir_kefen'
  | 'kefen_nefes'
  | 'emre_tepkisi'
  | 'demir_kapi_ic_yakin'
  | 'ev_masa_foto'
  | 'hastane_faturasi'
  | 'telefon_transfer'
  | 'pirinc_anahtar'
  | 'mudur_ofis_konusma'
  | 'kural_1_yuz'
  | 'kural_2_vana'
  | 'kural_3_kapi_ve_arac'
  | 'alti_gece_takvim'
  | 'kazan_koridor_dur'
  | 'kazan_vana_cevir'
  | 'yedinci_gece_giris'
  | 'kimliksiz_cenaze'
  | 'kafur_saat_0240'
  | 'floresan_emre_yaklasim'
  | 'ev_yatak_anne'
  | 'titreyen_el_kural'
  | 'kefen_makro_arala'
  | 'kopya_kapali_yuz'
  | 'kopya_goz_acilisi'
  | 'demir_kapi_yumruk'
  | 'disari_siluetler'
  | 'kopya_fisilti_yakin'
  | 'final_ikilem';

export interface GasilhaneCharConfig {
  id: string;
  skin: string;
  shade: string;
  hair: 'short' | 'messy' | 'none';
  hairCol: string;
  coat: string;
  coatShade: string;
  shirt: string;
  vest?: string;
  mustache?: boolean;
  stubble?: boolean;
  tiredEyes?: boolean;
  lipColor?: string;
  faceShape?: 'normal' | 'gaunt';
  s: number;
}

export const GASILHANE_CHARS: Record<'emre' | 'salih' | 'kopya' | 'anne' | 'siluet', GasilhaneCharConfig> = {
  emre: {
    id: 'emre',
    skin: '#C89E82',
    shade: '#9A6E53',
    hair: 'messy',
    hairCol: '#241812',
    coat: '#1A2B46',
    coatShade: '#0F1A2C',
    shirt: '#7E8791',
    stubble: true,
    tiredEyes: true,
    s: 1.0,
  },
  salih: {
    id: 'salih',
    skin: '#D2AC8F',
    shade: '#A0785C',
    hair: 'short',
    hairCol: '#D4D8DF',
    coat: '#343A45',
    coatShade: '#1F242C',
    shirt: '#E8ECEF',
    vest: '#292E38',
    mustache: true,
    s: 1.04,
  },
  kopya: {
    id: 'kopya',
    skin: '#C8D0DA',
    shade: '#8692A3',
    hair: 'messy',
    hairCol: '#1E1512',
    coat: '#B4BCC4',
    coatShade: '#7B8590',
    shirt: '#B4BCC4',
    stubble: true,
    tiredEyes: true,
    lipColor: '#5B6A86',
    faceShape: 'gaunt',
    s: 1.0,
  },
  anne: {
    id: 'anne',
    skin: '#CBA891',
    shade: '#9B7862',
    hair: 'short',
    hairCol: '#8A8C94',
    coat: '#4D3B46',
    coatShade: '#32242D',
    shirt: '#D8CFC8',
    s: 0.96,
  },
  siluet: {
    id: 'siluet',
    skin: '#060912',
    shade: '#04060D',
    hair: 'none',
    hairCol: '#04060D',
    coat: '#070A12',
    coatShade: '#030509',
    shirt: '#050810',
    s: 1.12,
  },
};

export interface GasilhaneCamera {
  z0: number;
  z1: number;
  px0?: number;
  px1?: number;
  py0?: number;
  py1?: number;
  panX0?: number;
  panX1?: number;
}

export interface GasilhaneShotDef {
  id: string;
  start: number;
  end: number;
  set: GasilhaneSetKey;
  speaker: GasilhaneSpeaker;
  label: string;
  transition?: 'cut' | 'whip' | 'fade';
  cam: GasilhaneCamera;
  talkRanges?: Array<[number, number]>;
  knockList?: number[];
  dreadLevel?: number;
}

/**
 * 36 tightly synced shots across 138.60s (< 3 min) where EVERY spoken clause
 * in the 5 WAV files is illustrated visually with matching physics & lip-sync.
 */
export const GASILHANE_SHOTS: GasilhaneShotDef[] = [
  // 00:00 - 02:80 | Açılış: Bakır tasın mermer taşa düşüşü & su damlası
  {
    id: 'g01',
    start: 0.0,
    end: 2.8,
    set: 'tas_ve_damla',
    speaker: 'none',
    label: 'Açılış · Bakır Tas & Su Damlası',
    cam: { z0: 1.02, z1: 1.18, px0: 540, py0: 1120, px1: 540, py1: 1050 },
    dreadLevel: 0.25,
  },
  // 02:80 - 04:60 | "Saat gece iki kırk."
  {
    id: 'g02',
    start: 2.8,
    end: 4.6,
    set: 'duvar_saati',
    speaker: 'anlatici',
    label: 'Gasilhane · Saat 02:40',
    transition: 'cut',
    cam: { z0: 1.06, z1: 1.24, px0: 540, py0: 760, px1: 540, py1: 720 },
    dreadLevel: 0.3,
  },
  // 04:60 - 08:05 | "İçeriden sürgülü gasilhanede tek bir canlı bile yok."
  {
    id: 'g03',
    start: 4.6,
    end: 8.05,
    set: 'surgulu_gasilhane',
    speaker: 'anlatici',
    label: 'Gasilhane · İçeriden Sürgülü Salon',
    transition: 'cut',
    cam: { z0: 1.0, z1: 1.12, panX0: -32, panX1: 28 },
    dreadLevel: 0.32,
  },
  // 08:05 - 11.00 | "Ama mermer teneşir taşının üzerindeki beyaz kefen"
  {
    id: 'g04',
    start: 8.05,
    end: 11.0,
    set: 'tenesir_kefen',
    speaker: 'anlatici',
    label: 'Teneşir Taşı · Kefenli Cenaze',
    transition: 'cut',
    cam: { z0: 1.04, z1: 1.22, px0: 540, py0: 1080, px1: 540, py1: 1020 },
    dreadLevel: 0.48,
  },
  // 11.00 - 12.70 | "...az önce nefes aldı." + shroud_breath
  {
    id: 'g05',
    start: 11.0,
    end: 12.7,
    set: 'kefen_nefes',
    speaker: 'anlatici',
    label: 'Kefen · Göğsün İnıp Kalkması',
    transition: 'whip',
    cam: { z0: 1.15, z1: 1.38, px0: 540, py0: 1040, px1: 540, py1: 990 },
    dreadLevel: 0.65,
  },
  // 12.70 - 14.30 | ANNE: "Oğlum..."
  {
    id: 'g06',
    start: 12.7,
    end: 14.3,
    set: 'kefen_nefes',
    speaker: 'anne',
    label: 'Anne Sesi · Kefen Baş Ucu',
    cam: { z0: 1.38, z1: 1.56, px0: 470, py0: 940, px1: 455, py1: 920 },
    talkRanges: [[12.8, 13.95]],
    dreadLevel: 0.72,
  },
  // 14.30 - 16.80 | ANNE: "burası çok soğuk." -> Emre donakalır
  {
    id: 'g07',
    start: 14.3,
    end: 16.8,
    set: 'emre_tepkisi',
    speaker: 'anne',
    label: 'Emre · Şok ve Soğuk Buhar',
    transition: 'cut',
    cam: { z0: 1.06, z1: 1.24, px0: 540, py0: 840, px1: 540, py1: 810 },
    talkRanges: [[14.45, 16.45]],
    dreadLevel: 0.75,
  },
  // 16.80 - 19.65 | ANNE: "Kapıyı aç..." -> Sürgülü demir kapıya bakış
  {
    id: 'g08',
    start: 16.8,
    end: 19.65,
    set: 'demir_kapi_ic_yakin',
    speaker: 'anne',
    label: 'Demir Kapı · Sürgüye Doğru',
    transition: 'cut',
    cam: { z0: 1.02, z1: 1.18, px0: 540, py0: 960, px1: 540, py1: 920 },
    talkRanges: [[17.0, 18.45]],
    dreadLevel: 0.7,
  },
  // 19.65 - 25.80 | Flashback: "Yirmi dört saat önce bu işe imza atarken..."
  {
    id: 'g09',
    start: 19.65,
    end: 25.8,
    set: 'ev_masa_foto',
    speaker: 'anlatici',
    label: '24 Saat Önce · Sözleşme ve Aile Fotoğrafı',
    transition: 'whip',
    cam: { z0: 1.0, z1: 1.16, px0: 520, py0: 980, px1: 545, py1: 920 },
    dreadLevel: 0.15,
  },
  // 25.80 - 30.90 | "Kız kardeşinin ameliyatı için gereken 550.000 TL..."
  {
    id: 'g10',
    start: 25.8,
    end: 30.9,
    set: 'hastane_faturasi',
    speaker: 'anlatici',
    label: 'Ameliyat Faturası · 550.000 TL',
    transition: 'cut',
    cam: { z0: 1.02, z1: 1.2, px0: 540, py0: 980, px1: 540, py1: 930 },
    dreadLevel: 0.2,
  },
  // 30.90 - 34.40 | "Salih Bey yarısını peşin yatırdı"
  {
    id: 'g11',
    start: 30.9,
    end: 34.4,
    set: 'telefon_transfer',
    speaker: 'anlatici',
    label: 'Telefon · +250.000 TL Gelen Transfer',
    transition: 'cut',
    cam: { z0: 1.05, z1: 1.22, px0: 540, py0: 960, px1: 540, py1: 910 },
    dreadLevel: 0.15,
  },
  // 34.40 - 37.05 | "ve eline tek bir pirinç anahtar bıraktı."
  {
    id: 'g12',
    start: 34.4,
    end: 37.05,
    set: 'pirinc_anahtar',
    speaker: 'anlatici',
    label: 'Teslimat · Eski Pirinç Anahtar',
    transition: 'cut',
    cam: { z0: 1.04, z1: 1.28, px0: 540, py0: 1020, px1: 540, py1: 980 },
    dreadLevel: 0.22,
  },
  // 37.05 - 41.30 | SALİH BEY: "Yirmi sekiz gece burada kalacaksın Emre."
  {
    id: 'g13',
    start: 37.05,
    end: 41.3,
    set: 'mudur_ofis_konusma',
    speaker: 'salih',
    label: 'Salih Bey · 28 Gece Nöbet Emri',
    transition: 'cut',
    cam: { z0: 1.0, z1: 1.12, px0: 540, py0: 900, px1: 560, py1: 880 },
    talkRanges: [[37.1, 40.75]],
    dreadLevel: 0.2,
  },
  // 41.30 - 47.00 | SALİH BEY: "Gasilhaneye gece cenaze girmez, sadece bekleyeceksin."
  {
    id: 'g14',
    start: 41.3,
    end: 47.0,
    set: 'mudur_ofis_konusma',
    speaker: 'salih',
    label: 'Salih Bey · Boş Gece Nöbeti',
    cam: { z0: 1.16, z1: 1.28, px0: 620, py0: 840, px1: 635, py1: 825 },
    talkRanges: [
      [41.75, 44.55],
      [44.9, 46.65],
    ],
    dreadLevel: 0.28,
  },
  // 47.00 - 52.35 | SALİH BEY: "Ama buranın üç töresi vardır, sakın bozma."
  {
    id: 'g15',
    start: 47.0,
    end: 52.35,
    set: 'mudur_ofis_konusma',
    speaker: 'salih',
    label: 'Salih Bey · Üç Töre Uyarısı',
    cam: { z0: 1.32, z1: 1.48, px0: 660, py0: 790, px1: 660, py1: 775 },
    talkRanges: [
      [47.25, 50.2],
      [50.6, 51.95],
    ],
    dreadLevel: 0.42,
  },
  // 52.35 - 58.85 | "Birinci kural: Gece içeri kimliksiz bir cenaze bırakılırsa..."
  {
    id: 'g16',
    start: 52.35,
    end: 58.85,
    set: 'kural_1_yuz',
    speaker: 'anlatici',
    label: 'Kural 1 · Yüz Örtüsünü Asla Açma',
    transition: 'whip',
    cam: { z0: 1.0, z1: 1.1, px0: 540, py0: 960, px1: 540, py1: 930 },
    dreadLevel: 0.5,
  },
  // 58.85 - 65.55 | "İkinci kural: Kazan dairesinden su kaynama sesi kesilirse..."
  {
    id: 'g17',
    start: 58.85,
    end: 65.55,
    set: 'kural_2_vana',
    speaker: 'anlatici',
    label: 'Kural 2 · İçeri Girme, Vanayı Sola Çevir',
    transition: 'cut',
    cam: { z0: 1.0, z1: 1.1, px0: 540, py0: 960, px1: 540, py1: 930 },
    dreadLevel: 0.55,
  },
  // 65.55 - 73.90 | "Üçüncü kural: Bahçe demir kapısından... resmi araç sadece gündüz gelir."
  {
    id: 'g18',
    start: 65.55,
    end: 73.9,
    set: 'kural_3_kapi_ve_arac',
    speaker: 'anlatici',
    label: 'Kural 3 · Gece Kapıyı Açma',
    transition: 'cut',
    cam: { z0: 1.0, z1: 1.12, px0: 540, py0: 960, px1: 540, py1: 930 },
    dreadLevel: 0.58,
  },
  // 73.90 - 76.25 | "İlk altı gece sessiz geçti."
  {
    id: 'g19',
    start: 73.9,
    end: 76.25,
    set: 'alti_gece_takvim',
    speaker: 'anlatici',
    label: 'Nöbet · İlk 6 Gece Sessiz',
    transition: 'whip',
    cam: { z0: 1.02, z1: 1.16, px0: 540, py0: 920, px1: 540, py1: 880 },
    dreadLevel: 0.28,
  },
  // 76.25 - 79.75 | "Üçüncü gece kazan dairesi sustuğunda içeri girmedin..."
  {
    id: 'g20',
    start: 76.25,
    end: 79.75,
    set: 'kazan_koridor_dur',
    speaker: 'anlatici',
    label: '3. Gece · Kazan Dairesi Eşiği',
    transition: 'cut',
    cam: { z0: 1.0, z1: 1.16, px0: 540, py0: 940, px1: 540, py1: 910 },
    dreadLevel: 0.62,
  },
  // 79.75 - 84.45 | "...sadece vanayı çevirdin ve boruların içinden geçen o boğuk hırıltıyı dinledin."
  {
    id: 'g21',
    start: 79.75,
    end: 84.45,
    set: 'kazan_vana_cevir',
    speaker: 'anlatici',
    label: '3. Gece · Pirinç Vana Sola Çevriliyor',
    transition: 'cut',
    cam: { z0: 1.04, z1: 1.24, px0: 560, py0: 920, px1: 580, py1: 890 },
    dreadLevel: 0.68,
  },
  // 84.45 - 87.15 | "Ta ki yedinci geceye kadar."
  {
    id: 'g22',
    start: 84.45,
    end: 87.15,
    set: 'yedinci_gece_giris',
    speaker: 'anlatici',
    label: '7. Gece · Kırmızı Çentik',
    transition: 'whip',
    cam: { z0: 1.05, z1: 1.25, px0: 540, py0: 940, px1: 540, py1: 890 },
    dreadLevel: 0.66,
  },
  // 87.15 - 91.15 | "Gece yarısı tutanaksız, kimliksiz bir cenaze teneşire bırakıldı."
  {
    id: 'g23',
    start: 87.15,
    end: 91.15,
    set: 'kimliksiz_cenaze',
    speaker: 'anlatici',
    label: '7. Gece · Tutanaksız Cenaze',
    transition: 'cut',
    cam: { z0: 1.0, z1: 1.16, px0: 540, py0: 1020, px1: 540, py1: 960 },
    dreadLevel: 0.72,
  },
  // 91.15 - 95.55 | "Saat iki kırkta kafur kokusunun arasından annenin sesi yükseldi."
  {
    id: 'g24',
    start: 91.15,
    end: 95.55,
    set: 'kafur_saat_0240',
    speaker: 'anlatici',
    label: '02:40 · Kafur Kokusu & Ses',
    transition: 'cut',
    cam: { z0: 1.04, z1: 1.22, px0: 540, py0: 980, px1: 540, py1: 920 },
    dreadLevel: 0.76,
  },
  // 95.55 - 100.10 | ANNE: "Emre... yavrum, üşüyorum..."
  {
    id: 'g25',
    start: 95.55,
    end: 100.1,
    set: 'floresan_emre_yaklasim',
    speaker: 'anne',
    label: 'Emre · Teneşire Yaklaşım',
    transition: 'cut',
    cam: { z0: 1.02, z1: 1.24, px0: 540, py0: 1020, px1: 510, py1: 940 },
    talkRanges: [
      [95.75, 96.9],
      [97.45, 99.5],
    ],
    dreadLevel: 0.82,
  },
  // 100.10 - 102.75 | "Annen o an evinde uyuyordu." (Paralel kurgu: gerçek anne evde uyuyor!)
  {
    id: 'g26',
    start: 100.1,
    end: 102.75,
    set: 'ev_yatak_anne',
    speaker: 'anlatici',
    label: 'Ev · Annesi Yatağında Uyuyor',
    transition: 'cut',
    cam: { z0: 1.02, z1: 1.18, px0: 540, py0: 1060, px1: 540, py1: 1020 },
    dreadLevel: 0.78,
  },
  // 102.75 - 107.25 | "Bunu biliyordun ama elin titreyerek birinci kuralı bozdu."
  {
    id: 'g27',
    start: 102.75,
    end: 107.25,
    set: 'titreyen_el_kural',
    speaker: 'anlatici',
    label: 'İhlal · Titreyen El Örtüye Uzanır',
    transition: 'whip',
    cam: { z0: 1.04, z1: 1.28, px0: 540, py0: 1000, px1: 540, py1: 930 },
    dreadLevel: 0.88,
  },
  // 107.25 - 109.15 | "Kefenin yüz örtüsünü araladın."
  {
    id: 'g28',
    start: 107.25,
    end: 109.15,
    set: 'kefen_makro_arala',
    speaker: 'anlatici',
    label: 'Makro · Kefen Örtüsü Açılıyor',
    transition: 'cut',
    cam: { z0: 1.0, z1: 1.22, px0: 540, py0: 960, px1: 540, py1: 940 },
    dreadLevel: 0.92,
  },
  // 109.15 - 112.15 | "Ve altında nefes alan şeyin, senin kendi yüzün olduğunu gördün."
  {
    id: 'g29',
    start: 109.15,
    end: 112.15,
    set: 'kopya_kapali_yuz',
    speaker: 'anlatici',
    label: 'Şok · Kendi Yüzüyle Karşılaşma',
    transition: 'whip',
    cam: { z0: 1.02, z1: 1.2, px0: 540, py0: 920, px1: 540, py1: 880 },
    dreadLevel: 0.96,
  },
  // 112.15 - 114.40 | "Gözlerini açıp sana gülümsediği saniye,"
  {
    id: 'g30',
    start: 112.15,
    end: 114.4,
    set: 'kopya_goz_acilisi',
    speaker: 'anlatici',
    label: 'Kopya · Gözler Açılıyor & Gülümseme',
    transition: 'cut',
    cam: { z0: 1.12, z1: 1.32, px0: 540, py0: 880, px1: 540, py1: 860 },
    dreadLevel: 1.0,
  },
  // 114.40 - 116.90 | "...bahçe demir kapısı şiddetle yumruklandı." (GÜM! GÜM! GÜM!)
  {
    id: 'g31',
    start: 114.4,
    end: 116.9,
    set: 'demir_kapi_yumruk',
    speaker: 'anlatici',
    label: 'Bahçe Kapısı · 3 Şiddetli Yumruk!',
    transition: 'whip',
    cam: { z0: 1.0, z1: 1.16, px0: 540, py0: 940, px1: 540, py1: 900 },
    knockList: [114.67, 115.23, 115.77],
    dreadLevel: 1.0,
  },
  // 116.90 - 120.05 | DIŞARIDAKİ SES: "Aç kapıyı bekçi! Emaneti almaya geldik!"
  {
    id: 'g32',
    start: 116.9,
    end: 120.05,
    set: 'disari_siluetler',
    speaker: 'outside',
    label: 'Buzlu Cam · İki Uzun Siyah Siluet',
    transition: 'cut',
    cam: { z0: 1.06, z1: 1.24, px0: 540, py0: 820, px1: 540, py1: 790 },
    talkRanges: [
      [116.95, 118.05],
      [118.45, 119.8],
    ],
    dreadLevel: 1.0,
  },
  // 120.05 - 122.35 | "Kefendeki kendi suretin fısıldıyor:" (Tam sessizlik kesiti)
  {
    id: 'g33',
    start: 120.05,
    end: 122.35,
    set: 'kopya_fisilti_yakin',
    speaker: 'anlatici',
    label: 'Sessizlik · Kopyaya Dönüş',
    transition: 'whip',
    cam: { z0: 1.0, z1: 1.14, px0: 540, py0: 900, px1: 540, py1: 870 },
    dreadLevel: 0.9,
  },
  // 122.35 - 126.25 | KOPYA: "Sakın açma, seni almaya geldiler." + 125.92s GÜM!
  {
    id: 'g34',
    start: 122.35,
    end: 126.25,
    set: 'kopya_fisilti_yakin',
    speaker: 'kopya',
    label: 'Kopya Fısıltısı · Dudak Senkronu',
    cam: { z0: 1.14, z1: 1.32, px0: 540, py0: 870, px1: 540, py1: 845 },
    talkRanges: [
      [122.5, 123.45],
      [124.05, 125.7],
    ],
    knockList: [125.92],
    dreadLevel: 1.0,
  },
  // 126.25 - 138.60 | N7: "Şimdi karar senin: A / B ... yorumlara yaz" (SEN SEÇ Finali)
  {
    id: 'g35',
    start: 126.25,
    end: 138.6,
    set: 'final_ikilem',
    speaker: 'anlatici',
    label: 'SEN SEÇ · A Kapıyı Aç / B Kopyanı Konuştur',
    transition: 'cut',
    cam: { z0: 1.0, z1: 1.04, px0: 540, py0: 960, px1: 540, py1: 960 },
    dreadLevel: 0.88,
  },
];

export interface GasilhaneSubtitleCue {
  start: number;
  end: number;
  text: string;
  accentWord?: string;
  tone?: 'gold' | 'red' | 'white';
}

/**
 * Toros Yaylası (@sensec.tv1 "SEN SEÇ") style punchy uppercase cues
 * locked directly to measured RMS speech bursts of all 5 WAV files.
 */
export const GASILHANE_SUBTITLE_CUES: GasilhaneSubtitleCue[] = [
  // N1 (2.80 - 12.25)
  { start: 2.8, end: 4.45, text: 'SAAT GECE İKİ KIRK.', accentWord: 'İKİ KIRK.', tone: 'red' },
  { start: 4.8, end: 7.75, text: 'SÜRGÜLÜ GASİLHANE BOMBOŞ.', accentWord: 'BOMBOŞ.', tone: 'white' },
  { start: 8.15, end: 10.9, text: 'TENEŞİR TAŞINDAKİ BEYAZ KEFEN...', accentWord: 'KEFEN...', tone: 'gold' },
  { start: 11.1, end: 12.45, text: 'AZ ÖNCE NEFES ALDI!', accentWord: 'NEFES ALDI!', tone: 'red' },

  // ANNE 1 (12.80 - 18.60)
  { start: 12.75, end: 14.15, text: '"OĞLUM..."', accentWord: '"OĞLUM..."', tone: 'gold' },
  { start: 14.4, end: 16.6, text: '"BURASI ÇOK SOĞUK."', accentWord: 'SOĞUK.', tone: 'gold' },
  { start: 16.95, end: 18.9, text: '"KAPIYI AÇ..."', accentWord: 'AÇ...', tone: 'red' },

  // N2 (19.95 - 36.65)
  { start: 19.9, end: 22.15, text: '24 SAAT ÖNCE İMZA ATARKEN,', accentWord: '24 SAAT', tone: 'gold' },
  { start: 22.35, end: 25.4, text: 'BU SESİN ANNENE AİT OLACAĞINI BİLMİYORDUN.', accentWord: 'ANNENE', tone: 'red' },
  { start: 26.05, end: 30.65, text: 'KARDEŞİNİN AMELİYATI İÇİN 550.000 TL LAZIMDI.', accentWord: '550.000 TL', tone: 'gold' },
  { start: 31.1, end: 34.3, text: 'SALİH BEY YARISINI PEŞİN YATIRDI', accentWord: 'PEŞİN', tone: 'gold' },
  { start: 34.45, end: 36.75, text: 'ELİNE TEK BİR PİRİNÇ ANAHTAR BIRAKTI.', accentWord: 'PİRİNÇ ANAHTAR', tone: 'gold' },

  // SALİH BEY (37.10 - 52.00)
  { start: 37.1, end: 40.85, text: '"28 GECE BURADA KALACAKSIN EMRE."', accentWord: '28 GECE', tone: 'gold' },
  { start: 41.7, end: 44.65, text: '"GASİLHANEYE GECE CENAZE GİRMEZ,"', accentWord: 'CENAZE GİRMEZ,', tone: 'white' },
  { start: 44.85, end: 46.8, text: '"SADECE BEKLEYECEKSİN."', accentWord: 'BEKLEYECEKSİN.', tone: 'white' },
  { start: 47.2, end: 50.3, text: '"AMA BURANIN ÜÇ TÖRESİ VARDIR,"', accentWord: 'ÜÇ TÖRESİ', tone: 'red' },
  { start: 50.55, end: 52.1, text: '"SAKIN BOZMA!"', accentWord: '"SAKIN BOZMA!"', tone: 'red' },

  // N3 (52.45 - 73.60)
  { start: 52.4, end: 53.35, text: 'BİRİNCİ KURAL:', accentWord: 'BİRİNCİ KURAL:', tone: 'red' },
  { start: 53.45, end: 58.35, text: 'KİMLİKSİZ CENAZENİN YÜZ ÖRTÜSÜNÜ ASLA AÇMA!', accentWord: 'ASLA AÇMA!', tone: 'red' },
  { start: 58.9, end: 59.8, text: 'İKİNCİ KURAL:', accentWord: 'İKİNCİ KURAL:', tone: 'red' },
  { start: 59.85, end: 65.15, text: 'KAZAN DAİRESİNE GİRME, VANAYI SOLA ÇEVİR!', accentWord: 'SOLA ÇEVİR!', tone: 'gold' },
  { start: 65.7, end: 66.65, text: 'ÜÇÜNCÜ KURAL:', accentWord: 'ÜÇÜNCÜ KURAL:', tone: 'red' },
  { start: 66.75, end: 71.45, text: '"EMANETİ ALMAYA GELDİK" DİYENE KAPIYI AÇMA!', accentWord: 'KAPIYI AÇMA!', tone: 'red' },
  { start: 71.65, end: 73.65, text: 'RESMİ ARAÇ SADECE GÜNDÜZ GELİR.', accentWord: 'GÜNDÜZ', tone: 'gold' },

  // N4 (74.50 - 95.20)
  { start: 74.45, end: 75.95, text: 'İLK ALTI GECE SESSİZ GEÇTİ.', accentWord: 'ALTI GECE', tone: 'white' },
  { start: 76.3, end: 79.85, text: '3. GECE KAZAN DAİRESİ ANİDEN SUSTU.', accentWord: 'SUSTU.', tone: 'red' },
  { start: 79.95, end: 83.95, text: 'İÇERİ GİRMEDİN, VANAYI ÇEVİRİP HIRILTIYI DİNLEDİN.', accentWord: 'HIRILTIYI', tone: 'gold' },
  { start: 84.75, end: 86.35, text: 'TA Kİ YEDİNCİ GECEYE KADAR!', accentWord: 'YEDİNCİ GECEYE', tone: 'red' },
  { start: 87.5, end: 91.0, text: 'TUTANAKSIZ, KİMLİKSİZ BİR CENAZE BIRAKILDI.', accentWord: 'KİMLİKSİZ', tone: 'red' },
  { start: 91.3, end: 95.2, text: '02:40’TA KAFUR KOKUSUNDAN ANNENİN SESİ YÜKSELDİ!', accentWord: 'ANNENİN SESİ', tone: 'gold' },

  // ANNE 2 (95.75 - 99.65)
  { start: 95.7, end: 97.1, text: '"EMRE..."', accentWord: '"EMRE..."', tone: 'gold' },
  { start: 97.4, end: 99.7, text: '"YAVRUM, ÜŞÜYORUM..."', accentWord: 'ÜŞÜYORUM...', tone: 'red' },

  // N5 (100.25 - 116.70)
  { start: 100.2, end: 102.6, text: 'ANNEN O AN EVİNDE UYUYORDU!', accentWord: 'EVİNDE UYUYORDU!', tone: 'gold' },
  { start: 102.75, end: 106.75, text: 'ELİN TİTREYEREK BİRİNCİ KURALI BOZDU.', accentWord: 'KURALI BOZDU.', tone: 'red' },
  { start: 107.45, end: 109.0, text: 'KEFENİN YÜZ ÖRTÜSÜNÜ ARALADIN.', accentWord: 'ARALADIN.', tone: 'red' },
  { start: 109.2, end: 111.6, text: 'ALTINDAKİ SENİN KENDİ YÜZÜNDÜ!', accentWord: 'KENDİ YÜZÜNDÜ!', tone: 'red' },
  { start: 112.2, end: 114.4, text: 'GÖZLERİNİ AÇIP GÜLÜMSEDİĞİ SANİYE...', accentWord: 'GÜLÜMSEDİĞİ', tone: 'red' },
  { start: 114.45, end: 116.75, text: 'DEMİR KAPI ŞİDDETLE YUMRUKLANDI!', accentWord: 'YUMRUKLANDI!', tone: 'red' },

  // OUTSIDE (116.95 - 119.90)
  { start: 116.9, end: 118.2, text: '"AÇ KAPIYI BEKÇİ!"', accentWord: 'BEKÇİ!', tone: 'red' },
  { start: 118.4, end: 119.95, text: '"EMANETİ ALMAYA GELDİK!"', accentWord: 'EMANETİ', tone: 'red' },

  // N6 (120.25 - 122.05)
  { start: 120.2, end: 122.15, text: 'KEFENDEKİ KENDİ SURETİN FISILDIYOR:', accentWord: 'FISILDIYOR:', tone: 'gold' },

  // KOPYA (122.50 - 125.80)
  { start: 122.45, end: 123.65, text: '"SAKIN AÇMA,"', accentWord: '"SAKIN AÇMA,"', tone: 'red' },
  { start: 124.0, end: 125.9, text: '"SENİ ALMAYA GELDİLER."', accentWord: 'SENİ', tone: 'red' },

  // N7 (126.55 - 137.70)
  { start: 126.5, end: 128.15, text: 'ŞİMDİ KARAR SENİN:', accentWord: 'SENİN:', tone: 'gold' },
  { start: 128.25, end: 132.0, text: 'A: DEMİR KAPIYI AÇIP YÜZLEŞ', accentWord: 'A:', tone: 'gold' },
  { start: 132.15, end: 134.1, text: 'B: KOPYANI KONUŞTUR', accentWord: 'B:', tone: 'red' },
  { start: 134.5, end: 137.9, text: 'YORUMA YAZ · 2. BÖLÜM SENİN SEÇİMİNLE BAŞLAYACAK!', accentWord: 'SENİN SEÇİMİNLE', tone: 'gold' },
];
