export type SpeakerId = 'kerem' | 'muhtar' | 'avci' | 'ahmet' | 'anlatici' | 'none';

export type SetKey =
  | 'yayla_uzak'
  | 'borc_oda'
  | 'yayla_giris'
  | 'kulube_soba'
  | 'zarf_kural'
  | 'tipi_montaj'
  | 'kulube_gece'
  | 'durbun_pov'
  | 'kangal_gece'
  | 'karanlik_oda'
  | 'gozetleme_pov'
  | 'secim_final'
  | 'veranda_esik'
  | 'esik_lamba'
  | 'telsiz_konusma'
  | 'zarf_kural_b2'
  | 'mavi_soba'
  | 'iki_golge'
  | 'telsiz_yakin'
  | 'gunduz_zaman'
  | 'acik_kapi_ev'
  | 'yer_yatagi'
  | 'yayla_kirk_ev_hook'
  | 'terk_ev_cay_saat'
  | 'orman_siniri_avci'
  | 'yikik_ev_palto'
  | 'secim_gece_kapisi'
  | 'tas_bina_dis'
  | 'tas_salon'
  | 'tas_koridor'
  | 'tas_oda1_bos'
  | 'tas_arsiv'
  | 'tas_merdiven_tavan'
  | 'tas_pencere_dis'
  | 'yayla_kulube_yonu'
  | 'kulube_veranda_giris'
  | 'kulube_barikat'
  | 'kulube_kilit_detay'
  | 'kulube_final_secim_ep5'
  | 'mahzen_kapak_kilit'
  | 'kulube_buzlu_cam'
  | 'orman_kanli_sapka'
  | 'cesme_kar_izleri'
  | 'cam_yamac_diken'
  | 'mahzen_final_secim_ep6'
  | 'mahzen_acik_ust'
  | 'mahzen_merdiven_inis'
  | 'mahzen_duvar_isimler'
  | 'mahzen_kirik_muhur'
  | 'mahzen_avci_kose'
  | 'mahzen_yarik_ses'
  | 'mahzen_final_secim_ep7'
  | 'mahzen_dev_labirent'
  | 'mahzen_koridor_ep8'
  | 'mahzen_kafes_detay'
  | 'mahzen_iki_yol_ep8'
  | 'mahzen_vinc_odasi'
  | 'mahzen_rampa_aksiyon'
  | 'mahzen_ic_cep_kanit'
  | 'mahzen_kuyu_kenari'
  | 'mahzen_vinc_final_ep9';

export interface CharConfig {
  id: 'kerem' | 'muhtar' | 'bekci' | 'avci' | 'ahmet';
  name: string;
  skin: string;
  shade: string;
  coat: string;
  coatShade: string;
  style: 'parka' | 'kaban' | 'palto' | 'sweater';
  hair: 'short' | 'cap' | 'fur_cap' | 'beanie' | 'messy' | 'none';
  hairCol: string;
  s: number;
  mustache?: boolean;
  scarf?: string;
  faceShape?: 'gaunt';
  lipColor?: string;
}

export interface ShotDef {
  id: string;
  start: number;
  end: number;
  set: SetKey;
  speaker: SpeakerId;
  label: string;
  pop?: string;
  etiket?: string;
  talkStart?: number;
  talkEnd?: number;
  knockList?: number[];
  flashAt?: number;
  lampOffAt?: number;
  dogCutoffAt?: number;
  doorOpenAt?: number;
  inkRevealAt?: number;
  blueFireAt?: number;
  lampOnAt?: number;
  shadowRevealAt?: number;
  pointAt?: number;
  headShakeAt?: number;
  dawnAt?: number;
  radioOffAt?: number;
  rewindAt?: number;
  boltSlideAt?: number;
  breathAt?: number;
  vanishAt?: number;
  tableDragAt?: number;
  lockTurnAt?: number;
  slamAt?: number;
  logbookAt?: number;
  snowClearAt?: number;
  pageOpenAt?: number;
  keyLeftAt?: number;
  hatFoundAt?: number;
  growlAt?: number;
  sweaterAt?: number;
  knockUnderAt?: number;
  axeStrikeAt?: number;
  flashlightOnAt?: number;
  shoveLightAt?: number;
  ahmetFlashAt?: number;
  hatchSlamAt?: number;
  crackMistAt?: number;
  lungeAt?: number;
  strutSmashAt?: number;
  collapseAt?: number;
  rockShiftAt?: number;
  muhtarTalkRanges?: Array<[number, number]>;
  keremTalkRanges?: Array<[number, number]>;
  avciTalkRanges?: Array<[number, number]>;
  ahmetTalkRanges?: Array<[number, number]>;
  whipIn?: boolean;
}

export interface SubtitleCue {
  start: number;
  end: number;
  text: string;
  accentWord?: string;
  tone?: 'gold' | 'red' | 'white';
}

export interface CoverConfig {
  episode: number;
  seriesTag: string;
  titleLine1: string;
  titleLine2: string;
  hookBadge: string;
}

export type SfxType =
  | 'wind'
  | 'paper'
  | 'radio'
  | 'fire'
  | 'dog_bark'
  | 'snow_step'
  | 'snow_land'
  | 'blow_out'
  | 'knock'
  | 'heartbeat'
  | 'sting'
  | 'door_latch'
  | 'lamp_ignite'
  | 'shadow_boom'
  | 'radio_click'
  | 'clock_tick'
  | 'tension_riser'
  | 'match_fire'
  | 'rewind_horror'
  | 'bolt_slide'
  | 'ice_creak'
  | 'axe_grab'
  | 'heavy_breath'
  | 'kangal_frantic'
  | 'whisper'
  | 'door_slam'
  | 'heavy_steps'
  | 'stone_steps'
  | 'table_drag'
  | 'lock_turn'
  | 'glass_break'
  | 'radio_static'
  | 'metal_knock'
  | 'lock_click'
  | 'dog_growl'
  | 'snow_dig'
  | 'bush_rustle'
  | 'sub_drone'
  | 'string_screech'
  | 'wood_creak'
  | 'horror_chime'
  | 'pulse_throb'
  | 'padlock_break'
  | 'hatch_scrape'
  | 'flashlight_click'
  | 'stone_step'
  | 'avci_gasp'
  | 'hatch_slam'
  | 'crack_wind'
  | 'claw_scrape'
  | 'wood_snap'
  | 'rock_collapse'
  | 'water_drip'
  | 'chain_clink'
  | 'rubble_shift'
  | 'metal_clang'
  | 'chain_whip'
  | 'chain_rattle'
  | 'whoosh'
  | 'abyss_fall'
  | 'cloth_paper'
  | 'key_clink'
  | 'ice_crackle'
  | 'sub_hit';

export interface SfxCue {
  t: number;
  type: SfxType;
  gain?: number;
}

export interface RenderOptions {
  mouthEnabled: boolean;
  subtitlesEnabled: boolean;
  episodeNumber: number;
  coverConfig?: CoverConfig;
  speechEnv: Float32Array | null;
}

export interface ExportProgress {
  pct: number;
  label: string;
}
