import "./styles.css";
import { Viewer, type Mode, type MarkerScreen } from "./scene/viewer";
import { TimeBar } from "./ui/timebar";
import { Sheet } from "./ui/sheet";
import { djenne } from "./content/djenne";
import { SITES } from "./content/sites";
import { TOURS } from "./content/tours";
import type { SiteData, Poi } from "./content/types";
import { strings, getLang, setLang } from "./i18n";
import { Narrator } from "./narration";
import { Player } from "./ui/player";
import { Tour } from "./ui/tour";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const viewport = $("viewport");
const topbar = $("topbar");
const fidelity = $("fidelity");
const hint = $("gesture-hint");
const markersEl = $("markers");
const timebarWrap = $("timebar-wrap");
const timebarEl = $("timebar");
const modebar = $("modebar");
const walkStick = $("walk-stick");
const walkKnob = $("walk-stick-knob");
const sheetEl = $("sheet");
const loading = $("loading");
const ringFg = loading.querySelector<SVGCircleElement>(".ring-fg")!;
const loadingPhrase = $("loading-phrase");
const titlecard = $("titlecard");
const tcTitle = $("tc-title");
const tcSub = $("tc-sub");

// toast (partage)
const toast = document.createElement("div");
toast.id = "toast";
$("app").appendChild(toast);
let toastTimer = 0;
function showToast(msg: string) {
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2600);
}

// ─── Chargement : anneau ocre + phrases d'histoire (§8.3) ───
let progress = 0;
const phraseTimer = window.setInterval(() => {
  const phrases = strings().loadingPhrases;
  loadingPhrase.textContent = phrases[Math.floor(Math.random() * phrases.length)];
}, 2400);
loadingPhrase.textContent = strings().loadingPhrases[0];
const ringAnim = window.setInterval(() => {
  progress = Math.min(1, progress + 0.05 + Math.random() * 0.08);
  ringFg.style.strokeDashoffset = String(125.6 * (1 - progress));
}, 90);

// ─── Paramètres d'URL (lien profond §7.5) ───
// Le site est résolu AVANT la construction de la visionneuse : le Viewer
// construit le bundle du site qu'on lui passe au constructeur.
const params = new URLSearchParams(location.search);
if (params.has("lang")) setLang(params.get("lang") === "en" ? "en" : "fr");
let urlSite: SiteData | undefined;
{
  // « s » est canonique (?s=djenne) ; « is » et « site » sont tolérés
  // (liens partagés à la main, fautes de frappe fréquentes).
  const id = params.get("s") ?? params.get("site") ?? params.get("is");
  const found = id ? SITES.find((x) => x.id === id) : undefined;
  if (found) urlSite = found;
}

// ─── Visionneuse ───
/** Site courant — changeable par la chip (sélecteur multi-sites). */
let currentSite: SiteData = urlSite ?? djenne;
let viewer: Viewer;
try {
  viewer = new Viewer(viewport, currentSite, {
    onFirstGesture: () => hideHint(),
    onMarkersUpdate: updateMarkers,
    onModeChange: (m) => setModeUI(m),
  });
} catch (err) {
  console.error(err);
  loading.innerHTML = `<p style="max-width:320px;text-align:center;font-size:15px;line-height:1.6">${strings().errors.webgl}</p>`;
  clearInterval(ringAnim);
  clearInterval(phraseTimer);
  throw err;
}

// ─── Barre du temps ───
const tb = new TimeBar(timebarEl, {
  min: 5, max: 24, lat: currentSite.lat, lon: currentSite.lon, tzOffset: currentSite.tzOffset,
  onChange: (h) => { viewer.setTime(h); scheduleUrlSync(); },
  onNow: () => {
    const now = new Date();
    const h = Math.min(24, Math.max(5, now.getUTCHours() + now.getUTCMinutes() / 60 + currentSite.tzOffset));
    viewer.setTime(h);
    tb.setTime(h);
    scheduleUrlSync();
  },
});
if (params.has("t")) {
  const t = parseFloat(params.get("t")!);
  if (!Number.isNaN(t)) { viewer.setTime(t); tb.setTime(t); }
}

// ─── Marqueurs de points d'intérêt ───
const markerEls = new Map<string, HTMLButtonElement>();
renderMarkers(currentSite);
function updateMarkers(list: MarkerScreen[]) {
  for (const m of list) {
    const el = markerEls.get(m.id);
    if (!el) continue;
    el.style.transform = `translate(${m.x}px, ${m.y}px) translate(-50%, -50%)`;
    el.style.opacity = m.visible ? "1" : "0";
    el.style.pointerEvents = m.visible ? "auto" : "none";
  }
}

