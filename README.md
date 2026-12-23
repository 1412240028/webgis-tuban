<div align="center">

<h1>WebGIS Kabupaten Tuban</h1>

<p><strong>Sistem Informasi Geografis Interaktif Potensi Wilayah Kabupaten Tuban, Jawa Timur</strong></p>

<p>
  <img src="https://img.shields.io/badge/Leaflet-1.9.4-199900?style=flat-square&logo=leaflet&logoColor=white" alt="Leaflet 1.9.4" />
  <img src="https://img.shields.io/badge/Vite-8.4.5-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 8.4.5" />
  <img src="https://img.shields.io/badge/Cakupan-20%2F20%20Kecamatan-1d5760?style=flat-square" alt="20 dari 20 Kecamatan" />
  <img src="https://img.shields.io/badge/Pariwisata-84%2F84%20Titik-6d28d9?style=flat-square" alt="84 dari 84 Destinasi Wisata" />
  <img src="https://img.shields.io/badge/Industri-28%20Objek%20%26%20Sentra-c2410c?style=flat-square" alt="28 Objek Industri dan Sentra IKM" />
  <img src="https://img.shields.io/badge/Mode%20Ringan-82%2C9%20KB%20GeoJSON-0f766e?style=flat-square" alt="Mode Ringan 82,9 KB" />
</p>

<p>
  <a href="#fitur-utama">Fitur Utama</a> &middot;
  <a href="#dataset--ringkasan-statistik">Dataset</a> &middot;
  <a href="#arsitektur-aplikasi">Arsitektur</a> &middot;
  <a href="#mode-performa">Mode Performa</a> &middot;
  <a href="#instalasi--penggunaan">Instalasi</a> &middot;
  <a href="#sumber-data--transparansi">Sumber Data</a>
</p>

</div>

---

**WebGIS Kabupaten Tuban** memvisualisasikan batas administrasi **20 kecamatan** beserta potensi **4 sektor utama** — **Pertanian**, **Perikanan**, **Industri & IKM**, dan **Pariwisata** — dalam antarmuka *full-bleed map workspace* yang responsif, bebas API key untuk peta dasar, dan dioptimalkan agar tetap ringan di perangkat berspesifikasi rendah.

---

## Fitur Utama

| Kategori | Fitur | Keterangan |
| :--- | :--- | :--- |
| **Antarmuka GIS** | *Full-bleed workspace* | Top bar ramping (48 px), sidebar docked *collapsible* (`Layer` / `Informasi`), legenda mengambang yang bisa dilipat, serta drawer responsif untuk mobile. |
| **Pencarian Terpadu** | Autocomplete lintas layer | Cari **kecamatan**, **destinasi wisata** (nama/desa), maupun **objek industri & sentra IKM** (nama/subsektor/desa) dengan navigasi keyboard (`↑`, `↓`, `Enter`, `Esc`). |
| **Visualisasi Tematik** | Choropleth + *point overlay* | Peta kuantil untuk Pertanian & Perikanan, klasifikasi zonasi/sorotan + marker untuk Industri & IKM, serta choropleth + marker proporsional pengunjung untuk Pariwisata. |
| **Filter & Inspektor** | Kontekstual & interaktif | Dashboard KPI industri dengan *mini bar chart*, filter kategori marker industri, daftar objek per kecamatan yang bisa diklik untuk zoom, **Salin koordinat**, dan **Buka di Maps**. |
| **Peta Dasar** | 4 pilihan bebas API key | **Bersih** (Esri World Light Gray Canvas), **OSM** (OpenStreetMap), **Satelit** (Esri World Imagery), dan **Topografi** (OpenTopoMap) dengan penyesuaian kontras batas otomatis. |
| **Kontrol & Telemetri** | Bar informasi langsung | Koordinat kursor (`WGS 84 / EPSG:4326`), tingkat zoom (`Z`), skala metrik Leaflet, atribusi peta dinamis, dan toggle label nama kecamatan. |
| **Performa** | Mode `Otomatis` / `Standar` / `Ringan` | Deteksi CPU/RAM/hemat data otomatis, GeoJSON tereduksi **94,7%**, serta opsi **Sembunyikan peta dasar** untuk menghemat RAM dan kuota. |

