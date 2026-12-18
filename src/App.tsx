import React, { useState, useEffect, useRef } from 'react';
import {
  TargetPreset,
  FrequencyUnit,
  WaveformType,
  AntennaType,
  MapAnomaly,
  LiveGeoLocation,
} from './types/detector';
import { TARGET_PRESETS, TURKEY_ANOMALIES } from './data/presets';
import { AndroidHeader, AppTab } from './components/AndroidHeader';
import { RadarDisplay } from './components/RadarDisplay';
import { FrequencyControl } from './components/FrequencyControl';
import { AntennaSimulator } from './components/AntennaSimulator';
import { DepthStrataAnalyzer } from './components/DepthStrataAnalyzer';
import { SubsurfaceArchitectureVisualizer } from './components/SubsurfaceArchitectureVisualizer';
import { GprEmiGeophysicsAnalyzer } from './components/GprEmiGeophysicsAnalyzer';
import { OfflineSatelliteUplink } from './components/OfflineSatelliteUplink';
import { MasterOperationBar } from './components/MasterOperationBar';
import { CreateFrequencyModal } from './components/CreateFrequencyModal';
import { BluetoothConnectModal } from './components/BluetoothConnectModal';
import { LibraryExporterModule } from './components/LibraryExporterModule';
import { CoordinateFieldLauncher } from './components/CoordinateFieldLauncher';
import { SoymetalAutoCoordScanner } from './components/SoymetalAutoCoordScanner';
import { OfflineIndicator } from './components/PWAInstallButton';
import { RadarSatelliteThermalAutoScanPanel } from './components/RadarSatelliteThermalAutoScanPanel';
import { SurferPreciousMapPanel } from './components/SurferPreciousMapPanel';
import { ALL_SATELLITE_IDS } from './lib/satelliteSystems';
import { MathematicalAutoScanResult } from './lib/mathAutoScanEngine';
import { PreciousFieldPoint } from './lib/surferPreciousEngine';
import {
  CoordinateDetectionResult,
  LandsatIndexedPreset,
  SatelliteConstellation,
  haversineDistanceAndBearing,
  indexPresetForLandsat,
  indexPresetForSatellite,
  indexPresetForSentinel,
  convertFrequencyValue,
  convertAllPresetsUnit,
  applyWrittenFrequencyCommand,
} from './lib/terraEngine';
import { audioSynth } from './services/audioSynthesizer';
import { voiceAnnouncer } from './services/voiceAnnouncer';
import { bluetoothController } from './services/bluetoothController';
import {
  Radio,
  Compass,
  MapPin,
  Power,
  Zap,
  Square,
} from 'lucide-react';

