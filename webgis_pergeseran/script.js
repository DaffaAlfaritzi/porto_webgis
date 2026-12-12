// ============================================================================
// 1. KONFIGURASI DATA ASLI (FOLDER data/) & VARIABEL GLOBAL
// ============================================================================
const DATA_DIR = "data";
const VISDIS_UNIT = "cm"; // Ubah ke "mm/thn" atau "mm" jika sudah dikonfirmasi dosen
const EPOCH_LABELS = {
  1: "2005–2010",
  2: "2010–2015",
  3: "2015–2020",
  4: "2020–2025",
  5: "2025–2030",
};

let stationsData = []; // 138 titik gabungan 1-H1/H2, 2-H1/H2, 3-H1/H2
let baseStationsData = []; // 125 titik dasar dari file .d
let customStationsData = []; // Titik tambahan dari Supabase
let postSeismicData = []; // 111 titik gabungan visdis-1..5 (E, N, U)
let sumatraGeoJSONData = null;
let currentEpoch = "5";
let clickedMarker = null;
let lastSelection = null; // Menyimpan titik terakhir agar pop-up ikut update saat ganti periode
let vectorScaleFactor = 1.0; // Pengali skala visual semua vektor panah

// ============================================================================
// 2. INISIALISASI PETA LEAFLET & BASEMAP SATELIT
// ============================================================================
const map = L.map("map", {
  center: [-0.55, 101.5],
  zoom: 6,
  zoomControl: false,
});

L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  {
    attribution: "Tiles &copy; Esri &mdash; Prodi Teknik Geomatika ITERA",
    maxZoom: 18,
  },
).addTo(map);

const aoiLayerGroup = L.layerGroup().addTo(map);
const stationLayerGroup = L.layerGroup().addTo(map);
const vectorItrfLayerGroup = L.layerGroup().addTo(map);
const vectorSundaLayerGroup = L.layerGroup();
const vectorPostLayerGroup = L.layerGroup();

// ============================================================================
// 3. MUAT FILE LOKAL batas_sumatera.geojson DENGAN OUTLINE BIRU TIPIS
// ============================================================================
async function loadSumatraAOI() {
  try {
    const response = await fetch("batas_sumatera.geojson");
    if (!response.ok) throw new Error("Gagal memuat batas_sumatera.geojson");
    const geojson = await response.json();

    sumatraGeoJSONData = geojson;
    aoiLayerGroup.clearLayers();

    const geoJsonLayer = L.geoJSON(geojson, {
      style: {
        color: "#38bdf8",
        weight: 1.6,
        opacity: 0.85,
        fillColor: "#38bdf8",
        fillOpacity: 0.02,
      },
      interactive: false,
    }).addTo(aoiLayerGroup);

    if (geoJsonLayer.getBounds().isValid()) {
      map.fitBounds(geoJsonLayer.getBounds(), { padding: [40, 40] });
    }
  } catch (err) {
    console.error(
      "Gagal memuat batas_sumatera.geojson. Pastikan membuka lewat Live Server.",
      err,
    );
  }
}

// ============================================================================
// 4. PEMBACA 21 FILE .d ASLI (velosum & postmodel)
// ============================================================================
function parseWhitespaceRows(text) {
  return text
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"))
    .map((line) => line.split(/\s+/));
}

async function fetchTextFile(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`File tidak ditemukan: ${path}`);
  return res.text();
}

