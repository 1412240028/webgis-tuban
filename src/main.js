import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './style.css';

// ========================================
// KONFIGURASI
// ========================================

const BASE = import.meta.env.BASE_URL;
const GEOJSON_URL = `${BASE}data/administrasi/kecamatan-tuban.geojson`;
const GEOJSON_LITE_URL = `${BASE}data/administrasi/kecamatan-tuban-ringan.geojson`;

const PERF_STORAGE_KEY = 'webgis-tuban-perf-mode';
const HIDE_BASEMAP_STORAGE_KEY = 'webgis-tuban-hide-basemap';

const TUBAN_CENTER = [-6.96, 111.89];
const INITIAL_ZOOM = 10;
const FIT_PADDING = [28, 28];

const NO_DATA_COLOR = '#e2e8f0';

const DEFAULT_STYLE = {
  color: '#1d5760',
  weight: 1.5,
  opacity: 0.85,
  fillColor: '#1d5760',
  fillOpacity: 0.08,
};

const CLASS_LABELS = [
  'Sangat Rendah',
  'Rendah',
  'Sedang',
  'Tinggi',
  'Sangat Tinggi',
];

const BASEMAPS = {
  positron: {
    layers: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    ],
    attribution: 'Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap &middot; EPSG:4326',
    maxZoom: 19,
    maxNativeZoom: 16,
  },
  osm: {
    layers: ['https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'],
    attribution: '&copy; OpenStreetMap contributors &middot; EPSG:4326',
    maxZoom: 19,
    subdomains: 'abc',
  },
  satellite: {
    layers: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
    attribution: 'Tiles &copy; Esri &middot; Maxar, Earthstar Geographics &middot; EPSG:4326',
    maxZoom: 19,
  },
  topo: {
    layers: ['https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png'],
    attribution: '&copy; OpenStreetMap &middot; &copy; OpenTopoMap &middot; EPSG:4326',
    maxZoom: 17,
    subdomains: 'abc',
  },
};

// ========================================
// DETEKSI PERFORMA PERANGKAT
// ========================================

function detectDeviceCapabilities() {
  const reasons = [];
  const cores = navigator.hardwareConcurrency;
  const memory = navigator.deviceMemory;
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  if (typeof cores === 'number' && cores <= 4) {
    reasons.push(`${cores} core CPU`);
  }
  if (typeof memory === 'number' && memory <= 4) {
    reasons.push(`RAM ≤ ${memory} GB`);
  }
  if (conn?.saveData) {
    reasons.push('hemat data aktif');
  } else if (conn?.effectiveType && ['slow-2g', '2g', '3g'].includes(conn.effectiveType)) {
    reasons.push(`jaringan ${conn.effectiveType}`);
  }
  if (reducedMotion) {
    reasons.push('reduced motion');
  }

  return {
    isLowEnd: reasons.length > 0,
    reasons,
  };
}

function readStoredPref(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function writeStoredPref(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Abaikan jika storage diblokir
  }
}

const deviceCaps = detectDeviceCapabilities();
let perfPreference = ['auto', 'standard', 'lite'].includes(readStoredPref(PERF_STORAGE_KEY, 'auto'))
  ? readStoredPref(PERF_STORAGE_KEY, 'auto')
  : 'auto';
let isLiteMode = perfPreference === 'lite' || (perfPreference === 'auto' && deviceCaps.isLowEnd);
let hideBasemap = readStoredPref(HIDE_BASEMAP_STORAGE_KEY, '0') === '1';
let loadedGeoMode = null;
let lastCoordUpdate = 0;
const geoCache = {};

// ========================================
// STATE UMUM
// ========================================

let selectedLayer = null;
let selectedDestination = null;
let selectedIndustryObject = null;
let selectedGeologyObject = null;
let selectedFisheryObject = null;
let fullBounds = null;
let currentBasemapKey = 'positron';
let currentBasemapGroup = null;
let labelsVisible = false;
let fisheryPointsVisible = true;
let geologyPointsVisible = true;
let geologyCategoryFilter = 'semua';
let industryPointsVisible = true;
let industryCategoryFilter = 'semua';
let tourismPointsVisible = true;
let tourismClusterFilter = 'semua';
let searchActiveIndex = -1;
let currentSearchItems = [];
let districtNames = [];
const districtLabelLayer = L.layerGroup();
const fisheryMarkerMap = new Map();
const geologyMarkerMap = new Map();
const industryMarkerMap = new Map();
const tourismMarkerMap = new Map();

// ========================================
// ELEMEN HTML
// ========================================

const appShell = document.getElementById('app');
const sidebarToggle = document.getElementById('sidebar-toggle');
const sidebarBackdrop = document.getElementById('sidebar-backdrop');
const mobilePanelFab = document.getElementById('mobile-panel-fab');

const tabLayers = document.getElementById('tab-layers');
const tabInfo = document.getElementById('tab-info');
const paneLayers = document.getElementById('pane-layers');
const paneInfo = document.getElementById('pane-info');
const infoDot = document.getElementById('info-dot');

const searchInput = document.getElementById('kecamatan-search');
const searchClear = document.getElementById('search-clear');
const searchResults = document.getElementById('search-results');

const showAllButton = document.getElementById('show-all-button');
const resetButton = document.getElementById('reset-map');
const regionInfo = document.getElementById('region-info');

const statDistricts = document.getElementById('stat-districts');
const statDestinations = document.getElementById('stat-destinations');
const statActiveLayer = document.getElementById('stat-active-layer');

const toggleLabelsInput = document.getElementById('toggle-labels');
const toggleFisheryPointsInput = document.getElementById('toggle-fishery-points');
const fisheryPointsRow = document.getElementById('fishery-points-row');
const toggleGeologyPointsInput = document.getElementById('toggle-geology-points');
const geologyPointsRow = document.getElementById('geology-points-row');
const toggleIndustryPointsInput = document.getElementById('toggle-industry-points');
const industryPointsRow = document.getElementById('industry-points-row');
const toggleTourismPointsInput = document.getElementById('toggle-tourism-points');
const tourismPointsRow = document.getElementById('tourism-points-row');

const ctrlZoomIn = document.getElementById('ctrl-zoom-in');
const ctrlZoomOut = document.getElementById('ctrl-zoom-out');
const ctrlFit = document.getElementById('ctrl-fit');
const ctrlLabels = document.getElementById('ctrl-labels');

const mapLegend = document.getElementById('map-legend');
const legendToggle = document.getElementById('legend-toggle');
const legendTitle = document.getElementById('legend-title');
const legendDescription = document.getElementById('legend-description');
const legendItems = document.getElementById('legend-items');
const legendNote = document.getElementById('legend-note');

const cursorCoords = document.getElementById('cursor-coords');
const zoomLevel = document.getElementById('zoom-level');
const scaleSlot = document.getElementById('scale-slot');
const attributionSlot = document.getElementById('attribution-slot');

const perfButtons = document.querySelectorAll('[data-perf-mode]');
const perfActiveBadge = document.getElementById('perf-active-badge');
const perfStatus = document.getElementById('perf-status');
const toggleHideBasemap = document.getElementById('toggle-hide-basemap');

// ========================================
// UTILITAS
// ========================================

function escapeHTML(value) {
  const entities = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };

  return String(value ?? '-').replace(/[&<>"']/g, (char) => entities[char]);
}

function formatNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toLocaleString('id-ID') : '-';
}

function getDistrictName(feature) {
  const properties = feature.properties || {};
  return properties.kecamatan || properties.nama || 'Tidak diketahui';
}

function normalizeName(name) {
  return String(name ?? '')
    .trim()
    .toLocaleLowerCase('id')
    .replace(/^kecamatan\s+/, '')
    .replace(/\s+/g, ' ');
}

function isMobileView() {
  return window.matchMedia('(max-width: 860px)').matches;
}

function showMessage(html) {
  setActiveTab('info');
  regionInfo.innerHTML = `<div class="error-state">${html}</div>`;
}

