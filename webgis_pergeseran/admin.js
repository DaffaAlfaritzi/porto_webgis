// ============================================================================
// KONFIGURASI SUPABASE (Ganti dengan Project URL & anon/publishable key Anda)
// ============================================================================
const SUPABASE_URL = "https://cjwhsnuzbszsstcxdwig.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable__cYwKbiU0VL2QXHd0f52Cw_rObK0DYm";

const isSupabaseConfigured =
  Boolean(SUPABASE_URL && SUPABASE_ANON_KEY) &&
  !SUPABASE_URL.includes("GANTI_DENGAN") &&
  !SUPABASE_ANON_KEY.includes("GANTI_DENGAN");

const supabaseClient =
  isSupabaseConfigured && window.supabase
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

// ============================================================================
// 1. MUAT TITIK TAMBAHAN DARI SUPABASE (DIPANGGIL OTOMATIS OLEH script.js)
// ============================================================================
window.loadSupabaseCustomStations = async function () {
  if (!supabaseClient) {
    console.warn("Supabase belum dikonfigurasi. Hanya memuat 125 titik dasar.");
    return;
  }

  try {
    const { data, error } = await supabaseClient
      .from("custom_stations")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    const mapped = (data || []).map((row) => ({
      dbId: row.id,
      id: row.station_id,
      group: row.source_group || "Upload Admin",
      isCustom: true,
      lon: Number(row.lon),
      lat: Number(row.lat),
      itrf_ew: Number(row.itrf_ew),
      itrf_ns: Number(row.itrf_ns),
      sig_e: Number(row.sig_e || 0),
      sig_n: Number(row.sig_n || 0),
      corr: Number(row.corr || 0),
      sunda_ew: Number(row.sunda_ew),
      sunda_ns: Number(row.sunda_ns),
    }));

    window.WebGISBridge.setCustomStations(mapped);
  } catch (err) {
    console.error("Gagal mengambil data tambahan dari Supabase:", err);
  }
};

