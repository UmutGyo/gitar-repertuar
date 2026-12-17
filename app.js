import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, deleteDoc, getDocs, onSnapshot, writeBatch } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBj6fpdDPWYCHdA8pkayUwVDYM-gHJtqDI",
  authDomain: "gitar-repertuar.firebaseapp.com",
  projectId: "gitar-repertuar",
  appId: "1:68055404844:web:cd3ff91b3c4f0716f1dc89"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = id => document.getElementById(id);

// --- TOAST ---
let toastT = null;
function showToast(msg) {
  const t = $("toast");
  if (!t) return;
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove("show"), 2200);
}

// --- EKRAN ZAMAN AŞIMI (WAKE LOCK: 30 - 60 DK) ---
let wakeLockObj = null;
let wakeExpireAt = 0;
let wakeTimer = null;
let screenTimeoutMin = +localStorage.screenTimeoutMin || 0;

async function acquireScreenWakeLock() {
  if (!("wakeLock" in navigator) || document.visibilityState !== "visible") return;
  try {
    wakeLockObj = await navigator.wakeLock.request("screen");
    wakeLockObj.addEventListener("release", () => {
      wakeLockObj = null;
    });
  } catch (e) {
    console.warn("Wake Lock alınamadı:", e.message);
  }
}

function releaseScreenWakeLock() {
  clearTimeout(wakeTimer);
  wakeTimer = null;
  wakeExpireAt = 0;
  if (wakeLockObj) {
    wakeLockObj.release().catch(() => {});
    wakeLockObj = null;
  }
}

async function applyScreenTimeout(mins, silent = false) {
  screenTimeoutMin = Math.max(0, Math.min(60, +mins || 0));
  localStorage.screenTimeoutMin = screenTimeoutMin;
  if ($("screenTimeout")) $("screenTimeout").value = String(screenTimeoutMin);

  releaseScreenWakeLock();
  if (screenTimeoutMin > 0) {
    if (!("wakeLock" in navigator)) {
      if (!silent) showToast("Bu tarayıcı ekran kilidi engelini desteklemiyor");
      return;
    }
    const ms = screenTimeoutMin * 60 * 1000;
    wakeExpireAt = Date.now() + ms;
    await acquireScreenWakeLock();
    wakeTimer = setTimeout(() => {
      releaseScreenWakeLock();
      showToast("Ekran açık tutma süresi doldu");
    }, ms);
    if (!silent) showToast(`Ekran ${screenTimeoutMin} dakika açık tutulacak`);
  } else if (!silent) {
    showToast("Ekran süresi cihaz ayarına döndü");
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && screenTimeoutMin > 0 && wakeExpireAt > Date.now()) {
    acquireScreenWakeLock();
  }
});

if ($("screenTimeout")) {
  $("screenTimeout").value = String(screenTimeoutMin);
  $("screenTimeout").onchange = e => applyScreenTimeout(+e.target.value, false);
}
if (screenTimeoutMin > 0) applyScreenTimeout(screenTimeoutMin, true);

// --- 20 TEMA ---
const THEMES = {
  "Dark":             ["#141418", "#1E1E24", "#F4F4F8", "#00ACC1", "#FFFFFF", "#3F3F4A", "#0B0B0E", "#2C2C36"],
  "Light":            ["#F8FAFC", "#FFFFFF", "#0F172A", "#2563EB", "#FFFFFF", "#CBD5E1", "#FFFFFF", "#DBEAFE"],
  "Slate Light":      ["#E2E8F0", "#F8FAFC", "#0F172A", "#0EA5E9", "#FFFFFF", "#94A3B8", "#FFFFFF", "#E0F2FE"],
  "Modern Dark":      ["#121212", "#222225", "#FFFFFF", "#00ACC1", "#FFFFFF", "#52525B", "#18181B", "#2E2E33"],
  "Tokyo Night":      ["#1A1B26", "#24283B", "#C0CAF5", "#7AA2F7", "#15161E", "#565F89", "#16161E", "#2F3549"],
  "Catppuccin Mocha": ["#1E1E2E", "#28283D", "#CDD6F4", "#CBA6F7", "#11111B", "#585B70", "#11111B", "#313244"],
  "Emerald Studio":   ["#0F1714", "#182620", "#ECFDF5", "#10B981", "#062217", "#3B6B57", "#09100D", "#1F352B"],
  "Sunset Amber":     ["#1A1412", "#281E1A", "#FEF3C7", "#F59E0B", "#1A1412", "#6B4F43", "#120D0B", "#382923"],
  "Synthwave":        ["#191326", "#241B38", "#F8F7FF", "#F43F5E", "#FFFFFF", "#634B96", "#120D1D", "#32254D"],
  "Rose Pine":        ["#191724", "#26233A", "#E0DEF4", "#EBBCBA", "#191724", "#6E6A86", "#1F1D2E", "#393552"],
  "Classic Light":    ["#F5F5F5", "#FFFFFF", "#333333", "#0078D7", "#FFFFFF", "#A3A3A3", "#FFFFFF", "#E3E3E3"],
  "Nord":             ["#2E3440", "#3B4252", "#ECEFF4", "#88C0D0", "#1E222A", "#616E88", "#242933", "#434C5E"],
  "Midnight Purple":  ["#13111C", "#1D192B", "#EDE9FE", "#A855F7", "#FFFFFF", "#5B4B82", "#0E0C15", "#2D2442"],
  "Crimson Studio":   ["#141416", "#1F1F23", "#F4F4F5", "#E11D48", "#FFFFFF", "#52525B", "#0D0D0F", "#2D1B22"],
  "Gruvbox Dark":     ["#282828", "#32302F", "#EBDBB2", "#FE8019", "#1D2021", "#665C54", "#1D2021", "#3C3836"],
  "Cyberpunk":        ["#0D0E15", "#171926", "#E2E8F0", "#FACC15", "#0D0E15", "#475078", "#08090D", "#23273D"],
  "Dracula":          ["#282a36", "#383a4d", "#f8f8f2", "#ff79c6", "#282a36", "#6272a4", "#21222c", "#44475a"],
  "Forest":           ["#1B261B", "#2C3E2C", "#E8F5E9", "#FBC02D", "#1B261B", "#4CAF50", "#141D14", "#384D38"],
  "Coffee":           ["#3E2723", "#4E342E", "#D7CCC8", "#FFAB91", "#3E2723", "#A1887F", "#2B1B18", "#5D4037"],
  "Ocean":            ["#0D1B2A", "#1B263B", "#FFFFFF", "#415A77", "#FFFFFF", "#5C7A9E", "#0A1420", "#25324B"]
};

const TAGS = {
  Sahne: "#00ff00", Prova: "#FF8000", Solo: "#ff0000", Tab: "#00ffff",
  Ritim: "#0000ff", Arpej: "#ff00ff", Strum: "#ffff00", Riff: "#ff8080"
};

// --- ŞARKI TÜRLERİ (checkbox) ---
const GENRE_GROUPS = [
  { name: "Türler", items: [
    "Pop", "Rock", "Hard Rock", "Metal", "Punk", "Alternatif", "Indie", "Grunge",
    "Blues", "Jazz", "Country", "Folk", "Reggae", "Ska", "Funk", "Soul", "R&B",
    "Hip-Hop / Rap", "Disco", "Latin", "Bossa Nova", "Flamenco", "Klasik", "Elektronik",
    "Akustik", "Anadolu Rock", "Türk Halk Müziği", "Türk Sanat Müziği", "Arabesk",
    "Fantezi", "Film / Dizi Müziği", "Çocuk Şarkısı"
  ] },
  { name: "Ruh Hali & Tempo", items: [
    "Eğlenceli", "Hareketli", "Enerjik", "Dans", "Yavaş / Ballad", "Duygusal",
    "Romantik", "Hüzünlü", "Nostaljik", "Eşlik (Hep Birlikte)", "Kamp Ateşi",
    "Düğün / Kutlama", "Sahne Şarkısı"
  ] }
];
const GENRE_DEFAULT = new Set(GENRE_GROUPS.flatMap(g => g.items));
// Eski "Slow" / "Fast" etiketleri silinmez, tür olarak görünür
const LEGACY_GENRE = { Slow: "Yavaş / Ballad", Fast: "Hareketli" };
let customGenres = [];
try { customGenres = JSON.parse(localStorage.customGenres || "[]").filter(x => typeof x === "string" && x.trim()); } catch {}

const DEFAULT_RHYTHMS = [
  "4/4", "4/4 (A - A - Y - Y - A - Y)", "2/4",
  "3/4 (Vals)", "6/8", "9/8", "Arpej (P-I-M-A-M-I)"
];

const CAPO = ["Yok", ...Array.from({ length: 12 }, (_, i) => `${i + 1}. Perde`)];
const SYS = new Set([
  "__calisma_defteri__", "__calisma_defteri_yedek__", "__calisma_defteri_kayitlar__",
  "__calisma_defteri_aktif__", "__akor_kutuphanesi__", "__ritim_kutuphanesi__",
  "app_theme", "repertuar_font_ayar", "last_pdf_export_dir", "last_pdf_font_size",
  "last_replace_color", "window_layout", "dialog_geometries", "button_orders"
]);

// --- ÜST ÇUBUK BUTON SIRALAMA VE GİZLEME (CİHAZ BAZLI) ---
const TOOLBAR_ITEMS = [
  { id: "bList", label: "☰ Liste", locked: true },
  { id: "bScroll", label: "⬇️ Kaydır" },
  { id: "gSpeed", label: "⚡ Kaydırma Hızı (− / +)" },
  { id: "gTon", label: "♭/♯ Transpoze (Ton)" },
  { id: "bRedMode", label: "🔴 Akor Boya" },
  { id: "bAlign", label: "🎯 Hizala" },
  { id: "bChordsPanel", label: "🎹 Akorlar Paneli" },
  { id: "bTabPanel", label: "🎼 Tab Paneli" },
  { id: "bChordLib", label: "🎸 Kütüphane" },
  { id: "bTuner", label: "🎙️ Akort" },
  { id: "bStage", label: "🖥️ Sahne Modu" },
  { id: "bBugs", label: "🐞 Hata Bildir" },
  { id: "bKey", label: "⌨️ Kısayol" },
  { id: "bViewMenu", label: "👁️ Görünüm", locked: true },
  { id: "bMoreMenu", label: "⋯ Daha Fazla", locked: true },
  { id: "bFull", label: "⛶ Tam Ekran" }
];

let toolbarPrefs = {};
try { toolbarPrefs = JSON.parse(localStorage.toolbarPrefs || "{}") || {}; } catch {}

function getDeviceToolbarCfg(mode = resolveViewMode()) {
  const defOrder = TOOLBAR_ITEMS.map(x => x.id);
  const saved = toolbarPrefs[mode] || {};
  const order = Array.isArray(saved.order)
    ? [...new Set([...saved.order.filter(id => defOrder.includes(id)), ...defOrder])]
    : defOrder;
  // Eski kayıtlı düzenlerde Akort butonu sona düşmesin
  if (Array.isArray(saved.order) && !saved.order.includes("bTuner")) {
    order.splice(order.indexOf("bTuner"), 1);
    order.splice(order.indexOf("bStage"), 0, "bTuner");
  }
  const hidden = Array.isArray(saved.hidden) ? saved.hidden : [];
  return { order, hidden };
}

function applyToolbarConfig() {
  const mode = resolveViewMode();
  const { order, hidden } = getDeviceToolbarCfg(mode);
  const hiddenSet = new Set(hidden);
  const topBar = $("top");
  const hideTopBtn = $("bHideTop");

  order.forEach(id => {
    const el = $(id);
    if (!el) return;
    const itemMeta = TOOLBAR_ITEMS.find(x => x.id === id);
    const isHidden = !itemMeta?.locked && hiddenSet.has(id);
    el.classList.toggle("tbtn-hidden", isHidden);
    topBar.insertBefore(el, hideTopBtn);
    if (id === "bRedMode") {
      topBar.insertBefore($("bPaintNow"), hideTopBtn);
    }
  });
}

$("bToolbarCfg").onclick = () => {
  closeAllDropdowns();
  const mode = resolveViewMode();
  const modeTitle = { phone: "📱 Telefon", tablet: "📟 Tablet", pc: "🖥️ PC" }[mode];
  const dlg = $("dlg");
  dlg.dataset.mode = "tbcfg";

  const renderCfg = () => {
    const prevList = dlg.querySelector(".tbtn-cfg-list");
    const savedScroll = prevList ? prevList.scrollTop : 0;
    const { order, hidden } = getDeviceToolbarCfg(mode);
    const hiddenSet = new Set(hidden);

    dlg.innerHTML = `
      <div class="dh">
        <span>🎛️ Üst Çubuk Düzeni (${modeTitle})</span>
        <button onclick="this.closest('dialog').close()">✕</button>
      </div>
      <div style="padding:8px 12px;font-size:12px;opacity:.8;text-align:center;border-bottom:1px solid var(--bd)">
        Butonların sırasını ▲/▼ ile değiştirin, görünmesini istemediklerinizin tikini kaldırın.
      </div>
      <div class="tbtn-cfg-list">
        ${order.map((id, idx) => {
          const meta = TOOLBAR_ITEMS.find(x => x.id === id);
          if (!meta) return "";
          const checked = !hiddenSet.has(id);
          return `<div class="tbtn-cfg-row" data-tbid="${id}">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;flex:1">
              <input type="checkbox" ${checked ? "checked" : ""} ${meta.locked ? "disabled" : ""}>
              <span>${meta.label} ${meta.locked ? "<small style='opacity:.5'>(Sabit)</small>" : ""}</span>
            </label>
            <div style="display:flex;gap:4px">
              <button class="mini-btn" data-tbact="up" ${idx === 0 ? "disabled" : ""}>▲</button>
              <button class="mini-btn" data-tbact="dn" ${idx === order.length - 1 ? "disabled" : ""}>▼</button>
            </div>
          </div>`;
        }).join("")}
      </div>
      <div class="bar dlg-footer-sticky">
        <button id="tbReset">🔄 Varsayılana Dön</button>
        <button class="on" onclick="this.closest('dialog').close()">Tamam</button>
      </div>`;

    const newList = dlg.querySelector(".tbtn-cfg-list");
    if (newList) newList.scrollTop = savedScroll;

    newList.onclick = e => {
      const row = e.target.closest(".tbtn-cfg-row");
      if (!row) return;
      const id = row.dataset.tbid;
      const act = e.target.dataset.tbact;
      const cfg = getDeviceToolbarCfg(mode);

      if (e.target.type === "checkbox") {
        const hSet = new Set(cfg.hidden);
        if (e.target.checked) hSet.delete(id);
        else hSet.add(id);
        toolbarPrefs[mode] = { order: cfg.order, hidden: [...hSet] };
        localStorage.toolbarPrefs = JSON.stringify(toolbarPrefs);
        applyToolbarConfig();
      } else if (act === "up" || act === "dn") {
        const i = cfg.order.indexOf(id);
        const target = act === "up" ? i - 1 : i + 1;
        if (target >= 0 && target < cfg.order.length) {
          [cfg.order[i], cfg.order[target]] = [cfg.order[target], cfg.order[i]];
          toolbarPrefs[mode] = cfg;
          localStorage.toolbarPrefs = JSON.stringify(toolbarPrefs);
          applyToolbarConfig();
          renderCfg();
        }
      }
    };

    $("tbReset").onclick = () => {
      delete toolbarPrefs[mode];
      localStorage.toolbarPrefs = JSON.stringify(toolbarPrefs);
      applyToolbarConfig();
      renderCfg();
      showToast("Üst çubuk varsayılan düzene döndü");
    };
  };

  renderCfg();
  dlg.showModal();
};

// --- CİHAZ / GÖRÜNÜM MODU (TELEFON / TABLET / PC) ---
let viewPref = localStorage.viewPref || "auto";

function resolveViewMode() {
  if (viewPref !== "auto") return viewPref;
  if (window.innerWidth <= 720) return "phone";
  if (window.innerWidth <= 1080) return "tablet";
  return "pc";
}

function applyViewMode(mode = viewPref) {
  viewPref = mode;
  localStorage.viewPref = mode;
  const active = resolveViewMode();
  document.body.classList.remove("view-phone", "view-tablet", "view-pc");
  document.body.classList.add("view-" + active);
  closeSideDrawer();

  const labels = { auto: "👁️ Görünüm", phone: "📱 Telefon", tablet: "📟 Tablet", pc: "🖥️ PC" };
  $("bViewMenu").textContent = labels[mode] || "👁️ Görünüm";
  document.querySelectorAll("#viewMenu button").forEach(b => {
    b.classList.toggle("on", b.dataset.view === mode);
  });

  if (active === "phone") {
    chordsOpen = false;
    tabOpen = false;
  } else {
    $("side").classList.remove("closed");
    $("resLeft").style.display = "";
    chordsOpen = true;
    tabOpen = true;
  }
  syncRightDockVisibility();
  applyToolbarConfig();
}

window.addEventListener("resize", () => {
  if (viewPref === "auto") applyViewMode("auto");
});

// --- AÇILIR MENÜLER ---
function closeAllDropdowns() {
  document.querySelectorAll(".dropdown-panel").forEach(p => p.classList.remove("open"));
}

function toggleDropdown(btnEl, menuEl) {
  const wasOpen = menuEl.classList.contains("open");
  closeAllDropdowns();
  if (!wasOpen) {
    const r = btnEl.getBoundingClientRect();
    menuEl.style.top = Math.min(window.innerHeight - 120, r.bottom + 6) + "px";
    const rightPos = Math.max(8, Math.min(window.innerWidth - 265, window.innerWidth - r.right));
    menuEl.style.right = rightPos + "px";
    menuEl.classList.add("open");
  }
}

$("bViewMenu").addEventListener("click", e => {
  e.stopPropagation();
  toggleDropdown($("bViewMenu"), $("viewMenu"));
});
$("bMoreMenu").addEventListener("click", e => {
  e.stopPropagation();
  toggleDropdown($("bMoreMenu"), $("moreMenu"));
});
$("viewMenu").addEventListener("click", e => {
  e.stopPropagation();
  const btn = e.target.closest("button[data-view]");
  if (!btn) return;
  applyViewMode(btn.dataset.view);
  closeAllDropdowns();
  showToast(`Görünüm: ${btn.textContent.trim()}`);
});
$("moreMenu").addEventListener("click", e => e.stopPropagation());
document.addEventListener("click", closeAllDropdowns);

// --- TUTUP SÜRÜKLEYEREK PANEL BOYUTLANDIRMA ---
function initResizers() {
  const r = document.documentElement.style;
  if (localStorage.leftW) r.setProperty("--left-w", localStorage.leftW + "px");
  if (localStorage.rightW) r.setProperty("--right-w", localStorage.rightW + "px");
  if (localStorage.tabletLeftW) r.setProperty("--tablet-left-w", localStorage.tabletLeftW + "px");
  if (localStorage.tabletRightW) r.setProperty("--tablet-right-w", localStorage.tabletRightW + "px");
  if (localStorage.chordH) r.setProperty("--chord-h", localStorage.chordH + "%");

  function attachDrag(el, onMove) {
    if (!el) return;
    el.addEventListener("pointerdown", e => {
      e.preventDefault();
      el.classList.add("active");
      el.setPointerCapture(e.pointerId);
      const move = ev => onMove(ev);
      const up = () => {
        el.classList.remove("active");
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up);
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
    });
  }

  attachDrag($("resLeft"), ev => {
    const mode = resolveViewMode();
    const minW = mode === "tablet" ? 150 : 190;
    const w = Math.max(minW, Math.min(window.innerWidth * 0.55, ev.clientX));
    if (mode === "tablet") {
      r.setProperty("--tablet-left-w", w + "px");
      localStorage.tabletLeftW = Math.round(w);
    } else {
      r.setProperty("--left-w", w + "px");
      localStorage.leftW = Math.round(w);
    }
  });

  attachDrag($("resRight"), ev => {
    const mode = resolveViewMode();
    const minW = mode === "tablet" ? 150 : 190;
    const w = Math.max(minW, Math.min(window.innerWidth * 0.55, window.innerWidth - ev.clientX));
    if (mode === "tablet") {
      r.setProperty("--tablet-right-w", w + "px");
      localStorage.tabletRightW = Math.round(w);
    } else {
      r.setProperty("--right-w", w + "px");
      localStorage.rightW = Math.round(w);
    }
  });

  attachDrag($("resRightSplit"), ev => {
    const dock = $("rightDock").getBoundingClientRect();
    const pct = Math.max(20, Math.min(80, ((ev.clientY - dock.top) / dock.height) * 100));
    r.setProperty("--chord-h", pct + "%");
    localStorage.chordH = Math.round(pct);
  });
}
initResizers();

// --- AKILLI BARELİ / PARANTEZLİ & BEMOL->DİYEZ .PNG AKOR EŞLEŞTİRME & BULUT SENKRONU ---
let pngChordLib = {};
try { pngChordLib = JSON.parse(localStorage.pngChordLib || "{}") || {}; } catch {}
let chordVariantIdx = {};

const stripChordParens = name => String(name || "").replace(/\s*\([^)]*\)/g, "").trim();

const FLAT_TO_SHARP_ROOTS = {
  Db: "C#", Eb: "D#", Gb: "F#", Ab: "G#", Bb: "A#", Cb: "B", Fb: "E"
};

function flatChordToSharp(chordName) {
  return String(chordName || "").replace(/\b([A-G]b)(?![a-z])/g, (m, root) => FLAT_TO_SHARP_ROOTS[root] || root);
}

function findEntriesByCandidate(candidateName, allKeys) {
  const exactLow = candidateName.trim().toLowerCase();
  const baseLow = stripChordParens(candidateName).toLowerCase();

  const exactMatches = allKeys.filter(k => k.toLowerCase() === exactLow);
  if (exactMatches.length && !allKeys.some(k => k.toLowerCase() !== exactLow && stripChordParens(k).toLowerCase() === baseLow)) {
    return exactMatches.map(k => ({ key: k, dataUrl: pngChordLib[k] }));
  }

  const baseMatches = allKeys.filter(k => stripChordParens(k).toLowerCase() === baseLow);
  return baseMatches.map(k => ({ key: k, dataUrl: pngChordLib[k] }));
}

function getMatchingPngEntries(chordName) {
  if (!chordName) return [];
  const allKeys = Object.keys(pngChordLib).sort((a, b) => a.localeCompare(b, "tr"));

  // 1. Doğrudan akor adıyla ara (Örn: Eb varsa ve kütüphanede Eb yüklüyse)
  const direct = findEntriesByCandidate(chordName, allKeys);
  if (direct.length) return direct;

  // 2. Bemol içeriyorsa otomatik diyez karşılığını ara (Örn: Eb -> D#, Bbm -> A#m)
  const sharpEquiv = flatChordToSharp(chordName);
  if (sharpEquiv !== chordName) {
    return findEntriesByCandidate(sharpEquiv, allKeys);
  }
  return [];
}

function getSelectedPngForChord(chordName) {
  const matches = getMatchingPngEntries(chordName);
  if (!matches.length) return null;
  const idx = (chordVariantIdx[chordName] || 0) % matches.length;
  return { ...matches[idx], total: matches.length };
}