---

## Dataset & Ringkasan Statistik

Seluruh data tematik disimpan sebagai JSON statis di `public/data/potensi/` dan diverifikasi terhadap poligon batas kecamatan di `public/data/administrasi/kecamatan-tuban.geojson`.

| Sektor | File Data | Tahun Data | Cakupan | Highlight Utama |
| :--- | :--- | :---: | :---: | :--- |
| **Pertanian (Padi)** | `pertanian.json` | 2024 | 20/20 kec. | Total **681.236 ton** pada **109.525 ha** |
| **Perikanan Budidaya** | `perikanan.json` | 2021 | 20/20 kec. | Total **44.167,8 ton** |
| **Industri & IKM** | `industri.json` | 2017–2024 | 20/20 kec. + **28 titik** | PDRB pengolahan **30,69%** · **7.567 IKM** (2024) |
| **Pariwisata** | `pariwisata.json` | 2024–2025 | 19/20 kec. + **84/84 titik** | **6.041.253** kunjungan kab. (2024) |

<details>
<summary><strong>🌾 Detail Sektor Pertanian (Padi, 2024)</strong></summary>

- **Indikator choropleth:** `produksi_padi_ton` (klasifikasi kuantil 5 kelas: Sangat Rendah → Sangat Tinggi).
- **Total Kabupaten Tuban:** **681.236 ton** produksi padi dari **109.525 ha** luas panen.
- **3 Kecamatan Tertinggi:**
  1. **Widang** — `111.710 ton` (`16.844 ha`)
  2. **Soko** — `94.307 ton` (`14.459 ha`)
  3. **Plumpang** — `69.634 ton` (`10.480 ha`)
- **Metrik tambahan di Inspektor:** Produktivitas rata-rata (`ton/ha`) dihitung otomatis dari rasio produksi terhadap luas panen.
- **Sumber:** BPS Kabupaten Tuban, bersumber dari Dinas Pertanian dan Ketahanan Pangan Kabupaten Tuban.

</details>

<details>
<summary><strong>🐟 Detail Sektor Perikanan (Budidaya, 2021)</strong></summary>

- **Indikator choropleth:** `produksi_perikanan_budidaya_ton` (klasifikasi kuantil 5 kelas).
- **Total Kabupaten Tuban:** **44.167,8 ton**.
- **3 Kecamatan Tertinggi:**
  1. **Widang** — `9.226,80 ton`
  2. **Jenu** — `7.395,08 ton`
  3. **Plumpang** — `6.985,02 ton`
- **Sumber:** BPS (publikasi 2022), dimuat dalam *Laporan Kajian Model Pengelolaan BUMDes dalam Membangun Perekonomian Desa di Kabupaten Tuban* (Tabel 4.8, hlm. 69).

</details>

<details>
<summary><strong>🏭 Detail Sektor Industri &amp; IKM (2017–2024)</strong></summary>

- **Regulasi acuan:** Perda Kabupaten Tuban No. 2 Tahun 2023 tentang *Rencana Pembangunan Industri Kabupaten Tuban Tahun 2023–2043*.
- **Indikator makro kabupaten:**
  - **Total IKM:** `7.820 unit` (2023) → `7.567 unit` (2024, −3,2%) — *RPJMD 2025–2029 / Disnakerin*.
  - **Kontribusi PDRB Industri Pengolahan:** **`30,69%`** — *Kajian Pengembangan Kompetensi Industri / Pemkab Tuban*.
  - **Pertumbuhan PDRB 2024:** **`+5,63%`** (target RPJMD: `7,53%`) — *LKjIP Kabupaten Tuban 2024*.
  - **UMKM makro 2023:** `52.550 unit`.
  - **Fasilitasi pendaftaran merek IKM gratis (Disnakerin):** `30` (2022) → `52` (2023) → **`130 IKM`** (2024).