// Muat 6 file velosum (H1 = Terhadap ITRF 2014, H2 = Terhadap Sundaland)
async function loadVelocityData() {
  const groups = [2, 3];
  const combined = [];

  for (const g of groups) {
    const [txtH1, txtH2] = await Promise.all([
      fetchTextFile(`${DATA_DIR}/${g}-H1.d`),
      fetchTextFile(`${DATA_DIR}/${g}-H2.d`),
    ]);

    const rowsH1 = parseWhitespaceRows(txtH1);
    const rowsH2 = parseWhitespaceRows(txtH2);

    // Peta cepat H2 berdasarkan ID stasiun agar pasangan selalu akurat
    const mapH2ById = new Map();
    rowsH2.forEach((cols, idx) => {
      const id = cols[7] || `G${g}_${idx + 1}`;
      mapH2ById.set(id, cols);
    });

    rowsH1.forEach((c1, idx) => {
      const id = c1[7] || `G${g}_${idx + 1}`;
      const c2 = mapH2ById.get(id) || rowsH2[idx];
      if (!c2) return;

      combined.push({
        id: id,
        group: `Set ${g}`,
        lon: parseFloat(c1[0]),
        lat: parseFloat(c1[1]),
        itrf_ew: parseFloat(c1[2]),
        itrf_ns: parseFloat(c1[3]),
        sig_e: parseFloat(c1[4]),
        sig_n: parseFloat(c1[5]),
        sunda_ew: parseFloat(c2[2]),
        sunda_ns: parseFloat(c2[3]),
      });
    });
  }

  baseStationsData = combined;
  if (typeof window.loadSupabaseCustomStations === "function") {
    await window.loadSupabaseCustomStations();
  }
  refreshCombinedStations();
}

function refreshCombinedStations() {
  stationsData = [...baseStationsData, ...customStationsData];
  document.getElementById("statCount").textContent = stationsData.length;
  const toggleCountEl = document.getElementById("toggleStationCount");
  if (toggleCountEl) toggleCountEl.textContent = stationsData.length;

  populateStationDropdown();
  renderStationsAndVectors();
}

// Jembatan komunikasi aman antara script.js dan admin.js
window.WebGISBridge = {
  getBaseStations: () => baseStationsData,
  getCustomStations: () => customStationsData,
  getAllStations: () => stationsData,
  setCustomStations: (rows) => {
    customStationsData = rows;
    refreshCombinedStations();
  },
  // Hitung nilai Sundaland otomatis dari selisih gerak lempeng (ITRF - Sunda) pada 125 titik dasar
  estimateSundalandFromITRF: (lat, lon, itrfEW, itrfNS) => {
    if (!baseStationsData || baseStationsData.length === 0) {
      return { sunda_ew: itrfEW, sunda_ns: itrfNS };
    }
    const plateOffsets = baseStationsData.map((st) => ({
      lat: st.lat,
      lon: st.lon,
      plate_ew: st.itrf_ew - st.sunda_ew,
      plate_ns: st.itrf_ns - st.sunda_ns,
    }));
    const res = interpolateDatasetIDW(
      lat,
      lon,
      plateOffsets,
      ["plate_ew", "plate_ns"],
      12,
      2,
    );
    return {
      sunda_ew: itrfEW - res.values.plate_ew,
      sunda_ns: itrfNS - res.values.plate_ns,
    };
  },
};

// Muat 15 file postmodel (visdis-1..5 untuk komponen E, N, dan U)
async function loadPostSeismicData() {
  const epochs = [1, 2, 3, 4, 5];
  const requests = [];

  epochs.forEach((ep) => {
    requests.push(fetchTextFile(`${DATA_DIR}/visdis-${ep}-E.d`));
    requests.push(fetchTextFile(`${DATA_DIR}/visdis-${ep}-N.d`));
    requests.push(fetchTextFile(`${DATA_DIR}/visdis-${ep}-U.d`));
  });

  const texts = await Promise.all(requests);
  const parsedFiles = texts.map(parseWhitespaceRows);

  // Semua 15 file memiliki 111 titik koordinat dengan urutan yang sama
  const baseRows = parsedFiles[0];
  postSeismicData = baseRows.map((row, idx) => {
    const pt = {
      lon: parseFloat(row[0]),
      lat: parseFloat(row[1]),
    };
    epochs.forEach((ep, epIdx) => {
      const eRows = parsedFiles[epIdx * 3];
      const nRows = parsedFiles[epIdx * 3 + 1];
      const uRows = parsedFiles[epIdx * 3 + 2];
      // Nilai deformasi untuk E, N, dan U semuanya berada di Kolom 3 (indeks 2)
      pt[`pg${ep}_ew`] = parseFloat(eRows[idx][2]);
      pt[`pg${ep}_ns`] = parseFloat(nRows[idx][2]);
      pt[`pg${ep}_u`] = parseFloat(uRows[idx][2]);
    });
    return pt;
  });

  renderPostSeismicVectors();
}

