import type { Poi } from "../content/types";
import type { UIStrings } from "../i18n/fr";
import type { Lang } from "../i18n";

/**
 * Feuille coulissante des points d'intérêt (§8.3) : poignée, trois
 * hauteurs (aperçu, demi, quasi plein écran), texte court ≤ 80 mots,
 * texte long dépliable, photo, audio, source.
 */
const LEVELS = [0.26, 0.58, 0.85]; // fractions de la hauteur d'écran

export class Sheet {
  private level = 1;
  private open = false;
  private current: Poi | null = null;
  private lang: Lang = "fr";
  private strings: UIStrings | null = null;
  private dragStartY = 0;
  private dragStartH = 0;

  constructor(private el: HTMLElement, private body: HTMLElement, handle: HTMLElement) {
    handle.addEventListener("pointerdown", (e) => {
      handle.setPointerCapture(e.pointerId);
      this.dragStartY = e.clientY;
      this.dragStartH = this.el.clientHeight;
    });
    handle.addEventListener("pointermove", (e) => {
      if (!(e.buttons & 1)) return;
      const dy = this.dragStartY - e.clientY;
      this.el.style.height = `${Math.max(90, this.dragStartH + dy)}px`;
    });
    handle.addEventListener("pointerup", (e) => {
      const dy = this.dragStartY - e.clientY;
      handle.releasePointerCapture(e.pointerId);
      if (dy < -90 && this.level === 0) this.close();
      else this.snap(this.level + (dy > 30 ? 1 : dy < -30 ? -1 : 0));
    });
    handle.addEventListener("dblclick", () => this.snap(this.level === 2 ? 1 : 2));
  }

  openPoi(poi: Poi, lang: Lang, strings: UIStrings) {
    this.current = poi;
    this.lang = lang;
    this.strings = strings;
    this.el.hidden = false;
    this.snap(1);
    requestAnimationFrame(() => this.el.classList.add("open"));
    this.render();
  }

  close() {
    this.open = false;
    this.el.classList.remove("open");
    this.current = null;
    setTimeout(() => { if (!this.open) this.el.hidden = true; }, 400);
  }

  isOpen() { return this.open; }

  rerender(lang: Lang, strings: UIStrings) {
    if (this.current) {
      this.lang = lang;
      this.strings = strings;
      this.render();
    }
  }

  private snap(level: number) {
    this.level = Math.max(0, Math.min(LEVELS.length - 1, level));
    this.open = true;
    this.el.style.height = `${Math.round(LEVELS[this.level] * window.innerHeight)}px`;
  }

  private render() {
    const poi = this.current!;
    const s = this.strings!;
    const lang = this.lang;
    const badges = poi.kinds
      .map((k) => `<span class="kind-badge ${k}">${s.badges[k]}</span>`)
      .join("");
    const audio = `<button class="poi-audio" data-audio><span class="play-ico">▶</span>${s.sheet.audio}</button>`;
    this.body.innerHTML = `
      <h2>${poi.title[lang]}</h2>
      <div class="poi-kinds">${badges}</div>
      ${poi.image ? `<img class="poi-photo" src="${poi.image}" alt="" loading="lazy" />` : ""}
      <p class="poi-short">${poi.short[lang]}</p>
      ${poi.long ? `
        <div class="bogolan-sep"></div>
        <p class="poi-long">${poi.long[lang]}</p>
        <button class="sheet-more" data-more>${s.sheet.more}</button>` : ""}
      ${audio}
      <div class="poi-source">${poi.source[lang]}</div>`;
    const moreBtn = this.body.querySelector<HTMLButtonElement>("[data-more]");
    if (moreBtn) {
      moreBtn.addEventListener("click", () => {
        const long = this.body.querySelector(".poi-long")!;
        const show = !long.classList.contains("show");
        long.classList.toggle("show", show);
        moreBtn.textContent = show ? s.sheet.less : s.sheet.more;
      });
    }
    const audioBtn = this.body.querySelector<HTMLButtonElement>("[data-audio]");
    audioBtn?.addEventListener("click", () => this.onListen?.(poi));
  }

  /** Branché par l'app : démarre la narration d'une fiche (lecteur partagé). */
  onListen?: (poi: Poi) => void;
}