- **Klasifikasi 20/20 kecamatan:**
  - **IKM kecil terbanyak (2017):** Kerek (`1.034 unit`)
  - **IKM menengah terbanyak (2017):** Plumpang (`17 unit`)
  - **Kawasan industri strategis:** Jenu, Tambakboyo, Merakurak
  - **Konsentrasi industri menengah (kajian 2024):** Bancar, Palang, Semanding, Rengel, Widang, Grabagan, Jatirogo
  - **Sentra energi & hulu migas:** Soko, Senori
  - **Sentra IKM unggulan:** Tuban, Parengan, Montong, Singgahan
  - **IKM mikro & pengolahan pangan:** Bangilan, Kenduruan
- **Sebaran 28 titik `objek_industri` (bisa difilter di peta):**
  - `industri_besar` (**8**): PT Semen Indonesia Tuban (`Kerek`), PT Solusi Bangun Indonesia (`Tambakboyo`), PT UTSG (`Kerek`), PT TPPI (`Jenu`), PT IKSG (`Jenu`), MPS Widang / PT Warahma Biki Makmur (`Widang`), PT Istana Cipta Sembada (`Jenu`), PT Varia Usaha Beton (`Jenu`).
  - `kawasan_industri` (**2**): Kawasan Industri Tuban / KIT (`Jenu`, ±233 ha), Terminal Khusus / Pelabuhan SIG (`Jenu`).
  - `energi_migas` (**6**): PLTU Tanjung Awar-Awar 2×350 MW (`Jenu`), Proyek Kilang GRR Tuban / Pertamina Rosneft (`Jenu`), Fuel Terminal Tuban (`Jenu`), Pertamina EP Sukowati CPA Rahayu (`Soko`), Lapangan Migas Tapen (`Senori`), Area Sumur Migas Kumpulrejo (`Bangilan`).
  - `sentra_ikm` (**11**): Batik Tenun Gedog Margorejo (`Kerek`), Gerabah Ngadirejo (`Rengel`), Gerabah Selogabus (`Parengan`), Batik Tulis Sumurgung (`Tuban`), Batik Tulis Gesikharjo (`Palang`), Ikan Asap Plaza Ikan Karangsari (`Tuban`), Kerupuk Ikan Pabeyan (`Tambakboyo`), Anyaman Bambu Kebomlati (`Plumpang`), Klaster Pengolahan Batu Kapur Plumpang (`Plumpang`), Kerajinan Bambu Guwoterus (`Montong`), Batik Gedog & Olahan Desa Binangun (`Singgahan`).
  - `pendukung_ikm` (**1**): Rumah Kemasan Kabupaten Tuban / Disnakerin (`Tuban`).
- **4 Program pembinaan daerah yang dirangkum:** *Merindu MAS*, *Fasilitasi Pendaftaran Merek IKM Gratis*, *KLIK / 100% Tuban / KIOS KITA*, dan *TOSS & JEMPOL ANANDA*.

</details>

<details>
<summary><strong>🗺️ Detail Sektor Pariwisata (2024–2025)</strong></summary>

- **Cakupan destinasi:** **84 dari 84** destinasi telah memiliki koordinat `lat`/`lng` valid (tersebar di **19 kecamatan**; Kecamatan Widang tidak memiliki destinasi pada daftar sumber 2025).
- **Komposisi jenis destinasi:**
  - Wisata Buatan: **32**
  - Wisata Alam: **25**
  - Wisata Religi: **19**
  - Wisata Agro: **4**
  - Wisata Budaya: **2**
  - Wisata Event: **1**
  - Wisata Edukasi: **1**
