import "./styles.css";
import { Viewer, type Mode, type MarkerScreen } from "./scene/viewer";
import { TimeBar } from "./ui/timebar";
import { Sheet } from "./ui/sheet";
import { djenne } from "./content/djenne";
import { SITES } from "./content/sites";
import { TOURS } from "./content/tours";
import type { VrBoard } from "./scene/vr";
import type { SiteData, Poi } from "./content/types";
import { strings, getLang, setLang } from "./i18n";
import { link } from "./net";
import { Narrator } from "./narration";
import { Player } from "./ui/player";
import { Tour } from "./ui/tour";
import { Ambience } from "./ui/ambience";
import { Plan, type Stop } from "./ui/plan";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const appEl = $("app");
/** Souris ou pavé : pas besoin de joystick à l'écran. */
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const viewport = $("viewport");
const topbar = $("topbar");
const fidelity = $("fidelity");
const hint = $("gesture-hint");
const markersEl = $("markers");
const timebarEl = $("timebar");
const modebar = $("modebar");
const walkStick = $("walk-stick");
const walkKnob = $("walk-stick-knob");
const sheetEl = $("sheet");
const siteMenu = $("site-menu");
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
// l'inline d'index.html surveille le démarrage : à partir d'ici, c'est gagné
document.documentElement.dataset.boot = "1";
loadingPhrase.onclick = null;
let progress = 0;
const phraseTimer = window.setInterval(() => {
  if (link.down) return;
  const phrases = strings().loadingPhrases;
  loadingPhrase.textContent = phrases[Math.floor(Math.random() * phrases.length)];
}, 2400);
loadingPhrase.textContent = strings().loadingPhrases[0];
link.onChange = () => { loadingPhrase.textContent = link.down ? strings().errors.retry : strings().loadingPhrases[0]; };
const ringAnim = window.setInterval(() => {
  // le modèle peut peser plusieurs Mo : l'anneau ralentit sans jamais se fermer
  progress += (0.94 - progress) * 0.035;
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
const ambience = new Ambience();
let viewer: Viewer;
try {
  viewer = new Viewer(viewport, currentSite, {
    onFirstGesture: () => hideHint(),
    onMarkersUpdate: updateMarkers,
    onModeChange: (m) => setModeUI(m),
    onStep: (indoors) => ambience.step(indoors),
    vrBoard, onVrAct,
    onVr: (on) => { vrHint = on; if (!on) { setModeUI("walk"); scheduleUrlSync(); } },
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
  button: $("time-btn"), min: 5, max: 24, lat: currentSite.lat, lon: currentSite.lon, tzOffset: currentSite.tzOffset,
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
let frame = 0;
const markerEls = new Map<string, HTMLButtonElement>();
renderMarkers(currentSite);
function updateMarkers(list: MarkerScreen[]) {
  if (++frame % 5 === 0) updatePlan();
  for (const m of list) {
    const el = markerEls.get(m.id);
    if (!el) continue;
    el.style.transform = `translate(${m.x}px, ${m.y}px) translate(-50%, -50%)`;
    el.style.opacity = m.visible ? "1" : "0";
    // à pied : le titre et la distance, quand on est assez près pour y aller
    const near = m.visible && viewer.immersive && viewer.getMode() === "walk";
    el.classList.toggle("near", near);
    el.classList.toggle("far", near && m.dist > 34);
    if (near) el.dataset.dist = `${Math.max(1, Math.round(m.dist))} m`;
    el.style.pointerEvents = m.visible ? "auto" : "none";
  }
}

// ─── Feuille coulissante ───
const sheet = new Sheet(sheetEl, $("sheet-body"), $("sheet-handle"));
$("sheet-close").addEventListener("click", () => sheet.close());
if (params.has("poi")) {
  const poi = currentSite.pois.find((p) => p.id === params.get("poi"));
  if (poi) setTimeout(() => openSheet(poi), 2200);
}

// ─── Modes ───
/** Joystick à l'écran : toucher le sol suffit pour marcher, il ne vient qu'à la demande. */
let stick = localStorage.getItem("aflai-stick") === "1" && !finePointer;
const viewBtn = $("view-btn"), stickBtn = $("stick-btn");
const modeBtns = Array.from(modebar.querySelectorAll<HTMLButtonElement>(".mode-btn[data-mode]"));
function markMode(mode: Mode) {
  modeBtns.forEach((b) => { const on = b.dataset.mode === mode; b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on)); });
}
function setModeUI(mode: Mode) {
  markMode(mode);
  walkStick.hidden = mode !== "walk" || !stick;
  appEl.classList.toggle("immersed", mode === "walk" && viewer.immersive);
  wake();
  if (appEl.classList.contains("touring")) return;
  const h = strings().hint;
  showHint(mode === "walk" && viewer.immersive ? (finePointer ? h.strollMouse : h.stroll) : h[mode]);
}

// ─── Immersion : l'interface s'efface quand on se promène ───
let quietTimer = 0;
/** Dernier geste fait à la souris : son survol compte, celui d'un doigt non. */
let mouse = finePointer;
function wake() {
  appEl.classList.remove("quiet");
  clearTimeout(quietTimer);
  quietTimer = window.setTimeout(() => {
    // rien ne s'efface sous la main, ni un panneau ouvert
    const busy = !sheetEl.hidden || !siteMenu.hidden || !timebarEl.hidden || modebar.classList.contains("open") || atlas.open || (mouse && appEl.querySelector(":is(#topbar, #modebar, #mini, #player) :hover"));
    if (appEl.classList.contains("immersed") && !busy) appEl.classList.add("quiet");
    else wake();
  }, 4200);
}
let lastWake = 0, lastX = NaN, lastY = NaN;
for (const type of ["pointermove", "pointerdown", "focusin"] as const) {
  window.addEventListener(type, (e) => {
    if (e instanceof PointerEvent) mouse = e.pointerType === "mouse";
    // la souris qui regarde (bouton enfoncé) ne réveille pas les commandes
    if (e instanceof PointerEvent && type === "pointermove") {
      const still = Math.hypot(e.clientX - lastX, e.clientY - lastY) < 2; // faux au tout premier geste
      [lastX, lastY] = [e.clientX, e.clientY];
      if (e.buttons || still) return;
    }
    if (e.timeStamp - lastWake > 200) { lastWake = e.timeStamp; wake(); }
  }, { passive: true });
}

// ─── Casque VR ───
/** L'invite tient lieu de sous-titre jusqu'au premier usage du carnet. */
let vrHint = false;
function vrBoard(): VrBoard {
  const s = strings(), p = player.now, all = stops.filter((o) => o.n), touring = !!tour?.isActive;
  return {
    kicker: player.visible ? p.kicker : s.vr.board,
    title: player.visible ? p.title : p.title || currentSite.name[getLang()],
    caption: p.caption || (vrHint ? s.vr.hint : ""),
    rows: [
      player.visible
        ? [...(touring ? [["prev", s.vr.prev] as [string, string]] : []), ["toggle", p.playing ? s.player.pause : s.player.play], ...(touring ? [["next", s.vr.next] as [string, string]] : []), ["stop", s.vr.stop]]
        : [["start", s.tour.start]],
      all.map((o, i): [string, string, boolean] => [`go${i}`, String(o.n), i === p.index]),
      (["rise", "noon", "set", "night"] as const).map((k): [string, string] => [k, s.time[k]]),
      [["close", s.vr.close], ["exit", s.vr.exit]],
    ],
  };
}
function onVrAct(id: string) {
  vrHint = false;
  if (id === "start") startTour();
  else if (id === "prev") tour?.prev();
  else if (id === "next") tour?.next();
  else if (id === "toggle") narrator.toggle();
  else if (id === "stop") stopNarration();
  else if (id.startsWith("go")) { const i = Number(id.slice(2)); if (tour?.isActive) tour.jump(i); else startTour(i); }
  else timebarEl.querySelector<HTMLElement>(`[data-t="${id}"]`)?.click();
}
const vrBtn = $("vr-btn");
/** Le bouton suit la présence du casque ; sans casque, le menu dit comment faire. */
async function findHeadset() {
  const ready = viewer.immersive && (await Viewer.vrReady());
  vrBtn.hidden = !ready;
  $("vr-note").hidden = ready;
}
void findHeadset();
navigator.xr?.addEventListener("devicechange", () => void findHeadset());
vrBtn.addEventListener("click", () => {
  closePanels();
  sheet.close();
  viewer.enterVr().catch((err) => { console.warn(err); showToast(strings().vr.failed); });
});

// ─── Son et plein écran ───
const soundBtn = $("sound-btn"), fullBtn = $("full-btn");
soundBtn.setAttribute("aria-pressed", String(ambience.enabled));
soundBtn.addEventListener("click", () => soundBtn.setAttribute("aria-pressed", String(ambience.toggle())));
for (const type of ["pointerup", "keydown"]) window.addEventListener(type, () => ambience.unlock(), { passive: true });
window.setInterval(() => ambience.update({ ...viewer.surroundings, voice: narrator.isActive }), 250);
fullBtn.hidden = !document.fullscreenEnabled;
fullBtn.addEventListener("click", () => {
  if (document.fullscreenElement) void document.exitFullscreen();
  else document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => (fullBtn.hidden = true));
});
modeBtns.forEach((b) =>
  b.addEventListener("click", () => {
    const mode = b.dataset.mode as Mode;
    viewer.setMode(mode);
    setModeUI(mode);
    openView(false);
    scheduleUrlSync();
  })
);

/** Écran compact : les trois hauteurs de vue se cachent derrière un bouton. */
function openView(on: boolean) {
  modebar.classList.toggle("open", on);
  viewBtn.setAttribute("aria-expanded", String(on));
}
viewBtn.addEventListener("click", () => { closePanels(); hideHint(); openView(!modebar.classList.contains("open")); });
stickBtn.hidden = finePointer;
stickBtn.setAttribute("aria-pressed", String(stick));
stickBtn.addEventListener("click", () => {
  stick = !stick;
  localStorage.setItem("aflai-stick", stick ? "1" : "0");
  stickBtn.setAttribute("aria-pressed", String(stick));
  walkStick.hidden = viewer.getMode() !== "walk" || !stick;
});
// sur un écran compact, le son et la VR passent dans le menu
const compact = window.matchMedia("(max-width: 899px), (max-height: 480px)");
function arrange() {
  if (compact.matches) $("site-note").after(vrBtn, soundBtn);
  else { $("top-actions").prepend(vrBtn); $("top-actions").append(soundBtn); }
}
arrange();
compact.addEventListener("change", arrange);

// ─── Narration (§7.4) & visite guidée ───
// Un seul lecteur, non modal : il survit au changement de fiche et à la
// marche. La visite guidée enchaîne cadrages et narrations de fiches.
let tour: Tour | null = null;
let currentPoi: Poi | null = null;

const narrator = new Narrator();
const player = new Player(appEl, {
  onToggle: () => narrator.toggle(),
  onPrev: () => tour?.prev(),
  onNext: () => tour?.next(),
  onClose: () => stopNarration(),
  onStart: () => startTour(),
  onStop: (i) => visit(stops[i]),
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
  seePlace(poi.id);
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

// ─── Lieux : le fil, le plan et les marqueurs mènent aux mêmes ───
let stops: Stop[] = [];
const atlas = $<HTMLDialogElement>("atlas"), atlasList = $("atlas-list");
const plan = new Plan($("mini").querySelector("canvas")!, atlas.querySelector("canvas")!, (stop, at) => {
  atlas.close();
  if (stop) visit(stop);
  else { tour?.stop(); hideHint(); viewer.goTo(at); }
});
const poiOf = (o: Stop) => currentSite.pois.find((p) => p.id === o.poi)!;

function openSheet(poi: Poi) {
  seePlace(poi.id);
  sheet.openPoi(poi, getLang(), strings());
}

/** Aller voir un lieu, puis lire sa fiche ; en visite, y reprendre le récit. */
function visit(o: Stop) {
  hideHint();
  sheet.close();
  if (tour?.isActive) {
    if (o.n) return tour.jump(o.n - 1);
    tour.stop();
  }
  if (narrator.isActive) stopNarration();
  const poi = poiOf(o), st = TOURS[currentSite.id]?.stations[o.n - 1];
  if (st?.walk) return viewer.goTo([o.x, o.z], st.walk.look, () => openSheet(poi));
  if (st?.view) viewer.flyToLocal(st.view);
  openSheet(poi);
}

function seePlace(id: string) {
  plan.focus = id;
  plan.seen.add(id);
  updatePlace(true);
}

function updatePlan() {
  if (!appEl.classList.contains("ready")) return;
  plan.update(viewer.pose, atlas.open);
  updatePlace();
}

/** Au repos, le fil dit où l'on est : le lieu à moins de 12 m, sinon le bilan. */
let lastHere = -2;
function updatePlace(force = false) {
  const p = viewer.pose, s = strings().nav, all = stops.filter((o) => o.n);
  let here = -1, best = 12;
  if (p.foot) all.forEach((o, i) => { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < best) { best = d; here = i; } });
  if (here === lastHere && !force) return;
  lastHere = here;
  const seen = all.map((o) => plan.seen.has(o.poi)), count = s.seen(seen.filter(Boolean).length, all.length);
  if (here < 0) player.setPlace(seen, here, count, "");
  else player.setPlace(seen, here, s.here, poiOf(all[here]).title[getLang()]);
}

function renderAtlasList() {
  atlasList.replaceChildren(...stops.map((o) => {
    const b = document.createElement("button"), n = document.createElement("b");
    b.type = "button";
    n.textContent = o.n ? String(o.n) : "•";
    b.append(n, poiOf(o).title[getLang()]);
    b.addEventListener("click", () => { atlas.close(); visit(o); });
    for (const type of ["pointerenter", "focus"]) b.addEventListener(type, () => (plan.focus = o.poi));
    return b;
  }));
}

$("mini").addEventListener("click", () => { closePanels(); atlas.showModal(); });
$("atlas-close").addEventListener("click", () => atlas.close());
atlas.addEventListener("click", (e) => { if (e.target === atlas) atlas.close(); });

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
      onStation: (id) => seePlace(id),
      onFinish: () => showToast(strings().tour.end),
    });
  }
  const { stations } = def ?? { stations: [] };
  const end = (id: string): [number, number] => {
    const path = stations.find((st) => st.poi === id)?.walk?.path, a = site.pois.find((p) => p.id === id)!.anchor;
    return path ? path[path.length - 1] : [a[0], a[2]];
  };
  // les étapes d'abord, dans l'ordre du parcours, puis les autres lieux
  const ids = [...stations.map((st) => st.poi), ...site.pois.map((p) => p.id).filter((id) => !stations.some((st) => st.poi === id))];
  stops = ids.map((poi, i) => { const [x, z] = end(poi); return { poi, n: i < stations.length ? i + 1 : 0, x, z }; });
  plan.seen.clear();
  plan.focus = "";
  plan.setSite(viewer.plan, stops);
}

