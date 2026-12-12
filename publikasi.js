document.addEventListener("DOMContentLoaded", () => {
  const pubListEl = document.getElementById("pubList");
  const pubCounterEl = document.getElementById("pubCounter");
  const pubSearchInput = document.getElementById("pubSearchInput");

  if (!pubListEl) return;

  // ==========================================================
  // DATA PUBLIKASI RISET (Data Dummy Sementara)
  // Cara menambah riset: cukup tambahkan objek { title, youtubeUrl } baru di bawah.
  // Nomor urut dan jumlah total akan terhitung otomatis.
  // ==========================================================
  const publicationsData = [
    {
      title:
        "Evidence of postseismic deformation signal of the 2007 M8. 5 Bengkulu earthquake and the 2012 M8. 6 Indian Ocean earthquake in Southern Sumatra, Indonesia, based on GPS data",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Geodetic slip rate and locking depth of east Semangko Fault derived from GPS measurement",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Source of the 2019 Mw6. 9 Banten Intraslab earthquake modelled with GPS data inversion",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Determination of Euler pole parameters for Sundaland plate based on updated GNSS observations in Sumatra, Indonesia",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Perubahan kecepatan subduksi lempeng Indo-Australia terhadap lempeng Sundaland akibat gempa bumi Samudera Hindia tahun 2016",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Segmentation of sumatran fault zone in tanggamus district, lampung based on GPS displacement and SRTM data",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Monitoring ground deformation of Sinabung volcano eruption 2018-2019 using DInSAR technique and GPS data",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title: "Klasifikasi Parameter Penyebab Kemacetan Jalan Kolektor",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Association between surface air temperature and land use on the campus scale",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Monitoring deformation of Anak Krakatoa Volcano using differential interferometry synthetic aperture radar (DInSAR) method",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Present-day Crustal Deformation in West Sumatra After Series of Sumatran Great Earthquake from 2004-2010",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Source of the 2019 Mw 6.9 Banten intraslab earthquake modelled with GPS data inversion. Geodesy and Geodynamics, 12 (4), 308–314",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Impact of baseline length on uncertainty in static relative GNSS positioning",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Analysis of presumed land subsidence in the cities of Lampung Province using InSAR and GNSS data",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Analysis of southern segment of Sumatran Fault monitoring bench mark as preliminary approach in updating earthquake hazard map",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "GNSS velocity and strain field in the northern Sumatra 15 years after the 2004 M9. 2 Sumatra Andaman earthquake",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Slip Rate of Kumering Fault in Lampung Province Calculated from GPS Data from 2007 to 2021",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Assessing land subsidence from anthropogenic activity in Northern Sumatra, Indonesia revealed using SAR interferometry",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Penentuan Titik IGS sebagai Titik Ikat dalam Pengolahan Data GNSS untuk Studi Geodinamika di Pulau Sumatra",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Geodetic slip rate and locking depth of East Semangko Fault derived from GPS measurement. Geodesy and Geodynamics, 11 (3), 222–228",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title: "Multipurpose cadastre for campus room appraisal",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Present-day crustal deformation in central Sumatra, Indonesia derived from GNSS observation and tectonic implications",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Assessing Recent Land Subsidence in Bandar Lampung City, Indonesia through Time Series InSAR from 2015 to 2023",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Application of Multipurpose Cadastre to Evaluate Energy Security of Land Parcel (Case Study: Gedung A and Gedung B, Institut Teknologi Sumatra)",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Analisis Deformasi di Lampung dan Selat Sunda berdasarkan Data GNSS tahun 2018 hingga 2021",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Determining The Location of Land Subsidence Observation Points Based on Lithological Data and Land Cover Changes in Lampung Province",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Analisis pentingnya gempa bumi sebagai faktor pemicu kejadian gerakan tanah di Lampung Barat",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Optimal bench mark distribution to monitor southern segment of Sumatran Fault",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Coseismic slip distribution of the 2020 MW 6.8 Bengkulu earthquake derived from the GNSS observations",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Recent Analysis of Land Subsidence Rates in Medan, Indonesia, Using Timeseries InSAR from 2015–2023",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Segmentasi Sesar Semangko Timur menggunakan Pengukuran Fotogrametri",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Evaluation of interpolation methods for GNSS velocities in crustal deformation: A case study on strain rate calculation in the southern Sumatra",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Uji Signifikansi Stasiun GPS Kontinu dan Periodik dalam Identifikasi Pergerakan Koseismik",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title: "Coherence Analysis of Sentinel-1A Images in Various Land Covers",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Zoning determination analysis of new student admissions using N-dimensional Euclidean distance",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Identification of capable fault location around mount betung area based on GPS strain data",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Penentuan Lokasi Stasiun Komunikasi Pemberitahuan Tsunami Berdasarkan Waktu Tiba Tsunami Selat Sunda Tahun 2018",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Earthquake potential and seismic hazard in Southern Sumatra, Indonesia: insights from different GNSS velocity sets",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Vertical velocity analysis of Sumatra Island corrected by postseismic deformation and fault-locking elastic effects",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Preliminary Estimation Slip Rate along the Manna Fault in Sumatran Fault Zone, Indonesia Using Alos Palsar 1 Insar Data",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title: "Estimasi Slip Rate di Sesar Semangko menggunakan ALOS PALSAR 1",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Confined Aquifer Damage Analysis in Jakarta from Disaster Monitoring of Land Subsidence and Water Table Decline Correlation Data Inversion",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Perbandingan Kualitas InaCORS dan SuGAr untuk Studi Pemantauan Deformasi Kerak di Sumatera",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Pengaruh Waktu dan Jarak Tempuh ke Gerbang Tol terhadap Harga Tanah",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Karakteristik Geodinamika Periodik Di Provinsi Lampung Dari Pengukuran GNSS Kontinu Selama Satu Bulan Pada Tahun 2018",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "STUDI KAPABILITAS PERBANDINGAN SATELIT GPS, GLONASS DAN BEIDOU PADA DAERAH TERBUKA, SEDIKIT TERTUTUP DAN TERTUTUP",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Spatio-Temporal Analysis of Land Subsidence and Spatial Correspondence with Tidal Flood Occurrence in Eastern Coastal Sumatra",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Assessing Uncertainty of IGS Stations as Constrained References for Crustal Deformation Studies in Indonesia",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Corrigendum to: Impact of baseline length on uncertainty in static relative GNSS positioning",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Rapid magnitude estimation of the M W 7.1 2023 Mentawai earthquake using high-rate GNSS data",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title: "Analisis Regangan di Selat Sunda berdasarkan Data GNSS",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "PERHITUNGAN GAYABERAT LAUT RESOLUSI TINGGI DI PERAIRAN SUMATERA DARI SATELIT ALTIMETRI",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "COSEISMIC DEFORMATION OF THE 2020 BENGKULU MW 6.8 EARTHQUAKE USING INSAR DATA",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Using of N-Dimensional Euclidean Distance to Determine Location with Lack of Hospital with Health Social Security Agency Service",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "Kajian Metode Penentuan Akurasi GNSS Leveling menggunakan EGM 2008 di Wilayah Seluas 275 Hektar",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title:
        "KAPABILITAS TOTAL STATION UNTUK PEMANTAUAN KELAYAKAN STRUKTUR JEMBATAN BETON",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title: "PENENTUAN LOKASI PEMBANGUNAN BENCH MARK UNTUK PEMANTAUAN SESAR SUMATERA BAGIAN SELATAN",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title: "STUDI PERBANDINGAN ANOMALI GAYABERAT MODEL GEOPOTENSIAL GLOBAL EGM 2008 BERDASARKAN ANOMALI GAYABERAT TERESTRIS HASIL KOLOKASI KUADRAT TERKECIL DI PROVINSI LAMPUNG",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title: "Monitoring ground deformation of Sinabung volcano eruption 2018-2019 using DInSAR technique and GPS data",
      youtubeUrl: "https://www.youtube.com/",
    },
    {
      title: "RAPID MAGNITUDE ESTIMATION OF 2019 M6. 9 BANTEN EARTHQUAKE USING GNSS 1HZ",
      youtubeUrl: "https://www.youtube.com/",
    },
  ];

  function createYoutubeIcon() {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("pub-yt-icon");

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute(
      "d",
      "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z",
    );
    svg.appendChild(path);
    return svg;
  }

  function renderPublications(keyword = "") {
    const query = keyword.trim().toLowerCase();

    // Simpan nomor urut asli agar tetap konsisten saat difilter
    const filtered = publicationsData
      .map((item, idx) => ({ ...item, number: idx + 1 }))
      .filter((item) => item.title.toLowerCase().includes(query));

    // Perbarui penghitung total publikasi
    if (query) {
      pubCounterEl.textContent = `Menampilkan ${filtered.length} dari ${publicationsData.length} Publikasi`;
    } else {
      pubCounterEl.textContent = `Total: ${publicationsData.length} Publikasi`;
    }

    pubListEl.textContent = "";

    if (filtered.length === 0) {
      const emptyBox = document.createElement("div");
      emptyBox.className = "pub-empty";
      emptyBox.textContent = `Tidak ada publikasi yang cocok dengan kata kunci "${keyword}".`;
      pubListEl.appendChild(emptyBox);
      return;
    }

    filtered.forEach((item) => {
      const card = document.createElement("article");
      card.className = "pub-card";

      // Sisi Kiri: Nomor Urut (01, 02, ...)
      const numBadge = document.createElement("div");
      numBadge.className = "pub-number";
      numBadge.textContent = String(item.number).padStart(2, "0");

      // Tengah: Judul Publikasi
      const content = document.createElement("div");
      content.className = "pub-content";

      const titleEl = document.createElement("h2");
      titleEl.className = "pub-item-title";
      titleEl.textContent = item.title;
      content.appendChild(titleEl);

      // Sisi Kanan: Tombol YouTube (Tab Baru)
      const ytBtn = document.createElement("a");
      ytBtn.className = "pub-yt-btn";
      ytBtn.href = item.youtubeUrl;
      ytBtn.target = "_blank";
      ytBtn.rel = "noopener noreferrer";
      ytBtn.setAttribute(
        "aria-label",
        `Tonton penjelasan YouTube untuk ${item.title}`,
      );

      ytBtn.appendChild(createYoutubeIcon());

      const btnLabel = document.createElement("span");
      btnLabel.textContent = "Tonton di YouTube";
      ytBtn.appendChild(btnLabel);

      const arrow = document.createElement("span");
      arrow.className = "pub-yt-arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.innerHTML = "&#8599;";
      ytBtn.appendChild(arrow);

      card.append(numBadge, content, ytBtn);
      pubListEl.appendChild(card);
    });
  }

  // Render daftar awal
  renderPublications();

  // Filter real-time saat mengetik di kotak pencarian
  if (pubSearchInput) {
    pubSearchInput.addEventListener("input", (e) => {
      renderPublications(e.target.value);
    });
  }
});
