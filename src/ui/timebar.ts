import SunCalc from "suncalc";

/**
 * Barre du temps (§8.3, redesign) : au lieu de l'ancien demi-arc, une barre
 * horizontale dont le dégradé *est* la journée — indigo de nuit, or de
 * l'aube, ocre du crépuscule — avec les heures réelles de lever et coucher
 * du soleil (SunCalc) du site courant marquées sur le rail. Le curseur passe
 * du soleil (halo chaud) à la lune selon l'altitude réelle à l'heure choisie.
 *
 * Multi-sites : `setSite(lat, lon, tz)` recalcule lever/coucher et reconstruit
 * le rail (les positions géographiques diffèrent d'un site à l'autre).
 */
export interface TimeBarOpts {
  min: number;
  max: number;
  lat: number;
  lon: number;
  tzOffset: number;
  onChange: (hours: number) => void;
  onNow: () => void;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const SUN_SVG = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
  <circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none"/>
  <path d="M12 2.6v2.4M12 19v2.4M2.6 12h2.4M19 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M18.7 5.3L17 7M7 17l-1.7 1.7"/>
</svg>`;
const MOON_SVG = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
  <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/>
</svg>`;

export class TimeBar {
  private h = 9;
  private track!: HTMLElement;
  private knob!: HTMLElement;
  private clock!: HTMLElement;
  private nowBtn!: HTMLElement;
  private sunriseH = 6;
  private sunsetH = 18;

  constructor(
    private root: HTMLElement,
    private opts: TimeBarOpts
  ) {
    this.render();
    this.bind();
    this.setTime(9);
  }

  /** Recalcule le rail pour un nouveau site (lever/coucher réels sur place). */
  setSite(lat: number, lon: number, tzOffset: number) {
    this.opts = { ...this.opts, lat, lon, tzOffset };
    this.render();
    this.bind();
    this.setTime(this.h);
  }

  /** Le lever/coucher du soleil sur place, recalculés depuis SunCalc. */
  private refreshSun() {
    const { min, max, lat, lon, tzOffset } = this.opts;
    const ref = new Date(Date.UTC(2026, 9, 11));
    const t = SunCalc.getTimes(ref, lat, lon);
    const toH = (d: Date) => d.getUTCHours() + d.getUTCMinutes() / 60 + tzOffset;
    this.sunriseH = clamp(toH(t.sunrise), min, max);
    this.sunsetH = clamp(toH(t.sunset), min, max);
  }

  /** Construit le DOM du rail — ré-appelé à chaque changement de site. */
  private render() {
    const { min, max } = this.opts;
    this.refreshSun();
    const pct = (h: number) => ((clamp(h, min, max) - min) / (max - min)) * 100;
    const stops = [
      `#171d38 0%`, `#232c4e ${pct(min + 0.4).toFixed(1)}%`,
      `#4a3a5e ${pct(this.sunriseH - 0.8).toFixed(1)}%`,
      `#b4552e ${pct(this.sunriseH - 0.15).toFixed(1)}%`,
      `#e8b96a ${pct(this.sunriseH + 0.7).toFixed(1)}%`,
      `#f3dda6 ${pct((this.sunriseH + this.sunsetH) / 2).toFixed(1)}%`,
      `#e2a35f ${pct(this.sunsetH - 0.9).toFixed(1)}%`,
      `#a44f2b ${pct(this.sunsetH + 0.15).toFixed(1)}%`,
      `#3a3554 ${pct(this.sunsetH + 1.1).toFixed(1)}%`,
      `#1b2140 100%`,
    ].join(", ");

    const hourTicks = [];
    for (let hr = Math.ceil(min); hr <= Math.floor(max); hr += 3) {
      if (hr === 24) continue;
      hourTicks.push(`<i class="tb-tick" style="left:${pct(hr)}%"><b>${hr}</b></i>`);
    }

    this.root.classList.add("tb");
    this.root.classList.add("tb");
    this.root.innerHTML = `
      <div class="tb-head">
        <span class="tb-clock" id="time-label">—</span>
        <button id="time-now" class="tb-now" type="button"></button>
      </div>
      <div class="tb-track" role="slider" aria-label="Heure de la journée"
           aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="9" tabindex="0">
        <div class="tb-rail" style="background:linear-gradient(90deg,${stops})"></div>
        <i class="tb-event tb-rise" style="left:${pct(this.sunriseH)}%"><b>${this.fmt(this.sunriseH)}</b></i>
        <i class="tb-event tb-set" style="left:${pct(this.sunsetH)}%"><b>${this.fmt(this.sunsetH)}</b></i>
        ${hourTicks.join("")}
        <div class="tb-knob">${SUN_SVG}${MOON_SVG}</div>
      </div>`;

    this.track = this.root.querySelector(".tb-track")!;
    this.knob = this.root.querySelector(".tb-knob")!;
    this.clock = this.root.querySelector("#time-label")!;
    this.nowBtn = this.root.querySelector("#time-now")!;
  }

  /** Liaison des gestes — détachée du rendu (render() refait tout le DOM). */
  private bind() {
    const opts = this.opts;
    const { min, max } = opts;
    const drag = (e: PointerEvent) => {
      const r = this.track.getBoundingClientRect();
      const p = clamp((e.clientX - r.left) / r.width, 0, 1);
      const h = Math.round((min + p * (max - min)) * 4) / 4; // pas de 15 min
      this.setTime(h);
      opts.onChange(this.h);
    };
    this.track.addEventListener("pointerdown", (e) => {
      this.track.setPointerCapture(e.pointerId);
      this.track.classList.add("grabbing");
      drag(e);
    });
    this.track.addEventListener("pointermove", (e) => {
      if (e.buttons & 1) drag(e);
    });
    this.track.addEventListener("pointerup", () => this.track.classList.remove("grabbing"));
    this.track.addEventListener("pointercancel", () => this.track.classList.remove("grabbing"));
    this.track.addEventListener("keydown", (e) => {
      const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? 0.25
        : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -0.25 : 0;
      if (step) {
        this.setTime(this.h + step);
        opts.onChange(this.h);
        e.preventDefault();
      }
    });
    this.nowBtn.addEventListener("click", () => opts.onNow());
  }

  setNowLabel(text: string) {
    this.nowBtn.textContent = text;
  }

  private fmt(h: number): string {
    const hh = Math.floor(h);
    const mm = Math.round((h - hh) * 60);
    return `${String(hh % 24).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  }

  setTime(hours: number) {
    const { min, max } = this.opts;
    this.h = clamp(hours, min, max);
    const p = ((this.h - min) / (max - min)) * 100;
    this.knob.style.left = `${p}%`;
    this.clock.textContent = this.label();

    // soleil ou lune : altitude réelle sur le site courant à cette heure
    const d = new Date(Date.UTC(2026, 9, 11, 0, Math.round((this.h - this.opts.tzOffset) * 60)));
    const night = SunCalc.getPosition(d, this.opts.lat, this.opts.lon).altitude < -0.03;
    this.knob.classList.toggle("night", night);

    this.track.setAttribute("aria-valuenow", this.h.toFixed(2));
    this.track.setAttribute("aria-valuetext", this.label());
  }

  label(): string {
    return this.fmt(this.h);
  }
}
