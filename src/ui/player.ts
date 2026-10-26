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
}

export interface PlayerCallbacks {
  onToggle: () => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

const ICONS = {
  prev: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 5v14M6 12l9-7v14z" fill="currentColor" stroke="none"/></svg>',
  next: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 5v14M18 12L9 5v14z" fill="currentColor" stroke="none"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5.2v13.6L19 12z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M7.5 5h3.2v14H7.5zM13.3 5h3.2v14h-3.2z" fill="currentColor"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

/**
 * Mini-lecteur non modal (§7.4) : il reste visible au-dessus de la scène,
 * on peut continuer à tourner/avancer pendant l'écoute. Il porte le
 * sous-titre courant (transcription = texte de la fiche).
 */
export class Player {
  readonly el: HTMLElement;
  private caption: HTMLElement;
  private kicker: HTMLElement;
  private title: HTMLElement;
  private fill: HTMLElement;
  private track: HTMLElement;
  private playBtn: HTMLButtonElement;
  private prevBtn: HTMLButtonElement;
  private nextBtn: HTMLButtonElement;
  private playing = false;
  private labels: PlayerLabels | null = null;

  constructor(parent: HTMLElement, private cb: PlayerCallbacks) {
    const root = document.createElement("section");
    root.id = "player";
    root.hidden = true;
    root.setAttribute("role", "region");
    root.setAttribute("aria-live", "polite");
    root.innerHTML = `
      <p class="pl-caption" aria-live="polite"></p>
      <div class="pl-row">
        <button type="button" class="pl-btn" data-pl="prev" aria-label="">${ICONS.prev}</button>
        <button type="button" class="pl-btn pl-play" data-pl="toggle" aria-label="">${ICONS.play}</button>
        <button type="button" class="pl-btn" data-pl="next" aria-label="">${ICONS.next}</button>
        <div class="pl-main">
          <span class="pl-kicker"></span>
          <span class="pl-title"></span>
          <div class="pl-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
            <span class="pl-fill"></span>
          </div>
        </div>
        <button type="button" class="pl-btn pl-close" data-pl="close" aria-label="">${ICONS.close}</button>
      </div>`;
    parent.appendChild(root);
    this.el = root;
    this.caption = root.querySelector(".pl-caption")!;
    this.kicker = root.querySelector(".pl-kicker")!;
    this.title = root.querySelector(".pl-title")!;
    this.fill = root.querySelector(".pl-fill")!;
    this.track = root.querySelector(".pl-track")!;
    this.playBtn = root.querySelector('[data-pl="toggle"]')!;
    this.prevBtn = root.querySelector('[data-pl="prev"]')!;
    this.nextBtn = root.querySelector('[data-pl="next"]')!;

    this.playBtn.addEventListener("click", () => this.cb.onToggle());
    this.prevBtn.addEventListener("click", () => this.cb.onPrev());
    this.nextBtn.addEventListener("click", () => this.cb.onNext());
    root.querySelector('[data-pl="close"]')!.addEventListener("click", () => this.cb.onClose());
    this.track.addEventListener("pointerdown", (e) => {
      // pas de balayage : la barre est un simple indicateur de progression
      e.preventDefault();
    });
  }

  get visible() {
    return !this.el.hidden;
  }

  show(labels: PlayerLabels, opts: PlayerOptions) {
    this.labels = labels;
    this.kicker.textContent = labels.kicker;
    this.title.textContent = labels.title;
    this.prevBtn.hidden = !opts.prev;
    this.nextBtn.hidden = !opts.next;
    this.prevBtn.setAttribute("aria-label", labels.prev);
    this.nextBtn.setAttribute("aria-label", labels.next);
    this.playBtn.setAttribute("aria-label", this.playing ? labels.pause : labels.play);
    this.el.querySelector<HTMLButtonElement>('[data-pl="close"]')!.setAttribute("aria-label", labels.close);
    this.el.hidden = false;
    this.el.classList.add("show");
    this.el.parentElement?.classList.add("listening");
  }

  hide() {
    this.el.classList.remove("show");
    this.el.hidden = true;
    this.caption.textContent = "";
    this.el.parentElement?.classList.remove("listening");
    this.setProgress(0);
  }

  setState(s: NarrationState) {
    this.playing = s === "playing";
    this.el.classList.toggle("playing", this.playing);
    this.playBtn.innerHTML = this.playing ? ICONS.pause : ICONS.play;
    this.playBtn.setAttribute(
      "aria-label",
      this.playing ? this.labels?.pause ?? "" : this.labels?.play ?? ""
    );
  }

  setProgress(ratio: number) {
    const r = Math.max(0, Math.min(1, ratio));
    this.fill.style.width = `${(r * 100).toFixed(1)}%`;
    this.track.setAttribute("aria-valuenow", String(Math.round(r * 100)));
  }

  setCaption(text: string) {
    if (this.caption.textContent === text) return;
    this.caption.textContent = text;
    this.el.classList.toggle("has-caption", !!text);
  }
}