function renderChordVisual(name) {
  const hit = getSelectedPngForChord(name);
  if (hit && hit.dataUrl) return `<img src="${hit.dataUrl}" alt="${esc(hit.key)}">`;
  return `<div style="padding:18px 6px;opacity:.6;font-size:11px">PNG görseli<br>yüklü değil</div>`;
}

function fileToOptimizedDataUrl(file) {
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const maxW = 240;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/png"));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function savePngChordsBatch(entries) {
  Object.assign(pngChordLib, entries);
  try { localStorage.pngChordLib = JSON.stringify(pngChordLib); } catch {}
  if (auth.currentUser) {
    const keys = Object.keys(entries);
    for (let i = 0; i < keys.length; i += 100) {
      const b = writeBatch(db);
      keys.slice(i, i + 100).forEach(k => {
        b.set(doc(db, "chord_pngs", encodeURIComponent(k)), { name: k, dataUrl: entries[k] });
      });
      await b.commit();
    }
  }
}

async function fetchCloudPngChords() {
  if (!auth.currentUser) return;
  try {
    const snap = await getDocs(collection(db, "chord_pngs"));
    snap.forEach(d => {
      const data = d.data();
      const k = data?.name || decodeURIComponent(d.id);
      if (k && data?.dataUrl) pngChordLib[k] = data.dataUrl;
    });
    try { localStorage.pngChordLib = JSON.stringify(pngChordLib); } catch {}
    renderChordDiagrams();
  } catch (e) {
    console.warn("Bulut PNG akorları çekilemedi:", e);
  }
}

$("pngFiles").onchange = async e => {
  const files = [...(e.target.files || [])];
  e.target.value = "";
  if (!files.length) return;
  showToast(`${files.length} PNG akor buluta yükleniyor...`);
  const added = {};
  for (const f of files) {
    const chordName = f.name.replace(/\.[^.]+$/, "").trim();
    if (!chordName) continue;
    added[chordName] = await fileToOptimizedDataUrl(f);
  }
  await savePngChordsBatch(added);
  renderChordDiagrams();
  showToast(`${Object.keys(added).length} PNG akor tüm cihazlar için kaydedildi!`);
  if ($("dlg").open && $("dlg").dataset.mode === "lib") openChordLibraryModal();
};

// Kütüphanedeki PNG akoru büyüt (kütüphane penceresi açık kalır)
function openLibZoom(name) {
  const src = pngChordLib[name];
  if (!src) return;
  document.getElementById("libZoomDlg")?.remove();
  const z = document.createElement("dialog");
  z.id = "libZoomDlg";
  z.style.width = "min(380px, 90vw)";
  z.innerHTML = `
    <div class="dh">
      <span>🎸 ${esc(name)}</span>
      <button type="button" data-zclose>✕</button>
    </div>
    <div class="zoom-modal-body">
      <div class="zoom-frame"><img src="${src}" alt="${esc(name)}"></div>
      <div style="display:flex;gap:8px;justify-content:center">
        <button type="button" id="libZoomAdd" class="on">+ Şarkıya</button>
      </div>
    </div>`;
  document.body.appendChild(z);
  const close = () => { z.close(); z.remove(); };
  z.querySelector("[data-zclose]").onclick = close;
  z.addEventListener("click", ev => { if (ev.target === z) close(); });
  z.addEventListener("close", () => z.remove());
  z.querySelector("#libZoomAdd").onclick = () => {
    if (!cur) return alert("Önce soldan bir şarkı seçin.");
    addChordToCurrentSong(name);
    close();
  };
  z.showModal();
}

function openChordLibraryModal() {
  const dlg = $("dlg");
  dlg.dataset.mode = "lib";
  const allNames = Object.keys(pngChordLib).sort((a, b) => a.localeCompare(b, "tr"));

  const renderLibGrid = (filter = "") => {
    const q = filter.toLowerCase();
    const list = allNames.filter(n => n.toLowerCase().includes(q));
    if (!allNames.length) {
      $("libGridBox").innerHTML = `<div class="empty" style="grid-column:1/-1">Henüz yüklü PNG akor yok.<br>Yukarıdaki <b>📁 PC'den .PNG Akorları Yükle</b> butonuna tıklayıp akor görsellerini seçebilirsin; seçtiğin görseller otomatik olarak telefon ve tablete de eşitlenir.</div>`;
      return;
    }
    $("libGridBox").innerHTML = list.map(n => `<div class="lib-item">
      <b>${esc(n)}</b>
      <img src="${pngChordLib[n]}" alt="${esc(n)}">
      <div style="display:flex;gap:4px;justify-content:center;width:100%">
        <button class="mini-btn on" data-addsong="${esc(n)}" title="Açık Şarkıya Ekle">+ Şarkıya</button>
        <button class="mini-btn danger" data-delpng="${esc(n)}" title="PNG Sil">🗑</button>
      </div>
    </div>`).join("") || `<div class="empty" style="grid-column:1/-1">Eşleşen akor bulunamadı.</div>`;
  };

  dlg.innerHTML = `
    <div class="dh">
      <span>🎸 Akor Kütüphanesi (${allNames.length} Yüklü PNG)</span>
      <button onclick="this.closest('dialog').close()">✕</button>
    </div>
    <div class="bar">
      <button id="libUploadPng" class="on">📁 PC'den .PNG Akorları Yükle (Toplu)</button>
      <input id="libSearch" placeholder="🔍 Kütüphanede ara..." style="width:200px">
    </div>
    <div id="libGridBox" class="lib-grid"></div>`;

  renderLibGrid();
  dlg.showModal();

  $("libUploadPng").onclick = () => $("pngFiles").click();
  $("libSearch").oninput = e => renderLibGrid(e.target.value);
  $("libGridBox").onclick = async e => {
    const zoomImg = e.target.closest(".lib-item img");
    if (zoomImg) {
      openLibZoom(zoomImg.getAttribute("alt"));
      return;
    }
    const addName = e.target.dataset.addsong;
    const delName = e.target.dataset.delpng;
    if (addName) {
      if (!cur) return alert("Önce soldan bir şarkı seçin.");
      addChordToCurrentSong(addName);
    } else if (delName) {
      if (!confirm(`"${delName}" PNG görseli tüm cihazlardan silinsin mi?`)) return;
      delete pngChordLib[delName];
      try { localStorage.pngChordLib = JSON.stringify(pngChordLib); } catch {}
      if (auth.currentUser) await deleteDoc(doc(db, "chord_pngs", encodeURIComponent(delName))).catch(() => {});
      openChordLibraryModal();
      renderChordDiagrams();
      showToast(`"${delName}" silindi`);
    }
  };
}
$("bChordLib").onclick = openChordLibraryModal;

// --- HATA BİLDİRİM SİSTEMİ (KALICI LOCALSTORAGE + BULUT SENKRON) ---
let bugList = {};
try { bugList = JSON.parse(localStorage.bugList || "{}") || {}; } catch {}
let unsubBugs = null;

function persistBugsLocal() {
  try { localStorage.bugList = JSON.stringify(bugList); } catch {}
}

function updateBugButtonBadge() {
  const count = Object.keys(bugList).length;
  const btn = $("bBugs");
  if (!btn) return;
  btn.textContent = count > 0 ? `🐞 Hatalar (${count})` : "🐞 Hata Bildir";
  btn.style.borderColor = count > 0 ? "#f59e0b" : "";
  btn.style.color = count > 0 ? "#fbbf24" : "";
}
updateBugButtonBadge();

function renderBugModalList() {
  const box = $("bugListContainer");
  if (!box) return;
  const items = Object.entries(bugList).sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));
  if (!items.length) {
    box.innerHTML = `<div class="empty">Şu an kayıtlı açık hata bulunmuyor. 🎉</div>`;
    return;
  }
  box.innerHTML = items.map(([id, b]) => `<div class="bug-card">
    <div style="flex:1;min-width:0">
      <div class="bug-meta">👤 ${esc(b.author || "Üye")} • 🕒 ${esc(b.dateStr || "")}${b.songName ? ` • 🎵 ${esc(b.songName)}` : ""}</div>
      <div class="bug-text">${esc(b.text)}</div>
    </div>
    <button class="mini-btn danger" data-delbug="${esc(id)}" title="Hata çözüldü, listeden sil">🗑️ Sil</button>
  </div>`).join("");
}

$("bBugs").onclick = () => {
  const dlg = $("dlg");
  dlg.dataset.mode = "bugs";
  dlg.innerHTML = `
    <div class="dh">
      <span>🐞 Hata Bildirimi &amp; Açık Hatalar (${Object.keys(bugList).length})</span>
      <button onclick="this.closest('dialog').close()">✕</button>
    </div>
    <div style="padding:12px;display:flex;flex-direction:column;gap:8px;border-bottom:1px solid var(--bd)">
      <textarea id="bugInp" rows="3" placeholder="Karşılaştığınız hatayı detaylı yazın (Örn: Telefonda X şarkısında Y butonu çalışmıyor)..."></textarea>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <span style="font-size:11px;opacity:.7">${cur ? `Aktif Şarkı: ${esc(songs[cur]?.name || "")}` : "Genel Uygulama Hatası"}</span>
        <button id="bugSubmit" class="on">➕ Hatayı Kaydet</button>
      </div>
    </div>
    <div id="bugListContainer" class="bug-list"></div>`;

  renderBugModalList();
  dlg.showModal();

  $("bugSubmit").onclick = async () => {
    const txt = $("bugInp").value.trim();
    if (!txt) return showToast("Lütfen hata açıklaması yazın");
    const id = crypto.randomUUID();
    const author = (auth.currentUser?.email || "Üye").split("@")[0];
    const dateStr = new Date().toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });
    const entry = {
      text: txt,
      author,
      dateStr,
      songName: cur ? (songs[cur]?.name || "") : "",
      createdAt: Date.now()
    };
    bugList[id] = entry;
    persistBugsLocal();
    updateBugButtonBadge();
    renderBugModalList();
    $("bugInp").value = "";
    if (auth.currentUser) {
      await setDoc(doc(db, "bugs", id), entry).catch(e => {
        console.warn("Bulut hata kaydı yazma yetkisi eksik olabilir:", e.message);
      });
    }
    showToast("Hata kaydedildi (silinene kadar kalacak)");
  };

  $("bugListContainer").onclick = async e => {
    const delBtn = e.target.closest("[data-delbug]");
    if (!delBtn) return;
    const id = delBtn.dataset.delbug;
    if (!confirm("Bu hata kaydı silinsin mi?")) return;
    delete bugList[id];
    persistBugsLocal();
    updateBugButtonBadge();
    renderBugModalList();
    if (auth.currentUser) {
      await deleteDoc(doc(db, "bugs", id)).catch(() => {});
    }
    showToast("Hata kaydı silindi");
  };
};

// --- UYGULAMA DURUMU ---
let songs = {};
let cur = null;
let off = 0;
let speed = 3;
let timer = null;
let saveT = null;
let keyMode = false;
let redMode = false;
let alignMode = false;
let alignSel = null;
let alignLast = null;   // fare ile en son gösterilen ön izleme konumu
let alignHistory = [];
let alignIsTouch = false;
let chordsOpen = true;
let tabOpen = true;
let filters = new Set();
const gFilter = new Set();
let unsubSongs = null;
let unsubSettings = null;
let unsubChords = null;
let customRhythms = JSON.parse(localStorage.rhythms || "null") || [...DEFAULT_RHYTHMS];
let notebookRecords = JSON.parse(localStorage.nbRecords || "null") || {
  "Genel Notlar": { left: "", right: "", split: false }
};
let activeNbName = localStorage.nbActive || Object.keys(notebookRecords)[0] || "Genel Notlar";
let listFont = JSON.parse(localStorage.listFont || "null") || { size: 14, bold: false, italic: false, color: "" };

const ed = $("ed");
const tabEl = $("tab");
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const contrastFg = hex => {
  const c = hex.replace("#", "");
  const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 165 ? "#111827" : "#FFFFFF";
};

// --- SÖZLER, TAB & ÇALIŞMA DEFTERİ FONT BOYUTU + ŞARKI & CİHAZ BAZLI KAYIT ---
const DEFAULT_ED_SIZE = innerWidth < 720 ? 14 : 16;
const DEFAULT_TAB_SIZE = 14;
let songFonts = {};
try { songFonts = JSON.parse(localStorage.songFonts || "{}") || {}; } catch {}

let edSize = DEFAULT_ED_SIZE;
let tabSize = DEFAULT_TAB_SIZE;
let nbSize = +localStorage.nbSize || 14;

function saveCurrentSongFont() {
  if (!cur) return;
  songFonts[cur] = { ed: edSize, tab: tabSize };
  try { localStorage.songFonts = JSON.stringify(songFonts); } catch {}
}

function setEdSize(px, save = true) {
  edSize = Math.round(Math.max(8, Math.min(44, px)) * 10) / 10;
  document.documentElement.style.setProperty("--ed-size", edSize + "px");
  ed.style.fontSize = edSize + "px";
  ed.querySelectorAll("[style*='font-size']").forEach(el => { el.style.fontSize = ""; });
  if ($("zVal")) $("zVal").textContent = Math.round(edSize) + "px";
  if (save) saveCurrentSongFont();
}

function setTabSize(px, save = true) {
  tabSize = Math.round(Math.max(8, Math.min(38, px)) * 10) / 10;
  document.documentElement.style.setProperty("--tab-size", tabSize + "px");
  if (tabEl) tabEl.style.fontSize = tabSize + "px";
  if ($("tabZVal")) $("tabZVal").textContent = Math.round(tabSize) + "px";
  if (save) saveCurrentSongFont();
}

function setNbSize(px) {
  nbSize = Math.round(Math.max(9, Math.min(36, px)) * 10) / 10;
  document.documentElement.style.setProperty("--nb-size", nbSize + "px");
  document.querySelectorAll(".nb-ed").forEach(el => { el.style.fontSize = nbSize + "px"; });
  if ($("nbZVal")) $("nbZVal").textContent = Math.round(nbSize) + "px";
  localStorage.nbSize = nbSize;
}

setEdSize(edSize, false);
setTabSize(tabSize, false);
setNbSize(nbSize);

$("zOut").onclick = () => setEdSize(edSize - 1);
$("zIn").onclick = () => setEdSize(edSize + 1);
$("tabZOut").onclick = () => setTabSize(tabSize - 1);
$("tabZIn").onclick = () => setTabSize(tabSize + 1);

function attachZoomGestures(targetEl, getSize, applySize) {
  if (!targetEl) return;
  targetEl.addEventListener("wheel", e => {
    if (e.ctrlKey) {
      e.preventDefault();
      applySize(getSize() + (e.deltaY < 0 ? 1 : -1));
    }
  }, { passive: false });

  let startDist = 0;
  let startSz = getSize();
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

  targetEl.addEventListener("touchstart", e => {
    if (e.touches.length === 2) {
      startDist = dist(e.touches);
      startSz = getSize();
    }
  }, { passive: true });

  targetEl.addEventListener("touchmove", e => {
    if (e.touches.length === 2 && startDist > 0) {
      e.preventDefault();
      applySize(startSz * (dist(e.touches) / startDist));
    }
  }, { passive: false });

  targetEl.addEventListener("touchend", e => {
    if (e.touches.length < 2) startDist = 0;
  });
}

attachZoomGestures(ed, () => edSize, setEdSize);
attachZoomGestures(tabEl, () => tabSize, setTabSize);

// --- EDITABLE / KEYBOARD LOCK SENKRONU ---
function syncEditorEditableState() {
  const locked = !cur || document.body.classList.contains("stage") || alignMode || keyMode;
  ed.contentEditable = locked ? "false" : "true";
  if (tabEl) tabEl.readOnly = Boolean(keyMode);
  document.body.classList.toggle("key-locked", Boolean(keyMode));
  if (keyMode && document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) === false) {
    document.activeElement.blur?.();
  }
}

// --- TÜM PENCERELER & BARLAR ---
$("bHideTop").onclick = () => document.body.classList.add("top-hidden");
$("bShowTop").onclick = () => document.body.classList.remove("top-hidden");
$("bToggleSubHdr").onclick = () => $("subHeader").classList.toggle("closed");

function openSideDrawer() {
  $("side").classList.add("open");
  $("backdrop").classList.add("show");
}
function closeSideDrawer() {
  $("side").classList.remove("open");
  $("backdrop").classList.remove("show");
}
$("bList").onclick = () => {
  if (resolveViewMode() === "phone") {
    $("side").classList.contains("open") ? closeSideDrawer() : openSideDrawer();
  } else {
    const closed = $("side").classList.toggle("closed");
    $("resLeft").style.display = closed ? "none" : "";
  }
};
$("bCloseSide").onclick = () => {
  if (resolveViewMode() === "phone") closeSideDrawer();
  else { $("side").classList.add("closed"); $("resLeft").style.display = "none"; }
};
$("backdrop").onclick = closeSideDrawer;

function syncRightDockVisibility(changedPane = null) {
  const dock = $("rightDock");
  const cBox = $("chordBox");
  const tBox = $("tabBox");

  $("bChordsPanel").classList.toggle("on", chordsOpen);
  $("bTabPanel").classList.toggle("on", tabOpen);

  dock.classList.remove("all-hidden", "both-open", "only-chords", "only-tab");
  cBox.classList.remove("fade-in-pane");
  tBox.classList.remove("fade-in-pane");

  if (!chordsOpen && !tabOpen) {
    dock.classList.add("all-hidden");
    $("resRight").style.display = "none";
    $("resRightSplit").style.display = "none";
  } else if (chordsOpen && tabOpen) {
    dock.classList.add("both-open");
    $("resRight").style.display = "";
    $("resRightSplit").style.display = "";
    if (changedPane === "chords") {
      void cBox.offsetWidth;
      cBox.classList.add("fade-in-pane");
    } else if (changedPane === "tab") {
      void tBox.offsetWidth;
      tBox.classList.add("fade-in-pane");
    }
  } else if (chordsOpen) {
    dock.classList.add("only-chords");
    $("resRight").style.display = "";
    $("resRightSplit").style.display = "none";
  } else {
    dock.classList.add("only-tab");
    $("resRight").style.display = "";
    $("resRightSplit").style.display = "none";
  }
}

$("bChordsPanel").onclick = () => {
  chordsOpen = !chordsOpen;
  syncRightDockVisibility(chordsOpen ? "chords" : null);
};
$("bTabPanel").onclick = () => {
  tabOpen = !tabOpen;
  syncRightDockVisibility(tabOpen ? "tab" : null);
};
$("bHideChords").onclick = () => {
  chordsOpen = false;
  syncRightDockVisibility();
};
$("bHideTab").onclick = () => {
  tabOpen = false;
  syncRightDockVisibility();
};

applyViewMode(viewPref);

// --- TEMA & LİSTE FONT ---
function applyListFont() {
  const r = document.documentElement.style;
  r.setProperty("--list-size", listFont.size + "px");
  r.setProperty("--list-weight", listFont.bold ? "700" : "400");
  r.setProperty("--list-style", listFont.italic ? "italic" : "normal");
  r.setProperty("--list-color", listFont.color || "inherit");
  localStorage.listFont = JSON.stringify(listFont);
}
applyListFont();

function setTheme(n) {
  const t = THEMES[n] || THEMES.Dark;
  ["bg", "sec", "fg", "ac", "acf", "bd", "inp", "sel"].forEach((x, i) => document.documentElement.style.setProperty("--" + x, t[i]));
  localStorage.theme = n;
  document.documentElement.style.colorScheme = parseInt(t[0].slice(1, 3), 16) > 128 ? "light" : "dark";
}
$("theme").innerHTML = Object.keys(THEMES).map(n => `<option>${n}</option>`).join("");
$("theme").onchange = e => { setTheme(e.target.value); showToast(`Tema: ${e.target.value}`); };
setTheme(localStorage.theme || "Dark");
$("theme").value = localStorage.theme || "Dark";

$("capo").innerHTML = CAPO.map(c => `<option>${c}</option>`).join("");
$("tags").innerHTML = Object.entries(TAGS).map(([n, c]) => `<button class="tag" data-t="${n}" style="border-color:${c};color:${c}">● ${n}</button>`).join("");
$("tagf").innerHTML = `<button class="tag on" data-f="">Tümü</button>` + Object.entries(TAGS).map(([n, c]) => `<button class="tag" data-f="${n}" style="border-color:${c};color:${c}">● ${n}</button>`).join("");

// --- FIREBASE AUTH & SYNC ---
$("lf").onsubmit = async e => {
  e.preventDefault();
  $("err").textContent = "";
  try { await signInWithEmailAndPassword(auth, $("em").value, $("pw").value); }
  catch { $("err").textContent = "Giriş başarısız: e-posta/şifre hatalı ya da yetkin yok."; }
};
$("bOut").onclick = () => signOut(auth);

onAuthStateChanged(auth, async u => {
  $("login").style.display = u ? "none" : "flex";
  $("app").style.display = u ? "flex" : "none";
  if (unsubSongs) { unsubSongs(); unsubSongs = null; }
  if (unsubSettings) { unsubSettings(); unsubSettings = null; }
  if (unsubChords) { unsubChords(); unsubChords = null; }
  if (unsubBugs) { unsubBugs(); unsubBugs = null; }

  if (u) {
    await fetchCloudPngChords();

    unsubChords = onSnapshot(collection(db, "chord_pngs"), snap => {
      snap.docChanges().forEach(c => {
        const d = c.doc.data();
        const k = d?.name || decodeURIComponent(c.doc.id);
        if (c.type === "removed") delete pngChordLib[k];
        else if (k && d?.dataUrl) pngChordLib[k] = d.dataUrl;
      });
      try { localStorage.pngChordLib = JSON.stringify(pngChordLib); } catch {}
      renderChordDiagrams();
    });

    unsubBugs = onSnapshot(collection(db, "bugs"), snap => {
      snap.docChanges().forEach(c => {
        if (c.type === "removed") delete bugList[c.doc.id];
        else bugList[c.doc.id] = c.doc.data();
      });
      persistBugsLocal();
      updateBugButtonBadge();
      if ($("dlg").open && $("dlg").dataset.mode === "bugs") renderBugModalList();
    }, () => {});

    unsubSongs = onSnapshot(collection(db, "songs"), snap => {
      snap.docChanges().forEach(c => {
        if (c.type === "removed") {
          delete songs[c.doc.id];
          if (cur === c.doc.id) { cur = null; show(); }
        } else {
          songs[c.doc.id] = c.doc.data();
          if (c.doc.id === cur && document.activeElement !== ed && !saveT) show(true);
        }
      });
      renderList();
      if ($("spSongCount")) $("spSongCount").textContent = `${Object.keys(songs).length} şarkı`;
    }, e => alert("Veri okunamadı: " + e.message));

    unsubSettings = onSnapshot(doc(db, "meta", "studio"), snap => {
      if (!snap.exists()) return;
      const d = snap.data();
      if (Array.isArray(d.spAliasList)) {
        try {
          spAliases = Object.fromEntries(d.spAliasList.filter(p => Array.isArray(p) && p[0] && p[1]));
          localStorage.spAliases = JSON.stringify(spAliases);
        } catch {}
      }
      if (Array.isArray(d.customGenres)) {
        customGenres = d.customGenres.filter(x => typeof x === "string" && x.trim());
        try { localStorage.customGenres = JSON.stringify(customGenres); } catch {}
        renderGenreChips();
      }
      if (Array.isArray(d.rhythms) && d.rhythms.length) {
        customRhythms = d.rhythms;
        localStorage.rhythms = JSON.stringify(customRhythms);
        if (cur) rhyOpts(songs[cur]);
      }
      if (d.notebookRecords && typeof d.notebookRecords === "object") {
        notebookRecords = d.notebookRecords;
        localStorage.nbRecords = JSON.stringify(notebookRecords);
      }
    });
  }
});

