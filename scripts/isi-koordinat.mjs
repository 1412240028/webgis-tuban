// Mengisi lat/lng destinasi wisata di public/data/potensi/pariwisata.json
// dari OpenStreetMap (Overpass API), lalu memverifikasi tiap titik terhadap
// batas kecamatan di GeoJSON administrasi.
//
// Cara pakai (Node 18+, jalankan dari folder proyek):
//   node scripts/isi-koordinat.mjs
//   node scripts/isi-koordinat.mjs --dari-berkas respon-overpass.json   (tanpa internet)
//   node scripts/isi-koordinat.mjs --timpa                              (timpa koordinat yang sudah ada)
//
// Aturan:
//  - Titik hanya ditulis jika namanya cocok (skor >= 0.75) DAN titiknya berada di
//    dalam batas kecamatan yang tertulis pada data (toleransi 500 m untuk pantai/tepi).
//  - Kandidat yang kurang meyakinkan tidak ditulis; daftarnya disimpan di
//    scripts/koordinat-perlu-ditinjau.json untuk dicek manual.
//  - Koordinat yang sudah terisi tidak ditimpa kecuali memakai --timpa.

import { readFile, writeFile } from 'node:fs/promises';

const DATA_URL = 'public/data/potensi/pariwisata.json';
const GEO_URL = 'public/data/administrasi/kecamatan-tuban.geojson';
const REVIEW_URL = 'scripts/koordinat-perlu-ditinjau.json';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const BBOX = '-7.17,111.56,-6.75,112.23'; // melingkupi Kabupaten Tuban
const AUTO_SCORE = 0.75;
const REVIEW_SCORE = 0.4;
const BUFFER_KM = 0.5;

const QUERY = `[out:json][timeout:120];
(
  nwr["name"]["tourism"](${BBOX});
  nwr["name"]["historic"](${BBOX});
  nwr["name"]["natural"~"beach|cave_entrance|spring|hot_spring|peak|hill"](${BBOX});
  nwr["name"]["waterway"="waterfall"](${BBOX});
  nwr["name"]["leisure"](${BBOX});
  nwr["name"]["amenity"~"grave_yard|place_of_worship|marketplace|fountain"](${BBOX});
  nwr["name"]["man_made"~"pier|lighthouse"](${BBOX});
);
out center tags;`;

// ---------- Pencocokan nama ----------

const STOP = new Set(['wisata', 'objek', 'obyek', 'kawasan', 'dan', 'di', 'kec', 'kecamatan', 'desa', 'the']);
const SYNONYM = { gua: 'goa', makom: 'makam' };

export function tokens(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => SYNONYM[t] ?? t)
    .filter((t) => !STOP.has(t));
}

export function similarity(nameA, nameB) {
  const a = tokens(nameA);
  const b = tokens(nameB);
  if (!a.length || !b.length) return 0;

  if (a.join('') === b.join('')) return 1; // "Asmoro Qondi" = "Asmoroqondi"

  const setA = new Set(a);
  const setB = new Set(b);
  const inter = [...setA].filter((t) => setB.has(t)).length;
  const jaccard = inter / new Set([...setA, ...setB]).size;

  const [small, big] = setA.size <= setB.size ? [setA, setB] : [setB, setA];
  const contained = small.size >= 2 && [...small].every((t) => big.has(t)) ? 0.9 : 0;

  return Math.max(jaccard, contained);
}

// ---------- Geometri ----------

function inRing(lng, lat, ring) {
  let inside = false;

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];

    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }

  return inside;
}

function inGeometry(lng, lat, geometry) {
  const polygons =
    geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;

  return polygons.some(
    (poly) => inRing(lng, lat, poly[0]) && !poly.slice(1).some((hole) => inRing(lng, lat, hole))
  );
}

// Jarak titik ke sisi poligon terdekat (km), pendekatan planar lokal.
function distanceToGeometryKm(lng, lat, geometry) {
  const polygons =
    geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;

  const kx = 111.32 * Math.cos((lat * Math.PI) / 180);
  const ky = 110.57;
  let best = Infinity;

  for (const poly of polygons) {
    for (const ring of poly) {
      for (let i = 0; i < ring.length - 1; i++) {
        const ax = (ring[i][0] - lng) * kx;
        const ay = (ring[i][1] - lat) * ky;
        const bx = (ring[i + 1][0] - lng) * kx;
        const by = (ring[i + 1][1] - lat) * ky;
        const dx = bx - ax;
        const dy = by - ay;
        const len2 = dx * dx + dy * dy;
        const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
        best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
      }
    }
  }

  return best;
}

