/**
 * Ambiance sonore de la visite à pied, entièrement synthétisée (aucun
 * fichier à charger) : vent, oiseaux le jour, grillons la
 * nuit, bruit des pas. Dans la salle, le dehors s'étouffe.
 */
export interface Surroundings {
  /** 0 dehors → 1 au cœur de la salle. */
  indoors: number;
  night: boolean;
  /** Une narration est en cours : l'ambiance s'efface derrière la voix. */
  voice: boolean;
  /** À pied dans un site immersif ? Sinon, silence. */
  active: boolean;
}

export class Ambience {
  private ctx?: AudioContext;
  private master!: GainNode;
  private muffle!: BiquadFilterNode;
  private noise!: AudioBuffer;
  private nextCall = 0;
  private on = localStorage.getItem("aflai-son") !== "0";

  get enabled() { return this.on; }

  toggle(): boolean {
    this.on = !this.on;
    localStorage.setItem("aflai-son", this.on ? "1" : "0");
    if (this.on) this.unlock();
    return this.on;
  }

  /** À appeler dans un geste : les navigateurs refusent le son sans cela. */
  unlock() {
    if (!this.on) return;
    if (!this.ctx) this.build();
    if (this.ctx!.state === "suspended") void this.ctx!.resume();
  }

  private build() {
    const c = (this.ctx = new AudioContext()), len = c.sampleRate * 6;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    let low = 0;
    for (let i = 0; i < len; i++) { low = low * 0.96 + (Math.random() * 2 - 1) * 0.04; d[i] = low * 3 + (Math.random() * 2 - 1) * 0.12; }
    this.master = c.createGain();
    this.master.gain.value = 0;
    this.master.connect(c.destination);
    this.muffle = c.createBiquadFilter();
    this.muffle.type = "lowpass";
    this.muffle.frequency.value = 9000;
    this.muffle.connect(this.master);

    const layer = (type: BiquadFilterType, f: number, q: number, gain: number, rate: number, depth: number, out: AudioNode, speed = 1) => {
      const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), a = c.createGain();
      s.buffer = this.noise; s.loop = true; s.playbackRate.value = speed;
      b.type = type; b.frequency.value = f; b.Q.value = q;
      g.gain.value = gain; lfo.frequency.value = rate; a.gain.value = depth;
      lfo.connect(a).connect(g.gain);
      s.connect(b).connect(g).connect(out);
      s.start(0, Math.random() * 5); lfo.start();
    };
    layer("bandpass", 260, 0.6, 0.2, 0.11, 0.1, this.muffle);
    layer("bandpass", 720, 0.9, 0.05, 0.07, 0.035, this.muffle, 0.8);
  }

  update(s: Surroundings) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.on && s.active && !document.hidden ? (s.voice ? 0.22 : 0.6) : 0, t, 0.5);
    this.muffle.frequency.setTargetAtTime(9000 * Math.pow(0.05, s.indoors), t, 0.4);
    if (t > this.nextCall) {
      this.nextCall = t + (s.night ? 0.9 + Math.random() * 0.8 : 1.6 + Math.random() * 5);
      this.call(s.night, t + 0.05);
    }
  }

  /** Pépiement (jour) ou stridulation (nuit). */
  private call(night: boolean, t: number) {
    const c = this.ctx!, pan = c.createStereoPanner(), n = night ? 7 : 2 + Math.floor(Math.random() * 4);
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(this.muffle);
    const base = night ? 4300 : 2500 + Math.random() * 1500, step = night ? 0.045 : 0.09 + Math.random() * 0.08;
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator(), g = c.createGain(), a = t + i * step;
      o.frequency.setValueAtTime(base * (night ? 1 : 0.9 + Math.random() * 0.3), a);
      if (!night) o.frequency.exponentialRampToValueAtTime(base * (0.75 + Math.random() * 0.6), a + step * 0.7);
      g.gain.setValueAtTime(0.0001, a);
      g.gain.linearRampToValueAtTime(night ? 0.012 : 0.03, a + step * 0.2);
      g.gain.exponentialRampToValueAtTime(0.0001, a + step * 0.85);
      o.connect(g).connect(pan);
      o.start(a); o.stop(a + step);
    }
  }

  /** Un pas : sable qui crisse dehors, natte sourde dedans. */
  step(indoors: number) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), soft = indoors > 0.5;
    s.buffer = this.noise;
    s.playbackRate.value = 0.9 + Math.random() * 0.3;
    b.type = "bandpass"; b.frequency.value = (soft ? 210 : 900) * (0.85 + Math.random() * 0.3); b.Q.value = 0.7;
    const v = (soft ? 0.5 : 0.62) * (0.75 + Math.random() * 0.4);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (soft ? 0.2 : 0.15));
    s.connect(b).connect(g).connect(this.master);
    s.start(t, Math.random() * 5, 0.3);
  }
}