// Accès de mise au point (dev uniquement, retiré du build de production) :
// permet de cadrer les stations sans relancer la page à chaque essai.
if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__aflai = { viewer, narrator, player, get tour() { return tour; } };
}

makeTour(currentSite);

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
  tb.setLabels(s.time);
  $("site-chip").title = s.nav.menu;
  $("site-note").textContent = s.sites.soon;
  $("fidelity-note").textContent = s.fidelity;
  $("share-btn").textContent = s.share.button;
  fullBtn.textContent = s.scene.full;
  vrBtn.querySelector("span")!.textContent = vrBtn.title = s.vr.enter;
  $("vr-note").textContent = s.vr.how;
  modebar.setAttribute("aria-label", s.nav.height);
  for (const [id, label] of [["mini", s.nav.plan], ["atlas-close", s.nav.close], ["sheet-close", s.nav.close], ["view-btn", s.nav.height]]) { $(id).title = label; $(id).setAttribute("aria-label", label); }
  atlas.querySelector("h2")!.textContent = s.nav.where;
  atlas.querySelector("p")!.textContent = s.nav.planHint;
  player.setStops(stops.filter((o) => o.n).map((o) => poiOf(o).title[getLang()]), s.tour.start);
  renderAtlasList();
  updatePlace(true);
  stickBtn.textContent = s.scene.stick;
  soundBtn.querySelector("span")!.textContent = soundBtn.title = s.scene.sound;
  soundBtn.setAttribute("aria-label", s.scene.sound);
  markerEls.forEach((el, id) => { el.dataset.title = currentSite.pois.find((p) => p.id === id)?.title[getLang()] ?? ""; });
  modeBtns.forEach((b) => {
    b.textContent = s.modes[b.dataset.mode as Mode];
  });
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