function saveMetaToCloud() {
  localStorage.rhythms = JSON.stringify(customRhythms);
  localStorage.nbRecords = JSON.stringify(notebookRecords);
  if (auth.currentUser) {
    setDoc(doc(db, "meta", "studio"), { rhythms: customRhythms, notebookRecords }, { merge: true }).catch(() => {});
  }
}

function queueSave() {
  clearTimeout(saveT);
  saveT = setTimeout(async () => {
    saveT = null;
    if (cur && songs[cur]) {
      try { await setDoc(doc(db, "songs", cur), songs[cur]); }
      catch (e) { alert("Kaydedilemedi: " + e.message); }
    }
  }, 700);
}
function upd(f, v) { if (!cur) return; songs[cur][f] = v; queueSave(); }

// --- SOL LİSTE ---
const sorted = () => Object.entries(songs).sort((a, b) => (a[1].order ?? 0) - (b[1].order ?? 0));
let dragSrcId = null;

function renderList() {
  const q = $("q").value.toLowerCase();
  const isFiltered = Boolean(q || filters.size || gFilter.size);
  if (!Object.keys(songs).length) {
    $("list").innerHTML = '<div class="empty">Henüz şarkı yok.<br><b>⋯ Daha Fazla → JSON İçe Aktar</b> ile repertuarını yükle ya da <b>＋</b> ile yeni şarkı ekle.</div>';
    return;
  }

  const rows = sorted().filter(([, s]) =>
    (s.name || "").toLowerCase().includes(q) && [...filters].every(f => (s.tags || []).includes(f)) &&
    (!gFilter.size || genresOf(s).some(g => gFilter.has(g)))
  );

  $("list").innerHTML = rows.map(([id, s], idx) => {
    const dots = Object.entries(TAGS)
      .filter(([tn]) => (s.tags || []).includes(tn))
      .map(([tn, col]) => `<span class="song-dot" title="${tn}" style="background:${col}"></span>`)
      .join("");
    const dotsHtml = dots ? `<span class="song-dots">${dots}</span>` : "";
    const gs = genresOf(s);
    const genreHtml = gs.length
      ? `<div class="song-genre">${gs.slice(0, 3).map(esc).join(" · ")}${gs.length > 3 ? ` +${gs.length - 3}` : ""}</div>`
      : "";
    return `<div class="song ${id === cur ? "sel" : ""}" data-id="${id}" draggable="${!isFiltered}">
      <div style="min-width:0;flex:1">
        <div class="song-title">${idx + 1}. ${esc(s.name)}</div>
        <div class="song-meta">${dotsHtml}<span>${esc(s.kapo || "Yok")} · ${esc(s.ritim || "4/4")}</span></div>
        ${genreHtml}
      </div>
      <div class="song-acts">
        <span class="x" data-r="${id}" title="Yeniden Adlandır">✎</span>
        <span class="x" data-d="${id}" title="Sil">🗑</span>
      </div>
    </div>`;
  }).join("");
}

$("q").oninput = renderList;
$("list").addEventListener("dragstart", e => {
  const el = e.target.closest(".song");
  if (!el) return;
  dragSrcId = el.dataset.id;
  el.classList.add("dragging");
});
$("list").addEventListener("dragend", e => {
  const el = e.target.closest(".song");
  if (el) el.classList.remove("dragging");
  document.querySelectorAll(".song.drag-over").forEach(x => x.classList.remove("drag-over"));
});
$("list").addEventListener("dragover", e => {
  e.preventDefault();
  const el = e.target.closest(".song");
  document.querySelectorAll(".song.drag-over").forEach(x => x.classList.remove("drag-over"));
  if (el && el.dataset.id !== dragSrcId) el.classList.add("drag-over");
});
$("list").addEventListener("drop", async e => {
  e.preventDefault();
  const target = e.target.closest(".song");
  if (!target || !dragSrcId || target.dataset.id === dragSrcId) return;
  const orderedIds = sorted().map(([id]) => id);
  const from = orderedIds.indexOf(dragSrcId);
  const to = orderedIds.indexOf(target.dataset.id);
  if (from < 0 || to < 0) return;
  orderedIds.splice(to, 0, orderedIds.splice(from, 1)[0]);

  const batch = writeBatch(db);
  orderedIds.forEach((id, i) => {
    songs[id].order = i + 1;
    batch.set(doc(db, "songs", id), { order: i + 1 }, { merge: true });
  });
  renderList();
  await batch.commit();
  showToast("Sıralama güncellendi");
});

$("list").onclick = async e => {
  const t = e.target;
  const id = t.dataset.r || t.dataset.d || t.closest(".song")?.dataset.id;
  if (!id) return;
  if (t.dataset.r) {
    const n = prompt("Yeni şarkı adı:", songs[id].name);
    if (n && n.trim()) {
      songs[id].name = n.trim();
      await setDoc(doc(db, "songs", id), { name: songs[id].name }, { merge: true });
      renderList();
      if (cur === id) show(true);
      showToast("Şarkı adı güncellendi");
    }
  } else if (t.dataset.d) {
    if (confirm(`"${songs[id].name}" silinsin mi?`)) {
      await deleteDoc(doc(db, "songs", id));
      showToast("Şarkı silindi");
    }
  } else {
    clearAlignSel();
    alignHistory = [];
    cur = id;
    off = 0;
    show(false, true);
    renderList();
    closeSideDrawer();
  }
};

$("bAdd").onclick = async () => {
  const n = prompt("Yeni Şarkı Adı:");
  if (!n || !n.trim()) return;
  const id = crypto.randomUUID();
  const o = Math.max(0, ...Object.values(songs).map(s => s.order ?? 0)) + 1;
  songs[id] = {
    name: n.trim(), order: o, sozler: "", tab_not: "",
    kapo: "Yok", ritim: "4/4", tags: [], lineup: DEF_ROLES.map(roleOf), customChords: [], hiddenChords: []
  };
  await setDoc(doc(db, "songs", id), songs[id]);
  cur = id;
  alignHistory = [];
  show(false, true);
  renderList();
  closeSideDrawer();
  showToast(`"${n.trim()}" eklendi`);
};

$("tagf").onclick = e => {
  const f = e.target.dataset.f;
  if (f === undefined) return;
  if (f === "") filters.clear();
  else filters.has(f) ? filters.delete(f) : filters.add(f);

  document.querySelectorAll("#tagf button").forEach(b => {
    const bf = b.dataset.f;
    if (bf === "") {
      const on = filters.size === 0;
      b.classList.toggle("on", on);
      b.style.background = "";
      b.style.color = "";
    } else {
      const on = filters.has(bf);
      b.classList.toggle("on", on);
      b.style.background = on ? TAGS[bf] : "";
      b.style.color = on ? contrastFg(TAGS[bf]) : TAGS[bf];
    }
  });
  renderList();
};

// --- ŞARKI GÖSTERİMİ & MADDE MADDE SAHNE KADROSU BİLGİSİ ---
function normalizeNotepadHtml(raw) {
  if (!raw) return "";
  if (!/<(span|p|br|div|font)\b/i.test(raw)) return esc(raw);
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/>\s*\n\s*</g, "><")
    .replace(/<p[^>]*>\s*(<br\s*\/?>)?\s*<\/p>/gi, "<br>")
    .replace(/<div[^>]*>\s*(<br\s*\/?>)?\s*<\/div>/gi, "<br>")
    .replace(/<p[^>]*>/gi, "<div>")
    .replace(/<\/p>/gi, "</div>");
}

function rhyOpts(s) {
  $("capo").innerHTML = [...new Set([...CAPO, s?.kapo].filter(Boolean))].map(c => `<option>${esc(c)}</option>`).join("");
  const r = [...new Set([...customRhythms, s?.ritim].filter(Boolean))];
  $("rhy").innerHTML = r.map(x => `<option>${esc(x)}</option>`).join("");
}

function updateBanner() {
  const s = songs[cur];
  if (!s) return;
  const assigned = getLine(s).filter(r => r.person.trim());
  const roleListHtml = assigned.length
    ? `<div class="sb-role-list">${assigned.map(r => `<div class="sb-role-item">
        <span class="sb-role-bullet">•</span>
        <span>${r.icon} <b>${esc(r.title)}:</b> <b>${esc(r.person)}</b>${r.cue ? ` <span style="color:#F59E0B">[${esc(r.cue)}]</span>` : ""}${r.note ? ` <span style="color:#38BDF8">— ${esc(r.note)}</span>` : ""}</span>
      </div>`).join("")}</div>`
    : "";

  $("stageBanner").innerHTML = `
    <div class="sb-meta-row">Kapo: <b>${esc(s.kapo || "Yok")}</b> &nbsp;•&nbsp; Ritim: <b>${esc(s.ritim || "4/4")}</b></div>
    ${roleListHtml}`;
}

function triggerSongFade() {
  [ed, $("chordGrid")].forEach(el => {
    if (!el) return;
    el.classList.remove("song-fade");
    void el.offsetWidth;
    el.classList.add("song-fade");
  });
}

function show(keep, animate = false) {
  const s = songs[cur];
  document.body.classList.toggle("has", !!s);
  syncEditorEditableState();
  $("title").textContent = s ? s.name.toUpperCase() : "REPERTUVAR SEÇİN";
  if (!s) {
    ed.innerHTML = "";
    tabEl.value = "";
    $("chordGrid").innerHTML = "";
    setEdSize(DEFAULT_ED_SIZE, false);
    setTabSize(DEFAULT_TAB_SIZE, false);
    return;
  }

  rhyOpts(s);
  updLineBtn();
  updateBanner();
  $("capo").value = s.kapo || "Yok";
  $("rhy").value = s.ritim || "4/4";

  document.querySelectorAll("#tags button").forEach(b => {
    const tn = b.dataset.t;
    const on = (s.tags || []).includes(tn);
    b.classList.toggle("on", on);
    b.style.background = on ? TAGS[tn] : "";
    b.style.color = on ? contrastFg(TAGS[tn]) : TAGS[tn];
  });

  renderGenreChips();

  const savedFont = songFonts[cur] || {};
  const targetEd = savedFont.ed ?? DEFAULT_ED_SIZE;
  const targetTab = savedFont.tab ?? DEFAULT_TAB_SIZE;

  const st = ed.scrollTop;
  ed.innerHTML = normalizeNotepadHtml(s.sozler || "");
  setEdSize(targetEd, false);
  setTabSize(targetTab, false);
  tabEl.value = s.tab_not || "";
  if (keep) ed.scrollTop = st;
  else { ed.scrollTop = 0; off = 0; }
  updateTransposeBtn();
  renderChordDiagrams();
  if (animate) triggerSongFade();
}

ed.oninput = () => {
  ed.querySelectorAll(".brk:empty").forEach(s => s.remove());
  upd("sozler", ed.innerHTML);
  renderChordDiagrams();
};
ed.onpaste = e => {
  e.preventDefault();
  const txt = e.clipboardData.getData("text/plain").replace(/\t/g, "    ");
  document.execCommand("insertText", false, txt);
};
tabEl.oninput = e => upd("tab_not", e.target.value);
$("bTabTpl").onclick = () => {
  const tpl = "\n1 e|---||\n2 B|---||\n3 G|---||\n4 D|---||\n5 A|---||\n6 E|---||\n";
  tabEl.value += tpl;
  upd("tab_not", tabEl.value);
};

$("capo").onchange = e => { upd("kapo", e.target.value); updateBanner(); renderList(); };
$("rhy").onchange = e => { upd("ritim", e.target.value); updateBanner(); renderList(); };
$("bAddRhy").onclick = () => {
  const r = prompt("Yeni ritim kalıbı (Örn: 4/4 A-AY-YAY):");
  if (r && r.trim() && !customRhythms.includes(r.trim())) {
    customRhythms.push(r.trim());
    saveMetaToCloud();
    if (cur) { upd("ritim", r.trim()); show(true); renderList(); }
    showToast("Yeni ritim eklendi");
  }
};
$("bDelRhy").onclick = () => {
  const val = $("rhy").value;
  if (!val || !confirm(`"${val}" ritmi kayıtlı listeden silinsin mi?`)) return;
  customRhythms = customRhythms.filter(x => x !== val);
  saveMetaToCloud();
  if (cur) rhyOpts(songs[cur]);
  showToast("Ritim silindi");
};

$("tags").onclick = e => {
  const t = e.target.dataset.t;
  if (!t || !cur) return;
  const a = new Set(songs[cur].tags || []);
  a.has(t) ? a.delete(t) : a.add(t);
  upd("tags", [...a]);
  show(true);
  renderList();
};

// --- ŞARKI TÜRÜ: CHECKBOX PENCERESİ, ROZETLER, FİLTRE ---
function genresOf(s) {
  const set = new Set(Array.isArray(s?.genres) ? s.genres : []);
  (s?.tags || []).forEach(t => { if (LEGACY_GENRE[t]) set.add(LEGACY_GENRE[t]); });
  return [...set];
}

function saveCustomGenres() {
  try { localStorage.customGenres = JSON.stringify(customGenres); } catch {}
  setDoc(doc(db, "meta", "studio"), { customGenres }, { merge: true }).catch(() => {});
}

function genreMaster() {
  const extra = new Set(customGenres);
  Object.values(songs).forEach(s => genresOf(s).forEach(g => { if (!GENRE_DEFAULT.has(g)) extra.add(g); }));
  const extraArr = [...extra];
  return { extra: extraArr, all: [...GENRE_GROUPS.flatMap(g => g.items), ...extraArr] };
}

function orderGenres(arr) {
  const all = genreMaster().all;
  const idx = g => { const i = all.indexOf(g); return i < 0 ? 9999 : i; };
  return [...new Set(arr)].sort((a, b) => idx(a) - idx(b));
}

function setSongGenres(arr, refreshList = true) {
  if (!cur || !songs[cur]) return;
  const oldTags = songs[cur].tags || [];
  const newTags = oldTags.filter(t => !LEGACY_GENRE[t]);   // eski Slow/Fast artık tür olarak saklanıyor
  if (newTags.length !== oldTags.length) upd("tags", newTags);
  upd("genres", arr);
  renderGenreChips();
  if (refreshList) renderList();
}

function renderGenreChips() {
  const wrap = $("genreChips"), btn = $("bGenre");
  if (!wrap || !btn) return;
  const g = cur && songs[cur] ? genresOf(songs[cur]) : [];
  btn.textContent = g.length ? `🎼 Tür (${g.length})` : "🎼 Tür";
  btn.classList.toggle("has", g.length > 0);
  wrap.innerHTML = g.map(n => `<span class="genre-chip">${esc(n)}</span>`).join("");
}

function updateGenreFilterBtn() {
  const b = $("bGenreF");
  if (!b) return;
  b.classList.toggle("on", gFilter.size > 0);
  b.textContent = gFilter.size ? `🎼${gFilter.size}` : "🎼";
  b.title = gFilter.size ? `Tür filtresi: ${[...gFilter].join(", ")}` : "Türe göre filtrele";
}

function openGenreDialog(mode) {
  const isSong = mode === "song";
  if (isSong && !cur) return showToast("Önce bir şarkı seçin");
  const dlg = $("dlg");
  dlg.dataset.mode = "genre";
  const current = () => (isSong ? new Set(genresOf(songs[cur])) : gFilter);

  const render = () => {
    const sel = current();
    const { extra } = genreMaster();
    const groups = [...GENRE_GROUPS, ...(extra.length ? [{ name: "Özel / Eklenenler", items: extra }] : [])];
    dlg.innerHTML = `
      <div class="dh"><span>${isSong ? `🎼 Tür — ${esc(songs[cur].name)}` : "🔎 Türe Göre Filtrele"}</span><button onclick="this.closest('dialog').close()">✕</button></div>
      <div class="gnr-body">
        <div class="gnr-hint">${isSong
          ? "İstediğin kadar tür işaretle. Değişiklikler otomatik kaydedilir."
          : "İşaretlediğin türlerden <b>herhangi birine</b> sahip şarkılar listelenir."}</div>
        ${groups.map(g => `
          <div class="gnr-group">
            <div class="gnr-title">${esc(g.name)}</div>
            <div class="gnr-grid">${g.items.map(n => `
              <label class="gnr ${sel.has(n) ? "on" : ""}"><input type="checkbox" value="${esc(n)}" ${sel.has(n) ? "checked" : ""}><i class="gbox"></i><span>${esc(n)}</span></label>`).join("")}
            </div>
          </div>`).join("")}
        ${isSong ? `
          <div class="gnr-add">
            <input id="gnrAddInp" placeholder="＋ Kendi türünü yaz (örn: Rumba)" maxlength="28">
            <button id="gnrAddBtn">Ekle</button>
          </div>` : ""}
        <div class="gnr-actions">
          <button id="gnrClear">Temizle</button>
          <button id="gnrDone" class="on">Tamam</button>
        </div>
      </div>`;

    $("gnrDone").onclick = () => dlg.close();
    $("gnrClear").onclick = () => {
      if (isSong) setSongGenres([], false);
      else { gFilter.clear(); updateGenreFilterBtn(); renderList(); }
      render();
    };
    if (isSong) {
      const addCustom = () => {
        const inp = $("gnrAddInp");
        const name = (inp.value || "").trim().replace(/\s+/g, " ").slice(0, 28);
        if (!name) return;
        const found = genreMaster().all.find(x => x.toLocaleLowerCase("tr") === name.toLocaleLowerCase("tr"));
        if (!found) { customGenres.push(name); saveCustomGenres(); }
        setSongGenres(orderGenres([...genresOf(songs[cur]), found || name]), false);
        render();
      };
      $("gnrAddBtn").onclick = addCustom;
      $("gnrAddInp").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } };
    }
  };

  dlg.onchange = e => {
    const inp = e.target;
    if (!inp.matches || !inp.matches(".gnr input")) return;
    const name = inp.value;
    if (isSong) {
      const set = new Set(genresOf(songs[cur]));
      inp.checked ? set.add(name) : set.delete(name);
      setSongGenres(orderGenres([...set]), false);
    } else {
      inp.checked ? gFilter.add(name) : gFilter.delete(name);
      updateGenreFilterBtn();
      renderList();
    }
    inp.closest(".gnr").classList.toggle("on", inp.checked);
  };
  dlg.addEventListener("close", () => {
    dlg.onchange = null;
    if (isSong) renderList();
    updateGenreFilterBtn();
  }, { once: true });

  render();
  if (!dlg.open) dlg.showModal();
}

$("bGenre").onclick = () => openGenreDialog("song");
$("genreChips").onclick = () => openGenreDialog("song");
$("bGenreF").onclick = () => openGenreDialog("filter");
updateGenreFilterBtn();

