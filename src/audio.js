import { SURFACES, skidIntensity } from "./surfaces.js";

export class RallyAudio {
  constructor() {
    this.muted = false;
    this.pilot = true;
    this.lastCall = "";
  }
  start() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.23;
      this.master.connect(this.ctx.destination);
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = "lowpass";
      this.filter.frequency.value = 800;
      this.filter.connect(this.master);
      this.engine = this.ctx.createGain();
      this.engine.gain.value = 0;
      this.engine.connect(this.filter);
      this.oscs = [1, 2, 0.5].map((harmonic) => {
        const osc = this.ctx.createOscillator();
        osc.type = harmonic === 0.5 ? "sine" : "sawtooth";
        const gain = this.ctx.createGain();
        gain.gain.value = harmonic === 1 ? 0.36 : 0.15;
        osc.connect(gain);
        gain.connect(this.engine);
        osc.start();
        return { osc, harmonic };
      });
      const buffer = this.ctx.createBuffer(
        1,
        this.ctx.sampleRate * 2,
        this.ctx.sampleRate,
      );
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        last = (last + (Math.random() * 2 - 1) * 0.08) / 1.03;
        data[i] = last * 3;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      this.roadFilter = this.ctx.createBiquadFilter();
      this.roadFilter.type = "bandpass";
      this.roadFilter.Q.value = 0.7;
      this.road = this.ctx.createGain();
      this.road.gain.value = 0;
      noise.connect(this.roadFilter);
      this.roadFilter.connect(this.road);
      this.road.connect(this.master);
      noise.start();
    }
    this.ctx.resume().catch(() => {});
  }
  update(car, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted || !racing ? 0 : 0.23, t, 0.07);
    this.engine.gain.setTargetAtTime(
      0.3 + car.controls.throttle * 0.35,
      t,
      0.06,
    );
    this.filter.frequency.setTargetAtTime(
      500 + car.rpm * 0.32 + car.boost * 700,
      t,
      0.08,
    );
    for (const { osc, harmonic } of this.oscs)
      osc.frequency.setTargetAtTime(
        (Math.min(car.rpm, 8500) / 60) * 2 * harmonic,
        t,
        0.035,
      );
    const grounded = car.wheels.filter((w) => w.onGround);
    const noise =
      grounded.reduce((n, w) => n + SURFACES[w.surface].noise, 0) /
      Math.max(1, grounded.length);
    const slip =
      grounded.reduce((n, w) => n + skidIntensity(w), 0) /
      Math.max(1, grounded.length);
    const rolling =
      grounded.reduce((n, w) => n + (w.surface === "tarmac" ? 0.22 : 1), 0) /
      Math.max(1, grounded.length);
    this.roadFilter.frequency.setTargetAtTime(noise + slip * 700, t, 0.1);
    this.road.gain.setTargetAtTime(
      grounded.length ? Math.min(0.8, (car.speed / 50) * rolling + slip * 0.45) : 0,
      t,
      0.08,
    );
  }
  call(text, id) {
    if (id === this.lastCall) return;
    this.lastCall = id;
    if (this.muted || !this.pilot || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const line = new SpeechSynthesisUtterance(text);
    line.lang = "pl-PL";
    line.rate = 1.25;
    line.volume = 0.7;
    window.speechSynthesis.speak(line);
  }
  stopVoice() {
    window.speechSynthesis?.cancel();
  }
}