// ─── Feuille coulissante ───
const sheet = new Sheet(sheetEl, $("sheet-body"), $("sheet-handle"));
if (params.has("poi")) {
  const poi = currentSite.pois.find((p) => p.id === params.get("poi"));
  if (poi) setTimeout(() => sheet.openPoi(poi, getLang(), strings()), 2200);
}

// ─── Modes ───
const modeBtns = Array.from(modebar.querySelectorAll<HTMLButtonElement>(".mode-btn[data-mode]"));
function setModeUI(mode: Mode) {
  modeBtns.forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
  walkStick.hidden = mode !== "walk";
  showHint(strings().hint[mode]);
}
modeBtns.forEach((b) =>
  b.addEventListener("click", () => {
    const mode = b.dataset.mode as Mode;
    viewer.setMode(mode);
    setModeUI(mode);
    scheduleUrlSync();
  })
);

// ─── Narration (§7.4) & visite guidée ───
// Un seul lecteur, non modal : il survit au changement de fiche et à la
// marche. La visite guidée enchaîne cadrages et narrations de fiches.
let tour: Tour | null = null;
let currentPoi: Poi | null = null;

const narrator = new Narrator();
const appEl = $("app");
const player = new Player(appEl, {
  onToggle: () => narrator.toggle(),
  onPrev: () => tour?.prev(),
  onNext: () => tour?.next(),
  onClose: () => stopNarration(),
});

function playerLabels(title: string, kicker: string) {
  const s = strings();
  return {
    kicker,
    title,
    play: s.player.play,
    pause: s.player.pause,
    prev: s.player.prev,
    next: s.player.next,
    close: s.player.close,
  };
}

/** Écoute d'une fiche : le lecteur prend le relais, la feuille se referme. */
function listenTo(poi: Poi) {
  if (tour?.isActive) tour.stop();
  sheet.close();
  hideHint();
  currentPoi = poi;
  const lang = getLang();
  player.show(playerLabels(poi.title[lang], strings().player.narration), { prev: false, next: false });
  player.setCaption("");
  narrator.play({
    text: poi.narration?.script?.[lang] ?? poi.short[lang],
    lang,
    audio: poi.narration?.src?.[lang],
    vtt: poi.narration?.vtt?.[lang],
  });
}

function stopNarration() {
  if (tour?.isActive) {
    tour.stop();
    return;
  }
  narrator.stop();
  player.hide();
  currentPoi = null;
}
sheet.onListen = listenTo;

narrator.onstate = (s) => {
  player.setState(s);
  tour?.onNarrationState(s);
  if (s === "ended" && !tour?.isActive) {
    // fin d'une fiche : on laisse le dernier sous-titre respirer, puis on range
    window.setTimeout(() => {
      if (!narrator.isActive && !tour?.isActive) {
        player.hide();
        currentPoi = null;
      }
    }, 2400);
  }
};
narrator.onprogress = (r) => player.setProgress(r);
narrator.oncue = (t) => player.setCaption(t);

// Bouton « Visite » ajouté au dock (masqué pour les sites sans parcours).
const tourBtn = document.createElement("button");
tourBtn.type = "button";
tourBtn.id = "tour-btn";
tourBtn.className = "mode-btn mode-tour";
tourBtn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M8 5.2v13.6L19 12z" fill="currentColor"/></svg><span></span>';
modebar.appendChild(tourBtn);
tourBtn.addEventListener("click", () => startTour());

function startTour(index = 0) {
  if (!tour) return;
  if (tour.isActive) {
    tour.stop();
    return;
  }
  sheet.close();
  hideHint();
  tour.start(index);
}

function makeTour(site: SiteData) {
  tour = null;
  const def = TOURS[site.id];
  if (def) {
    tour = new Tour(def, viewer, narrator, player, {
      getSite: () => currentSite,
      getLang: () => getLang(),
      getStrings: () => strings(),
      onEnter: () => {
        appEl.classList.add("touring");
        sheet.close();
        hideHint();
      },
      onExit: () => {
        appEl.classList.remove("touring");
        viewer.resetFlyLimits();
      },
      onFinish: () => showToast(strings().tour.end),
    });
  }
  tourBtn.hidden = !tour;
}
makeTour(currentSite);