// --- KIRMIZI AKOR ALGILAMA, BARELİ EŞLEŞTİRME & ELLE EKLE/KALDIR ---
function parseHexOrRgbColor(str) {
  if (!str) return null;
  const s = str.trim().toLowerCase();
  if (s === "red") return [255, 0, 0];
  if (s.startsWith("#")) {
    const h = s.slice(1);
    if (h.length === 3) return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
    if (h.length >= 6) return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  const m = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (m) return [+m[1], +m[2], +m[3]];
  return null;
}

const isRedEl = el => {
  let curr = el;
  while (curr && curr !== ed) {
    if (curr.nodeType === 1) {
      if (curr.dataset?.customPaint === "1") return false;
      const rgb = parseHexOrRgbColor(curr.style?.color)
        || parseHexOrRgbColor(curr.getAttribute?.("color"))
        || parseHexOrRgbColor(getComputedStyle(curr).color);
      if (rgb) {
        const [r, g, b] = rgb;
        if (r >= 130 && r > g * 1.45 && r > b * 1.45) return true;
      }
    }
    curr = curr.parentElement;
  }
  return false;
};

function extractActiveChords() {
  const hidden = new Set(cur ? (songs[cur]?.hiddenChords || []) : []);
  const found = new Set();
  const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    if (!isRedEl(n.parentElement)) continue;
    for (const tok of n.nodeValue.trim().split(/\s+/)) {
      const clean = tok.replace(/^[(\[{.,;:|–—-]+|[)\]}.,;:|–—-]+$/g, "");
      if (clean && /^[A-G][#b]?/.test(clean) && !hidden.has(clean)) found.add(clean);
    }
  }
  if (cur && Array.isArray(songs[cur]?.customChords)) {
    songs[cur].customChords.forEach(c => { if (!hidden.has(c)) found.add(c); });
  }
  return [...found];
}

function addChordToCurrentSong(chordName) {
  if (!cur || !chordName) return;
  const clean = chordName.trim();
  const custom = new Set(songs[cur].customChords || []);
  const hidden = new Set(songs[cur].hiddenChords || []);
  hidden.delete(clean);
  custom.add(clean);
  songs[cur].hiddenChords = [...hidden];
  songs[cur].customChords = [...custom];
  queueSave();
  renderChordDiagrams();
  showToast(`"${clean}" şarkının akor paneline eklendi`);
}

function removeChordFromCurrentSong(chordName) {
  if (!cur || !chordName) return;
  const custom = new Set(songs[cur].customChords || []);
  const hidden = new Set(songs[cur].hiddenChords || []);
  custom.delete(chordName);
  hidden.add(chordName);
  songs[cur].customChords = [...custom];
  songs[cur].hiddenChords = [...hidden];
  queueSave();
  renderChordDiagrams();
  showToast(`"${chordName}" şarkıdan kaldırıldı`);
}

function renderChordDiagrams(manualNotify = false) {
  if (!cur) {
    $("chordGrid").innerHTML = `<div style="opacity:.55;font-size:12px;padding:12px;text-align:center">Şarkı seçildiğinde kırmızı akorlar taranıp burada gösterilir.</div>`;
    return;
  }
  const chords = extractActiveChords();
  if (!chords.length) {
    $("chordGrid").innerHTML = `<div style="opacity:.55;font-size:12px;padding:12px;text-align:center">Gösterilecek akor yok.<br><b>+ Akor</b> ile ekleyebilir veya <b>🔄 Senkronize</b> ile gizlenenleri geri getirebilirsin.</div>`;
    if (manualNotify) showToast("Şarkıda gösterilecek akor bulunamadı");
    return;
  }
  $("chordGrid").innerHTML = chords.map(c => {
    const hit = getSelectedPngForChord(c);
    const label = hit ? hit.key : c;
    const varBtn = hit && hit.total > 1
      ? `<button class="card-var-btn" data-varch="${esc(c)}" title="Diğer basış varyasyonunu göster (${hit.total} seçenek)">↻</button>`
      : "";
    return `<div class="chordCard" data-ch="${esc(c)}" title="Büyütmek için tıkla">
      ${varBtn}
      <button class="card-del-btn" data-delch="${esc(c)}" title="Bu şarkıdan kaldır">✕</button>
      <b>${esc(label)}</b>
      ${renderChordVisual(c)}
    </div>`;
  }).join("");
  if (manualNotify) showToast(`${chords.length} akor PNG kütüphanesiyle senkronize edildi`);
}
renderChordDiagrams();

$("bSyncChords").onclick = async () => {
  await fetchCloudPngChords();
  if (cur && songs[cur]?.hiddenChords?.length) {
    songs[cur].hiddenChords = [];
    queueSave();
  }
  renderChordDiagrams(true);
};

$("bAddCustomChord").onclick = () => {
  if (!cur) return alert("Önce soldan bir şarkı seçin.");
  const dlg = $("dlg");
  dlg.dataset.mode = "addchord";
  const allNames = Object.keys(pngChordLib).sort((a, b) => a.localeCompare(b, "tr"));

  dlg.innerHTML = `
    <div class="dh"><span>➕ Şarkıya Elle Akor Ekle</span><button onclick="this.closest('dialog').close()">✕</button></div>
    <div style="padding:14px;display:flex;flex-direction:column;gap:10px">
      <div style="display:flex;gap:6px;justify-content:center">
        <input id="manualChordInp" placeholder="Akor adı yaz veya aşağıdan seç (Örn: F, Bm)..." style="flex:1">
        <button id="manualChordGo" class="on">Ekle</button>
      </div>
      ${allNames.length ? `<div class="lib-grid" style="max-height:46vh;padding:4px">
        ${allNames.map(n => `<div class="lib-item" style="cursor:pointer" data-pickch="${esc(n)}">
          <b>${esc(n)}</b>
          <img src="${pngChordLib[n]}" alt="${esc(n)}" style="width:72px;height:82px">
        </div>`).join("")}
      </div>` : `<div class="empty">Kütüphanede henüz PNG yüklü değil; yukarıdan akor adını yazıp ekleyebilirsin.</div>`}
    </div>`;
  dlg.showModal();

  $("manualChordGo").onclick = () => {
    const val = $("manualChordInp").value.trim();
    if (!val) return;
    addChordToCurrentSong(val);
    dlg.close();
  };
  dlg.querySelectorAll("[data-pickch]").forEach(el => {
    el.onclick = () => {
      addChordToCurrentSong(el.dataset.pickch);
      dlg.close();
    };
  });
};

$("chordGrid").onclick = e => {
  const delBtn = e.target.closest("[data-delch]");
  if (delBtn) {
    e.stopPropagation();
    removeChordFromCurrentSong(delBtn.dataset.delch);
    return;
  }
  const varBtn = e.target.closest("[data-varch]");
  if (varBtn) {
    e.stopPropagation();
    const k = varBtn.dataset.varch;
    chordVariantIdx[k] = (chordVariantIdx[k] || 0) + 1;
    renderChordDiagrams();
    return;
  }
  const card = e.target.closest(".chordCard");
  if (!card) return;
  const ch = card.dataset.ch;
  const hit = getSelectedPngForChord(ch);
  const titleName = hit ? hit.key : ch;

  const dlg = $("dlg");
  dlg.dataset.mode = "zoom";
  dlg.style.width = "min(380px, 90vw)";
  dlg.innerHTML = `
    <div class="dh">
      <span>🎸 ${esc(titleName)}</span>
      <button onclick="this.closest('dialog').style.width='';this.closest('dialog').close()">✕</button>
    </div>
    <div class="zoom-modal-body">
      <div class="zoom-frame">${renderChordVisual(ch)}</div>
      <div style="display:flex;gap:8px;justify-content:center">
        ${hit && hit.total > 1 ? `<button id="zoomNextVar">↻ Diğer Basış (${hit.total})</button>` : ""}
        <button id="zoomRemoveChord" class="danger">🗑 Şarkıdan Kaldır</button>
      </div>
    </div>`;
  dlg.onclose = () => { dlg.style.width = ""; };
  dlg.showModal();

  if ($("zoomNextVar")) {
    $("zoomNextVar").onclick = () => {
      chordVariantIdx[ch] = (chordVariantIdx[ch] || 0) + 1;
      renderChordDiagrams();
      card.click();
    };
  }
  $("zoomRemoveChord").onclick = () => {
    removeChordFromCurrentSong(ch);
    dlg.close();
  };
};

// --- TRANSPOZE ---
const S = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const EN = { Db: "C#", Eb: "D#", Gb: "F#", Ab: "G#", Bb: "A#", Cb: "B", Fb: "E", "E#": "F", "B#": "C" };
const tr = (r, n) => { const i = S.indexOf(EN[r] || r); return i < 0 ? r : S[((i + n) % 12 + 12) % 12]; };
const W = /^([(\[{.,;:|–—-]*)(.*?)([)\]}.,;:|–—-]*)$/;
const C = /^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/;
function tt(t, n) {
  const w = t.match(W);
  if (!w || !w[2]) return t;
  const m = w[2].match(C);
  if (!m) return t;
  return w[1] + tr(m[1], n) + m[2] + (m[3] ? "/" + tr(m[3], n) : "") + w[3];
}

function updateTransposeBtn() {
  const b = $("tRs");
  if (off === 0) { b.textContent = "Ton: 0"; b.style.borderColor = ""; b.style.color = ""; }
  else if (off > 0) { b.textContent = `Ton: +${off}`; b.style.borderColor = "#22C55E"; b.style.color = "#22C55E"; }
  else { b.textContent = `Ton: ${off}`; b.style.borderColor = "#F59E0B"; b.style.color = "#F59E0B"; }
}

function transpose(n) {
  if (!cur || !n) return;
  const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
  let x;
  while ((x = w.nextNode())) {
    if (!isRedEl(x.parentElement)) continue;
    x.nodeValue = x.nodeValue.replace(/(\S+)( *)/g, (m, t, sp) => {
      const nt = tt(t, n), d = nt.length - t.length;
      if (!sp) return nt;
      const k = d > 0 ? sp.length - Math.min(d, Math.max(0, sp.length - 1)) : sp.length - d;
      return nt + " ".repeat(Math.max(1, k));
    });
  }
  off += n;
  upd("sozler", ed.innerHTML);
  updateTransposeBtn();
  renderChordDiagrams();
  showToast(`Transpoze: ${off > 0 ? "+" + off : off}`);
}
$("tDn").onclick = () => transpose(-1);
$("tUp").onclick = () => transpose(1);
$("tRs").onclick = () => transpose(-off);

// --- SAĞ TIK MENÜSÜ: SEÇİLİ METNİ BOYA + YAN PARANTEZ ---
const PAINT_SWATCHES = ["#FF2A2A", "#F97316", "#FACC15", "#22C55E", "#38BDF8", "#A78BFA", "#F472B6", "#FFFFFF"];
const BRK_REPS = ["", "x2", "x3", "x4"];
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
const getPaintColor = () => localStorage.customPaintColor || "#38BDF8";

let ctxRange = null;      // menü açılırken seçili metin
let ctxTarget = null;     // düzenlenen mevcut parantez (span.brk)
let brkNewRep = localStorage.brkRep ?? "x2";
let brkNewSz = clampN(+localStorage.brkSz || 3, 1, 6);
let brkNewColor = localStorage.brkColor || "";

function currentEdRange() {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
  const r = sel.getRangeAt(0);
  return ed.contains(r.commonAncestorContainer) ? r.cloneRange() : null;
}

function findBrk(node) {
  const el = node && (node.nodeType === 3 ? node.parentElement : node);
  const b = el && el.closest ? el.closest(".brk") : null;
  return b && ed.contains(b) ? b : null;
}

function paintRange(range, col) {
  if (!cur) return showToast("Önce bir şarkı seçin");
  if (!range || range.collapsed) return showToast("Önce boyanacak metni seçin");
  const span = document.createElement("span");
  span.dataset.customPaint = "1";
  span.style.color = col;
  try {
    const frag = range.extractContents();
    frag.querySelectorAll("span, font").forEach(el => {
      el.style.color = col;
      el.dataset.customPaint = "1";
    });
    span.appendChild(frag);
    range.insertNode(span);
    ed.normalize();
  } catch {
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand("styleWithCSS", false, true);
    document.execCommand("foreColor", false, col);
  }
  window.getSelection()?.removeAllRanges();
  upd("sozler", ed.innerHTML);
  showToast("Seçili metin boyandı");
}

function addBracket() {
  if (!cur || !ctxRange) return showToast("Önce parantezlenecek metni seçin");
  const range = ctxRange.cloneRange();
  const span = document.createElement("span");
  span.className = "brk";
  span.dataset.rep = brkNewRep;
  span.dataset.sz = String(brkNewSz);
  if (brkNewColor) span.dataset.c = brkNewColor;
  try {
    span.appendChild(range.extractContents());
    range.insertNode(span);
  } catch {
    try { range.surroundContents(span); }
    catch { return showToast("Bu seçime parantez eklenemedi"); }
  }
  ed.normalize();
  window.getSelection()?.removeAllRanges();
  upd("sozler", ed.innerHTML);
  scheduleBrackets(true);
  showToast("Parantez eklendi");
}

function removeBracket(span) {
  if (!span || !span.parentNode) return;
  while (span.firstChild) span.parentNode.insertBefore(span.firstChild, span);
  span.remove();
  ed.normalize();
  upd("sozler", ed.innerHTML);
  scheduleBrackets(true);
  showToast("Parantez kaldırıldı");
}

// --- Menü ---
const ctxMenu = document.createElement("div");
ctxMenu.id = "ctxMenu";
document.body.appendChild(ctxMenu);

function repRowHtml(act, curRep) {
  const custom = curRep && !BRK_REPS.includes(curRep);
  return `<div class="ctx-row">` +
    BRK_REPS.map(r => `<button data-act="${act}" data-v="${r}" class="${curRep === r ? "on" : ""}">${r || "Yok"}</button>`).join("") +
    `<button data-act="${act}" data-v="__custom" class="${custom ? "on" : ""}" title="Özel yazı">✎${custom ? " " + esc(curRep) : ""}</button></div>`;
}

function brkColorRowHtml(act, curCol) {
  return `<div class="ctx-sw">${PAINT_SWATCHES.map(c => `<button class="ctx-swb" data-act="${act}" data-v="${c}" style="background:${c}${curCol === c ? ";outline:2px solid var(--fg)" : ""}" title="${c}"></button>`).join("")}</div>
    <div class="ctx-row">
      <button data-act="${act}" data-v="" class="${curCol ? "" : "on"}">Varsayılan renk</button>
      <input type="color" class="brkColorInp" data-act="${act}" value="${curCol || "#00ACC1"}" title="Özel parantez rengi">
    </div>`;
}

function renderCtx() {
  const col = getPaintColor();
  let h = "";
  if (ctxRange) {
    h += `<div class="ctx-title">🖌️ Seçili Metni Boya</div>
      <div class="ctx-sw">${PAINT_SWATCHES.map(c => `<button class="ctx-swb" data-pc="${c}" style="background:${c}" title="${c}"></button>`).join("")}</div>
      <div class="ctx-row">
        <button data-act="paintLast">🖌️ Son renk<i class="ctx-dot" style="background:${col}"></i></button>
        <input type="color" id="customPaintColor" value="${col}" title="Özel renk seç ve boya">
      </div>
      <div class="ctx-sep"></div>
      <div class="ctx-title">［ Yan Parantez Ekle (solda yazı)</div>
      ${repRowHtml("newRep", brkNewRep)}
      <div class="ctx-title">Parantez rengi</div>
      ${brkColorRowHtml("newCol", brkNewColor)}
      <div class="ctx-row"><button data-act="newSzDn">−</button><span>Boyut ${brkNewSz}</span><button data-act="newSzUp">+</button></div>
      <button class="wide on" data-act="addBrk">［ Seçili Yere Parantez Ekle</button>`;
  }
  if (ctxTarget) {
    const rep = ctxTarget.dataset.rep || "";
    const sz = clampN(+ctxTarget.dataset.sz || 3, 1, 6);
    if (h) h += `<div class="ctx-sep"></div>`;
    h += `<div class="ctx-title">［ Bu Parantezi Düzenle</div>
      ${repRowHtml("editRep", rep)}
      <div class="ctx-title">Parantez rengi</div>
      ${brkColorRowHtml("editCol", ctxTarget.dataset.c || "")}
      <div class="ctx-row"><button data-act="editSzDn">−</button><span>Boyut ${sz}</span><button data-act="editSzUp">+</button></div>
      <button class="wide danger" data-act="delBrk">🗑️ Parantezi Kaldır</button>`;
  }
  ctxMenu.innerHTML = h;
}

function closeCtx() {
  ctxMenu.classList.remove("open");
  ctxRange = null;
  ctxTarget = null;
}

function openCtx(x, y, range, target) {
  if (!range && !target) return;
  ctxRange = range;
  ctxTarget = target;
  hideCtxChip();
  renderCtx();
  ctxMenu.classList.add("open");
  const w = ctxMenu.offsetWidth, hgt = ctxMenu.offsetHeight;
  const vw = window.innerWidth, vh = window.innerHeight;
  let left = Math.min(x, vw - w - 8);
  let top = y + 6;
  if (top + hgt > vh - 8) top = Math.max(8, y - hgt - 6);
  if (top + hgt > vh - 8) top = Math.max(8, vh - hgt - 8);
  ctxMenu.style.left = Math.max(8, left) + "px";
  ctxMenu.style.top = top + "px";
}

function askCustomRep(curVal) {
  const v = prompt("Parantezin sağına yazılacak yazı (örn: x2, 2 kez, nakarat):", curVal || "x2");
  return v === null ? null : v.trim();
}

function setPaintColor(col) {
  localStorage.customPaintColor = col;
}

function doPaint(col) {
  setPaintColor(col);
  const r = ctxRange;
  closeCtx();
  paintRange(r, col);
}

// seçimi kaybetmemek için menüde mousedown'u engelle (renk kutusu hariç)
ctxMenu.addEventListener("mousedown", e => { if (e.target.tagName !== "INPUT") e.preventDefault(); });
ctxMenu.addEventListener("input", e => {
  if (e.target.id === "customPaintColor") setPaintColor(e.target.value);
});
function applyBrkColor(act, col) {
  if (act === "newCol") {
    brkNewColor = col; localStorage.brkColor = col; renderCtx();
  } else if (act === "editCol" && ctxTarget) {
    if (col) ctxTarget.dataset.c = col; else delete ctxTarget.dataset.c;
    upd("sozler", ed.innerHTML); scheduleBrackets(true); renderCtx();
  }
}
ctxMenu.addEventListener("change", e => {
  if (e.target.id === "customPaintColor") doPaint(e.target.value);
  else if (e.target.classList.contains("brkColorInp")) applyBrkColor(e.target.dataset.act, e.target.value);
});
ctxMenu.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.pc) return doPaint(b.dataset.pc);
  const act = b.dataset.act;
  switch (act) {
    case "paintLast": doPaint(getPaintColor()); break;
    case "newCol": case "editCol": applyBrkColor(act, b.dataset.v); break;
    case "newRep": {
      let v = b.dataset.v;
      if (v === "__custom") { v = askCustomRep(brkNewRep); if (v === null) return; }
      brkNewRep = v; localStorage.brkRep = v; renderCtx(); break;
    }
    case "newSzDn": case "newSzUp":
      brkNewSz = clampN(brkNewSz + (act === "newSzUp" ? 1 : -1), 1, 6);
      localStorage.brkSz = brkNewSz; renderCtx(); break;
    case "addBrk": { addBracket(); closeCtx(); break; }
    case "editRep": {
      if (!ctxTarget) return;
      let v = b.dataset.v;
      if (v === "__custom") { v = askCustomRep(ctxTarget.dataset.rep); if (v === null) return; }
      ctxTarget.dataset.rep = v;
      upd("sozler", ed.innerHTML); scheduleBrackets(true); renderCtx(); break;
    }
    case "editSzDn": case "editSzUp": {
      if (!ctxTarget) return;
      const s = clampN((+ctxTarget.dataset.sz || 3) + (act === "editSzUp" ? 1 : -1), 1, 6);
      ctxTarget.dataset.sz = String(s);
      upd("sozler", ed.innerHTML); scheduleBrackets(true); renderCtx(); break;
    }
    case "delBrk": { const t = ctxTarget; closeCtx(); removeBracket(t); break; }
  }
});

// sağ tık: seçili metin varsa kendi menümüzü aç
ed.addEventListener("contextmenu", e => {
  if (!cur) return;
  const range = currentEdRange();
  if (!range) return; // seçim yoksa tarayıcının normal menüsü
  e.preventDefault();
  openCtx(e.clientX, e.clientY, range, findBrk(range.startContainer));
});

document.addEventListener("pointerdown", e => {
  if (ctxMenu.classList.contains("open") && !ctxMenu.contains(e.target)) closeCtx();
}, true);
document.addEventListener("keydown", e => { if (e.key === "Escape") closeCtx(); });
window.addEventListener("resize", closeCtx);

// dokunmatik cihazlarda sağ tık olmadığı için seçimin altında küçük bir kısayol
const ctxChip = document.createElement("button");
ctxChip.id = "ctxChip";
ctxChip.type = "button";
ctxChip.textContent = "🖌️ Boya / ［ Parantez";
document.body.appendChild(ctxChip);
let chipTimer = null;
function hideCtxChip() { clearTimeout(chipTimer); ctxChip.classList.remove("show"); }
if (window.matchMedia && matchMedia("(pointer: coarse)").matches) {
  document.addEventListener("selectionchange", () => {
    clearTimeout(chipTimer);
    chipTimer = setTimeout(() => {
      const r = currentEdRange();
      if (!r || !cur || ctxMenu.classList.contains("open")) return ctxChip.classList.remove("show");
      const rects = r.getClientRects();
      const last = rects[rects.length - 1] || r.getBoundingClientRect();
      ctxChip.classList.add("show");
      const w = ctxChip.offsetWidth;
      ctxChip.style.left = clampN(last.right - w, 8, window.innerWidth - w - 8) + "px";
      ctxChip.style.top = Math.min(last.bottom + 44, window.innerHeight - 48) + "px";
    }, 450);
  });
  ctxChip.addEventListener("pointerdown", e => e.preventDefault());
  ctxChip.addEventListener("click", () => {
    const r = currentEdRange();
    if (!r) return hideCtxChip();
    const b = ctxChip.getBoundingClientRect();
    openCtx(b.left, b.bottom, r, findBrk(r.startContainer));
  });
}

// --- Parantez çizimi (metnin üstünde bindirme katmanı; yer kaplamaz) ---
const brkLayer = $("brkLayer");
let brkRaf = 0, brkFull = false;

function scheduleBrackets(full) {
  brkFull = brkFull || !!full;
  if (brkRaf) return;
  brkRaf = requestAnimationFrame(() => {
    brkRaf = 0;
    const f = brkFull; brkFull = false;
    renderBrackets(f);
  });
}

function brkGeom(span) {
  const tw = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
  const r = document.createRange();
  let top = Infinity, bottom = -Infinity, last = null, n;
  while ((n = tw.nextNode())) {
    if (!n.nodeValue.trim()) continue;
    r.selectNodeContents(n);
    for (const q of r.getClientRects()) {
      if (q.width <= 0 && q.height <= 0) continue;
      top = Math.min(top, q.top);
      bottom = Math.max(bottom, q.bottom);
      if (!last || q.bottom > last.bottom + 1 || (Math.abs(q.bottom - last.bottom) <= 1 && q.right > last.right)) last = q;
    }
  }
  return last ? { top, bottom, last } : null;
}

function brkDepth(span) {
  let d = 0, p = span.parentElement;
  while (p && p !== ed) { if (p.classList?.contains("brk")) d++; p = p.parentElement; }
  return d;
}

function renderBrackets(fullPad) {
  if (!brkLayer) return;
  ed.querySelectorAll(".brk").forEach(s => { if (!s.textContent && !s.querySelector("br,img")) s.remove(); });
  const spans = [...ed.querySelectorAll(".brk")];
  brkLayer.textContent = "";

  const phone = document.body.classList.contains("view-phone");
  const dims = spans.map(s => {
    const sz = clampN(+s.dataset.sz || 3, 1, 6);
    return phone
      ? { s, sz, w: 3 + sz * 1.4, t: Math.max(1.2, sz * 0.5), depth: brkDepth(s) }
      : { s, sz, w: 4 + sz * 2, t: Math.max(1.5, sz * 0.7), depth: brkDepth(s) };
  });

  const edFont = parseFloat(getComputedStyle(ed).fontSize) || 16;
  dims.forEach(d => {
    d.rep = d.s.dataset.rep || "";
    d.vert = true;   // her görünümde yazı dikey: sadece 1 satır genişliği kadar yer kaplar
    d.fs = phone ? Math.max(10, Math.min(15, edFont * (0.4 + d.sz * 0.07))) : Math.max(11, edFont * (0.5 + d.sz * 0.1));
    d.lw = !d.rep ? 0 : d.vert ? Math.ceil(d.fs) + 2 : Math.ceil(d.rep.length * d.fs * 0.62) + 4;
    d.slot = d.lw + (d.lw ? (phone ? 2 : 3) : 0) + d.w + (phone ? 2 : 3);
  });

  if (fullPad) {
    ed.classList.remove("has-brk");
    if (dims.length) {
      const base = parseFloat(getComputedStyle(ed).paddingLeft) || 16;
      const need = Math.max(...dims.map(d => 4 + (d.depth + 1) * d.slot)) + 4;
      if (need > base) {
        ed.style.setProperty("--brk-pad", need + "px");
        ed.classList.add("has-brk");
      }
    }
  }
  if (!dims.length) return;

  const wr = brkLayer.getBoundingClientRect();
  const frag = document.createDocumentFragment();
  const openFor = (span, ev) => { ev.preventDefault(); ev.stopPropagation(); openCtx(ev.clientX, ev.clientY, null, span); };

  dims.forEach(({ s, w, t, depth, rep, fs, lw, slot, vert }) => {
    const g = brkGeom(s);
    if (!g) return;
    const col = s.dataset.c || "";
    const x0 = 3 + depth * slot;                 // etiket başlangıcı
    const x = x0 + (lw ? lw + (vert ? 2 : 3) : 0);            // parantez çizgisi
    const y = g.top - wr.top, h = g.bottom - g.top;

    const hit = document.createElement("div");
    hit.className = "brk-hit";
    hit.title = "Parantezi düzenlemek için tıkla";
    hit.style.cssText = `left:${x - 2}px;top:${y}px;width:${w + 8}px;height:${h}px`;
    const line = document.createElement("div");
    line.className = "brk-line";
    const rad = Math.min(w, 8);
    line.style.cssText = `width:${w}px;border-width:${t}px 0 ${t}px ${t}px;border-radius:${rad}px 0 0 ${rad}px` + (col ? `;border-color:${col}` : "");
    hit.appendChild(line);
    hit.onclick = ev => openFor(s, ev);
    hit.oncontextmenu = ev => openFor(s, ev);
    frag.appendChild(hit);

    if (rep) {
      const lb = document.createElement("div");
      lb.className = "brk-rep";
      lb.textContent = rep;
      lb.style.cssText = vert
        ? `left:${x0}px;width:${lw}px;top:${y}px;height:${h}px;display:block;writing-mode:vertical-rl;transform:rotate(180deg);text-align:center;line-height:${lw}px;font-size:${fs}px` + (col ? `;color:${col}` : "")
        : `left:${x0}px;width:${lw}px;justify-content:flex-end;top:${y + h / 2 - fs}px;height:${fs * 2}px;font-size:${fs}px` + (col ? `;color:${col}` : "");
      lb.onclick = ev => openFor(s, ev);
      lb.oncontextmenu = ev => openFor(s, ev);
      frag.appendChild(lb);
    }
  });
  brkLayer.appendChild(frag);
}

