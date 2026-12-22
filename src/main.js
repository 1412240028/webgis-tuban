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
let fullBounds = null;
let currentBasemapKey = 'positron';
let currentBasemapGroup = null;
let labelsVisible = false;
let tourismPointsVisible = true;
let searchActiveIndex = -1;
let currentSearchItems = [];
let districtNames = [];
const districtLabelLayer = L.layerGroup();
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
      this.loaded = true;
    },

    legendHTML() {
      return buildQuantileLegendHTML(CLASS_LABELS, this.colors, this.breaks, 'ton');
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
    title: 'Produksi Padi (2024)',
    description: 'Klasifikasi kuantil produksi padi per kecamatan (ton).',
    note: 'Semakin gelap warna, semakin tinggi volume produksi padi tahun 2024.',
  },
  renderDetail(item, variant, className, classColor, maxValue) {
    const source = 'BPS Kabupaten Tuban (Dinas Pertanian dan Ketahanan Pangan Kabupaten Tuban).';

    if (variant === 'popup') {
      return `
        <div class="popup-divider"></div>
        <p class="popup-section-title">Pertanian &middot; 2024</p>
        <p><strong>Produksi padi:</strong> ${formatNumber(item.produksi_padi_ton)} ton</p>
        <p><strong>Luas panen:</strong> ${formatNumber(item.luas_panen_ha)} ha</p>
        <p><strong>Kelas:</strong> ${className}</p>
        <small>Sumber: ${source}</small>
      `;
    }

    return `
      <div class="sector-block">
        <div class="sector-block-title">
          <span>Pertanian (2024)</span>
          ${classBadgeHTML(classColor, className)}
        </div>
        ${metricBlockHTML('Produksi Padi', item.produksi_padi_ton, 'ton', maxValue, '#d97706')}
        <div class="kv-table">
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
        </div>
        <small class="data-source">Sumber: ${source}</small>
      </div>
    `;
  },
});

const fishery = createQuantileSector({
  name: 'perikanan',
  shortLabel: 'Perikanan',
  emptyTitle: 'Potensi Perikanan',
  url: `${BASE}data/potensi/perikanan.json`,
  checkboxId: 'fishery-layer',
  field: 'produksi_perikanan_budidaya_ton',
  colors: ['#dbeafe', '#93c5fd', '#60a5fa', '#2563eb', '#1e40af'],
  hoverColor: '#1e3a8a',
  legend: {
    title: 'Perikanan Budidaya (2021)',
    description: 'Klasifikasi kuantil produksi perikanan budidaya per kecamatan (ton).',
    note: 'Semakin gelap warna, semakin tinggi volume produksi perikanan budidaya.',
  },
  renderDetail(item, variant, className, classColor, maxValue, meta) {
    const value = item.produksi_perikanan_budidaya_ton;
    const sourceName = meta?.sumber?.instansi || 'BPS (sesuai dokumen sumber)';
    const sourceYear = meta?.sumber?.tahun_publikasi || 2022;
    const source = `${escapeHTML(sourceName)}, publikasi ${escapeHTML(sourceYear)}, Tabel 4.8 hlm. 69.`;

    if (variant === 'popup') {
      return `
        <div class="popup-divider"></div>
        <p class="popup-section-title">Perikanan Budidaya &middot; 2021</p>
        <p><strong>Produksi:</strong> ${formatNumber(value)} ton</p>
        <p><strong>Kelas:</strong> ${className}</p>
        <small>Sumber: ${source}</small>
      `;
    }

    return `
      <div class="sector-block">
        <div class="sector-block-title">
          <span>Perikanan Budidaya (2021)</span>
          ${classBadgeHTML(classColor, className)}
        </div>
        ${metricBlockHTML('Produksi Budidaya', value, 'ton', maxValue, '#2563eb')}
        <small class="data-source">Sumber: ${source}</small>
      </div>
    `;
  },
});

// ========================================
// SEKTOR: INDUSTRI (data parsial)
// ========================================

const INDUSTRY_HIGHLIGHTS = {
  industri_kecil_terbanyak: {
    color: '#ea580c',
    label: 'Industri kecil terbanyak',
    describe: (item) =>
      `Industri kecil: ${formatNumber(item.industri_kecil_unit)} unit (terbanyak di Kabupaten Tuban)`,
  },
  industri_menengah_terbanyak: {
    color: '#7c3aed',
    label: 'Industri menengah terbanyak',
    describe: (item) =>
      `Industri menengah: ${formatNumber(item.industri_menengah_unit)} unit (terbanyak di Kabupaten Tuban)`,
  },
};