export function checkInDistrict(lng, lat, geometry) {
  if (inGeometry(lng, lat, geometry)) return { ok: true, note: 'di dalam batas kecamatan' };

  const km = distanceToGeometryKm(lng, lat, geometry);

  return km <= BUFFER_KM
    ? { ok: true, note: `${Math.round(km * 1000)} m dari batas kecamatan (tepi/pesisir)` }
    : { ok: false, note: `${km.toFixed(1)} km di luar batas kecamatan` };
}

// ---------- Overpass ----------

async function fetchOverpass() {
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'webgis-tuban-koordinat/1.0',
        },
        body: `data=${encodeURIComponent(QUERY)}`,
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      console.warn(`Gagal dari ${endpoint}: ${error.message}`);
    }
  }

  throw new Error('Semua server Overpass gagal. Coba lagi nanti atau pakai --dari-berkas.');
}

function toCandidates(overpass) {
  return (overpass.elements || [])
    .map((el) => ({
      ref: `${el.type}/${el.id}`,
      name: el.tags?.name,
      lat: el.lat ?? el.center?.lat,
      lng: el.lon ?? el.center?.lon,
    }))
    .filter((c) => c.name && Number.isFinite(c.lat) && Number.isFinite(c.lng));
}

// ---------- Proses utama ----------

export function matchObject(item, candidates, geometry) {
  const scored = candidates
    .map((c) => ({ ...c, score: similarity(item.nama, c.name) }))
    .filter((c) => c.score >= REVIEW_SCORE)
    .map((c) => ({ ...c, district: checkInDistrict(c.lng, c.lat, geometry) }))
    .sort((a, b) => b.score - a.score || (a.ref.startsWith('node') ? -1 : 1));

  const accepted = scored.find((c) => c.score >= AUTO_SCORE && c.district.ok);
  return { accepted, scored };
}

async function main() {
  const args = process.argv.slice(2);
  const overwrite = args.includes('--timpa');
  const fileFlag = args.indexOf('--dari-berkas');

  const dataset = JSON.parse(await readFile(DATA_URL, 'utf8'));
  const geo = JSON.parse(await readFile(GEO_URL, 'utf8'));

  const geometryOf = new Map(
    geo.features.map((f) => [
      String(f.properties.kecamatan).toLowerCase(),
      f.geometry,
    ])
  );

  const overpass =
    fileFlag !== -1
      ? JSON.parse(await readFile(args[fileFlag + 1], 'utf8'))
      : await fetchOverpass();

  const candidates = toCandidates(overpass);
  console.log(`Kandidat OSM bernama: ${candidates.length}`);

  let filled = 0;
  let kept = 0;
  const review = [];

  for (const item of dataset.data) {
    if (Number.isFinite(item.lat) && Number.isFinite(item.lng) && !overwrite) {
      kept++;
      continue;
    }

    const geometry = geometryOf.get(String(item.kecamatan).toLowerCase());

    if (!geometry) {
      review.push({ no: item.no, nama: item.nama, alasan: 'kecamatan tidak ada di GeoJSON' });
      continue;
    }

    const { accepted, scored } = matchObject(item, candidates, geometry);

    if (accepted) {
      item.lat = Number(accepted.lat.toFixed(6));
      item.lng = Number(accepted.lng.toFixed(6));
      item.koordinat_sumber =
        `OpenStreetMap ${accepted.ref} ("${accepted.name}", skor nama ${accepted.score.toFixed(2)}); ` +
        `titik ${accepted.district.note} ${item.kecamatan}`;
      filled++;
    } else {
      review.push({
        no: item.no,
        nama: item.nama,
        kecamatan: item.kecamatan,
        alasan: scored.length ? 'kandidat kurang meyakinkan' : 'tidak ada kandidat',
        kandidat: scored.slice(0, 3).map((c) => ({
          ref: c.ref,
          nama_osm: c.name,
          skor: Number(c.score.toFixed(2)),
          lat: c.lat,
          lng: c.lng,
          posisi: c.district.note,
        })),
      });
    }
  }

  await writeFile(DATA_URL, JSON.stringify(dataset, null, 1) + '\n', 'utf8');
  await writeFile(REVIEW_URL, JSON.stringify(review, null, 1) + '\n', 'utf8');

  console.log(`Terisi otomatis : ${filled}`);
  console.log(`Sudah ada (tetap): ${kept}`);
  console.log(`Perlu ditinjau  : ${review.length} (lihat ${REVIEW_URL})`);
}

// Jalankan hanya bila dipanggil langsung (bukan saat di-import untuk uji).
if (import.meta.url === new URL(process.argv[1], 'file://').href || process.argv[1]?.endsWith('isi-koordinat.mjs')) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
