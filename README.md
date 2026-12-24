<div align="center">

<h1>WebGIS Kabupaten Tuban</h1>

<p><strong>Sistem Informasi Geografis Interaktif Potensi Wilayah Kabupaten Tuban, Jawa Timur</strong></p>

<p>
  <img src="https://img.shields.io/badge/Leaflet-1.9.4-199900?style=flat-square&logo=leaflet&logoColor=white" alt="Leaflet 1.9.4" />
  <img src="https://img.shields.io/badge/Vite-8.4.5-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 8.4.5" />
  <img src="https://img.shields.io/badge/Layer%20Tematik-5%20Sektor-0f766e?style=flat-square" alt="5 Layer Tematik" />
  <img src="https://img.shields.io/badge/Cakupan-20%2F20%20Kecamatan-1d5760?style=flat-square" alt="20 dari 20 Kecamatan" />
  <img src="https://img.shields.io/badge/Geologi-28%20Titik%20Karst%20%26%20Mineral-7c4a1e?style=flat-square" alt="28 Titik Geologi" />
  <img src="https://img.shields.io/badge/Industri-28%20Objek%20%26%20Sentra-c2410c?style=flat-square" alt="28 Objek Industri dan Sentra IKM" />
  <img src="https://img.shields.io/badge/Pariwisata-84%2F84%20Titik-6d28d9?style=flat-square" alt="84 dari 84 Destinasi Wisata" />
  <img src="https://img.shields.io/badge/Mode%20Ringan-82%2C9%20KB%20GeoJSON-334155?style=flat-square" alt="Mode Ringan 82,9 KB" />
</p>

<p>
  <a href="#kesesuaian-4-tema-dokumen">Tema Acuan</a> &middot;
  <a href="#fitur-utama">Fitur Utama</a> &middot;
  <a href="#dataset--ringkasan-statistik">Dataset</a> &middot;
  <a href="#arsitektur-aplikasi">Arsitektur</a> &middot;
  <a href="#mode-performa">Mode Performa</a> &middot;
  <a href="#instalasi--penggunaan">Instalasi</a> &middot;
  <a href="#sumber-data--transparansi">Sumber Data</a>
</p>

</div>

---

**WebGIS Kabupaten Tuban** memvisualisasikan batas administrasi **20 kecamatan** beserta potensi **5 layer tematik** — **Pertanian & Pangan**, **Perikanan & Pesisir**, **Geologi & Pertambangan**, **Industri & IKM**, dan **Pariwisata** — dalam antarmuka *full-bleed map workspace* yang responsif, bebas API key untuk peta dasar, dan dioptimalkan agar tetap ringan di perangkat berspesifikasi rendah.

---

## Kesesuaian 4 Tema Dokumen

Struktur layer aplikasi mengacu pada dokumen *INFORMASI PETA DIGITAL TEMATIK POTENSI WILAYAH TUBAN*:

| Tema Dokumen Acuan | Kecamatan Prioritas | Layer WebGIS Terkait | Status Cakupan |
| :--- | :--- | :--- | :--- |
| **01. Pesisir, Industri & Pelabuhan** | Bancar, Tambakboyo, Jenu, Tuban, Palang | `Industri & IKM` + `Perikanan & Pesisir` | 20/20 kec., 28 objek industri, 5 titik TPI/pelabuhan/pesisir, data budidaya (2021), kisaran tangkap (kab.) & tanah Regosol/Aluvial (RTRW). |
| **02. Geologi & Pertambangan** | Singgahan, Kerek, Montong, Merakurak, Rengel, Soko | `Geologi & Pertambangan` | 20/20 kec. (dominan tingkat kecamatan), kerangka 11 formasi stratigrafi Zona Rembang, 28 titik karst/mata air/mineral dengan `status_pemanfaatan`. |
| **03. Pertanian & Lahan Pangan** | Widang, Plumpang, Soko, Rengel, Parengan | `Pertanian & Pangan` | Produksi padi 2024 (20/20 kec.), total & klaster jagung (2024), hortikultura kualitatif, koridor Bengawan Solo & jenis tanah RTRW. |
| **04. Pariwisata (Religi, Alam & Budaya)** | Tuban, Semanding, Singgahan | `Pariwisata` | 84/84 destinasi berkoordinat, 12 data kunjungan (2024), serta **6 klaster berbasis karakteristik objek** dengan filter interaktif. |