async function fetchJSON(url, label) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${label}: HTTP ${response.status}`);
  }
  return response.json();
}

function getQuantileBreaks(values) {
  return [0.2, 0.4, 0.6, 0.8].map(
    (q) => values[Math.min(values.length - 1, Math.floor(q * values.length))]
  );
}

function legendRow(color, label, range) {
  return `
    <div class="potential-legend-item">
      <span class="potential-color" style="background:${color}"></span>
      <span>${escapeHTML(label)}</span>
      ${range ? `<small>${escapeHTML(range)}</small>` : ''}
    </div>
  `;
}

function buildQuantileLegendHTML(labels, colors, breaks, unit) {
  return labels
    .map((label, index) => {
      const upper = breaks[index];
      const lower = breaks[index - 1];
      let range;

      if (index === 0) range = `≤ ${formatNumber(upper)}`;
      else if (index === labels.length - 1) range = `> ${formatNumber(lower)}`;
      else range = `${formatNumber(lower)} – ${formatNumber(upper)}`;

      return legendRow(colors[index], label, `${range} ${unit}`);
    })
    .join('');
}

function classBadgeHTML(color, label) {
  return `
    <span class="class-badge">
      <span class="class-dot" style="background:${color}"></span>
      ${escapeHTML(label)}
    </span>
  `;
}

function metricBlockHTML(label, value, unit, max, color) {
  const num = Number(value);
  const pct = max > 0 && Number.isFinite(num) ? Math.min(100, Math.round((num / max) * 100)) : 0;

  return `
    <div class="metric-highlight">
      <span class="metric-label">${escapeHTML(label)}</span>
      <span class="metric-value">${formatNumber(value)}<span class="metric-unit">${escapeHTML(unit)}</span></span>
      ${
        max > 0
          ? `<div class="metric-bar"><div class="metric-bar-fill" style="width:${pct}%;background:${color}"></div></div>`
          : ''
      }
    </div>
  `;
}

// ========================================
// UI CHROME: TAB & SIDEBAR
// ========================================

function setActiveTab(tab) {
  const isLayers = tab === 'layers';
  tabLayers.classList.toggle('is-active', isLayers);
  tabLayers.setAttribute('aria-selected', String(isLayers));
  tabInfo.classList.toggle('is-active', !isLayers);
  tabInfo.setAttribute('aria-selected', String(!isLayers));
  paneLayers.hidden = !isLayers;
  paneInfo.hidden = isLayers;
}

tabLayers.addEventListener('click', () => setActiveTab('layers'));
tabInfo.addEventListener('click', () => setActiveTab('info'));

function openMobileSidebar() {
  appShell.classList.add('mobile-sidebar-open');
  sidebarBackdrop.hidden = false;
  sidebarToggle.setAttribute('aria-expanded', 'true');
}

function closeMobileSidebar() {
  appShell.classList.remove('mobile-sidebar-open');
  sidebarBackdrop.hidden = true;
  sidebarToggle.setAttribute('aria-expanded', 'false');
}

sidebarToggle.addEventListener('click', () => {
  if (isMobileView()) {
    const isOpen = appShell.classList.contains('mobile-sidebar-open');
    if (isOpen) closeMobileSidebar();
    else openMobileSidebar();
  } else {
    const collapsed = appShell.classList.toggle('sidebar-collapsed');
    sidebarToggle.setAttribute('aria-expanded', String(!collapsed));
    setTimeout(() => map.invalidateSize(), 220);
  }
});

mobilePanelFab?.addEventListener('click', openMobileSidebar);
sidebarBackdrop?.addEventListener('click', closeMobileSidebar);

legendToggle?.addEventListener('click', () => {
  const collapsed = mapLegend.classList.toggle('is-collapsed');
  legendToggle.setAttribute('aria-expanded', String(!collapsed));
});

// ========================================
// SEKTOR: PERTANIAN & PERIKANAN (choropleth kuantil)
// ========================================

function createQuantileSector(config) {
  return {
    ...config,
    active: false,
    loaded: false,
    items: new Map(),
    breaks: [],
    maxValue: 0,
    meta: {},

    item(name) {
      return this.items.get(normalizeName(name));
    },

    classOf(value) {
      if (value == null || !Number.isFinite(Number(value))) return -1;
      const index = this.breaks.findIndex((limit) => Number(value) <= limit);
      return index === -1 ? this.colors.length - 1 : index;
    },

    colorFor(name) {
      const index = this.classOf(this.item(name)?.[this.field]);
      return index === -1 ? NO_DATA_COLOR : this.colors[index];
    },

    tooltipValue(name) {
      const item = this.item(name);
      if (!item || item[this.field] == null) return 'Data tidak tersedia';
      return `${formatNumber(item[this.field])} ton`;
    },

    async load() {
      const json = await fetchJSON(this.url, this.name);
      if (!Array.isArray(json.data) || json.data.length === 0) {
        throw new Error(`Data ${this.name} kosong atau format tidak valid.`);
      }

      this.meta = json;
      this.items.clear();

      json.data.forEach((item) => {
        if (item.kecamatan) this.items.set(normalizeName(item.kecamatan), item);
      });

      const values = json.data
        .map((item) => Number(item[this.field]))
        .filter(Number.isFinite)
        .sort((a, b) => a - b);

      if (values.length === 0) {
        throw new Error(`Tidak ditemukan nilai ${this.name} yang valid.`);
      }

      this.breaks = getQuantileBreaks(values);
      this.maxValue = values[values.length - 1];
      this.onLoad?.(json);
      this.loaded = true;
    },

    legendHTML() {
      const base = buildQuantileLegendHTML(CLASS_LABELS, this.colors, this.breaks, 'ton');
      return this.extraLegendHTML ? `${base}${this.extraLegendHTML(this.meta)}` : base;
    },

    detailHTML(name, variant) {
      const item = this.item(name);

      if (!item) {
        return variant === 'popup'
          ? `<div class="popup-divider"></div><p class="popup-section-title">${this.emptyTitle}</p><p>Data ${this.name} belum tersedia.</p>`
          : `<div class="sector-block"><div class="sector-block-title"><span>${this.emptyTitle}</span></div><p class="detail-text">Data ${this.name} belum tersedia untuk kecamatan ini.</p></div>`;
      }

      const classIndex = this.classOf(item[this.field]);
      const className = CLASS_LABELS[classIndex] ?? '-';
      const classColor = this.colors[classIndex] ?? NO_DATA_COLOR;
      return this.renderDetail(item, variant, className, classColor, this.maxValue, this.meta);
    },
  };
}

const CORN_CLUSTER_LABELS = {
  tertinggi: 'Tertinggi (54–114 rb ton)',
  menengah: 'Menengah (33–54 rb ton)',
  sedang: 'Sedang (19–33 rb ton)',
  kecil: 'Kecil (9,5–19 rb ton)',
  terendah: 'Terendah (3,6–9,5 rb ton)',
  belum_terklasifikasi: 'Belum terklasifikasi rinci',
};

const FISHERY_COASTAL_CATEGORIES = {
  pelabuhan_perikanan: { color: '#0369a1', label: 'Pelabuhan perikanan' },
  tpi_pesisir: { color: '#0284c7', label: 'TPI / PPI pesisir' },
  pengolahan_pesisir: { color: '#0d9488', label: 'Sentra olahan laut' },
  pelabuhan_industri: { color: '#334155', label: 'Pelabuhan industri' },
};

const GEOLOGY_STATUS_LABELS = {
  prioritas_konservasi_ekologis: 'Bernilai konservasi (bukan penetapan KBAK resmi)',
  rekomendasi_wpr_esdm: 'Rekomendasi WPR (kajian Tekmira ESDM)',
  tidak_layak_wpr_rtrw: 'Tambang rakyat (tidak layak WPR menurut RTRW/ESDM)',
  tambang_lokal_dan_prospek: 'Aktivitas tambang lokal & prospek',
  prospek_konseptual_kecamatan: 'Prospek konseptual kecamatan (bukan IUP)',
};

const GEOLOGY_SUBTYPE_LABELS = {
  mata_air: 'Mata air',
  sungai_bawah_tanah: 'Sungai bawah tanah',
  air_terjun: 'Air terjun',
  mata_air_hangat: 'Mata air hangat',
  gua_karst: 'Gua karst',
  tebing_singkapan: 'Tebing singkapan',
  puncak_karst: 'Puncak karst',
  pasir_kuarsa: 'Pasir kuarsa',
  dolomit: 'Dolomit',
  batugamping_kalsit: 'Batugamping & kalsit',
};

const COORD_PRECISION_LABELS = {
  titik_lokasi: 'Titik lokasi / POI',
  pendekatan_area: 'Pendekatan area / kawasan',
  pendekatan_desa: 'Pendekatan desa',
  pendekatan_desa_atau_area: 'Pendekatan desa / area / Plus Code',
  centroid_kawasan: 'Centroid kawasan / kecamatan (bukan pin gedung)',
  centroid_kecamatan: 'Centroid kecamatan (bukan lokasi presisi)',
  belum_terverifikasi_sumber: 'Belum terverifikasi sumber publik',
};

const TOURISM_CLUSTERS = {
  religi: { color: '#6d28d9', label: 'Religi' },
  pesisir: { color: '#0284c7', label: 'Pesisir & Bahari' },
  alam_karst: { color: '#0f766e', label: 'Alam Karst, Gua & Air Terjun' },
  alam_lainnya: { color: '#65a30d', label: 'Alam Lainnya & Air Hangat' },
  buatan: { color: '#d97706', label: 'Wisata Buatan' },
  agro_budaya: { color: '#be185d', label: 'Agro, Budaya & Edukasi' },
};

// Menggunakan field eksplisit `klaster` dari pariwisata.json agar tidak rentan perubahan nomor urut
function tourismClusterOf(o) {
  if (o.klaster && TOURISM_CLUSTERS[o.klaster]) return o.klaster;
  if (o.jenis === 'Wisata Religi') return 'religi';
  if (/pantai|pasir putih/i.test(o.nama)) return 'pesisir';
  if (o.jenis === 'Wisata Alam') return 'alam_karst';
  if (o.jenis === 'Wisata Buatan') return 'buatan';
  return 'agro_budaya';
}

const agriculture = createQuantileSector({
  name: 'pertanian',
  shortLabel: 'Pertanian',
  emptyTitle: 'Potensi Pertanian',
  url: `${BASE}data/potensi/pertanian.json`,
  checkboxId: 'agriculture-layer',
  field: 'produksi_padi_ton',
  colors: ['#fef9c3', '#fde047', '#facc15', '#d97706', '#b45309'],
  hoverColor: '#78350f',
  legend: {
    title: 'Pertanian & Lahan Pangan',
    description: 'Choropleth kuantil produksi padi (2024, ton) dilengkapi konteks jagung, hortikultura, dan tanah.',
    note: 'Rincian angka absolut jagung & hortikultura per kecamatan 2024 belum tersedia terbuka; ditampilkan total kabupaten & klaster terverifikasi.',
  },
  extraLegendHTML(meta) {
    const rp = meta?.ringkasan_pangan_2024 || {};
    const jagung = rp.jagung;
    const padi = rp.padi;
    return `
      <div class="legend-summary">
        <span class="legend-summary-label">Ringkasan Pangan 2024</span>
        ${padi ? `<div class="legend-summary-row"><span>Total Padi</span><strong>${formatNumber(padi.total_produksi_ton)} ton</strong></div>` : ''}
        ${jagung ? `<div class="legend-summary-row"><span>Total Jagung</span><strong>${formatNumber(jagung.total_produksi_ton)} ton</strong></div>` : ''}
        <div class="legend-summary-row"><span>Koridor Bengawan Solo</span><strong>5 kec.</strong></div>
        <small class="data-source">Sumber: BPS Kab. Tuban, LKjIP/DKP2P 2024 &amp; RTRW (tanah Alluvial/Grumusol/Regosol).</small>
      </div>
    `;
  },
  renderDetail(item, variant, className, classColor, maxValue) {
    const source = 'BPS Kab. Tuban (2024), LKjIP/DKP2P 2024 &amp; RTRW Kab. Tuban.';
    const cornLabel = CORN_CLUSTER_LABELS[item.klaster_jagung] || '-';
    const horti = Array.isArray(item.hortikultura_unggulan) ? item.hortikultura_unggulan : [];
    const soils = Array.isArray(item.jenis_tanah) ? item.jenis_tanah : [];

    if (variant === 'popup') {
      return `
        <div class="popup-divider"></div>
        <p class="popup-section-title">Pertanian &middot; Pangan 2024</p>
        <p><strong>Produksi padi:</strong> ${formatNumber(item.produksi_padi_ton)} ton (${className})</p>
        <p><strong>Luas panen:</strong> ${formatNumber(item.luas_panen_ha)} ha</p>
        <p><strong>Klaster jagung:</strong> ${escapeHTML(cornLabel)}</p>
        ${soils.length ? `<p><strong>Jenis tanah:</strong> ${escapeHTML(soils.join(', '))}</p>` : ''}
        ${item.kawasan_bengawan_solo ? `<p><strong>Koridor:</strong> DAS Bengawan Solo</p>` : ''}
        <small>Sumber: ${source}</small>
      `;
    }

    return `
      <div class="sector-block">
        <div class="sector-block-title">
          <span>Pertanian &amp; Pangan (2024)</span>
          ${classBadgeHTML(classColor, item.prioritas_dokumen ? 'Prioritas Dokumen' : className)}
        </div>
        ${metricBlockHTML('Produksi Padi (2024)', item.produksi_padi_ton, 'ton', maxValue, '#d97706')}
        <div class="kv-table">
          <div class="kv-row">
            <span>Kelas produksi padi</span>
            <strong>${escapeHTML(className)}</strong>
          </div>
          <div class="kv-row">
            <span>Luas panen padi</span>
            <strong>${formatNumber(item.luas_panen_ha)} ha</strong>
          </div>
          <div class="kv-row">
            <span>Produktivitas rata-rata</span>
            <strong>${
              Number(item.luas_panen_ha) > 0
                ? `${(Number(item.produksi_padi_ton) / Number(item.luas_panen_ha)).toLocaleString('id-ID', { maximumFractionDigits: 2 })} ton/ha`
                : '-'
            }</strong>
          </div>
          <div class="kv-row">
            <span>Klaster jagung</span>
            <strong>${escapeHTML(cornLabel)}</strong>
          </div>
          ${
            item.kawasan_bengawan_solo
              ? `<div class="kv-row"><span>Kawasan pangan</span><strong>Koridor Bengawan Solo</strong></div>`
              : ''
          }
        </div>
        ${
          horti.length
            ? `<div class="sector-block-title" style="margin-top:2px"><span>Hortikultura &amp; Agropolitan</span></div>
               <div class="chip-list">${horti.map((h) => `<span class="info-chip">${escapeHTML(h)}</span>`).join('')}</div>`
            : ''
        }
        ${
          soils.length
            ? `<div class="sector-block-title" style="margin-top:2px"><span>Jenis Tanah (RTRW)</span></div>
               <div class="chip-list">${soils.map((t) => `<span class="info-chip">${escapeHTML(t)}</span>`).join('')}</div>`
            : ''
        }
        <small class="data-source">Sumber: ${source}</small>
      </div>
    `;
  },
});

const fishery = createQuantileSector({
  name: 'perikanan',
  shortLabel: 'Perikanan',
  emptyTitle: 'Potensi Perikanan & Pesisir',
  url: `${BASE}data/potensi/perikanan.json`,
  checkboxId: 'fishery-layer',
  field: 'produksi_perikanan_budidaya_ton',
  colors: ['#dbeafe', '#93c5fd', '#60a5fa', '#2563eb', '#1e40af'],
  hoverColor: '#1e3a8a',
  legend: {
    title: 'Perikanan & Pesisir',
    description: 'Choropleth perikanan budidaya (2021, ton) disertai sublayer perikanan tangkap & titik TPI/pelabuhan.',
    note: 'Budidaya (per kecamatan, 2021) dan tangkap (kisaran kabupaten, 2023–2024) dipisahkan agar tidak mencampur satuan/tahun.',
  },
  coastalObjects: [],
  coastalByDistrict: new Map(),
  markers: null,
  hasCoordinates(o) {
    return (
      o.lat != null &&
      o.lng != null &&
      Number.isFinite(Number(o.lat)) &&
      Number.isFinite(Number(o.lng))
    );
  },
  onLoad(json) {
    this.coastalObjects = Array.isArray(json.perikanan_tangkap?.objek_pesisir)
      ? json.perikanan_tangkap.objek_pesisir
      : [];
    this.coastalByDistrict.clear();
    this.coastalObjects.forEach((o) => {
      const key = normalizeName(o.kecamatan);
      const list = this.coastalByDistrict.get(key) || [];
      list.push(o);
      this.coastalByDistrict.set(key, list);
    });
    this.buildMarkers();
  },
  buildMarkers() {
    this.markers = L.layerGroup();
    fisheryMarkerMap.clear();
    const renderer = L.svg({ pane: 'fishery-points' });

    this.coastalObjects
      .filter((o) => this.hasCoordinates(o))
      .forEach((o) => {
        const cat = FISHERY_COASTAL_CATEGORIES[o.kategori] || {
          color: '#0369a1',
          label: 'Pesisir',
        };
        const marker = L.circleMarker([Number(o.lat), Number(o.lng)], {
          renderer,
          pane: 'fishery-points',
          radius: 7,
          color: '#ffffff',
          weight: isLiteMode ? 1.2 : 1.8,
          fillColor: cat.color,
          fillOpacity: 0.94,
        });

        if (!isLiteMode) {
          marker.bindTooltip(
            `${escapeHTML(o.nama)}<span class="district-tooltip-val">${escapeHTML(cat.label)} · Kec. ${escapeHTML(o.kecamatan)}</span>`,
            { direction: 'top', offset: [0, -7], className: 'district-tooltip' }
          );
        }

        marker.bindPopup(() => buildFisheryObjectPopup(o), {
          autoPanPadding: [30, 30],
          maxWidth: 290,
        });

        marker.on('click', () => {
          focusFisheryObject(o, { zoom: false, popup: false });
        });

        marker.addTo(this.markers);
        fisheryMarkerMap.set(o.id, marker);
      });
  },
  syncPointsVisibility() {
    if (!this.markers) return;
    if (this.active && fisheryPointsVisible) {
      this.markers.addTo(map);
    } else {
      this.markers.remove();
    }
  },
  onToggle(active) {
    if (fisheryPointsRow) fisheryPointsRow.hidden = !active;
    this.syncPointsVisibility();
  },
  objectListHTML(list, interactive) {
    return `
      <ul class="object-list">
        ${list
          .map((o) => {
            const cat = FISHERY_COASTAL_CATEGORIES[o.kategori] || { label: 'Pesisir' };
            const inner = `
              <span class="object-list-name">${escapeHTML(o.nama)}<em>${escapeHTML(cat.label)} &middot; Kec. ${escapeHTML(o.kecamatan)}</em></span>
            `;
            if (interactive) {
              return `<li><button type="button" class="object-list-btn is-fishery" data-fish-id="${escapeHTML(o.id)}">${inner}</button></li>`;
            }
            return `<li><div class="object-list-static">${inner}</div></li>`;
          })
          .join('')}
      </ul>
    `;
  },
  extraLegendHTML(meta) {
    const tangkap = meta?.perikanan_tangkap;
    const pointRows = Object.entries(FISHERY_COASTAL_CATEGORIES)
      .filter(([key]) => this.coastalObjects.some((o) => o.kategori === key))
      .map(
        ([, c]) => `
          <div class="potential-legend-item">
            <span class="legend-marker-dot" style="background:${c.color}"></span>
            <span>${escapeHTML(c.label)}</span>
          </div>`
      );
    return `
      ${
        pointRows.length
          ? `<div class="legend-section-gap">
              <span class="legend-summary-label">Titik Pesisir &amp; TPI (${this.coastalObjects.length})</span>
              <div class="legend-items" style="margin-top:4px">${pointRows.join('')}</div>
            </div>`
          : ''
      }
      <div class="legend-summary">
        <span class="legend-summary-label">Perikanan Tangkap (Kab.)</span>
        ${tangkap?.volume_kabupaten_kisaran_ton ? `<div class="legend-summary-row"><span>Kisaran produksi</span><strong>${escapeHTML(tangkap.volume_kabupaten_kisaran_ton.replace('/tahun', '/th'))}</strong></div>` : ''}
        <div class="legend-summary-row"><span>Pesisir prioritas</span><strong>5 kec.</strong></div>
        <small class="data-source">Sumber: BPS 2022 (budidaya 2021), LKjIP / DKP Prov. Jatim (PPP Bulu) &amp; RTRW.</small>
      </div>
    `;
  },
  renderDetail(item, variant, className, classColor, maxValue, meta) {
    const value = item.produksi_perikanan_budidaya_ton;
    const sourceName = meta?.sumber?.instansi || 'BPS';
    const sourceYear = meta?.sumber?.tahun_publikasi || 2022;
    const source = `${escapeHTML(sourceName)}, publikasi ${escapeHTML(sourceYear)}, Tabel 4.8 hlm. 69.`;
    const objs = this.coastalByDistrict.get(normalizeName(item.kecamatan)) || [];
    const soils = Array.isArray(item.jenis_tanah_pesisir) ? item.jenis_tanah_pesisir : [];

    if (variant === 'popup') {
      return `
        <div class="popup-divider"></div>
        <p class="popup-section-title">Perikanan Budidaya &middot; 2021</p>
        <p><strong>Produksi budidaya:</strong> ${formatNumber(value)} ton (${className})</p>
        ${item.pesisir_prioritas ? `<p><strong>Koridor:</strong> Pesisir, Industri &amp; Pelabuhan</p>` : ''}
        ${item.peran_pesisir ? `<p>${escapeHTML(item.peran_pesisir)}</p>` : ''}
        ${objs.length ? this.objectListHTML(objs, false) : ''}
        <small>Sumber: ${source}</small>
      `;
    }

    return `
      <div class="sector-block">
        <div class="sector-block-title">
          <span>Perikanan &amp; Pesisir</span>
          ${classBadgeHTML(classColor, item.pesisir_prioritas ? 'Pesisir Prioritas' : className)}
        </div>
        ${metricBlockHTML('Perikanan Budidaya (2021)', value, 'ton', maxValue, '#2563eb')}
        <div class="kv-table">
          <div class="kv-row">
            <span>Kelas budidaya</span>
            <strong>${escapeHTML(className)}</strong>
          </div>
          ${
            item.pesisir_prioritas
              ? `<div class="kv-row"><span>Status dokumen</span><strong>Koridor Pesisir &amp; Pelabuhan</strong></div>`
              : ''
          }
        </div>
        ${item.peran_pesisir ? `<p class="detail-text">${escapeHTML(item.peran_pesisir)}</p>` : ''}
        ${
          soils.length
            ? `<div class="sector-block-title" style="margin-top:2px"><span>Karakteristik Tanah (RTRW)</span></div>
               <div class="chip-list">${soils.map((t) => `<span class="info-chip">${escapeHTML(t)}</span>`).join('')}</div>`
            : ''
        }
        ${
          objs.length
            ? `<div class="sector-block-title" style="margin-top:2px">
                <span>TPI, Pelabuhan &amp; Pesisir (${objs.length})</span>
                <span style="font-weight:400;text-transform:none;letter-spacing:0">Klik untuk zoom</span>
              </div>
              ${this.objectListHTML(objs, true)}`
            : ''
        }
        <small class="data-source">Sumber: ${source}</small>
      </div>
    `;
  },
});

// ========================================
// SEKTOR: GEOLOGI & PERTAMBANGAN (zona karst + mineral + mata air)
// ========================================

const GEOLOGY_ZONES = {
  karst_prioritas: {
    color: '#9a6b3e',
    label: 'Karst & tambang prioritas',
    short: 'Prioritas dokumen',
  },
  karst_sekunder: {
    color: '#c9a273',
    label: 'Karst, batugamping & dolomit',
    short: 'Karst sekunder',
  },
  pesisir_mineral: {
    color: '#6b8f9e',
    label: 'Pesisir & pasir kuarsa',
    short: 'Pesisir / Ngrayong',
  },
  perbukitan_transisi: {
    color: '#9aa592',
    label: 'Perbukitan transisi Rembang',
    short: 'Transisi Rembang',
  },
  aluvium_dataran: {
    color: '#cbd5c0',
    label: 'Endapan aluvium Bengawan Solo',
    short: 'Aluvium',
  },
};

const GEOLOGY_OBJECT_CATEGORIES = {
  hidrogeologi: { color: '#0284c7', label: 'Hidrogeologi' },
  fitur_karst_gua: { color: '#78350f', label: 'Fitur karst & gua' },
  potensi_mineral: { color: '#b45309', label: 'Prospek mineral' },
};

const geology = {
  name: 'geologi',
  shortLabel: 'Geologi',
  url: `${BASE}data/potensi/geologi.json`,
  checkboxId: 'geology-layer',
  hoverColor: '#5c3415',
  legend: {
    title: 'Geologi & Pertambangan',
    description: 'Zona Pegunungan Kapur Utara (Zona Rembang), hidrogeologi, fitur karst/gua, dan prospek mineral.',
    note: 'Poligon = karakteristik dominan kecamatan (bukan batas formasi detail). Titik bergaris putus-putus = centroid kecamatan konseptual, bukan lokasi tambang/IUP terukur.',
  },

  active: false,
  loaded: false,
  items: new Map(),
  objects: [],
  objectsByDistrict: new Map(),
  meta: {},
  markers: null,

  item(name) {
    return this.items.get(normalizeName(name));
  },

  zoneOf(name) {
    return GEOLOGY_ZONES[this.item(name)?.zona_geologi];
  },

  colorFor(name) {
    return this.zoneOf(name)?.color ?? NO_DATA_COLOR;
  },

  tooltipValue(name) {
    const item = this.item(name);
    const z = this.zoneOf(name);
    const count = (this.objectsByDistrict.get(normalizeName(name)) || []).length;
    const base = z ? (item?.prioritas_dokumen ? `${z.label} ★` : z.label) : 'Belum ada klasifikasi';
    return count > 0 ? `${base} · ${count} titik` : base;
  },

  hasCoordinates(o) {
    return (
      o.lat != null &&
      o.lng != null &&
      Number.isFinite(Number(o.lat)) &&
      Number.isFinite(Number(o.lng))
    );
  },

  async load() {
    const json = await fetchJSON(this.url, this.name);
    if (!Array.isArray(json.data) || json.data.length === 0) {
      throw new Error('Format data geologi tidak valid.');
    }

    this.meta = json;
    this.items.clear();
    this.objectsByDistrict.clear();

    json.data.forEach((item) => {
      if (item.kecamatan) this.items.set(normalizeName(item.kecamatan), item);
    });

    this.objects = Array.isArray(json.objek_geologi)
      ? json.objek_geologi.filter((o) => o.nama && o.kecamatan)
      : [];

    this.objects.forEach((o) => {
      const key = normalizeName(o.kecamatan);
      const list = this.objectsByDistrict.get(key) || [];
      list.push(o);
      this.objectsByDistrict.set(key, list);
    });

    this.buildMarkers();
    this.loaded = true;
  },

  buildMarkers() {
    this.markers = L.layerGroup();
    geologyMarkerMap.clear();

    const renderer = L.svg({ pane: 'geology-points' });

    this.objects
      .filter(
        (o) =>
          this.hasCoordinates(o) &&
          (geologyCategoryFilter === 'semua' || o.kategori === geologyCategoryFilter)
      )
      .forEach((o) => {
        const cat = GEOLOGY_OBJECT_CATEGORIES[o.kategori] || {
          color: '#7c4a1e',
          label: 'Geologi',
        };
        const isCentroid = o.presisi_koordinat === 'centroid_kecamatan';
        const isVillage = o.presisi_koordinat === 'pendekatan_desa';
        const radius = o.kategori === 'hidrogeologi' && o.debit_l_detik ? 7.5 : o.kategori === 'potensi_mineral' ? 6.5 : 6;

        const marker = L.circleMarker([Number(o.lat), Number(o.lng)], {
          renderer,
          pane: 'geology-points',
          radius,
          color: isCentroid ? '#1e293b' : '#ffffff',
          weight: isCentroid ? 1.5 : isLiteMode ? 1.2 : 1.8,
          dashArray: isCentroid ? '3 3' : null,
          fillColor: cat.color,
          fillOpacity: isCentroid ? 0.62 : isVillage ? 0.85 : 0.96,
        });

        if (!isLiteMode) {
          const subLabel = GEOLOGY_SUBTYPE_LABELS[o.subtipe] || cat.label;
          const precTag = isCentroid ? ' · centroid' : isVillage ? ' · desa' : '';
          const extra = o.debit_l_detik ? ` · ${o.debit_l_detik}` : '';
          marker.bindTooltip(
            `${escapeHTML(o.nama)}<span class="district-tooltip-val">${escapeHTML(subLabel)}${escapeHTML(extra)}${precTag}</span>`,
            { direction: 'top', offset: [0, -radius], className: 'district-tooltip' }
          );
        }

        marker.bindPopup(() => buildGeologyObjectPopup(o), {
          autoPanPadding: [30, 30],
          maxWidth: 295,
        });

        marker.on('click', () => {
          focusGeologyObject(o, { zoom: false, popup: false });
        });

        marker.addTo(this.markers);
        geologyMarkerMap.set(o.id, marker);
      });
  },

  syncPointsVisibility() {
    if (!this.markers) return;
    if (this.active && geologyPointsVisible) {
      this.markers.addTo(map);
    } else {
      this.markers.remove();
    }
  },

  onToggle(active) {
    if (geologyPointsRow) geologyPointsRow.hidden = !active;
    this.syncPointsVisibility();
  },

  filteredObjects() {
    if (geologyCategoryFilter === 'semua') return this.objects;
    return this.objects.filter((o) => o.kategori === geologyCategoryFilter);
  },

  applyCategoryFilter(category) {
    geologyCategoryFilter = category;
    this.markers?.remove();
    this.buildMarkers();
    this.syncPointsVisibility();
    if (!selectedLayer && !selectedGeologyObject && !selectedIndustryObject && !selectedDestination) {
      renderEmptyState();
    }
  },

  legendHTML() {
    const used = new Set([...this.items.values()].map((item) => item.zona_geologi));

    const areaRows = Object.entries(GEOLOGY_ZONES)
      .filter(([key]) => used.has(key))
      .map(([, z]) => legendRow(z.color, z.label, ''));

    const pointRows = Object.entries(GEOLOGY_OBJECT_CATEGORIES)
      .filter(([key]) => this.objects.some((o) => o.kategori === key))
      .map(
        ([, c]) => `
          <div class="potential-legend-item">
            <span class="legend-marker-dot" style="background:${c.color}"></span>
            <span>${escapeHTML(c.label)}</span>
          </div>`
      );

    const priorityCount = [...this.items.values()].filter((i) => i.prioritas_dokumen).length;
    const hydroCount = this.objects.filter((o) => o.kategori === 'hidrogeologi').length;
    const mineralCount = this.objects.filter((o) => o.kategori === 'potensi_mineral').length;
    const centroidCount = this.objects.filter((o) => o.presisi_koordinat === 'centroid_kecamatan').length;

    return `
      ${areaRows.join('')}
      ${
        pointRows.length
          ? `<div class="legend-section-gap">
              <span class="legend-summary-label">Titik Objek (${this.objects.length})</span>
              <div class="legend-items" style="margin-top:4px">${pointRows.join('')}</div>
              <div class="potential-legend-item" style="margin-top:5px">
                <span class="legend-marker-dot" style="background:rgba(180,83,9,0.62);border:1.5px dashed #1e293b;box-shadow:none"></span>
                <span>Centroid kec. (${formatNumber(centroidCount)})</span>
              </div>
            </div>`
          : ''
      }
      <div class="legend-summary">
        <span class="legend-summary-label">Ringkasan Geologi</span>
        <div class="legend-summary-row">
          <span>Kecamatan prioritas</span>
          <strong>${formatNumber(priorityCount)} kec.</strong>
        </div>
        <div class="legend-summary-row">
          <span>Objek hidrogeologi</span>
          <strong>${formatNumber(hydroCount)} titik</strong>
        </div>
        <div class="legend-summary-row">
          <span>Prospek mineral</span>
          <strong>${formatNumber(mineralCount)} titik</strong>
        </div>
        <small class="data-source">Sumber: Rahmadi (2002), Neliti, PDAM Tuban, Tekmira/Badan Geologi ESDM, UNSOED/BRIN &amp; Pringgoprawiro (1983).</small>
      </div>
    `;
  },

  objectListHTML(list, interactive) {
    return `
      <ul class="object-list">
        ${list
          .map((o) => {
            const cat = GEOLOGY_OBJECT_CATEGORIES[o.kategori] || { label: 'Geologi' };
            const inner = `
              <span class="object-list-name">${escapeHTML(o.nama)}<em>${escapeHTML(cat.label)} &middot; Kec. ${escapeHTML(o.kecamatan)}</em></span>
              ${o.debit_l_detik ? `<span class="object-list-val">${escapeHTML(o.debit_l_detik.replace(' L/detik', ' L/d'))}</span>` : ''}
            `;
            if (interactive) {
              return `<li><button type="button" class="object-list-btn is-geology" data-geo-id="${escapeHTML(o.id)}">${inner}</button></li>`;
            }
            return `<li><div class="object-list-static">${inner}</div></li>`;
          })
          .join('')}
      </ul>
    `;
  },

  detailHTML(name, variant) {
    const item = this.item(name);
    const zone = this.zoneOf(name);
    const objs = this.objectsByDistrict.get(normalizeName(name)) || [];
    const source = 'Badan Geologi ESDM, BRIN, Pringgoprawiro (1983) &amp; RTRW Kab. Tuban.';

    if (!item || !zone) {
      return variant === 'popup'
        ? `<div class="popup-divider"></div><p class="popup-section-title">Geologi &amp; Pertambangan</p><p>Belum ada klasifikasi geologi rinci.</p>`
        : `<div class="sector-block"><div class="sector-block-title"><span>Geologi &amp; Pertambangan</span></div><p class="detail-text">Belum ada klasifikasi geologi rinci untuk kecamatan ini.</p></div>`;
    }

    if (variant === 'popup') {
      return `
        <div class="popup-divider"></div>
        <p class="popup-section-title">Geologi &middot; ${escapeHTML(zone.label)}</p>
        <p><strong>Formasi:</strong> ${escapeHTML(item.formasi_dominan)}</p>
        <p>${escapeHTML(item.keterangan)}</p>
        ${objs.length ? `<p><strong>Titik terdata:</strong> ${objs.length} lokasi</p>${this.objectListHTML(objs, false)}` : ''}
        <small>Sumber: ${source}</small>
      `;
    }

    return `
      <div class="sector-block">
        <div class="sector-block-title">
          <span>Geologi &amp; Karst</span>
          ${classBadgeHTML(zone.color, item.prioritas_dokumen ? 'Prioritas Dokumen' : zone.short)}
        </div>
        <div class="kv-table">
          <div class="kv-row">
            <span>Zona Geologi</span>
            <strong>${escapeHTML(zone.label)}</strong>
          </div>
          <div class="kv-row">
            <span>Formasi Dominan</span>
            <strong>${escapeHTML(item.formasi_dominan)}</strong>
          </div>
        </div>
        <p class="detail-text">${escapeHTML(item.keterangan)}</p>
        ${
          item.karakteristik_karst
            ? `<p class="detail-text"><strong>Morfologi:</strong> ${escapeHTML(item.karakteristik_karst)}</p>`
            : ''
        }
        ${
          Array.isArray(item.potensi_mineral) && item.potensi_mineral.length
            ? `<div class="chip-list">${item.potensi_mineral.map((p) => `<span class="info-chip">${escapeHTML(p)}</span>`).join('')}</div>`
            : ''
        }
        ${
          objs.length
            ? `<div class="sector-block-title" style="margin-top:2px">
                <span>Titik Geologi &amp; Mata Air (${objs.length})</span>
                <span style="font-weight:400;text-transform:none;letter-spacing:0">Klik untuk zoom</span>
              </div>
              ${this.objectListHTML(objs, true)}`
            : ''
        }
        <small class="data-source">Sumber: ${source}</small>
      </div>
    `;
  },
};

// ========================================
// SEKTOR: INDUSTRI (zonasi + IKM + titik industri)
// ========================================

const INDUSTRY_HIGHLIGHTS = {
  industri_kecil_terbanyak: {
    color: '#ea580c',
    label: 'IKM kecil terbanyak (2017)',
    describe: (item) =>
      `Industri kecil: ${formatNumber(item.industri_kecil_unit)} unit (terbanyak di Kabupaten Tuban)`,
  },
  industri_menengah_terbanyak: {
    color: '#7c3aed',
    label: 'IKM menengah terbanyak (2017)',
    describe: (item) =>
      `Industri menengah: ${formatNumber(item.industri_menengah_unit)} unit (terbanyak di Kabupaten Tuban)`,
  },
  kawasan_industri_strategis: {
    color: '#0f766e',
    label: 'Kawasan industri strategis',
    describe: (item) => item.keterangan || 'Koridor industri berat, semen, petrokimia & pelabuhan.',
  },
  konsentrasi_industri_menengah: {
    color: '#f59e0b',
    label: 'Konsentrasi industri menengah',
    describe: (item) =>
      item.keterangan || 'Termasuk dalam 7 kecamatan konsentrasi industri menengah (kajian 2024).',
  },
  sentra_energi_migas: {
    color: '#dc2626',
    label: 'Sentra energi & hulu migas',
    describe: (item) => item.keterangan || 'Lokasi fasilitas pemrosesan hulu minyak dan gas bumi.',
  },
  sentra_ikm_unggulan: {
    color: '#fb923c',
    label: 'Sentra IKM unggulan',
    describe: (item) => item.keterangan || 'Sentra kerajinan dan IKM unggulan lokal.',
  },
  ikm_agro_mikro: {
    color: '#94a3b8',
    label: 'IKM mikro & pengolahan pangan',
    describe: (item) => item.keterangan || 'Dominasi industri rumah tangga dan pengolahan hasil pertanian skala mikro.',
  },
};

const INDUSTRY_OBJECT_CATEGORIES = {
  industri_besar: { color: '#b91c1c', label: 'Industri besar' },
  kawasan_industri: { color: '#0f766e', label: 'Kawasan industri' },
  energi_migas: { color: '#d97706', label: 'Energi & migas' },
  sentra_ikm: { color: '#c2410c', label: 'Sentra IKM' },
  pendukung_ikm: { color: '#0369a1', label: 'Pendukung IKM' },
};

const industry = {
  name: 'industri',
  shortLabel: 'Industri',
  url: `${BASE}data/potensi/industri.json`,
  checkboxId: 'industry-layer',
  hoverColor: '#7c2d12',
  legend: {
    title: 'Industri & Sentra IKM',
    description: 'Klasifikasi seluruh 20 kecamatan (RTRW, kajian resmi & riset), industri strategis, serta sentra IKM terverifikasi.',
    note: 'Rincian unit IKM terbaru untuk 20 kecamatan belum dirilis terbuka; warna abu-abu kebiruan menunjukkan dominasi IKM mikro/pengolahan pangan rumah tangga.',
  },

  active: false,
  loaded: false,
  items: new Map(),
  objects: [],
  objectsByDistrict: new Map(),
  meta: {},
  markers: null,

  item(name) {
    return this.items.get(normalizeName(name));
  },

  highlightOf(name) {
    return INDUSTRY_HIGHLIGHTS[this.item(name)?.sorotan];
  },

  colorFor(name) {
    return this.highlightOf(name)?.color ?? NO_DATA_COLOR;
  },

  tooltipValue(name) {
    const h = this.highlightOf(name);
    const count = (this.objectsByDistrict.get(normalizeName(name)) || []).length;
    const base = h ? h.label : 'Belum ada klasifikasi rinci';
    return count > 0 ? `${base} · ${count} titik` : base;
  },

  hasCoordinates(o) {
    return (
      o.lat != null &&
      o.lng != null &&
      Number.isFinite(Number(o.lat)) &&
      Number.isFinite(Number(o.lng))
    );
  },

  async load() {
    const json = await fetchJSON(this.url, this.name);
    if (!Array.isArray(json.data)) {
      throw new Error('Format data industri tidak valid.');
    }

    this.meta = json;
    this.items.clear();
    this.objectsByDistrict.clear();

    json.data.forEach((item) => {
      if (item.kecamatan) this.items.set(normalizeName(item.kecamatan), item);
    });

    this.objects = Array.isArray(json.objek_industri)
      ? json.objek_industri.filter((o) => o.nama && o.kecamatan)
      : [];

    this.objects.forEach((o) => {
      const key = normalizeName(o.kecamatan);
      const list = this.objectsByDistrict.get(key) || [];
      list.push(o);
      this.objectsByDistrict.set(key, list);
    });

    this.buildMarkers();
    this.loaded = true;
  },

  buildMarkers() {
    this.markers = L.layerGroup();
    industryMarkerMap.clear();

    const renderer = L.svg({ pane: 'industry-points' });

    this.objects
      .filter(
        (o) =>
          this.hasCoordinates(o) &&
          (industryCategoryFilter === 'semua' || o.kategori === industryCategoryFilter)
      )
      .forEach((o) => {
        const cat = INDUSTRY_OBJECT_CATEGORIES[o.kategori] || {
          color: '#c2410c',
          label: 'Industri',
        };
        const radius = o.kategori === 'sentra_ikm' || o.kategori === 'pendukung_ikm' ? 5.5 : 7;

        const marker = L.circleMarker([Number(o.lat), Number(o.lng)], {
          renderer,
          pane: 'industry-points',
          radius,
          color: '#ffffff',
          weight: isLiteMode ? 1.2 : 1.8,
          fillColor: cat.color,
          fillOpacity: 0.94,
        });

        if (!isLiteMode) {
          marker.bindTooltip(
            `${escapeHTML(o.nama)}<span class="district-tooltip-val">${escapeHTML(cat.label)} · ${escapeHTML(o.subsektor ?? '')}</span>`,
            { direction: 'top', offset: [0, -radius], className: 'district-tooltip' }
          );
        }

        marker.bindPopup(() => buildIndustryObjectPopup(o), {
          autoPanPadding: [30, 30],
          maxWidth: 290,
        });

        marker.on('click', () => {
          focusIndustryObject(o, { zoom: false, popup: false });
        });

        marker.addTo(this.markers);
        industryMarkerMap.set(o.id, marker);
      });
  },

  syncPointsVisibility() {
    if (!this.markers) return;
    if (this.active && industryPointsVisible) {
      this.markers.addTo(map);
    } else {
      this.markers.remove();
    }
  },

  onToggle(active) {
    if (industryPointsRow) industryPointsRow.hidden = !active;
    this.syncPointsVisibility();
  },

  filteredObjects() {
    if (industryCategoryFilter === 'semua') return this.objects;
    return this.objects.filter((o) => o.kategori === industryCategoryFilter);
  },

  applyCategoryFilter(category) {
    industryCategoryFilter = category;
    this.markers?.remove();
    this.buildMarkers();
    this.syncPointsVisibility();
    if (!selectedLayer && !selectedIndustryObject && !selectedDestination) {
      renderEmptyState();
    }
  },

  summaryYears() {
    return [...(this.meta.ringkasan_kabupaten || [])].sort((a, b) => b.tahun - a.tahun);
  },

  legendHTML() {
    const used = new Set([...this.items.values()].map((item) => item.sorotan));

    const areaRows = Object.entries(INDUSTRY_HIGHLIGHTS)
      .filter(([key]) => used.has(key))
      .map(([, h]) => legendRow(h.color, h.label, ''));

    if (this.items.size < 20) {
      areaRows.push(legendRow(NO_DATA_COLOR, 'Belum ada klasifikasi', ''));
    }

    const pointRows = Object.entries(INDUSTRY_OBJECT_CATEGORIES)
      .filter(([key]) => this.objects.some((o) => o.kategori === key))
      .map(
        ([, c]) => `
          <div class="potential-legend-item">
            <span class="legend-marker-dot" style="background:${c.color}"></span>
            <span>${escapeHTML(c.label)}</span>
          </div>`
      );

    const macro = this.meta.indikator_makro || {};
    const merekList = Array.isArray(macro.fasilitasi_merek_ikm)
      ? [...macro.fasilitasi_merek_ikm].sort((a, b) => b.tahun - a.tahun)[0]
      : null;

    const summary = this.summaryYears()
      .map(
        (s) => `
          <div class="legend-summary-row">
            <span>Total IKM ${escapeHTML(s.tahun)}</span>
            <strong>${formatNumber(s.jumlah_ikm)} unit</strong>
          </div>`
      )
      .join('');

    return `
      ${areaRows.join('')}
      ${
        pointRows.length
          ? `<div class="legend-section-gap">
              <span class="legend-summary-label">Titik Objek (${this.objects.length})</span>
              <div class="legend-items" style="margin-top:4px">${pointRows.join('')}</div>
            </div>`
          : ''
      }
      <div class="legend-summary">
        <span class="legend-summary-label">Ringkasan Kabupaten</span>
        ${summary}
        ${
          macro.kontribusi_pdrb_persen != null
            ? `<div class="legend-summary-row">
                <span>PDRB Industri Pengolahan</span>
                <strong>${Number(macro.kontribusi_pdrb_persen).toLocaleString('id-ID')}%</strong>
              </div>`
            : ''
        }
        ${
          macro.pertumbuhan_pdrb_2024_persen != null
            ? `<div class="legend-summary-row">
                <span>Pertumbuhan PDRB 2024</span>
                <strong>+${Number(macro.pertumbuhan_pdrb_2024_persen).toLocaleString('id-ID')}%</strong>
              </div>`
            : ''
        }
        ${
          merekList
            ? `<div class="legend-summary-row">
                <span>Fasilitasi merek IKM ${escapeHTML(merekList.tahun)}</span>
                <strong>${formatNumber(merekList.kuota_ikm)} IKM</strong>
              </div>`
            : ''
        }
        <small class="data-source">Sumber: Perda Kab. Tuban No. 2/2023, RPJMD 2025–2029, LKjIP 2024, Disnakerin &amp; situs resmi perusahaan.</small>
      </div>
    `;
  },

  objectListHTML(list, interactive) {
    return `
      <ul class="object-list">
        ${list
          .map((o) => {
            const cat = INDUSTRY_OBJECT_CATEGORIES[o.kategori] || { label: 'Industri' };
            const inner = `
              <span class="object-list-name">${escapeHTML(o.nama)}<em>${escapeHTML(cat.label)} &middot; ${escapeHTML(o.subsektor ?? '-')}</em></span>
            `;
            if (interactive) {
              return `<li><button type="button" class="object-list-btn is-industry" data-ind-id="${escapeHTML(o.id)}">${inner}</button></li>`;
            }
            return `<li><div class="object-list-static">${inner}</div></li>`;
          })
          .join('')}
      </ul>
    `;
  },

  detailHTML(name, variant) {
    const item = this.item(name);
    const highlight = this.highlightOf(name);
    const objs = this.objectsByDistrict.get(normalizeName(name)) || [];
    const latest = this.summaryYears()[0];
    const macro = this.meta.indikator_makro || {};
    const source = 'Perda No. 2/2023, RPJMD 2025–2029, Kajian Pengembangan Kompetensi Industri (2024) &amp; RTRW Kab. Tuban.';

    if (!item || !highlight) {
      return variant === 'popup'
        ? `
          <div class="popup-divider"></div>
          <p class="popup-section-title">Industri &amp; IKM</p>
          <p>Belum ada klasifikasi sorotan atau data unit IKM per kecamatan.</p>
          ${latest ? `<small>Total Kab. Tuban ${escapeHTML(latest.tahun)}: ${formatNumber(latest.jumlah_ikm)} IKM (PDRB ${Number(macro.kontribusi_pdrb_persen ?? 0).toLocaleString('id-ID')}%).</small>` : ''}`
        : `
          <div class="sector-block">
            <div class="sector-block-title"><span>Industri &amp; IKM</span></div>
            <p class="detail-text">Belum ada klasifikasi sorotan atau data unit IKM rinci per kecamatan untuk wilayah ini.</p>
            ${
              latest
                ? `<div class="kv-table">
                    <div class="kv-row"><span>Total IKM Kab. Tuban (${escapeHTML(latest.tahun)})</span><strong>${formatNumber(latest.jumlah_ikm)} unit</strong></div>
                    ${macro.kontribusi_pdrb_persen != null ? `<div class="kv-row"><span>Kontribusi PDRB</span><strong>${Number(macro.kontribusi_pdrb_persen).toLocaleString('id-ID')}%</strong></div>` : ''}
                    ${macro.pertumbuhan_pdrb_2024_persen != null ? `<div class="kv-row"><span>Pertumbuhan 2024</span><strong>+${Number(macro.pertumbuhan_pdrb_2024_persen).toLocaleString('id-ID')}%</strong></div>` : ''}
                  </div>`
                : ''
            }
            <small class="data-source">Sumber: ${source}</small>
          </div>`;
    }

    if (variant === 'popup') {
      return `
        <div class="popup-divider"></div>
        <p class="popup-section-title">Industri &middot; ${escapeHTML(highlight.label)}</p>
        <p>${escapeHTML(highlight.describe(item))}</p>
        ${item.zona_rtrw ? `<p><strong>Zona RTRW:</strong> ${escapeHTML(item.zona_rtrw)}</p>` : ''}
        ${objs.length ? `<p><strong>Titik terdata:</strong> ${objs.length} lokasi</p>${this.objectListHTML(objs, false)}` : ''}
        <small>Sumber: ${source}</small>
      `;
    }

    return `
      <div class="sector-block">
        <div class="sector-block-title">
          <span>Industri (${escapeHTML(item.tahun)})</span>
          ${classBadgeHTML(highlight.color, highlight.label)}
        </div>
        ${
          item.industri_kecil_unit != null
            ? metricBlockHTML('Industri Kecil (Peta 2017)', item.industri_kecil_unit, 'unit', 0, '#ea580c')
            : ''
        }
        ${
          item.industri_menengah_unit != null
            ? metricBlockHTML('Industri Menengah (Peta 2017)', item.industri_menengah_unit, 'unit', 0, '#7c3aed')
            : ''
        }
        <p class="detail-text">${escapeHTML(highlight.describe(item))}</p>
        ${
          item.zona_rtrw
            ? `<div class="kv-table"><div class="kv-row"><span>Zona RTRW</span><strong>${escapeHTML(item.zona_rtrw)}</strong></div></div>`
            : ''
        }
        ${
          Array.isArray(item.produk_unggulan) && item.produk_unggulan.length
            ? `<div class="chip-list">${item.produk_unggulan.map((p) => `<span class="info-chip">${escapeHTML(p)}</span>`).join('')}</div>`
            : ''
        }
        ${
          objs.length
            ? `<div class="sector-block-title" style="margin-top:2px">
                <span>Objek &amp; Sentra (${objs.length})</span>
                <span style="font-weight:400;text-transform:none;letter-spacing:0">Klik untuk zoom</span>
              </div>
              ${this.objectListHTML(objs, true)}`
            : ''
        }
        <small class="data-source">Sumber: ${source}</small>
      </div>
    `;
  },
};

// ========================================
// SEKTOR: PARIWISATA (choropleth + titik objek)
// ========================================

const TOURISM_COLORS = ['#ede9fe', '#c4b5fd', '#8b5cf6', '#5b21b6'];
const TOURISM_BREAKS = [2, 5, 8];
const TOURISM_LABELS = ['Rendah', 'Sedang', 'Tinggi', 'Sangat Tinggi'];

const tourism = {
  name: 'pariwisata',
  shortLabel: 'Pariwisata',
  url: `${BASE}data/potensi/pariwisata.json`,
  checkboxId: 'tourism-layer',
  hoverColor: '#3b0764',
  legend: {
    title: 'Destinasi Wisata (2025)',
    description: 'Jumlah destinasi wisata per kecamatan dan sebaran titik lokasi.',
    note: 'Ukuran titik sebanding dengan data pengunjung 2024 bila tersedia. Kecamatan abu-abu belum memiliki destinasi terdata.',
  },

  active: false,
  loaded: false,
  byDistrict: new Map(),
  objects: [],
  meta: {},
  recordedVisits: 0,
  markers: null,

  entry(name) {
    return this.byDistrict.get(normalizeName(name));
  },

  classOf(count) {
    const index = TOURISM_BREAKS.findIndex((limit) => count <= limit);
    return index === -1 ? TOURISM_COLORS.length - 1 : index;
  },

  colorFor(name) {
    const entry = this.entry(name);
    return entry ? TOURISM_COLORS[this.classOf(entry.objects.length)] : NO_DATA_COLOR;
  },

  tooltipValue(name) {
    const entry = this.entry(name);
    return entry ? `${formatNumber(entry.objects.length)} destinasi` : 'Belum ada destinasi terdata';
  },

  hasVisits(o) {
    return o.pengunjung_2024 != null && Number.isFinite(Number(o.pengunjung_2024));
  },

  hasCoordinates(o) {
    return (
      o.lat != null &&
      o.lng != null &&
      Number.isFinite(Number(o.lat)) &&
      Number.isFinite(Number(o.lng))
    );
  },

  async load() {
    const json = await fetchJSON(this.url, this.name);

    if (!Array.isArray(json.data) || json.data.length === 0) {
      throw new Error('Data pariwisata kosong atau format tidak valid.');
    }

    this.meta = json;
    this.objects = json.data.filter((o) => o.nama && o.kecamatan);

    if (this.objects.length === 0) {
      throw new Error('Tidak ditemukan destinasi wisata yang valid.');
    }

    this.byDistrict.clear();
    this.recordedVisits = 0;

    this.objects.forEach((o) => {
      if (this.hasVisits(o)) this.recordedVisits += Number(o.pengunjung_2024);

      const key = normalizeName(o.kecamatan);
      const entry = this.byDistrict.get(key) || { visits: 0, objects: [] };

      if (this.hasVisits(o)) entry.visits += Number(o.pengunjung_2024);
      entry.objects.push(o);
      this.byDistrict.set(key, entry);
    });

    this.byDistrict.forEach((entry) =>
      entry.objects.sort(
        (a, b) =>
          (this.hasVisits(b) ? Number(b.pengunjung_2024) : -1) -
            (this.hasVisits(a) ? Number(a.pengunjung_2024) : -1) ||
          a.nama.localeCompare(b.nama, 'id')
      )
    );

    if (statDestinations) {
      statDestinations.textContent = formatNumber(this.objects.length);
    }

    this.buildMarkers();
    this.loaded = true;
  },

  buildMarkers() {
    this.markers = L.layerGroup();
    tourismMarkerMap.clear();

    const located = this.objects.filter((o) => this.hasCoordinates(o));
    const max = Math.max(
      ...located.filter((o) => this.hasVisits(o)).map((o) => Number(o.pengunjung_2024)),
      1
    );

    const renderer = L.svg({ pane: 'tourism-points' });

    located
      .filter((o) => tourismClusterFilter === 'semua' || tourismClusterOf(o) === tourismClusterFilter)
      .forEach((o) => {
      const cluster = TOURISM_CLUSTERS[tourismClusterOf(o)] || { color: '#6d28d9', label: 'Wisata' };
      const radius = this.hasVisits(o)
        ? 5.5 + 8 * Math.sqrt(Number(o.pengunjung_2024) / max)
        : 5;

      const marker = L.circleMarker([Number(o.lat), Number(o.lng)], {
        renderer,
        pane: 'tourism-points',
        radius,
        color: '#ffffff',
        weight: isLiteMode ? 1 : 1.5,
        fillColor: cluster.color,
        fillOpacity: 0.92,
      });

      if (!isLiteMode) {
        marker.bindTooltip(
          `${escapeHTML(o.nama)}<span class="district-tooltip-val">${escapeHTML(cluster.label)}${this.hasVisits(o) ? ` · ${formatNumber(o.pengunjung_2024)} pengunjung` : ''}</span>`,
          { direction: 'top', offset: [0, -radius], className: 'district-tooltip' }
        );
      }

      marker.bindPopup(() => buildDestinationPopup(o), {
        autoPanPadding: [30, 30],
        maxWidth: 280,
      });

      marker.on('click', () => {
        focusDestination(o, { zoom: false, popup: false });
      });

      marker.addTo(this.markers);
      tourismMarkerMap.set(o.no, marker);
    });
  },

  syncPointsVisibility() {
    if (!this.markers) return;
    if (this.active && tourismPointsVisible) {
      this.markers.addTo(map);
    } else {
      this.markers.remove();
    }
  },

  onToggle(active) {
    tourismPointsRow.hidden = !active;
    this.syncPointsVisibility();
  },

  filteredObjects() {
    if (tourismClusterFilter === 'semua') return this.objects;
    return this.objects.filter((o) => tourismClusterOf(o) === tourismClusterFilter);
  },

  applyClusterFilter(cluster) {
    tourismClusterFilter = cluster;
    this.markers?.remove();
    this.buildMarkers();
    this.syncPointsVisibility();
    if (!selectedLayer && !selectedDestination && !selectedIndustryObject && !selectedGeologyObject && !selectedFisheryObject) {
      renderEmptyState();
    }
  },

  coverageText() {
    const total = this.meta.total_kabupaten?.kunjungan;
    const withVisits = this.objects.filter((o) => this.hasVisits(o)).length;
    if (!total || !withVisits) return '';
    const percent = Math.round((this.recordedVisits / total) * 100);
    return `Data kunjungan tersedia untuk ${withVisits}/${this.objects.length} destinasi (±${percent}% total kabupaten).`;
  },

  legendHTML() {
    const rows = TOURISM_LABELS.map((label, index) => {
      const upper = TOURISM_BREAKS[index];
      const lower = (TOURISM_BREAKS[index - 1] ?? 0) + 1;
      let range;

      if (index === TOURISM_LABELS.length - 1) range = `≥ ${lower}`;
      else if (lower === upper) range = `${upper}`;
      else range = `${lower}–${upper}`;

      return legendRow(TOURISM_COLORS[index], label, `${range} objek`);
    });

    rows.push(legendRow(NO_DATA_COLOR, 'Belum ada destinasi', ''));

    const total = this.meta.total_kabupaten;
    const year = this.meta.sumber_destinasi?.tahun ?? '';

    const clusterRows = Object.entries(TOURISM_CLUSTERS).map(
      ([key, c]) => `
        <div class="potential-legend-item">
          <span class="legend-marker-dot" style="background:${c.color}"></span>
          <span>${escapeHTML(c.label)}</span>
          <small>${this.objects.filter((o) => tourismClusterOf(o) === key).length}</small>
        </div>`
    );

    return `
      ${rows.join('')}
      <div class="legend-section-gap">
        <span class="legend-summary-label">Klaster Destinasi (${this.objects.length})</span>
        <div class="legend-items" style="margin-top:4px">${clusterRows.join('')}</div>
      </div>
      <div class="legend-summary">
        <span class="legend-summary-label">Ringkasan Kabupaten</span>
        <div class="legend-summary-row">
          <span>Destinasi terdata${year ? ` (${escapeHTML(year)})` : ''}</span>
          <strong>${formatNumber(this.objects.length)}</strong>
        </div>
        ${
          total
            ? `<div class="legend-summary-row">
                <span>Kunjungan ${escapeHTML(total.tahun)}</span>
                <strong>${formatNumber(total.kunjungan)}</strong>
              </div>`
            : ''
        }
        <small class="data-source">${this.coverageText()}</small>
      </div>
    `;
  },

  objectListHTML(entry, interactive) {
    return `
      <ul class="object-list">
        ${entry.objects
          .map((o) => {
            const inner = `
              <span class="object-list-name">${escapeHTML(o.nama)}<em>${escapeHTML(o.jenis ?? '-')}</em></span>
              ${this.hasVisits(o) ? `<span class="object-list-val">${formatNumber(o.pengunjung_2024)}</span>` : ''}
            `;
            if (interactive) {
              return `<li><button type="button" class="object-list-btn" data-dest-no="${escapeHTML(o.no)}">${inner}</button></li>`;
            }
            return `<li><div class="object-list-static">${inner}</div></li>`;
          })
          .join('')}
      </ul>
    `;
  },

  detailHTML(name, variant) {
    const entry = this.entry(name);
    const source = `${escapeHTML(this.meta.sumber_destinasi?.dokumen ?? 'Destinasi Wisata di Tuban 2025')}; kunjungan: ${escapeHTML(this.meta.sumber_kunjungan?.dokumen ?? 'RPJMD Kabupaten Tuban 2025-2029')}.`;

    if (!entry) {
      return variant === 'popup'
        ? `<div class="popup-divider"></div><p class="popup-section-title">Pariwisata</p><p>Belum ada destinasi wisata terdata di kecamatan ini.</p>`
        : `<div class="sector-block"><div class="sector-block-title"><span>Pariwisata</span></div><p class="detail-text">Belum ada destinasi wisata terdata di kecamatan ini.</p></div>`;
    }

    const count = entry.objects.length;
    const classIndex = this.classOf(count);
    const className = TOURISM_LABELS[classIndex];
    const classColor = TOURISM_COLORS[classIndex];

    if (variant === 'popup') {
      return `
        <div class="popup-divider"></div>
        <p class="popup-section-title">Pariwisata &middot; ${formatNumber(count)} destinasi (${className})</p>
        ${entry.visits > 0 ? `<p><strong>Kunjungan 2024:</strong> ${formatNumber(entry.visits)}</p>` : ''}
        ${this.objectListHTML(entry, false)}
        <small>Sumber: ${source}</small>
      `;
    }

    return `
      <div class="sector-block">
        <div class="sector-block-title">
          <span>Pariwisata (2025)</span>
          ${classBadgeHTML(classColor, className)}
        </div>
        <div class="kv-table">
          <div class="kv-row">
            <span>Jumlah destinasi</span>
            <strong>${formatNumber(count)} lokasi</strong>
          </div>
          ${
            entry.visits > 0
              ? `<div class="kv-row">
                  <span>Kunjungan 2024 (terdata)</span>
                  <strong>${formatNumber(entry.visits)}</strong>
                </div>`
              : ''
          }
        </div>
        <div class="sector-block-title" style="margin-top:2px">
          <span>Daftar Destinasi</span>
          <span style="font-weight:400;text-transform:none;letter-spacing:0">Klik untuk zoom</span>
        </div>
        ${this.objectListHTML(entry, true)}
        <small class="data-source">Sumber: ${source}</small>
      </div>
    `;
  },
};

// ========================================
// DAFTAR SEKTOR
// ========================================

const sectors = { agriculture, fishery, geology, industry, tourism };

Object.values(sectors).forEach((sector) => {
  sector.checkbox = document.getElementById(sector.checkboxId);
});

function getActiveSector() {
  return Object.values(sectors).find((sector) => sector.active) ?? null;
}

// ========================================
// INISIALISASI PETA & BASEMAP
// ========================================

const map = L.map('map', {
  center: TUBAN_CENTER,
  zoom: INITIAL_ZOOM,
  zoomControl: false,
  attributionControl: false,
  preferCanvas: true,
  zoomAnimation: !isLiteMode,
  fadeAnimation: !isLiteMode,
  markerZoomAnimation: !isLiteMode,
  inertia: !isLiteMode,
});

// Scale bar di dalam telemetry status bar
const scaleControl = L.control.scale({ metric: true, imperial: false, maxWidth: 110 }).addTo(map);
if (scaleSlot && scaleControl.getContainer()) {
  scaleSlot.appendChild(scaleControl.getContainer());
}

function setBasemap(key) {
  const cfg = BASEMAPS[key];
  if (!cfg) return;

  currentBasemapKey = key;

  if (currentBasemapGroup) {
    currentBasemapGroup.clearLayers();
    map.removeLayer(currentBasemapGroup);
    currentBasemapGroup = null;
  }

  appShell.classList.toggle('basemap-hidden', hideBasemap);

  document.querySelectorAll('.basemap-card').forEach((card) => {
    const isSelected = card.dataset.basemap === key;
    const isActive = isSelected && !hideBasemap;
    card.classList.toggle('is-active', isActive);
    card.classList.toggle('is-disabled', hideBasemap);
    card.setAttribute('aria-checked', String(isActive));
  });

  if (hideBasemap) {
    if (attributionSlot) {
      attributionSlot.innerHTML = '<span class="status-attr">Peta dasar disembunyikan &middot; EPSG:4326</span>';
    }
    if (typeof administrationLayer !== 'undefined') refreshStyles();
    return;
  }

  const group = L.layerGroup();
  // Mode ringan hanya memuat lapisan dasar (hemat 50% request & RAM pada basemap berlapis).
  const urls = isLiteMode ? cfg.layers.slice(0, 1) : cfg.layers;

  urls.forEach((url, idx) => {
    L.tileLayer(url, {
      maxZoom: cfg.maxZoom,
      maxNativeZoom: cfg.maxNativeZoom ?? cfg.maxZoom,
      subdomains: cfg.subdomains || 'abc',
      zIndex: idx + 1,
      updateWhenIdle: isLiteMode,
      updateWhenZooming: !isLiteMode,
      keepBuffer: isLiteMode ? 1 : 2,
      detectRetina: false,
    }).addTo(group);
  });

  currentBasemapGroup = group.addTo(map);

  if (attributionSlot) {
    attributionSlot.innerHTML = `<span class="status-attr">${cfg.attribution}</span>`;
  }

  if (typeof administrationLayer !== 'undefined') refreshStyles();
}

document.querySelectorAll('.basemap-card').forEach((card) => {
  card.addEventListener('click', () => {
    if (hideBasemap) {
      hideBasemap = false;
      if (toggleHideBasemap) toggleHideBasemap.checked = false;
      writeStoredPref(HIDE_BASEMAP_STORAGE_KEY, '0');
    }
    setBasemap(card.dataset.basemap);
  });
});

// Titik pesisir, wisata, industri & geologi di pane sendiri agar selalu di atas poligon
map.createPane('fishery-points');
map.getPane('fishery-points').style.zIndex = 645;
map.createPane('tourism-points');
map.getPane('tourism-points').style.zIndex = 650;
map.createPane('industry-points');
map.getPane('industry-points').style.zIndex = 655;
map.createPane('geology-points');
map.getPane('geology-points').style.zIndex = 660;

// Telemetry live coordinates (di-throttle agar ringan di perangkat rendah) & zoom
map.on('mousemove', (event) => {
  if (!cursorCoords) return;
  const now = performance.now();
  const minInterval = isLiteMode ? 120 : 32;
  if (now - lastCoordUpdate < minInterval) return;
  lastCoordUpdate = now;
  cursorCoords.textContent = `${event.latlng.lat.toFixed(4)}, ${event.latlng.lng.toFixed(4)}`;
});

map.on('zoomend', () => {
  if (zoomLevel) zoomLevel.textContent = `Z${map.getZoom()}`;
});

// Floating map controls
ctrlZoomIn?.addEventListener('click', () => map.zoomIn());
ctrlZoomOut?.addEventListener('click', () => map.zoomOut());
ctrlFit?.addEventListener('click', () => fitAllDistricts());

function setLabelsVisible(visible) {
  labelsVisible = visible;
  toggleLabelsInput.checked = visible;
  ctrlLabels.classList.toggle('is-active', visible);
  ctrlLabels.setAttribute('aria-pressed', String(visible));

  if (visible) districtLabelLayer.addTo(map);
  else districtLabelLayer.remove();
}

toggleLabelsInput?.addEventListener('change', (e) => setLabelsVisible(e.target.checked));
ctrlLabels?.addEventListener('click', () => setLabelsVisible(!labelsVisible));

toggleFisheryPointsInput?.addEventListener('change', (e) => {
  fisheryPointsVisible = e.target.checked;
  fishery.syncPointsVisibility();
});

toggleGeologyPointsInput?.addEventListener('change', (e) => {
  geologyPointsVisible = e.target.checked;
  geology.syncPointsVisibility();
});

toggleIndustryPointsInput?.addEventListener('change', (e) => {
  industryPointsVisible = e.target.checked;
  industry.syncPointsVisibility();
});

toggleTourismPointsInput?.addEventListener('change', (e) => {
  tourismPointsVisible = e.target.checked;
  tourism.syncPointsVisibility();
});

// ========================================
// STYLE LAYER
// ========================================

function baseStyle(feature) {
  const sector = getActiveSector();
  const isSat = !hideBasemap && currentBasemapKey === 'satellite';

  if (!sector) {
    return isSat
      ? { color: '#7dd3fc', weight: 1.5, opacity: 0.9, fillColor: '#0ea5e9', fillOpacity: 0.14 }
      : DEFAULT_STYLE;
  }

  return {
    color: isSat ? 'rgba(255,255,255,0.85)' : hideBasemap ? '#64748b' : '#ffffff',
    weight: 1.4,
    opacity: 1,
    fillColor: sector.colorFor(getDistrictName(feature)),
    fillOpacity: 0.85,
  };
}

function hoverStyle() {
  const sector = getActiveSector();
  return sector
    ? { color: sector.hoverColor, weight: 2.5, fillOpacity: 0.94 }
    : { color: '#0f172a', weight: 2.4, fillOpacity: 0.22 };
}

function selectedStyle(feature) {
  if (getActiveSector()) {
    return {
      ...baseStyle(feature),
      color: '#c2410c',
      weight: 3,
      fillOpacity: 0.94,
    };
  }

  return {
    color: '#c2410c',
    weight: 2.6,
    fillColor: '#ea580c',
    fillOpacity: 0.28,
  };
}

function applyLayerStyle(layer) {
  if (layer === selectedLayer) {
    layer.setStyle(selectedStyle(layer.feature));
    layer.bringToFront();
  } else {
    administrationLayer.resetStyle(layer);
  }
}

function refreshStyles() {
  administrationLayer.eachLayer(applyLayerStyle);
}

// ========================================
// POPUP & INSPECTOR
// ========================================

function buildDistrictPopup(layer) {
  const properties = layer.feature.properties || {};
  const name = getDistrictName(layer.feature);
  const sector = getActiveSector();

  return `
    <div class="map-popup">
      <span class="popup-label">Kecamatan</span>
      <h3>${escapeHTML(name)}</h3>
      <p><strong>Kabupaten:</strong> ${escapeHTML(properties.kab_kota)} &middot; ${escapeHTML(properties.provinsi)}</p>
      <p><strong>Kode:</strong> ${escapeHTML(properties.kode_kec)}</p>
      ${sector ? sector.detailHTML(name, 'popup') : ''}
    </div>
  `;
}

function buildFisheryObjectPopup(o) {
  const cat = FISHERY_COASTAL_CATEGORIES[o.kategori] || { label: 'Pesisir' };
  const precLabel = COORD_PRECISION_LABELS[o.presisi_koordinat];
  const coordsText = fishery.hasCoordinates(o)
    ? `${Number(o.lat).toFixed(5)}, ${Number(o.lng).toFixed(5)}`
    : '-';

  return `
    <div class="map-popup">
      <span class="popup-label is-fishery">${escapeHTML(cat.label)}</span>
      <h3>${escapeHTML(o.nama)}</h3>
      <div class="popup-divider"></div>
      <p><strong>Lokasi:</strong> ${escapeHTML(o.desa_kelurahan ?? '-')}, Kec. ${escapeHTML(o.kecamatan)}</p>
      ${precLabel ? `<p><strong>Presisi titik:</strong> ${escapeHTML(precLabel)}</p>` : ''}
      ${o.keterangan ? `<p>${escapeHTML(o.keterangan)}</p>` : ''}
      <p><strong>Koordinat:</strong> <span class="kv-mono">${coordsText}</span></p>
      ${o.sumber ? `<small>Sumber: ${escapeHTML(o.sumber)}</small>` : ''}
    </div>
  `;
}

function buildGeologyObjectPopup(o) {
  const cat = GEOLOGY_OBJECT_CATEGORIES[o.kategori] || { label: 'Geologi' };
  const subLabel = GEOLOGY_SUBTYPE_LABELS[o.subtipe];
  const statusLabel = GEOLOGY_STATUS_LABELS[o.status_pemanfaatan];
  const precLabel = COORD_PRECISION_LABELS[o.presisi_koordinat];
  const coordsText = geology.hasCoordinates(o)
    ? `${Number(o.lat).toFixed(5)}, ${Number(o.lng).toFixed(5)}`
    : '-';

  return `
    <div class="map-popup">
      <span class="popup-label is-geology">${escapeHTML(subLabel || cat.label)}</span>
      <h3>${escapeHTML(o.nama)}</h3>
      <div class="popup-divider"></div>
      <p><strong>Fitur/Komoditas:</strong> ${escapeHTML(o.komoditas_fitur ?? '-')}</p>
      <p><strong>Formasi:</strong> ${escapeHTML(o.formasi ?? '-')}</p>
      ${statusLabel ? `<p><strong>Status:</strong> ${escapeHTML(statusLabel)}</p>` : ''}
      ${precLabel ? `<p><strong>Presisi titik:</strong> ${escapeHTML(precLabel)}</p>` : ''}
      ${o.debit_l_detik ? `<p><strong>Debit:</strong> ${escapeHTML(o.debit_l_detik)}</p>` : ''}
      <p><strong>Lokasi:</strong> ${escapeHTML(o.desa_kelurahan ?? '-')}, Kec. ${escapeHTML(o.kecamatan)}</p>
      <p><strong>Koordinat:</strong> <span class="kv-mono">${coordsText}</span></p>
      ${o.sumber ? `<small>Sumber: ${escapeHTML(o.sumber)}</small>` : ''}
    </div>
  `;
}

function buildIndustryObjectPopup(o) {
  const cat = INDUSTRY_OBJECT_CATEGORIES[o.kategori] || { label: 'Industri' };
  const precLabel = COORD_PRECISION_LABELS[o.presisi_koordinat];
  const coordsText = industry.hasCoordinates(o)
    ? `${Number(o.lat).toFixed(5)}, ${Number(o.lng).toFixed(5)}`
    : '-';

  return `
    <div class="map-popup">
      <span class="popup-label is-industry">${escapeHTML(cat.label)}</span>
      <h3>${escapeHTML(o.nama)}</h3>
      <div class="popup-divider"></div>
      <p><strong>Subsektor:</strong> ${escapeHTML(o.subsektor ?? '-')}</p>
      <p><strong>Lokasi:</strong> ${escapeHTML(o.desa_kelurahan ?? '-')}, Kec. ${escapeHTML(o.kecamatan)}</p>
      ${o.kapasitas_skala ? `<p><strong>Skala/Kapasitas:</strong> ${escapeHTML(o.kapasitas_skala)}</p>` : ''}
      ${o.status ? `<p><strong>Status:</strong> ${escapeHTML(o.status)}</p>` : ''}
      ${precLabel ? `<p><strong>Presisi titik:</strong> ${escapeHTML(precLabel)}</p>` : ''}
      <p><strong>Koordinat:</strong> <span class="kv-mono">${coordsText}</span></p>
      ${o.sumber ? `<small>Sumber: ${escapeHTML(o.sumber)}</small>` : ''}
    </div>
  `;
}

function buildDestinationPopup(o) {
  const coordsText = tourism.hasCoordinates(o)
    ? `${Number(o.lat).toFixed(5)}, ${Number(o.lng).toFixed(5)}`
    : '-';

  return `
    <div class="map-popup">
      <span class="popup-label is-tourism">Destinasi Wisata</span>
      <h3>${escapeHTML(o.nama)}</h3>
      <div class="popup-divider"></div>
      <p><strong>Jenis:</strong> ${escapeHTML(o.jenis ?? '-')}</p>
      <p><strong>Lokasi:</strong> ${escapeHTML(o.desa_kelurahan ?? '-')}, Kec. ${escapeHTML(o.kecamatan)}</p>
      <p><strong>Koordinat:</strong> <span class="kv-mono">${coordsText}</span></p>
      ${tourism.hasVisits(o) ? `<p><strong>Pengunjung 2024:</strong> ${formatNumber(o.pengunjung_2024)}</p>` : ''}
      ${o.koordinat_sumber ? `<small>Sumber koordinat: ${escapeHTML(o.koordinat_sumber)}</small>` : ''}
    </div>
  `;
}

function renderAgricultureOverview() {
  infoDot.hidden = false;
  const rp = agriculture.meta.ringkasan_pangan_2024 || {};
  const padi = rp.padi || {};
  const jagung = rp.jagung || {};
  const horti = rp.hortikultura || {};
  const tanahRef = agriculture.meta.referensi_tanah || {};
  const bSolo = [...agriculture.items.values()].filter((i) => i.kawasan_bengawan_solo).length;

  regionInfo.innerHTML = `
    <div class="inspector-card">
      <div class="inspector-head">
        <div class="inspector-head-row">
          <span class="inspector-kicker">Pertanian &amp; Lahan Pangan</span>
        </div>
        <h3>Padi, Jagung &amp; Hortikultura</h3>
        <p class="inspector-sub">Ringkasan pangan Kabupaten Tuban (2024) dan sebaran tanah RTRW.</p>
      </div>

      <div class="kpi-grid-2">
        <div class="kpi-tile">
          <span class="kpi-tile-label">Padi 2024</span>
          <strong class="kpi-tile-value">${formatNumber(padi.total_produksi_ton)}</strong>
          <span class="kpi-tile-sub">ton · ${formatNumber(padi.total_luas_panen_ha)} ha</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-tile-label">Jagung 2024</span>
          <strong class="kpi-tile-value">${formatNumber(jagung.total_produksi_ton)}</strong>
          <span class="kpi-tile-sub">ton · ${jagung.produktivitas_ku_ha ? `${Number(jagung.produktivitas_ku_ha).toLocaleString('id-ID')} ku/ha` : '-'}</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-tile-label">Koridor Bengawan</span>
          <strong class="kpi-tile-value">${formatNumber(bSolo)} kec.</strong>
          <span class="kpi-tile-sub">Widang, Plumpang, Soko, Rengel, Parengan</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-tile-label">Panen Jagung</span>
          <strong class="kpi-tile-value">${formatNumber(jagung.total_luas_panen_ha)}</strong>
          <span class="kpi-tile-sub">ha (LKjIP 2024)</span>
        </div>
      </div>

      ${
        Array.isArray(horti.komoditas_unggulan) && horti.komoditas_unggulan.length
          ? `<div class="sector-block">
              <div class="sector-block-title"><span>Hortikultura Unggulan</span></div>
              <div class="chip-list">${horti.komoditas_unggulan.map((k) => `<span class="info-chip">${escapeHTML(k)}</span>`).join('')}</div>
              <small class="data-source">${escapeHTML(horti.catatan_status || '')}</small>
            </div>`
          : ''
      }

      ${
        Object.keys(tanahRef).length
          ? `<div class="sector-block">
              <div class="sector-block-title"><span>Referensi Jenis Tanah (RTRW)</span></div>
              <div class="program-list">
                ${Object.entries(tanahRef)
                  .map(
                    ([nama, desc]) => `
                      <div class="program-item">
                        <strong>${escapeHTML(nama)}</strong>
                        <small>${escapeHTML(desc)}</small>
                      </div>`
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }
      <small class="data-source">Sumber: BPS Kab. Tuban (2024), LKjIP/DKP2P 2024 &amp; RTRW Kab. Tuban. Klik kecamatan untuk detail klaster.</small>
    </div>
  `;
}

