import type { NarrationState } from "../narration";

export interface PlayerLabels {
  kicker: string;
  title: string;
  play: string;
  pause: string;
  prev: string;
  next: string;
  close: string;
}

export interface PlayerOptions {
  prev: boolean;
  next: boolean;
  /** Étape du parcours ; absent pour une fiche écoutée seule. */
  index?: number;
}

export interface PlayerCallbacks {
  onToggle: () => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onStart: () => void;
  /** Une étape choisie sur le fil. */
  onStop: (index: number) => void;
}

const icon = (d: string) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>`;
const ICONS = {
  prev: icon("M18 5v14l-9-7zM6 5h2.4v14H6z"),
  next: icon("M6 5v14l9-7zM15.6 5H18v14h-2.4z"),
  play: icon("M8 5.2v13.6L19 12z"),
  pause: icon("M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"),
  close: icon("M6.4 5L12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4 6.4 19 5 17.6 10.6 12 5 6.4z"),
};

/**
 * Le fil du parcours (§7.4) : une couture au bas de l'écran, une perle par
 * étape. Au repos il dit où l'on est et lance la visite ; pendant la
 * narration il porte les commandes, l'avancée et le sous-titre. Non modal :
 * on continue à marcher et à regarder pendant l'écoute.
 */
export class Player {
  readonly el: HTMLElement;
  private caption: HTMLElement;
  private kicker: HTMLElement;
  private title: HTMLElement;
  private thread: HTMLElement;
  private fill: HTMLElement;
  private startBtn: HTMLButtonElement;
  private btn: Record<"prev" | "toggle" | "next" | "close", HTMLButtonElement>;
  private playing = false;
  private on = false;
  private index = -1;
  private rest = ["", ""];
  private labels: PlayerLabels | null = null;

  constructor(parent: HTMLElement, private cb: PlayerCallbacks) {
    const root = document.createElement("section");
    root.id = "player";
    root.innerHTML = `
      <p class="pl-caption" aria-live="polite"></p>
      <button type="button" id="tour-btn">${ICONS.play}<span></span></button>
      <div class="pl-ctl">
        ${(["prev", "toggle", "next"] as const).map((k) => `<button type="button" data-pl="${k}">${ICONS[k === "toggle" ? "play" : k]}</button>`).join("")}
      </div>
      <div class="pl-main"><span class="pl-kicker"></span><span class="pl-title"></span><i class="pl-track"><i></i></i></div>
      <ol class="pl-thread"></ol>
      <button type="button" data-pl="close">${ICONS.close}</button>`;
    parent.appendChild(root);
    const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
    this.el = root;
    this.caption = q(".pl-caption");
    this.kicker = q(".pl-kicker");
    this.title = q(".pl-title");
    this.thread = q(".pl-thread");
    this.fill = q(".pl-track i");
    this.startBtn = q("#tour-btn");
    const b = (k: string) => q<HTMLButtonElement>(`[data-pl="${k}"]`);
    this.btn = { prev: b("prev"), toggle: b("toggle"), next: b("next"), close: b("close") };
    this.startBtn.addEventListener("click", () => this.cb.onStart());
    this.btn.toggle.addEventListener("click", () => this.cb.onToggle());
    this.btn.prev.addEventListener("click", () => this.cb.onPrev());
    this.btn.next.addEventListener("click", () => this.cb.onNext());
    this.btn.close.addEventListener("click", () => this.cb.onClose());
  }

  get visible() { return this.on; }
  /** Ce qui est affiché, pour le carnet du casque. */
  get now() {
    const text = (el: HTMLElement) => el.textContent ?? "";
    return { kicker: text(this.kicker), title: text(this.title), caption: text(this.caption), playing: this.playing, index: this.index };
  }

  /** Les étapes du site ; aucune : le fil disparaît, le reste demeure. */
  setStops(titles: string[], start: string) {
    this.startBtn.hidden = !titles.length;
    this.startBtn.querySelector("span")!.textContent = start;
    this.thread.style.setProperty("--n", String(titles.length));
    this.thread.replaceChildren(...titles.map((t, i) => {
      const li = document.createElement("li"), b = document.createElement("button"), n = document.createElement("b"), s = document.createElement("span");
      b.type = "button";
      n.textContent = String(i + 1);
      s.textContent = b.title = t;
      b.append(n, s);
      b.addEventListener("click", () => this.cb.onStop(i));
      li.append(b);
      return li;
    }));
    this.mark();
  }

  /** Étapes déjà vues, lieu où l'on se trouve (−1 : aucun), texte au repos. */
  setPlace(seen: boolean[], here: number, kicker: string, title: string) {
    this.rest = [kicker, title];
    [...this.thread.children].forEach((li, i) => {
      li.classList.toggle("seen", !!seen[i]);
      li.classList.toggle("here", i === here);
    });
    if (!this.on) [this.kicker.textContent, this.title.textContent] = this.rest;
  }

  private mark() {
    [...this.thread.children].forEach((li, i) => {
      li.classList.toggle("now", i === this.index);
      li.firstElementChild!.toggleAttribute("aria-current", i === this.index);
    });
  }

  show(labels: PlayerLabels, opts: PlayerOptions) {
    this.labels = labels;
    this.on = true;
    this.index = opts.index ?? -1;
    this.kicker.textContent = labels.kicker;
    this.title.textContent = labels.title;
    this.btn.prev.hidden = !opts.prev;
    this.btn.next.hidden = !opts.next;
    for (const k of ["prev", "next", "close"] as const) { this.btn[k].setAttribute("aria-label", labels[k]); this.btn[k].title = labels[k]; }
    this.btn.toggle.setAttribute("aria-label", this.playing ? labels.pause : labels.play);
    this.el.classList.add("show");
    this.el.parentElement?.classList.add("listening");
    this.setProgress(0);
    this.mark();
  }

  hide() {
    this.on = false;
    this.index = -1;
    this.el.classList.remove("show");
    this.el.parentElement?.classList.remove("listening");
    this.setCaption("");
    this.setProgress(0);
    this.mark();
    [this.kicker.textContent, this.title.textContent] = this.rest;
  }

  setState(s: NarrationState) {
    this.playing = s === "playing";
    this.btn.toggle.innerHTML = this.playing ? ICONS.pause : ICONS.play;
    this.btn.toggle.setAttribute("aria-label", (this.playing ? this.labels?.pause : this.labels?.play) ?? "");
  }

  setProgress(ratio: number) {
    const r = Math.max(0, Math.min(1, ratio)), n = this.thread.children.length;
    this.fill.style.width = `${(r * 100).toFixed(1)}%`;
    this.thread.style.setProperty("--p", String(this.index < 0 || n < 2 ? 0 : Math.min(1, (this.index + r) / (n - 1))));
  }

  setCaption(text: string) {
    if (this.caption.textContent === text) return;
    this.caption.textContent = text;
    this.el.classList.toggle("has-caption", !!text);
  }
}