---

## Fitur Utama

| Kategori | Fitur | Keterangan |
| :--- | :--- | :--- |
| **Antarmuka GIS** | *Full-bleed workspace* | Top bar ramping, sidebar docked *collapsible* (`Layer` / `Informasi`), legenda mengambang yang bisa dilipat, serta drawer responsif untuk mobile. |
| **Pencarian Terpadu** | Autocomplete lintas 5 layer | Cari **kecamatan**, **TPI/pelabuhan pesisir**, **mata air/karst/prospek mineral**, **industri & sentra IKM**, maupun **destinasi wisata** dengan navigasi keyboard (`↑`, `↓`, `Enter`, `Esc`). |
| **Visualisasi Tematik** | Choropleth + *point overlay* | Kuantil padi & perikanan budidaya, zona fisiografi geologi, klasifikasi zonasi industri, serta marker interaktif pada 4 layer (`fishery`, `geology`, `industry`, `tourism`). |
| **Filter & Inspektor** | Panel ringkasan kontekstual | Dashboard ringkasan per layer aktif, filter kategori **Geologi** (3 kategori) & **Industri** (5 kategori), filter **Klaster Pariwisata** (6 klaster), **Salin koordinat**, dan **Buka di Maps**. |
| **Peta Dasar** | 4 pilihan bebas API key | **Bersih** (Esri World Light Gray Canvas), **OSM** (OpenStreetMap), **Satelit** (Esri World Imagery), dan **Topografi** (OpenTopoMap) dengan penyesuaian kontras batas otomatis. |
| **Kontrol & Telemetri** | Bar informasi langsung | Koordinat kursor (`WGS 84 / EPSG:4326`), tingkat zoom (`Z`), skala metrik Leaflet, atribusi peta dinamis, dan toggle label nama kecamatan. |
| **Performa** | Mode `Otomatis` / `Standar` / `Ringan` | Deteksi CPU/RAM/hemat data otomatis, GeoJSON tereduksi **94,7%**, serta opsi **Sembunyikan peta dasar** untuk menghemat RAM dan kuota. |

---

## Dataset & Ringkasan Statistik

Seluruh data tematik disimpan sebagai JSON statis di `public/data/potensi/` dan diverifikasi terhadap poligon batas kecamatan di `public/data/administrasi/kecamatan-tuban.geojson`.

| Layer | File Data | Tahun Data | Cakupan | Highlight Utama |
| :--- | :--- | :---: | :---: | :--- |
| **Pertanian & Pangan** | `pertanian.json` | 2024 | 20/20 kec. | Padi **681.236 ton** (`109.525 ha`) · Jagung kab. **774.322 ton** · Hortikultura & tanah RTRW |
| **Perikanan & Pesisir** | `perikanan.json` | 2021–2024 | 20/20 kec. + **5 titik** | Budidaya **44.167,8 ton** (2021) · Tangkap kab. **33.170–34.043 ton/th** · PPP Bulu & TPI Karangagung |
| **Geologi & Pertambangan** | `geologi.json` | Regional / 2024 | 20/20 kec. + **28 titik** | Zona Rembang · **11 formasi stratigrafi** · 6 kec. prioritas · 13 mata air, 5 karst/gua, 10 mineral |
| **Industri & IKM** | `industri.json` | 2017–2024 | 20/20 kec. + **28 titik** | PDRB pengolahan **30,69%** · **7.567 IKM** (2024) · Perda No. 2/2023 |
| **Pariwisata** | `pariwisata.json` | 2024–2025 | 19/20 kec. + **84/84 titik** | **6.041.253** kunjungan kab. (2024) · **6 klaster** berbasis karakteristik |

<details>
<summary><strong>🌾 Detail Pertanian &amp; Lahan Pangan (2024)</strong></summary>