- **5 Kecamatan dengan destinasi terbanyak:** `Semanding` (**15**), `Merakurak` (**10**), `Palang` (**8**), `Tuban` (**7**), `Jenu` (**7**).
- **Data kunjungan 2024 (RPJMD 2025–2029):**
  - Total kunjungan kabupaten: **`6.041.253`** (`6.041.169` nusantara, `84` mancanegara).
  - Rincian per objek tersedia untuk **12 destinasi** dengan jumlah **5.277.242 kunjungan** (±87% total kabupaten). Ukuran marker pada peta berskala akar kuadrat terhadap jumlah pengunjung 2024.
- **Sumber koordinat:** **35** destinasi mencatat `koordinat_sumber` secara eksplisit di file JSON (sisa 49 berasal dari kurasi data awal & kandidat tanpa kolom sumber).
- **Catatan koreksi lokasi:** `#21 Tebing Pelangi` (`Tuwiri Kulon`) disesuaikan kecamatannya ke `Merakurak`; `#59 Makam Pangeran Atasangin` digeser tipis ±21 m dari `#83 Makam Brawijaya Pamungkas` (satu kompleks) agar kedua titik dapat diklik terpisah.

</details>

---

## Arsitektur Aplikasi

```mermaid
flowchart LR
    subgraph Data["public/data"]
        G1["kecamatan-tuban.geojson (1,52 MB)"]
        G2["kecamatan-tuban-ringan.geojson (82,9 KB)"]
        D1["pertanian.json"]
        D2["perikanan.json"]
        D3["industri.json"]
        D4["pariwisata.json"]
    end

    subgraph App["src/main.js (Vite + Leaflet)"]
        Perf["Deteksi dan Mode Performa"]
        Load["Loader Promise.allSettled + geoCache"]
        Search["Pencarian Terpadu"]
        Layers["4 Modul Sektor Tematik"]
    end

    subgraph View["Leaflet Panes dan UI"]
        BM["Basemap Tile Layer (4 Pilihan)"]
        Poly["Poligon Administrasi (Canvas)"]
        PInd["Pane industry-points (z-index 655)"]
        PTour["Pane tourism-points (z-index 650)"]
        UI["Sidebar Tab, Legend, Status Bar"]
    end

    G1 --> Perf
    G2 --> Perf
    Perf --> Load
    Perf --> BM
    D1 --> Load
    D2 --> Load
    D3 --> Load
    D4 --> Load
    Load --> Layers
    Load --> Search
    Layers --> Poly
    Layers --> PInd
    Layers --> PTour
    Layers --> UI
    Search --> UI
```

---

## Mode Performa

Aplikasi dirancang agar tetap lancar di laptop/HP lawas (*low-end device*) maupun koneksi seluler lambat. Preferensi disimpan di `localStorage` (`webgis-tuban-perf-mode` & `webgis-tuban-hide-basemap`).

| Aspek | Mode Standar | Mode Ringan |
| :--- | :--- | :--- |
| **GeoJSON Administrasi** | `kecamatan-tuban.geojson` (**1,52 MB**, 45.119 titik) | `kecamatan-tuban-ringan.geojson` (**82,9 KB**, 3.918 titik — **94,7% lebih kecil**) |
| **Penyederhanaan** | `smoothFactor: 1.0` | Douglas-Peucker (`0.00025°`) + `smoothFactor: 2.2` |
| **Pemuatan Tile** | Semua lapisan basemap (`keepBuffer: 2`) | Hanya lapisan dasar (`updateWhenIdle: true`, `keepBuffer: 1`, `detectRetina: false`) |
| **Efek Visual CSS** | Blur, bayangan, transisi normal | Tanpa `backdrop-filter`, `box-shadow`, `transition`, dan `animation` |
| **Interaksi Peta** | Tooltip hover & animasi pan/zoom aktif | Tooltip hover dimatikan, animasi navigasi `false`, throttle koordinat kursor `120 ms` |
| **Opsi Hemat RAM** | Switch **Sembunyikan peta dasar** tersedia di semua mode (garis batas otomatis menyesuaikan kontras) | Sama; klik kartu peta dasar langsung memunculkan kembali basemap |

