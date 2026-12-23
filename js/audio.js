// ==========================================
// 7. WEB AUDIO СИНТЕЗАТОР ЗВУКІВ
// ==========================================
let audioContext = null;

function getAudioContext() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioContext) audioContext = new AudioContextClass();
    if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
    return audioContext;
  } catch {
    return null;
  }
}

function primeAudioContext() {
  getAudioContext();
  document.removeEventListener("pointerdown", primeAudioContext);
  document.removeEventListener("keydown", primeAudioContext);
}

function playTone({ type = "square", from = 440, to = from, duration = 0.12, delay = 0, gain = 0.06 }) {
  const audio = getAudioContext();
  if (!audio) return;
  try {
    const start = audio.currentTime + delay;
    const oscillator = audio.createOscillator();
    const volume = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(30, from), start);
    oscillator.frequency.linearRampToValueAtTime(Math.max(30, to), start + duration);
    volume.gain.setValueAtTime(gain, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(volume);
    volume.connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  } catch {
    // Audio is an optional enhancement; unsupported contexts must not affect play.
  }
}

function playDamageSound() {
  playTone({ type: "sawtooth", from: 260, to: 75, duration: 0.28, gain: 0.08 });
  playTone({ type: "square", from: 95, to: 55, duration: 0.18, delay: 0.06, gain: 0.04 });
}

function playWallSound() {
  playTone({ type: "square", from: 520, to: 180, duration: 0.09, gain: 0.035 });
}

function playVictorySound() {
  [523, 659, 784, 1047].forEach((note, index) => {
    playTone({ type: "square", from: note, to: note * 1.04, duration: 0.14, delay: index * 0.13, gain: 0.045 });
  });
}

function playBombPlaceSound() {
  playTone({ type: "triangle", from: 180, to: 95, duration: 0.09, gain: 0.035 });
}

function playPurchaseSound(success = true) {
  if (success) {
    playTone({ type: "square", from: 520, to: 820, duration: 0.08, gain: 0.04 });
    playTone({ type: "triangle", from: 780, to: 1040, duration: 0.11, delay: 0.07, gain: 0.035 });
  } else {
    playTone({ type: "sawtooth", from: 190, to: 110, duration: 0.14, gain: 0.045 });
  }
}

function playCoffeeSound() {
  // Наливання: короткий шиплячий потік + низхідні тони, далі ковток.
  playTone({ type: "triangle", from: 760, to: 430, duration: 0.26, gain: 0.045 });
  playTone({ type: "sine", from: 520, to: 880, duration: 0.17, delay: 0.12, gain: 0.04 });
  playTone({ type: "sine", from: 250, to: 150, duration: 0.12, delay: 0.44, gain: 0.05 });
  playTone({ type: "square", from: 330, to: 470, duration: 0.08, delay: 0.57, gain: 0.035 });
  playTone({ type: "triangle", from: 460, to: 640, duration: 0.13, delay: 0.64, gain: 0.045 });
  const audio = getAudioContext();
  if (!audio) return;
  try {
    const start = audio.currentTime + 0.04;
    const duration = 0.42;
    const sampleRate = audio.sampleRate;
    const buffer = audio.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < channel.length; i++) {
      const decay = 1 - i / channel.length;
      channel[i] = (Math.random() * 2 - 1) * decay * 0.5;
    }
    const noise = audio.createBufferSource();
    noise.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2100, start);
    filter.Q.setValueAtTime(0.9, start);
    const noiseGain = audio.createGain();
    noiseGain.gain.setValueAtTime(0.026, start);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(audio.destination);
    noise.start(start);
    noise.stop(start + duration);
  } catch {
    // Audio is an optional enhancement; unsupported contexts must not affect play.
  }
}

function playPickupSound(rare = false) {
  if (rare) {
    [660, 880, 1100, 1480].forEach((note, index) => {
      playTone({ type: "square", from: note, to: note * 1.05, duration: 0.11, delay: index * 0.065, gain: 0.045 });
    });
    playTone({ type: "triangle", from: 1320, to: 1760, duration: 0.16, delay: 0.24, gain: 0.035 });
    return;
  }
  playTone({ type: "square", from: 620, to: 820, duration: 0.07, gain: 0.04 });
  playTone({ type: "triangle", from: 860, to: 1120, duration: 0.1, delay: 0.06, gain: 0.035 });
}

function playSabotageSound() {
  playTone({ type: "sawtooth", from: 420, to: 130, duration: 0.16, gain: 0.055 });
  playTone({ type: "square", from: 180, to: 320, duration: 0.1, delay: 0.09, gain: 0.04 });
  playTone({ type: "triangle", from: 720, to: 260, duration: 0.14, delay: 0.17, gain: 0.045 });
}