- **Indikator choropleth:** `produksi_padi_ton` (klasifikasi kuantil 5 kelas: Sangat Rendah → Sangat Tinggi).
- **Padi (2024, 20 kecamatan):** Total **681.236 ton** dari **109.525 ha** luas panen. Tiga tertinggi: **Widang** (`111.710 ton`), **Soko** (`94.307 ton`), **Plumpang** (`69.634 ton`).
- **Jagung (2024):** Total kabupaten **774.322 ton** (`137.121 ha` panen, produktivitas `56,47 ku/ha`; 2023: `778.477 ton`) — *LKjIP / DKP2P Kabupaten Tuban*. Klaster tingkat kecamatan (`tertinggi`, `menengah`, `sedang`, `kecil`, `terendah`) merujuk olahan BPS / `tubankab.go.id`; `Palang` dan `Singgahan` diberi label `belum_terklasifikasi` karena tidak tercantum di ringkasan klaster terbuka.
- **Hortikultura (kualitatif):** Cabai rawit/merah, bawang merah, mangga, semangka, dan melon berdasarkan RTRW Kabupaten Tuban (kawasan hortikultura & agropolitan) serta kajian akademik.
- **Jenis tanah & koridor pangan:** Atribut `jenis_tanah` (`Aluvial`, `Regosol`, `Grumusol`, `Mediteran Merah Kuning`) dari RTRW dan penanda `kawasan_bengawan_solo` (`Widang`, `Plumpang`, `Soko`, `Rengel`, `Parengan`).

</details>

<details>
<summary><strong>🐟 Detail Perikanan &amp; Pesisir (2021–2024)</strong></summary>

- **Sublayer Budidaya (choropleth 2021, 20 kec.):** Total **44.167,8 ton** (*BPS, publikasi 2022, Tabel 4.8 hlm. 69*). Tiga tertinggi: **Widang** (`9.226,80 ton`), **Jenu** (`7.395,08 ton`), **Plumpang** (`6.985,02 ton`).
- **Sublayer Perikanan Tangkap &amp; Pesisir (2023–2024):** Dipisahkan secara eksplisit dari data budidaya. Volume tangkap kabupaten berada pada kisaran **33.170 – 34.043 ton/tahun** (*LKjIP / kajian Unigoro*).
- **5 Titik `objek_pesisir`:** Pelabuhan Perikanan Pantai (**PPP) Bulu** (`Bancar`; kajian bioekonomi tembang MSY ±2.486 ton, JTB ±2.238 ton), **TPI / PPI Karangagung** (`Palang`), **Sentra Ikan Asap Plaza Ikan Karangsari** (`Tuban`), **Sentra Pengolahan &amp; Pesisir Pabeyan** (`Tambakboyo`), dan **Terminal Khusus / Pelabuhan SIG** (`Jenu`).
- **Karakteristik tanah pesisir:** Informasi `Regosol`, `Aluvial`, `Grumusol`, dan `Mediteran Merah Kuning` per kecamatan merujuk RTRW.

</details>

<details>
<summary><strong>🪨 Detail Geologi &amp; Pertambangan (Zona Rembang)</strong></summary>

