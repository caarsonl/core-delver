// Procedural 16-bit chiptune BGM sequencer switching mood cleanly per biome!
const PATTERNS = {
  surface: {
    tempo: 132,
    lead: [523, 659, 784, 659, 880, 784, 659, 587, 523, 587, 659, 523, 440, 523, 587, 0],
    bass: [262, 0, 262, 0, 220, 0, 220, 0, 175, 0, 175, 0, 196, 0, 196, 0],
    wave: 'triangle',
    vol: 0.042,
  },
  caverns: {
    tempo: 104,
    lead: [330, 0, 392, 440, 392, 0, 330, 294, 262, 0, 330, 392, 330, 294, 247, 0],
    bass: [110, 0, 110, 0, 131, 0, 131, 0, 98, 0, 98, 0, 82, 0, 82, 0],
    wave: 'square',
    vol: 0.022,
  },
  aquifer: {
    tempo: 98,
    lead: [392, 494, 587, 494, 659, 587, 494, 0, 440, 523, 659, 523, 587, 494, 392, 0],
    bass: [131, 0, 196, 0, 147, 0, 196, 0, 110, 0, 165, 0, 131, 0, 165, 0],
    wave: 'sine',
    vol: 0.036,
  },
  fungal: {
    tempo: 108,
    lead: [349, 415, 523, 415, 622, 523, 415, 349, 311, 392, 466, 392, 523, 466, 392, 0],
    bass: [117, 0, 175, 0, 131, 0, 196, 0, 104, 0, 156, 0, 117, 0, 175, 0],
    wave: 'triangle',
    vol: 0.034,
  },
  crystal: {
    tempo: 112,
    lead: [587, 698, 880, 1046, 880, 698, 587, 0, 659, 784, 988, 1175, 988, 784, 659, 0],
    bass: [147, 0, 220, 0, 175, 0, 220, 0, 165, 0, 247, 0, 196, 0, 247, 0],
    wave: 'sine',
    vol: 0.036,
  },
  catacombs: {
    tempo: 94,
    lead: [247, 0, 294, 330, 349, 330, 294, 0, 262, 0, 247, 220, 196, 220, 247, 0],
    bass: [82, 0, 82, 0, 98, 0, 98, 0, 87, 0, 87, 0, 73, 0, 82, 0],
    wave: 'square',
    vol: 0.02,
  },
  mantle: {
    tempo: 122,
    lead: [220, 233, 220, 0, 262, 233, 220, 196, 220, 0, 294, 262, 233, 220, 196, 0],
    bass: [110, 110, 0, 110, 98, 98, 0, 98, 87, 87, 0, 87, 82, 0, 110, 0],
    wave: 'sawtooth',
    vol: 0.02,
  },
  outer_core: {
    tempo: 118,
    lead: [196, 0, 233, 294, 262, 0, 233, 220, 196, 0, 294, 349, 311, 294, 233, 0],
    bass: [98, 0, 98, 110, 87, 0, 87, 98, 73, 0, 82, 0, 98, 98, 82, 0],
    wave: 'sawtooth',
    vol: 0.02,
  },
  dynamo: {
    tempo: 128,
    lead: [523, 0, 659, 784, 988, 784, 659, 0, 587, 0, 740, 880, 1046, 880, 740, 0],
    bass: [131, 0, 196, 0, 165, 0, 196, 0, 147, 0, 220, 0, 175, 0, 220, 0],
    wave: 'triangle',
    vol: 0.032,
  },
  citadel: {
    tempo: 112,
    lead: [262, 262, 311, 0, 349, 311, 262, 233, 262, 0, 392, 349, 311, 294, 262, 0],
    bass: [65, 0, 98, 0, 87, 0, 78, 0, 65, 0, 98, 0, 110, 0, 98, 0],
    wave: 'square',
    vol: 0.022,
  },
  prism: {
    tempo: 120,
    lead: [659, 784, 988, 1318, 988, 784, 659, 0, 587, 740, 880, 1175, 880, 740, 587, 0],
    bass: [165, 0, 247, 0, 196, 0, 247, 0, 147, 0, 220, 0, 185, 0, 220, 0],
    wave: 'triangle',
    vol: 0.032,
  },
  temporal: {
    tempo: 102,
    lead: [494, 587, 740, 0, 880, 740, 587, 494, 440, 554, 659, 0, 784, 659, 554, 440],
    bass: [123, 0, 185, 0, 147, 0, 220, 0, 110, 0, 165, 0, 131, 0, 196, 0],
    wave: 'sine',
    vol: 0.036,
  },
  core: {
    tempo: 144,
    lead: [294, 0, 349, 440, 466, 440, 349, 294, 330, 0, 392, 466, 523, 466, 392, 330],
    bass: [147, 147, 147, 0, 117, 117, 117, 0, 131, 131, 131, 0, 110, 110, 147, 0],
    wave: 'square',
    vol: 0.026,
  },
  boss_final: {
    tempo: 164,
    lead: [330, 392, 494, 659, 587, 494, 392, 440, 523, 659, 784, 659, 587, 523, 494, 392],
    bass: [165, 165, 0, 165, 147, 147, 0, 147, 131, 131, 0, 131, 123, 147, 165, 0],
    wave: 'sawtooth',
    vol: 0.026,
  },
};

class MusicEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.step = 0;
    this.timer = null;
    this.biomeId = 'surface';
    this.playing = false;
  }

  attachAudioContext(ctx) {
    this.ctx = ctx;
  }

  setEnabled(on) {
    this.enabled = !!on;
    if (!this.enabled) {
      this.stop();
    } else if (this.playing) {
      this.startLoop();
    }
  }

  setBiome(biomeId, active) {
    const changed = biomeId !== this.biomeId;
    this.biomeId = PATTERNS[biomeId] ? biomeId : 'surface';
    this.playing = active;
    if (!active || !this.enabled) {
      this.stop();
    } else if (!this.timer || changed) {
      this.startLoop();
    }
  }

  startLoop() {
    this.stop();
    if (!this.enabled || !this.playing) return;
    const pat = PATTERNS[this.biomeId] || PATTERNS.surface;
    const intervalMs = Math.round((60 / pat.tempo / 2) * 1000);
    this.timer = setInterval(() => this.tick(), intervalMs);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  tick() {
    if (!this.enabled || !this.playing || !this.ctx || this.ctx.state !== 'running') return;
    const pat = PATTERNS[this.biomeId] || PATTERNS.surface;
    const idx = this.step % pat.lead.length;
    this.step++;
    const leadF = pat.lead[idx];
    const bassF = pat.bass[idx];
    const now = this.ctx.currentTime;
    if (leadF > 0) this.note(leadF, 0.16, pat.wave, pat.vol, now);
    if (bassF > 0) this.note(bassF, 0.18, 'triangle', pat.vol * 1.15, now);
  }

  note(freq, dur, type, vol, start) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = type === 'sawtooth' || type === 'square' ? 1400 : 3200;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.001, start);
    g.gain.linearRampToValueAtTime(vol, start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(flt);
    flt.connect(g);
    g.connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }
}

export const music = new MusicEngine();