async function initAllData() {
  const unitLabel = document.getElementById("visdisUnitLabel");
  if (unitLabel) unitLabel.textContent = VISDIS_UNIT;

  try {
    await Promise.all([
      loadSumatraAOI(),
      loadVelocityData(),
      loadPostSeismicData(),
    ]);
    console.log(
      `Berhasil memuat ${stationsData.length} stasiun velosum & ${postSeismicData.length} titik postseismic.`,
    );
    updateVectorScaleLegend();
  } catch (err) {
    console.error("Gagal memuat data dari folder data/:", err);
    alert(
      "Gagal membaca file di folder data/. Pastikan kamu membuka WebGIS menggunakan Live Server di VS Code.",
    );
  }
}

function populateStationDropdown() {
  const select = document.getElementById("stationSelect");
  select.innerHTML = `<option value="">-- Pilih Stasiun GNSS (${stationsData.length} Titik) --</option>`;

  // Urutkan abjad ID stasiun agar mudah dicari
  const sorted = [...stationsData].sort((a, b) => a.id.localeCompare(b.id));
  sorted.forEach((st) => {
    const opt = document.createElement("option");
    opt.value = st.id;
    opt.textContent = `${st.id} (${st.lat.toFixed(2)}°, ${st.lon.toFixed(2)}°)`;
    select.appendChild(opt);
  });
}

// Helper gambar 1 anak panah vektor (ukuran garis & kepala panah proporsional)
function drawVectorArrow(targetLayer, lat, lon, ve, vn, scale, color) {
  if (Math.hypot(ve, vn) < 0.05) return;

  const endLat = lat + vn * scale;
  const endLon = lon + ve * scale;

  // Ketebalan garis & ukuran kepala panah ikut menyesuaikan skala secara halus
  const lineWeight = Math.max(
    1.1,
    Math.min(2.4, 1.5 * Math.sqrt(vectorScaleFactor)),
  );
  const arrowSize = Math.round(
    Math.max(7, Math.min(13, 9 * Math.sqrt(vectorScaleFactor))),
  );
  const halfArrow = arrowSize / 2;

  L.polyline(
    [
      [lat, lon],
      [endLat, endLon],
    ],
    {
      color: color,
      weight: lineWeight,
      opacity: 0.88,
      interactive: false,
    },
  ).addTo(targetLayer);

  const p1 = map.project([lat, lon], 10);
  const p2 = map.project([endLat, endLon], 10);
  const angleDeg = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;

  const arrowIcon = L.divIcon({
    className: "vector-arrowhead",
    html: `<svg width="${arrowSize}" height="${arrowSize}" viewBox="0 0 14 14" style="transform: rotate(${angleDeg}deg); display: block; overflow: visible;">
             <polygon points="0,2 14,7 0,12 3.5,7" fill="${color}" />
           </svg>`,
    iconSize: [arrowSize, arrowSize],
    iconAnchor: [halfArrow, halfArrow],
  });

  L.marker([endLat, endLon], {
    icon: arrowIcon,
    interactive: false,
  }).addTo(targetLayer);
}

// Render khusus 138 titik sampel biru (ukuran lebih kecil & bersih)
function renderStationsAndVectors() {
  stationLayerGroup.clearLayers();

  stationsData.forEach((st) => {
    const marker = L.circleMarker([st.lat, st.lon], {
      radius: 2.8, // Diperkecil dari 4.5 menjadi 2.8
      fillColor: "#38bdf8",
      color: "#ffffff",
      weight: 1, // Garis tepi diperhalus dari 1.5 menjadi 1
      fillOpacity: 0.92,
    }).addTo(stationLayerGroup);

    marker.bindTooltip(`<strong>${st.id}</strong> (${st.group})`, {
      direction: "top",
      offset: [0, -4],
    });

    marker.on("click", (e) => {
      L.DomEvent.stopPropagation(e);
      handlePointSelection(st.lat, st.lon, st);
    });
  });

  renderSecularVectors();
}

// Render ulang panah ITRF 2014 & Sundaland saja (cepat & mulus saat slider digeser)
function renderSecularVectors() {
  vectorItrfLayerGroup.clearLayers();
  vectorSundaLayerGroup.clearLayers();

  const secularScale = 0.012 * vectorScaleFactor;

  stationsData.forEach((st) => {
    drawVectorArrow(
      vectorItrfLayerGroup,
      st.lat,
      st.lon,
      st.itrf_ew,
      st.itrf_ns,
      secularScale,
      "#22c55e",
    );
    drawVectorArrow(
      vectorSundaLayerGroup,
      st.lat,
      st.lon,
      st.sunda_ew,
      st.sunda_ns,
      secularScale,
      "#facc15",
    );
  });
}