- **Kerangka fisiografi:** **Zona Rembang / Pegunungan Kapur Utara (Antiklinorium Rembang)** pada Cekungan Jawa Timur Utara, mencakup **11 formasi stratigrafi utama** (`Formasi Ngimbang` → `Kujung` → `Prupuh` → `Tuban` → `Tawun/Anggota Ngrayong` → `Bulu` → `Wonocolo` → `Ledok` → `Mundu` → `Paciran` → `Lidah & Endapan Aluvium`).
- **6 Kecamatan prioritas dokumen:** `Singgahan`, `Kerek`, `Montong`, `Merakurak`, `Rengel`, dan `Soko`.
- **5 Zona dominan tingkat kecamatan:** Karst &amp; tambang prioritas (`6 kec.`), Karst/batugamping/dolomit sekunder (`4 kec.`), Pesisir &amp; pasir kuarsa (`4 kec.`), Perbukitan transisi Rembang (`4 kec.`), dan Endapan aluvium Bengawan Solo (`2 kec.`).
- **28 Titik `objek_geologi` tervalidasi poligon GeoJSON (3 kategori netral):**
  - `hidrogeologi` (**13**): dipisahkan tegas per `subtipe` — `mata_air` (**9**: Sendang Beron `±458 L/detik`, Sendang Bektiharjo `580 – 1.123 L/detik`, Sumber Krawak, Sendang Maibit, Silowo, Sendang Wangi, Sendang Asmoro, Sumber Ngipeng, Sumber Air Jegulo), `sungai_bawah_tanah` (**1**: Goa Ngerong `573,7 L/detik`), `air_terjun` (**1**: Air Terjun Nglirip), dan `mata_air_hangat` (**2**: Prataan, Sumber Beji).
  - `fitur_karst_gua` (**5**): `gua_karst` (Goa Akbar, Goa Suci), `tebing_singkapan` (Tebing Pelangi), dan `puncak_karst` (Bukit Karst Ngandong, Puncak Rengit).
  - `potensi_mineral` (**10**): `pasir_kuarsa` (Bancar Latsari &amp; Bulujowo), `dolomit` (Palang Leran Wetan &amp; Wangun), dan `batugamping_kalsit` (Montong, Kerek, Rengel, Soko, Singgahan, Merakurak).
- **Status pemanfaatan (non-legalistik):** `prioritas_konservasi_ekologis` (**18**, *bukan* penetapan KBAK resmi), `rekomendasi_wpr_esdm` (**1**, Leran Wetan — kajian Tekmira ESDM), `tidak_layak_wpr_rtrw` (**1**, Wangun — dekat permukiman &amp; situs Goa Suci), `tambang_lokal_dan_prospek` (**2**, Bancar), dan `prospek_konseptual_kecamatan` (**6**, bukan lokasi IUP terukur).
- **Presisi koordinat (`presisi_koordinat`):** `titik_lokasi` (**16**), `pendekatan_desa` (**6**), dan `centroid_kecamatan` (**6**, digambar dengan garis putus-putus pada peta).
- **Catatan status KBAK:** Segmen barat Pegunungan Kapur Utara telah memiliki KBAK Sukolilo (*Kepmen ESDM No. 2641 K/40/MEM/2014*); di Kabupaten Tuban status formal KBAK merujuk kajian inventarisasi Badan Geologi &amp; zonasi RTRW daerah di bawah Permen ESDM No. 17/2012.

</details>

<details>
<summary><strong>🏭 Detail Industri &amp; IKM (2017–2024)</strong></summary>

- **Regulasi acuan:** Perda Kabupaten Tuban No. 2 Tahun 2023 (*Rencana Pembangunan Industri Kabupaten Tuban 2023–2043*).
- **Indikator makro:** Total IKM `7.820 unit` (2023) → **`7.567 unit`** (2024, −3,2%); kontribusi PDRB pengolahan **`30,69%`**; pertumbuhan PDRB 2024 **`+5,63%`** (target RPJMD `7,53%`); UMKM makro 2023 `52.550 unit`; fasilitasi merek IKM gratis `30` (2022) → `52` (2023) → **`130`** (2024).
- **Klasifikasi 20/20 kecamatan:** IKM kecil terbanyak 2017 (`Kerek`: `1.034`), IKM menengah terbanyak 2017 (`Plumpang`: `17`), kawasan industri strategis (`Jenu`, `Tambakboyo`, `Merakurak`), konsentrasi industri menengah (`Bancar`, `Palang`, `Semanding`, `Rengel`, `Widang`, `Grabagan`, `Jatirogo`), sentra energi/migas (`Soko`, `Senori`), sentra IKM unggulan (`Tuban`, `Parengan`, `Montong`, `Singgahan`), dan IKM mikro/pengolahan pangan (`Bangilan`, `Kenduruan`).
- **28 titik `objek_industri`:** `industri_besar` (**8**), `kawasan_industri` (**2**), `energi_migas` (**6**), `sentra_ikm` (**11**), dan `pendukung_ikm` (**1**). Seluruhnya memiliki atribut `presisi_koordinat` (`titik_lokasi`: **10**, `pendekatan_area`: **2**, `pendekatan_desa`: **14**, `centroid_kawasan`: **2**).

</details>