if (brkLayer) {
  new MutationObserver(() => scheduleBrackets(true)).observe(ed, {
    childList: true, subtree: true, characterData: true,
    attributes: true, attributeFilter: ["data-rep", "data-sz"]
  });
  ed.addEventListener("scroll", () => { scheduleBrackets(false); if (ctxMenu.classList.contains("open")) closeCtx(); hideCtxChip(); }, { passive: true });
  ed.addEventListener("transitionend", () => scheduleBrackets(true));
  window.addEventListener("resize", () => scheduleBrackets(true));
  new MutationObserver(() => scheduleBrackets(true)).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  if (window.ResizeObserver) new ResizeObserver(() => scheduleBrackets(true)).observe(ed);
  setTimeout(() => scheduleBrackets(true), 400);
}

// --- AKOR BOYA (ORİJİNAL) ---
let savedPaintWord = "";

function captureEditorSelection() {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;
  const txt = sel.toString().trim();
  if (!txt) return;
  const range = sel.getRangeAt(0);
  if (ed.contains(range.commonAncestorContainer)) {
    savedPaintWord = txt;
  }
}

document.addEventListener("selectionchange", () => {
  if (redMode) captureEditorSelection();
});
ed.addEventListener("mouseup", captureEditorSelection);
ed.addEventListener("touchend", () => setTimeout(captureEditorSelection, 40));

$("bRedMode").onclick = () => {
  redMode = !redMode;
  $("bRedMode").classList.toggle("on", redMode);
  $("bRedMode").textContent = redMode ? "🔴 Akor Boya: AÇIK" : "🔴 Akor Boya";
  $("bPaintNow").style.display = redMode ? "inline-flex" : "none";
  if (redMode) {
    captureEditorSelection();
    showToast("Akoru seçip '🎨 Boya' butonuna veya 'B' tuşuna basın");
  } else {
    savedPaintWord = "";
  }
};

$("bPaintNow").addEventListener("pointerdown", e => {
  e.preventDefault();
  captureEditorSelection();
  colorAllSelectedRed();
});

function colorAllSelectedRed() {
  const sel = window.getSelection();
  const liveWord = sel ? sel.toString().trim() : "";
  const word = liveWord || savedPaintWord;
  if (!word) {
    showToast("Önce boyanacak akoru metin içinden seçin");
    return;
  }
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const rx = new RegExp(`(?<![A-Za-z0-9#bçğıöşüÇĞİÖŞÜ])${escaped}(?![A-Za-z0-9#bçğıöşüÇĞİÖŞÜ])`, "g");

  const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let n;
  while ((n = w.nextNode())) {
    if (!isRedEl(n.parentElement) && rx.test(n.nodeValue)) nodes.push(n);
    rx.lastIndex = 0;
  }
  let count = 0;
  nodes.forEach(txtNode => {
    const frag = document.createDocumentFragment();
    let last = 0;
    txtNode.nodeValue.replace(rx, (match, offset) => {
      count++;
      if (offset > last) frag.appendChild(document.createTextNode(txtNode.nodeValue.slice(last, offset)));
      const sp = document.createElement("span");
      sp.style.color = "#FF2A2A";
      sp.textContent = match;
      frag.appendChild(sp);
      last = offset + match.length;
    });
    if (last < txtNode.nodeValue.length) frag.appendChild(document.createTextNode(txtNode.nodeValue.slice(last)));
    txtNode.parentNode.replaceChild(frag, txtNode);
  });
  if (sel) sel.removeAllRanges();
  savedPaintWord = "";
  upd("sozler", ed.innerHTML);
  renderChordDiagrams();
  showToast(`"${word}" (${count} eşleşme) kırmızıya boyandı`);
}

// --- MİLİMETRİK AKOR HİZALAMA (SABİT MOBİL BAR + PC SAĞ/SOL OK TUŞLARI + KLONLAMA FİX) ---
let lastPointerType = "mouse";
ed.addEventListener("pointerdown", e => {
  lastPointerType = e.pointerType || "mouse";
}, true);

// kaydedilecek HTML'den geçici "seçili akor" işaretini temizle
function edHtmlClean() {
  return ed.innerHTML
    .replace(/ class="\s*align-selected\s*"/g, "")
    .replace(/(class="[^"]*?)\s*\balign-selected\b\s*/g, "$1");
}

function pushAlignHistory() {
  alignHistory.push(edHtmlClean());
  if (alignHistory.length > 50) alignHistory.shift();
}

function undoAlign() {
  if (!alignHistory.length) {
    showToast("Geri alınacak hizalama adımı yok");
    return false;
  }
  const prevHtml = alignHistory.pop();
  clearAlignSel();
  ed.innerHTML = prevHtml;
  upd("sozler", ed.innerHTML);
  showToast("Hizalama geri alındı");
  return true;
}

function hideAlignFloat() {
  $("alignFloat")?.classList.remove("show");
}

function showFixedAlignBar(chordLabel = "") {
  const bar = $("alignFloat");
  if (!bar) return;
  if ($("afLabel")) $("afLabel").textContent = chordLabel;
  bar.classList.add("show");
}

function legacyNudgeChord(dir, recordHistory = true) {
  if (!alignSel || !alignSel.el || !document.body.contains(alignSel.el)) return;
  const el = alignSel.el;
  if (recordHistory) pushAlignHistory();

  if (dir > 0) {
    const prev = el.previousSibling;
    if (prev && prev.nodeType === 3) prev.nodeValue += " ";
    else el.parentNode.insertBefore(document.createTextNode(" "), el);

    const next = el.nextSibling;
    if (next && next.nodeType === 3 && next.nodeValue.startsWith(" ")) {
      next.nodeValue = next.nodeValue.slice(1);
    }
  } else {
    const prev = el.previousSibling;
    if (prev && prev.nodeType === 3 && prev.nodeValue.endsWith(" ")) {
      prev.nodeValue = prev.nodeValue.slice(0, -1);
      const next = el.nextSibling;
      if (next && next.nodeType === 3) next.nodeValue = " " + next.nodeValue;
      else el.parentNode.insertBefore(document.createTextNode(" "), el.nextSibling);
    }
  }

  upd("sozler", edHtmlClean());
}

// Seçili akoru satır yapısından bağımsız olarak 1 karakter sola / sağa kaydırır
function nudgeSelectedChord(dir, recordHistory = true) {
  if (!alignSel || !alignSel.el || !document.body.contains(alignSel.el)) return;
  const el = alignSel.el;
  const pos = chordPosition(el);
  if (!pos) return legacyNudgeChord(dir, recordHistory);
  const newCol = pos.col + dir;
  if (newCol < 0) return;
  if (recordHistory) pushAlignHistory();
  const moved = relocateChord(el, pos.line, newCol);
  if (!moved) return;
  moved.classList.add("align-selected");
  alignSel.el = moved;
  alignLast = null;                       // ok ile kaydırınca eski fare ön izlemesi geçersiz
  $("ghost").style.display = "none";
  upd("sozler", edHtmlClean());
}

function attachRepeatNudge(btn, dir) {
  if (!btn) return;
  let holdT = null;
  let repI = null;
  const stop = () => {
    clearTimeout(holdT);
    clearInterval(repI);
    holdT = null;
    repI = null;
  };
  btn.addEventListener("pointerdown", e => {
    e.preventDefault();
    e.stopPropagation();
    nudgeSelectedChord(dir, true);
    holdT = setTimeout(() => {
      repI = setInterval(() => nudgeSelectedChord(dir, false), 75);
    }, 340);
  });
  ["pointerup", "pointerleave", "pointercancel"].forEach(ev => btn.addEventListener(ev, stop));
}

attachRepeatNudge($("afLeft"), -1);
attachRepeatNudge($("afRight"), 1);
$("afUndo")?.addEventListener("pointerdown", e => {
  e.preventDefault();
  e.stopPropagation();
  undoAlign();
});
$("afClose")?.addEventListener("pointerdown", e => {
  e.preventDefault();
  e.stopPropagation();
  clearAlignSel();
});

function clearAlignSel() {
  alignSel = null;
  alignLast = null;
  alignIsTouch = false;
  $("ghost").style.display = "none";
  hideAlignFloat();
  ed.querySelectorAll(".align-selected").forEach(el => el.classList.remove("align-selected"));
  $("bAlign").textContent = alignMode ? "🎯 Hizala: AÇIK" : "🎯 Hizala";
}

$("bAlign").onclick = () => {
  alignMode = !alignMode;
  clearAlignSel();
  if (alignMode) alignHistory = [];
  $("bAlign").classList.toggle("on", alignMode);
  ed.classList.toggle("align-cursor", alignMode);
  syncEditorEditableState();
  if (alignMode) showToast("Hizala açık: akoru seç • ← / → ile 1 karakter kaydır • Enter ile ön gösterimdeki yere koy");
};

function getCharMetrics() {
  const probe = document.createElement("span");
  probe.style.font = getComputedStyle(ed).font;
  probe.style.visibility = "hidden";
  probe.style.position = "absolute";
  probe.textContent = "MMMMMMMMMM";
  ed.appendChild(probe);
  const rect = probe.getBoundingClientRect();
  const cw = rect.width / 10 || 9.6;
  const lh = parseFloat(getComputedStyle(ed).lineHeight) || (edSize * 1.05);
  probe.remove();
  return { cw, lh };
}

function updateGhostPos(clientX, clientY) {
  if (!alignMode || !alignSel || alignIsTouch) return;
  const wrapRect = $("edWrap").getBoundingClientRect();
  const edStyle = getComputedStyle(ed);
  const padL = parseFloat(edStyle.paddingLeft) || 16;
  const padT = parseFloat(edStyle.paddingTop) || 12;
  const { cw, lh } = getCharMetrics();

  const relX = clientX - wrapRect.left - padL + ed.scrollLeft;
  const relY = clientY - wrapRect.top - padT + ed.scrollTop;
  const col = Math.max(0, Math.round(relX / cw));
  const row = Math.max(0, Math.floor(relY / lh));

  const g = $("ghost");
  g.style.font = edStyle.font;
  g.textContent = alignSel.text;
  g.style.left = (padL + col * cw - ed.scrollLeft) + "px";
  g.style.top = (padT + row * lh - ed.scrollTop) + "px";
  g.style.display = "block";
  alignLast = { x: clientX, y: clientY };
}

ed.addEventListener("pointermove", e => {
  if (alignMode && alignSel && e.pointerType !== "touch") {
    updateGhostPos(e.clientX, e.clientY);
  }
});

// --- SATIR MODELİ: <br>, metin içi "\n" ve <div>/<p> satırlarını aynı şekilde ele alır ---
function buildLines() {
  const lines = [];
  let cur = { pieces: [], end: null };
  const endLine = end => { cur.end = end; lines.push(cur); cur = { pieces: [], end: null }; };
  const walk = parent => {
    for (const ch of Array.from(parent.childNodes)) {
      if (ch.nodeType === 3) {
        const v = ch.nodeValue;
        let from = 0;
        for (let i = 0; i <= v.length; i++) {
          if (i === v.length) {
            if (i > from) cur.pieces.push({ node: ch, from, to: i });
          } else if (v[i] === "\n") {
            if (i > from) cur.pieces.push({ node: ch, from, to: i });
            endLine({ kind: "text", node: ch, offset: i });
            from = i + 1;
          }
        }
      } else if (ch.nodeType === 1) {
        const tag = ch.tagName;
        if (tag === "BR") {
          endLine({ kind: "before", ref: ch });
        } else if (tag === "DIV" || tag === "P") {
          if (cur.pieces.length) {
            const lp = cur.pieces[cur.pieces.length - 1];
            endLine({ kind: "text", node: lp.node, offset: lp.to });
          }
          const before = lines.length;
          walk(ch);
          if (cur.pieces.length) {
            const lp = cur.pieces[cur.pieces.length - 1];
            endLine({ kind: "text", node: lp.node, offset: lp.to });
          } else if (lines.length === before) {
            endLine({ kind: "append", parent: ch });
          }
        } else if (tag !== "STYLE" && tag !== "SCRIPT") {
          walk(ch);
        }
      }
    }
  };
  walk(ed);
  if (cur.pieces.length) {
    const lp = cur.pieces[cur.pieces.length - 1];
    endLine({ kind: "text", node: lp.node, offset: lp.to });
  }
  return lines;
}

function lineRect(line) {
  let top = Infinity, bottom = -Infinity;
  const r = document.createRange();
  const take = rects => { for (const q of rects) { if (q.height <= 0) continue; top = Math.min(top, q.top); bottom = Math.max(bottom, q.bottom); } };
  for (const p of line.pieces) {
    try { r.setStart(p.node, p.from); r.setEnd(p.node, p.to); take(r.getClientRects()); } catch {}
  }
  if (top === Infinity) {
    const en = line.end;
    try {
      if (en.kind === "before") take(en.ref.getClientRects());
      else if (en.kind === "text") {
        r.setStart(en.node, en.offset);
        r.setEnd(en.node, Math.min(en.offset + 1, en.node.nodeValue.length));
        take(r.getClientRects());
      } else if (en.kind === "append") take(en.parent.getClientRects());
    } catch {}
  }
  return top === Infinity ? null : { top, bottom };
}