function renderPostSeismicVectors() {
  vectorPostLayerGroup.clearLayers();
  if (!postSeismicData || postSeismicData.length === 0) return;

  const postScale = 0.075 * vectorScaleFactor;
  postSeismicData.forEach((pt) => {
    const ve = pt[`pg${currentEpoch}_ew`];
    const vn = pt[`pg${currentEpoch}_ns`];
    drawVectorArrow(
      vectorPostLayerGroup,
      pt.lat,
      pt.lon,
      ve,
      vn,
      postScale,
      "#f43f5e",
    );
  });
}

// ============================================================================
// 5. MATEMATIKA GEODESI: HAVERSINE, UTM, POINT-IN-GEOJSON & DUAL IDW LOKAL
// ============================================================================
function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371.0;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function latLonToUTM(lat, lon) {
  const a = 6378137.0;
  const f = 1 / 298.257223563;
  const k0 = 0.9996;
  const e2 = 2 * f - f * f;
  const ep2 = e2 / (1 - e2);

  const zoneNumber = Math.floor((lon + 180) / 6) + 1;
  const lonOrigin = (zoneNumber - 1) * 6 - 180 + 3;

  const latRad = (lat * Math.PI) / 180;
  const lonRad = (lon * Math.PI) / 180;
  const lonOrigRad = (lonOrigin * Math.PI) / 180;

  const N = a / Math.sqrt(1 - e2 * Math.sin(latRad) * Math.sin(latRad));
  const T = Math.tan(latRad) * Math.tan(latRad);
  const C = ep2 * Math.cos(latRad) * Math.cos(latRad);
  const A = Math.cos(latRad) * (lonRad - lonOrigRad);

  const M =
    a *
    ((1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 * e2 * e2) / 256) * latRad -
      ((3 * e2) / 8 + (3 * e2 * e2) / 32 + (45 * e2 * e2 * e2) / 1024) *
        Math.sin(2 * latRad) +
      ((15 * e2 * e2) / 256 + (45 * e2 * e2 * e2) / 1024) *
        Math.sin(4 * latRad) -
      ((35 * e2 * e2 * e2) / 3072) * Math.sin(6 * latRad));

  const easting =
    k0 *
      N *
      (A +
        ((1 - T + C) * Math.pow(A, 3)) / 6 +
        ((5 - 18 * T + T * T + 72 * C - 58 * ep2) * Math.pow(A, 5)) / 120) +
    500000.0;

  let northing =
    k0 *
    (M +
      N *
        Math.tan(latRad) *
        ((A * A) / 2 +
          ((5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4)) / 24 +
          ((61 - 58 * T + T * T + 600 * C - 330 * ep2) * Math.pow(A, 6)) /
            720));

  const hemisphere = lat < 0 ? "S" : "N";
  if (lat < 0) northing += 10000000.0;

  return {
    zone: `${zoneNumber}${hemisphere}`,
    easting: easting,
    northing: northing,
  };
}

function isPointInRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0],
      yi = ring[i][1];
    const xj = ring[j][0],
      yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function isPointInPolygonRings(lon, lat, rings) {
  if (!rings || rings.length === 0) return false;
  if (!isPointInRing(lon, lat, rings[0])) return false;
  for (let k = 1; k < rings.length; k++) {
    if (isPointInRing(lon, lat, rings[k])) return false;
  }
  return true;
}

function isPointInSumatraAOI(lat, lon) {
  if (!sumatraGeoJSONData) return true;
  const features =
    sumatraGeoJSONData.type === "FeatureCollection"
      ? sumatraGeoJSONData.features
      : [
          sumatraGeoJSONData.type === "Feature"
            ? sumatraGeoJSONData
            : { type: "Feature", geometry: sumatraGeoJSONData },
        ];

  for (const feature of features) {
    const geom = feature.geometry;
    if (!geom) continue;
    if (geom.type === "Polygon") {
      if (isPointInPolygonRings(lon, lat, geom.coordinates)) return true;
    } else if (geom.type === "MultiPolygon") {
      for (const polyCoords of geom.coordinates) {
        if (isPointInPolygonRings(lon, lat, polyCoords)) return true;
      }
    }
  }
  return false;
}