function playCodeDropSound(kind = "breakpoint") {
  if (kind === "breakpoint") {
    playTone({ type: "square", from: 880, to: 520, duration: 0.12, gain: 0.045 });
    playTone({ type: "triangle", from: 520, to: 440, duration: 0.16, delay: 0.1, gain: 0.04 });
  } else if (kind === "duck") {
    playTone({ type: "triangle", from: 620, to: 930, duration: 0.11, gain: 0.05 });
    playTone({ type: "triangle", from: 930, to: 700, duration: 0.12, delay: 0.1, gain: 0.045 });
  } else {
    playTone({ type: "sawtooth", from: 300, to: 640, duration: 0.12, gain: 0.04 });
    playTone({ type: "square", from: 640, to: 360, duration: 0.13, delay: 0.1, gain: 0.04 });
  }
}

function playAbilitySound(kind = "frontend") {
  if (kind === "frontend") {
    playTone({ type: "sawtooth", from: 740, to: 1480, duration: 0.14, gain: 0.045 });
    playTone({ type: "triangle", from: 1100, to: 1760, duration: 0.12, delay: 0.07, gain: 0.035 });
  } else if (kind === "backend") {
    playTone({ type: "square", from: 420, to: 240, duration: 0.14, gain: 0.045 });
    playTone({ type: "triangle", from: 240, to: 560, duration: 0.16, delay: 0.1, gain: 0.04 });
  } else if (kind === "fullstack") {
    playTone({ type: "sine", from: 320, to: 980, duration: 0.22, gain: 0.05 });
    playTone({ type: "square", from: 620, to: 1240, duration: 0.16, delay: 0.12, gain: 0.035 });
  } else {
    playTone({ type: "sawtooth", from: 980, to: 110, duration: 0.24, gain: 0.06 });
    playTone({ type: "square", from: 150, to: 55, duration: 0.18, delay: 0.16, gain: 0.045 });
  }
}

function playComboSound(tier = 2) {
  const base = 660 + Math.min(4, Math.max(0, tier - 2)) * 170;
  playTone({ type: "square", from: base, to: base * 1.25, duration: 0.09, gain: 0.04 });
  playTone({ type: "triangle", from: base * 1.25, to: base * 1.5, duration: 0.11, delay: 0.07, gain: 0.035 });
}

function playTeleportSound() {
  playTone({ type: "sine", from: 360, to: 1200, duration: 0.14, gain: 0.04 });
  playTone({ type: "triangle", from: 1200, to: 520, duration: 0.12, delay: 0.1, gain: 0.035 });
}

function playVoltageSound() {
  playTone({ type: "sawtooth", from: 1100, to: 160, duration: 0.13, gain: 0.05 });
  playTone({ type: "square", from: 240, to: 90, duration: 0.11, delay: 0.05, gain: 0.035 });
}

function playStealSound() {
  playTone({ type: "square", from: 520, to: 310, duration: 0.08, gain: 0.04 });
  playTone({ type: "sawtooth", from: 310, to: 180, duration: 0.1, delay: 0.07, gain: 0.035 });
}

function playAchievementSound(isSecret = false) {
  if (isSecret) {
    [523, 659, 784, 1047, 1319, 1568].forEach((note, index) => {
      playTone({ type: index % 2 === 0 ? "square" : "triangle", from: note, to: note * 1.02, duration: 0.16, delay: index * 0.06, gain: 0.045 });
    });
    playTone({ type: "triangle", from: 1047, to: 1047, duration: 0.42, delay: 0.34, gain: 0.04 });
    playTone({ type: "sine", from: 1568, to: 1568, duration: 0.42, delay: 0.34, gain: 0.035 });
    return;
  }
  [523, 659, 784, 1047].forEach((note, index) => {
    playTone({ type: index === 3 ? "triangle" : "square", from: note, to: note * 1.01, duration: index === 3 ? 0.24 : 0.1, delay: index * 0.075, gain: 0.042 });
  });
}

function playExplosionSound() {
  const audio = getAudioContext();
  if (!audio) return;
  try {
    const start = audio.currentTime;

    const bass = audio.createOscillator();
    const bassGain = audio.createGain();
    bass.type = "sine";
    bass.frequency.setValueAtTime(150, start);
    bass.frequency.exponentialRampToValueAtTime(38, start + 0.42);
    bassGain.gain.setValueAtTime(0.18, start);
    bassGain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
    bass.connect(bassGain);
    bassGain.connect(audio.destination);
    bass.start(start);
    bass.stop(start + 0.46);

    const sampleRate = audio.sampleRate;
    const duration = 0.16;
    const buffer = audio.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < channel.length; i++) {
      const decay = 1 - i / channel.length;
      channel[i] = (Math.random() * 2 - 1) * decay * decay;
    }
    const noise = audio.createBufferSource();
    noise.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1800, start);
    filter.frequency.exponentialRampToValueAtTime(240, start + duration);
    const noiseGain = audio.createGain();
    noiseGain.gain.setValueAtTime(0.22, start);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(audio.destination);
    noise.start(start);
    noise.stop(start + duration);
  } catch {
    // Audio is an optional enhancement; unsupported contexts must not affect play.
  }
}