**Aturan Mode `Otomatis`:** otomatis beralih ke **Mode Ringan** apabila browser melaporkan salah satu kondisi berikut: `hardwareConcurrency <= 4`, `deviceMemory <= 4`, `navigator.connection.saveData === true`, jaringan `slow-2g` / `2g` / `3g`, atau `prefers-reduced-motion: reduce`.

---

## Peta Dasar

Seluruh peta dasar tidak memerlukan API key:

| Label | Penyedia | Zoom Maks. | Catatan |
| :--- | :--- | :---: | :--- |
| **Bersih** *(default)* | Esri World Light Gray Canvas (Base + Reference) | `19` *(native `16`)* | Menggantikan CARTO Positron yang kini meminta API key. |
| **OSM** | OpenStreetMap Standard | `19` | Detail jalan, POI, dan fasilitas umum lengkap. |
| **Satelit** | Esri World Imagery | `19` | Warna garis batas otomatis berubah biru muda/putih untuk kontras. |
| **Topografi** | OpenTopoMap | `17` | Kontur elevasi & relief perbukitan karst Tuban. |

---

## Struktur Proyek

```text
webgis-tuban/
├── index.html                           # Shell aplikasi (top bar, sidebar tab, map stage, status bar)
├── vite.config.js                       # Konfigurasi Vite dev server
├── package.json                         # Dependensi (leaflet ^1.9.4, vite ^8.4.5)
├── public/
│   ├── favicon.svg                      # Lapisan dasar logo kustom & favicon
│   ├── icons.svg                        # Lapisan aksen logo kustom (ditumpuk di top bar)
│   └── data/
│       ├── administrasi/
│       │   ├── kecamatan-tuban.geojson         # Batas 20 kecamatan resolusi penuh (1,52 MB)
│       │   └── kecamatan-tuban-ringan.geojson  # Versi tereduksi untuk Mode Ringan (82,9 KB)
│       └── potensi/
│           ├── pertanian.json           # Produksi padi & luas panen 2024 (20 kec.)
│           ├── perikanan.json           # Perikanan budidaya 2021 (20 kec.)
│           ├── industri.json            # 20 kec., 28 objek/sentra, makro & program pembinaan
│           └── pariwisata.json          # 84 destinasi (84/84 koordinat) & kunjungan 2024
├── scripts/
│   ├── isi-koordinat.mjs                # Skrip Overpass API (OSM) + validasi batas kecamatan
│   └── koordinat-perlu-ditinjau.json    # Arsip tinjauan kandidat OSM awal
└── src/
    ├── main.js                          # Logika peta, sektor, pencarian, performa & inspektor
    └── style.css                        # Design system (IBM Plex Sans/Mono, mode ringan, responsif)
```

---

## Instalasi & Penggunaan

### Prasyarat
- **Node.js** 18+ (disarankan versi LTS terbaru)
- **npm**

### Menjalankan Secara Lokal

```bash
# 1. Clone repositori
git clone https://github.com/1412240028/webgis-tuban.git
cd webgis-tuban

# 2. Pasang dependensi
npm install

# 3. Jalankan server pengembangan (Vite)
npm run dev
```

Buka URL lokal yang ditampilkan terminal (biasanya `http://localhost:5173`).

### Build & Pratinjau Produksi

```bash
npm run build     # Menghasilkan bundle statis siap deploy di folder dist/
npm run preview   # Meninjau hasil build produksi secara lokal
```

### Skrip Bantu Koordinat Pariwisata

Skrip [isi-koordinat.mjs](scripts/isi-koordinat.mjs) mengambil kandidat POI dari OpenStreetMap (Overpass API) dan memverifikasi bahwa setiap titik berada di dalam poligon kecamatannya (toleransi pesisir `500 m`). Koordinat yang sudah terisi tidak akan ditimpa kecuali memakai flag `--timpa`.

```bash
node scripts/isi-koordinat.mjs
node scripts/isi-koordinat.mjs --dari-berkas respon-overpass.json
node scripts/isi-koordinat.mjs --timpa
```

