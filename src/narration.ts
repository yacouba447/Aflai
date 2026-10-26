/**
 * Narration (§7.4) : lit le texte d'une fiche ou d'une station de visite.
 *
 * Trois sources, dans l'ordre de préférence :
 *   1. un fichier enregistré (`src.audio`) — production finale ;
 *   2. la synthèse vocale du navigateur (voix FR/EN disponible) ;
 *   3. un minuteur silencieux, avec sous-titres — pour que la visite
 *      fonctionne sans voix ni son (démo, appareil muet, 2G).
 *
 * L'API est volontairement minimale : play / pause / resume / stop / toggle,
 * plus trois événements (état, progression, sous-titre courant). Aucun
 * élément d'interface ici : le lecteur est dans ui/player.ts.
 */
export type Lang = "fr" | "en";
export type NarrationState = "idle" | "playing" | "paused" | "ended";

export interface NarrationSource {
  text: string;
  lang: Lang;
  /** Fichier enregistré (mp3/opus). Absent → synthèse ou silence. */
  audio?: string;
  /** Sous-titres WEBVTT (production) : cale les phrases sur la voix réelle. */
  vtt?: string;
}

const SENTENCE_RE = /[^.!?…]+[.!?…]*/g;

/** Découpe en phrases (les sous-titres suivent ces unités). */
export function splitSentences(text: string): string[] {
  return (text.match(SENTENCE_RE) ?? [text])
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Durée estimée : ~2,55 mots/s en français, 2,9 en anglais, + respiration. */
export function estimateDuration(text: string, lang: Lang): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length || 1;
  return Math.max(2, words / (lang === "en" ? 2.9 : 2.55) + 0.6);
}

function pickVoice(lang: Lang): SpeechSynthesisVoice | null {
  const synth = window.speechSynthesis;
  if (!synth) return null;
  const voices = synth.getVoices();
  const prefs = lang === "en" ? ["en-gb", "en-us", "en"] : ["fr-fr", "fr-ca", "fr"];
  for (const p of prefs) {
    const v = voices.find((x) => x.lang.toLowerCase().replace("_", "-").startsWith(p));
    if (v) return v;
  }
  return null;
}

interface Cue {
  at: number;
  end: number;
  text: string;
}

export class Narrator {
  onstate?: (s: NarrationState) => void;
  onprogress?: (ratio: number) => void;
  oncue?: (text: string, index: number) => void;

  private state: NarrationState = "idle";
  private src: NarrationSource | null = null;
  private audio: HTMLAudioElement | null = null;
  private utter: SpeechSynthesisUtterance | null = null;
  private cues: Cue[] = [];
  private duration = 0;
  private elapsed = 0;
  private startedAt = 0;
  private raf = 0;
  private cueIndex = -1;
  /** Des sous-titres livrés avec la voix ont été chargés (ils font foi). */
  private vttLoaded = false;

  get isActive() {
    return this.state === "playing" || this.state === "paused";
  }

  play(src: NarrationSource) {
    if (this.state === "paused" && this.src && sameSource(this.src, src)) {
      this.resume();
      return;
    }
    this.halt();
    this.src = src;
    this.duration = estimateDuration(src.text, src.lang);
    this.cues = buildCues(src.text, this.duration);
    this.elapsed = 0;
    this.cueIndex = -1;
    this.vttLoaded = false;

    // Mode économie de données : on ne télécharge pas les clips, la
    // synthèse du navigateur (ou les sous-titres) prend le relais.
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    this.loadVtt(src);
    if (src.audio && !conn?.saveData) {
      const audio = new Audio(src.audio);
      audio.preload = "auto";
      this.audio = audio;
      audio.addEventListener("loadedmetadata", () => {
        if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
        // la durée du fichier fait foi pour la barre ; les sous-titres VTT,
        // s'ils sont livrés, ne sont pas écrasés par le découpage automatique
        this.duration = audio.duration;
        if (!this.vttLoaded) this.cues = buildCues(src.text, this.duration);
      });
      audio.addEventListener("ended", () => this.finish());
      // Fichier absent ou illisible → on ne reste pas muet : synthèse.
      audio.addEventListener("error", () => {
        if (this.audio !== audio) return;
        this.audio = null;
        this.speak(src);
      });
      this.setState("playing");
      audio.play().catch(() => {
        if (this.audio !== audio) return;
        this.audio = null;
        this.speak(src);
      });
      this.startClock();
      this.syncCue(0);
      return;
    }

    this.speak(src);
  }