function renderFisheryOverview() {
  infoDot.hidden = false;
  const tangkap = fishery.meta.perikanan_tangkap || {};
  const totalBudidaya = [...fishery.items.values()].reduce(
    (s, i) => s + (Number(i.produksi_perikanan_budidaya_ton) || 0),
    0
  );
  const prioCount = [...fishery.items.values()].filter((i) => i.pesisir_prioritas).length;

  regionInfo.innerHTML = `
    <div class="inspector-card">
      <div class="inspector-head">
        <div class="inspector-head-row">
          <span class="inspector-kicker is-fishery">Perikanan &amp; Pesisir</span>
        </div>
        <h3>Budidaya, Tangkap &amp; TPI</h3>
        <p class="inspector-sub">Koridor pesisir utara Tuban (Bancar, Tambakboyo, Jenu, Tuban, Palang).</p>
      </div>

      <div class="kpi-grid-2">
        <div class="kpi-tile">
          <span class="kpi-tile-label">Budidaya (2021)</span>
          <strong class="kpi-tile-value">${Math.round(totalBudidaya).toLocaleString('id-ID')}</strong>
          <span class="kpi-tile-sub">ton (20 kecamatan)</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-tile-label">Tangkap (Kab.)</span>
          <strong class="kpi-tile-value" style="font-size:13.5px">${escapeHTML(tangkap.volume_kabupaten_kisaran_ton || '-')}</strong>
          <span class="kpi-tile-sub">LKjIP / kajian 2023–24</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-tile-label">Pesisir Prioritas</span>
          <strong class="kpi-tile-value">${formatNumber(prioCount)} kec.</strong>
          <span class="kpi-tile-sub">Tema pesisir &amp; pelabuhan</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-tile-label">Titik Pesisir</span>
          <strong class="kpi-tile-value">${formatNumber(fishery.coastalObjects.length)}</strong>
          <span class="kpi-tile-sub">PPP, TPI &amp; pelabuhan</span>
        </div>
      </div>

      ${
        fishery.coastalObjects.length
          ? `<div class="sector-block">
              <div class="sector-block-title">
                <span>Pelabuhan, TPI &amp; Pesisir</span>
                <span style="font-weight:400;text-transform:none;letter-spacing:0">Klik untuk zoom</span>
              </div>
              ${fishery.objectListHTML(fishery.coastalObjects, true)}
            </div>`
          : ''
      }

      ${tangkap.catatan_status ? `<small class="data-source">${escapeHTML(tangkap.catatan_status)}</small>` : ''}
    </div>
  `;

  regionInfo.querySelectorAll('[data-fish-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const obj = fishery.coastalObjects.find((o) => o.id === btn.dataset.fishId);
      if (obj) focusFisheryObject(obj, { zoom: true, popup: true });
    });
  });
}