const industry = {
  name: 'industri',
  shortLabel: 'Industri',
  url: `${BASE}data/potensi/industri.json`,
  checkboxId: 'industry-layer',
  hoverColor: '#7c2d12',
  legend: {
    title: 'Industri Kecil & Menengah',
    description: 'Sorotan sebaran IKM. Data per kecamatan masih bersifat parsial.',
    note: 'Kecamatan abu-abu belum memiliki data rinci per kecamatan, bukan berarti tidak ada industri.',
  },

  active: false,
  loaded: false,
  items: new Map(),
  meta: {},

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
    return h ? h.label : 'Data parsial belum tersedia';
  },

  async load() {
    const json = await fetchJSON(this.url, this.name);
    if (!Array.isArray(json.data)) {
      throw new Error('Format data industri tidak valid.');
    }

    this.meta = json;
    this.items.clear();

    json.data.forEach((item) => {
      if (item.kecamatan) this.items.set(normalizeName(item.kecamatan), item);
    });

    this.loaded = true;
  },

  summaryYears() {
    return [...(this.meta.ringkasan_kabupaten || [])].sort((a, b) => b.tahun - a.tahun);
  },

  legendHTML() {
    const used = new Set([...this.items.values()].map((item) => item.sorotan));

    const rows = Object.entries(INDUSTRY_HIGHLIGHTS)
      .filter(([key]) => used.has(key))
      .map(([, h]) => legendRow(h.color, h.label, ''));

    rows.push(legendRow(NO_DATA_COLOR, 'Belum ada data kecamatan', ''));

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
      ${rows.join('')}
      <div class="legend-summary">
        <span class="legend-summary-label">Ringkasan Kabupaten</span>
        ${summary}
        <small class="data-source">Sumber total kabupaten: RPJMD Kabupaten Tuban 2025–2029.</small>
      </div>
    `;
  },

  detailHTML(name, variant) {
    const item = this.item(name);
    const highlight = this.highlightOf(name);
    const latest = this.summaryYears()[0];
    const source = 'Kajian Pengembangan Kompetensi Industri Kabupaten Tuban (2024); peta sebaran data 2017.';

    if (!item || !highlight) {
      return variant === 'popup'
        ? `
          <div class="popup-divider"></div>
          <p class="popup-section-title">Industri (IKM)</p>
          <p>Data jumlah IKM per kecamatan belum tersedia.</p>
          ${latest ? `<small>Total Kabupaten Tuban ${escapeHTML(latest.tahun)}: ${formatNumber(latest.jumlah_ikm)} IKM.</small>` : ''}`
        : `
          <div class="sector-block">
            <div class="sector-block-title"><span>Industri (IKM)</span></div>
            <p class="detail-text">Data jumlah IKM per kecamatan belum tersedia untuk wilayah ini.</p>
            ${latest ? `<div class="kv-table"><div class="kv-row"><span>Total Kab. Tuban (${escapeHTML(latest.tahun)})</span><strong>${formatNumber(latest.jumlah_ikm)} unit</strong></div></div>` : ''}
            <small class="data-source">Sumber: ${source}</small>
          </div>`;
    }

    if (variant === 'popup') {
      return `
        <div class="popup-divider"></div>
        <p class="popup-section-title">Industri &middot; Data ${escapeHTML(item.tahun)}</p>
        <p>${highlight.describe(item)}</p>
        <small>Sumber: ${source}</small>
      `;
    }

    return `
      <div class="sector-block">
        <div class="sector-block-title">
          <span>Industri (Data ${escapeHTML(item.tahun)})</span>
          ${classBadgeHTML(highlight.color, highlight.label)}
        </div>
        <p class="detail-text">${highlight.describe(item)}</p>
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

    located.forEach((o) => {
      const radius = this.hasVisits(o)
        ? 5.5 + 8 * Math.sqrt(Number(o.pengunjung_2024) / max)
        : 5;

      const marker = L.circleMarker([Number(o.lat), Number(o.lng)], {
        renderer,
        pane: 'tourism-points',
        radius,
        color: '#ffffff',
        weight: isLiteMode ? 1 : 1.5,
        fillColor: '#6d28d9',
        fillOpacity: 0.92,
      });

      if (!isLiteMode) {
        marker.bindTooltip(
          `${escapeHTML(o.nama)}${this.hasVisits(o) ? `<span class="district-tooltip-val">${formatNumber(o.pengunjung_2024)} pengunjung (2024)</span>` : ''}`,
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

    return `
      ${rows.join('')}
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

const sectors = { agriculture, fishery, industry, tourism };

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

// Titik wisata di pane sendiri agar selalu di atas poligon
map.createPane('tourism-points');
map.getPane('tourism-points').style.zIndex = 650;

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

function renderEmptyState() {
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
          <button type="button" class="inspector-clear" id="inspector-clear-btn">Hapus pilihan</button>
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
          <span>Pengelola</span>
          <strong>${escapeHTML(o.status_pengelola ?? 'Belum terdata')}</strong>
        </div>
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
    tourism.syncPointsVisibility();
  }

  selectedDestination = o;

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

function clearSelection() {
  const previous = selectedLayer;
  selectedLayer = null;
  selectedDestination = null;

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
  } else if (selectedLayer) {
    renderDistrictInspector();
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

  currentSearchItems = [...matchedDistricts, ...matchedDest];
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

  if (rebuildMarkers && changed && tourism.loaded) {
    const wasShowing = tourism.active && tourismPointsVisible;
    tourism.markers?.remove();
    tourism.buildMarkers();
    if (wasShowing) tourism.syncPointsVisibility();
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
