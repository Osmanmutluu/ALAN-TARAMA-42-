// Web Audio API Sound Synthesizer for Alan Tarama RF Generator and Radar Pulses

class AudioSynthesizer {
  private ctx: AudioContext | null = null;
  private oscillator: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private isMuted: boolean = false;
  private isRunning: boolean = false;
  private volume: number = 0.15;

  private initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setValueAtTime(muted ? 0 : this.volume, this.ctx.currentTime);
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.gainNode && this.ctx && !this.isMuted) {
      this.gainNode.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
  }

  public startTone(frequencyKhz: number, waveform: OscillatorType = 'sine') {
    if (this.isMuted) return;
    try {
      this.initContext();
      if (!this.ctx) return;

      this.stopTone();

      // Convert RF frequency (kHz) into audible harmonic scale (200Hz - 2400Hz)
      // Auditory mapping: higher RF frequencies create higher harmonic pitch
      const audibleFreq = Math.min(2200, Math.max(160, 200 + (Math.log10(Math.max(0.1, frequencyKhz * 1000)) * 280)));

      this.oscillator = this.ctx.createOscillator();
      this.gainNode = this.ctx.createGain();

      this.oscillator.type = waveform;
      this.oscillator.frequency.setValueAtTime(audibleFreq, this.ctx.currentTime);

      this.gainNode.gain.setValueAtTime(this.isMuted ? 0 : this.volume * 0.4, this.ctx.currentTime);

      this.oscillator.connect(this.gainNode);
      this.gainNode.connect(this.ctx.destination);

      this.oscillator.start();
      this.isRunning = true;
    } catch {
      // Audio context might be restricted before user gesture
    }
  }

  public updateFrequency(frequencyKhz: number) {
    if (!this.ctx || !this.oscillator || !this.isRunning) return;
    const audibleFreq = Math.min(2200, Math.max(160, 200 + (Math.log10(Math.max(0.1, frequencyKhz * 1000)) * 280)));
    this.oscillator.frequency.setTargetAtTime(audibleFreq, this.ctx.currentTime, 0.05);
  }

  public stopTone() {
    if (this.oscillator) {
      try {
        this.oscillator.stop();
        this.oscillator.disconnect();
      } catch {
        // already stopped
      }
      this.oscillator = null;
    }
    if (this.gainNode) {
      try {
        this.gainNode.disconnect();
      } catch {
        // ignore
      }
      this.gainNode = null;
    }
    this.isRunning = false;
  }

  public playRadarPing(pitch: number = 880) {
    if (this.isMuted) return;
    try {
      this.initContext();
      if (!this.ctx) return;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(pitch, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.4, this.ctx.currentTime + 0.15);

      gain.gain.setValueAtTime(this.volume * 0.6, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.16);
    } catch {
      // ignore
    }
  }

  public playTargetLock() {
    if (this.isMuted) return;
    try {
      this.initContext();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(950, now);
      osc.frequency.setValueAtTime(1400, now + 0.08);
      osc.frequency.setValueAtTime(1800, now + 0.16);

      gain.gain.setValueAtTime(this.volume * 0.5, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.32);
    } catch {
      // ignore
    }
  }

  public playPowerClick() {
    if (this.isMuted) return;
    try {
      this.initContext();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      // Heavy mechanical relay click sound
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(30, now + 0.08);

      gain.gain.setValueAtTime(this.volume * 0.7, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.1);
    } catch {
      // ignore
    }
  }

  public playSuccessChime() {
    if (this.isMuted) return;
    try {
      this.initContext();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.07);

        gain.gain.setValueAtTime(this.volume * 0.35, now + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.22);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now + i * 0.07);
        osc.stop(now + i * 0.07 + 0.25);
      });
    } catch {
      // ignore
    }
  }

  public playDit(
    freqHz: number = 1050,
    durationSec: number = 0.065,
    count: number = 1,
    gapSec: number = 0.055,
    wave: OscillatorType = 'sine'
  ) {
    if (this.isMuted) return;
    try {
      this.initContext();
      if (!this.ctx) return;

      const baseTime = this.ctx.currentTime;
      const amp = Math.max(0.18, this.volume * 0.75);

      for (let i = 0; i < count; i++) {
        const start = baseTime + i * (durationSec + gapSec);
        const end = start + durationSec;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = wave;
        osc.frequency.setValueAtTime(freqHz, start);

        // Smooth click-free detector beep envelope
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(amp, start + 0.006);
        gain.gain.setValueAtTime(amp, Math.max(start + 0.008, end - 0.012));
        gain.gain.exponentialRampToValueAtTime(0.0001, end);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(start);
        osc.stop(end + 0.01);
      }
    } catch {
      // ignore
    }
  }

  public playDetectorDitPattern(
    pattern: 'gold' | 'silver' | 'bronze' | 'iron' | 'cavity' | 'lock' | 'satellite' | 'telemetry'
  ) {
    if (pattern === 'gold') {
      // Parlak çift dıt (Altın / Soymetal)
      this.playDit(1180, 0.065, 2, 0.05, 'sine');
    } else if (pattern === 'silver') {
      // Yüksek kristal üçlü dıt (Gümüş)
      this.playDit(1640, 0.055, 3, 0.04, 'sine');
    } else if (pattern === 'bronze') {
      // Orta ton çift dıt (Bronz / Bakır)
      this.playDit(920, 0.07, 2, 0.055, 'triangle');
    } else if (pattern === 'cavity') {
      // Kalın derin boşluk / oda dıt sesi
      this.playDit(390, 0.13, 2, 0.07, 'sine');
    } else if (pattern === 'iron') {
      // Kalın kısa demir reddi tek dıt
      this.playDit(185, 0.085, 1, 0, 'sawtooth');
    } else if (pattern === 'lock') {
      // Seri kilit üçlü dıt-dıt-dıt
      this.playDit(1320, 0.05, 3, 0.04, 'square');
    } else if (pattern === 'satellite') {
      // Sentinel / Landsat dijital telemetri dıt-dıt
      this.playDit(1480, 0.048, 2, 0.045, 'sine');
    } else {
      // Standart tek dıt
      this.playDit(980, 0.06, 1, 0, 'sine');
    }
  }

  public playMetalDiscriminationTone(
    metalType: 'gold' | 'silver' | 'bronze' | 'iron' | 'cavity',
    strength: number = 0.8
  ) {
    if (this.isMuted) return;
    try {
      this.initContext();
      if (!this.ctx) return;

      const amp = Math.max(0.2, Math.min(1, strength)) * Math.max(0.22, this.volume * 0.75);
      const baseTime = this.ctx.currentTime;

      const schedulePulse = (freq: number, dur: number, offset: number, type: OscillatorType) => {
        if (!this.ctx) return;
        const start = baseTime + offset;
        const end = start + dur;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(amp, start + 0.006);
        gain.gain.setValueAtTime(amp, Math.max(start + 0.008, end - 0.012));
        gain.gain.exponentialRampToValueAtTime(0.0001, end);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(start);
        osc.stop(end + 0.01);
      };

      if (metalType === 'gold') {
        schedulePulse(1180, 0.065, 0, 'sine');
        schedulePulse(1420, 0.075, 0.11, 'sine');
      } else if (metalType === 'silver') {
        schedulePulse(1560, 0.055, 0, 'sine');
        schedulePulse(1780, 0.055, 0.09, 'sine');
        schedulePulse(1960, 0.065, 0.18, 'sine');
      } else if (metalType === 'bronze') {
        schedulePulse(920, 0.07, 0, 'triangle');
        schedulePulse(1040, 0.07, 0.11, 'triangle');
      } else if (metalType === 'cavity') {
        schedulePulse(390, 0.12, 0, 'sine');
        schedulePulse(340, 0.14, 0.18, 'sine');
      } else {
        schedulePulse(185, 0.09, 0, 'sawtooth');
      }
    } catch {
      // ignore
    }
  }

  // Oda / Boşluk üstünde malzeme metal algılandığında: önce kısa oda boşluk vuruşu, hemen ardından net malzeme metal dıt-dıt sinyali
  public playRoomOverMetalDit(
    material: 'gold' | 'silver' | 'bronze' = 'gold',
    strength: number = 0.92
  ) {
    if (this.isMuted) return;
    try {
      this.initContext();
      if (!this.ctx) return;

      const amp = Math.max(0.24, Math.min(1, strength)) * Math.max(0.26, this.volume * 0.85);
      const baseTime = this.ctx.currentTime;

      const schedulePulse = (freq: number, dur: number, offset: number, type: OscillatorType, levelMul: number = 1) => {
        if (!this.ctx) return;
        const start = baseTime + offset;
        const end = start + dur;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const peak = amp * levelMul;
        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(peak, start + 0.006);
        gain.gain.setValueAtTime(peak, Math.max(start + 0.008, end - 0.012));
        gain.gain.exponentialRampToValueAtTime(0.0001, end);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(start);
        osc.stop(end + 0.01);
      };

      // 1. Kısa oda/boşluk teyit darbesi (360 Hz, 70ms)
      schedulePulse(360, 0.07, 0, 'sine', 0.85);

      // 2. Malzeme metal dıt-dıt yanıtı (oda üstü hedef)
      if (material === 'silver') {
        schedulePulse(1620, 0.055, 0.095, 'sine', 1.0);
        schedulePulse(1920, 0.06, 0.18, 'sine', 1.05);
        schedulePulse(2080, 0.07, 0.27, 'sine', 1.1);
      } else if (material === 'bronze') {
        schedulePulse(940, 0.065, 0.095, 'triangle', 1.0);
        schedulePulse(1100, 0.075, 0.195, 'triangle', 1.05);
      } else {
        // Altın / Kıymetli malzeme metal dıt-dıt
        schedulePulse(1220, 0.065, 0.095, 'sine', 1.0);
        schedulePulse(1520, 0.08, 0.19, 'sine', 1.1);
      }
    } catch {
      // ignore
    }
  }
}

export const audioSynth = new AudioSynthesizer();