// ─── Panneaux du haut : le menu (monuments, réglages) et l'heure ───
const panels: [HTMLElement, HTMLElement][] = [[$("site-chip"), siteMenu], [$("time-btn"), timebarEl]];
function closePanels(except?: HTMLElement) {
  for (const [btn, panel] of panels) if (panel !== except) { panel.hidden = true; btn.setAttribute("aria-expanded", "false"); }
}
for (const [btn, panel] of panels) {
  btn.addEventListener("click", () => {
    closePanels(panel);
    if (panel === siteMenu) renderSiteList();
    panel.hidden = !panel.hidden;
    btn.setAttribute("aria-expanded", String(!panel.hidden));
  });
}
// fermer au tap ailleurs
document.addEventListener("pointerdown", (e) => {
  if (!panels.some((pair) => pair.some((el) => el.contains(e.target as Node)))) closePanels();
  if (![viewBtn, modebar].some((el) => el.contains(e.target as Node))) openView(false);
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { closePanels(); openView(false); sheet.close(); }
  else if (e.key.toLowerCase() === "m" && !e.ctrlKey && !e.metaKey && !e.altKey) atlas.open ? atlas.close() : $("mini").click();
});

/** Choisir un site reconstruit la scène, le rail solaire, le plan et l'URL. */
function renderSiteList() {
  $("site-list").replaceChildren(...SITES.map((site) => {
    const b = document.createElement("button"), current = site.id === currentSite.id;
    b.type = "button";
    b.className = "site-item" + (current ? " current" : "");
    b.textContent = site.name[getLang()];
    b.setAttribute("aria-current", String(current));
    b.addEventListener("click", () => { closePanels(); switchSite(site); });
    return b;
  }));
}

