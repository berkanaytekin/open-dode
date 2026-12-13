---
name: sen-yapardin-hybrid-shorts-engine
description: >-
  Sen Yapardın (@senyapardin) YouTube kanalı için 9:16 dikey (1080×1920, 30 fps)
  kısa animasyonlar ve Shorts videoları üreten bütünleşik üretim motoru.
  Üç katmanlı hibrit mimari sunar: (1) Saniyeler içinde çıktı veren 2.5D el çizimi
  Three.js karikatür motoru, (2) aynı sahneyi Blender Cycles ile gerçek ışıkla
  işleyen path-tracing köprüsü ve (3) Poly Haven CC0 taranmış PBR yüzeyler/HDRI
  tabanlı sinematik Blender sahne kiti. Tek bir deterministik sahne dosyasından
  ön-prodüksiyon onayı, ara kare denetimi, prova tablosu (contact sheet) ve
  nihai MP4 çıktısına kadar kapalı döngü çalışır.
version: 3.0.0
---

# Sen Yapardın — Hibrit 2.5D & Blender Shorts Üretim Rehberi

Bu yetenek; **2.5D el çizimi karikatür estetiğini**, **Blender Cycles path-tracing ışık kalitesini** ve **gerçekçi PBR materyal/HDRI altyapısını** tek bir prodüksiyon hattında birleştirir. Tüm çıktılar **1080×1920 (9:16 dikey)**, **30 fps**, **H.264 (`yuv420p`)** formatında ve arayüz (GUI) açılmadan komut satırı üzerinden deterministik olarak üretilir.

---

## 1. Ön-Prodüksiyon Onay Kapısı (Zorunlu İlk Adım)

Herhangi bir `scene.js` veya `short.py` dosyası yazmadan ve render başlatmadan önce kullanıcıya mutlaka **üretim planını** sun ve açık onay al:

1. **Üretim Modu Seçimi:**
   * **Mod A — Hızlı 2.5D Karikatür (Varsayılan / <30 sn):** Three.js + Headless Chrome (`cartoon/make.mjs`).
   * **Mod B — Hibrit 2.5D + Cycles Işık (~1 saat / 9 sn):** Sahneyi Blender Cycles'a aktarıp gerçek sekme ışığı ve yumuşak gölgelerle işler, ardından 2.5D mürekkep çizgileri ve altyazılarla birleştirir (`--render blender`).
   * **Mod C — Sinematik Gerçekçi PBR (`kit/` + `short.py`):** Poly Haven CC0 dokuları ve HDRI gökyüzü kullanarak fotogerçekçi/stilize 3B sahne kurar.
2. **Hikaye ve Konsept Özeti:** 2–3 cümlede ana fikir, duygu tonu ve görsel metafor.
3. **Çekim (Shot) Listesi:** Toplam süre (ideal **8–12 sn**, 3–5 plan), her planın başlangıç/bitiş saniyesi, kamera ölçeği ve hareketi.
4. **Görsel ve Atmosfer Kimliği:** Renk paleti (sıcak gündüz / gece sıcak lamba / soğuk yağmur), mekan geometrisi, parçacıklar (`rain`, `dust`, `wet`) ve alan derinliği (`dof`).
5. **Karakter Kadrosu & Poz Akışı:** Karakter kimlikleri, yüz ifadeleri (`smirk`, `happy`, `tired`, `shock`, `down`, `angry`), duruş (`lean`) ve uzanma (`reach`) zamanlamaları.
6. **Zamanlanmış Altyazı Metni:** Ekranın %70 yüksekliğinde görünecek, **15–20 karakter/saniye (CPS)** okuma hızına uygun kısa replikler.

---

## 2. Mimari ve Dizin Yapısı

```text
├── SKILL.md                     # Bu ana üretim yönergesi
├── cartoon/                     # 2.5D El Çizimi Karikatür & Hibrit Cycles Motoru
│   ├── make.mjs                 # Headless Chrome kare yakalama & FFmpeg MP4 derleyici
│   ├── page.html                # WebGL sahne kabuğu
│   ├── look.js                  # 2.5D sahne motoru, EdgeShader, DofShader, kamera & altyazı
│   ├── person.js                # 1400×2100 prosedürel 2D karakter çizici & iskelet animatörü
│   ├── handoff.js               # Three.js sahnesini .glb + .json olarak Blender'a aktarıcı
│   ├── light.py                 # Blender Cycles path-tracing & .exr ışık haritası üretici
│   └── examples/                # Referans sahneler (milk-shop.js, night-baker.js)
├── kit/                         # Mod C: Blender Python Sinematik PBR Sahne Kiti
│   ├── build.py, flat.py, people.py, nature.py, assets.py, checks.py, render.py
└── examples/five-cents/         # Gerçekçi PBR + Poly Haven CC0 referans sahnesi
```

---

## 3. Mod A & Mod B: 2.5D Karikatür API Referansı (`cartoon/look.js`)

Tüm 2.5D sahneler `export default function build(L)` imzasına sahip tek bir `scene.js` dosyasıdır.

### Sahne ve Atmosfer (`L.scene`)
* `L.scene({ dur, bg, ground, edge, bloom, fog, sun, warm, wet, dust, rain, dof })`
  * `dur`: Toplam video süresi (saniye).
  * `bg` / `ground`: Gökyüzü ve zemin ana renkleri (hex).
  * `edge`: Mürekkep kontur kalınlığı (varsayılan `1.0`; koyu kahverengi `#43291c` fırça çizgisi).
  * `bloom`: `UnrealBloomPass` parıltı şiddeti (gece lambaları ve vitrinler için `0.25–0.45`).
  * `fog`: `{ color, density }` ile üstel atmosferik sis.
  * `wet`: `true` ise zemin üzerinde gökyüzü ve ışık yansımaları oluşturur.
  * `dust` / `rain`: Ortam parçacık yoğunluğu.
  * `dof`: `{ focus, range, blur }` — Karakterlerin 2D kesim kenarlarını bozmadan arka planı yumuşatan derinlik bulanıklığı.