<details>
<summary><strong>🗺️ Detail Pariwisata (2024–2025)</strong></summary>

- **Cakupan destinasi:** **84/84** destinasi berkoordinat `lat`/`lng` valid di **19 kecamatan** (Kecamatan Widang tidak memiliki destinasi pada daftar sumber 2025).
- **6 Klaster eksplisit (`klaster` di `pariwisata.json`, tidak bergantung nomor urut):**
  - **Wisata Buatan** (non-pesisir): **29**
  - **Religi**: **19**
  - **Pesisir &amp; Bahari**: **11**
  - **Alam Karst, Gua &amp; Air Terjun**: **10** (Banyu Langse, Ngandong, Goa Akbar, Bongok, Silowo, Nglirip, Watu Ondo, Gunung Dingklik, Goa Suci, Gajahan)
  - **Alam Lainnya &amp; Air Hangat**: **7** (Air Panas Nganget, Gunung Uceng, Negeri Atas Air, Air Hangat Prataan, Agro Park Klumpit, Nganget Singgahan, Suruan Eco Park)
  - **Agro, Budaya &amp; Edukasi** (`Wisata Agro`, `Budaya`, `Event`, `Edukasi`): **8**
- **Data kunjungan 2024 (RPJMD 2025–2029):** Total kabupaten **`6.041.253`** (`6.041.169` nusantara, `84` mancanegara). Rincian tersedia untuk **12 destinasi** (**5.277.242 kunjungan**, ±87% total kabupaten). Ukuran marker berskala akar kuadrat terhadap kunjungan 2024.
- **Provenance & presisi koordinat (`presisi_koordinat`):** Seluruh **84/84** destinasi kini mencatat status sumber koordinat secara eksplisit: **35** memiliki rujukan eksternal (**19** `titik_lokasi` + **16** `pendekatan_desa_atau_area` termasuk Plus Code) dan **49** ditandai `belum_terverifikasi_sumber` (tanpa mengarang sumber). `#21 Tebing Pelangi` (`Tuwiri Kulon`) disesuaikan ke `Merakurak`; `#59 Makam Pangeran Atasangin` digeser ±21 m dari `#83 Makam Brawijaya Pamungkas` agar dapat diklik terpisah.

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
        D3["geologi.json"]
        D4["industri.json"]
        D5["pariwisata.json"]
    end

    subgraph App["src/main.js (Vite + Leaflet)"]
        Perf["Deteksi dan Mode Performa"]
        Load["Loader Promise.allSettled + geoCache"]
        Search["Pencarian Terpadu"]
        Layers["5 Modul Sektor Tematik"]
    end

    subgraph View["Leaflet Panes dan UI"]
        BM["Basemap Tile Layer (4 Pilihan)"]
        Poly["Poligon Administrasi (Canvas)"]
        PFish["Pane fishery-points (z-index 645)"]
        PTour["Pane tourism-points (z-index 650)"]
        PInd["Pane industry-points (z-index 655)"]
        PGeo["Pane geology-points (z-index 660)"]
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
    D5 --> Load
    Load --> Layers
    Load --> Search
    Layers --> Poly
    Layers --> PFish
    Layers --> PTour
    Layers --> PInd
    Layers --> PGeo
    Layers --> UI
    Search --> UI