---

## Sumber Data & Transparansi

<details>
<summary><strong>Lihat daftar sumber resmi &amp; catatan keterbatasan data</strong></summary>

### Sumber Resmi
- **Batas Administrasi:** GeoJSON 20 kecamatan Kabupaten Tuban (`public/data/administrasi/`).
- **Pertanian:** BPS Kabupaten Tuban / Dinas Pertanian dan Ketahanan Pangan Kabupaten Tuban (2024).
- **Perikanan:** BPS (2022), *Laporan Kajian Model Pengelolaan BUMDes dalam Membangun Perekonomian Desa di Kabupaten Tuban*, Tabel 4.8 hlm. 69.
- **Industri & IKM:**
  - Perda Kabupaten Tuban No. 2 Tahun 2023 (*Rencana Pembangunan Industri Kabupaten Tuban 2023–2043*) — `peraturan.bpk.go.id`.
  - RPJMD Kabupaten Tuban 2025–2029, LKjIP Kabupaten Tuban 2024, dan *Kajian Pengembangan Kompetensi Industri Kabupaten Tuban* (Agustus 2024).
  - Disnakerin Kab. Tuban (`tubankab.go.id`), SINFRA Provinsi Jawa Timur (`jatimprov.go.id`), BPK RI, Kemenpar, dan SIDITA Disbudpar Jatim.
  - Situs resmi perusahaan: `sig.id`, `solusibangunindonesia.com`, `utsg.co.id`, `kig.co.id`, `tppi.co.id`, `iksg.co.id`, `plnnusantarapower.co.id`, `pertamina.com`, `variabeton.com`.
- **Pariwisata:** Data terbuka *Destinasi Wisata di Tuban Tahun 2025* (nama pengelola perorangan sengaja tidak dipublikasikan) & RPJMD Kabupaten Tuban 2025–2029 untuk kunjungan 2024.

### Keterbatasan yang Perlu Diketahui
- **Industri:** Rincian jumlah unit IKM terbaru untuk seluruh 20 kecamatan belum dirilis terbuka dalam satu tabel tunggal; angka unit per kecamatan pada dataset tetap hanya mencantumkan sorotan peta 2017 (`Kerek` & `Plumpang`), tanpa mengarang angka untuk 18 kecamatan lainnya.
- **Pendekatan koordinat:** Beberapa titik wisata dan sentra IKM menggunakan pendekatan koordinat pusat desa/kantor desa (BIG/Wikipedia) atau *Plus Code* Google Maps ketika pin lokasi spesifik tidak tersedia di direktori publik. Detailnya dicatat pada field `koordinat_sumber`.
- **Titik pesisir/lepas pantai:** Beberapa titik pesisir berada ≤ 500 m dari tepi poligon administrasi karena reklamasi/dermaga atau generalisasi garis pantai (`#12`, `#14`, `#66` pada pariwisata; `PLTU Tanjung Awar-Awar` & `Tersus SIG` pada industri).
- **Kunjungan pariwisata:** Data kunjungan per objek 2024 baru tersedia untuk 12 dari 84 destinasi (±87% total kunjungan kabupaten).

</details>

---

## Roadmap

- [ ] Memperbarui tabel jumlah unit IKM 20/20 kecamatan apabila dataset resmi terbaru sudah dirilis oleh Disnakerin / BPS.
- [ ] Menambahkan filter kategori wisata (Alam, Religi, Buatan, Agro, Budaya, Edukasi, Event).
- [ ] Menambahkan alat ukur jarak/luas sederhana di atas peta.
- [ ] Verifikasi visual lapangan untuk titik-titik yang masih memakai pendekatan pusat desa.

---

<div align="center">
  <p>Dibuat untuk eksplorasi &amp; visualisasi potensi wilayah <strong>Kabupaten Tuban</strong>.</p>
  <p><a href="https://github.com/1412240028/webgis-tuban">Repositori GitHub</a></p>
</div>