export default function App() {
  // Global Application State
  const [activeTab, setActiveTab] = useState<AppTab>('radar_freq');
  const [currentPreset, setCurrentPreset] = useState<TargetPreset>(TARGET_PRESETS[0]);
  const [frequency, setFrequency] = useState<number>(TARGET_PRESETS[0].frequency);
  const [frequencyUnit, setFrequencyUnit] = useState<FrequencyUnit>(TARGET_PRESETS[0].frequencyUnit);
  const [waveform, setWaveform] = useState<WaveformType>(TARGET_PRESETS[0].signalWave);
  const [antennaType, setAntennaType] = useState<AntennaType>('single');
  const [selectedAnomaly, setSelectedAnomaly] = useState<MapAnomaly | null>(null);

  // Android Live GPS & Field Captured Anomalies
  const [liveLocation, setLiveLocation] = useState<LiveGeoLocation | null>(null);
  const [capturedAnomalies, setCapturedAnomalies] = useState<MapAnomaly[]>([]);

  // Master Power, Scan Run, Voice, Soymetal and Custom Frequency States
  const [isDevicePoweredOn, setIsDevicePoweredOn] = useState<boolean>(true);
  const [isScanRunning, setIsScanRunning] = useState<boolean>(true);
  const [isVoiceActive, setIsVoiceActive] = useState<boolean>(true);
  const [isSoymetalActive, setIsSoymetalActive] = useState<boolean>(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [managedBasePresets, setManagedBasePresets] = useState<TargetPreset[]>(() => {
    try {
      const saved = localStorage.getItem('terra_rf_base_presets_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const typedParsed = parsed as TargetPreset[];
          const existingIds = new Set(typedParsed.map((p) => p.id));
          const missingFactory = TARGET_PRESETS.filter((p) => !existingIds.has(p.id));
          if (missingFactory.length === 0) return typedParsed;
          const savedUnits = new Set(typedParsed.map((p) => p.frequencyUnit));
          const normalizedMissing =
            savedUnits.size === 1
              ? convertAllPresetsUnit(missingFactory, typedParsed[0].frequencyUnit, 'convert')
              : missingFactory;
          return [...typedParsed, ...normalizedMissing];
        }
      }
    } catch {
      // Ignore storage access errors
    }
    return TARGET_PRESETS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('terra_rf_base_presets_v2', JSON.stringify(managedBasePresets));
    } catch {
      // Ignore storage quota errors
    }
  }, [managedBasePresets]);

  const [globalUnitSystem, setGlobalUnitSystem] = useState<FrequencyUnit | 'mixed'>(() => {
    const units = new Set(managedBasePresets.map((p) => p.frequencyUnit));
    return units.size === 1 ? managedBasePresets[0].frequencyUnit : 'mixed';
  });

  const [customPresets, setCustomPresets] = useState<TargetPreset[]>(() => {
    try {
      const saved = localStorage.getItem('terra_rf_custom_presets_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed as TargetPreset[];
      }
    } catch {
      // Ignore storage access errors
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('terra_rf_custom_presets_v1', JSON.stringify(customPresets));
    } catch {
      // Ignore storage quota errors
    }
  }, [customPresets]);

  // Satellite, Multi-Satellite Depth Fusion & Offline State
  const [satelliteActive, setSatelliteActive] = useState<boolean>(true);
  const [offlineMode, setOfflineMode] = useState<boolean>(false);
  const [selectedConstellation, setSelectedConstellation] = useState<SatelliteConstellation>('gnss_hybrid');
  const [spectralBand, setSpectralBand] = useState<string>('sentinel_sar');
  const [isLandsatIndexActive, setIsLandsatIndexActive] = useState<boolean>(true);
  const [isSentinelIndexActive, setIsSentinelIndexActive] = useState<boolean>(true);
  const [selectedSatelliteIds, setSelectedSatelliteIds] = useState<string[]>(ALL_SATELLITE_IDS);
  const [isSolidGroundMode, setIsSolidGroundMode] = useState<boolean>(false);

  // Audio Tone Synthesizer State
  const [isAudioActive, setIsAudioActive] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(0.2);

  // Active Coordinate Auto-Detection & Live Field Run State
  const [activeFieldDetection, setActiveFieldDetection] = useState<CoordinateDetectionResult | null>(null);
  const [isFieldRunning, setIsFieldRunning] = useState<boolean>(false);
  const fieldGpsWatchRef = useRef<number | null>(null);
  const lastFieldDitRef = useRef<number>(0);

  // Live Field GPS Watch & Proximity Dıt Guidance while Field Mission Running
  useEffect(() => {
    if (!isFieldRunning || !activeFieldDetection) {
      if (fieldGpsWatchRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(fieldGpsWatchRef.current);
        fieldGpsWatchRef.current = null;
      }
      return;
    }

    if ('geolocation' in navigator) {
      fieldGpsWatchRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const nextLoc: LiveGeoLocation = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            altitude: pos.coords.altitude,
            accuracy: pos.coords.accuracy,
            timestamp: pos.timestamp,
          };
          setLiveLocation(nextLoc);

          if (isVoiceActive) {
            const { distanceMeters } = haversineDistanceAndBearing(
              nextLoc.lat,
              nextLoc.lng,
              activeFieldDetection.lat,
              activeFieldDetection.lng
            );
            const now = Date.now();
            const intervalMs = distanceMeters <= 5 ? 1100 : distanceMeters <= 20 ? 1900 : 3500;
            if (now - lastFieldDitRef.current >= intervalMs) {
              lastFieldDitRef.current = now;
              if (
                distanceMeters <= 8 &&
                (activeFieldDetection.detectedKind === 'oda_ustu_metal' ||
                  activeFieldDetection.detectedKind === 'kup_altin' ||
                  activeFieldDetection.detectedKind === 'kaya_kup')
              ) {
                audioSynth.playRoomOverMetalDit('gold', 0.95);
              } else if (distanceMeters <= 12) {
                audioSynth.playDit(1380, 0.055, 2, 0.045, 'sine');
              } else {
                audioSynth.playDit(980, 0.05, 1, 0, 'sine');
              }
            }
          }
        },
        () => {
          // GPS fallback handled gracefully in UI
        },
        { enableHighAccuracy: true, maximumAge: 2500, timeout: 10000 }
      );
    }

    return () => {
      if (fieldGpsWatchRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(fieldGpsWatchRef.current);
        fieldGpsWatchRef.current = null;
      }
    };
  }, [isFieldRunning, activeFieldDetection, isVoiceActive]);

  // 1. AÇ / KAPA (Master Power Handler)
  const handleTogglePower = () => {
    const next = !isDevicePoweredOn;
    setIsDevicePoweredOn(next);
    if (!next) {
      if (isAudioActive) {
        audioSynth.stopTone();
      }
    } else {
      if (isAudioActive) {
        audioSynth.startTone(frequency, waveform === 'pulse' ? 'square' : waveform);
      }
    }
    voiceAnnouncer.announcePower(next);
  };

  // 2. ÇALIŞTIR / KAPAT (Scan RUN / STOP Handler)
  const handleToggleScan = () => {
    const next = !isScanRunning;
    setIsScanRunning(next);
    if (bluetoothController.getSnapshot().connected) {
      void bluetoothController.setWirelessRunning(next);
    }
    voiceAnnouncer.announceScanState(next);
  };

  // 3. SESLİ (Voice Announcer Toggle)
  const handleToggleVoice = () => {
    const next = !isVoiceActive;
    setIsVoiceActive(next);
    voiceAnnouncer.setVoiceEnabled(next);
  };

  // 4. OLUŞTUR (Custom Frequency Creation Handler)
  const handleCreateCustomPreset = (newPreset: TargetPreset) => {
    setCustomPresets(prev => [newPreset, ...prev]);
    handleSelectPreset(newPreset);
    if (isAudioActive) {
      audioSynth.updateFrequency(newPreset.frequency);
    }
  };

  const handleDeleteCustomPreset = (id: string) => {
    setCustomPresets(prev => prev.filter(p => p.id !== id));
  };

  // 5. SOYMETAL MODU (HEPSİNE UYGULA)
  const handleToggleSoymetal = () => {
    const next = !isSoymetalActive;
    setIsSoymetalActive(next);
    if (next) {
      const soymetalMaster = managedBasePresets.find((p) => p.id === 'soymetal_master');
      if (soymetalMaster && currentPreset.feIndex > 10) {
        setCurrentPreset(soymetalMaster);
        setFrequency(soymetalMaster.frequency);
        setFrequencyUnit(soymetalMaster.frequencyUnit);
        setWaveform(soymetalMaster.signalWave);
        if (isAudioActive) {
          audioSynth.startTone(
            convertFrequencyValue(soymetalMaster.frequency, soymetalMaster.frequencyUnit, 'kHz'),
            'sine'
          );
        }
      }
    }
    voiceAnnouncer.announceSoymetalMode(next);
  };

  // Audio Toggle
  const handleToggleAudio = () => {
    const next = !isAudioActive;
    setIsAudioActive(next);
    if (next) {
      audioSynth.setMuted(false);
      audioSynth.setVolume(volume);
      audioSynth.startTone(
        convertFrequencyValue(frequency, frequencyUnit, 'kHz'),
        waveform === 'pulse' ? 'square' : waveform
      );
    } else {
      audioSynth.stopTone();
      audioSynth.setMuted(true);
    }
  };

  const handleVolumeChange = (vol: number) => {
    setVolume(vol);
    audioSynth.setVolume(vol);
  };

  const handleSelectPreset = (preset: TargetPreset) => {
    setCurrentPreset(preset);
    setFrequency(preset.frequency);
    setFrequencyUnit(preset.frequencyUnit);
    if (preset.signalWave) {
      setWaveform(preset.signalWave);
    }
    if (isAudioActive) {
      audioSynth.startTone(
        convertFrequencyValue(preset.frequency, preset.frequencyUnit, 'kHz'),
        preset.signalWave === 'pulse' ? 'square' : preset.signalWave
      );
    }
    if (bluetoothController.getSnapshot().connected) {
      void bluetoothController.sendFrequencySync(preset.frequency, preset.frequencyUnit, preset.name);
    }
    voiceAnnouncer.announceFrequencyChange(preset.displayFrequency, preset.name);
  };

  const handleChangeFrequency = (freq: number, unit: FrequencyUnit) => {
    setFrequency(freq);
    setFrequencyUnit(unit);
    if (bluetoothController.getSnapshot().connected) {
      void bluetoothController.sendFrequencySync(freq, unit, currentPreset.name);
    }
  };

  // 5b. GLOBAL FREKANS BİRİMİ (Hz / kHz / MHz) & YAZARAK TOPLU FREKANS DEĞİŞTİRME KOMUTU
  const handleChangeGlobalUnitSystem = (unit: FrequencyUnit, mode: 'convert' | 'assign') => {
    const updatedBase = convertAllPresetsUnit(managedBasePresets, unit, mode);
    const updatedCustom = convertAllPresetsUnit(customPresets, unit, mode);
    setManagedBasePresets(updatedBase);
    setCustomPresets(updatedCustom);
    setGlobalUnitSystem(unit);

    const nextFreq =
      mode === 'convert'
        ? convertFrequencyValue(frequency, frequencyUnit, unit)
        : frequency;
    const allUpdated = [...updatedCustom, ...updatedBase];
    const matchingCurrent =
      allUpdated.find((p) => p.id === currentPreset.id) ||
      convertAllPresetsUnit([currentPreset], unit, mode)[0];

    setCurrentPreset(matchingCurrent);
    setFrequency(matchingCurrent.frequency || nextFreq);
    setFrequencyUnit(unit);

    const khz = convertFrequencyValue(nextFreq, unit, 'kHz');
    if (isAudioActive) {
      audioSynth.startTone(khz, waveform === 'pulse' ? 'square' : waveform);
    }
    if (bluetoothController.getSnapshot().connected) {
      void bluetoothController.sendFrequencySync(
        matchingCurrent.frequency,
        unit,
        matchingCurrent.name
      );
    }
  };

  const handleExecuteFrequencyCommand = (
    commandText: string
  ): { summary: string; changedCount: number } => {
    const customIds = new Set(customPresets.map((p) => p.id));
    const combined = [...customPresets, ...managedBasePresets];
    const result = applyWrittenFrequencyCommand(commandText, combined);

    if (result.changedCount > 0) {
      const nextCustom: TargetPreset[] = [];
      const nextBase: TargetPreset[] = [];
      for (const p of result.updatedPresets) {
        if (customIds.has(p.id) || p.id.startsWith('written-')) {
          nextCustom.push(p);
        } else {
          nextBase.push(p);
        }
      }
      setCustomPresets(nextCustom);
      setManagedBasePresets(nextBase.length > 0 ? nextBase : managedBasePresets);

      const units = new Set(result.updatedPresets.map((p) => p.frequencyUnit));
      setGlobalUnitSystem(units.size === 1 ? result.updatedPresets[0].frequencyUnit : 'mixed');

      const activeCandidate =
        result.updatedPresets.find((p) => p.id === currentPreset.id) ||
        result.primaryPreset ||
        result.updatedPresets[0];

      if (activeCandidate) {
        setCurrentPreset(activeCandidate);
        setFrequency(activeCandidate.frequency);
        setFrequencyUnit(activeCandidate.frequencyUnit);
        if (isAudioActive) {
          audioSynth.startTone(
            convertFrequencyValue(activeCandidate.frequency, activeCandidate.frequencyUnit, 'kHz'),
            activeCandidate.signalWave === 'pulse' ? 'square' : activeCandidate.signalWave
          );
        }
        if (bluetoothController.getSnapshot().connected) {
          void bluetoothController.sendFrequencySync(
            activeCandidate.frequency,
            activeCandidate.frequencyUnit,
            activeCandidate.name
          );
        }
      }
    }

    return { summary: result.summary, changedCount: result.changedCount };
  };

  const handleResetPresetsToFactory = () => {
    setManagedBasePresets(TARGET_PRESETS);
    setGlobalUnitSystem('mixed');
    const matching =
      TARGET_PRESETS.find((p) => p.id === currentPreset.id) || TARGET_PRESETS[0];
    setCurrentPreset(matching);
    setFrequency(matching.frequency);
    setFrequencyUnit(matching.frequencyUnit);
  };

  const handleSelectAnomaly = (anomaly: MapAnomaly) => {
    setSelectedAnomaly(anomaly);
    const matchedPreset = [...customPresets, ...managedBasePresets].find(
      (p) => p.id === anomaly.targetId
    );
    if (matchedPreset) {
      handleSelectPreset(matchedPreset);
    }
  };

  // 6. KOORDİNAT ALGILAMA → FREKANSI DEVREYE AL & ARAZİDE ÇALIŞTIR
  const handleLaunchFieldSystem = (detection: CoordinateDetectionResult) => {
    const tunedPreset: TargetPreset = {
      ...detection.recommendedPreset,
      depthMeters: detection.estimatedDepthMeters,
      depthRange: `${Math.max(0.5, detection.estimatedDepthMeters - 0.8).toFixed(1)} - ${(
        detection.estimatedDepthMeters + 1.4
      ).toFixed(1)} Metre`,
    };

    setIsDevicePoweredOn(true);
    setIsScanRunning(true);
    setCurrentPreset(tunedPreset);
    setFrequency(tunedPreset.frequency);
    setFrequencyUnit(tunedPreset.frequencyUnit);
    if (tunedPreset.signalWave) {
      setWaveform(tunedPreset.signalWave);
    }
    if (detection.feIndex <= 10 && detection.detectedKind !== 'oda_bosluk' && detection.detectedKind !== 'su') {
      setIsSoymetalActive(true);
    }

    const fieldPin: MapAnomaly = {
      id: `field-coord-${Date.now()}`,
      title: `Aktif Saha Koordinatı (${detection.typeLabel.split('(')[0].trim()})`,
      lat: detection.lat,
      lng: detection.lng,
      city: 'Kullanıcı Saha Koordinatı',
      period: 'Otomatik Algılama Kilidi',
      targetType: tunedPreset.name,
      targetId: tunedPreset.id,
      depthMeters: detection.estimatedDepthMeters,
      frequency: detection.frequencyDisplay,
      signalStrength: Math.max(detection.metalScore, detection.cavityScore, detection.waterScore),
      feRatio: detection.feIndex,
      notes: `${detection.summaryReason} | Güven: %${detection.confidenceScore}`,
    };

    setCapturedAnomalies((prev) => [fieldPin, ...prev.filter((a) => !a.id.startsWith('field-coord-') || Math.abs(a.lat - detection.lat) > 0.0001 || Math.abs(a.lng - detection.lng) > 0.0001)]);
    setSelectedAnomaly(fieldPin);
    setActiveFieldDetection(detection);
    setIsFieldRunning(true);

    if (isAudioActive) {
      audioSynth.startTone(
        tunedPreset.frequency,
        tunedPreset.signalWave === 'pulse' ? 'square' : tunedPreset.signalWave
      );
    }
  };

  const handleStopFieldSystem = () => {
    setIsFieldRunning(false);
    voiceAnnouncer.announceScanState(false);
  };

  // 6b. SOYMETAL YAZIP OTOMATİK ENLEM/BOYLAM OLUŞTURMA & ÇOKLU FREKANS OTOMATİK GÜÇ TARAMASI
  const handleAutoPowerBoostAndApplyPreset = (
    preset: TargetPreset,
    detection: CoordinateDetectionResult,
    pin: MapAnomaly,
    autoSoymetal: boolean
  ) => {
    setIsDevicePoweredOn(true);
    setIsScanRunning(true);
    setSatelliteActive(true);
    setSelectedConstellation('gnss_hybrid');
    setSelectedSatelliteIds(ALL_SATELLITE_IDS);
    setIsSentinelIndexActive(true);
    setIsLandsatIndexActive(true);
    if (autoSoymetal) {
      setIsSoymetalActive(true);
    }

    setCurrentPreset(preset);
    setFrequency(preset.frequency);
    setFrequencyUnit(preset.frequencyUnit);
    if (preset.signalWave) {
      setWaveform(preset.signalWave);
    }

    setCapturedAnomalies((prev) => [
      pin,
      ...prev.filter((a) => a.id !== pin.id),
    ]);
    setSelectedAnomaly(pin);
    setActiveFieldDetection(detection);
    setIsFieldRunning(true);

    if (isAudioActive) {
      audioSynth.startTone(
        preset.frequency,
        preset.signalWave === 'pulse' ? 'square' : preset.signalWave
      );
    }
  };

  // 6c. 4-BANT (Hz/kHz/MHz/GHz) MATEMATİKSEL OTO TARAMA → SİSTEME & HARİTAYA UYGULAMA
  const handleSyncMathAutoScan = (preset: TargetPreset, scanResult: MathematicalAutoScanResult) => {
    setIsDevicePoweredOn(true);
    setIsScanRunning(true);
    setSatelliteActive(true);
    setCurrentPreset(preset);
    setFrequency(preset.frequency);
    setFrequencyUnit(preset.frequencyUnit);
    if (preset.signalWave) {
      setWaveform(preset.signalWave);
    }
    if (preset.feIndex <= 10) {
      setIsSoymetalActive(true);
    }

    const pin: MapAnomaly = {
      id: `math-scan-${scanResult.matchedItem.code}-${Date.now()}`,
      title: `${scanResult.matchedItem.titleTr} (${scanResult.autoDepthM.toFixed(1)} m)`,
      lat: scanResult.latitude,
      lng: scanResult.longitude,
      city: 'Matematiksel Oto Tarama',
      period: `${scanResult.hzValue}Hz · ${scanResult.khzValue}kHz · ${scanResult.mhzValue}MHz · ${scanResult.ghzValue.toFixed(1)}GHz`,
      targetType: preset.name,
      targetId: preset.id,
      depthMeters: +scanResult.autoDepthM.toFixed(2),
      frequency: preset.displayFrequency,
      signalStrength: scanResult.matchProbabilityPct,
      feRatio: scanResult.matchedItem.feIndex,
      notes: scanResult.exactDepthStatementTr,
    };

    setCapturedAnomalies((prev) => [pin, ...prev.slice(0, 15)]);
    setSelectedAnomaly(pin);
    if (!liveLocation) {
      setLiveLocation({
        lat: scanResult.latitude,
        lng: scanResult.longitude,
        altitude: scanResult.elevationSurfaceM,
        accuracy: 1.5,
        timestamp: Date.now(),
      });
    }

    if (isAudioActive) {
      audioSynth.startTone(
        convertFrequencyValue(preset.frequency, preset.frequencyUnit, 'kHz'),
        preset.signalWave === 'pulse' ? 'square' : preset.signalWave
      );
    }
    if (bluetoothController.getSnapshot().connected) {
      void bluetoothController.sendFrequencySync(preset.frequency, preset.frequencyUnit, preset.name);
    }
    voiceAnnouncer.announceFrequencyChange(preset.displayFrequency, preset.name);
  };

  const handleSelectSurferPreciousTarget = (
    preset: TargetPreset,
    pin: MapAnomaly,
    pt: PreciousFieldPoint
  ) => {
    setIsDevicePoweredOn(true);
    setIsScanRunning(true);
    setSatelliteActive(true);
    setCurrentPreset(preset);
    setFrequency(preset.frequency);
    setFrequencyUnit(preset.frequencyUnit);
    if (preset.signalWave) {
      setWaveform(preset.signalWave);
    }
    if (preset.feIndex <= 10) {
      setIsSoymetalActive(true);
    }
    setCapturedAnomalies((prev) => [pin, ...prev.filter((a) => a.id !== pin.id).slice(0, 15)]);
    setSelectedAnomaly(pin);
    setLiveLocation({
      lat: pt.latitude,
      lng: pt.longitude,
      altitude: liveLocation?.altitude ?? null,
      accuracy: liveLocation?.accuracy ?? 2,
      timestamp: Date.now(),
    });
    if (isAudioActive) {
      audioSynth.startTone(
        convertFrequencyValue(preset.frequency, preset.frequencyUnit, 'kHz'),
        preset.signalWave === 'pulse' ? 'square' : preset.signalWave
      );
    }
    if (bluetoothController.getSnapshot().connected) {
      void bluetoothController.sendFrequencySync(preset.frequency, preset.frequencyUnit, preset.name);
    }
    voiceAnnouncer.announceFrequencyChange(preset.displayFrequency, preset.name);
  };

  // 7. TÜM UYDU SİSTEMLERİNİ SEÇME VE TÜM FREKANSLARA UYGULAMA
  const handleSelectConstellationAndApply = (constellation: SatelliteConstellation) => {
    const idx = indexPresetForSatellite(currentPreset, constellation);
    setIsDevicePoweredOn(true);
    setIsScanRunning(true);
    setSatelliteActive(true);
    setSelectedConstellation(constellation);
    setSpectralBand(idx.recommendedBandId);
    if (constellation === 'sentinel') {
      setIsSentinelIndexActive(true);
    } else if (constellation === 'landsat') {
      setIsLandsatIndexActive(true);
    } else {
      setIsSentinelIndexActive(true);
      setIsLandsatIndexActive(true);
      setSelectedSatelliteIds(ALL_SATELLITE_IDS);
    }
    if (isVoiceActive) {
      audioSynth.playDetectorDitPattern('satellite');
    }
  };

  const handleToggleSentinelIndex = () => {
    const next = !isSentinelIndexActive || selectedConstellation !== 'sentinel';
    setIsSentinelIndexActive(next);
    if (next) {
      const idx = indexPresetForSentinel(currentPreset);
      setIsDevicePoweredOn(true);
      setIsScanRunning(true);
      setSatelliteActive(true);
      setSelectedConstellation('sentinel');
      setSpectralBand(idx.recommendedBandId);
      if (isVoiceActive) {
        audioSynth.playDetectorDitPattern('satellite');
      }
    }
  };

  const handleApplyAllSentinelAndRun = () => {
    const idx = indexPresetForSentinel(currentPreset);
    setIsDevicePoweredOn(true);
    setIsScanRunning(true);
    setSatelliteActive(true);
    setIsSentinelIndexActive(true);
    setSelectedConstellation('sentinel');
    setSpectralBand(idx.recommendedBandId);
  };

  const handleToggleLandsatIndex = () => {
    const next = !isLandsatIndexActive || selectedConstellation !== 'landsat';
    setIsLandsatIndexActive(next);
    if (next) {
      const idx = indexPresetForLandsat(currentPreset);
      setIsDevicePoweredOn(true);
      setIsScanRunning(true);
      setSatelliteActive(true);
      setSelectedConstellation('landsat');
      setSpectralBand(idx.recommendedBandId);
      if (isVoiceActive) {
        audioSynth.playDetectorDitPattern('satellite');
      }
    }
  };

  const handleApplyAndRunLandsatEntry = (entry: LandsatIndexedPreset) => {
    setIsDevicePoweredOn(true);
    setIsScanRunning(true);
    setSatelliteActive(true);
    if (entry.recommendedConstellation === 'sentinel') {
      setIsSentinelIndexActive(true);
    } else {
      setIsLandsatIndexActive(true);
    }
    setSelectedConstellation(entry.recommendedConstellation);
    setSpectralBand(entry.recommendedBandId);
    handleSelectPreset(entry.preset);
  };

  const handleApplyAllLandsatAndRun = () => {
    const idx = indexPresetForLandsat(currentPreset);
    setIsDevicePoweredOn(true);
    setIsScanRunning(true);
    setSatelliteActive(true);
    setIsLandsatIndexActive(true);
    setSelectedConstellation('landsat');
    setSpectralBand(idx.recommendedBandId);
  };

  return (
    <div className="min-h-screen bg-[#06090e] text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-slate-950">
      {/* Android Top Header */}
      <AndroidHeader
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        offlineMode={offlineMode}
        satelliteActive={satelliteActive}
        isAudioActive={isAudioActive}
        onToggleAudio={handleToggleAudio}
        activeSatelliteCount={selectedSatelliteIds.length}
      />

      {/* Main Content Dashboard */}
      <main className="flex-1 w-full max-w-7xl mx-auto p-2.5 sm:p-5 flex flex-col gap-4 sm:gap-5 overflow-x-hidden min-w-0">
        {/* Tactical Cockpit Bar: AÇ/KAPA, ÇALIŞTIR/KAPAT, SOYMETAL, OLUŞTUR, DIT SESİ */}
        <MasterOperationBar
          isDevicePoweredOn={isDevicePoweredOn}
          onTogglePower={handleTogglePower}
          isScanRunning={isScanRunning}
          onToggleScan={handleToggleScan}
          onOpenCreateModal={() => setIsCreateModalOpen(true)}
          isVoiceActive={isVoiceActive}
          onToggleVoice={handleToggleVoice}
          isAudioActive={isAudioActive}
          onToggleAudio={handleToggleAudio}
          isSoymetalActive={isSoymetalActive}
          onToggleSoymetal={handleToggleSoymetal}
          currentPreset={currentPreset}
        />

        {/* Persistent Live Field Coordinate Tracking HUD across all tabs */}
        {isDevicePoweredOn && isFieldRunning && activeFieldDetection && (() => {
          const opLat = liveLocation?.lat ?? activeFieldDetection.lat;
          const opLng = liveLocation?.lng ?? activeFieldDetection.lng;
          const { distanceMeters, bearingDeg, cardinal } = haversineDistanceAndBearing(
            opLat,
            opLng,
            activeFieldDetection.lat,
            activeFieldDetection.lng
          );
          return (
            <div className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-950/90 via-[#04151c] to-cyan-950/80 border border-emerald-400/70 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-code shadow-[0_0_16px_rgba(16,185,129,0.25)]">
              <div className="flex items-center gap-2.5">
                <Zap size={16} className="text-yellow-300 animate-pulse shrink-0" />
                <div>
                  <span className="text-emerald-300 font-tech font-bold uppercase">
                    ARAZİDE AKTİF ÇALIŞIYOR · {activeFieldDetection.typeLabel}
                  </span>
                  <span className="block text-[11px] text-slate-300">
                    Koordinat: {activeFieldDetection.lat.toFixed(6)}° K, {activeFieldDetection.lng.toFixed(6)}° D · Devreye Alınan Frekans:{' '}
                    <b className="text-yellow-300">{activeFieldDetection.frequencyDisplay}</b> ({activeFieldDetection.estimatedDepthMeters} m)
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-1 rounded bg-slate-950/90 border border-cyan-500/40 text-cyan-300 font-bold flex items-center gap-1">
                  <Compass size={12} /> {bearingDeg}° {cardinal}
                </span>
                <span className="px-2 py-1 rounded bg-slate-950/90 border border-amber-500/40 text-amber-300 font-bold flex items-center gap-1">
                  <MapPin size={12} /> {liveLocation ? `${distanceMeters.toFixed(1)} m` : 'GPS Bekleniyor'}
                </span>
                <button
                  onClick={() => setActiveTab('antenna')}
                  className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-tech font-bold text-[11px] flex items-center gap-1 transition"
                >
                  <Radio size={12} /> ÇUBUKTA GÖR
                </button>
                <button
                  onClick={handleStopFieldSystem}
                  className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-tech font-bold text-[11px] flex items-center gap-1 transition"
                >
                  <Square size={11} /> DURDUR
                </button>
              </div>
            </div>
          );
        })()}

        {/* Device Standby Screen if Powered Off */}
        {!isDevicePoweredOn ? (
          <div className="instrument-panel rounded-xl p-10 flex flex-col items-center justify-center text-center gap-5 border border-rose-900/60 bg-[#03060c] min-h-[460px]">
            <div className="p-4 rounded-full bg-rose-950/60 border border-rose-500/60 text-rose-400 shadow-[0_0_30px_rgba(244,63,94,0.3)] animate-pulse">
              <Power size={48} />
            </div>
            <div>
              <h2 className="text-xl font-tech font-bold uppercase tracking-widest text-slate-200">
                CİHAZ GÜÇ KORUMA / BEKLEME MODUNDA (STANDBY)
              </h2>
              <p className="text-xs font-mono-code text-slate-400 max-w-md mx-auto mt-2">
                RF sinyal üreteci, DDS sentezleyici ve 360° radar devresi uyku durumundadır. Cihazı çalıştırmak için aşağıdaki düğmeye veya yukarıdaki AÇ/KAPA anahtarına basınız.
              </p>
            </div>

            <button
              onClick={handleTogglePower}
              className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-tech font-bold uppercase tracking-wider text-sm shadow-[0_0_20px_rgba(16,185,129,0.5)] transition-all hover:scale-105 flex items-center gap-2"
            >
              <Power size={18} />
              <span>CİHAZI AÇ VE ÇALIŞTIR (POWER ON)</span>
            </button>
          </div>
        ) : (
          <>
            {/* TAB 1: 360° Radar & Frequency Control Module (The Core Instrument Panel) */}
            {activeTab === 'radar_freq' && (
              <div className="flex flex-col gap-5">
                {/* Soymetal Prompt -> Auto Lat/Lng Generator & Multi-Frequency Auto-Power Ground Scanner */}
                <SoymetalAutoCoordScanner
                  allPresets={[...customPresets, ...managedBasePresets]}
                  liveLocation={liveLocation}
                  onUpdateLiveLocation={setLiveLocation}
                  selectedSatelliteIds={selectedSatelliteIds}
                  isSolidGroundMode={isSolidGroundMode}
                  isVoiceActive={isVoiceActive}
                  onActivateAllSatellites={() => handleSelectConstellationAndApply('gnss_hybrid')}
                  onAutoPowerBoostAndApplyPreset={handleAutoPowerBoostAndApplyPreset}
                />

                {/* Coordinate Auto-Detection & Field Launcher */}
                <CoordinateFieldLauncher
                  presets={[...customPresets, ...managedBasePresets]}
                  knownAnomalies={[...TURKEY_ANOMALIES, ...capturedAnomalies]}
                  liveLocation={liveLocation}
                  onUpdateLiveLocation={setLiveLocation}
                  activeFieldDetection={activeFieldDetection}
                  isFieldRunning={isFieldRunning}
                  onLaunchFieldSystem={handleLaunchFieldSystem}
                  onStopFieldSystem={handleStopFieldSystem}
                  isVoiceActive={isVoiceActive}
                />

                {/* 360° Radar Visualization Component */}
                <RadarDisplay
                  currentPreset={currentPreset}
                  anomalies={[...TURKEY_ANOMALIES, ...capturedAnomalies]}
                  onSelectAnomaly={handleSelectAnomaly}
                  selectedAnomaly={selectedAnomaly}
                  feRatio={isSoymetalActive ? 0 : currentPreset.feIndex}
                  offlineMode={offlineMode}
                  satelliteUplinkActive={satelliteActive}
                  isScanRunning={isScanRunning}
                  isSoymetalActive={isSoymetalActive}
                  selectedConstellation={selectedConstellation}
                  onSelectConstellation={handleSelectConstellationAndApply}
                />

                {/* Frequency Control Module with Range Slider and Predefined Material Buttons */}
                <FrequencyControl
                  currentPreset={currentPreset}
                  onSelectPreset={handleSelectPreset}
                  frequency={frequency}
                  frequencyUnit={frequencyUnit}
                  onChangeFrequency={handleChangeFrequency}
                  waveform={waveform}
                  onChangeWaveform={setWaveform}
                  feRatio={isSoymetalActive ? 0 : currentPreset.feIndex}
                  isAudioActive={isAudioActive}
                  onToggleAudio={handleToggleAudio}
                  volume={volume}
                  onChangeVolume={handleVolumeChange}
                  customPresets={customPresets}
                  basePresets={managedBasePresets}
                  globalUnitSystem={globalUnitSystem}
                  onChangeGlobalUnitSystem={handleChangeGlobalUnitSystem}
                  onExecuteFrequencyCommand={handleExecuteFrequencyCommand}
                  onResetPresetsToFactory={handleResetPresetsToFactory}
                  isSoymetalActive={isSoymetalActive}
                  onToggleSoymetal={handleToggleSoymetal}
                  isLandsatIndexActive={isLandsatIndexActive}
                  onToggleLandsatIndex={handleToggleLandsatIndex}
                  isSentinelIndexActive={isSentinelIndexActive}
                  onToggleSentinelIndex={handleToggleSentinelIndex}
                  selectedConstellation={selectedConstellation}
                  onSelectConstellation={handleSelectConstellationAndApply}
                />

                {/* 4-Band Mathematical Radar / Satellite / Thermal Auto-Depth Scan Panel */}
                <RadarSatelliteThermalAutoScanPanel
                  liveLocation={liveLocation}
                  onSyncPresetAndScanResult={handleSyncMathAutoScan}
                />

                {/* Subsurface Architectural & Surfer 2D-5D + Location Map Visualizer */}
                <SubsurfaceArchitectureVisualizer
                  currentPreset={currentPreset}
                  selectedSatelliteIds={selectedSatelliteIds}
                  isSolidGroundMode={isSolidGroundMode}
                  onToggleSolidGroundMode={setIsSolidGroundMode}
                  liveLocation={liveLocation}
                  onUpdateLiveLocation={setLiveLocation}
                />

                {/* Interactive Surfer 2D-5D Precious Targets Field Map & GRD/KMZ Exporter */}
                <SurferPreciousMapPanel
                  allPresets={[...customPresets, ...managedBasePresets]}
                  liveLocation={liveLocation}
                  onUpdateLiveLocation={setLiveLocation}
                  onSelectTargetToSystem={handleSelectSurferPreciousTarget}
                />
              </div>
            )}

            {/* TAB 1.5: Dedicated Surfer 2D-5D Precious Metals Field Map & GRD/KMZ */}
            {activeTab === 'surfer_precious' && (
              <div className="flex flex-col gap-5">
                <SurferPreciousMapPanel
                  allPresets={[...customPresets, ...managedBasePresets]}
                  liveLocation={liveLocation}
                  onUpdateLiveLocation={setLiveLocation}
                  onSelectTargetToSystem={(preset, pin, pt) => {
                    handleSelectSurferPreciousTarget(preset, pin, pt);
                    setActiveTab('radar_freq');
                  }}
                />
              </div>
            )}

            {/* TAB 2: Antenna Simulator (Dual / Single Rod) */}
            {activeTab === 'antenna' && (
              <div className="flex flex-col gap-5">
                <AntennaSimulator
                  currentPreset={currentPreset}
                  antennaType={antennaType}
                  onChangeAntennaType={setAntennaType}
                  feRatio={isSoymetalActive ? 0 : currentPreset.feIndex}
                  isScanRunning={isScanRunning}
                  isSoymetalActive={isSoymetalActive}
                />

                <FrequencyControl
                  currentPreset={currentPreset}
                  onSelectPreset={handleSelectPreset}
                  frequency={frequency}
                  frequencyUnit={frequencyUnit}
                  onChangeFrequency={handleChangeFrequency}
                  waveform={waveform}
                  onChangeWaveform={setWaveform}
                  feRatio={isSoymetalActive ? 0 : currentPreset.feIndex}
                  isAudioActive={isAudioActive}
                  onToggleAudio={handleToggleAudio}
                  volume={volume}
                  onChangeVolume={handleVolumeChange}
                  customPresets={customPresets}
                  basePresets={managedBasePresets}
                  globalUnitSystem={globalUnitSystem}
                  onChangeGlobalUnitSystem={handleChangeGlobalUnitSystem}
                  onExecuteFrequencyCommand={handleExecuteFrequencyCommand}
                  onResetPresetsToFactory={handleResetPresetsToFactory}
                  isSoymetalActive={isSoymetalActive}
                  onToggleSoymetal={handleToggleSoymetal}
                  isLandsatIndexActive={isLandsatIndexActive}
                  onToggleLandsatIndex={handleToggleLandsatIndex}
                  isSentinelIndexActive={isSentinelIndexActive}
                  onToggleSentinelIndex={handleToggleSentinelIndex}
                  selectedConstellation={selectedConstellation}
                  onSelectConstellation={handleSelectConstellationAndApply}
                />
              </div>
            )}

            {/* TAB 4: Geological Strata, Subsurface Architecture & Room Count Analyzer */}
            {activeTab === 'depth' && (
              <div className="flex flex-col gap-5">
                <DepthStrataAnalyzer
                  currentPreset={currentPreset}
                  feRatio={isSoymetalActive ? 0 : currentPreset.feIndex}
                  onSelectPreset={handleSelectPreset}
                  selectedSatelliteIds={selectedSatelliteIds}
                  isSolidGroundMode={isSolidGroundMode}
                  onToggleSolidGroundMode={setIsSolidGroundMode}
                />

                <GprEmiGeophysicsAnalyzer
                  currentPreset={currentPreset}
                  onSelectPreset={handleSelectPreset}
                  isVoiceActive={isVoiceActive}
                  selectedSatelliteIds={selectedSatelliteIds}
                />

                <AntennaSimulator
                  currentPreset={currentPreset}
                  antennaType={antennaType}
                  onChangeAntennaType={setAntennaType}
                  feRatio={isSoymetalActive ? 0 : currentPreset.feIndex}
                  isScanRunning={isScanRunning}
                  isSoymetalActive={isSoymetalActive}
                />
              </div>
            )}

            {/* TAB 4.5: Physical GPR Radargram + Multi-Frequency EMI Geophysics */}
            {activeTab === 'gpr_emi' && (
              <div className="flex flex-col gap-5">
                <RadarSatelliteThermalAutoScanPanel
                  liveLocation={liveLocation}
                  onSyncPresetAndScanResult={handleSyncMathAutoScan}
                />

                <GprEmiGeophysicsAnalyzer
                  currentPreset={currentPreset}
                  onSelectPreset={handleSelectPreset}
                  isVoiceActive={isVoiceActive}
                  selectedSatelliteIds={selectedSatelliteIds}
                />
              </div>
            )}

            {/* TAB 5: Multi-Satellite System Selector & Automatic Depth Fusion Manager */}
            {activeTab === 'satellite_manager' && (
              <div className="flex flex-col gap-5">
                <OfflineSatelliteUplink
                  satelliteActive={satelliteActive}
                  onToggleSatellite={setSatelliteActive}
                  offlineMode={offlineMode}
                  onToggleOfflineMode={setOfflineMode}
                  selectedConstellation={selectedConstellation}
                  onSelectConstellation={handleSelectConstellationAndApply}
                  spectralBand={spectralBand}
                  onSelectSpectralBand={setSpectralBand}
                  currentPreset={currentPreset}
                  isVoiceActive={isVoiceActive}
                  allPresets={[...customPresets, ...managedBasePresets]}
                  isLandsatIndexActive={isLandsatIndexActive}
                  onToggleLandsatIndex={setIsLandsatIndexActive}
                  isSentinelIndexActive={isSentinelIndexActive}
                  onToggleSentinelIndex={setIsSentinelIndexActive}
                  onApplyAndRunLandsatEntry={handleApplyAndRunLandsatEntry}
                  onApplyAllLandsatAndRun={handleApplyAllLandsatAndRun}
                  onApplyAllSentinelAndRun={handleApplyAllSentinelAndRun}
                  selectedSatelliteIds={selectedSatelliteIds}
                  onChangeSelectedSatellites={setSelectedSatelliteIds}
                  isSolidGroundMode={isSolidGroundMode}
                  onToggleSolidGroundMode={setIsSolidGroundMode}
                />

                <SubsurfaceArchitectureVisualizer
                  currentPreset={currentPreset}
                  selectedSatelliteIds={selectedSatelliteIds}
                  isSolidGroundMode={isSolidGroundMode}
                  onToggleSolidGroundMode={setIsSolidGroundMode}
                  liveLocation={liveLocation}
                  onUpdateLiveLocation={setLiveLocation}
                />
              </div>
            )}

            {/* TAB 7: Full Software Library & Source Code SDK Exporter */}
            {activeTab === 'library' && (
              <div className="flex flex-col gap-5">
                <LibraryExporterModule
                  currentPreset={currentPreset}
                  isSoymetalActive={isSoymetalActive}
                  isVoiceActive={isVoiceActive}
                  customPresets={customPresets}
                  basePresets={managedBasePresets}
                  onSelectPreset={handleSelectPreset}
                  onOpenCreateModal={() => setIsCreateModalOpen(true)}
                  onDeleteCustomPreset={handleDeleteCustomPreset}
                />
              </div>
            )}
          </>
        )}

        {/* Modal: Serbest Manuel Frekans Oluşturucu */}
        <CreateFrequencyModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onCreatePreset={handleCreateCustomPreset}
        />

        {/* Modal: Bluetooth Bağlantı Arama & Kablosuz Eşleştirme */}
        <BluetoothConnectModal
          currentPreset={currentPreset}
          onSyncScanRunning={setIsScanRunning}
        />
      </main>

      {/* Offline PWA Banner */}
      <OfflineIndicator />

      {/* Rugged Android Field Tablet Bottom Nav Info Bar */}
      <footer className="w-full bg-[#03060a] border-t border-slate-900 py-3 px-4 text-center text-xs font-mono-code text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>TERRA-RF 9000 ULTRA © 2026 · Android PWA &amp; Askeri Jeofizik Sistemi</span>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="text-emerald-400 font-bold">DDS Sentezleyici Aktif</span>
            <span>·</span>
            <span className="text-cyan-400 font-bold">5 km Tarama Menzili</span>
            <span>·</span>
            <span className="text-amber-400 font-bold">100m Metal &amp; Yapı / 1000m Su Derinlik</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