```

---

## Mode Performa

Aplikasi dirancang tetap lancar di perangkat berspesifikasi rendah (*low-end*) maupun koneksi seluler lambat. Preferensi disimpan di `localStorage` (`webgis-tuban-perf-mode` & `webgis-tuban-hide-basemap`).

| Aspek | Mode Standar | Mode Ringan |
| :--- | :--- | :--- |
| **GeoJSON Administrasi** | `kecamatan-tuban.geojson` (**1,52 MB**, 45.119 titik) | `kecamatan-tuban-ringan.geojson` (**82,9 KB**, 3.918 titik — **94,7% lebih kecil**) |
| **Penyederhanaan** | `smoothFactor: 1.0` | Douglas-Peucker (`0.00025°`) + `smoothFactor: 2.2` |
| **Pemuatan Tile** | Semua lapisan basemap (`keepBuffer: 2`) | Hanya lapisan dasar (`updateWhenIdle: true`, `keepBuffer: 1`, `detectRetina: false`) |
| **Efek Visual CSS** | Blur, bayangan, transisi normal | Tanpa `backdrop-filter`, `box-shadow`, `transition`, dan `animation` |
| **Interaksi Peta** | Tooltip hover & animasi pan/zoom aktif | Tooltip hover dimatikan, animasi navigasi `false`, throttle koordinat `120 ms` |
| **Opsi Hemat RAM** | Switch **Sembunyikan peta dasar** tersedia di semua mode | Sama; klik kartu peta dasar langsung memunculkan kembali basemap |

---

## Peta Dasar

| Label | Penyedia | Zoom Maks. | Catatan |
| :--- | :--- | :---: | :--- |
| **Bersih** *(default)* | Esri World Light Gray Canvas (Base + Reference) | `19` *(native `16`)* | Tanpa API key (menggantikan CARTO Positron). |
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
│           ├── pertanian.json           # Padi 2024 (20 kec.), jagung, hortikultura & tanah RTRW
│           ├── perikanan.json           # Budidaya 2021 (20 kec.), tangkap kab., 5 titik pesisir/TPI
│           ├── geologi.json             # 20 kec. zona dominan, 11 formasi, 28 titik karst/mineral
│           ├── industri.json            # 20 kec., 28 objek/sentra, makro & program pembinaan
│           └── pariwisata.json          # 84 destinasi (84/84 koordinat) & kunjungan 2024
├── scripts/
│   ├── isi-koordinat.mjs                # Skrip Overpass API (OSM) + validasi batas kecamatan
│   └── koordinat-perlu-ditinjau.json    # Arsip tinjauan kandidat OSM awal
└── src/
    ├── main.js                          # Logika peta, 5 sektor, klaster, pencarian, performa & inspektor
    └── style.css                        # Design system (IBM Plex Sans/Mono, mode ringan, responsif)
```

---

## Instalasi & Penggunaan

```bash
# 1. Clone repositori
git clone https://github.com/1412240028/webgis-tuban.git
cd webgis-tuban

# 2. Pasang dependensi
npm install

# 3. Jalankan server pengembangan (Vite)
npm run dev

# 4. Build & pratinjau produksi
npm run build
npm run preview
```

---

## Sumber Data & Transparansi

<details>
<summary><strong>Lihat daftar sumber resmi &amp; keterbatasan spasial</strong></summary>

### Sumber Resmi
- **Batas Administrasi:** GeoJSON 20 kecamatan Kabupaten Tuban (`public/data/administrasi/`).
- **Pertanian & Lahan Pangan:** BPS Kabupaten Tuban / Dinas Pertanian dan Ketahanan Pangan (padi 2024), LKjIP / DKP2P Kabupaten Tuban 2024 (total jagung), olahan BPS / `tubankab.go.id` (klaster jagung), dan RTRW Kabupaten Tuban (hortikultura, agropolitan & sebaran jenis tanah).
- **Perikanan & Pesisir:** BPS (2022) Tabel 4.8 hlm. 69 (budidaya 2021), LKjIP Kabupaten Tuban & kajian Unigoro (kisaran tangkap), UPT PPP Bulu / DKP Prov. Jawa Timur, dan RTRW Kabupaten Tuban.
- **Geologi & Pertambangan (`REF-01` s.d. `REF-08`):** Rahmadi (2002 / LIPI, repositori UINSA — debit Goa Ngerong `573,7 L/detik`), artikel Neliti *"Valuasi Ekonomi Kebutuhan Air di Kecamatan Semanding Kabupaten Tuban..."* (debit Bektiharjo `580–1.123 L/detik`), inventarisasi Perumda Air Minum Tirta Lestari / PDAM Tuban (Beron `±458 L/detik`), *Jurnal Teknologi Mineral dan Batubara* Tekmira ESDM (WPR dolomit Kec. Palang: Leran Wetan layak, Wangun tidak layak), laporan pasir kuarsa Formasi Ngrayong Badan Geologi ESDM, studi Formasi Paciran Sumberarum Kerek (UNSOED/BRIN), Pringgoprawiro (1983), serta Permen ESDM No. 17/2012.
- **Industri & IKM:** Perda No. 2/2023, RPJMD 2025–2029, LKjIP 2024, *Kajian Pengembangan Kompetensi Industri* (2024), Disnakerin, SINFRA Jatim, serta situs resmi perusahaan (`sig.id`, `solusibangunindonesia.com`, `utsg.co.id`, `kig.co.id`, `tppi.co.id`, `iksg.co.id`, `plnnusantarapower.co.id`, `pertamina.com`, `variabeton.com`).
- **Pariwisata:** Data terbuka *Destinasi Wisata di Tuban Tahun 2025* & RPJMD Kabupaten Tuban 2025–2029 (kunjungan 2024).