  pause() {
    if (this.state !== "playing") return;
    if (this.audio) {
      this.audio.pause();
      this.elapsed = this.audio.currentTime;
    }
    if (this.utter) {
      this.elapsed = this.now();
      try { window.speechSynthesis.pause(); } catch { /* absent */ }
    }
    cancelAnimationFrame(this.raf);
    this.setState("paused");
  }

  resume() {
    if (this.state !== "paused") return;
    if (this.audio) {
      void this.audio.play().catch(() => undefined);
    } else if (this.utter) {
      try { window.speechSynthesis.resume(); } catch { /* absent */ }
    }
    this.startedAt = performance.now();
    this.setState("playing");
    this.startClock();
  }

  toggle() {
    if (this.state === "playing") this.pause();
    else if (this.state === "paused") this.resume();
    else if (this.state === "ended" && this.src) this.play(this.src);
  }

  /** Arrêt complet : la source est oubliée (prochain play = nouveau texte). */
  stop() {
    this.halt();
    this.src = null;
    this.onprogress?.(0);
    this.setState("idle");
  }

  // ─── interne ───

  /**
   * Sous-titres fournis avec l'enregistrement : on les préfère au découpage
   * automatique (qui dérive dès que la voix ne suit pas le débit estimé).
   * Un échec de chargement n'est pas bloquant : on garde le découpage texte.
   */
  private loadVtt(src: NarrationSource) {
    if (!src.vtt) return;
    const forThis = src;
    fetch(src.vtt)
      .then((r) => (r.ok ? r.text() : ""))
      .then((raw) => {
        if (!raw || this.src !== forThis) return;
        const cues = parseVtt(raw);
        if (!cues.length) return;
        this.cues = cues;
        this.vttLoaded = true;
        const end = cues[cues.length - 1].end;
        if (end > 0 && !this.audio) {
          this.duration = end;
          this.onprogress?.(Math.min(1, this.now() / end));
        }
      })
      .catch(() => undefined);
  }

  private speak(src: NarrationSource) {
    const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    const voice = synth ? pickVoice(src.lang) : null;
    if (!synth || !voice || typeof SpeechSynthesisUtterance === "undefined") {
      // Pas de voix : on déroule quand même les sous-titres, au rythme estimé.
      this.setState("playing");
      this.startClock();
      this.syncCue(0);
      return;
    }
    const u = new SpeechSynthesisUtterance(src.text);
    u.lang = src.lang === "en" ? "en-GB" : "fr-FR";
    u.voice = voice;
    u.rate = 0.98;
    u.pitch = 1;
    u.onboundary = (e) => {
      const idx = sentenceAt(src.text, e.charIndex);
      if (idx >= 0 && idx !== this.cueIndex) {
        this.cueIndex = idx;
        this.oncue?.(splitSentences(src.text)[idx], idx);
      }
      this.onprogress?.(Math.min(1, e.charIndex / Math.max(1, src.text.length)));
    };
    u.onend = () => this.endSpeech();
    u.onerror = () => this.endSpeech();
    this.utter = u;
    try {
      synth.speak(u);
    } catch {
      this.utter = null;
    }
    this.setState("playing");
    this.startClock();
  }

  /**
   * Fin de la synthèse. Sur certains appareils (Chrome sans moteur vocal,
   * onglet muet), `speak()` déclenche `onend` aussitôt : on ne laisse pas la
   * visite filer à toute vitesse, le minuteur silencieux prend le relais et
   * les sous-titres continuent.
   */
  private endSpeech() {
    const spoken = this.now();
    if (spoken < 1.2 && this.duration > 3) {
      this.utter = null;
      this.elapsed = 0;
      this.startedAt = performance.now();
      return;
    }
    this.finish();
  }