/** Marqueurs de POI pour un site — reconstruits à chaque bascule. */
function renderMarkers(site: SiteData) {
  markerEls.forEach((el) => el.remove());
  markerEls.clear();
  site.pois.forEach((poi, i) => {
    const b = document.createElement("button");
    b.className = "poi-marker";
    const n = (TOURS[site.id]?.stations.findIndex((st) => st.poi === poi.id) ?? i) + 1;
    b.textContent = n ? String(n) : "•"; // le numéro de l'étape, comme sur le fil et le plan
    b.setAttribute("aria-label", poi.title[getLang()]);
    b.style.opacity = "0";
    b.addEventListener("click", () => {
      hideHint();
      // à pied, on va voir la chose avant de lire la fiche
      if (viewer.immersive && viewer.getMode() === "walk") visit(stops.find((o) => o.poi === poi.id)!);
      else openSheet(poi);
    });
    markersEl.appendChild(b);
    b.dataset.title = poi.title[getLang()];
    markerEls.set(poi.id, b);
  });
}

/** Modèle introuvable (réseau coupé…) : le reste du site marche, on le dit. */
function modelError(err: unknown) {
  console.error(err);
  showToast(strings().errors.model);
}

function switchSite(site: SiteData) {
  if (site.id === currentSite.id) return;
  tour?.stop();
  narrator.stop();
  player.hide();
  currentPoi = null;
  currentSite = site;
  viewer.setSite(site);
  viewer.ready.catch(modelError);
  tb.setSite(site.lat, site.lon, site.tzOffset);
  renderMarkers(site);
  makeTour(site);
  applyStrings();
  markMode(viewer.getMode());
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
  if (!loading.classList.contains("done")) return;
  hint.textContent = text;
  hint.hidden = false;
  clearTimeout(hintTimer);
  hintTimer = window.setTimeout(hideHint, 7000);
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
  // sans la feuille de style (coupure, voir index.html), l'écran serait illisible
  if (performance.now() - t0 < MIN_LOAD_MS || getComputedStyle(loading).position === "static") {
    requestAnimationFrame(reveal);
    return;
  }
  clearInterval(ringAnim);
  ringFg.style.strokeDashoffset = "0";
  clearInterval(phraseTimer);
  loading.classList.add("done");
  topbar.hidden = false;
  modebar.hidden = false;
  $("mini").hidden = viewBtn.hidden = false;
  appEl.classList.add("ready");
  titlecard.hidden = false;
  titlecard.classList.add("show");
  viewer.begin();
  if (viewer.immersive) markMode("walk");
  else showHint(strings().hint.orbit);
  setTimeout(() => titlecard.classList.remove("show"), reducedMotion ? 2500 : 6200);
  setTimeout(() => (loading.style.display = "none"), 1200);
}
viewer.ready
  .catch(modelError)
  .finally(() => requestAnimationFrame(reveal));