// Fungsi Interpolasi IDW Lokal (mengambil k titik terdekat agar lebih presisi secara spasial)
function interpolateDatasetIDW(
  lat,
  lon,
  dataset,
  keys,
  kNearest = 12,
  power = 2,
) {
  if (!dataset || dataset.length === 0) return null;

  const withDist = dataset.map((pt) => ({
    pt,
    distKm: haversineDistanceKm(lat, lon, pt.lat, pt.lon),
  }));

  withDist.sort((a, b) => a.distKm - b.distKm);

  const nearest = withDist[0];
  // Jika tepat di titik sampel (< 50 meter), kembalikan nilai asli tanpa interpolasi
  if (nearest.distKm < 0.05) {
    const exactValues = {};
    keys.forEach((k) => {
      exactValues[k] = nearest.pt[k];
    });
    return {
      values: exactValues,
      nearest: nearest.pt,
      distanceKm: nearest.distKm,
      isExact: true,
    };
  }

  const neighbors = withDist.slice(0, Math.min(kNearest, withDist.length));
  const weights = neighbors.map((item) => ({
    pt: item.pt,
    w: 1 / Math.pow(item.distKm, power),
  }));

  const totalWeight = weights.reduce((acc, item) => acc + item.w, 0);
  const interpolated = {};

  keys.forEach((k) => {
    let sum = 0;
    weights.forEach((item) => {
      sum += item.pt[k] * item.w;
    });
    interpolated[k] = sum / totalWeight;
  });

  return {
    values: interpolated,
    nearest: nearest.pt,
    distanceKm: nearest.distKm,
    isExact: false,
  };
}

function fmtNum(val, digits = 2) {
  if (val === undefined || val === null || isNaN(val)) return "-";
  const sign = val > 0 ? "+" : "";
  return `${sign}${val.toFixed(digits)}`;
}