  private startClock() {
    this.startedAt = performance.now();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.tick);
  }

  private now(): number {
    if (this.audio) return this.audio.currentTime;
    return this.elapsed + (this.state === "playing" ? (performance.now() - this.startedAt) / 1000 : 0);
  }

  private tick = () => {
    if (this.state !== "playing") return;
    const t = this.now();
    if (!this.utter) {
      this.onprogress?.(Math.min(1, this.duration > 0 ? t / this.duration : 0));
      this.syncCue(t);
      if (this.duration > 0 && t >= this.duration) {
        this.finish();
        return;
      }
    } else if (t > this.duration * 2.5 + 4) {
      // garde-fou : une synthèse muette ne doit pas bloquer la visite
      this.finish();
      return;
    }
    this.raf = requestAnimationFrame(this.tick);
  };

  private syncCue(t: number) {
    let idx = -1;
    for (let i = 0; i < this.cues.length; i++) {
      if (this.cues[i].at <= t + 0.05) idx = i;
      else break;
    }
    if (idx >= 0 && idx !== this.cueIndex) {
      this.cueIndex = idx;
      this.oncue?.(this.cues[idx].text, idx);
    }
  }

  private finish() {
    cancelAnimationFrame(this.raf);
    if (this.utter) {
      try { window.speechSynthesis.cancel(); } catch { /* absent */ }
      this.utter = null;
    }
    this.audio = null;
    this.onprogress?.(1);
    this.setState("ended");
  }

  private halt() {
    cancelAnimationFrame(this.raf);
    if (this.audio) {
      this.audio.pause();
      this.audio.src = "";
      this.audio = null;
    }
    if (this.utter) {
      try { window.speechSynthesis.cancel(); } catch { /* absent */ }
      this.utter = null;
    }
    this.elapsed = 0;
    this.cueIndex = -1;
  }

  private setState(s: NarrationState) {
    if (this.state === s) return;
    this.state = s;
    this.onstate?.(s);
  }
}

function sameSource(a: NarrationSource, b: NarrationSource) {
  return a.text === b.text && a.lang === b.lang && a.audio === b.audio && a.vtt === b.vtt;
}

/** Répartition des phrases sur la durée (proportionnelle aux caractères). */
function buildCues(text: string, duration: number): Cue[] {
  const sentences = splitSentences(text);
  const total = sentences.reduce((n, s) => n + s.length, 0) || 1;
  let acc = 0;
  return sentences.map((s) => {
    const at = (acc / total) * Math.max(0, duration - 0.35);
    acc += s.length;
    return { at, end: (acc / total) * Math.max(0, duration - 0.35), text: s };
  });
}

function vttTime(raw: string): number {
  const parts = raw.split(":").map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return NaN;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] ?? NaN;
}

/** Analyse minimaliste d'un WEBVTT (blocs horodatés, texte brut). */
export function parseVtt(raw: string): Cue[] {
  const out: Cue[] = [];
  for (const block of raw.replace(/\r/g, "").split(/\n\n+/)) {
    const lines = block.split("\n").filter((l) => l.trim() && !l.startsWith("WEBVTT"));
    const idx = lines.findIndex((l) => l.includes("-->"));
    if (idx < 0) continue;
    const [a, b] = lines[idx].split("-->").map((x) => x.trim().split(/\s+/)[0]);
    const at = vttTime(a);
    const end = vttTime(b);
    const text = lines
      .slice(idx + 1)
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .trim();
    if (Number.isFinite(at) && text) out.push({ at, end: Number.isFinite(end) ? end : at + 3, text });
  }
  return out.sort((x, y) => x.at - y.at);
}

function sentenceAt(text: string, charIndex: number): number {
  const sentences = splitSentences(text);
  let acc = 0;
  for (let i = 0; i < sentences.length; i++) {
    acc += sentences[i].length;
    if (charIndex <= acc) return i;
    acc += 1; // espace perdu au découpage
  }
  return sentences.length - 1;
}