function renderTourismOverview() {
  infoDot.hidden = false;
  const filtered = tourism.filteredObjects();
  const total = tourism.meta.total_kabupaten;
  const pills = [
    { key: 'semua', label: `Semua (${tourism.objects.length})`, color: null },
    ...Object.entries(TOURISM_CLUSTERS).map(([key, c]) => ({
      key,
      label: `${c.label} (${tourism.objects.filter((o) => tourismClusterOf(o) === key).length})`,
      color: c.color,
    })),
  ];

  regionInfo.innerHTML = `
    <div class="inspector-card">
      <div class="inspector-head">
        <div class="inspector-head-row">
          <span class="inspector-kicker is-tourism">Pariwisata &middot; Klaster</span>
        </div>
        <h3>Klaster Destinasi Tuban</h3>
        <p class="inspector-sub">6 klaster: religi, pesisir/bahari, alam karst, alam lainnya &amp; air hangat, buatan, serta agro/budaya.</p>
      </div>

      <div class="kpi-grid-2">
        <div class="kpi-tile">
          <span class="kpi-tile-label">Destinasi (2025)</span>
          <strong class="kpi-tile-value">${formatNumber(tourism.objects.length)}</strong>
          <span class="kpi-tile-sub">19/20 kecamatan</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-tile-label">Kunjungan 2024</span>
          <strong class="kpi-tile-value" style="font-size:14.5px">${total ? formatNumber(total.kunjungan) : '-'}</strong>
          <span class="kpi-tile-sub">RPJMD 2025–2029</span>
        </div>
      </div>

      <div class="sector-block">
        <div class="sector-block-title">
          <span>Filter Klaster Peta</span>
          <span style="font-weight:400;text-transform:none;letter-spacing:0">${filtered.length} titik</span>
        </div>
        <div class="filter-pills" role="group" aria-label="Filter klaster wisata">
          ${pills
            .map(
              (p) => `
                <button type="button" class="filter-pill ${tourismClusterFilter === p.key ? 'is-active' : ''}" data-tour-cluster="${escapeHTML(p.key)}">
                  ${p.color ? `<span class="filter-pill-dot" style="background:${p.color}"></span>` : ''}
                  ${escapeHTML(p.label)}
                </button>`
            )
            .join('')}
        </div>
        <ul class="object-list">
          ${filtered
            .slice(0, 40)
            .map((o) => {
              const c = TOURISM_CLUSTERS[tourismClusterOf(o)];
              return `<li><button type="button" class="object-list-btn" data-dest-no="${escapeHTML(o.no)}"><span class="object-list-name">${escapeHTML(o.nama)}<em>${escapeHTML(c.label)} &middot; Kec. ${escapeHTML(o.kecamatan)}</em></span>${tourism.hasVisits(o) ? `<span class="object-list-val">${formatNumber(o.pengunjung_2024)}</span>` : ''}</button></li>`;
            })
            .join('')}
        </ul>
        ${filtered.length > 40 ? `<small class="data-source">Menampilkan 40 dari ${filtered.length} destinasi; gunakan pencarian atau klik kecamatan untuk melihat seluruhnya.</small>` : ''}
      </div>
    </div>
  `;

  regionInfo.querySelectorAll('[data-tour-cluster]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tourism.applyClusterFilter(btn.dataset.tourCluster);
    });
  });

  regionInfo.querySelectorAll('[data-dest-no]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dest = tourism.objects.find((o) => Number(o.no) === Number(btn.dataset.destNo));
      if (dest) focusDestination(dest, { zoom: true, popup: true });
    });
  });
}