// Accès de mise au point (dev uniquement, retiré du build de production) :
// permet de cadrer les stations sans relancer la page à chaque essai.
if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__aflai = { viewer, narrator, player, get tour() { return tour; } };
}

// Clavier : la visite se pilote sans souris (espace, flèches, échap).
window.addEventListener("keydown", (e) => {
  if (!tour?.isActive) return;
  if (e.key === " " || e.key === "Spacebar") {
    e.preventDefault();
    tour.toggle();
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    tour.next();
  } else if (e.key === "ArrowLeft") {
    e.preventDefault();
    tour.prev();
  } else if (e.key === "Escape") {
    tour.stop();
  }
});

// ─── Joystick marche ───
(function bindStick() {
  let active = false;
  const R = 32;
  const center = () => {
    const r = walkStick.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  const move = (e: PointerEvent) => {
    if (!active) return;
    const c = center();
    let dx = e.clientX - c.x, dy = e.clientY - c.y;
    const len = Math.hypot(dx, dy);
    if (len > R) { dx *= R / len; dy *= R / len; }
    walkKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    viewer.setWalkInput(dx / R, dy / R);
  };
  walkStick.addEventListener("pointerdown", (e) => {
    active = true;
    walkStick.setPointerCapture(e.pointerId);
    move(e);
  });
  walkStick.addEventListener("pointermove", move);
  const up = () => {
    active = false;
    walkKnob.style.transform = "translate(-50%, -50%)";
    viewer.setWalkInput(0, 0);
  };
  walkStick.addEventListener("pointerup", up);
  walkStick.addEventListener("pointercancel", up);
})();

// ─── Langue ───
function applyStrings() {
  const s = strings();
  $("brand").textContent = s.brand;
  $("site-name").textContent = currentSite.name[getLang()];
  $("lang-btn").textContent = s.otherLangLabel;
  fidelity.textContent = s.fidelity;
  tb.setNowLabel(s.time.now);
  modeBtns.forEach((b) => {
    b.querySelector("span")!.textContent = s.modes[b.dataset.mode as Mode];
  });
  tourBtn.querySelector("span")!.textContent = s.tour.start;
  tourBtn.setAttribute("aria-label", s.tour.start);
  tcTitle.textContent = currentSite.name[getLang()];
  tcSub.textContent = s.titlecard.sub;
  sheet.rerender(getLang(), s);
}
$("lang-btn").addEventListener("click", () => {
  setLang(getLang() === "fr" ? "en" : "fr");
  applyStrings();
  if (tour?.isActive) tour.reload();
  else if (currentPoi && player.visible) listenTo(currentPoi);
  scheduleUrlSync();
});
applyStrings();

// ─── Sélecteur multi-sites ───
// La chip ouvre un menu listant les sites de SITES ; choisir un site
// reconstruit la scène, recalcule le rail solaire, les marqueurs et l'URL.
const siteMenu = document.createElement("div");
siteMenu.id = "site-menu";
siteMenu.hidden = true;
siteMenu.setAttribute("role", "menu");
$("app").appendChild(siteMenu);

function renderSiteMenu() {
  const s = strings();
  siteMenu.innerHTML = "";
  for (const site of SITES) {
    const b = document.createElement("button");
    b.type = "button";
    b.role = "menuitem";
    b.className = "site-item" + (site.id === currentSite.id ? " current" : "");
    b.textContent = site.name[getLang()];
    b.setAttribute("aria-current", site.id === currentSite.id ? "true" : "false");
    b.addEventListener("click", () => {
      siteMenu.hidden = true;
      switchSite(site);
    });
    siteMenu.appendChild(b);
  }
  const note = document.createElement("p");
  note.className = "site-note";
  note.textContent = s.sites.soon;
  siteMenu.appendChild(note);
}

function closeSiteMenu() { siteMenu.hidden = true; }

$("site-chip").addEventListener("click", () => {
  if (siteMenu.hidden) { renderSiteMenu(); siteMenu.hidden = false; }
  else closeSiteMenu();
});
// fermer au tap ailleurs
document.addEventListener("pointerdown", (e) => {
  if (siteMenu.hidden) return;
  const t = e.target as HTMLElement;
  if (!siteMenu.contains(t) && t.id !== "site-chip" && !$("site-chip").contains(t)) {
    closeSiteMenu();
  }
});
window.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSiteMenu(); });