function pickLineIndex(lines, clientY) {
  let best = -1, bestD = Infinity;
  lines.forEach((ln, i) => {
    const rc = lineRect(ln);
    if (!rc) return;
    const d = clientY < rc.top ? rc.top - clientY : clientY > rc.bottom ? clientY - rc.bottom : 0;
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

// metin düğümünü böl ve (parent, before) ekleme noktası döndür; düz renkli span'ların içinden çıkar (.brk içinden çıkmaz)
function splitPoint(node, offset) {
  const len = node.nodeValue.length;
  let before;
  if (offset <= 0) before = node;
  else if (offset >= len) before = node.nextSibling;
  else before = node.splitText(offset);
  let parent = node.parentNode;
  while (parent && parent !== ed && /^(SPAN|FONT)$/.test(parent.tagName) && !parent.classList.contains("brk")) {
    if (before === parent.firstChild) { before = parent; parent = parent.parentNode; }
    else if (before === null) { before = parent.nextSibling; parent = parent.parentNode; }
    else break;
  }
  return { parent, before };
}

function endPoint(line) {
  const en = line.end;
  if (en.kind === "text") return splitPoint(en.node, en.offset);
  if (en.kind === "before") return { parent: en.ref.parentNode, before: en.ref };
  return { parent: en.parent, before: null };
}

// akorun (satır no, sütun) konumunu bulur
function chordPosition(el) {
  const lines = buildLines();
  for (let li = 0; li < lines.length; li++) {
    let col = 0;
    for (const p of lines[li].pieces) {
      if (el.contains(p.node)) return { line: li, col };
      col += p.to - p.from;
    }
  }
  return null;
}

// akoru (lineIdx, col) konumuna taşır; stilini koruyarak kopyalar, eski yerini boşluk yapar
function relocateChord(el, lineIdx, col) {
  const parent = el.parentNode;
  if (!parent) return null;
  const clone = el.cloneNode(true);
  clone.classList.remove("align-selected");
  if (!clone.getAttribute("class")) clone.removeAttribute("class");
  const len = el.textContent.length;
  parent.replaceChild(document.createTextNode(" ".repeat(len)), el);
  parent.normalize();

  const lines = buildLines();
  const line = lines[Math.min(lineIdx, lines.length - 1)];
  if (!line) return null;

  const total = line.pieces.reduce((s, p) => s + (p.to - p.from), 0);
  let pt, pad = 0, eat = true;
  if (col >= total) {
    pt = endPoint(line);
    pad = col - total;
    eat = false;
  } else {
    let acc = 0;
    for (const p of line.pieces) {
      const l = p.to - p.from;
      if (col < acc + l) { pt = splitPoint(p.node, p.from + (col - acc)); break; }
      acc += l;
    }
    if (!pt) { pt = endPoint(line); pad = Math.max(0, col - total); eat = false; }
  }
  if (!pt || !pt.parent) return null;

  // yeni akorun altındaki boşlukları tüket (sonraki akorlar/sözler kaymasın)
  if (eat && pt.before && pt.before.nodeType === 3) {
    const m = pt.before.nodeValue.match(/^ +/);
    if (m) pt.before.nodeValue = pt.before.nodeValue.slice(Math.min(m[0].length, len));
  }

  const frag = document.createDocumentFragment();
  if (pad) frag.appendChild(document.createTextNode(" ".repeat(pad)));
  frag.appendChild(clone);
  pt.parent.insertBefore(frag, pt.before);
  ed.normalize();
  return clone;
}

function moveChordTo(clientX, clientY) {
  if (!alignSel || !alignSel.el) return;
  const oldEl = alignSel.el;
  // DOM yenilendiyse (eski akor ekranda değil) klonlamamak için dur
  if (!ed.contains(oldEl)) { clearAlignSel(); showToast("Şarkı yenilendi, akoru tekrar seçin"); return; }

  const idx = pickLineIndex(buildLines(), clientY);
  if (idx < 0) { clearAlignSel(); return; }

  const { cw } = getCharMetrics();
  const edStyle = getComputedStyle(ed);
  const padL = parseFloat(edStyle.paddingLeft) || 16;
  const edRect = ed.getBoundingClientRect();
  const col = Math.max(0, Math.round((clientX - edRect.left - padL + ed.scrollLeft) / cw));

  pushAlignHistory();
  relocateChord(oldEl, idx, col);
  clearAlignSel();
  upd("sozler", edHtmlClean());
}

ed.addEventListener("click", e => {
  if (!alignMode || !cur) return;
  if (alignSel && !ed.contains(alignSel.el)) clearAlignSel();
  const isTouch = lastPointerType === "touch";
  const targetSpan = e.target.closest("span, font");

  // Parmakla dokunulduğunda: akoru seç ve alt-ortada SABİT ◀ ▶ barını aç
  if (isTouch) {
    if (targetSpan && isRedEl(targetSpan)) {
      clearAlignSel();
      alignSel = { el: targetSpan, text: targetSpan.textContent.trim() };
      alignIsTouch = true;
      targetSpan.classList.add("align-selected");
      $("bAlign").textContent = `🎯 Seçili: ${alignSel.text}`;
      showFixedAlignBar(alignSel.text);
    } else if (alignSel) {
      clearAlignSel();
    }
    return;
  }

  // Fare veya Kalem (pen) ile tıklandığında: seçim yoksa seç (hem tıklama hem ←/→ ok tuşları aktif olur)
  if (!alignSel) {
    if (targetSpan && isRedEl(targetSpan)) {
      alignSel = { el: targetSpan, text: targetSpan.textContent.trim() };
      alignIsTouch = false;
      targetSpan.classList.add("align-selected");
      $("bAlign").textContent = `🎯 Seçili: ${alignSel.text}`;
      updateGhostPos(e.clientX, e.clientY);
    }
    return;
  }

  // Eğer seçili akorun kendisine tekrar tıklandıysa klonlama/taşıma yapma, seçimi bırak
  if (targetSpan && (targetSpan === alignSel.el || alignSel.el.contains(targetSpan))) {
    clearAlignSel();
    return;
  }

  // Farklı bir kırmızı akora tıklandıysa seçimi ona geçir
  if (targetSpan && isRedEl(targetSpan)) {
    clearAlignSel();
    alignSel = { el: targetSpan, text: targetSpan.textContent.trim() };
    alignIsTouch = false;
    targetSpan.classList.add("align-selected");
    $("bAlign").textContent = `🎯 Seçili: ${alignSel.text}`;
    updateGhostPos(e.clientX, e.clientY);
    return;
  }

  // Temiz taşıma: satır yapısından (BR / \n / DIV) bağımsız çalışır, klonlamaz
  moveChordTo(e.clientX, e.clientY);
});

ed.addEventListener("keydown", e => {
  if (e.key === "Escape" && alignSel) { clearAlignSel(); return; }
  if (redMode && e.key.toLowerCase() === "b" && !e.ctrlKey && !e.altKey) {
    if (window.getSelection()?.toString().trim() || savedPaintWord) {
      e.preventDefault();
      colorAllSelectedRed();
      return;
    }
  }
  if (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
    const sel = window.getSelection();
    if (!sel || !sel.anchorNode) return;
    const node = sel.anchorNode;
    if (node.nodeType !== 3 || !isRedEl(node.parentElement)) return;
    e.preventDefault();
    const prev = node.parentElement.previousSibling;
    if (e.key === "ArrowRight") {
      if (prev && prev.nodeType === 3) prev.nodeValue += " ";
      else node.parentElement.parentNode.insertBefore(document.createTextNode(" "), node.parentElement);
    } else if (prev && prev.nodeType === 3 && prev.nodeValue.endsWith(" ")) {
      prev.nodeValue = prev.nodeValue.slice(0, -1);
    }
    upd("sozler", ed.innerHTML);
  }
});

// --- BUL & DEĞİŞTİR / TOPLU BOYA ---
$("bFind").onclick = () => {
  closeAllDropdowns();
  if (!cur) return alert("Önce bir şarkı seçin.");
  const dlg = $("dlg");
  dlg.dataset.mode = "find";
  dlg.innerHTML = `
    <div class="dh"><span>🔍 Bul, Değiştir ve Renklendir</span><button onclick="this.closest('dialog').close()">✕</button></div>
    <div style="padding:14px;display:flex;flex-direction:column;gap:10px">
      <label>Aranacak Kelime / Akor:</label>
      <input id="fFind" placeholder="Örn: Am">
      <label><input type="checkbox" id="fCase" checked> Büyük/Küçük Harf Duyarlı</label>
      <label>Yeni Değer (Sadece boyamak için boş bırakın):</label>
      <input id="fRep" placeholder="Örn: Em">
      <label>Yazı Rengi (İsteğe bağlı):</label>
      <div style="display:flex;gap:8px;align-items:center;justify-content:center">
        <input type="checkbox" id="fUseCol" checked>
        <input type="color" id="fCol" value="#FF2A2A" style="width:60px">
      </div>
      <div class="bar" style="border:none;padding:6px 0">
        <button onclick="this.closest('dialog').close()">İptal</button>
        <button id="fApply" class="on">Tümüne Uygula</button>
      </div>
    </div>`;
  dlg.showModal();
  $("fApply").onclick = () => {
    const findTxt = $("fFind").value;
    if (!findTxt) return alert("Aranacak metni girin.");
    const repTxt = $("fRep").value;
    const flags = $("fCase").checked ? "g" : "gi";
    const escaped = findTxt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(escaped, flags);
    const useCol = $("fUseCol").checked;
    const colVal = $("fCol").value;

    const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let n;
    while ((n = w.nextNode())) {
      if (rx.test(n.nodeValue)) nodes.push(n);
      rx.lastIndex = 0;
    }
    let count = 0;
    nodes.forEach(txtNode => {
      const frag = document.createDocumentFragment();
      let last = 0;
      txtNode.nodeValue.replace(rx, (match, offset) => {
        count++;
        if (offset > last) frag.appendChild(document.createTextNode(txtNode.nodeValue.slice(last, offset)));
        const out = repTxt || match;
        if (useCol) {
          const sp = document.createElement("span");
          sp.style.color = colVal;
          sp.textContent = out;
          frag.appendChild(sp);
        } else {
          frag.appendChild(document.createTextNode(out));
        }
        last = offset + match.length;
      });
      if (last < txtNode.nodeValue.length) frag.appendChild(document.createTextNode(txtNode.nodeValue.slice(last)));
      txtNode.parentNode.replaceChild(frag, txtNode);
    });
    upd("sozler", ed.innerHTML);
    renderChordDiagrams();
    showToast(`Toplam ${count} eşleşme güncellendi`);
    dlg.close();
  };
};

// --- LİSTE GÖRÜNÜMÜ AYARLARI ---
$("bListFont").onclick = () => {
  const dlg = $("dlg");
  dlg.dataset.mode = "font";
  dlg.innerHTML = `
    <div class="dh"><span>🔠 Repertuar Liste Görünümü</span><button onclick="this.closest('dialog').close()">✕</button></div>
    <div style="padding:14px;display:flex;flex-direction:column;gap:12px">
      <label>Yazı Boyutu: <b id="lfVal">${listFont.size}px</b></label>
      <input type="range" id="lfSize" min="11" max="30" value="${listFont.size}">
      <div style="display:flex;gap:14px;justify-content:center">
        <label><input type="checkbox" id="lfBold" ${listFont.bold ? "checked" : ""}> Kalın (Bold)</label>
        <label><input type="checkbox" id="lfItalic" ${listFont.italic ? "checked" : ""}> İtalik</label>
      </div>
      <div style="display:flex;gap:8px;align-items:center;justify-content:center">
        <span>Özel Renk:</span>
        <input type="color" id="lfColor" value="${listFont.color || "#00ACC1"}" style="width:54px">
        <button id="lfResetCol">Temaya Dön</button>
      </div>
      <div class="bar" style="border:none;padding:4px 0">
        <button id="lfSave" class="on">Kaydet</button>
      </div>
    </div>`;
  dlg.showModal();
  $("lfSize").oninput = e => $("lfVal").textContent = e.target.value + "px";
  $("lfResetCol").onclick = () => { listFont.color = ""; applyListFont(); dlg.close(); };
  $("lfSave").onclick = () => {
    listFont = {
      size: +$("lfSize").value,
      bold: $("lfBold").checked,
      italic: $("lfItalic").checked,
      color: $("lfColor").value
    };
    applyListFont();
    dlg.close();
  };
};

// --- ÇALIŞMA DEFTERİ (SÜRÜKLENEBİLİR, KENARDAN/KÖŞEDEN BOYUTLANDIRILABİLİR & CTRL+SCROLL ZOOM) ---
function setupFloatingNotebookDialog(dlg) {
  dlg.classList.add("nb-floating");
  let geom = {};
  try { geom = JSON.parse(localStorage.nbGeom || "{}") || {}; } catch {}

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.max(320, Math.min(vw * 0.96, geom.w || Math.min(880, vw * 0.92)));
  const h = Math.max(300, Math.min(vh * 0.92, geom.h || Math.min(620, vh * 0.84)));
  const left = Math.max(6, Math.min(vw - w - 6, geom.left ?? Math.round((vw - w) / 2)));
  const top = Math.max(6, Math.min(vh - h - 6, geom.top ?? Math.round((vh - h) / 2)));

  dlg.style.position = "fixed";
  dlg.style.margin = "0";
  dlg.style.width = w + "px";
  dlg.style.height = h + "px";
  dlg.style.left = left + "px";
  dlg.style.top = top + "px";

  const saveGeom = () => {
    const r = dlg.getBoundingClientRect();
    localStorage.nbGeom = JSON.stringify({
      w: Math.round(r.width),
      h: Math.round(r.height),
      left: Math.round(r.left),
      top: Math.round(r.top)
    });
  };

  const hdr = dlg.querySelector(".dh");
  if (hdr) {
    hdr.addEventListener("pointerdown", e => {
      if (e.target.closest("button")) return;
      e.preventDefault();
      hdr.setPointerCapture(e.pointerId);
      const startX = e.clientX;
      const startY = e.clientY;
      const r = dlg.getBoundingClientRect();
      const origL = r.left;
      const origT = r.top;

      const onMove = ev => {
        const nl = Math.max(4, Math.min(window.innerWidth - r.width - 4, origL + (ev.clientX - startX)));
        const nt = Math.max(4, Math.min(window.innerHeight - 48, origT + (ev.clientY - startY)));
        dlg.style.left = nl + "px";
        dlg.style.top = nt + "px";
      };
      const onUp = () => {
        hdr.removeEventListener("pointermove", onMove);
        hdr.removeEventListener("pointerup", onUp);
        saveGeom();
      };
      hdr.addEventListener("pointermove", onMove);
      hdr.addEventListener("pointerup", onUp);
    });
  }

  ["r-e", "r-s", "r-se"].forEach(cls => {
    const handle = document.createElement("div");
    handle.className = "nb-resizer " + cls;
    dlg.appendChild(handle);
    handle.addEventListener("pointerdown", e => {
      e.preventDefault();
      e.stopPropagation();
      handle.setPointerCapture(e.pointerId);
      const startX = e.clientX;
      const startY = e.clientY;
      const r = dlg.getBoundingClientRect();
      const origW = r.width;
      const origH = r.height;

      const onMove = ev => {
        if (cls.includes("e")) {
          const nw = Math.max(320, Math.min(window.innerWidth - r.left - 4, origW + (ev.clientX - startX)));
          dlg.style.width = nw + "px";
        }
        if (cls.includes("s")) {
          const nh = Math.max(300, Math.min(window.innerHeight - r.top - 4, origH + (ev.clientY - startY)));
          dlg.style.height = nh + "px";
        }
      };
      const onUp = () => {
        handle.removeEventListener("pointermove", onMove);
        handle.removeEventListener("pointerup", onUp);
        saveGeom();
      };
      handle.addEventListener("pointermove", onMove);
      handle.addEventListener("pointerup", onUp);
    });
  });
}

function resetDlgFloatingStyles(dlg) {
  dlg.classList.remove("nb-floating");
  dlg.style.position = "";
  dlg.style.margin = "";
  dlg.style.width = "";
  dlg.style.height = "";
  dlg.style.left = "";
  dlg.style.top = "";
}

$("bNb").onclick = () => {
  closeAllDropdowns();
  const dlg = $("dlg");
  dlg.dataset.mode = "nb";

  const saveNbState = () => {
    const l = $("nbLeft"), r = $("nbRight");
    if (!l) return;
    notebookRecords[activeNbName] = {
      left: l.innerHTML,
      right: r ? r.innerHTML : "",
      split: $("nbSplit")?.classList.contains("on") || false
    };
    localStorage.nbActive = activeNbName;
    saveMetaToCloud();
  };

  const renderNb = () => {
    if (!notebookRecords[activeNbName]) activeNbName = Object.keys(notebookRecords)[0] || "Genel Notlar";
    const rec = notebookRecords[activeNbName] || { left: "", right: "", split: false };
    const names = Object.keys(notebookRecords);

    dlg.innerHTML = `
      <div class="dh" title="Taşımak için sürükleyin">
        <span>📒 Çalışma Defteri — [${esc(activeNbName)}]</span>
        <button id="nbClose">✕</button>
      </div>
      <div class="bar">
        <div class="pill-group">
          <button id="nbZOut" title="Yazıyı Küçült">A−</button>
          <span id="nbZVal" title="Yazı Boyutu">${Math.round(nbSize)}px</span>
          <button id="nbZIn" title="Yazıyı Büyüt">A+</button>
        </div>
        <button id="nbTpl">+ Tab Şablonu</button>
        <button id="nbNum">🔢 Sırala</button>
        <button id="nbChk">☑️ Onay Kutusu</button>
        <button id="nbSplit" class="${rec.split ? "on" : ""}">📄 2 Sayfa Böl</button>
        ${Object.entries(TAGS).slice(0, 5).map(([tn, c]) => `<button data-nbc="${c}" style="color:${c};padding:2px 8px">●</button>`).join("")}
      </div>
      <div class="nb-wrap">
        <div class="nb-side">
          <div style="display:flex;gap:4px;justify-content:center">
            <button id="nbNew" class="on" style="flex:1">➕ Yeni</button>
            <button id="nbSaveAs" style="flex:1">💾 Kopyala</button>
          </div>
          <div class="nb-rec-list">
            ${names.map(n => `<div class="nb-rec ${n === activeNbName ? "sel" : ""}" data-rec="${esc(n)}">
              <span>📝 ${esc(n)}</span>
              <span>
                <span data-nbren="${esc(n)}" style="padding:3px 5px">✎</span>
                <span data-nbdel="${esc(n)}" style="padding:3px 5px">🗑</span>
              </span>
            </div>`).join("")}
          </div>
        </div>
        <div class="nb-main">
          <div class="nb-pages">
            <div id="nbLeft" class="nb-ed" contenteditable="true" data-ph="1. Sayfa — Notlarınızı buraya yazın (Ctrl+Tekerlek ile boyutlandırabilirsiniz)...">${rec.left}</div>
            <div id="nbRight" class="nb-ed" contenteditable="true" style="display:${rec.split ? "block" : "none"}" data-ph="2. Sayfa...">${rec.right}</div>
          </div>
        </div>
      </div>`;

    setupFloatingNotebookDialog(dlg);
    setNbSize(nbSize);

    let activePage = $("nbLeft");
    $("nbLeft").onfocus = () => activePage = $("nbLeft");
    $("nbRight").onfocus = () => activePage = $("nbRight");
    $("nbLeft").oninput = saveNbState;
    $("nbRight").oninput = saveNbState;

    $("nbZOut").onclick = () => setNbSize(nbSize - 1);
    $("nbZIn").onclick = () => setNbSize(nbSize + 1);
    attachZoomGestures($("nbLeft"), () => nbSize, setNbSize);
    attachZoomGestures($("nbRight"), () => nbSize, setNbSize);

    [$("nbLeft"), $("nbRight")].forEach(pg => {
      pg.addEventListener("click", () => {
        const sel = window.getSelection();
        if (!sel || !sel.anchorNode || sel.anchorNode.nodeType !== 3) return;
        const txt = sel.anchorNode.nodeValue;
        const pos = sel.anchorOffset;
        for (const i of [pos, pos - 1]) {
          if (txt[i] === "☐" || txt[i] === "☑") {
            const next = txt[i] === "☐" ? "☑" : "☐";
            sel.anchorNode.nodeValue = txt.slice(0, i) + next + txt.slice(i + 1);
            saveNbState();
            break;
          }
        }
      });
    });

    $("nbClose").onclick = () => {
      saveNbState();
      resetDlgFloatingStyles(dlg);
      dlg.close();
    };
    $("nbSplit").onclick = () => {
      const on = $("nbSplit").classList.toggle("on");
      $("nbRight").style.display = on ? "block" : "none";
      saveNbState();
    };
    $("nbTpl").onclick = () => {
      activePage.focus();
      document.execCommand("insertText", false, "\n1 e|---||\n2 B|---||\n3 G|---||\n4 D|---||\n5 A|---||\n6 E|---||\n");
      saveNbState();
    };
    $("nbChk").onclick = () => {
      activePage.focus();
      document.execCommand("insertText", false, "☐ ");
      saveNbState();
    };
    $("nbNum").onclick = () => {
      const lines = activePage.innerText.split("\n").filter(x => x.trim());
      activePage.innerText = lines.map((l, i) => `${i + 1}. ${l.replace(/^\d+\.\s*/, "")}`).join("\n");
      saveNbState();
    };
    dlg.querySelectorAll("[data-nbc]").forEach(b => b.onclick = () => {
      activePage.focus();
      document.execCommand("styleWithCSS", false, true);
      document.execCommand("foreColor", false, b.dataset.nbc);
      saveNbState();
    });

    $("nbNew").onclick = () => {
      saveNbState();
      const name = prompt("Yeni kayıt adı:", `Çalışma ${Object.keys(notebookRecords).length + 1}`);
      if (name && name.trim()) {
        notebookRecords[name.trim()] = { left: "", right: "", split: false };
        activeNbName = name.trim();
        saveMetaToCloud();
        renderNb();
      }
    };
    $("nbSaveAs").onclick = () => {
      saveNbState();
      const name = prompt("Kopya kayıt adı:", `${activeNbName} (Kopya)`);
      if (name && name.trim()) {
        notebookRecords[name.trim()] = { ...notebookRecords[activeNbName] };
        activeNbName = name.trim();
        saveMetaToCloud();
        renderNb();
      }
    };
    dlg.querySelector(".nb-rec-list").onclick = e => {
      const del = e.target.dataset.nbdel;
      const ren = e.target.dataset.nbren;
      const recEl = e.target.closest(".nb-rec");
      if (del) {
        if (confirm(`"${del}" silinsin mi?`)) {
          delete notebookRecords[del];
          if (!Object.keys(notebookRecords).length) notebookRecords["Genel Notlar"] = { left: "", right: "", split: false };
          if (activeNbName === del) activeNbName = Object.keys(notebookRecords)[0];
          saveMetaToCloud();
          renderNb();
        }
      } else if (ren) {
        const nn = prompt("Yeni ad:", ren);
        if (nn && nn.trim() && !notebookRecords[nn.trim()]) {
          notebookRecords[nn.trim()] = notebookRecords[ren];
          delete notebookRecords[ren];
          if (activeNbName === ren) activeNbName = nn.trim();
          saveMetaToCloud();
          renderNb();
        }
      } else if (recEl) {
        saveNbState();
        activeNbName = recEl.dataset.rec;
        renderNb();
      }
    };
  };

  dlg.onclose = () => resetDlgFloatingStyles(dlg);
  renderNb();
  dlg.showModal();
};

// --- PDF / YAZDIRMA ---
$("bPdf").onclick = () => {
  closeAllDropdowns();
  if (!cur) return alert("Önce bir şarkı seçin.");
  const dlg = $("dlg");
  dlg.dataset.mode = "pdf";
  dlg.innerHTML = `
    <div class="dh"><span>📄 PDF / Yazdırma Ayarları</span><button onclick="this.closest('dialog').close()">✕</button></div>
    <div style="padding:14px;display:flex;flex-direction:column;gap:12px">
      <label>Yazı Boyutu: <b id="pdfSzLbl">13pt</b></label>
      <input type="range" id="pdfSz" min="8" max="24" value="13">
      <div style="display:flex;gap:16px;justify-content:center">
        <label><input type="radio" name="pdfDir" value="1" checked> 📄 Dikey (Tek Sütun)</label>
        <label><input type="radio" name="pdfDir" value="2"> 🖺 Yatay (Yan Yana 2 Sütun)</label>
      </div>
      <div class="bar" style="border:none;padding:4px 0">
        <button onclick="this.closest('dialog').close()">İptal</button>
        <button id="pdfGo" class="on">PDF Oluştur / Yazdır</button>
      </div>
    </div>`;
  dlg.showModal();
  $("pdfSz").oninput = e => $("pdfSzLbl").textContent = e.target.value + "pt";
  $("pdfGo").onclick = () => {
    const sz = $("pdfSz").value;
    const cols = dlg.querySelector('input[name="pdfDir"]:checked').value;
    let pa = $("printArea");
    if (!pa) { pa = document.createElement("div"); pa.id = "printArea"; document.body.appendChild(pa); }
    pa.className = cols === "2" ? "two-col" : "";
    pa.style.fontSize = sz + "pt";
    const cleanHtml = ed.innerHTML.replace(/color:\s*rgb\(244,\s*244,\s*248\)|color:\s*#fff(fff)?/gi, "color:#000");
    pa.innerHTML = `<h3 style="text-align:center;margin:0 0 8px;border-bottom:1px solid #000;padding-bottom:4px">${esc(songs[cur].name.toUpperCase())}</h3>${cleanHtml}`;
    dlg.close();
    setTimeout(() => window.print(), 150);
  };
};

// --- SAHNE MODU, KAYDIRMA & KISAYOLLAR ---
function setSpeed(v) {
  speed = Math.max(1, Math.min(30, v));
  $("spd").textContent = "⚡" + speed;
}
function toggleScroll() {
  if (timer) {
    clearInterval(timer);
    timer = null;
    $("bScroll").textContent = "⬇️ Kaydır";
    $("bScroll").classList.remove("on");
  } else {
    let y = ed.scrollTop;
    timer = setInterval(() => {
      y = Math.max(y, ed.scrollTop) + speed * 0.04;
      ed.scrollTop = y;
    }, 30);
    $("bScroll").textContent = "⏸️ Durdur";
    $("bScroll").classList.add("on");
  }
}
$("bScroll").onclick = toggleScroll;
$("bSlow").onclick = () => setSpeed(speed - 5 < 1 ? 1 : speed - 5);
$("bFast").onclick = () => setSpeed(Math.min(30, speed + 5));
$("spd").addEventListener("wheel", e => { e.preventDefault(); setSpeed(speed + (e.deltaY < 0 ? 1 : -1)); }, { passive: false });

function stage() {
  const on = document.body.classList.toggle("stage");
  $("bStage").classList.toggle("on", on);
  $("subHeader").classList.toggle("closed", on);
  syncEditorEditableState();
  showToast(on ? "Sahne Modu: AÇIK" : "Sahne Modu: KAPALI");
}
$("bStage").onclick = stage;

function step(d) {
  const l = sorted().map(x => x[0]);
  const i = l.indexOf(cur);
  const n = l[i + d];
  if (n) {
    clearAlignSel();
    alignHistory = [];
    cur = n;
    show(false, true);
    renderList();
  }
}

$("bKey").onclick = () => {
  keyMode = !keyMode;
  $("bKey").classList.toggle("on", keyMode);
  $("bKey").textContent = keyMode ? "⌨️ Kısayol: AÇIK" : "⌨️ Kısayol";
  syncEditorEditableState();
  showToast(keyMode ? "Kısayol Modu AÇIK (Yazma kilitlendi, tüm tuşlar kısayol)" : "Kısayol Modu Kapalı");
};

// KISAYOL MODU AÇIKKEN HER TÜRLÜ YAZMA/DÜZENLEME EYLEMİNİ ENGELLE VE KISAYOLA ODAKLA
ed.addEventListener("beforeinput", e => {
  if (keyMode) e.preventDefault();
});
tabEl.addEventListener("beforeinput", e => {
  if (keyMode) e.preventDefault();
});

document.addEventListener("keydown", e => {
  // Hizalama modu açıkken seçili akoru PC'de Sağ / Sol ok tuşlarıyla kaydır
  if (alignMode && alignSel && !e.ctrlKey && !e.altKey && !e.metaKey && !$("dlg").open) {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      e.stopPropagation();
      nudgeSelectedChord(e.key === "ArrowRight" ? 1 : -1, !e.repeat);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      clearAlignSel();
      return;
    }
    // Enter: akoru fare ile en son gösterilen ön izleme konumuna yerleştir
    if (e.key === "Enter" && !e.shiftKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || "")) {
      e.preventDefault();
      e.stopPropagation();
      if (alignLast) moveChordTo(alignLast.x, alignLast.y);
      else {
        const t = alignSel.text;
        clearAlignSel();
        showToast(`${t} akoru olduğu yerde bırakıldı`);
      }
      return;
    }
  }

  if (alignMode && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "z") {
    if (!$("dlg").open) {
      e.preventDefault();
      e.stopPropagation();
      undoAlign();
      return;
    }
  }
  if (e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey && e.key.toLowerCase() === "k") {
    e.preventDefault();
    $("bKey").click();
    return;
  }
  if (!keyMode || e.ctrlKey || e.altKey || e.metaKey) return;
  if ($("dlg").open) return;

  const isSearchInput = e.target === $("q");
  if (isSearchInput) return;

  const m = {
    " ": toggleScroll,
    ArrowUp: () => step(-1),
    ArrowDown: () => step(1),
    "1": () => transpose(-1),
    "2": () => $("tRs").click(),
    "3": () => transpose(1),
    "4": () => setSpeed(speed - 5 < 1 ? 1 : speed - 5),
    "6": () => setSpeed(Math.min(30, speed + 5)),
    "5": stage,
    "0": () => $("bAlign").click(),
    "8": () => $("tagf").querySelector('[data-f="Sahne"]')?.click(),
    "9": () => $("tagf").querySelector('[data-f="Prova"]')?.click(),
    r: () => { ed.scrollTop = 0; },
    R: () => { ed.scrollTop = 0; }
  }[e.key];

  if (m) {
    e.preventDefault();
    e.stopPropagation();
    m();
  } else if (e.key.length === 1 || e.key === "Backspace" || e.key === "Delete" || e.key === "Enter") {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);

// --- JSON İÇE AKTAR / YEDEK / .PY BİRLEŞTİR ---
$("bImp").onclick = () => { closeAllDropdowns(); $("file").click(); };
$("file").onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  let j;
  try { j = JSON.parse(await f.text()); } catch { return alert("Geçersiz JSON dosyası."); }
  const items = Object.entries(j).filter(([k, v]) => !SYS.has(k) && v && typeof v === "object" && "sozler" in v);
  if (!items.length || !confirm(`${items.length} şarkı aktarılsın mı?`)) return;
  const base = Math.max(0, ...Object.values(songs).map(s => s.order ?? 0));
  for (let i = 0; i < items.length; i += 400) {
    const b = writeBatch(db);
    items.slice(i, i + 400).forEach(([name, v], k) => {
      let h = v.sozler || "";
      if (/<html/i.test(h)) h = new DOMParser().parseFromString(h, "text/html").body.innerHTML;
      b.set(doc(collection(db, "songs")), {
        name, order: base + i + k + 1, sozler: h, tab_not: v.tab_not || "",
        kapo: v.kapo || "Yok", ritim: v.ritim || "4/4", tags: v.tags || [], genres: v.genres || [], lineup: v.lineup || []
      });
    });
    await b.commit();
  }
  if (j.__calisma_defteri_kayitlar__) {
    notebookRecords = { ...notebookRecords, ...j.__calisma_defteri_kayitlar__ };
    saveMetaToCloud();
  }
  showToast(`${items.length} şarkı başarıyla aktarıldı`);
  e.target.value = "";
};

const dl = (name, obj) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 4)], { type: "application/json" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
const qtSong = (s, old = {}) => ({
  sozler: "", tab_not: "", kapo: "Yok", ritim: "4/4", akorlar_not: "", chord_type: "none", chord_data: "", tags: [], lineup: [],
  ...old,
  sozler: s.sozler || "", tab_not: s.tab_not || "", kapo: s.kapo || "Yok", ritim: s.ritim || "4/4", tags: s.tags || [], genres: genresOf(s),
  ...(s.lineup && s.lineup.length ? { lineup: s.lineup } : {})
});
function webSongs(old = {}) {
  const out = {};
  sorted().forEach(([, s]) => {
    let n = s.name, i = 2;
    while (n in out) n = `${s.name} (${i++})`;
    out[n] = qtSong(s, old[n]);
  });
  return out;
}
$("bBak").onclick = () => { closeAllDropdowns(); dl(`Gitar_Repertuar_Yedek_${new Date().toISOString().slice(0, 10)}.json`, webSongs()); };
$("bMerge").onclick = () => { closeAllDropdowns(); $("mfile").click(); };
$("mfile").onchange = async e => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  let old;
  try { old = JSON.parse(await f.text()); } catch { return alert("Geçersiz JSON dosyası."); }
  const web = webSongs(old), sys = {}, only = {};
  Object.entries(old).forEach(([k, v]) => {
    if (SYS.has(k) || !(v && typeof v === "object" && "sozler" in v)) sys[k] = v;
    else if (!(k in web)) only[k] = v;
  });
  dl("repertuar_data.json", { ...sys, ...web, ...only });
  showToast(`Birleştirildi: ${Object.keys(web).length} güncel şarkı`);
};

// --- SAHNE KADROSU (KAYDIRILABİLİR PENCERE + SABİT ALT KAYDET ÇUBUĞU) ---
const ICONS = ["🎤", "🎸", "⚡", "🎙️", "🥁", "🎹", "🎻", "🎷", "🎺", "🪕", "🎧", "🔥"];
const DEF_ROLES = [
  { icon: "🎤", title: "Solist" },
  { icon: "🎸", title: "Ritim Gitar" },
  { icon: "⚡", title: "Solo Giren" },
  { icon: "🎙️", title: "Back Vokal" }
];
const PRESETS = [["🎤", "Solist"], ["🎸", "Ritim"], ["⚡", "Solo"], ["🎙️", "Back Vokal"], ["🥁", "Davul"], ["🎹", "Klavye"], ["🎸", "Bas"]];
const roleOf = r => ({ icon: "🎸", title: "", person: "", cue: "", note: "", ...r });
const getLine = s => (s?.lineup?.length ? s.lineup : DEF_ROLES).map(roleOf);

function updLineBtn() {
  const n = cur ? getLine(songs[cur]).filter(r => r.person.trim()).length : 0;
  $("bLine").textContent = "🎭 Sahne Kadrosu" + (n ? ` (${n})` : "");
}

let roles = [];
const dlg = $("dlg");

function preview() {
  $("prev").innerHTML = roles
    .filter(r => r.title || r.person || r.note)
    .map(r => `• ${r.icon} <b>${esc(r.title)}:</b> ${r.person ? `<b>${esc(r.person)}</b>` : "<i style='opacity:.6'>Atanmadı</i>"}${r.cue ? ` <span style="color:#F59E0B">[${esc(r.cue)}]</span>` : ""}${r.note ? ` — <span style="color:#38BDF8">${esc(r.note)}</span>` : ""}`)
    .join("<br>") || "<i style='opacity:.6'>Henüz rol girilmedi...</i>";
}

function renderDlg() {
  const people = [...new Set(Object.values(songs).flatMap(s => getLine(s).map(r => r.person.trim())).filter(Boolean))];
  $("ppl").innerHTML = people.map(p => `<option value="${esc(p)}">`).join("");
  dlg.dataset.mode = "lineup";
  dlg.innerHTML = `
    <div class="dh"><span>🎵 ${esc(songs[cur].name.toUpperCase())} — SAHNE PLANI</span><button data-a="cancel">✕</button></div>
    <div>
      ${roles.map((r, i) => `<div class="rc" data-i="${i}">
        <div class="rr">
          <select data-f="icon">${ICONS.map(x => `<option${x === r.icon ? " selected" : ""}>${x}</option>`).join("")}</select>
          <input data-f="title" placeholder="Rol (Solist, Ritim...)" value="${esc(r.title)}" style="font-weight:700">
          <input data-f="person" list="ppl" placeholder="👤 Kim?" value="${esc(r.person)}">
          <input data-f="cue" placeholder="⏱️ Giriş / Bölüm" value="${esc(r.cue)}">
          <button data-a="up">▲</button><button data-a="dn">▼</button><button data-a="del" class="danger">✕</button>
        </div>
        <input data-f="note" placeholder="📝 Özel not (Am pentatonik solo, nakaratta oktav gir...)" value="${esc(r.note)}" style="width:100%;margin-top:6px">
      </div>`).join("")}
      <div class="bar">Hızlı ekle: ${PRESETS.map(([i, t], k) => `<button data-p="${k}">${i} ${t}</button>`).join("")}</div>
      <div id="prev"></div>
    </div>
    <div class="bar dlg-footer-sticky">
      <button data-a="copy">📋 Kişileri Diğer Şarkılara Kopyala</button>
      <button data-a="reset">🔄 Varsayılan</button>
      <button data-a="cancel">İptal</button>
      <button class="on" data-a="save">💾 Kaydet</button>
    </div>`;
  preview();
}

dlg.addEventListener("input", e => {
  const c = e.target.closest(".rc"), f = e.target.dataset.f;
  if (c && f) { roles[+c.dataset.i][f] = e.target.value; preview(); }
});

dlg.addEventListener("click", async e => {
  const b = e.target.closest("button");
  if (!b) return;
  const c = b.closest(".rc"), i = c ? +c.dataset.i : -1, a = b.dataset.a;
  if (b.dataset.p !== undefined) {
    const [ic, t] = PRESETS[+b.dataset.p];
    roles.push(roleOf({ icon: ic, title: t }));
    renderDlg();
  } else if (a === "up" && i > 0) {
    [roles[i - 1], roles[i]] = [roles[i], roles[i - 1]];
    renderDlg();
  } else if (a === "dn" && i >= 0 && i < roles.length - 1) {
    [roles[i + 1], roles[i]] = [roles[i], roles[i + 1]];
    renderDlg();
  } else if (a === "del") {
    roles.splice(i, 1);
    renderDlg();
  } else if (a === "reset") {
    roles = DEF_ROLES.map(roleOf);
    renderDlg();
  } else if (a === "cancel") {
    dlg.close();
  } else if (a === "save") {
    const t = x => x.trim();
    upd("lineup", roles.map(r => ({ ...r, title: t(r.title), person: t(r.person), cue: t(r.cue), note: t(r.note) })).filter(r => r.title || r.person || r.cue || r.note));
    updLineBtn();
    updateBanner();
    renderList();
    dlg.close();
    showToast("Sahne kadrosu kaydedildi");
  } else if (a === "copy") {
    await copyLine();
  }
});

async function copyLine() {
  const src = roles.filter(r => r.title.trim() || r.person.trim()).map(r => ({ icon: r.icon, title: r.title.trim(), person: r.person.trim(), cue: "", note: "" }));
  if (!src.some(r => r.person)) return alert("Önce en az bir kişi ata.");
  const t = Object.entries(songs).filter(([id, s]) => id !== cur && !getLine(s).some(r => r.person.trim()));
  if (!t.length) return alert("Kişi atanmamış başka şarkı yok.");
  if (!confirm(`${t.length} şarkıya bu kadro yazılsın mı?`)) return;
  for (let i = 0; i < t.length; i += 400) {
    const b = writeBatch(db);
    t.slice(i, i + 400).forEach(([id, s]) => {
      s.lineup = src.map(r => ({ ...r }));
      b.set(doc(db, "songs", id), { lineup: s.lineup }, { merge: true });
    });
    await b.commit();
  }
  showToast(`Kadro ${t.length} şarkıya kopyalandı`);
}

$("bLine").onclick = () => {
  if (!cur) return;
  roles = getLine(songs[cur]);
  renderDlg();
  dlg.showModal();
};

// --- TAM EKRAN (TABLET / TELEFON / PC) ---
$("bFull").onclick = async () => {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      $("bFull").classList.add("on");
    } else {
      await document.exitFullscreen();
      $("bFull").classList.remove("on");
    }
  } catch {
    showToast("Tam ekran için tarayıcı menüsünden 'Ana ekrana ekle'yi kullanın");
  }
};