function renderGeologyOverview() {
  infoDot.hidden = false;
  const framework = geology.meta.kerangka_geologi || {};
  const strata = Array.isArray(framework.stratigrafi_utama) ? framework.stratigrafi_utama : [];
  const reg = geology.meta.regulasi_dan_isu || {};
  const priorityCount = [...geology.items.values()].filter((i) => i.prioritas_dokumen).length;
  const hydroCount = geology.objects.filter((o) => o.kategori === 'hidrogeologi').length;
  const mineralCount = geology.objects.filter((o) => o.kategori === 'potensi_mineral').length;
  const caveCount = geology.objects.filter((o) => o.kategori === 'fitur_karst_gua').length;
  const refs = Array.isArray(geology.meta.sumber_referensi) ? geology.meta.sumber_referensi : [];

  const filtered = geology.filteredObjects();
  const catPills = [
    { key: 'semua', label: `Semua (${geology.objects.length})`, color: null },
    ...Object.entries(GEOLOGY_OBJECT_CATEGORIES)
      .filter(([key]) => geology.objects.some((o) => o.kategori === key))
      .map(([key, c]) => ({
        key,
        label: `${c.label} (${geology.objects.filter((o) => o.kategori === key).length})`,
        color: c.color,
      })),
  ];

  regionInfo.innerHTML = `
    <div class="inspector-card">
      <div class="inspector-head">
        <div class="inspector-head-row">
          <span class="inspector-kicker is-geology">Ringkasan Geologi &amp; Tambang</span>
        </div>
        <h3>Zona Rembang / Karst Tuban</h3>
        <p class="inspector-sub">${escapeHTML(framework.zona_fisiografi || 'Pegunungan Kapur Utara')} &middot; ${escapeHTML(framework.cekungan || 'Cekungan Jawa Timur Utara')}</p>
      </div>

      <div class="kpi-grid-2">
        <div class="kpi-tile">
          <span class="kpi-tile-label">Prioritas Dokumen</span>
          <strong class="kpi-tile-value">${formatNumber(priorityCount)} kec.</strong>
          <span class="kpi-tile-sub">20/20 kecamatan dipetakan</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-tile-label">Hidrogeologi</span>
          <strong class="kpi-tile-value">${formatNumber(hydroCount)}</strong>
          <span class="kpi-tile-sub">Mata air, sungai, terjun, hangat</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-tile-label">Prospek Mineral</span>
          <strong class="kpi-tile-value">${formatNumber(mineralCount)}</strong>
          <span class="kpi-tile-sub">Kapur, kalsit, dolomit, kuarsa</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-tile-label">Fitur Karst &amp; Gua</span>
          <strong class="kpi-tile-value">${formatNumber(caveCount)}</strong>
          <span class="kpi-tile-sub">Endokarst &amp; eksokarst</span>
        </div>
      </div>

      ${framework.ringkasan ? `<p class="detail-text">${escapeHTML(framework.ringkasan)}</p>` : ''}

      <div class="sector-block">
        <div class="sector-block-title">
          <span>Filter Titik Geologi</span>
          <span style="font-weight:400;text-transform:none;letter-spacing:0">${filtered.length} titik</span>
        </div>
        <div class="filter-pills" role="group" aria-label="Filter kategori geologi">
          ${catPills
            .map(
              (p) => `
                <button type="button" class="filter-pill ${geologyCategoryFilter === p.key ? 'is-active' : ''}" data-geo-cat="${escapeHTML(p.key)}">
                  ${p.color ? `<span class="filter-pill-dot" style="background:${p.color}"></span>` : ''}
                  ${escapeHTML(p.label)}
                </button>`
            )
            .join('')}
        </div>
        ${geology.objectListHTML(filtered, true)}
      </div>

      ${
        strata.length
          ? `<div class="sector-block">
              <div class="sector-block-title">
                <span>Stratigrafi Utama (${strata.length})</span>
                <span style="font-weight:400;text-transform:none;letter-spacing:0">Tua → Muda</span>
              </div>
              <div class="strata-list">
                ${strata
                  .map(
                    (s) => `
                      <div class="strata-item">
                        <div class="strata-head">
                          <strong>${escapeHTML(s.formasi)}</strong>
                          <span>${escapeHTML(s.umur)}</span>
                        </div>
                        <small>${escapeHTML(s.litologi)}. <em>${escapeHTML(s.signifikansi)}</em></small>
                      </div>`
                  )
                  .join('')}
              </div>
              <small class="data-source">Sumber: ${escapeHTML(framework.sumber || 'Pringgoprawiro (1983); Badan Geologi ESDM')}.</small>
            </div>`
          : ''
      }

      ${
        reg.catatan_status_kbak
          ? `<div class="sector-block">
              <div class="sector-block-title"><span>Status KBAK &amp; Regulasi</span></div>
              <p class="detail-text">${escapeHTML(reg.catatan_status_kbak)}</p>
              ${
                Array.isArray(reg.isu_strategis) && reg.isu_strategis.length
                  ? `<ul class="compact-list">${reg.isu_strategis.map((i) => `<li>${escapeHTML(i)}</li>`).join('')}</ul>`
                  : ''
              }
            </div>`
          : ''
      }

      ${
        refs.length
          ? `<div class="sector-block">
              <div class="sector-block-title"><span>Referensi Primer (${refs.length})</span></div>
              <div class="strata-list">
                ${refs
                  .map(
                    (r) => `
                      <div class="strata-item">
                        <div class="strata-head">
                          <strong>${escapeHTML(r.id || 'REF')}</strong>
                          <span>${escapeHTML((r.tingkat_verifikasi || '').replace(/_/g, ' '))}</span>
                        </div>
                        <small>${escapeHTML(r.rujukan)} <em>(${escapeHTML(r.cakupan)})</em></small>
                      </div>`
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }
    </div>
  `;

  regionInfo.querySelectorAll('[data-geo-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      geology.applyCategoryFilter(btn.dataset.geoCat);
    });
  });

  regionInfo.querySelectorAll('[data-geo-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const obj = geology.objects.find((o) => o.id === btn.dataset.geoId);
      if (obj) focusGeologyObject(obj, { zoom: true, popup: true });
    });
  });
}

function renderIndustryOverview() {
  infoDot.hidden = false;
  const macro = industry.meta.indikator_makro || {};
  const years = industry.summaryYears();
  const y24 = years.find((s) => s.tahun === 2024) || years[0];
  const y23 = years.find((s) => s.tahun === 2023);
  const deltaPct =
    y24 && y23 && y23.jumlah_ikm > 0
      ? (((y24.jumlah_ikm - y23.jumlah_ikm) / y23.jumlah_ikm) * 100).toFixed(1)
      : null;

  const merekList = Array.isArray(macro.fasilitasi_merek_ikm)
    ? [...macro.fasilitasi_merek_ikm].sort((a, b) => a.tahun - b.tahun)
    : [];
  const maxMerek = Math.max(...merekList.map((m) => Number(m.kuota_ikm) || 0), 1);

  const filtered = industry.filteredObjects();
  const catPills = [
    { key: 'semua', label: `Semua (${industry.objects.length})`, color: null },
    ...Object.entries(INDUSTRY_OBJECT_CATEGORIES)
      .filter(([key]) => industry.objects.some((o) => o.kategori === key))
      .map(([key, c]) => ({
        key,
        label: `${c.label} (${industry.objects.filter((o) => o.kategori === key).length})`,
        color: c.color,
      })),
  ];

  const regulasi = industry.meta.regulasi_acuan;
  const karakteristik = Array.isArray(industry.meta.karakteristik_ikm)
    ? industry.meta.karakteristik_ikm
    : [];
  const programs = Array.isArray(industry.meta.program_pembinaan)
    ? industry.meta.program_pembinaan
    : [];

  regionInfo.innerHTML = `
    <div class="inspector-card">
      <div class="inspector-head">
        <div class="inspector-head-row">
          <span class="inspector-kicker is-industry">Ringkasan Sektor Industri</span>
        </div>
        <h3>Industri &amp; IKM Tuban</h3>
        <p class="inspector-sub">Data terverifikasi dari Perda No. 2/2023, RPJMD 2025–2029, LKjIP 2024 &amp; Disnakerin.</p>
      </div>

      <div class="kpi-grid-2">
        <div class="kpi-tile">
          <span class="kpi-tile-label">Total IKM ${y24 ? escapeHTML(y24.tahun) : ''}</span>
          <strong class="kpi-tile-value">${y24 ? formatNumber(y24.jumlah_ikm) : '-'}</strong>
          ${deltaPct != null ? `<span class="kpi-tile-sub ${Number(deltaPct) < 0 ? 'is-down' : 'is-up'}">${Number(deltaPct) > 0 ? '+' : ''}${deltaPct.replace('.', ',')}% vs ${y23.tahun}</span>` : ''}
        </div>
        <div class="kpi-tile">
          <span class="kpi-tile-label">Kontribusi PDRB</span>
          <strong class="kpi-tile-value">${macro.kontribusi_pdrb_persen != null ? `${Number(macro.kontribusi_pdrb_persen).toLocaleString('id-ID')}%` : '-'}</strong>
          <span class="kpi-tile-sub">Industri pengolahan</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-tile-label">Tumbuh 2024</span>
          <strong class="kpi-tile-value">${macro.pertumbuhan_pdrb_2024_persen != null ? `+${Number(macro.pertumbuhan_pdrb_2024_persen).toLocaleString('id-ID')}%` : '-'}</strong>
          <span class="kpi-tile-sub">Target RPJMD ${macro.target_pertumbuhan_rpjmd_persen != null ? `${Number(macro.target_pertumbuhan_rpjmd_persen).toLocaleString('id-ID')}%` : '-'}</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-tile-label">Objek Terdata</span>
          <strong class="kpi-tile-value">${formatNumber(industry.objects.length)}</strong>
          <span class="kpi-tile-sub">${formatNumber(industry.items.size)}/20 kecamatan</span>
        </div>
      </div>

      ${
        merekList.length
          ? `<div class="sector-block">
              <div class="sector-block-title"><span>Fasilitasi Merek IKM (Disnakerin)</span></div>
              <div class="mini-chart">
                ${merekList
                  .map(
                    (m) => `
                      <div class="mini-bar-row">
                        <span class="mini-bar-year">${escapeHTML(m.tahun)}</span>
                        <div class="mini-bar-track"><div class="mini-bar-fill" style="width:${Math.round((m.kuota_ikm / maxMerek) * 100)}%"></div></div>
                        <span class="mini-bar-val">${formatNumber(m.kuota_ikm)} IKM</span>
                      </div>`
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }

      <div class="sector-block">
        <div class="sector-block-title">
          <span>Filter Objek &amp; Sentra</span>
          <span style="font-weight:400;text-transform:none;letter-spacing:0">${filtered.length} titik</span>
        </div>
        <div class="filter-pills" role="group" aria-label="Filter kategori industri">
          ${catPills
            .map(
              (p) => `
                <button type="button" class="filter-pill ${industryCategoryFilter === p.key ? 'is-active' : ''}" data-ind-cat="${escapeHTML(p.key)}">
                  ${p.color ? `<span class="filter-pill-dot" style="background:${p.color}"></span>` : ''}
                  ${escapeHTML(p.label)}
                </button>`
            )
            .join('')}
        </div>
        ${industry.objectListHTML(filtered, true)}
      </div>

      ${
        programs.length
          ? `<div class="sector-block">
              <div class="sector-block-title"><span>Program Pembinaan Daerah</span></div>
              <div class="program-list">
                ${programs
                  .map(
                    (pr) => `
                      <div class="program-item">
                        <strong>${escapeHTML(pr.nama)}</strong>
                        <span>${escapeHTML(pr.instansi)}</span>
                        <small>${escapeHTML(pr.fokus)}</small>
                      </div>`
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }

      ${
        karakteristik.length
          ? `<div class="sector-block">
              <div class="sector-block-title"><span>Karakteristik IKM</span></div>
              <ul class="compact-list">
                ${karakteristik.map((k) => `<li>${escapeHTML(k)}</li>`).join('')}
              </ul>
            </div>`
          : ''
      }

      ${
        regulasi
          ? `<div class="sector-block">
              <div class="sector-block-title"><span>Regulasi Acuan</span></div>
              <p class="detail-text">${escapeHTML(regulasi.judul)}</p>
              <small class="data-source">${escapeHTML(regulasi.lembaran_daerah)} (ditetapkan ${escapeHTML(regulasi.ditetapkan)}).</small>
            </div>`
          : ''
      }
    </div>
  `;

  regionInfo.querySelectorAll('[data-ind-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      industry.applyCategoryFilter(btn.dataset.indCat);
    });
  });

  regionInfo.querySelectorAll('[data-ind-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const obj = industry.objects.find((o) => o.id === btn.dataset.indId);
      if (obj) focusIndustryObject(obj, { zoom: true, popup: true });
    });
  });
}

function renderEmptyState() {
  if (agriculture.active && agriculture.loaded) {
    renderAgricultureOverview();
    return;
  }

  if (fishery.active && fishery.loaded) {
    renderFisheryOverview();
    return;
  }

  if (geology.active && geology.loaded) {
    renderGeologyOverview();
    return;
  }

  if (industry.active && industry.loaded) {
    renderIndustryOverview();
    return;
  }

  if (tourism.active && tourism.loaded) {
    renderTourismOverview();
    return;
  }

  infoDot.hidden = true;
  regionInfo.innerHTML = `
    <div class="empty-state">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 21s-7-5.6-7-11a7 7 0 1 1 14 0c0 5.4-7 11-7 11Z" />
        <circle cx="12" cy="10" r="2.5" />
      </svg>
      <p>Belum ada fitur dipilih</p>
      <small>Klik poligon kecamatan atau titik destinasi pada peta, atau gunakan kolom pencarian di atas.</small>
    </div>
  `;
}

function renderDistrictInspector() {
  if (!selectedLayer) {
    renderEmptyState();
    return;
  }

  infoDot.hidden = false;
  const properties = selectedLayer.feature.properties || {};
  const name = getDistrictName(selectedLayer.feature);
  const sector = getActiveSector();

  regionInfo.innerHTML = `
    <div class="inspector-card">
      <div class="inspector-head">
        <div class="inspector-head-row">
          <span class="inspector-kicker">Kecamatan</span>
          <button type="button" class="inspector-clear" id="inspector-clear-btn">${getActiveSector() ? 'Kembali ke ringkasan' : 'Hapus pilihan'}</button>
        </div>
        <h3>${escapeHTML(name)}</h3>
        <p class="inspector-sub">Kab. ${escapeHTML(properties.kab_kota)}, ${escapeHTML(properties.provinsi)}</p>
      </div>

      <div class="kv-table">
        <div class="kv-row">
          <span>Kode Wilayah</span>
          <strong class="kv-mono">${escapeHTML(properties.kode_kec)}</strong>
        </div>
        <div class="kv-row">
          <span>Kabupaten/Kota</span>
          <strong>${escapeHTML(properties.kab_kota)}</strong>
        </div>
      </div>

      ${sector ? sector.detailHTML(name, 'sidebar') : ''}
    </div>
  `;

  document.getElementById('inspector-clear-btn')?.addEventListener('click', clearSelection);

  regionInfo.querySelectorAll('[data-dest-no]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const no = Number(btn.dataset.destNo);
      const dest = tourism.objects.find((o) => Number(o.no) === no);
      if (dest) focusDestination(dest, { zoom: true, popup: true });
    });
  });

  regionInfo.querySelectorAll('[data-fish-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.fishId;
      const obj = fishery.coastalObjects.find((o) => o.id === id);
      if (obj) focusFisheryObject(obj, { zoom: true, popup: true });
    });
  });

  regionInfo.querySelectorAll('[data-geo-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.geoId;
      const obj = geology.objects.find((o) => o.id === id);
      if (obj) focusGeologyObject(obj, { zoom: true, popup: true });
    });
  });

  regionInfo.querySelectorAll('[data-ind-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.indId;
      const obj = industry.objects.find((o) => o.id === id);
      if (obj) focusIndustryObject(obj, { zoom: true, popup: true });
    });
  });
}

function renderFisheryObjectInspector(o) {
  infoDot.hidden = false;
  const cat = FISHERY_COASTAL_CATEGORIES[o.kategori] || { color: '#0369a1', label: 'Pesisir' };
  const hasCoords = fishery.hasCoordinates(o);
  const coordsStr = hasCoords ? `${Number(o.lat).toFixed(6)}, ${Number(o.lng).toFixed(6)}` : '-';
  const gmapsUrl = hasCoords
    ? `https://www.google.com/maps?q=${encodeURIComponent(`${o.lat},${o.lng}`)}`
    : null;

  regionInfo.innerHTML = `
    <div class="inspector-card">
      <div class="inspector-head">
        <div class="inspector-head-row">
          <span class="inspector-kicker is-fishery">${escapeHTML(cat.label)}</span>
          <button type="button" class="inspector-clear" id="inspector-fish-back-btn">Kembali ke kec.</button>
        </div>
        <h3>${escapeHTML(o.nama)}</h3>
        <p class="inspector-sub">${escapeHTML(o.desa_kelurahan ?? '-')}, Kec. ${escapeHTML(o.kecamatan)}</p>
      </div>

      <div class="kv-table">
        <div class="kv-row">
          <span>Kategori</span>
          <strong>${escapeHTML(cat.label)}</strong>
        </div>
        <div class="kv-row">
          <span>Koordinat</span>
          <strong class="kv-mono">${coordsStr}</strong>
        </div>
      </div>

      ${o.keterangan ? `<p class="detail-text">${escapeHTML(o.keterangan)}</p>` : ''}

      ${
        hasCoords
          ? `<div class="action-row">
              <button type="button" class="btn-secondary" id="copy-fish-coords-btn">Salin koordinat</button>
              <a class="btn-secondary" href="${gmapsUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">Buka di Maps</a>
            </div>`
          : ''
      }

      ${o.sumber ? `<small class="data-source"><strong>Sumber data:</strong> ${escapeHTML(o.sumber)}</small>` : ''}
      ${o.koordinat_sumber ? `<small class="data-source"><strong>Sumber koordinat:</strong> ${escapeHTML(o.koordinat_sumber)}</small>` : ''}
    </div>
  `;

  document.getElementById('inspector-fish-back-btn')?.addEventListener('click', () => {
    selectedFisheryObject = null;
    selectDistrict(o.kecamatan, { zoom: false, popup: false, openInfo: true });
  });

  const copyBtn = document.getElementById('copy-fish-coords-btn');
  copyBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(coordsStr);
      copyBtn.textContent = 'Tersalin';
      setTimeout(() => { copyBtn.textContent = 'Salin koordinat'; }, 1500);
    } catch {
      copyBtn.textContent = coordsStr;
    }
  });
}

