// Detector "Dıt" (Beep/Pulse) Alert Dispatcher — Konuşma Sesi (TTS) Kaldırıldı, Yalnızca Saf Dedektör Dıt Sesleri
import { audioSynth } from './audioSynthesizer';

class VoiceAnnouncer {
  private isVoiceEnabled: boolean = true;

  public setVoiceEnabled(enabled: boolean) {
    this.isVoiceEnabled = enabled;
    if (enabled) {
      audioSynth.playDit(1120, 0.06, 2, 0.045, 'sine');
    }
  }

  public isEnabled(): boolean {
    return this.isVoiceEnabled;
  }

  // Konuşma yerine dedektör "dıt" sinyali çalar
  public speak(_text: string, priority: boolean = false) {
    if (!this.isVoiceEnabled) return;
    if (priority) {
      audioSynth.playDit(1240, 0.06, 2, 0.045, 'sine');
    } else {
      audioSynth.playDit(980, 0.055, 1, 0, 'sine');
    }
  }

  public announcePower(on: boolean) {
    audioSynth.playPowerClick();
    if (!this.isVoiceEnabled) return;
    if (on) {
      audioSynth.playDit(1150, 0.06, 2, 0.045, 'sine');
    } else {
      audioSynth.playDit(440, 0.1, 1, 0, 'triangle');
    }
  }

  public announceScanState(running: boolean) {
    if (!this.isVoiceEnabled) return;
    audioSynth.playDit(running ? 1220 : 520, 0.06, running ? 2 : 1, 0.045, 'sine');
  }

  public announceTargetLock(_targetName: string, _freqDisplay: string) {
    if (!this.isVoiceEnabled) return;
    audioSynth.playDetectorDitPattern('lock');
  }

  public announceFrequencyChange(_freqDisplay: string, _name: string) {
    if (!this.isVoiceEnabled) return;
    audioSynth.playDit(1040, 0.05, 1, 0, 'sine');
  }

  public announceDepth(_depthMeters: number) {
    if (!this.isVoiceEnabled) return;
    audioSynth.playDetectorDitPattern('lock');
  }

  public announceCustomCreated(_name: string, _freqDisplay: string) {
    if (!this.isVoiceEnabled) return;
    audioSynth.playDetectorDitPattern('gold');
  }

  public announceSoymetalMode(active: boolean) {
    if (!this.isVoiceEnabled) return;
    if (active) {
      audioSynth.playDetectorDitPattern('gold');
    } else {
      audioSynth.playDit(720, 0.06, 1, 0, 'sine');
    }
  }

  public announceRodGuidance(active: boolean, _targetName: string, _bearingDeg: number) {
    if (!this.isVoiceEnabled) return;
    audioSynth.playDit(active ? 1160 : 560, 0.06, active ? 2 : 1, 0.05, 'sine');
  }

  public announceUsbDepthSpin(stage: 'start' | 'locked', _depthMeters?: number) {
    if (!this.isVoiceEnabled) return;
    if (stage === 'start') {
      audioSynth.playDit(1280, 0.05, 2, 0.04, 'sine');
    } else {
      audioSynth.playDetectorDitPattern('lock');
    }
  }

  public announceMetalDiscrimination(
    metalType: 'gold' | 'silver' | 'bronze' | 'iron' | 'cavity',
    _vdi: number,
    ironRejected: boolean
  ) {
    if (metalType === 'iron' && ironRejected) {
      return;
    }
    if (!this.isVoiceEnabled) return;
    audioSynth.playMetalDiscriminationTone(metalType, 0.9);
  }

  // Sentinel-2 / Landsat-8-9 Uydu Dıt Sinyalleri
  public announceSatelliteToggle(active: boolean) {
    if (!this.isVoiceEnabled) return;
    audioSynth.playDit(active ? 1480 : 480, 0.055, active ? 2 : 1, 0.045, 'sine');
  }

  public announceOfflineFieldMode(_offline: boolean) {
    if (!this.isVoiceEnabled) return;
    audioSynth.playDit(940, 0.055, 1, 0, 'sine');
  }

  public announceConstellationLock(_name: string, _spec: string, _snr: number, _elevation: number) {
    if (!this.isVoiceEnabled) return;
    audioSynth.playDetectorDitPattern('satellite');
  }

  public announceSpectralBandAnalysis(bandId: string, _bandName: string) {
    if (!this.isVoiceEnabled) return;
    if (bandId === 'thermal_ir') {
      audioSynth.playDetectorDitPattern('cavity');
    } else if (bandId === 'iron_oxide') {
      audioSynth.playDetectorDitPattern('bronze');
    } else {
      audioSynth.playDetectorDitPattern('satellite');
    }
  }

  public announceSatelliteFullReport(
    _constellationLabel: string,
    _bandLabel: string,
    _targetName: string,
    _freqDisplay: string,
    _depthMeters: number,
    _snr: number
  ) {
    if (!this.isVoiceEnabled) return;
    audioSynth.playDetectorDitPattern('lock');
  }

  // Oda üstünde malzeme metal algılandığında özel dıt sinyali
  public announceRoomOverMetal(material: 'gold' | 'silver' | 'bronze' = 'gold') {
    if (!this.isVoiceEnabled) return;
    audioSynth.playRoomOverMetalDit(material, 0.95);
  }

  // Antensiz / Osiloskopsuz Android Arazi Boşluk, Oda ve Metal Dıt Sinyali
  public announceFieldVoidOrMetal(
    kind: 'metal' | 'void_room' | 'room_with_metal' | 'clear',
    _title: string,
    _detail: string,
    material: 'gold' | 'silver' | 'bronze' = 'gold'
  ) {
    if (!this.isVoiceEnabled) return;
    if (kind === 'room_with_metal') {
      audioSynth.playRoomOverMetalDit(material, 0.98);
    } else if (kind === 'metal') {
      audioSynth.playMetalDiscriminationTone(material, 0.95);
    } else if (kind === 'void_room') {
      audioSynth.playMetalDiscriminationTone('cavity', 0.95);
    } else {
      audioSynth.playDit(680, 0.045, 1, 0, 'sine');
    }
  }
}

export const voiceAnnouncer = new VoiceAnnouncer();
