document.addEventListener("DOMContentLoaded", () => {
  const navbar = document.getElementById("navbar");
  const navToggle = document.getElementById("navToggle");
  const navMenu = document.getElementById("navMenu");

  const openContactBtn = document.getElementById("openContactModal");
  const closeContactBtn = document.getElementById("closeContactModal");
  const contactModal = document.getElementById("contactModal");

  const copyEmailBtn = document.getElementById("copyEmailBtn");
  const webgisLink = document.getElementById("webgisLink");
  const scholarLink = document.getElementById("scholarLink");
  const toast = document.getElementById("toastNotification");

  // 1 & 2. Siklus Animasi Teks Kiri & Kanan (Lebih Lambat & Berulang Otomatis)
  const heroContainer = document.querySelector(".hero-container");
  const splitElements = document.querySelectorAll("[data-split-chars]");
  const roleSubEl = document.getElementById("roleSubText");

  // Pengaturan durasi (ubah angka ini jika ingin lebih cepat/lambat)
  const CHAR_STAGGER = 48; // Jeda antar huruf saat masuk (ms) — sebelumnya 26ms
  const EXIT_STAGGER = 16; // Jeda antar huruf saat keluar (ms)
  const HOLD_DURATION = 3500; // Lama teks diam terbaca sebelum mengulang (3,5 detik)

  // Delay awal per baris: [Nama, Gelar, Peneliti Super] agar kiri & kanan harmonis
  const lineBaseDelays = [200, 580, 420];

  splitElements.forEach((el, lineIdx) => {
    const rawText = el.textContent.trim();
    el.textContent = "";
    const baseDelay = lineBaseDelays[lineIdx] ?? 200 + lineIdx * 280;

    [...rawText].forEach((char, charIdx) => {
      const span = document.createElement("span");
      span.className = "char";
      span.textContent = char === " " ? "\u00A0" : char;
      span.style.setProperty(
        "--char-delay",
        `${baseDelay + charIdx * CHAR_STAGGER}ms`,
      );
      span.style.setProperty("--exit-delay", `${charIdx * EXIT_STAGGER}ms`);
      el.appendChild(span);
    });
  });

  let decodeInterval;
  function runDecodeAnimation() {
    if (!roleSubEl) return;
    const targetText =
      roleSubEl.dataset.targetText || roleSubEl.textContent.trim();
    const glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%*";
    let iteration = 0;

    clearInterval(decodeInterval);
    decodeInterval = setInterval(() => {
      roleSubEl.textContent = targetText
        .split("")
        .map((letter, index) => {
          if (letter === " ") return " ";
          if (index < iteration) return targetText[index];
          return glyphs[Math.floor(Math.random() * glyphs.length)];
        })
        .join("");

      if (iteration >= targetText.length) {
        clearInterval(decodeInterval);
        roleSubEl.textContent = targetText;
      }
      iteration += 0.35; // Lebih halus & santai (sebelumnya 0.6)
    }, 50); // Kecepatan acak huruf 50ms (sebelumnya 28ms)
  }

  function startHeroTextCycle() {
    if (!heroContainer) return;

    // Reset kelas lalu jalankan fase masuk
    heroContainer.classList.remove("is-exiting", "is-entering");
    void heroContainer.offsetWidth; // Memicu restart animasi CSS dengan bersih
    heroContainer.classList.add("is-entering");

    // Jalankan decode "Paranormal Gempa" setelah "Peneliti Super" mulai muncul
    setTimeout(runDecodeAnimation, 850);

    // Tunggu animasi masuk selesai (~2.8 detik) + waktu baca (HOLD_DURATION)
    setTimeout(scheduleExit, 2800 + HOLD_DURATION);
  }

  function scheduleExit() {
    // Tunda pengulangan jika tab sedang tidak aktif atau modal Contact sedang dibuka
    if (document.hidden || !contactModal.hidden) {
      setTimeout(scheduleExit, 1500);
      return;
    }

    heroContainer.classList.remove("is-entering");
    heroContainer.classList.add("is-exiting");

    // Tunggu fase keluar selesai (~1.1 detik), lalu mulai fase masuk lagi
    setTimeout(startHeroTextCycle, 1150);
  }

  // Jalankan siklus pertama kali (selalu aktif berulang)
  startHeroTextCycle();

  // 3. Subtle 3D Mouse Parallax di Hero (Desktop)
  const heroSection = document.getElementById("home");
  const parallaxItems = document.querySelectorAll("[data-parallax]");

  if (heroSection && window.matchMedia("(min-width: 993px)").matches) {
    heroSection.addEventListener("mousemove", (e) => {
      const xRatio = (e.clientX / window.innerWidth - 0.5) * 2;
      const yRatio = (e.clientY / window.innerHeight - 0.5) * 2;

      parallaxItems.forEach((item) => {
        const speed = Number(item.dataset.parallax) || 0;
        const moveX = xRatio * speed;
        const moveY = yRatio * (speed * 0.7);

        if (item.classList.contains("glow-orb")) {
          item.style.transform = `translate(calc(-50% + ${moveX}px), calc(-50% + ${moveY}px))`;
        } else {
          item.style.transform = `translate3d(${moveX}px, ${moveY}px, 0)`;
        }
      });
    });

    heroSection.addEventListener("mouseleave", () => {
      parallaxItems.forEach((item) => {
        if (item.classList.contains("glow-orb")) {
          item.style.transform = "translate(-50%, -50%)";
        } else {
          item.style.transform = "translate3d(0, 0, 0)";
        }
      });
    });
  }

  let toastTimer;
  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 2800);
  }

  // Efek latar navbar saat halaman di-scroll
  window.addEventListener("scroll", () => {
    if (window.scrollY > 24) {
      navbar.classList.add("scrolled");
    } else {
      navbar.classList.remove("scrolled");
    }
  });

  // Toggle menu mobile
  navToggle.addEventListener("click", () => {
    const isOpen = navMenu.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });

  // Buka popup modal Contact
  function openModal() {
    navMenu.classList.remove("open");
    navToggle.setAttribute("aria-expanded", "false");
    contactModal.hidden = false;
    requestAnimationFrame(() => {
      contactModal.classList.add("active");
    });
    document.body.style.overflow = "hidden";
  }

  // Tutup popup modal Contact
  function closeModal() {
    contactModal.classList.remove("active");
    setTimeout(() => {
      contactModal.hidden = true;
    }, 240);
    document.body.style.overflow = "";
  }

  openContactBtn.addEventListener("click", openModal);
  closeContactBtn.addEventListener("click", closeModal);

  contactModal.addEventListener("click", (e) => {
    if (e.target === contactModal) {
      closeModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !contactModal.hidden) {
      closeModal();
    }
  });

  // Salin Email
  copyEmailBtn.addEventListener("click", async () => {
    const email = copyEmailBtn.dataset.email;
    try {
      await navigator.clipboard.writeText(email);
      copyEmailBtn.textContent = "Tersalin!";
      showToast("Alamat email berhasil disalin.");
      setTimeout(() => {
        copyEmailBtn.textContent = "Salin";
      }, 2000);
    } catch {
      showToast("Gagal menyalin email.");
    }
  });

  // Placeholder WebGIS Deformasi
  webgisLink.addEventListener("click", (e) => {
    if (webgisLink.getAttribute("href") === "#webgis-deformasi") {
      e.preventDefault();
      navMenu.classList.remove("open");
      showToast("WebGIS Deformasi sedang dalam tahap pengembangan.");
    }
  });

  // Placeholder Google Scholar jika URL asli belum diisi
  scholarLink.addEventListener("click", (e) => {
    if (scholarLink.getAttribute("href") === "#") {
      e.preventDefault();
      showToast("Tautan Google Scholar belum ditambahkan.");
    }
  });
  // 10. Scroll Halus saat Indikator "SCROLL" di Hero Diklik
  const scrollIndicator = document.querySelector(".scroll-indicator");
  const aboutSection = document.getElementById("about");
  if (scrollIndicator && aboutSection) {
    scrollIndicator.style.cursor = "pointer";
    scrollIndicator.addEventListener("click", () => {
      aboutSection.scrollIntoView({ behavior: "smooth" });
    });
  }

  // 11. Animasi Muncul Halus saat Section 2 Masuk ke Layar
  const revealItems = document.querySelectorAll(".reveal-item");
  if (revealItems.length > 0) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 },
    );

    revealItems.forEach((item, idx) => {
      item.style.transitionDelay = `${Math.min(idx * 75, 400)}ms`;
      revealObserver.observe(item);
    });
  }
});