function fmtMeterID(val) {
  return val.toLocaleString("id-ID", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
}

// ============================================================================
// 6. EVENT KLIK BASEMAP, POP-UP & UPDATE SIDEBAR KANAN
// ============================================================================
map.on("mousemove", (e) => {
  document.getElementById("cursorCoords").textContent =
    `${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}`;
});

map.on("click", (e) => {
  const { lat, lng } = e.latlng;
  const clipEl = document.getElementById("toggleClipAOI");
  const restrictAOI = clipEl ? clipEl.checked : false;

  if (restrictAOI && !isPointInSumatraAOI(lat, lng)) {
    L.popup()
      .setLatLng([lat, lng])
      .setContent(
        `<div class="popup-card-title">Di Luar Area AOI Sumatera</div>
         <p class="popup-footnote" style="margin-bottom:0;">
           Titik yang Anda klik berada di luar batas daratan <strong>batas_sumatera.geojson</strong>. Silakan klik di dalam area outline biru Pulau Sumatera.
         </p>`,
      )
      .openOn(map);
    return;
  }

  handlePointSelection(lat, lng, null);
});

function handlePointSelection(lat, lon, exactStationObj = null) {
  if (stationsData.length === 0 || postSeismicData.length === 0) return;

  lastSelection = { lat, lon, exactStationObj };

  const secularKeys = ["itrf_ew", "itrf_ns", "sunda_ew", "sunda_ns"];
  const postKeys = [
    "pg1_ew",
    "pg1_ns",
    "pg1_u",
    "pg2_ew",
    "pg2_ns",
    "pg2_u",
    "pg3_ew",
    "pg3_ns",
    "pg3_u",
    "pg4_ew",
    "pg4_ns",
    "pg4_u",
    "pg5_ew",
    "pg5_ns",
    "pg5_u",
  ];

  // Interpolasi paralel pada kedua dataset asli
  const secInterp = interpolateDatasetIDW(
    lat,
    lon,
    stationsData,
    secularKeys,
    12,
    2,
  );
  const postInterp = interpolateDatasetIDW(
    lat,
    lon,
    postSeismicData,
    postKeys,
    12,
    2,
  );

  const v = {
    ...(exactStationObj
      ? {
          itrf_ew: exactStationObj.itrf_ew,
          itrf_ns: exactStationObj.itrf_ns,
          sunda_ew: exactStationObj.sunda_ew,
          sunda_ns: exactStationObj.sunda_ns,
        }
      : secInterp.values),
    ...postInterp.values,
  };

  if (clickedMarker) map.removeLayer(clickedMarker);
  clickedMarker = L.circleMarker([lat, lon], {
    radius: 4.2, // Diperkecil dari 7 menjadi 4.2 (tetap jelas beda dari titik biru 2.8)
    fillColor: "#f59e0b",
    color: "#ffffff",
    weight: 1.5, // Garis tepi diperhalus dari 2.5 menjadi 1.5
    fillOpacity: 1,
  }).addTo(map);

  const epEW = v[`pg${currentEpoch}_ew`];
  const epNS = v[`pg${currentEpoch}_ns`];
  const epLabel = EPOCH_LABELS[currentEpoch];

  const popupHTML = `
    <div class="popup-card-title">
      ${exactStationObj ? `Stasiun ${exactStationObj.id}` : "Titik yang diklik (Interpolasi)"}
    </div>
    <div class="popup-prop-row">
      <span>Lintang</span>
      <strong>${lat.toFixed(7)}°</strong>
    </div>
    <div class="popup-prop-row">
      <span>Bujur</span>
      <strong>${lon.toFixed(7)}°</strong>
    </div>
    <div class="popup-section-badge">
      Hasil Interpolasi Pergeseran (E-W | N-S)
    </div>
    <div class="popup-shift-box">
      <div class="popup-shift-item">
        <span class="shift-lbl">1. ITRF 2014</span>
        <strong class="shift-ew">${fmtNum(v.itrf_ew)}</strong>
        <span class="shift-pipe">|</span>
        <strong class="shift-ns">${fmtNum(v.itrf_ns)} <small>mm/thn</small></strong>
      </div>
      <div class="popup-shift-item">
        <span class="shift-lbl">2. Sundaland</span>
        <strong class="shift-ew">${fmtNum(v.sunda_ew)}</strong>
        <span class="shift-pipe">|</span>
        <strong class="shift-ns">${fmtNum(v.sunda_ns)} <small>mm/thn</small></strong>
      </div>
      <div class="popup-shift-item">
        <span class="shift-lbl">3. Pasca (${epLabel})</span>
        <strong class="shift-ew">${fmtNum(epEW)}</strong>
        <span class="shift-pipe">|</span>
        <strong class="shift-ns">${fmtNum(epNS)} <small>${VISDIS_UNIT}</small></strong>
      </div>
    </div>

    <div class="popup-nearest-info">
      Stasiun GNSS terdekat: <strong>${secInterp.nearest.id}</strong>, ${secInterp.distanceKm.toFixed(1)} km dari sini
    </div>
    <div class="popup-footnote">
      Kecepatan sekuler diinterpolasi dari ${stationsData.length} stasiun GNSS (velosum) & pasca gempa dari ${postSeismicData.length} titik model viskoelastik (postmodel).
    </div>
    <button class="btn-copy-coord" onclick="copyClickedCoords(${lat.toFixed(7)}, ${lon.toFixed(7)}, this)">
      Salin koordinat
    </button>
  `;

  if (window.innerWidth <= 900) {
    openMobilePointPopup(popupHTML);
  } else {
    clickedMarker.bindPopup(popupHTML, { offset: [0, -4] }).openPopup();
  }

  updateRightSidebar(lat, lon, v, secInterp, exactStationObj);
}

function openMobilePointPopup(html) {
  const overlay = document.getElementById("mobilePointPopup");
  const content = document.getElementById("mobilePopupContent");
  if (!overlay || !content) return;
  content.innerHTML = html;
  overlay.classList.remove("hidden");
}

function closeMobilePointPopup() {
  const overlay = document.getElementById("mobilePointPopup");
  if (overlay) overlay.classList.add("hidden");
}

const btnCloseMobilePopup = document.getElementById("closeMobilePopup");
const mobilePopupOverlay = document.getElementById("mobilePointPopup");
if (btnCloseMobilePopup) {
  btnCloseMobilePopup.addEventListener("click", closeMobilePointPopup);
}
if (mobilePopupOverlay) {
  mobilePopupOverlay.addEventListener("click", (e) => {
    if (e.target === mobilePopupOverlay) closeMobilePointPopup();
  });
}

window.copyClickedCoords = function (lat, lon, btnEl) {
  const text = `${lat}, ${lon}`;
  navigator.clipboard.writeText(text).then(() => {
    const originalText = btnEl.textContent;
    btnEl.textContent = "Koordinat Disalin ✓";
    setTimeout(() => {
      btnEl.textContent = originalText;
    }, 1500);
  });
};

function updateRightSidebar(lat, lon, v, secInterp, exactStationObj) {
  document.getElementById("panelPointTitle").textContent = exactStationObj
    ? `Stasiun ${exactStationObj.id} (${exactStationObj.group})`
    : "Titik Interpolasi Basemap";
  document.getElementById("panelPointBadge").textContent = exactStationObj
    ? "Data Pengamatan Asli"
    : "Hasil Interpolasi IDW";

  const resultantITRF = Math.hypot(v.itrf_ew, v.itrf_ns);
  const azimuthDeg =
    ((Math.atan2(v.itrf_ew, v.itrf_ns) * 180) / Math.PI + 360) % 360;

  document.getElementById("panelMainMag").textContent =
    `${resultantITRF.toFixed(2)} mm/thn`;
  document.getElementById("panelSubDesc").textContent =
    `Resultan terhadap ITRF 2014 (Azimut ${azimuthDeg.toFixed(1)}°)`;

  document.getElementById("infoLon").textContent = `${lon.toFixed(7)}°`;
  document.getElementById("infoLat").textContent = `${lat.toFixed(7)}°`;
  document.getElementById("infoNearest").textContent =
    `${secInterp.nearest.id} (${secInterp.distanceKm.toFixed(1)} km)`;

  document.getElementById("valItrfEW").textContent = `${fmtNum(v.itrf_ew)} mm`;
  document.getElementById("valItrfNS").textContent = `${fmtNum(v.itrf_ns)} mm`;
  document.getElementById("valSundaEW").textContent =
    `${fmtNum(v.sunda_ew)} mm`;
  document.getElementById("valSundaNS").textContent =
    `${fmtNum(v.sunda_ns)} mm`;

  [1, 2, 3, 4, 5].forEach((ep) => {
    document.getElementById(`pg${ep}EW`).textContent =
      `${fmtNum(v[`pg${ep}_ew`])} ${VISDIS_UNIT}`;
    document.getElementById(`pg${ep}NS`).textContent =
      `${fmtNum(v[`pg${ep}_ns`])} ${VISDIS_UNIT}`;
  });
}

// ============================================================================
// 7. KONTROL INTERAKTIF SIDEBAR KIRI, ZOOM & MODAL CONTACT
// ============================================================================
document.getElementById("stationSelect").addEventListener("change", (e) => {
  const st = stationsData.find((s) => s.id === e.target.value);
  if (st) {
    map.flyTo([st.lat, st.lon], 9, { duration: 1.0 });
    handlePointSelection(st.lat, st.lon, st);
  }
});

document.getElementById("epochSelect").addEventListener("change", (e) => {
  currentEpoch = e.target.value;
  renderPostSeismicVectors();
  document.querySelectorAll(".post-seismic-table .shift-row").forEach((row) => {
    row.classList.toggle("active-epoch", row.dataset.epoch === currentEpoch);
  });
  // Jika sudah ada titik yang diklik, perbarui pop-up secara langsung
  if (lastSelection) {
    handlePointSelection(
      lastSelection.lat,
      lastSelection.lon,
      lastSelection.exactStationObj,
    );
  }
});

document.getElementById("toggleStations").addEventListener("change", (e) => {
  if (e.target.checked) map.addLayer(stationLayerGroup);
  else map.removeLayer(stationLayerGroup);
});

document.getElementById("toggleAOI").addEventListener("change", (e) => {
  if (e.target.checked) map.addLayer(aoiLayerGroup);
  else map.removeLayer(aoiLayerGroup);
});

const vectorLayerMap = {
  itrf: vectorItrfLayerGroup,
  sunda: vectorSundaLayerGroup,
  post: vectorPostLayerGroup,
};

document.querySelectorAll(".vector-chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    const type = btn.dataset.vector;
    const targetLayer = vectorLayerMap[type];
    if (!targetLayer) return;

    const isNowActive = btn.classList.toggle("active");
    if (isNowActive) {
      map.addLayer(targetLayer);
    } else {
      map.removeLayer(targetLayer);
    }
  });
});

