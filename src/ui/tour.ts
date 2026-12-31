import type { SiteData } from "../content/types";
import type { TourDef } from "../content/tours";
import type { Viewer } from "../scene/viewer";
import type { Lang, NarrationState, Narrator } from "../narration";
import type { Player } from "./player";
import type { UIStrings } from "../i18n/fr";

export interface TourHooks {
  getSite: () => SiteData;
  getLang: () => Lang;
  getStrings: () => UIStrings;
  /** Entrée en mode visite : on masque marqueurs, dock et feuille. */
  onEnter: () => void;
  /** Sortie : on rend l'interface libre. */
  onExit: () => void;
  /** Une station commence. */
  onStation: (poi: string) => void;
  /** Dernière station terminée. */
  onFinish: () => void;
}

/**
 * Conducteur de visite guidée : enchaîne les stations (cadrage caméra +
 * narration de la fiche), avec suivant / précédent / pause / reprise.
 * Le texte lu est celui de la fiche POI — même source, aucune invention.
 */
export class Tour {
  private active = false;
  private index = 0;
  private holdTimer = 0;

  constructor(
    private def: TourDef,
    private viewer: Viewer,
    private narrator: Narrator,
    private player: Player,
    private hooks: TourHooks
  ) {}

  get isActive() {
    return this.active;
  }

  get stationCount() {
    return this.def.stations.length;
  }

  start(index = 0) {
    if (this.active || !this.def.stations.length) return;
    this.active = true;
    this.hooks.onEnter();
    this.go(Math.max(0, Math.min(this.def.stations.length - 1, index)));
  }

  stop() {
    if (!this.active) return;
    this.active = false;
    clearTimeout(this.holdTimer);
    this.narrator.stop();
    this.player.hide();
    this.hooks.onExit();
  }

  next() {
    if (!this.active) return;
    clearTimeout(this.holdTimer);
    if (this.index >= this.def.stations.length - 1) this.end();
    else this.go(this.index + 1);
  }

  prev() {
    if (!this.active) return;
    clearTimeout(this.holdTimer);
    this.go(Math.max(0, this.index - 1));
  }

  /** Étape choisie sur le fil ou le plan. */
  jump(i: number) {
    if (!this.active) return;
    clearTimeout(this.holdTimer);
    this.go(i);
  }

  toggle() {
    if (this.active) this.narrator.toggle();
  }

  /** Changement de langue pendant la visite : on rejoue la station. */
  reload() {
    if (this.active) this.go(this.index);
  }

  /** À brancher sur Narrator.onstate. */
  onNarrationState(s: NarrationState) {
    if (!this.active) return;
    this.player.setState(s);
    if (s !== "ended") return;
    const hold = this.def.stations[this.index]?.hold ?? 1.3;
    clearTimeout(this.holdTimer);
    this.holdTimer = window.setTimeout(() => {
      if (this.active) this.next();
    }, hold * 1000);
  }

  private go(i: number) {
    const site = this.hooks.getSite();
    const station = this.def.stations[i];
    const poi = site.pois.find((p) => p.id === station.poi);
    if (!poi) {
      // défaut de saisie dans TOURS : on ne lit pas une fiche inexistante
      if (import.meta.env.DEV) console.warn(`visite ${this.def.id} : fiche « ${station.poi} » inconnue`);
      this.end();
      return;
    }
    this.index = i;
    this.hooks.onStation(poi.id);
    const lang = this.hooks.getLang();
    const s = this.hooks.getStrings();
    const total = this.def.stations.length;

    if (station.walk) this.viewer.walkAlong(station.walk.path, station.walk.look);
    else if (station.view) this.viewer.flyToLocal(station.view);
    this.player.show(
      {
        kicker: `${s.tour.kicker} · ${i + 1}/${total}`,
        title: poi.title[lang],
        play: s.player.play,
        pause: s.player.pause,
        prev: s.player.prev,
        next: s.player.next,
        close: s.player.close,
      },
      { prev: i > 0, next: i < total - 1, index: i }
    );
    this.player.setCaption("");
    this.narrator.play({
      text: poi.narration?.script?.[lang] ?? poi.short[lang],
      lang,
      audio: poi.narration?.src?.[lang],
      vtt: poi.narration?.vtt?.[lang],
    });
  }

  private end() {
    this.hooks.onFinish();
    this.stop();
  }
}
