// Procedural Web Audio API synthesizer — zero external audio dependencies
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientGain = null;
    this.ambientOsc = null;
    this.ambientLfo = null;
    this.currentFreq = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.setupAmbient();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setupAmbient() {
    if (!this.ctx) return;
    const master = this.ctx.createGain();
    master.gain.value = 0.0;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 82;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.22;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 40;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    osc.connect(filter);
    filter.connect(master);
    master.connect(this.ctx.destination);
    osc.start();
    lfo.start();
    this.ambientGain = master;
    this.ambientOsc = osc;
    this.ambientLfo = lfo;
  }

  updateAmbient(biomeId, freq, active) {
    if (!this.ctx || !this.ambientGain || !this.ambientOsc) return;
    const targetVol = this.muted || !active ? 0 : biomeId === 'surface' ? 0.0 : biomeId === 'core' ? 0.045 : 0.025;
    this.ambientGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.45);
    if (freq && freq !== this.currentFreq) {
      this.currentFreq = freq;
      this.ambientOsc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.6);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
    return this.muted;
  }

  playTone(freq, dur, type = 'triangle', vol = 0.14, slide = 0, delay = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(25, freq + slide), t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  playNoise(dur = 0.09, vol = 0.12, cutoff = 1200, delay = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    filter.Q.value = 1.1;
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime + delay;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(t);
  }

  jump(double = false) {
    this.playTone(double ? 340 : 210, 0.14, 'triangle', 0.12, double ? 280 : 190);
  }

  land() {
    this.playNoise(0.05, 0.06, 420);
  }

  step() {
    this.playNoise(0.03, 0.035, 320 + Math.random() * 140);
  }

  dash() {
    this.playNoise(0.14, 0.11, 1600);
    this.playTone(320, 0.12, 'sine', 0.07, -180);
  }

  pickaxe() {
    this.playNoise(0.06, 0.09, 2400);
    this.playTone(460, 0.08, 'triangle', 0.09, -220);
  }

  drill() {
    this.playNoise(0.07, 0.07, 1400);
    this.playTone(140 + Math.random() * 40, 0.07, 'sawtooth', 0.06, -30);
  }

  blaster() {
    this.playTone(860, 0.11, 'square', 0.06, -540);
  }

  blade() {
    this.playNoise(0.12, 0.1, 3000);
    this.playTone(540, 0.2, 'sawtooth', 0.07, -280);
    this.playTone(720, 0.18, 'triangle', 0.06, -120);
  }

  cannon() {
    this.playNoise(0.16, 0.14, 480);
    this.playTone(180, 0.18, 'sawtooth', 0.1, -110);
  }

  explode() {
    this.playNoise(0.28, 0.22, 320);
    this.playTone(115, 0.3, 'sine', 0.18, -80);
  }

  rockBreak() {
    this.playNoise(0.1, 0.13, 900);
    this.playTone(210, 0.09, 'square', 0.06, -110);
  }

  rockClink() {
    this.playTone(980 + Math.random() * 140, 0.07, 'triangle', 0.08, 120);
  }

  enemyHit() {
    this.playTone(220, 0.09, 'square', 0.08, -110);
    this.playNoise(0.05, 0.08, 1100);
  }

  enemyDie() {
    this.playNoise(0.16, 0.14, 650);
    this.playTone(280, 0.2, 'sawtooth', 0.08, -210);
  }

  playerHurt() {
    this.playTone(180, 0.22, 'sawtooth', 0.14, -100);
    this.playNoise(0.12, 0.14, 520);
  }

  gold() {
    this.playTone(920, 0.08, 'sine', 0.09, 180);
  }

  gem() {
    this.playTone(880, 0.1, 'triangle', 0.1, 0, 0);
    this.playTone(1320, 0.14, 'sine', 0.09, 0, 0.06);
  }

  heal() {
    this.playTone(523, 0.12, 'sine', 0.09, 0, 0);
    this.playTone(659, 0.12, 'sine', 0.09, 0, 0.08);
    this.playTone(784, 0.18, 'sine', 0.09, 0, 0.16);
  }

  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => {
      this.playTone(f, 0.24, 'triangle', 0.12, 0, i * 0.09);
    });
  }

  checkpoint() {
    this.playTone(440, 0.14, 'sine', 0.09, 0, 0);
    this.playTone(660, 0.22, 'triangle', 0.09, 0, 0.09);
  }

  save() {
    this.playTone(600, 0.08, 'sine', 0.07, 0, 0);
    this.playTone(840, 0.12, 'sine', 0.07, 0, 0.07);
  }

  bossSlam() {
    this.playNoise(0.32, 0.24, 240);
    this.playTone(92, 0.36, 'sawtooth', 0.2, -55);
  }

  bossBeam() {
    this.playTone(220, 0.42, 'sawtooth', 0.11, 240);
    this.playNoise(0.38, 0.12, 1600);
  }

  bossTransform() {
    this.playNoise(0.55, 0.22, 320);
    this.playTone(84, 0.55, 'sawtooth', 0.18, 180);
    [330, 440, 587, 784, 1046].forEach((f, i) => {
      this.playTone(f, 0.22, 'triangle', 0.11, 60, i * 0.08);
    });
  }

  bossTeleport() {
    this.playTone(980, 0.12, 'sine', 0.09, -520);
    this.playTone(420, 0.16, 'triangle', 0.09, 640, 0.05);
  }

  zap() {
    this.playTone(820, 0.11, 'square', 0.09, -460);
    this.playNoise(0.08, 0.09, 2800);
  }

  fireball() {
    this.playNoise(0.18, 0.13, 620);
    this.playTone(210, 0.2, 'sawtooth', 0.11, -110);
  }

  boostRing() {
    [523, 784, 1175].forEach((f, i) => this.playTone(f, 0.14, 'triangle', 0.11, 220, i * 0.04));
  }

  shrineBless() {
    [440, 554, 659, 880, 1108, 1318].forEach((f, i) => this.playTone(f, 0.22, 'sine', 0.1, 0, i * 0.055));
  }

  bossStar() {
    [740, 988, 1480].forEach((f, i) => this.playTone(f, 0.14, 'sine', 0.09, -180, i * 0.035));
  }

  rung() {
    this.playNoise(0.032, 0.045, 540 + Math.random() * 140);
    this.playTone(170 + Math.random() * 45, 0.04, 'triangle', 0.04, -35);
  }

  ladderBoost() {
    this.playNoise(0.11, 0.08, 1200);
    this.playTone(280, 0.15, 'triangle', 0.09, 220);
  }

  eventAlert() {
    this.playTone(587, 0.11, 'triangle', 0.1, 0, 0);
    this.playTone(880, 0.18, 'triangle', 0.11, 0, 0.09);
  }

  rumble() {
    this.playNoise(0.45, 0.16, 150);
    this.playTone(68, 0.42, 'sawtooth', 0.12, -25);
  }

  supplyOpen() {
    [523, 659, 784, 988, 1046].forEach((f, i) => {
      this.playTone(f, 0.16, 'triangle', 0.1, 0, i * 0.06);
    });
  }

  bloomChime() {
    [659, 784, 1046, 1318].forEach((f, i) => {
      this.playTone(f, 0.25, 'sine', 0.08, 0, i * 0.08);
    });
  }

  dodge() {
    this.playTone(760, 0.07, 'sine', 0.07, 220);
  }

  boing() {
    this.playTone(220, 0.24, 'sine', 0.14, 380);
    this.playTone(330, 0.18, 'triangle', 0.09, 260, 0.04);
  }

  levelUp() {
    [440, 554, 659, 880, 1108].forEach((f, i) => {
      this.playTone(f, 0.22, 'triangle', 0.12, 0, i * 0.075);
    });
  }

  parry() {
    this.playTone(1180, 0.14, 'triangle', 0.14, 420);
    this.playNoise(0.06, 0.12, 3200);
  }

  crit() {
    this.playTone(587, 0.1, 'square', 0.09, 340);
    this.playTone(880, 0.14, 'triangle', 0.1, 220, 0.04);
  }

  potion() {
    [480, 600, 760, 960].forEach((f, i) => this.playTone(f, 0.12, 'sine', 0.09, 0, i * 0.05));
  }

  torch() {
    this.playNoise(0.1, 0.07, 1500);
    this.playTone(320, 0.09, 'triangle', 0.06, 120);
  }

  crumble() {
    this.playNoise(0.18, 0.12, 480);
    this.playTone(130, 0.16, 'square', 0.06, -60);
  }

  warp() {
    [330, 494, 659, 988, 1318].forEach((f, i) => this.playTone(f, 0.2, 'sine', 0.1, 120, i * 0.055));
  }

  questDone() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => this.playTone(f, 0.22, 'triangle', 0.11, 0, i * 0.07));
  }

  achievement() {
    [659, 880, 1046, 1318].forEach((f, i) => this.playTone(f, 0.2, 'square', 0.06, 0, i * 0.07));
  }

  groundPound() {
    this.playNoise(0.26, 0.22, 260);
    this.playTone(110, 0.25, 'sawtooth', 0.18, -75);
  }

  dialog() {
    this.playTone(480 + Math.random() * 140, 0.05, 'square', 0.04, 40);
  }

  wallJump() {
    this.playTone(280, 0.12, 'triangle', 0.1, 210);
    this.playNoise(0.05, 0.06, 1100);
  }

  shellBlock() {
    this.playTone(1120, 0.06, 'square', 0.06, -180);
    this.playNoise(0.04, 0.06, 2600);
  }

  spiderDrop() {
    this.playTone(520, 0.14, 'sine', 0.06, -240);
  }

  electricZap() {
    this.playTone(880, 0.12, 'sawtooth', 0.07, -340);
    this.playNoise(0.08, 0.08, 2200);
  }

  overkill() {
    this.playTone(660, 0.09, 'triangle', 0.1, 220);
    this.playTone(990, 0.16, 'triangle', 0.11, 260, 0.05);
  }

  campfire() {
    this.playTone(523, 0.09, 'sine', 0.05, 110);
  }

  milestone() {
    [440, 554, 659, 880].forEach((f, i) => this.playTone(f, 0.16, 'triangle', 0.09, 0, i * 0.055));
  }

  weaponSwitch() {
    this.playTone(520, 0.05, 'triangle', 0.06, 140);
  }

  bubblePop() {
    this.playTone(460, 0.06, 'sine', 0.06, 360);
  }

  webHit() {
    this.playNoise(0.08, 0.08, 720);
    this.playTone(260, 0.09, 'sine', 0.05, -80);
  }

  crabSnap() {
    this.playNoise(0.05, 0.08, 1900);
    this.playTone(380, 0.05, 'square', 0.06, -160);
  }

  plateClick() {
    this.playNoise(0.06, 0.09, 980);
    this.playTone(260, 0.08, 'triangle', 0.09, 120);
  }

  doorOpen() {
    this.playNoise(0.35, 0.16, 280);
    this.playTone(110, 0.32, 'sawtooth', 0.1, 75);
    this.playTone(587, 0.18, 'triangle', 0.08, 120, 0.18);
  }

  portal() {
    [330, 494, 659, 988, 1318].forEach((f, i) => {
      this.playTone(f, 0.18, 'sine', 0.08, 120, i * 0.045);
    });
  }

  secretFound() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => {
      this.playTone(f, 0.22, 'triangle', 0.11, 0, i * 0.07);
    });
  }

  springHeal() {
    this.playTone(620, 0.12, 'sine', 0.05, 220);
    this.playTone(930, 0.14, 'sine', 0.04, 180, 0.05);
  }

  windLift() {
    this.playNoise(0.14, 0.05, 1350);
  }
}

export const sfx = new SoundEngine();