document
  .getElementById("btnZoomIn")
  .addEventListener("click", () => map.zoomIn());
document
  .getElementById("btnZoomOut")
  .addEventListener("click", () => map.zoomOut());

const contactModal = document.getElementById("contactModal");
document.getElementById("btnContact").addEventListener("click", () => {
  contactModal.classList.remove("hidden");
});
document.getElementById("closeModal").addEventListener("click", () => {
  contactModal.classList.add("hidden");
});
contactModal.addEventListener("click", (e) => {
  if (e.target === contactModal) contactModal.classList.add("hidden");
});

// Jalankan pemuatan seluruh data asli
// Listener Slider Skala Visual Vektor Panah
const vectorScaleSlider = document.getElementById("vectorScaleSlider");
const vectorScaleValue = document.getElementById("vectorScaleValue");

if (vectorScaleSlider) {
  vectorScaleSlider.addEventListener("input", (e) => {
    vectorScaleFactor = parseFloat(e.target.value);
    if (vectorScaleValue) {
      vectorScaleValue.textContent = `${vectorScaleFactor.toFixed(1)}×`;
    }
    renderSecularVectors();
    renderPostSeismicVectors();
    updateVectorScaleLegend();
  });
}

// ============================================================================
// SKALA REFERENSI VEKTOR DINAMIS (AKURAT 1:1 TERHADAP ZOOM & SLIDER)
// ============================================================================
function computeDynamicScaleBar(degPerUnit, candidateValues, maxPx = 115) {
  const center = map.getCenter();
  const pStart = map.latLngToContainerPoint([center.lat, center.lng]);

  // Pilih nilai bulat terbesar yang panjang pikselnya masih muat di sidebar
  for (const val of candidateValues) {
    const dLon = val * degPerUnit;
    const pEnd = map.latLngToContainerPoint([center.lat, center.lng + dLon]);
    const px = Math.abs(pEnd.x - pStart.x);
    if (px <= maxPx) {
      return { val, px: Math.max(12, px) };
    }
  }
  const fallbackVal = candidateValues[candidateValues.length - 1];
  const pEnd = map.latLngToContainerPoint([
    center.lat,
    center.lng + fallbackVal * degPerUnit,
  ]);
  return {
    val: fallbackVal,
    px: Math.min(maxPx, Math.max(12, Math.abs(pEnd.x - pStart.x))),
  };
}

