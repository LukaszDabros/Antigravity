// Moduł dźwiękowy oparty na Web Audio API
// Generuje realistyczne efekty dźwiękowe teleturnieju Koło Fortuny

class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  init() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        this.ctx = new AudioContext();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  // 1. Dźwięk podświetlenia kafelka (delikatny, intrygujący dzwoneczek)
  playHighlight() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now); // A5
    osc.frequency.exponentialRampToValueAtTime(1760, now + 0.18); // A6

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.25, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.35);
  }

  // 2. Dźwięk odsłonięcia litery (klasyczny, ciepły i donośny dzwonek / "DING" teleturnieju)
  playReveal(step = 0) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const baseFreq = 987.77; // B5
    const semitoneMultiplier = Math.pow(1.059463, (step % 5) * 2);
    const freq = baseFreq * semitoneMultiplier;

    const now = this.ctx.currentTime;

    // Harmonic 1 (główny dzwonek)
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    gain1.gain.setValueAtTime(0.4, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    osc1.connect(gain1);
    gain1.connect(this.ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.9);

    // Harmonic 2 (metaliczny wydźwięk kafelka)
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2.76, now);
    gain2.gain.setValueAtTime(0.15, now);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc2.connect(gain2);
    gain2.connect(this.ctx.destination);
    osc2.start(now);
    osc2.stop(now + 0.5);
  }

  // 3. Dźwięk nietrafionej litery (łagodny, ciepły, opadający dwudźwięk — bez drażniącego brzęczenia)
  playWrong() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.connect(this.ctx.destination);

    const playSoftNote = (startTime, freq, duration, peakGain) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.96, startTime + duration);

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc.connect(gain);
      gain.connect(filter);

      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    };

    // Ciepły opadający motyw (E4 -> C4), czytelny ale przyjemny dla ucha
    playSoftNote(now, 329.63, 0.16, 0.22);
    playSoftNote(now + 0.13, 261.63, 0.28, 0.20);
  }

  // 3b. Dźwięk końca czasu (łagodny, ciepły dzwonek / kurant studyjny)
  playTimeUp() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.connect(this.ctx.destination);

    const notes = [
      { f: 440.00, t: 0.00, d: 0.26, g: 0.18 }, // A4
      { f: 349.23, t: 0.18, d: 0.28, g: 0.18 }, // F4
      { f: 293.66, t: 0.36, d: 0.55, g: 0.20 }  // D4
    ];

    notes.forEach(note => {
      const startTime = now + note.t;
      const oscMain = this.ctx.createOscillator();
      const oscOver = this.ctx.createOscillator();
      const gainMain = this.ctx.createGain();
      const gainOver = this.ctx.createGain();

      oscMain.type = 'sine';
      oscMain.frequency.setValueAtTime(note.f, startTime);

      oscOver.type = 'triangle';
      oscOver.frequency.setValueAtTime(note.f * 2, startTime);

      gainMain.gain.setValueAtTime(0.001, startTime);
      gainMain.gain.linearRampToValueAtTime(note.g, startTime + 0.02);
      gainMain.gain.exponentialRampToValueAtTime(0.001, startTime + note.d);

      gainOver.gain.setValueAtTime(0.001, startTime);
      gainOver.gain.linearRampToValueAtTime(note.g * 0.22, startTime + 0.015);
      gainOver.gain.exponentialRampToValueAtTime(0.001, startTime + note.d * 0.6);

      oscMain.connect(gainMain);
      oscOver.connect(gainOver);
      gainMain.connect(filter);
      gainOver.connect(filter);

      oscMain.start(startTime);
      oscOver.start(startTime);
      oscMain.stop(startTime + note.d + 0.02);
      oscOver.stop(startTime + note.d * 0.6 + 0.02);
    });
  }

  // 4. Dźwięk powtórzonej litery (ostrzegawczy podwójny sygnał / klakson)
  playAlreadyPicked() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    const createBeep = (startTime, duration, freq) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, startTime);
      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(0.2, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration);
    };

    // Dwa szybkie dźwięki ostrzegawcze
    createBeep(now, 0.16, 220);
    createBeep(now + 0.22, 0.28, 185);
  }

  // 5. Triumfalna fanfara odgadnięcia hasła
  playVictory() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [
      { f: 523.25, t: 0.0, d: 0.16 }, // C5
      { f: 659.25, t: 0.16, d: 0.16 }, // E5
      { f: 783.99, t: 0.32, d: 0.16 }, // G5
      { f: 1046.50, t: 0.48, d: 0.65 } // C6
    ];

    notes.forEach(note => {
      const startTime = now + note.t;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.f, startTime);

      gain.gain.setValueAtTime(0.01, startTime);
      gain.gain.linearRampToValueAtTime(0.3, startTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + note.d);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + note.d);
    });
  }

  // 6. Dźwięk przejścia kolejki / kliknięcia
  playClick() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.08);

    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.08);
  }

  // 7. Dźwięk tykania timera (przyciszony o 50%)
  playTick(isUrgent = false) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = isUrgent ? 'sawtooth' : 'sine';
    const freq = isUrgent ? 880 : 520;
    osc.frequency.setValueAtTime(freq, now);

    // Amplituda przyciszona o połowę (0.06 normalnie, 0.11 w trybie nagłym)
    gain.gain.setValueAtTime(0.005, now);
    gain.gain.linearRampToValueAtTime(isUrgent ? 0.11 : 0.06, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.08);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.08);
  }

  // 8. Dźwięk błędnie podanego hasła (ciężki, podwójny buzzer teleturniejowy: BZZT... BZZZT!)
  playWrongPhrase() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    const playBuzzerPulse = (startTime, duration, freq1, freq2) => {
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';

      osc1.frequency.setValueAtTime(freq1, startTime);
      osc2.frequency.setValueAtTime(freq2, startTime);
      // Delikatny zjazd w dół
      osc1.frequency.exponentialRampToValueAtTime(freq1 * 0.88, startTime + duration);
      osc2.frequency.exponentialRampToValueAtTime(freq2 * 0.88, startTime + duration);

      gain.gain.setValueAtTime(0.01, startTime);
      gain.gain.linearRampToValueAtTime(0.35, startTime + 0.03);
      gain.gain.setValueAtTime(0.35, startTime + duration - 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.ctx.destination);

      osc1.start(startTime);
      osc2.start(startTime);
      osc1.stop(startTime + duration);
      osc2.stop(startTime + duration);
    };

    // Podwójne uderzenie buzzera teleturniejowego:
    // 1. Krótsze uderzenie: 130 Hz + 138 Hz (dysonans)
    playBuzzerPulse(now, 0.22, 130.81, 138.59);
    // 2. Cięższe, dłuższe uderzenie: 110 Hz + 116.54 Hz (A2 + A#2)
    playBuzzerPulse(now + 0.28, 0.55, 110.0, 116.54);
  }
}

const audioFX = new SoundFX();