// ============================================================================
// 2. LOGIKA POPUP LOGIN & MINI DASHBOARD ADMIN
// ============================================================================
document.addEventListener("DOMContentLoaded", () => {
  const btnOpenAdmin = document.getElementById("btnOpenAdmin");
  const adminModal = document.getElementById("adminModal");
  const closeAdminModal = document.getElementById("closeAdminModal");
  const adminModalTitle = document.getElementById("adminModalTitle");
  const adminUserEmail = document.getElementById("adminUserEmail");
  const btnAdminLogout = document.getElementById("btnAdminLogout");

  const adminLoginView = document.getElementById("adminLoginView");
  const adminLoginForm = document.getElementById("adminLoginForm");
  const adminEmailInput = document.getElementById("adminEmail");
  const adminPassInput = document.getElementById("adminPassword");
  const adminLoginError = document.getElementById("adminLoginError");
  const btnAdminLoginSubmit = document.getElementById("btnAdminLoginSubmit");

  const adminDashboardView = document.getElementById("adminDashboardView");
  const adminStatusMsg = document.getElementById("adminStatusMsg");
  const btnDownloadTemplate = document.getElementById("btnDownloadTemplate");
  const dropZone = document.getElementById("dropZone");
  const fileInputITRF = document.getElementById("fileInputITRF");

  const previewContainer = document.getElementById("previewContainer");
  const previewSummary = document.getElementById("previewSummary");
  const previewTableBody = document.getElementById("previewTableBody");
  const btnCancelPreview = document.getElementById("btnCancelPreview");
  const btnSaveToSupabase = document.getElementById("btnSaveToSupabase");

  const adminTotalCount = document.getElementById("adminTotalCount");
  const adminStationTableBody = document.getElementById(
    "adminStationTableBody",
  );
  const adminStationSearch = document.getElementById("adminStationSearch");
  const filterButtons = document.querySelectorAll(".admin-filter-btn");

  let parsedPreviewRows = [];
  let currentFilter = "all";

  // Variabel Peta Mini Leaflet
  let miniMap = null;
  let miniBaseLayer = null;
  let miniSavedLayer = null;
  let miniPreviewLayer = null;

  function showDashboardAlert(msg, type = "success") {
    adminStatusMsg.textContent = msg;
    adminStatusMsg.className = `admin-alert ${type}`;
    adminStatusMsg.classList.remove("hidden");
    setTimeout(() => {
      adminStatusMsg.classList.add("hidden");
    }, 5000);
  }

  // Inisialisasi & Update Peta Mini di dalam Dashboard
  function ensureMiniMap() {
    if (!miniMap) {
      miniMap = L.map("adminMiniMap", {
        center: [-0.55, 101.5],
        zoom: 5,
        zoomControl: true,
      });

      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
          attribution: "Esri",
          maxZoom: 18,
        },
      ).addTo(miniMap);

      miniBaseLayer = L.layerGroup().addTo(miniMap);
      miniSavedLayer = L.layerGroup().addTo(miniMap);
      miniPreviewLayer = L.layerGroup().addTo(miniMap);
    }

    setTimeout(() => {
      miniMap.invalidateSize();
      refreshMiniMapMarkers();
    }, 180);
  }

  function refreshMiniMapMarkers() {
    if (!miniMap || !window.WebGISBridge) return;
    miniBaseLayer.clearLayers();
    miniSavedLayer.clearLayers();
    miniPreviewLayer.clearLayers();

    const baseList = window.WebGISBridge.getBaseStations() || [];
    const customList = window.WebGISBridge.getCustomStations() || [];

    // 1. Titik Dasar (Biru Muda)
    baseList.forEach((st) => {
      L.circleMarker([st.lat, st.lon], {
        radius: 2.5,
        fillColor: "#38bdf8",
        color: "#ffffff",
        weight: 0.6,
        fillOpacity: 0.75,
      })
        .bindTooltip(`${st.id} (Dasar)`)
        .addTo(miniBaseLayer);
    });

    // 2. Titik Upload Tersimpan di Supabase (Hijau Terang)
    customList.forEach((st) => {
      L.circleMarker([st.lat, st.lon], {
        radius: 5,
        fillColor: "#22c55e",
        color: "#ffffff",
        weight: 1.5,
        fillOpacity: 0.95,
      })
        .bindTooltip(`<strong>${st.id}</strong> (Tersimpan)`)
        .addTo(miniSavedLayer);
    });

    // 3. Titik Pratinjau Baru yang Belum Disimpan (Oranye Cerah)
    const validPreview = parsedPreviewRows.filter((r) => r.valid);
    const previewCoords = [];

    validPreview.forEach((r) => {
      previewCoords.push([r.lat, r.lon]);
      L.circleMarker([r.lat, r.lon], {
        radius: 6.5,
        fillColor: "#f97316",
        color: "#ffffff",
        weight: 2,
        fillOpacity: 1,
      })
        .bindTooltip(`<strong>${r.station_id}</strong> (Baru - Siap Simpan)`)
        .addTo(miniPreviewLayer);
    });

    if (previewCoords.length === 1) {
      miniMap.setView(previewCoords[0], 8);
    } else if (previewCoords.length > 1) {
      miniMap.fitBounds(previewCoords, { padding: [30, 30], maxZoom: 8 });
    }
  }

  // Render Tabel Daftar Seluruh Titik
  function renderStationListTable() {
    if (!window.WebGISBridge) return;
    const baseList = window.WebGISBridge.getBaseStations() || [];
    const customList = window.WebGISBridge.getCustomStations() || [];

    // Tampilkan titik hasil upload di paling atas agar langsung terlihat dosen
    let combined = [...customList, ...baseList];
    adminTotalCount.textContent = combined.length;

    if (currentFilter === "custom") {
      combined = combined.filter((st) => st.isCustom);
    } else if (currentFilter === "base") {
      combined = combined.filter((st) => !st.isCustom);
    }

    const q = (adminStationSearch.value || "").trim().toLowerCase();
    if (q) {
      combined = combined.filter(
        (st) =>
          st.id.toLowerCase().includes(q) ||
          (st.group && st.group.toLowerCase().includes(q)),
      );
    }

    adminStationTableBody.innerHTML = "";

    if (combined.length === 0) {
      adminStationTableBody.innerHTML = `
        <tr>
          <td colspan="6" class="table-empty-cell">Belum ada data pada filter ini.</td>
        </tr>`;
      return;
    }

    combined.forEach((st) => {
      const tr = document.createElement("tr");
      tr.className = "clickable-row";
      tr.innerHTML = `
        <td><strong>${st.id}</strong></td>
        <td class="mono-cell">${st.lon.toFixed(4)}, ${st.lat.toFixed(4)}</td>
        <td class="mono-cell">${st.itrf_ew.toFixed(2)}, ${st.itrf_ns.toFixed(2)}</td>
        <td class="mono-cell">${st.sunda_ew.toFixed(2)}, ${st.sunda_ns.toFixed(2)}</td>
        <td>
          <span class="src-badge ${st.isCustom ? "custom" : "base"}">
            ${st.isCustom ? "Upload Admin" : "Data Dasar"}
          </span>
        </td>
        <td>
          ${
            st.isCustom
              ? `<button type="button" class="btn-delete-row" data-dbid="${st.dbId}" data-stid="${st.id}">Hapus</button>`
              : `<span class="locked-lbl">Bawaan</span>`
          }
        </td>
      `;

      // Klik baris untuk langsung memfokuskan peta mini ke titik tersebut
      tr.addEventListener("click", (e) => {
        if (e.target.closest(".btn-delete-row")) return;
        if (miniMap) {
          miniMap.flyTo([st.lat, st.lon], 8, { duration: 0.6 });
        }
      });

      adminStationTableBody.appendChild(tr);
    });
  }

  // Pindah antara Tampilan Login & Dashboard
  function showView(isLoggedIn, email = "") {
    if (isLoggedIn) {
      adminLoginView.classList.add("hidden");
      adminDashboardView.classList.remove("hidden");
      adminModalTitle.textContent = "Dashboard Kelola & Upload Data GNSS";
      adminUserEmail.textContent = email;
      adminUserEmail.classList.remove("hidden");
      btnAdminLogout.classList.remove("hidden");
      renderStationListTable();
      ensureMiniMap();
    } else {
      adminDashboardView.classList.add("hidden");
      adminLoginView.classList.remove("hidden");
      adminModalTitle.textContent = "Login Admin Data GNSS";
      adminUserEmail.classList.add("hidden");
      btnAdminLogout.classList.add("hidden");
      adminLoginError.classList.add("hidden");
    }
  }

  // Buka & Tutup Modal Admin
  async function openAdminModal() {
    adminModal.classList.remove("hidden");

    if (!supabaseClient) {
      showView(false);
      adminLoginError.textContent =
        "Konfigurasi SUPABASE_URL dan SUPABASE_ANON_KEY di admin.js belum diisi.";
      adminLoginError.classList.remove("hidden");
      return;
    }

    const {
      data: { session },
    } = await supabaseClient.auth.getSession();

    if (session && session.user) {
      showView(true, session.user.email);
    } else {
      showView(false);
    }
  }

  function closeModal() {
    adminModal.classList.add("hidden");
  }

  if (btnOpenAdmin) btnOpenAdmin.addEventListener("click", openAdminModal);
  if (closeAdminModal) closeAdminModal.addEventListener("click", closeModal);
  if (adminModal) {
    adminModal.addEventListener("click", (e) => {
      if (e.target === adminModal) closeModal();
    });
  }

  // Proses Login Admin ke Supabase Auth
  if (adminLoginForm) {
    adminLoginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!supabaseClient) return;

      adminLoginError.classList.add("hidden");
      btnAdminLoginSubmit.disabled = true;
      btnAdminLoginSubmit.textContent = "Memeriksa akun...";

      const { data, error } = await supabaseClient.auth.signInWithPassword({
        email: adminEmailInput.value.trim(),
        password: adminPassInput.value,
      });

      btnAdminLoginSubmit.disabled = false;
      btnAdminLoginSubmit.textContent = "Masuk ke Dashboard Data";

      if (error) {
        console.error("Detail error login Supabase:", error);
        adminLoginError.textContent = `Login gagal: ${error.message}`;
        adminLoginError.classList.remove("hidden");
        return;
      }

      adminPassInput.value = "";
      showView(true, data.user.email);
    });
  }

  // Proses Logout
  if (btnAdminLogout) {
    btnAdminLogout.addEventListener("click", async () => {
      if (supabaseClient) await supabaseClient.auth.signOut();
      resetPreview();
      showView(false);
    });
  }

  // ==========================================================================
  // 3. DOWNLOAD TEMPLATE ITRF 2014 (SESUAI FORMAT 2-H1.d)
  // ==========================================================================
  if (btnDownloadTemplate) {
    btnDownloadTemplate.addEventListener("click", () => {
      const sampleText = [
        "# Template Format Standar ITRF 2014 (8 kolom dipisahkan spasi/tab)",
        "# Urutan: Lon  Lat  Ve(mm/thn)  Vn(mm/thn)  SigE  SigN  Corr  ID_Stasiun",
        "# Hapus baris contoh di bawah ini dan ganti dengan data stasiun baru Anda",
        "105.31450    -5.35820     24.85000     -6.42000    0.25000    0.14000    0    ITRA",
        "104.75620    -2.97610     25.12000     -5.21000    0.31000    0.16000    0    PLBG",
      ].join("\n");

      const blob = new Blob([sampleText], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "template_ITRF2014.d";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  }

  // ==========================================================================
  // 4. DRAG & DROP + PARSER VALIDASI FORMAT ITRF 2014
  // ==========================================================================
  function parseITRFFileText(rawText) {
    const lines = rawText.split(/\r?\n/);
    const results = [];

    lines.forEach((rawLine, index) => {
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("//")) {
        return;
      }

      const cols = trimmed.split(/[\s,;]+/).filter(Boolean);

      // Lewati baris header jika pengguna mengunggah CSV yang punya judul kolom
      if (
        index === 0 &&
        isNaN(Number(cols[0])) &&
        /lon|bujur|x/i.test(cols[0])
      ) {
        return;
      }

      if (cols.length < 8) {
        results.push({
          valid: false,
          lineNo: index + 1,
          station_id: cols[cols.length - 1] || `Baris ${index + 1}`,
          errorMsg: `Jumlah kolom ${cols.length}/8 (tidak sesuai format ITRF 2014)`,
        });
        return;
      }

      const lon = parseFloat(cols[0]);
      const lat = parseFloat(cols[1]);
      const itrf_ew = parseFloat(cols[2]);
      const itrf_ns = parseFloat(cols[3]);
      const sig_e = parseFloat(cols[4]);
      const sig_n = parseFloat(cols[5]);
      const corr = parseFloat(cols[6]);
      const station_id = cols[7].trim();

      if (
        [lon, lat, itrf_ew, itrf_ns, sig_e, sig_n, corr].some((n) =>
          Number.isNaN(n),
        )
      ) {
        results.push({
          valid: false,
          lineNo: index + 1,
          station_id: station_id || `Baris ${index + 1}`,
          errorMsg: "Kolom 1–7 harus berupa angka valid",
        });
        return;
      }

      if (lon < -180 || lon > 180 || lat < -90 || lat > 90) {
        results.push({
          valid: false,
          lineNo: index + 1,
          station_id,
          errorMsg: "Koordinat Lon/Lat di luar rentang geografis",
        });
        return;
      }

      // Hitung estimasi Sundaland otomatis agar konsisten dengan model IDW
      const sunda = window.WebGISBridge.estimateSundalandFromITRF(
        lat,
        lon,
        itrf_ew,
        itrf_ns,
      );

      results.push({
        valid: true,
        lineNo: index + 1,
        station_id,
        lon,
        lat,
        itrf_ew,
        itrf_ns,
        sig_e,
        sig_n,
        corr,
        sunda_ew: Number(sunda.sunda_ew.toFixed(5)),
        sunda_ns: Number(sunda.sunda_ns.toFixed(5)),
      });
    });

    return results;
  }

  function renderPreviewTable() {
    const validCount = parsedPreviewRows.filter((r) => r.valid).length;
    const errorCount = parsedPreviewRows.length - validCount;

    previewSummary.innerHTML = `Terbaca <strong>${parsedPreviewRows.length}</strong> baris: <span class="txt-valid">${validCount} valid</span>${
      errorCount > 0 ? `, <span class="txt-err">${errorCount} error</span>` : ""
    }`;

    previewTableBody.innerHTML = "";
    parsedPreviewRows.forEach((r) => {
      const tr = document.createElement("tr");
      tr.className = r.valid ? "row-valid" : "row-error";
      tr.innerHTML = `
        <td><strong>${r.station_id}</strong></td>
        <td class="mono-cell">${r.valid ? `${r.lon.toFixed(4)}, ${r.lat.toFixed(4)}` : "-"}</td>
        <td class="mono-cell">${r.valid ? `${r.itrf_ew.toFixed(2)}, ${r.itrf_ns.toFixed(2)}` : "-"}</td>
        <td>
          ${
            r.valid
              ? `<span class="status-pill ok">Valid</span>`
              : `<span class="status-pill err" title="${r.errorMsg}">${r.errorMsg}</span>`
          }
        </td>
      `;
      previewTableBody.appendChild(tr);
    });

    btnSaveToSupabase.disabled = validCount === 0;
    previewContainer.classList.remove("hidden");
    refreshMiniMapMarkers();
  }

  function resetPreview() {
    parsedPreviewRows = [];
    fileInputITRF.value = "";
    previewTableBody.innerHTML = "";
    previewContainer.classList.add("hidden");
    refreshMiniMapMarkers();
  }

  function handleSelectedFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      parsedPreviewRows = parseITRFFileText(String(e.target.result || ""));
      if (parsedPreviewRows.length === 0) {
        showDashboardAlert(
          "File kosong atau tidak berisi baris data yang terbaca.",
          "error",
        );
        return;
      }
      renderPreviewTable();
    };
    reader.readAsText(file);
  }

  if (dropZone && fileInputITRF) {
    dropZone.addEventListener("click", () => fileInputITRF.click());
    fileInputITRF.addEventListener("change", (e) =>
      handleSelectedFile(e.target.files[0]),
    );

    dropZone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropZone.classList.add("drag-over");
    });

    dropZone.addEventListener("dragleave", () => {
      dropZone.classList.remove("drag-over");
    });

    dropZone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropZone.classList.remove("drag-over");
      handleSelectedFile(e.dataTransfer.files[0]);
    });
  }

  if (btnCancelPreview) {
    btnCancelPreview.addEventListener("click", resetPreview);
  }

  // ==========================================================================
  // 5. SIMPAN KE SUPABASE & HAPUS TITIK
  // ==========================================================================
  if (btnSaveToSupabase) {
    btnSaveToSupabase.addEventListener("click", async () => {
      if (!supabaseClient) return;
      const validRows = parsedPreviewRows.filter((r) => r.valid);
      if (validRows.length === 0) return;

      btnSaveToSupabase.disabled = true;
      btnSaveToSupabase.textContent = "Menyimpan...";

      const payload = validRows.map((r) => ({
        station_id: r.station_id,
        lon: r.lon,
        lat: r.lat,
        itrf_ew: r.itrf_ew,
        itrf_ns: r.itrf_ns,
        sig_e: r.sig_e,
        sig_n: r.sig_n,
        corr: r.corr,
        sunda_ew: r.sunda_ew,
        sunda_ns: r.sunda_ns,
        source_group: "Upload Admin",
      }));

      const { error } = await supabaseClient
        .from("custom_stations")
        .insert(payload);

      btnSaveToSupabase.disabled = false;
      btnSaveToSupabase.textContent = "Simpan ke Peta";

      if (error) {
        showDashboardAlert(
          `Gagal menyimpan ke database: ${error.message}`,
          "error",
        );
        return;
      }

      // Muat ulang titik dari Supabase → otomatis update peta utama, IDW, & peta mini
      await window.loadSupabaseCustomStations();
      resetPreview();
      renderStationListTable();
      refreshMiniMapMarkers();
      showDashboardAlert(
        `Berhasil! ${validRows.length} titik baru telah tersimpan dan langsung terplot di peta.`,
        "success",
      );
    });
  }

  // Hapus Titik dari Supabase
  if (adminStationTableBody) {
    adminStationTableBody.addEventListener("click", async (e) => {
      const delBtn = e.target.closest(".btn-delete-row");
      if (!delBtn || !supabaseClient) return;

      const dbId = delBtn.dataset.dbid;
      const stId = delBtn.dataset.stid;

      if (
        !confirm(`Hapus titik stasiun "${stId}" secara permanen dari peta?`)
      ) {
        return;
      }

      delBtn.disabled = true;
      delBtn.textContent = "...";

      const { error } = await supabaseClient
        .from("custom_stations")
        .delete()
        .eq("id", dbId);

      if (error) {
        delBtn.disabled = false;
        delBtn.textContent = "Hapus";
        showDashboardAlert(`Gagal menghapus titik: ${error.message}`, "error");
        return;
      }

      await window.loadSupabaseCustomStations();
      renderStationListTable();
      refreshMiniMapMarkers();
      showDashboardAlert(
        `Titik stasiun "${stId}" berhasil dihapus.`,
        "success",
      );
    });
  }

  // Filter & Pencarian Tabel Daftar Titik
  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentFilter = btn.dataset.filter;
      renderStationListTable();
    });
  });

  if (adminStationSearch) {
    adminStationSearch.addEventListener("input", renderStationListTable);
  }
});