/** Marqueurs de POI pour un site — reconstruits à chaque bascule. */
function renderMarkers(site: SiteData) {
  markerEls.forEach((el) => el.remove());
  markerEls.clear();
  site.pois.forEach((poi, i) => {
    const b = document.createElement("button");
    b.className = "poi-marker";
    b.textContent = String(i + 1);
    b.setAttribute("aria-label", poi.title[getLang()]);
    b.style.opacity = "0";
    b.addEventListener("click", () => {
      sheet.openPoi(poi, getLang(), strings());
      hideHint();
    });
    markersEl.appendChild(b);
    markerEls.set(poi.id, b);
  });
}

function switchSite(site: SiteData) {
  if (site.id === currentSite.id) return;
  tour?.stop();
  narrator.stop();
  player.hide();
  currentPoi = null;
  currentSite = site;
  viewer.setSite(site);
  tb.setSite(site.lat, site.lon, site.tzOffset);
  renderMarkers(site);
  makeTour(site);
  applyStrings();
  sheet.close();
  scheduleUrlSync();
}

// ─── Partage (§7.5) ───
$("share-btn").addEventListener("click", async () => {
  const url = syncUrl();
  const s = strings();
  const data = {
    title: `${s.brand} — ${currentSite.name[getLang()]}`,
    text: s.titlecard.sub,
    url,
  };
  try {
    if (navigator.share) await navigator.share(data);
    else {
      await navigator.clipboard.writeText(url);
      showToast(s.share.copied);
    }
  } catch { /* partage annulé */ }
});

// ─── Synchronisation de l'URL (vue + heure encodées) ───
function syncUrl(): string {
  const p = new URLSearchParams();
  p.set("s", currentSite.id);
  p.set("t", viewer.getTime().toFixed(2));
  p.set("cam", viewer.getStateParam());
  p.set("lang", getLang());
  const url = `${location.origin}${location.pathname}?${p.toString()}`;
  history.replaceState(null, "", url);
  return url;
}
let urlTimer = 0;
function scheduleUrlSync() {
  clearTimeout(urlTimer);
  urlTimer = window.setTimeout(syncUrl, 600);
}
// ─── Invite du premier geste (§6.3) ───
let hintTimer = 0;
function showHint(text: string) {
  hint.textContent = text;
  hint.hidden = false;
  clearTimeout(hintTimer);
  hintTimer = window.setTimeout(hideHint, 5000);
}
function hideHint() {
  hint.hidden = true;
}
viewport.addEventListener("pointerdown", hideHint, { passive: true });

// restauration du lien profond APRÈS les fonctions d'invite : setModeUI →
// showHint toucherait hintTimer avant son initialisation (erreur TDZ)
if (params.has("cam")) {
  viewer.applyStateParam(params.get("cam")!);
  setModeUI(viewer.getMode()); // l'UI doit refléter le mode restauré
}

// Lien profond de la visite guidée : ?tour=1 (départ) ou ?tour=1&ts=3.
// Le son ne démarre qu'après un geste sur iOS : ici, le repli est la
// lecture silencieuse sous-titrée, donc la visite reste utilisable.
if (params.has("tour") && TOURS[currentSite.id]) {
  const n = parseInt(params.get("ts") ?? "1", 10);
  const station = Number.isFinite(n) && n > 0 ? n - 1 : 0;
  window.setTimeout(() => startTour(station), reducedMotion ? 900 : 5600);
}

// ─── Entrée en scène (§6.2) ───
const MIN_LOAD_MS = reducedMotion ? 300 : 1600;
const t0 = performance.now();
function reveal() {
  if (performance.now() - t0 < MIN_LOAD_MS) {
    requestAnimationFrame(reveal);
    return;
  }
  clearInterval(ringAnim);
  clearInterval(phraseTimer);
  loading.classList.add("done");
  topbar.hidden = false;
  timebarWrap.hidden = false;
  modebar.hidden = false;
  fidelity.hidden = false;
  titlecard.hidden = false;
  titlecard.classList.add("show");
  showHint(strings().hint.orbit);
  // le bandeau de fidélité s'efface tout seul — sur mobile il masque la scène
  setTimeout(() => fidelity.classList.add("fade"), 12000);
  setTimeout(() => titlecard.classList.remove("show"), reducedMotion ? 2500 : 5200);
  setTimeout(() => (loading.style.display = "none"), 1200);
}
requestAnimationFrame(reveal);