function updateVectorScaleLegend() {
  const secBar = document.getElementById("scaleBarSecular");
  const secValEl = document.getElementById("scaleValSecular");
  const postBar = document.getElementById("scaleBarPost");
  const postValEl = document.getElementById("scaleValPost");
  if (!secBar || !postBar) return;

  // 1. Sekuler (skala 0.012 * vectorScaleFactor derajat per mm/thn)
  const secRef = computeDynamicScaleBar(
    0.012 * vectorScaleFactor,
    [100, 50, 30, 20, 10, 5, 2, 1],
    115,
  );
  secBar.style.width = `${secRef.px.toFixed(1)}px`;
  secValEl.textContent = `${secRef.val} mm/thn`;

  // 2. Pasca Gempa (skala 0.075 * vectorScaleFactor derajat per unit visdis)
  const postRef = computeDynamicScaleBar(
    0.075 * vectorScaleFactor,
    [20, 10, 5, 2, 1, 0.5, 0.2],
    115,
  );
  postBar.style.width = `${postRef.px.toFixed(1)}px`;
  postValEl.textContent = `${postRef.val} ${VISDIS_UNIT}`;
}

// Perbarui otomatis setiap kali peta di-zoom atau digeser
map.on("zoomend moveend", updateVectorScaleLegend);

initAllData();

setTimeout(() => map.invalidateSize(), 250);
window.addEventListener("resize", () => map.invalidateSize());