function renderGeologyObjectInspector(o) {
  infoDot.hidden = false;
  const cat = GEOLOGY_OBJECT_CATEGORIES[o.kategori] || { color: '#7c4a1e', label: 'Geologi' };
  const statusLabel = GEOLOGY_STATUS_LABELS[o.status_pemanfaatan];
  const hasCoords = geology.hasCoordinates(o);
  const coordsStr = hasCoords ? `${Number(o.lat).toFixed(6)}, ${Number(o.lng).toFixed(6)}` : '-';
  const gmapsUrl = hasCoords
    ? `https://www.google.com/maps?q=${encodeURIComponent(`${o.lat},${o.lng}`)}`
    : null;

  regionInfo.innerHTML = `
    <div class="inspector-card">
      <div class="inspector-head">
        <div class="inspector-head-row">
          <span class="inspector-kicker is-geology">${escapeHTML(cat.label)}</span>
          <button type="button" class="inspector-clear" id="inspector-geo-back-btn">Kembali ke kec.</button>
        </div>
        <h3>${escapeHTML(o.nama)}</h3>
        <p class="inspector-sub">${escapeHTML(o.desa_kelurahan ?? '-')}, Kec. ${escapeHTML(o.kecamatan)}</p>
      </div>

      ${
        o.debit_l_detik
          ? `<div class="metric-highlight">
              <span class="metric-label">Debit Tercatat (Literatur)</span>
              <span class="metric-value" style="font-size:17px">${escapeHTML(o.debit_l_detik)}</span>
            </div>`
          : ''
      }

      <div class="kv-table">
        <div class="kv-row">
          <span>Fitur / Komoditas</span>
          <strong>${escapeHTML(o.komoditas_fitur ?? '-')}</strong>
        </div>
        ${
          GEOLOGY_SUBTYPE_LABELS[o.subtipe]
            ? `<div class="kv-row">
                <span>Subtipe</span>
                <strong>${escapeHTML(GEOLOGY_SUBTYPE_LABELS[o.subtipe])}</strong>
              </div>`
            : ''
        }
        <div class="kv-row">
          <span>Formasi</span>
          <strong>${escapeHTML(o.formasi ?? '-')}</strong>
        </div>
        ${
          statusLabel
            ? `<div class="kv-row">
                <span>Status Pemanfaatan</span>
                <strong>${escapeHTML(statusLabel)}</strong>
              </div>`
            : ''
        }
        ${
          COORD_PRECISION_LABELS[o.presisi_koordinat]
            ? `<div class="kv-row">
                <span>Presisi Koordinat</span>
                <strong>${escapeHTML(COORD_PRECISION_LABELS[o.presisi_koordinat])}</strong>
              </div>`
            : ''
        }
        <div class="kv-row">
          <span>Koordinat</span>
          <strong class="kv-mono">${coordsStr}</strong>
        </div>
      </div>

      ${o.keterangan ? `<p class="detail-text">${escapeHTML(o.keterangan)}</p>` : ''}

      ${
        hasCoords
          ? `<div class="action-row">
              <button type="button" class="btn-secondary" id="copy-geo-coords-btn">Salin koordinat</button>
              <a class="btn-secondary" href="${gmapsUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">Buka di Maps</a>
            </div>`
          : ''
      }

      ${o.sumber ? `<small class="data-source"><strong>Sumber data:</strong> ${escapeHTML(o.sumber)}</small>` : ''}
      ${o.koordinat_sumber ? `<small class="data-source"><strong>Sumber koordinat:</strong> ${escapeHTML(o.koordinat_sumber)}</small>` : ''}
    </div>
  `;

  document.getElementById('inspector-geo-back-btn')?.addEventListener('click', () => {
    selectedGeologyObject = null;
    selectDistrict(o.kecamatan, { zoom: false, popup: false, openInfo: true });
  });

  const copyBtn = document.getElementById('copy-geo-coords-btn');
  copyBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(coordsStr);
      copyBtn.textContent = 'Tersalin';
      setTimeout(() => { copyBtn.textContent = 'Salin koordinat'; }, 1500);
    } catch {
      copyBtn.textContent = coordsStr;
    }
  });
}

