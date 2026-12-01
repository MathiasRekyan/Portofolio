/* ============================================================
   Konfigurasi & helper
   ============================================================ */
const NAMA = "Mathias Rekyan Arka Nugroho";
const EMAIL = "mathiasrekyan@gmail.com";
const MENU = [
  ["index.html", "Beranda"],
  ["tentang.html", "Tentang"],
  ["proyek.html", "Proyek"],
  ["pengalaman.html", "Pengalaman"],
  ["kontak.html", "Kontak"]
];

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const page = location.pathname.split("/").pop() || "index.html";
const header = $("header");
const footer = $("footer");

/* Status bersama: true sesaat setelah drag carousel agar klik tidak ikut terpicu */
let blockClick = false;

/* ============================================================
   Header, menu hamburger, footer
   ============================================================ */
header.innerHTML = `<div class="wrap">
  <a class="logo" href="index.html">${NAMA}</a>
  <button class="menu-btn" type="button" aria-label="Buka menu" aria-expanded="false" aria-controls="mainNav">
    <span></span><span></span><span></span>
  </button>
  <nav id="mainNav" aria-label="Menu utama">${MENU.map(([u, t]) =>
    `<a href="${u}"${u === page ? ' class="active" aria-current="page"' : ""}>${t}</a>`).join("")}</nav>
</div>`;

footer.innerHTML = `<div class="wrap">© ${new Date().getFullYear()} ${NAMA}</div>`;
$$("[data-nama]").forEach(e => (e.textContent = NAMA));

(function initMenu() {
  const btn = $(".menu-btn", header);
  const nav = $("nav", header);
  const isOpen = () => header.classList.contains("menu-open");
  const set = open => {
    header.classList.toggle("menu-open", open);
    btn.setAttribute("aria-expanded", open);
    btn.setAttribute("aria-label", open ? "Tutup menu" : "Buka menu");
  };

  btn.addEventListener("click", () => set(!isOpen()));
  nav.addEventListener("click", e => { if (e.target.closest("a")) set(false); }); // tutup setelah pilih menu
  document.addEventListener("click", e => { if (!header.contains(e.target)) set(false); }); // klik di luar menu
  document.addEventListener("keydown", e => {
    // hanya bereaksi bila menu memang terbuka (agar tidak mencuri fokus saat menutup dialog/viewer)
    if (e.key === "Escape" && isOpen()) { set(false); btn.focus(); }
  });
  matchMedia("(min-width: 721px)").addEventListener("change", e => { if (e.matches) set(false); });
})();

/* ============================================================
   Efek mengetik (hanya bila ada #typed)
   ============================================================ */
(function initTyped() {
  const el = $("#typed");
  if (!el) return;

  const roles = ["S1-Teknik Informatika", "Software Engineer"];
  let r = 0, c = 0, del = false;

  (function tick() {
    const w = roles[r];
    el.textContent = w.slice(0, c);
    if (!del && c === w.length) { del = true; return setTimeout(tick, 1600); }
    if (del && c === 0) { del = false; r = (r + 1) % roles.length; }
    c += del ? -1 : 1;
    setTimeout(tick, del ? 40 : 80);
  })();
})();

/* ============================================================
   Carousel sertifikat (marquee + drag) + lightbox gambar
   ============================================================ */
(function initCarousels() {
  const carousels = $$(".carousel");
  if (!carousels.length) return;

  /* lightbox untuk gambar sertifikat (PDF ditangani modal PDF di bawah) */
  const dlg = document.createElement("dialog");
  dlg.className = "lightbox";
  dlg.innerHTML = '<button class="close" type="button" aria-label="Tutup">&times;</button><img alt=""><p></p>';
  document.body.append(dlg);
  const bigImg = $("img", dlg);
  const cap = $("p", dlg);
  $(".close", dlg).addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

  /* satu listener global: telan klik yang muncul tepat setelah drag */
  window.addEventListener("click", e => {
    if (blockClick && e.target instanceof Element && e.target.closest(".carousel")) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    blockClick = false;
  }, true);

  const SPEED = 40; // px per detik
  /* true  = carousel diam bila OS meminta "reduced motion" (disarankan untuk aksesibilitas)
     false = carousel selalu berjalan; tetap bisa dijeda dengan hover atau digeser (drag) */
  const RESPECT_REDUCED_MOTION = false;
  const reduce = RESPECT_REDUCED_MOTION && matchMedia("(prefers-reduced-motion: reduce)").matches;

  carousels.forEach(c => {
    const track = $(".track", c);
    const originals = [...track.children];
    if (!originals.length) return;

    /* gambar gagal dimuat -> tandai slide kosong */
    track.addEventListener("error", e => {
      if (e.target.tagName === "IMG") e.target.closest(".slide")?.classList.add("empty");
    }, true);

    /* gandakan slide supaya putaran terlihat tanpa putus */
    const s0 = originals[0];
    const unit = originals.length * (s0.offsetWidth + parseFloat(getComputedStyle(s0).marginRight));
    const reps = Math.max(1, Math.ceil(Math.max(c.clientWidth, 720) / unit));
    for (let i = 0; i < reps * 2 - 1; i++) {
      originals.forEach(s => {
        const k = s.cloneNode(true);
        k.setAttribute("aria-hidden", "true");
        $("a", k)?.setAttribute("tabindex", "-1");
        track.append(k);
      });
    }

    /* animasi */
    const loop = track.scrollWidth / 2; // panjang satu putaran
    let x = 0, hover = false, focused = false, dragging = false, moved = false;
    let startX = 0, startPos = 0, pid = null, last = performance.now();

    const render = () => {
      x = ((x % loop) + loop) % loop; // wrap looping
      track.style.transform = `translate3d(${-x}px,0,0)`;
    };

    const tick = now => {
      const dt = Math.min(now - last, 50);
      last = now;
      if (!(dragging || hover || focused || reduce)) { x += SPEED * dt / 1000; render(); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    /* jeda saat hover (mouse) atau fokus keyboard */
    c.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") hover = true; });
    c.addEventListener("pointerleave", () => { hover = false; });
    c.addEventListener("focusin", e => { focused = e.target.matches(":focus-visible"); });
    c.addEventListener("focusout", () => { focused = false; });

    /* drag */
    track.addEventListener("pointerdown", e => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      dragging = true; moved = false;
      startX = e.clientX; startPos = x; pid = e.pointerId;
    });

    track.addEventListener("pointermove", e => {
      if (!dragging || e.pointerId !== pid) return;
      const dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 5) {
        moved = true;
        track.setPointerCapture(pid);
        track.classList.add("dragging");
      }
      if (moved) { x = startPos - dx; render(); }
    });

    const end = e => {
      if (!dragging || e.pointerId !== pid) return;
      dragging = false;
      track.classList.remove("dragging");
      if (moved) {
        blockClick = true;
        setTimeout(() => (blockClick = false), 0); // jangan menggantung bila klik tidak datang
      }
    };
    track.addEventListener("pointerup", end);
    track.addEventListener("pointercancel", end);
    track.addEventListener("dragstart", e => e.preventDefault());

    /* klik gambar -> lightbox (link PDF dibiarkan untuk modal PDF) */
    track.addEventListener("click", e => {
      const link = e.target.closest("a");
      if (!link || link.pathname.toLowerCase().endsWith(".pdf")) return;
      e.preventDefault();
      const slide = link.closest(".slide");
      if (slide.classList.contains("empty")) return;
      bigImg.src = link.href;
      bigImg.alt = $("img", link)?.alt || "";
      cap.innerHTML = $("figcaption", slide)?.innerHTML || "";
      dlg.showModal();
    });
  });
})();

