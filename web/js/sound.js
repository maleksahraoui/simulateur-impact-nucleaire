// Synthèse sonore — détonation générée à la volée par l'API Web Audio.
// Aucun fichier audio : fonctionne hors ligne, dans l'app bureau comme
// dans le navigateur. Le contexte est créé au premier geste utilisateur
// (clic), conformément aux politiques de lecture automatique.

const sound = {
  ctx: null,
  muted: false,
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },
};

// Boom de détonation. L'intensité (puissance en kt) module la profondeur
// et la durée : plus l'engin est puissant, plus le grondement est long.
function playBoom(yieldKt) {
  if (sound.muted) return;
  const ctx = sound.ensure();
  if (!ctx) return;

  const now = ctx.currentTime;
  const power = Math.min(1, Math.log10(Math.max(1, yieldKt)) / 5); // 0..1
  const dur = 0.9 + power * 1.6;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.9, now + 0.02);
  master.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  master.connect(ctx.destination);

  // 1) Grondement basse fréquence : oscillateur qui plonge.
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  const f0 = 110 - power * 50;
  osc.frequency.setValueAtTime(f0, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(14, f0 * 0.25), now + dur);
  const oscGain = ctx.createGain();
  oscGain.gain.value = 0.7;
  osc.connect(oscGain).connect(master);
  osc.start(now); osc.stop(now + dur);

  // 2) Souffle : bruit blanc filtré passe-bas, déclin rapide.
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(900, now);
  lp.frequency.exponentialRampToValueAtTime(120, now + dur);
  const noiseGain = ctx.createGain();
  noiseGain.gain.value = 0.6;
  noise.connect(lp).connect(noiseGain).connect(master);
  noise.start(now); noise.stop(now + dur);
}

function toggleMute() {
  sound.muted = !sound.muted;
  return sound.muted;
}