function renderIndustryObjectInspector(o) {
  infoDot.hidden = false;
  const cat = INDUSTRY_OBJECT_CATEGORIES[o.kategori] || { color: '#c2410c', label: 'Industri' };
  const hasCoords = industry.hasCoordinates(o);
  const coordsStr = hasCoords ? `${Number(o.lat).toFixed(6)}, ${Number(o.lng).toFixed(6)}` : '-';
  const gmapsUrl = hasCoords
    ? `https://www.google.com/maps?q=${encodeURIComponent(`${o.lat},${o.lng}`)}`
    : null;

  regionInfo.innerHTML = `
    <div class="inspector-card">
      <div class="inspector-head">
        <div class="inspector-head-row">
          <span class="inspector-kicker is-industry">${escapeHTML(cat.label)}</span>
          <button type="button" class="inspector-clear" id="inspector-ind-back-btn">Kembali ke kec.</button>
        </div>
        <h3>${escapeHTML(o.nama)}</h3>
        <p class="inspector-sub">${escapeHTML(o.desa_kelurahan ?? '-')}, Kec. ${escapeHTML(o.kecamatan)}</p>
      </div>

      <div class="kv-table">
        <div class="kv-row">
          <span>Subsektor</span>
          <strong>${escapeHTML(o.subsektor ?? '-')}</strong>
        </div>
        ${
          o.kapasitas_skala
            ? `<div class="kv-row">
                <span>Skala / Kapasitas</span>
                <strong>${escapeHTML(o.kapasitas_skala)}</strong>
              </div>`
            : ''
        }
        ${
          o.status
            ? `<div class="kv-row">
                <span>Status</span>
                <strong>${escapeHTML(o.status)}</strong>
              </div>`
            : ''
        }
        ${
          COORD_PRECISION_LABELS[o.presisi_koordinat]
            ? `<div class="kv-row">
                <span>Presisi Koordinat</span>
                <strong>${escapeHTML(COORD_PRECISION_LABELS[o.presisi_koordinat])}</strong>
              </div>`
            : ''
        }
        <div class="kv-row">
          <span>Koordinat</span>
          <strong class="kv-mono">${coordsStr}</strong>
        </div>
      </div>

      ${
        hasCoords
          ? `<div class="action-row">
              <button type="button" class="btn-secondary" id="copy-ind-coords-btn">Salin koordinat</button>
              <a class="btn-secondary" href="${gmapsUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">Buka di Maps</a>
            </div>`
          : ''
      }

      ${o.sumber ? `<small class="data-source"><strong>Sumber data:</strong> ${escapeHTML(o.sumber)}</small>` : ''}
      ${o.koordinat_sumber ? `<small class="data-source"><strong>Sumber koordinat:</strong> ${escapeHTML(o.koordinat_sumber)}</small>` : ''}
    </div>
  `;

  document.getElementById('inspector-ind-back-btn')?.addEventListener('click', () => {
    selectedIndustryObject = null;
    selectDistrict(o.kecamatan, { zoom: false, popup: false, openInfo: true });
  });

  const copyBtn = document.getElementById('copy-ind-coords-btn');
  copyBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(coordsStr);
      copyBtn.textContent = 'Tersalin';
      setTimeout(() => { copyBtn.textContent = 'Salin koordinat'; }, 1500);
    } catch {
      copyBtn.textContent = coordsStr;
    }
  });
}

function renderDestinationInspector(o) {
  infoDot.hidden = false;
  const hasCoords = tourism.hasCoordinates(o);
  const coordsStr = hasCoords ? `${Number(o.lat).toFixed(6)}, ${Number(o.lng).toFixed(6)}` : '-';
  const gmapsUrl = hasCoords
    ? `https://www.google.com/maps?q=${encodeURIComponent(`${o.lat},${o.lng}`)}`
    : null;

  regionInfo.innerHTML = `
    <div class="inspector-card">
      <div class="inspector-head">
        <div class="inspector-head-row">
          <span class="inspector-kicker is-tourism">Destinasi Wisata</span>
          <button type="button" class="inspector-clear" id="inspector-back-btn">Kembali ke kec.</button>
        </div>
        <h3>${escapeHTML(o.nama)}</h3>
        <p class="inspector-sub">${escapeHTML(o.desa_kelurahan ?? '-')}, Kec. ${escapeHTML(o.kecamatan)}</p>
      </div>

      ${
        tourism.hasVisits(o)
          ? metricBlockHTML('Pengunjung Tahun 2024', o.pengunjung_2024, 'orang', 0, '#6d28d9')
          : ''
      }

      <div class="kv-table">
        <div class="kv-row">
          <span>Jenis Wisata</span>
          <strong>${escapeHTML(o.jenis ?? '-')}</strong>
        </div>
        <div class="kv-row">
          <span>Klaster</span>
          <strong>${escapeHTML(TOURISM_CLUSTERS[tourismClusterOf(o)]?.label ?? '-')}</strong>
        </div>
        <div class="kv-row">
          <span>Pengelola</span>
          <strong>${escapeHTML(o.status_pengelola ?? 'Belum terdata')}</strong>
        </div>
        ${
          COORD_PRECISION_LABELS[o.presisi_koordinat]
            ? `<div class="kv-row">
                <span>Presisi Koordinat</span>
                <strong>${escapeHTML(COORD_PRECISION_LABELS[o.presisi_koordinat])}</strong>
              </div>`
            : ''
        }
        <div class="kv-row">
          <span>Koordinat</span>
          <strong class="kv-mono">${coordsStr}</strong>
        </div>
      </div>

      ${
        hasCoords
          ? `<div class="action-row">
              <button type="button" class="btn-secondary" id="copy-coords-btn">Salin koordinat</button>
              <a class="btn-secondary" href="${gmapsUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">Buka di Maps</a>
            </div>`
          : ''
      }

      ${o.catatan_batas ? `<p class="detail-text"><strong>Catatan batas:</strong> ${escapeHTML(o.catatan_batas)}</p>` : ''}
      ${o.koordinat_sumber ? `<small class="data-source"><strong>Sumber koordinat:</strong> ${escapeHTML(o.koordinat_sumber)}</small>` : ''}
    </div>
  `;

  document.getElementById('inspector-back-btn')?.addEventListener('click', () => {
    selectedDestination = null;
    selectDistrict(o.kecamatan, { zoom: false, popup: false, openInfo: true });
  });

  const copyBtn = document.getElementById('copy-coords-btn');
  copyBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(coordsStr);
      copyBtn.textContent = 'Tersalin';
      setTimeout(() => { copyBtn.textContent = 'Salin koordinat'; }, 1500);
    } catch {
      copyBtn.textContent = coordsStr;
    }
  });
}

// ========================================
// LAYER ADMINISTRASI
// ========================================

const administrationLayer = L.geoJSON(null, {
  style: baseStyle,
  smoothFactor: isLiteMode ? 2.2 : 1.0,

  onEachFeature: (feature, layer) => {
    const name = getDistrictName(feature);

    layer.bindPopup(() => buildDistrictPopup(layer), {
      autoPanPadding: [30, 30],
      maxHeight: 340,
    });

    // Tooltip hover ringkas (dimatikan pada mode ringan agar minim DOM churn)
    layer.on('mouseover', (e) => {
      if (layer !== selectedLayer) layer.setStyle(hoverStyle());

      if (isLiteMode) return;

      const sector = getActiveSector();
      const sub = sector ? `<span class="district-tooltip-val">${escapeHTML(sector.tooltipValue(name))}</span>` : '';

      if (!layer.isPopupOpen() && !labelsVisible) {
        const content = `${escapeHTML(name)}${sub}`;
        if (layer.getTooltip()) {
          layer.setTooltipContent(content).openTooltip(e.latlng);
        } else {
          layer.bindTooltip(content, {
            sticky: true,
            direction: 'top',
            offset: [0, -8],
            className: 'district-tooltip',
          }).openTooltip(e.latlng);
        }
      }
    });

    layer.on('mouseout', () => {
      if (layer !== selectedLayer) administrationLayer.resetStyle(layer);
      if (!labelsVisible) layer.closeTooltip();
    });

    layer.on('click', () => {
      selectDistrict(name, { zoom: false, popup: false, openInfo: true });
    });

    // Permanent label layer terpisah agar toggle selalu bersih & tidak bentrok hover
    const labelPoint = layer.getBounds().getCenter();
    L.tooltip({
      permanent: true,
      direction: 'center',
      className: 'district-permanent-label',
      interactive: false,
    })
      .setLatLng(labelPoint)
      .setContent(escapeHTML(name))
      .addTo(districtLabelLayer);
  },
}).addTo(map);

// ========================================
// SELEKSI KECAMATAN & DESTINASI
// ========================================

function findDistrictLayer(query) {
  const target = normalizeName(query);
  if (!target) return null;

  const layers = administrationLayer.getLayers();
  const nameOf = (layer) => normalizeName(getDistrictName(layer.feature));

  return (
    layers.find((layer) => nameOf(layer) === target) ||
    layers.find((layer) => nameOf(layer).startsWith(target)) ||
    layers.find((layer) => nameOf(layer).includes(target)) ||
    null
  );
}

function selectDistrict(name, { zoom = true, popup = true, openInfo = false } = {}) {
  const layer = findDistrictLayer(name);
  if (!layer) {
    showMessage(`<p>Kecamatan "${escapeHTML(name)}" tidak ditemukan.</p>`);
    return;
  }

  selectedDestination = null;
  selectedIndustryObject = null;
  selectedGeologyObject = null;
  selectedFisheryObject = null;
  const previous = selectedLayer;
  selectedLayer = layer;

  if (previous && previous !== layer) applyLayerStyle(previous);
  applyLayerStyle(layer);

  if (zoom) {
    map.fitBounds(layer.getBounds(), { padding: [45, 45], maxZoom: 14, animate: !isLiteMode });
  }

  if (popup) layer.openPopup();

  searchInput.value = getDistrictName(layer.feature);
  searchClear.hidden = false;
  renderDistrictInspector();

  if (openInfo) {
    setActiveTab('info');
    if (isMobileView() && !zoom) {
      // Biarkan popup peta tampil di mobile tanpa menutupi layar
    }
  }
}

function focusDestination(o, { zoom = true, popup = true } = {}) {
  if (!tourism.active && tourism.loaded) {
    setActiveSector('tourism');
  }

  if (!tourismPointsVisible) {
    tourismPointsVisible = true;
    toggleTourismPointsInput.checked = true;
  }

  if (tourismClusterFilter !== 'semua' && tourismClusterFilter !== tourismClusterOf(o)) {
    tourismClusterFilter = 'semua';
    tourism.markers?.remove();
    tourism.buildMarkers();
  }
  tourism.syncPointsVisibility();

  selectedDestination = o;
  selectedIndustryObject = null;
  selectedGeologyObject = null;
  selectedFisheryObject = null;

  // Tandai kecamatan tempat destinasi berada
  const distLayer = findDistrictLayer(o.kecamatan);
  if (distLayer) {
    const previous = selectedLayer;
    selectedLayer = distLayer;
    if (previous && previous !== distLayer) applyLayerStyle(previous);
    applyLayerStyle(distLayer);
  }

  if (tourism.hasCoordinates(o)) {
    const latlng = [Number(o.lat), Number(o.lng)];
    if (zoom) {
      map.setView(latlng, Math.max(map.getZoom(), 14), { animate: !isLiteMode });
    }
    const marker = tourismMarkerMap.get(o.no);
    if (marker && popup) {
      marker.openPopup();
    }
  }

  searchInput.value = o.nama;
  searchClear.hidden = false;
  renderDestinationInspector(o);
  setActiveTab('info');
}

function focusFisheryObject(o, { zoom = true, popup = true } = {}) {
  if (!fishery.active && fishery.loaded) {
    setActiveSector('fishery');
  }

  if (!fisheryPointsVisible) {
    fisheryPointsVisible = true;
    if (toggleFisheryPointsInput) toggleFisheryPointsInput.checked = true;
  }
  fishery.syncPointsVisibility();

  selectedFisheryObject = o;
  selectedGeologyObject = null;
  selectedIndustryObject = null;
  selectedDestination = null;

  const distLayer = findDistrictLayer(o.kecamatan);
  if (distLayer) {
    const previous = selectedLayer;
    selectedLayer = distLayer;
    if (previous && previous !== distLayer) applyLayerStyle(previous);
    applyLayerStyle(distLayer);
  }

  if (fishery.hasCoordinates(o)) {
    const latlng = [Number(o.lat), Number(o.lng)];
    if (zoom) {
      map.setView(latlng, Math.max(map.getZoom(), 13), { animate: !isLiteMode });
    }
    const marker = fisheryMarkerMap.get(o.id);
    if (marker && popup) {
      marker.openPopup();
    }
  }

  searchInput.value = o.nama;
  searchClear.hidden = false;
  renderFisheryObjectInspector(o);
  setActiveTab('info');
}

function focusGeologyObject(o, { zoom = true, popup = true } = {}) {
  if (!geology.active && geology.loaded) {
    setActiveSector('geology');
  }

  if (!geologyPointsVisible) {
    geologyPointsVisible = true;
    if (toggleGeologyPointsInput) toggleGeologyPointsInput.checked = true;
  }

  if (geologyCategoryFilter !== 'semua' && geologyCategoryFilter !== o.kategori) {
    geologyCategoryFilter = 'semua';
    geology.markers?.remove();
    geology.buildMarkers();
  }
  geology.syncPointsVisibility();

  selectedGeologyObject = o;
  selectedIndustryObject = null;
  selectedDestination = null;

  const distLayer = findDistrictLayer(o.kecamatan);
  if (distLayer) {
    const previous = selectedLayer;
    selectedLayer = distLayer;
    if (previous && previous !== distLayer) applyLayerStyle(previous);
    applyLayerStyle(distLayer);
  }

  if (geology.hasCoordinates(o)) {
    const latlng = [Number(o.lat), Number(o.lng)];
    if (zoom) {
      map.setView(latlng, Math.max(map.getZoom(), 13), { animate: !isLiteMode });
    }
    const marker = geologyMarkerMap.get(o.id);
    if (marker && popup) {
      marker.openPopup();
    }
  }

  searchInput.value = o.nama;
  searchClear.hidden = false;
  renderGeologyObjectInspector(o);
  setActiveTab('info');
}

function focusIndustryObject(o, { zoom = true, popup = true } = {}) {
  if (!industry.active && industry.loaded) {
    setActiveSector('industry');
  }

  if (!industryPointsVisible) {
    industryPointsVisible = true;
    if (toggleIndustryPointsInput) toggleIndustryPointsInput.checked = true;
  }

  // Pastikan filter kategori tidak menyembunyikan objek yang sedang dipilih
  if (industryCategoryFilter !== 'semua' && industryCategoryFilter !== o.kategori) {
    industryCategoryFilter = 'semua';
    industry.markers?.remove();
    industry.buildMarkers();
  }
  industry.syncPointsVisibility();

  selectedIndustryObject = o;
  selectedDestination = null;
  selectedGeologyObject = null;

  const distLayer = findDistrictLayer(o.kecamatan);
  if (distLayer) {
    const previous = selectedLayer;
    selectedLayer = distLayer;
    if (previous && previous !== distLayer) applyLayerStyle(previous);
    applyLayerStyle(distLayer);
  }

  if (industry.hasCoordinates(o)) {
    const latlng = [Number(o.lat), Number(o.lng)];
    if (zoom) {
      map.setView(latlng, Math.max(map.getZoom(), 13), { animate: !isLiteMode });
    }
    const marker = industryMarkerMap.get(o.id);
    if (marker && popup) {
      marker.openPopup();
    }
  }

  searchInput.value = o.nama;
  searchClear.hidden = false;
  renderIndustryObjectInspector(o);
  setActiveTab('info');
}

function clearSelection() {
  const previous = selectedLayer;
  selectedLayer = null;
  selectedDestination = null;
  selectedIndustryObject = null;
  selectedGeologyObject = null;
  selectedFisheryObject = null;

  if (previous) applyLayerStyle(previous);

  map.closePopup();
  searchInput.value = '';
  searchClear.hidden = true;
  renderEmptyState();
}

function fitAllDistricts() {
  if (fullBounds) {
    map.fitBounds(fullBounds, { padding: FIT_PADDING, animate: !isLiteMode });
  } else {
    map.setView(TUBAN_CENTER, INITIAL_ZOOM, { animate: !isLiteMode });
  }
}

// ========================================
// PENGATURAN LAYER AKTIF & LEGENDA PETA
// ========================================

function updateFloatingLegend(sector) {
  if (!sector) {
    mapLegend.hidden = true;
    return;
  }

  legendTitle.textContent = sector.legend.title;
  legendDescription.textContent = sector.legend.description;
  legendItems.innerHTML = sector.legendHTML();
  legendNote.textContent = sector.legend.note;
  mapLegend.hidden = false;
  mapLegend.classList.remove('is-collapsed');
  legendToggle.setAttribute('aria-expanded', 'true');
}