document.addEventListener("fullscreenchange", () => {
  $("bFull")?.classList.toggle("on", Boolean(document.fullscreenElement));
});

// --- SPOTIFY ÇALMA LİSTESİ ENTEGRASYONU (PKCE + 2026 /items & /tracks DESTEĞİ) ---
const SPOTIFY_CLIENT_ID = "25114ccb416e4c9eb92bffe7840d4b27";
const DEFAULT_SPOTIFY_PLAYLIST_ID = "4CdILNt6bpJVk09SQ8uAVi";
const SPOTIFY_REDIRECT_URI = `${window.location.origin}${window.location.pathname}`;
const SPOTIFY_SCOPES = "playlist-read-private playlist-read-collaborative playlist-modify-public playlist-modify-private";

let spPlaylistId = localStorage.spTargetPlaylistId || DEFAULT_SPOTIFY_PLAYLIST_ID;
let spToken = localStorage.spAccessToken || "";
let spRefresh = localStorage.spRefreshToken || "";
let spExpires = +localStorage.spExpiresAt || 0;
let spLastError = "";
let spShowCreateFallback = false;
let spSummaryHtml = "";

// Kısaltma sözlüğü: "dktt" -> "Dolu Kadehi Ters Tut" (herkesle ortak, meta/studio içinde saklanır)
let spAliases = (() => {
  try { const o = JSON.parse(localStorage.spAliases || "null"); if (o && typeof o === "object") return o; } catch {}
  return { dktt: "Dolu Kadehi Ters Tut" };
})();
function saveSpAliases() {
  localStorage.spAliases = JSON.stringify(spAliases);
  setDoc(doc(db, "meta", "studio"), { spAliasList: Object.entries(spAliases) }, { merge: true }).catch(() => {});
}
function spExpand(q) {
  return String(q || "").split(/\s+/).filter(Boolean).map(w => spAliases[spNorm(w)] || w).join(" ");
}

function saveSpTokens(access, refresh, expiresIn) {
  spToken = access || "";
  if (refresh) spRefresh = refresh;
  spExpires = expiresIn ? Date.now() + (expiresIn - 60) * 1000 : 0;
  localStorage.spAccessToken = spToken;
  localStorage.spRefreshToken = spRefresh;
  localStorage.spExpiresAt = String(spExpires);
}

function clearSpTokens() {
  spToken = "";
  spRefresh = "";
  spExpires = 0;
  spLastError = "";
  spShowCreateFallback = false;
  spSummaryHtml = "";
  delete localStorage.spAccessToken;
  delete localStorage.spRefreshToken;
  delete localStorage.spExpiresAt;
}

function setActivePlaylistId(id) {
  spPlaylistId = (id || DEFAULT_SPOTIFY_PLAYLIST_ID).trim();
  if (spPlaylistId === DEFAULT_SPOTIFY_PLAYLIST_ID) delete localStorage.spTargetPlaylistId;
  else localStorage.spTargetPlaylistId = spPlaylistId;
}

function randomBase64Url(byteLen = 32) {
  const arr = new Uint8Array(byteLen);
  crypto.getRandomValues(arr);
  return btoa(String.fromCharCode(...arr)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256Base64Url(plain) {
  const data = new TextEncoder().encode(plain);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return btoa(String.fromCharCode(...new Uint8Array(hash))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function startSpotifyLogin() {
  const verifier = randomBase64Url(48);
  const state = randomBase64Url(16);
  const challenge = await sha256Base64Url(verifier);
  sessionStorage.spCodeVerifier = verifier;
  sessionStorage.spOauthState = state;

  const params = new URLSearchParams({
    client_id: SPOTIFY_CLIENT_ID,
    response_type: "code",
    redirect_uri: SPOTIFY_REDIRECT_URI,
    code_challenge_method: "S256",
    code_challenge: challenge,
    state,
    scope: SPOTIFY_SCOPES
  });
  window.location.assign(`https://accounts.spotify.com/authorize?${params.toString()}`);
}

async function handleSpotifyCallback() {
  const url = new URL(window.location.href);
  const code = url.searchParams.get("code");
  const err = url.searchParams.get("error");
  const state = url.searchParams.get("state");
  if (!code && !err) return false;

  url.searchParams.delete("code");
  url.searchParams.delete("error");
  url.searchParams.delete("state");
  window.history.replaceState({}, document.title, url.pathname + (url.search ? url.search : ""));

  if (err) {
    spLastError = `Spotify izin reddedildi veya hata döndü: ${err}`;
    return true;
  }
  const savedState = sessionStorage.spOauthState;
  const verifier = sessionStorage.spCodeVerifier;
  if (!verifier || (savedState && state !== savedState)) {
    spLastError = "Oturum doğrulama anahtarı eşleşmedi. Lütfen tekrar Giriş Yap butonuna basın.";
    return true;
  }

  try {
    const res = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: SPOTIFY_CLIENT_ID,
        grant_type: "authorization_code",
        code,
        redirect_uri: SPOTIFY_REDIRECT_URI,
        code_verifier: verifier
      })
    });
    const data = await res.json();
    if (!res.ok || !data.access_token) {
      spLastError = `Token alınamadı (${res.status}): ${data.error_description || data.error || "Bilinmeyen hata"}`;
      return true;
    }
    saveSpTokens(data.access_token, data.refresh_token, data.expires_in);
    spLastError = "";
    showToast("Spotify hesabı bağlandı!");
  } catch (e) {
    spLastError = `Ağ hatası: ${e.message}`;
  }
  return true;
}

async function ensureValidSpotifyToken() {
  if (spToken && Date.now() < spExpires) return spToken;
  if (!spRefresh) return "";
  try {
    const res = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: SPOTIFY_CLIENT_ID,
        grant_type: "refresh_token",
        refresh_token: spRefresh
      })
    });
    const data = await res.json();
    if (res.ok && data.access_token) {
      saveSpTokens(data.access_token, data.refresh_token || spRefresh, data.expires_in);
      return spToken;
    }
  } catch {}
  clearSpTokens();
  return "";
}

async function spFetch(path, opts = {}) {
  const tok = await ensureValidSpotifyToken();
  if (!tok) throw new Error("Spotify oturumu kapalı. Lütfen yeniden giriş yapın.");
  const { _retried, ...fetchOpts } = opts;
  const res = await fetch(`https://api.spotify.com/v1${path}`, {
    ...fetchOpts,
    headers: {
      Authorization: `Bearer ${tok}`,
      "Content-Type": "application/json",
      ...(opts.headers || {})
    }
  });
  if (res.status === 429 && !opts._retried) {
    const wait = Math.min(15, (+res.headers.get("Retry-After") || 2)) * 1000;
    await new Promise(r => setTimeout(r, wait));
    return spFetch(path, { ...opts, _retried: true });
  }
  if (res.status === 401) {
    clearSpTokens();
    throw new Error("Spotify oturum süresi doldu (401). Lütfen tekrar giriş yapın.");
  }
  const text = await res.text();
  let json = {};
  try { json = text ? JSON.parse(text) : {}; } catch {}
  if (!res.ok) {
    const apiMsg = json?.error?.message || text || "Yetki veya uç nokta reddedildi";
    const err = new Error(`HTTP ${res.status} (${path.split("?")[0]}): ${apiMsg}`);
    err.status = res.status;
    throw err;
  }
  return json;
}

function cleanSongQuery(rawName) {
  return String(rawName || "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\s+-\s+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchExistingPlaylistUris(playlistId) {
  const existingUris = new Set();
  const endpoints = [
    `/playlists/${playlistId}/items?limit=100`,
    `/playlists/${playlistId}/tracks?limit=100`
  ];
  let lastErr = null;
  for (const startPath of endpoints) {
    try {
      let nextUrl = startPath;
      while (nextUrl) {
        const page = await spFetch(nextUrl.replace("https://api.spotify.com/v1", ""));
        (page.items || []).forEach(it => {
          const uri = it?.item?.uri || it?.track?.uri;
          if (uri) existingUris.add(uri);
        });
        nextUrl = page.next || null;
      }
      return existingUris;
    } catch (e) {
      lastErr = e;
      if (e.status !== 403 && e.status !== 404) throw e;
    }
  }
  throw lastErr;
}

async function appendUrisToPlaylist(playlistId, uris) {
  for (let i = 0; i < uris.length; i += 100) {
    const chunk = uris.slice(i, i + 100);
    try {
      await spFetch(`/playlists/${playlistId}/items`, {
        method: "POST",
        body: JSON.stringify({ uris: chunk })
      });
    } catch (e) {
      if (e.status === 403 || e.status === 404) {
        await spFetch(`/playlists/${playlistId}/tracks`, {
          method: "POST",
          body: JSON.stringify({ uris: chunk })
        });
      } else {
        throw e;
      }
    }
  }
}

async function createPersonalPlaylistAndSync(logEl, rerenderFn) {
  try {
    logEl.innerHTML = `<div>Hesabınızda yeni çalma listesi oluşturuluyor...</div>`;
    let created = null;
    try {
      created = await spFetch(`/me/playlists`, {
        method: "POST",
        body: JSON.stringify({
          name: "4 Duvar 1 Pencere — Repertuar",
          description: "Gitar Repertuar & Stüdyo uygulamasından otomatik eşitlendi.",
          public: true
        })
      });
    } catch (e) {
      if (e.status === 403 || e.status === 404) {
        const me = await spFetch(`/me`);
        created = await spFetch(`/users/${encodeURIComponent(me.id)}/playlists`, {
          method: "POST",
          body: JSON.stringify({
            name: "4 Duvar 1 Pencere — Repertuar",
            description: "Gitar Repertuar & Stüdyo uygulamasından otomatik eşitlendi.",
            public: true
          })
        });
      } else {
        throw e;
      }
    }
    if (!created?.id) throw new Error("Çalma listesi oluşturulamadı.");
    setActivePlaylistId(created.id);
    spShowCreateFallback = false;
    spLastError = "";
    rerenderFn();
    const newLog = $("spLogBox");
    const newBtn = $("spSyncGo");
    if (newLog && newBtn) await syncRepertoireToPlaylist(newLog, newBtn, rerenderFn);
  } catch (e) {
    spLastError = e.message;
    logEl.innerHTML = `<div style="color:#f87171;font-size:12px;line-height:1.45">❌ <b>Liste Oluşturma Hatası:</b> ${esc(e.message)}</div>`;
  }
}

// ---------- AKILLI EŞLEŞTİRME ----------
const SP_NOISE_RE = /\b(live|canli|remix|karaoke|instrumental|cover|tribute|acoustic|akustik|versiyon|sped|slowed|reverb|nightcore|8d)\b/;

function spNorm(s) {
  return String(s || "")
    .toLocaleLowerCase("tr").replace(/ı/g, "i")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
const spTok = s => spNorm(s).split(" ").filter(Boolean);
const spTrackUrl = uri => `https://open.spotify.com/track/${String(uri).split(":").pop()}`;

function spScore(qTok, qNorm, track) {
  const baseTitle = (track.name || "").replace(/\s*[\(\[][^\)\]]*[\)\]]/g, " ").replace(/\s+-\s+.*$/, " ");
  const tTok = spTok(baseTitle);
  const aTok = spTok((track.artists || []).map(a => a.name).join(" "));
  const all = new Set([...tTok, ...aTok]);
  const qSet = new Set(qTok);
  const covered = qTok.length ? qTok.filter(t => all.has(t)).length / qTok.length : 0;
  const tCov = tTok.length ? tTok.filter(t => qSet.has(t)).length / tTok.length : 0;
  let s = 0.55 * covered + 0.45 * tCov;
  if (SP_NOISE_RE.test(spNorm(track.name)) && !SP_NOISE_RE.test(qNorm)) s -= 0.35;
  const artistHit = aTok.some(t => qSet.has(t) && !tTok.includes(t));
  return { s, artistHit };
}

function spCandLabel(t) {
  const art = (t.artists || []).map(a => a.name).join(", ");
  const yr = (t.album?.release_date || "").slice(0, 4);
  return `${t.name}${art ? " — " + art : ""}${t.album?.name ? " · " + t.album.name : ""}${yr ? " (" + yr + ")" : ""}`;
}

async function scanOne(r, queryText) {
  const q = spExpand(cleanSongQuery(queryText || r.name));
  const qTok = spTok(q);
  if (!qTok.length) return;
  const qNorm = spNorm(q);
  let items = [];
  try {
    const res = await spFetch(`/search?q=${encodeURIComponent(q)}&type=track&limit=10`);
    items = res?.tracks?.items || [];
  } catch (e) {
    if (!e.status) throw e;       // oturum hatası: tüm taramayı durdur
    r.error = true;
    return;
  }
  const seen = new Set();
  const cands = [];
  items.forEach((t, idx) => {
    if (!t?.uri || seen.has(t.uri)) return;
    seen.add(t.uri);
    const { s, artistHit } = spScore(qTok, qNorm, t);
    cands.push({ uri: t.uri, label: spCandLabel(t), url: spTrackUrl(t.uri), s, artistHit, idx, artistId: t.artists?.[0]?.id || t.artists?.[0]?.name || "" });
  });
  cands.sort((a, b) => b.s - a.s || a.idx - b.idx);
  if (!cands.length) return;
  r.cands = cands.slice(0, 6);
  const best = cands[0];
  if (best.s < 0.75) { r.status = "none"; return; }       // güvenilir eşleşme yok: otomatik ekleme
  const rivals = cands.filter(c => c.s >= best.s - 0.05 && c.artistId !== best.artistId);
  r.pick = 0;
  if (best.artistHit || rivals.length === 0) { r.status = "auto"; r.include = true; }
  else r.status = "check";                                  // aynı şarkı farklı sanatçılarla var: sen seç
}