### Keterbatasan Data & Spasial
- **Geologi (batas poligon):** Pewarnaan poligon `geologi.json` ditempelkan pada **batas administrasi kecamatan** (karakteristik dominan tingkat kecamatan), **bukan** batas poligon formasi batuan geologi skala detail. Tidak memuat estimasi tonase cadangan atau nomor IUP fiktif.
- **Pendekatan koordinat:** Titik tanpa pin GPS publik menggunakan pendekatan koordinat pusat desa (BIG/Wikipedia), *Plus Code*, atau *centroid* kecamatan (khusus sebagian prospek mineral) dan dicatat eksplisit pada `koordinat_sumber`.
- **Angka per kecamatan yang belum dirilis terbuka:** Rincian absolut 20 kecamatan belum tersedia dalam satu tabel terbuka untuk: (a) unit IKM terbaru (hanya sorotan peta 2017 pada `Kerek` & `Plumpang`), (b) produksi jagung & hortikultura 2024 per kecamatan, dan (c) volume perikanan tangkap per kecamatan.
- **Titik pesisir/batas wilayah:** Beberapa titik berada ≤ 500 m di luar tepi poligon administrasi akibat reklamasi, generalisasi garis pantai, atau batas kawasan hutan (`Tersus SIG` ±357 m di lepas pantai `Jenu`; `Pantai Boom` ±177 m di `Tuban`; `Pantai Klero` ±10 m di `Palang`; `#12 Pemandian Air Panas Nganget` ±199 m di sisi `Bangilan` namun tercatat Desa Sidorejo, `Kenduruan` / wilayah hutan Perhutani KPH Jatirogo–BKPH Bangilan).
- **Kunjungan pariwisata:** Data kunjungan per objek 2024 baru tersedia untuk 12 dari 84 destinasi (±87% total kunjungan kabupaten).

</details>

---

## Roadmap

- [x] Menambahkan modul **Geologi & Pertambangan** (20 kec., 11 formasi, 28 titik karst/mata air/mineral).
- [x] Menambahkan konteks **jagung**, **hortikultura**, dan **jenis tanah** (Aluvial/Regosol/Grumusol/Mediteran) pada `pertanian.json`.
- [x] Menambahkan sublayer **perikanan tangkap** & titik TPI/pelabuhan pesisir pada `perikanan.json`.
- [x] Menambahkan **klaster visual Pariwisata** (Religi, Pesisir & Bahari, Alam Karst, Wisata Buatan, Agro/Budaya/Edukasi).
- [ ] Mengintegrasikan **poligon batas formasi geologi sebenarnya** (SHP/GeoJSON Badan Geologi ESDM) dan **poligon jenis tanah detail**.
- [ ] Memperbarui tabel angka absolut per kecamatan untuk **jagung**, **hortikultura**, **perikanan tangkap**, dan **unit IKM** apabila data terbuka resmi telah dirilis.
- [ ] Menambahkan alat ukur jarak/luas interaktif di atas peta.
- [ ] Verifikasi visual lapangan untuk titik-titik yang masih memakai pendekatan desa/*centroid*.

---

<div align="center">
  <p>Dibuat untuk eksplorasi &amp; visualisasi potensi wilayah <strong>Kabupaten Tuban</strong>.</p>
  <p><a href="https://github.com/1412240028/webgis-tuban">Repositori GitHub</a></p>
</div>