### 3B Mekan ve Geometri İnşası
* `L.box(w, h, d, color, opts)` / `L.cyl(rt, rb, h, color, opts)` / `L.plane(w, h, color, opts)`
* `L.lamp(x, y, z, color, intensity)`: Sıcak noktasal ışık ve görünür ampul halesi ekler.
* **Kural:** Düz tek renkli yüzeyler yerine objeleri alt parçalara böl (raf, çerçeve, etiket, gölge şeridi) ki `EdgeShader` zengin el çizimi çizgileri yakalayabilsin.

### 2D Kesit Karakterler (`cartoon/person.js`)
* `const p = L.person(id, { x, y, z, scale, flip, coat, shirt, hair, skin })`
  * `p.face(t, expr)`: Zaman `t` anında yüz ifadesi (`'smirk'`, `'happy'`, `'tired'`, `'shock'`, `'down'`, `'angry'`).
  * `p.walk(t0, t1, x0, z0, x1, z1)`: İki nokta arasında sallanma adımlı yürüme.
  * `p.lean(t, angle)` / `p.wave(t0, t1)`: Gövde eğimi ve el sallama.
  * `p.reach(t, tx, ty, tz)` / `p.reachL(t, tx, ty, tz)`: Sağ veya sol kolu sahnedeki hedef 3B koordinata uzatır.
* `L.hands({ left, right })`: Birinci şahıs (POV) planlarında ekran altından uzanan karakter elleri.

### Kamera, Sürekli Hareket ve Altyazılar
* `L.shot(t0, t1, { cam, at, fov, creep, punches })`
  * `cam: [x, y, z]`, `at: [x, y, z]`: Kamera konumu ve bakış hedefi.
  * `creep`: Plan boyunca kameranın nefes almasını sağlayan zorunlu mikro-yakınlaştırma (`0.03–0.08`).
  * `punches: [[t, zoom], ...]`: Vurgulu anlarda ani odak yakınlaştırmaları.
* `L.sub(t0, t1, "Altyazı metni")`: Ekranın %70 yüksekliğinde, kelime bazlı vurgulanan okunaklı altyazı.

---

## 4. Mod C: Gerçekçi PBR ve Poly Haven Entegrasyonu (`kit/`)

Eğer sahne 2.5D karikatür yerine fotogerçekçi dokular (yıpranmış ahşap, ıslak asfalt, sıva, gerçek gökyüzü HDRI) gerektiriyorsa:

1. **Varlık Tedariği (`real-materials.md`):** Poly Haven API (`api.polyhaven.com`) üzerinden yalnızca **CC0 lisanslı** PBR doku setlerini (`Diffuse`, `Roughness`, `Normal GL` — `2k` veya `4k`) ve `EXR` HDRI haritalarını `assets_cache/` dizinine indir.
2. **Blender Sahne Kurulumu:** `kit/build.py` üzerinden mimariyi kur, `kit/flat.py` ile PBR düğüm ağlarını (node tree) bağla, `kit/checks.py` ile kadraj ve ışık taşması kontrollerini çalıştır.
3. **Render:** `kit/render.py` ile Cycles GPU/CPU üzerinden kareleri üret ve FFmpeg ile MP4'e dönüştür.

---

## 5. Komut Satırı Çalıştırma ve Kapalı Döngü Kalite Kontrol (QA)

Hiçbir sahneyi doğrudan tam video olarak basma; mutlaka şu **4 aşamalı doğrulama döngüsünü** izle:

### Adım 1: Kritik Kare (Still) Ön İzlemesi
Sahnenin kırılma anlarını (plan başlangıçları, el uzatma anları, altyazı girişleri) tekil PNG olarak bas ve görsel olarak incele:
```bash
node cartoon/make.mjs scene.js --stills 0.5,2.8,5.2,7.9 --out out/
```

### Adım 2: Hızlı Taslak Render & Prova Tablosu (Contact Sheet)
Tüm hareket akışını ve altyazı senkronizasyonunu doğrulamak için 2.5D hızlı taslağı üret ve 5×4 prova tablosu çıkar:
```bash
node cartoon/make.mjs scene.js --out out/draft.mp4
ffmpeg -y -i out/draft.mp4 -vf "fps=2,scale=270:480,tile=5x4" out/contact_sheet.png
```
**QA Kontrol Listesi:**
* Karakter ayakları zemine basıyor mu, havada asılı kalma veya geometri içine batma var mı?
* `reach()` hedefleri ilgili objeye (bardak, kapı kolu, tezgah) tam temas ediyor mu?
* Kamera kadrajı 9:16 dikey güvenli alan içinde mi (altyazılar ekranın %70 bandında çakışmasız mı)?
* Mürekkep çizgileri (`EdgeShader`) sahne derinliğini net ayırıyor mu?

### Adım 3: Hibrit Blender Cycles Işıklandırma (İsteğe Bağlı — Mod B)
Taslak onaylandıktan sonra gerçek küresel aydınlatma (GI) ve temas gölgeleri için Cycles köprüsünü çalıştır:
```bash
node cartoon/make.mjs scene.js --render blender --out out/final_cycles.mp4
```
*(Kesinti olursa önbelleğe alınan `.exr` ışık haritalarından kaldığı kareden devam eder.)*

### Adım 4: Teslimat
Nihai videonun teknik standartlarını (`1080x1920`, `30 fps`, `yuv420p`) `ffprobe` ile doğrula ve kullanıcıya çıktı yolunu raporla.