/* ============================================================
   Modal PDF (hanya bila ada #pdfBox)
   ============================================================ */
(function initPdfModal() {
  const box = $("#pdfBox");
  if (!box) return;
  const frame = $("#pdfFrame");
  const openLink = $("#pdfOpen");
  const cap = $("#pdfCap");

  document.addEventListener("click", e => {
    const a = e.target.closest('a[href$=".pdf" i]');
    if (!a) return;
    e.preventDefault();

    /* caption: judul tebal + keterangan */
    const fc = $("figcaption", a.closest("figure") || document);
    const strong = fc && $("strong", fc);
    cap.replaceChildren();
    if (strong) {
      const title = document.createElement("strong");
      title.textContent = strong.textContent;
      cap.append(title, fc.textContent.replace(strong.textContent, "").trim());
    }

    /* tampilkan satu halaman penuh (fit) tanpa scroll; Firefox memakai zoom=page-fit */
    const fit = /firefox/i.test(navigator.userAgent) ? "zoom=page-fit" : "view=Fit";
    frame.src = `${a.href}#toolbar=0&navpanes=0&scrollbar=0&${fit}`;
    if (openLink) openLink.href = a.href;
    box.showModal();
  });

  box.addEventListener("click", e => {
    if (e.target === box || e.target.closest(".close")) box.close();
  });

  box.addEventListener("close", () => {
    frame.src = "about:blank";
    cap.replaceChildren();
  });
})();

/* ============================================================
   Viewer gambar (foto proyek & foto bukti pengalaman)
   ============================================================ */
(function initImageViewer() {
  const viewer = $(".img-viewer");
  if (!viewer) return;
  const viewerImg = $("img", viewer);

  const open = img => {
    viewerImg.src = img.currentSrc || img.src;
    viewerImg.alt = img.alt || "";
    viewer.classList.add("open");
    viewer.setAttribute("aria-hidden", "false");
  };

  const close = () => {
    viewer.classList.remove("open");
    viewer.setAttribute("aria-hidden", "true");
    viewerImg.removeAttribute("src");
  };

  $$(".past-proj .proj-img img, .exp-thumb").forEach(img =>
    img.addEventListener("click", () => open(img)));

  viewer.addEventListener("click", close);
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && viewer.classList.contains("open")) close();
  });
})();

/* ============================================================
   Salin email (halaman kontak)
   ============================================================ */
(function initCopyEmail() {
  const btn = $("#copyEmail");
  if (!btn) return;
  const note = $("#copyNote");

  btn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      note.textContent = "Email tersalin ✓";
    } catch {
      note.textContent = "Gagal menyalin, silakan salin manual.";
    }
    setTimeout(() => (note.textContent = ""), 2500);
  });
})();

/* ============================================================
   Favicon
   ============================================================ */
(function initFavicon() {
  const link = $('link[rel="icon"]') || document.createElement("link");
  link.rel = "icon";
  link.type = "image/png";
  link.href = "profil.png";
  document.head.appendChild(link);
})();

/* ============================================================
   Counter statistik (berjalan saat halaman dimuat)
   ============================================================ */
(function initCounters() {
  const counters = $$(".count-up");
  if (!counters.length) return;

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  counters.forEach(el => {
    const target = parseInt(el.dataset.target, 10) || 0;
    const duration = parseInt(el.dataset.duration, 10) || 1200;

    if (reduce) {
      el.textContent = target;
      return;
    }

    const startTime = performance.now();

    const step = now => {
      const progress = Math.min((now - startTime) / duration, 1);
      // Ease-out cubic agar melambat halus mendekati angka akhir
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(eased * target);

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = target;
      }
    };

    requestAnimationFrame(step);
  });
})();