async function scanRepertoire(entries, existing, logEl) {
  const results = entries.map(([id, s]) => ({ id, name: s.name, cands: [], pick: -1, status: "none", include: false, inList: false }));
  const todo = [];
  results.forEach((r, i) => {
    const sv = songs[r.id]?.spUri;
    if (sv) {
      r.cands = [{ uri: sv, label: songs[r.id].spLabel || sv, url: spTrackUrl(sv), s: 1 }];
      r.pick = 0; r.status = "saved"; r.include = true;
    } else todo.push(i);
  });
  const total = todo.length;
  let done = 0;
  const worker = async () => {
    while (todo.length) {
      const i = todo.shift();
      await scanOne(results[i]);
      done++;
      if (done % 3 === 0 || done === total) {
        logEl.innerHTML = `<div>2/3 • Aranıyor (${done}/${total}) — ${results.length - total} şarkı daha önce eşleştirilmişti</div>`;
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  results.forEach(r => { r.inList = r.pick >= 0 && existing.has(r.cands[r.pick].uri); });
  return results;
}

// ---------- ONAY EKRANI ----------
function openSpReview(results, plMeta, rerenderFn, existing) {
  const dlg = $("dlg");
  let showAll = false;
  const needs = r => r.status === "check" || r.status === "none" || r.status === "manual";
  const badge = r => ({
    saved: ["#22c55e", "✓ kayıtlı"], auto: ["#22c55e", "✓ eşleşti"],
    check: ["#f59e0b", "⚠ sen seç"], none: ["#f87171", "✗ emin değilim"], manual: ["#22c55e", "🔎 elle arandı"]
  }[r.status]);

  const rowHtml = (r, i) => {
    const [col, txt] = badge(r);
    const opts = r.cands.map((c, k) => `<option value="${k}" ${r.pick === k ? "selected" : ""}>${esc(c.label)}</option>`).join("");
    return `<div class="spRow" data-i="${i}" style="border:1px solid var(--bd);border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:6px;background:var(--inp)">
      <label style="display:flex;gap:8px;align-items:center;font-weight:600;font-size:13px">
        <input type="checkbox" class="spChk" ${r.include && r.pick >= 0 ? "checked" : ""} ${r.pick < 0 ? "disabled" : ""} ${r.inList ? "disabled" : ""}>
        <span style="min-width:0;overflow-wrap:anywhere">${esc(r.name)}</span>
        <span style="margin-left:auto;font-size:11px;white-space:nowrap;color:${r.inList ? "#38BDF8" : col}">${r.inList ? "● listede var" : txt}</span>
      </label>
      ${r.cands.length ? `<select class="spSel" style="width:100%;font-size:12px">${opts}<option value="-1" ${r.pick < 0 ? "selected" : ""}>— Ekleme (atla) —</option></select>` : `<div style="font-size:12px;opacity:.7">${r.error ? "Arama hatası, tekrar deneyin." : "Spotify'da sonuç bulunamadı."}</div>`}
      <div style="display:flex;gap:6px">
        <input class="spQ" placeholder="Elle ara (örn: Dolu Kadehi Ters Tut şarkı adı)" style="flex:1;min-width:0;font-size:12px">
        <button class="spFind mini-btn" title="Bu şarkıyı yazdığın metinle yeniden ara">🔎</button>
      </div>
      ${r.pick >= 0 ? `<a class="spLink" href="${r.cands[r.pick].url}" target="_blank" rel="noopener" style="font-size:11px;color:#1DB954;text-decoration:none">↗ Spotify'da dinle</a>` : ""}
    </div>`;
  };

  const counts = () => {
    const add = results.filter(r => r.include && r.pick >= 0 && !r.inList);
    return { add: new Set(add.map(r => r.cands[r.pick].uri)).size };
  };

  const render = () => {
    const attention = results.map((r, i) => [r, i]).filter(([r]) => needs(r));
    const rest = results.map((r, i) => [r, i]).filter(([r]) => !needs(r));
    const nIn = results.filter(r => r.inList).length;
    dlg.innerHTML = `
      <div class="dh"><span>🎧 Eşleşmeleri Kontrol Et</span><button id="spRvX">✕</button></div>
      <div style="padding:12px;display:flex;flex-direction:column;gap:10px;max-width:640px">
        <div style="font-size:12px;line-height:1.5;opacity:.9">
          <b>${esc(plMeta?.name || "Çalma listesi")}</b> listesine eklenecek şarkıları onayla.
          ✓ olanlar güvenli eşleşti, <b style="color:#f59e0b">⚠ / ✗</b> olanlar için doğru sürümü sen seç.
          Seçtiklerin hatırlanır, bir dahaki sefere sorulmaz.
        </div>
        <div style="font-size:12px;opacity:.85">
          ${attention.length} şarkı kontrol bekliyor • ${rest.length} şarkı otomatik hazır • ${nIn} tanesi listede zaten var
        </div>
        <div id="spRows" style="display:flex;flex-direction:column;gap:8px;max-height:48vh;overflow-y:auto;padding-right:2px">
          ${attention.map(([r, i]) => rowHtml(r, i)).join("") || `<div style="font-size:12px;opacity:.7">Kontrol bekleyen şarkı yok 🎉</div>`}
          ${showAll ? rest.map(([r, i]) => rowHtml(r, i)).join("") : ""}
        </div>
        <div class="bar" style="border:none;padding:2px 0;gap:8px;flex-wrap:wrap">
          <button id="spRvAll" class="mini-btn">${showAll ? "Hazır olanları gizle" : "Hazır olanları da göster"}</button>
          <button id="spRvCheck" class="mini-btn" title="⚠ olanlarda ilk (en olası) sonucu seç">☑ ⚠ olanları ilk sonuçla seç</button>
        </div>
        <div class="bar" style="border:none;padding:2px 0;gap:8px;flex-wrap:wrap">
          <button id="spRvBack">⬅ Geri</button>
          <button id="spRvGo" class="on" style="background:#1DB954;border-color:#1DB954;color:#081c0f;font-weight:700">✅ Seçilenleri Listeye Ekle (<span id="spRvN">${counts().add}</span>)</button>
        </div>
        <div id="spRvLog" style="font-size:12px"></div>
      </div>`;

    $("spRvX").onclick = () => dlg.close();
    $("spRvBack").onclick = () => rerenderFn();
    $("spRvAll").onclick = () => { showAll = !showAll; render(); };
    $("spRvCheck").onclick = () => {
      results.forEach(r => { if (r.status === "check" && r.pick >= 0 && !r.inList) r.include = true; });
      render();
    };
    $("spRvGo").onclick = () => commitSpReview();
  };

  const refreshRow = row => {
    const r = results[+row.dataset.i];
    const chk = row.querySelector(".spChk");
    chk.disabled = r.pick < 0 || r.inList;
    chk.checked = r.include && r.pick >= 0;
    const a = row.querySelector(".spLink");
    if (a && r.pick >= 0) a.href = r.cands[r.pick].url;
    $("spRvN").textContent = counts().add;
  };

  dlg.onchange = e => {
    const row = e.target.closest(".spRow");
    if (!row) return;
    const r = results[+row.dataset.i];
    if (e.target.classList.contains("spSel")) {
      r.pick = +e.target.value;
      r.include = r.pick >= 0;
      r.inList = r.pick >= 0 && existing.has(r.cands[r.pick].uri);
    } else if (e.target.classList.contains("spChk")) {
      r.include = e.target.checked;
    }
    refreshRow(row);
  };

  dlg.onclick = async e => {
    const btn = e.target.closest(".spFind");
    if (!btn) return;
    const row = btn.closest(".spRow");
    const r = results[+row.dataset.i];
    const text = row.querySelector(".spQ").value.trim();
    if (!text) return showToast("Aramak için bir şey yaz");
    btn.disabled = true;
    btn.textContent = "⏳";
    try {
      Object.assign(r, { cands: [], pick: -1, status: "none", include: false, error: false, inList: false });
      await scanOne(r, text);
      if (!r.cands.length) showToast("Sonuç bulunamadı");
      else {
        r.status = "manual";
        r.pick = r.cands[0].s >= 0.6 ? 0 : -1;
        r.include = r.pick >= 0;
        r.inList = r.pick >= 0 && existing.has(r.cands[r.pick].uri);
      }
    } catch (err) { showToast(err.message); }
    render();
  };
  dlg.onkeydown = e => {
    if (e.key === "Enter" && e.target.classList?.contains("spQ")) {
      e.preventDefault();
      e.target.closest(".spRow").querySelector(".spFind").click();
    }
  };

  async function commitSpReview() {
    const btn = $("spRvGo"), log = $("spRvLog");
    const picks = results.filter(r => r.include && r.pick >= 0);
    const toAdd = [...new Set(picks.filter(r => !r.inList).map(r => r.cands[r.pick].uri))];
    if (!picks.length) { log.innerHTML = `<span style="color:#f59e0b">Önce eklenecek şarkı seç.</span>`; return; }
    btn.disabled = true;
    btn.textContent = "⏳ Ekleniyor...";
    try {
      if (toAdd.length) {
        log.innerHTML = `<div>${toAdd.length} şarkı listeye ekleniyor...</div>`;
        await appendUrisToPlaylist(spPlaylistId, toAdd);
      }
      log.innerHTML = `<div>Eşleşmeler kaydediliyor...</div>`;
      const saves = picks.filter(r => r.status !== "saved" || songs[r.id]?.spUri !== r.cands[r.pick].uri);
      for (let i = 0; i < saves.length; i += 10) {
        await Promise.all(saves.slice(i, i + 10).map(async r => {
          const c = r.cands[r.pick];
          const patch = { spUri: c.uri, spLabel: c.label };
          if (songs[r.id]) Object.assign(songs[r.id], patch);
          try { await setDoc(doc(db, "songs", r.id), patch, { merge: true }); } catch {}
        }));
      }
      const skipped = results.filter(r => needs(r) && !r.include).map(r => r.name);
      spSummaryHtml = `
        <div style="color:#22c55e;font-weight:600">✅ Eşitleme Tamamlandı! (${esc(plMeta?.name || "Çalma Listesi")})</div>
        <div style="font-size:12px;margin-top:4px;opacity:.9">
          • Yeni eklenen: <b>${toAdd.length}</b> şarkı<br>
          • Listede zaten olan: <b>${picks.filter(r => r.inList).length}</b> şarkı
        </div>
        ${skipped.length ? `<div style="margin-top:8px;padding:8px;border-radius:6px;background:rgba(245,158,11,.12);border:1px solid rgba(245,158,11,.35);font-size:12px"><b>Eklenmeyenler (${skipped.length}):</b> ${skipped.map(esc).join(", ")}</div>` : ""}`;
      showToast(`${toAdd.length} yeni şarkı Spotify listesine eklendi`);
      rerenderFn();
    } catch (e) {
      spLastError = e.message;
      if (e.status === 403) spShowCreateFallback = true;
      rerenderFn();
    }
  }

  render();
}

async function syncRepertoireToPlaylist(logEl, syncBtn, rerenderFn) {
  const entries = sorted().filter(([, s]) => s.name);
  if (!entries.length) {
    logEl.innerHTML = `<span style="color:#f59e0b">Repertuvarda eşitlenecek şarkı bulunamadı.</span>`;
    return;
  }
  syncBtn.disabled = true;
  syncBtn.textContent = "⏳ Taranıyor...";
  spLastError = "";
  spSummaryHtml = "";
  try {
    logEl.innerHTML = `<div>1/3 • Hedef çalma listesi kontrol ediliyor...</div>`;
    const plMeta = await spFetch(`/playlists/${spPlaylistId}?fields=name,collaborative,owner(display_name)`);
    const existing = await fetchExistingPlaylistUris(spPlaylistId);
    const results = await scanRepertoire(entries, existing, logEl);
    spShowCreateFallback = false;
    openSpReview(results, plMeta, rerenderFn, existing);
  } catch (e) {
    spLastError = e.message;
    if (e.status === 403) spShowCreateFallback = true;
    if (rerenderFn) rerenderFn();
    else logEl.innerHTML = `<div style="color:#f87171;font-size:12px;line-height:1.45">❌ <b>Hata:</b> ${esc(e.message)}</div>`;
  } finally {
    if ($("spSyncGo")) {
      $("spSyncGo").disabled = false;
      $("spSyncGo").textContent = "🔄 Repertuvarı Listeye Aktar";
    }
  }
}

function openSpAliasEditor(backFn) {
  const dlg = $("dlg");
  const draw = () => {
    const rows = Object.entries(spAliases).map(([k, v]) => `
      <div style="display:flex;gap:6px;align-items:center;font-size:13px;padding:6px 8px;border:1px solid var(--bd);border-radius:8px;background:var(--inp)">
        <b style="min-width:0">${esc(k)}</b><span style="opacity:.6">→</span><span style="flex:1;min-width:0;overflow-wrap:anywhere">${esc(v)}</span>
        <button class="alDel mini-btn" data-k="${esc(k)}" title="Sil">🗑️</button>
      </div>`).join("") || `<div style="font-size:12px;opacity:.7">Henüz kısaltma yok.</div>`;
    dlg.innerHTML = `
      <div class="dh"><span>🔤 Kısaltmalar</span><button id="alX">✕</button></div>
      <div style="padding:12px;display:flex;flex-direction:column;gap:10px;max-width:520px">
        <div style="font-size:12px;line-height:1.5;opacity:.9">
          Şarkı adında geçen kısaltma, Spotify'da aranırken tam adıyla değiştirilir.
          Örneğin <b>dktt</b> yazınca <b>Dolu Kadehi Ters Tut</b> aranır. Liste herkesle ortaktır.
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;max-height:34vh;overflow-y:auto">${rows}</div>
        <div style="display:flex;gap:6px">
          <input id="alK" placeholder="Kısaltma (dktt)" style="flex:1;min-width:0">
          <input id="alV" placeholder="Tam ad" style="flex:2;min-width:0">
          <button id="alAdd" class="on">＋</button>
        </div>
        <div class="bar" style="border:none;padding:2px 0"><button id="alBack">⬅ Geri</button></div>
      </div>`;
    $("alX").onclick = () => dlg.close();
    $("alBack").onclick = () => backFn();
    $("alAdd").onclick = () => {
      const k = spNorm($("alK").value).replace(/\s+/g, "");
      const v = $("alV").value.trim();
      if (!k || !v) return showToast("Kısaltma ve tam adı yaz");
      spAliases[k] = v;
      saveSpAliases();
      draw();
    };
    dlg.querySelectorAll(".alDel").forEach(b => b.onclick = () => {
      delete spAliases[b.dataset.k];
      saveSpAliases();
      draw();
    });
  };
  dlg.onchange = null; dlg.onclick = null; dlg.onkeydown = null;
  draw();
}

async function resetSpMatches() {
  const withUri = Object.entries(songs).filter(([, s]) => s.spUri);
  for (let i = 0; i < withUri.length; i += 10) {
    await Promise.all(withUri.slice(i, i + 10).map(async ([id, s]) => {
      s.spUri = ""; s.spLabel = "";
      try { await setDoc(doc(db, "songs", id), { spUri: "", spLabel: "" }, { merge: true }); } catch {}
    }));
  }
  return withUri.length;
}

function openSpotifyModal() {
  closeSideDrawer();
  const dlg = $("dlg");
  dlg.dataset.mode = "spotify";

  const renderSpModal = () => {
    dlg.onchange = null; dlg.onclick = null; dlg.onkeydown = null;
    const connected = Boolean(spToken && (Date.now() < spExpires || spRefresh));
    const songCount = Object.keys(songs).length;
    const plUrl = `https://open.spotify.com/playlist/${spPlaylistId}`;
    const isCustomList = spPlaylistId !== DEFAULT_SPOTIFY_PLAYLIST_ID;

    dlg.innerHTML = `
      <div class="dh">
        <span>🎧 Spotify Çalma Listesi Eşitleme</span>
        <button onclick="this.closest('dialog').close()">✕</button>
      </div>
      <div style="padding:14px;display:flex;flex-direction:column;gap:12px">
        <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border:1px solid var(--bd);border-radius:8px;background:var(--inp);font-size:13px">
          <span>Durum: <b style="color:${connected ? "#22c55e" : "#f59e0b"}">${connected ? "● Spotify Bağlı" : "● Bağlı Değil"}</b></span>
          <a href="${plUrl}" target="_blank" rel="noopener" style="color:#1DB954;text-decoration:none;font-weight:600">↗ Listeyi Aç</a>
        </div>

        <div style="font-size:12px;opacity:.85;line-height:1.45">
          Repertuvarınızdaki <b id="spSongCount">${songCount} şarkı</b> taranır ve hedef çalma listesinde henüz bulunmayan parçalar otomatik eklenir.
          ${isCustomList ? `<br><span style="color:#38BDF8">ℹ️ Kendi hesabınızdaki listeye bağlı.</span>` : ""}
        </div>

        <div id="spLogBox" style="padding:10px;border:1px solid var(--bd);border-radius:8px;min-height:46px;font-size:12px;background:rgba(0,0,0,.15)">
          ${spLastError
            ? `<div style="color:#f87171;line-height:1.45">❌ <b>Hata:</b> ${esc(spLastError)}</div>
               ${spShowCreateFallback ? `<div style="margin-top:8px;color:#fbbf24;line-height:1.4">💡 Spotify Geliştirme Modu ortak (collaborative) listelere dışarıdan eklemeyi engelliyorsa aşağıdaki butonla kendi hesabında yeni liste oluşturup anında aktarabilirsin:</div>` : ""}`
            : connected
              ? (spSummaryHtml || `<span style="opacity:.8">Hazır. Eşitlemeyi başlatmak için aşağıdaki butona basın.</span>`)
              : `<span style="opacity:.8">Başlamak için Spotify hesabınızla giriş yapın.</span>`}
        </div>

        <div class="bar" style="border:none;padding:2px 0;gap:8px;flex-wrap:wrap">
          ${connected
            ? `<button id="spSyncGo" class="on" style="background:#1DB954;border-color:#1DB954;color:#081c0f;font-weight:700">🔄 Repertuvarı Listeye Aktar</button>
               ${spShowCreateFallback ? `<button id="spCreateOwn" class="on" style="background:#38BDF8;border-color:#38BDF8;color:#082032;font-weight:700">➕ Kendi Hesabımda Liste Oluştur & Aktar</button>` : ""}
               <button id="spAlias" class="mini-btn" title="Kısaltmaları tam ada çevir (dktt → Dolu Kadehi Ters Tut)">🔤 Kısaltmalar</button>
               ${songCount && Object.values(songs).some(s => s.spUri) ? `<button id="spResetMatch" class="mini-btn" title="Kayıtlı Spotify eşleşmelerini unut, baştan ara">🧹 Eşleşmeleri Sıfırla</button>` : ""}
               ${isCustomList ? `<button id="spResetPl" class="mini-btn" title="Varsayılan ortak listeye dön">↩ Ortak Listeye Dön</button>` : ""}
               <button id="spLogout" class="danger">Çıkış Yap</button>`
            : `<button id="spLoginGo" class="on" style="background:#1DB954;border-color:#1DB954;color:#081c0f;font-weight:700">🎧 Spotify ile Giriş Yap</button>`}
        </div>
      </div>`;

    if ($("spLoginGo")) $("spLoginGo").onclick = startSpotifyLogin;
    if ($("spLogout")) $("spLogout").onclick = () => {
      clearSpTokens();
      renderSpModal();
      showToast("Spotify bağlantısı kesildi");
    };
    if ($("spResetPl")) $("spResetPl").onclick = () => {
      setActivePlaylistId(DEFAULT_SPOTIFY_PLAYLIST_ID);
      spLastError = "";
      spShowCreateFallback = false;
      renderSpModal();
    };
    if ($("spAlias")) $("spAlias").onclick = () => openSpAliasEditor(renderSpModal);
    if ($("spResetMatch")) $("spResetMatch").onclick = async () => {
      if (!confirm("Kayıtlı tüm Spotify eşleşmeleri unutulsun mu? Bir sonraki eşitlemede şarkılar yeniden aranır.")) return;
      const n = await resetSpMatches();
      spSummaryHtml = "";
      renderSpModal();
      showToast(`${n} eşleşme sıfırlandı`);
    };
    if ($("spCreateOwn")) $("spCreateOwn").onclick = () => createPersonalPlaylistAndSync($("spLogBox"), renderSpModal);
    if ($("spSyncGo")) $("spSyncGo").onclick = () => syncRepertoireToPlaylist($("spLogBox"), $("spSyncGo"), renderSpModal);
  };

  renderSpModal();
  dlg.showModal();
}

$("bSpotify").onclick = openSpotifyModal;

(async () => {
  const returnedFromSpotify = await handleSpotifyCallback();
  if (returnedFromSpotify) {
    setTimeout(() => openSpotifyModal(), 250);
  }
})();
// --- AKORT (MİKROFONLA TUNER) ---
function detectPitch(buf, sr) {
  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  if (Math.sqrt(rms / buf.length) < 0.008) return 0; // sessizlik
  // YIN algoritması (55 - 1200 Hz)
  const max = Math.floor(sr / 55), min = Math.floor(sr / 1200), n = buf.length - max;
  const d = new Float32Array(max + 1).fill(1);
  let sum = 0;
  for (let t = 1; t <= max; t++) {
    let s = 0;
    for (let i = 0; i < n; i++) { const x = buf[i] - buf[i + t]; s += x * x; }
    sum += s;
    d[t] = sum ? s * t / sum : 1;
  }
  let t = min;
  while (t < max && d[t] >= 0.15) t++;
  if (t >= max) return 0;
  while (t + 1 < max && d[t + 1] < d[t]) t++;
  const a = d[t - 1], b = d[t], c = d[t + 1], div = a - 2 * b + c;
  return sr / (t + (div ? (a - c) / (2 * div) : 0));
}

{
  const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const TR = ["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"];
  const STRINGS = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4 (MIDI)
  const dlg = $("tunerDlg");
  let session = null;

  $("tnStrings").innerHTML = STRINGS.map(m =>
    `<span data-m="${m}">${NOTES[m % 12]}<sub>${Math.floor(m / 12) - 1}</sub></span>`).join("");

  const reset = msg => {
    $("tnNote").textContent = "–";
    $("tnOct").textContent = "";
    $("tnSub").innerHTML = "&nbsp;";
    $("tnHz").textContent = "— Hz";
    $("tnMsg").textContent = msg;
    $("tnNeedle").style.left = "50%";
    dlg.classList.remove("in-tune", "live");
    $("tnStrings").querySelectorAll("span").forEach(s => s.classList.remove("on"));
  };

  const show = f => {
    const exact = 69 + 12 * Math.log2(f / 440);
    const m = Math.round(exact), cents = Math.round((exact - m) * 100);
    const ok = Math.abs(cents) <= 5;
    $("tnNote").textContent = NOTES[m % 12];
    $("tnOct").textContent = Math.floor(m / 12) - 1;
    $("tnSub").textContent = `${TR[m % 12]} · ${Math.floor(m / 12) - 1}. oktav`;
    $("tnHz").textContent = `${f.toFixed(1)} Hz`;
    $("tnMsg").textContent = ok ? "✓ Akortlu" : cents < 0 ? `Pes (${cents} sent), teli sık` : `Tiz (+${cents} sent), teli gevşet`;
    $("tnNeedle").style.left = `${50 + Math.max(-50, Math.min(50, cents))}%`;
    dlg.classList.add("live");
    dlg.classList.toggle("in-tune", ok);
    $("tnStrings").querySelectorAll("span").forEach(s => s.classList.toggle("on", +s.dataset.m === m));
  };

  const stop = () => {
    if (!session) return;
    cancelAnimationFrame(session.raf);
    session.stream?.getTracks().forEach(t => t.stop());
    session.ctx.close();
    session = null;
  };

  $("bTuner").onclick = async () => {
    if (session) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !navigator.mediaDevices?.getUserMedia) {
      showToast("Mikrofon için HTTPS ve güncel bir tarayıcı gerekli");
      return;
    }
    const s = session = { ctx: new AC() };
    try {
      s.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      await s.ctx.resume();
    } catch (err) {
      stop();
      showToast(err.name === "NotAllowedError" ? "Mikrofon izni verilmedi. Tarayıcı ayarlarından izin ver." : "Mikrofon açılamadı");
      return;
    }
    const an = s.ctx.createAnalyser();
    an.fftSize = 4096;
    s.ctx.createMediaStreamSource(s.stream).connect(an);
    const buf = new Float32Array(an.fftSize);
    let hist = [], last = 0, heard = 0;
    reset("Bir tele vur…");
    dlg.showModal();
    const loop = now => {
      s.raf = requestAnimationFrame(loop);
      if (now - last < 60) return;
      last = now;
      an.getFloatTimeDomainData(buf);
      const f = detectPitch(buf, s.ctx.sampleRate);
      if (f) {
        // nota değiştiyse geçmişi sıfırla, ortanca değerle titremeyi azalt
        if (hist.length && Math.abs(Math.log2(f / hist[hist.length - 1])) > 0.08) hist = [];
        hist = [...hist, f].slice(-5);
        heard = now;
        show([...hist].sort((a, b) => a - b)[hist.length >> 1]);
      } else if (heard && now - heard > 1500) {
        heard = 0; hist = [];
        reset("Bir tele vur…");
      }
    };
    s.raf = requestAnimationFrame(loop);
  };

  $("tnClose").onclick = () => dlg.close();
  dlg.addEventListener("close", stop);
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  // Akort penceresi açıkken sitenin klavye kısayolları çalışmasın
  window.addEventListener("keydown", e => { if (dlg.open && e.key !== "Escape") e.stopPropagation(); }, true);
}