function setActiveSector(activeKey) {
  Object.entries(sectors).forEach(([key, sector]) => {
    const shouldBeActive = key === activeKey;

    if (sector.active !== shouldBeActive) {
      sector.active = shouldBeActive;
      sector.onToggle?.(shouldBeActive);
    }

    if (sector.checkbox) {
      sector.checkbox.checked = shouldBeActive;
      sector.checkbox.closest('.layer-item')?.classList.toggle('is-active', shouldBeActive);
    }
  });

  const activeSector = getActiveSector();
  if (statActiveLayer) {
    statActiveLayer.textContent = activeSector ? activeSector.shortLabel : 'Admin';
  }

  updateFloatingLegend(activeSector);
  refreshStyles();

  if (selectedDestination && activeKey === 'tourism') {
    renderDestinationInspector(selectedDestination);
  } else if (selectedFisheryObject && activeKey === 'fishery') {
    renderFisheryObjectInspector(selectedFisheryObject);
  } else if (selectedGeologyObject && activeKey === 'geology') {
    renderGeologyObjectInspector(selectedGeologyObject);
  } else if (selectedIndustryObject && activeKey === 'industry') {
    renderIndustryObjectInspector(selectedIndustryObject);
  } else if (selectedLayer) {
    renderDistrictInspector();
  } else if (activeKey === 'agriculture' && agriculture.loaded) {
    renderAgricultureOverview();
    setActiveTab('info');
  } else if (activeKey === 'fishery' && fishery.loaded) {
    renderFisheryOverview();
    setActiveTab('info');
  } else if (activeKey === 'geology' && geology.loaded) {
    renderGeologyOverview();
    setActiveTab('info');
  } else if (activeKey === 'industry' && industry.loaded) {
    renderIndustryOverview();
    setActiveTab('info');
  } else if (activeKey === 'tourism' && tourism.loaded) {
    renderTourismOverview();
    setActiveTab('info');
  } else {
    renderEmptyState();
  }

  if (selectedLayer?.isPopupOpen()) {
    selectedLayer.setPopupContent(buildDistrictPopup(selectedLayer));
  }
}

Object.entries(sectors).forEach(([key, sector]) => {
  sector.checkbox?.addEventListener('change', (event) => {
    const wantActive = event.target.checked;

    if (wantActive && !sector.loaded) {
      event.target.checked = false;
      showMessage(`
        <p>Data ${escapeHTML(sector.name)} tidak tersedia.</p>
        <small>Periksa file ${escapeHTML(sector.url.replace(BASE, 'public/'))}.</small>
      `);
      return;
    }

    setActiveSector(wantActive ? key : null);
  });
});

function disableSector(sector, reason) {
  if (!sector.checkbox) return;
  sector.checkbox.disabled = true;
  const item = sector.checkbox.closest('.layer-item');
  item?.classList.add('is-disabled');
  item?.setAttribute('title', reason);
}

// ========================================
// PENCARIAN TERPADU (KECAMATAN + DESTINASI)
// ========================================

function closeSearchDropdown() {
  searchResults.hidden = true;
  searchActiveIndex = -1;
}

function renderSearchDropdown(query) {
  const q = normalizeName(query);
  if (!q) {
    closeSearchDropdown();
    return;
  }

  const matchedDistricts = districtNames
    .filter((name) => normalizeName(name).includes(q))
    .slice(0, 6)
    .map((name) => ({ type: 'district', label: name, sub: 'Kecamatan · Kab. Tuban', data: name }));

  const matchedDest = tourism.loaded
    ? tourism.objects
        .filter(
          (o) =>
            normalizeName(o.nama).includes(q) ||
            normalizeName(o.desa_kelurahan).includes(q)
        )
        .slice(0, 6)
        .map((o) => ({
          type: 'destination',
          label: o.nama,
          sub: `${o.desa_kelurahan ?? '-'}, Kec. ${o.kecamatan}`,
          tag: o.jenis || 'Wisata',
          data: o,
        }))
    : [];

  const matchedIndustry = industry.loaded
    ? industry.objects
        .filter(
          (o) =>
            normalizeName(o.nama).includes(q) ||
            normalizeName(o.subsektor).includes(q) ||
            normalizeName(o.desa_kelurahan).includes(q)
        )
        .slice(0, 6)
        .map((o) => ({
          type: 'industry',
          label: o.nama,
          sub: `${o.desa_kelurahan ?? '-'}, Kec. ${o.kecamatan}`,
          tag: INDUSTRY_OBJECT_CATEGORIES[o.kategori]?.label || 'Industri',
          data: o,
        }))
    : [];

  const matchedGeology = geology.loaded
    ? geology.objects
        .filter(
          (o) =>
            normalizeName(o.nama).includes(q) ||
            normalizeName(o.komoditas_fitur).includes(q) ||
            normalizeName(o.formasi).includes(q) ||
            normalizeName(o.desa_kelurahan).includes(q)
        )
        .slice(0, 6)
        .map((o) => ({
          type: 'geology',
          label: o.nama,
          sub: `${o.desa_kelurahan ?? '-'}, Kec. ${o.kecamatan}`,
          tag: GEOLOGY_OBJECT_CATEGORIES[o.kategori]?.label || 'Geologi',
          data: o,
        }))
    : [];

  const matchedFishery = fishery.loaded
    ? fishery.coastalObjects
        .filter(
          (o) =>
            normalizeName(o.nama).includes(q) ||
            normalizeName(o.desa_kelurahan).includes(q)
        )
        .slice(0, 5)
        .map((o) => ({
          type: 'fishery',
          label: o.nama,
          sub: `${o.desa_kelurahan ?? '-'}, Kec. ${o.kecamatan}`,
          tag: FISHERY_COASTAL_CATEGORIES[o.kategori]?.label || 'Pesisir',
          data: o,
        }))
    : [];

  currentSearchItems = [...matchedDistricts, ...matchedFishery, ...matchedGeology, ...matchedIndustry, ...matchedDest];
  searchActiveIndex = -1;

  if (currentSearchItems.length === 0) {
    searchResults.innerHTML = `<div class="search-empty">Tidak ditemukan hasil untuk "${escapeHTML(query)}".</div>`;
    searchResults.hidden = false;
    return;
  }

  let html = '';
  let idx = 0;

  if (matchedDistricts.length > 0) {
    html += `<div class="search-group-label">Kecamatan</div>`;
    matchedDistricts.forEach((item) => {
      html += `
        <button type="button" class="search-option" role="option" data-search-idx="${idx++}">
          <span class="search-option-main">
            <span class="search-option-title">${escapeHTML(item.label)}</span>
            <span class="search-option-sub">${escapeHTML(item.sub)}</span>
          </span>
          <span class="search-option-tag">Kecamatan</span>
        </button>`;
    });
  }

  if (matchedFishery.length > 0) {
    html += `<div class="search-group-label">Perikanan Tangkap &amp; Pesisir</div>`;
    matchedFishery.forEach((item) => {
      html += `
        <button type="button" class="search-option" role="option" data-search-idx="${idx++}">
          <span class="search-option-main">
            <span class="search-option-title">${escapeHTML(item.label)}</span>
            <span class="search-option-sub">${escapeHTML(item.sub)}</span>
          </span>
          <span class="search-option-tag tag-fishery">${escapeHTML(item.tag)}</span>
        </button>`;
    });
  }

  if (matchedGeology.length > 0) {
    html += `<div class="search-group-label">Geologi, Mineral &amp; Mata Air</div>`;
    matchedGeology.forEach((item) => {
      html += `
        <button type="button" class="search-option" role="option" data-search-idx="${idx++}">
          <span class="search-option-main">
            <span class="search-option-title">${escapeHTML(item.label)}</span>
            <span class="search-option-sub">${escapeHTML(item.sub)}</span>
          </span>
          <span class="search-option-tag tag-geology">${escapeHTML(item.tag)}</span>
        </button>`;
    });
  }

  if (matchedIndustry.length > 0) {
    html += `<div class="search-group-label">Industri &amp; Sentra IKM</div>`;
    matchedIndustry.forEach((item) => {
      html += `
        <button type="button" class="search-option" role="option" data-search-idx="${idx++}">
          <span class="search-option-main">
            <span class="search-option-title">${escapeHTML(item.label)}</span>
            <span class="search-option-sub">${escapeHTML(item.sub)}</span>
          </span>
          <span class="search-option-tag tag-industry">${escapeHTML(item.tag)}</span>
        </button>`;
    });
  }

  if (matchedDest.length > 0) {
    html += `<div class="search-group-label">Destinasi Wisata</div>`;
    matchedDest.forEach((item) => {
      html += `
        <button type="button" class="search-option" role="option" data-search-idx="${idx++}">
          <span class="search-option-main">
            <span class="search-option-title">${escapeHTML(item.label)}</span>
            <span class="search-option-sub">${escapeHTML(item.sub)}</span>
          </span>
          <span class="search-option-tag tag-tourism">${escapeHTML(item.tag)}</span>
        </button>`;
    });
  }

  searchResults.innerHTML = html;
  searchResults.hidden = false;

  searchResults.querySelectorAll('.search-option').forEach((btn) => {
    btn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      pickSearchItem(currentSearchItems[Number(btn.dataset.searchIdx)]);
    });
  });
}

function pickSearchItem(item) {
  if (!item) return;
  closeSearchDropdown();

  if (item.type === 'district') {
    selectDistrict(item.data, { zoom: true, popup: true, openInfo: true });
  } else if (item.type === 'fishery') {
    focusFisheryObject(item.data, { zoom: true, popup: true });
  } else if (item.type === 'geology') {
    focusGeologyObject(item.data, { zoom: true, popup: true });
  } else if (item.type === 'industry') {
    focusIndustryObject(item.data, { zoom: true, popup: true });
  } else {
    focusDestination(item.data, { zoom: true, popup: true });
  }

  if (isMobileView()) closeMobileSidebar();
}

function updateSearchHighlight() {
  searchResults.querySelectorAll('.search-option').forEach((btn, i) => {
    btn.classList.toggle('is-active', i === searchActiveIndex);
    if (i === searchActiveIndex) btn.scrollIntoView({ block: 'nearest' });
  });
}

searchInput.addEventListener('input', () => {
  const val = searchInput.value;
  searchClear.hidden = !val.trim();
  renderSearchDropdown(val);
});

searchInput.addEventListener('focus', () => {
  if (searchInput.value.trim()) renderSearchDropdown(searchInput.value);
});

searchInput.addEventListener('blur', () => {
  setTimeout(closeSearchDropdown, 120);
});

searchInput.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeSearchDropdown();
    searchInput.blur();
    return;
  }

  if (searchResults.hidden || currentSearchItems.length === 0) {
    if (event.key === 'Enter' && searchInput.value.trim()) {
      const layer = findDistrictLayer(searchInput.value);
      if (layer) selectDistrict(getDistrictName(layer.feature), { zoom: true, popup: true, openInfo: true });
    }
    return;
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault();
    searchActiveIndex = (searchActiveIndex + 1) % currentSearchItems.length;
    updateSearchHighlight();
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    searchActiveIndex = (searchActiveIndex - 1 + currentSearchItems.length) % currentSearchItems.length;
    updateSearchHighlight();
  } else if (event.key === 'Enter') {
    event.preventDefault();
    pickSearchItem(currentSearchItems[searchActiveIndex >= 0 ? searchActiveIndex : 0]);
  }
});

searchClear.addEventListener('click', () => {
  clearSelection();
  closeSearchDropdown();
  searchInput.focus();
});

showAllButton.addEventListener('click', () => {
  clearSelection();
  fitAllDistricts();
});

resetButton.addEventListener('click', () => {
  const geoFiltered = geologyCategoryFilter !== 'semua';
  const indFiltered = industryCategoryFilter !== 'semua';
  const tourFiltered = tourismClusterFilter !== 'semua';

  geologyCategoryFilter = 'semua';
  industryCategoryFilter = 'semua';
  tourismClusterFilter = 'semua';

  fisheryPointsVisible = true;
  geologyPointsVisible = true;
  industryPointsVisible = true;
  tourismPointsVisible = true;
  if (toggleFisheryPointsInput) toggleFisheryPointsInput.checked = true;
  if (toggleGeologyPointsInput) toggleGeologyPointsInput.checked = true;
  if (toggleIndustryPointsInput) toggleIndustryPointsInput.checked = true;
  if (toggleTourismPointsInput) toggleTourismPointsInput.checked = true;

  if (geoFiltered && geology.loaded) {
    geology.markers?.remove();
    geology.buildMarkers();
  }
  if (indFiltered && industry.loaded) {
    industry.markers?.remove();
    industry.buildMarkers();
  }
  if (tourFiltered && tourism.loaded) {
    tourism.markers?.remove();
    tourism.buildMarkers();
  }

  clearSelection();
  setActiveSector(null);
  setLabelsVisible(false);
  fitAllDistricts();
});

// ========================================
// MODE PERFORMA (STANDAR / RINGAN)
// ========================================

function updatePerformanceUI() {
  perfButtons.forEach((btn) => {
    const active = btn.dataset.perfMode === perfPreference;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-checked', String(active));
  });

  if (toggleHideBasemap) toggleHideBasemap.checked = hideBasemap;

  if (perfActiveBadge) {
    perfActiveBadge.textContent = isLiteMode ? 'Ringan' : 'Standar';
    perfActiveBadge.classList.toggle('is-lite-badge', isLiteMode);
  }

  if (perfStatus) {
    if (perfPreference === 'auto') {
      perfStatus.textContent = isLiteMode
        ? `Aktif: Mode Ringan otomatis (${deviceCaps.reasons.join(', ')}). Geometri 83 KB, tanpa blur/animasi.`
        : 'Aktif: Standar otomatis. Perangkat dinilai cukup untuk detail penuh.';
    } else if (perfPreference === 'lite') {
      perfStatus.textContent =
        'Mode Ringan aktif: geometri 83 KB, tanpa blur/animasi, hemat request tile & RAM.';
    } else {
      perfStatus.textContent =
        'Mode Standar aktif: geometri penuh (1,5 MB), animasi & tooltip hover aktif.';
    }
  }
}

async function applyPerformanceMode(pref, { reloadGeo = true, rebuildMarkers = true } = {}) {
  perfPreference = pref;
  writeStoredPref(PERF_STORAGE_KEY, pref);

  const nextLite = pref === 'lite' || (pref === 'auto' && deviceCaps.isLowEnd);
  const changed = nextLite !== isLiteMode;
  isLiteMode = nextLite;

  appShell.classList.toggle('is-lite', isLiteMode);
  map.options.zoomAnimation = !isLiteMode;
  map.options.fadeAnimation = !isLiteMode;
  map.options.markerZoomAnimation = !isLiteMode;
  map.options.inertia = !isLiteMode;

  updatePerformanceUI();
  setBasemap(currentBasemapKey);

  if (rebuildMarkers && changed) {
    if (tourism.loaded) {
      const wasShowing = tourism.active && tourismPointsVisible;
      tourism.markers?.remove();
      tourism.buildMarkers();
      if (wasShowing) tourism.syncPointsVisibility();
    }
    if (fishery.loaded) {
      const wasShowingFish = fishery.active && fisheryPointsVisible;
      fishery.markers?.remove();
      fishery.buildMarkers();
      if (wasShowingFish) fishery.syncPointsVisibility();
    }
    if (geology.loaded) {
      const wasShowingGeo = geology.active && geologyPointsVisible;
      geology.markers?.remove();
      geology.buildMarkers();
      if (wasShowingGeo) geology.syncPointsVisibility();
    }
    if (industry.loaded) {
      const wasShowingInd = industry.active && industryPointsVisible;
      industry.markers?.remove();
      industry.buildMarkers();
      if (wasShowingInd) industry.syncPointsVisibility();
    }
  }

  const targetGeoMode = isLiteMode ? 'lite' : 'standard';
  if (reloadGeo && loadedGeoMode !== targetGeoMode) {
    await loadAdministration(targetGeoMode, { preserveView: true });
  }
}

perfButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    applyPerformanceMode(btn.dataset.perfMode);
  });
});

toggleHideBasemap?.addEventListener('change', (e) => {
  hideBasemap = e.target.checked;
  writeStoredPref(HIDE_BASEMAP_STORAGE_KEY, hideBasemap ? '1' : '0');
  setBasemap(currentBasemapKey);
});

// ========================================
// MEMUAT DATA ADMINISTRASI
// ========================================

async function fetchAdministrationGeoJSON(mode) {
  if (geoCache[mode]) return geoCache[mode];

  if (mode === 'lite') {
    try {
      const data = await fetchJSON(GEOJSON_LITE_URL, 'GeoJSON ringan');
      geoCache.lite = data;
      return data;
    } catch (err) {
      console.warn('GeoJSON ringan gagal dimuat, beralih ke versi penuh:', err);
    }
  }

  const data = await fetchJSON(GEOJSON_URL, 'GeoJSON administrasi');
  geoCache.standard = data;
  return data;
}

async function loadAdministration(mode = isLiteMode ? 'lite' : 'standard', { preserveView = false } = {}) {
  const previousSelectedName = selectedLayer ? getDistrictName(selectedLayer.feature) : null;
  const geojson = await fetchAdministrationGeoJSON(mode);

  if (
    geojson?.type !== 'FeatureCollection' ||
    !Array.isArray(geojson.features) ||
    geojson.features.length === 0
  ) {
    throw new Error('Format GeoJSON tidak valid atau tidak memiliki fitur.');
  }

  administrationLayer.clearLayers();
  districtLabelLayer.clearLayers();
  administrationLayer.options.smoothFactor = mode === 'lite' ? 2.2 : 1.0;
  administrationLayer.addData(geojson);
  fullBounds = administrationLayer.getBounds();
  loadedGeoMode = mode;

  if (labelsVisible) districtLabelLayer.addTo(map);

  districtNames = [
    ...new Set(
      geojson.features
        .map(getDistrictName)
        .filter((name) => name !== 'Tidak diketahui')
    ),
  ].sort((a, b) => a.localeCompare(b, 'id'));

  if (statDistricts) statDistricts.textContent = formatNumber(districtNames.length);

  if (previousSelectedName) {
    selectedLayer = findDistrictLayer(previousSelectedName);
    if (selectedLayer) applyLayerStyle(selectedLayer);
  }

  if (!preserveView) {
    fitAllDistricts();
  }
}

// ========================================
// INISIALISASI WEBGIS
// ========================================

async function init() {
  appShell.classList.toggle('is-lite', isLiteMode);
  updatePerformanceUI();
  setBasemap('positron');

  const sectorList = Object.values(sectors);
  const [admin, ...results] = await Promise.allSettled([
    loadAdministration(isLiteMode ? 'lite' : 'standard'),
    ...sectorList.map((sector) => sector.load()),
  ]);

  if (admin.status === 'rejected') {
    console.error('Gagal memuat data administrasi:', admin.reason);
    if (statDistricts) statDistricts.textContent = '-';
    showMessage(`
      <p>Data administrasi gagal dimuat.</p>
      <small>Periksa lokasi file GeoJSON dan Console browser.</small>
    `);
  }

  results.forEach((result, index) => {
    const sector = sectorList[index];
    if (result.status === 'rejected') {
      console.error(`Gagal memuat data ${sector.name}:`, result.reason);
      disableSector(sector, `Data ${sector.name} gagal dimuat`);
    }
  });

  if (!tourism.loaded && statDestinations) {
    statDestinations.textContent = '-';
  }

  console.info(
    `WebGIS Kabupaten Tuban siap (${isLiteMode ? 'Mode Ringan' : 'Mode Standar'}).`
  );
}

init();
