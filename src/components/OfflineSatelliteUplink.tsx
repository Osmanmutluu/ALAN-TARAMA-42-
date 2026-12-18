import React, { useState, useEffect, useMemo } from 'react';
import { TargetPreset } from '../types/detector';
import { TARGET_PRESETS } from '../data/presets';
import {
  LandsatIndexedPreset,
  SatelliteConstellation,
  indexAllPresetsForSatellite,
  indexPresetForSatellite,
} from '../lib/terraEngine';
import {
  ALL_SATELLITE_IDS,
  SatelliteSystemGroup,
  TACTICAL_SATELLITE_SYSTEMS,
  computeMultiSatelliteDepthFusion,
} from '../lib/satelliteSystems';
import { voiceAnnouncer } from '../services/voiceAnnouncer';
import { audioSynth } from '../services/audioSynthesizer';
import { 
  Satellite, 
  Wifi, 
  WifiOff, 
  Power, 
  HardDrive, 
  RefreshCw, 
  Layers,
  Globe2,
  Volume2,
  Zap,
  CheckCircle2,
  Search,
  Play,
  Sparkles,
  Check,
  Ruler,
} from 'lucide-react';

interface OfflineSatelliteUplinkProps {
  satelliteActive: boolean;
  onToggleSatellite: (active: boolean) => void;
  offlineMode: boolean;
  onToggleOfflineMode: (offline: boolean) => void;
  selectedConstellation: SatelliteConstellation;
  onSelectConstellation: (c: SatelliteConstellation) => void;
  spectralBand: string;
  onSelectSpectralBand: (b: string) => void;
  currentPreset?: TargetPreset;
  isVoiceActive?: boolean;
  allPresets?: TargetPreset[];
  isLandsatIndexActive?: boolean;
  onToggleLandsatIndex?: (active: boolean) => void;
  isSentinelIndexActive?: boolean;
  onToggleSentinelIndex?: (active: boolean) => void;
  onApplyAndRunLandsatEntry?: (entry: LandsatIndexedPreset) => void;
  onApplyAllLandsatAndRun?: (entries: LandsatIndexedPreset[]) => void;
  onApplyAllSentinelAndRun?: (entries: LandsatIndexedPreset[]) => void;
  selectedSatelliteIds?: string[];
  onChangeSelectedSatellites?: (ids: string[]) => void;
  isSolidGroundMode?: boolean;
  onToggleSolidGroundMode?: (solid: boolean) => void;
}

const CONSTELLATIONS = [
  { id: 'sentinel', name: 'Sentinel-2A/2B + S1 SAR (ESA)', sub: '10m MSI SWIR B11/B12 + C-Band SAR Boşluk Radar' },
  { id: 'landsat', name: 'Landsat-8/9 (NASA/USGS)', sub: 'OLI B1-B7 + TIRS B10/B11 Termal IR' },
  { id: 'gnss_hybrid', name: `Tüm Uydu Sistemleri + GNSS Hibrit (${TACTICAL_SATELLITE_SYSTEMS.length} Sistem)`, sub: 'COSMO-1 · VELA-SAR · SAR-Lupe · GEORADAR-DE · ARCH-IR · Kondor-FKA · Razdan' },
] as const;

const SPECTRAL_BANDS = [
  { id: 'rgb_natural', name: 'RGB Doğal Renk', desc: 'Gerçek Uydu Görünümü' },
  { id: 'swir_mineral', name: 'Sentinel B11/B12 & B6/B7', desc: 'Horasan, Taş Duvar & Yapı' },
  { id: 'sentinel_sar', name: '🛰️ Sentinel-1 / SAR-Lupe / Kondor', desc: 'Yeraltı Oda, Tünel & Boşluk Radarı' },
  { id: 'thermal_ir', name: 'KILN-HEAT / ANCIENT-IR / TIRS', desc: 'Termal IR Boşluk & Isı Salınımı' },
  { id: 'iron_oxide', name: 'Fe-Oksit İndeksi B4/B2', desc: 'Demir & Metal Rezonans' },
  { id: 'soymetal_pure', name: '✨ Soymetal (%0 Fe) Boşluksuz', desc: 'Oda Dışı Saf Altın / Gümüş Katmanı' },
  { id: 'siyve_archaeology', name: '🏛️ RUIN-RADAR / TOMBS-SCAN', desc: 'Tümülüs, Kale, Lahit & Mimari Izgara' },
] as const;

export const OfflineSatelliteUplink: React.FC<OfflineSatelliteUplinkProps> = ({
  satelliteActive,
  onToggleSatellite,
  offlineMode,
  onToggleOfflineMode,
  selectedConstellation,
  onSelectConstellation,
  spectralBand,
  onSelectSpectralBand,
  currentPreset,
  isVoiceActive = true,
  allPresets = TARGET_PRESETS,
  isLandsatIndexActive = false,
  onToggleLandsatIndex,
  isSentinelIndexActive = false,
  onToggleSentinelIndex,
  onApplyAndRunLandsatEntry,
  onApplyAllLandsatAndRun,
  onApplyAllSentinelAndRun,
  selectedSatelliteIds = ALL_SATELLITE_IDS,
  onChangeSelectedSatellites,
  isSolidGroundMode = false,
  onToggleSolidGroundMode,
}) => {
  const [cachedTiles, setCachedTiles] = useState<number>(3840);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [satellitePassSeconds, setSatellitePassSeconds] = useState<number>(342);
  const [telemetryElevation, setTelemetryElevation] = useState<number>(68.4);
  const [telemetrySnr, setTelemetrySnr] = useState<number>(48.2);
  const [voiceReportBanner, setVoiceReportBanner] = useState<string | null>(null);
  const [landsatSearch, setLandsatSearch] = useState<string>('');
  const [landsatCatFilter, setLandsatCatFilter] = useState<string>('all');
  const [satSearch, setSatSearch] = useState<string>('');
  const [satGroupFilter, setSatGroupFilter] = useState<'all' | SatelliteSystemGroup>('all');

  const activeTarget = currentPreset || allPresets[0] || TARGET_PRESETS[0];

  const fusionResult = useMemo(
    () => computeMultiSatelliteDepthFusion(activeTarget, selectedSatelliteIds, isSolidGroundMode),
    [activeTarget, selectedSatelliteIds, isSolidGroundMode]
  );

  // Index ALL frequencies in the bank into active satellite system
  const indexedEntries = useMemo<LandsatIndexedPreset[]>(
    () => indexAllPresetsForSatellite(allPresets, selectedConstellation),
    [allPresets, selectedConstellation]
  );

  const currentIndexed = useMemo<LandsatIndexedPreset>(() => {
    return indexPresetForSatellite(activeTarget, selectedConstellation);
  }, [activeTarget, selectedConstellation]);

  const filteredSatellites = useMemo(() => {
    const q = satSearch.trim().toLowerCase();
    return TACTICAL_SATELLITE_SYSTEMS.filter((sat) => {
      const grpOk = satGroupFilter === 'all' || sat.group === satGroupFilter;
      const searchOk =
        !q ||
        sat.name.toLowerCase().includes(q) ||
        sat.shortCode.toLowerCase().includes(q) ||
        sat.bandProfile.toLowerCase().includes(q) ||
        sat.specialty.toLowerCase().includes(q);
      return grpOk && searchOk;
    });
  }, [satSearch, satGroupFilter]);

  const filteredIndexed = useMemo(() => {
    const q = landsatSearch.trim().toLowerCase();
    return indexedEntries.filter((item) => {
      const catOk = landsatCatFilter === 'all' || item.preset.category === landsatCatFilter;
      const searchOk =
        !q ||
        item.preset.name.toLowerCase().includes(q) ||
        item.preset.displayFrequency.toLowerCase().includes(q) ||
        item.landsatBandCode.toLowerCase().includes(q) ||
        item.sentinelBandCode.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [indexedEntries, landsatSearch, landsatCatFilter]);

  // Countdown timer for next satellite pass
  useEffect(() => {
    if (!satelliteActive) return;
    const interval = setInterval(() => {
      setSatellitePassSeconds((prev) => (prev <= 1 ? 580 : prev - 1));
      setTelemetryElevation((prev) => +(prev + (Math.random() * 0.4 - 0.2)).toFixed(1));
      setTelemetrySnr((prev) => +(prev + (Math.random() * 0.6 - 0.3)).toFixed(1));
    }, 1000);
    return () => clearInterval(interval);
  }, [satelliteActive]);

  const handleToggleOneSatellite = (satId: string) => {
    if (!onChangeSelectedSatellites) return;
    const exists = selectedSatelliteIds.includes(satId);
    const next = exists
      ? selectedSatelliteIds.filter((id) => id !== satId)
      : [...selectedSatelliteIds, satId];
    onChangeSelectedSatellites(next.length > 0 ? next : [satId]);
    audioSynth.playDit(exists ? 760 : 1240, 0.045, 1, 0, 'sine');
  };

  const handleApplyAllTacticalSatellites = () => {
    onToggleSatellite(true);
    onSelectConstellation('gnss_hybrid');
    onToggleSentinelIndex?.(true);
    onToggleLandsatIndex?.(true);
    onChangeSelectedSatellites?.(ALL_SATELLITE_IDS);
    onSelectSpectralBand(isSolidGroundMode ? 'soymetal_pure' : 'sentinel_sar');
    setVoiceReportBanner(
      `TÜM ${TACTICAL_SATELLITE_SYSTEMS.length} UYDU SİSTEMİ SEÇİLDİ VE DERİNLİK MOTORUNA UYGULANDI · Net Derinlik: ${fusionResult.estimatedDepthMeters} m (${fusionResult.estimatedDepthCm} cm)`
    );
    audioSynth.playSuccessChime();
  };

  const handleSelectSatGroupAndApply = (group: SatelliteSystemGroup) => {
    const groupIds = TACTICAL_SATELLITE_SYSTEMS.filter((s) => s.group === group).map((s) => s.id);
    onToggleSatellite(true);
    onSelectConstellation('gnss_hybrid');
    onChangeSelectedSatellites?.(groupIds);
    setSatGroupFilter(group);
    setVoiceReportBanner(`${groupIds.length} uydu sistemi seçildi ve otomatik derinlik kalibrasyonuna uygulandı.`);
    audioSynth.playDit(1320, 0.05, 2, 0.035, 'sine');
  };

  const handleSyncOfflineData = () => {
    setIsSyncing(true);
    setTimeout(() => {
      setCachedTiles((prev) => prev + 340);
      setIsSyncing(false);
      audioSynth.playSuccessChime();
      if (isVoiceActive) {
        voiceAnnouncer.speak('Uydu çevrimdışı saha önbellek karoları güncellendi ve doğrulandı.', true);
      }
    }, 1200);
  };

  const handleToggleSatWithVoice = () => {
    const next = !satelliteActive;
    onToggleSatellite(next);
    if (isVoiceActive) {
      voiceAnnouncer.announceSatelliteToggle(next);
    }
  };

  const handleToggleOfflineWithVoice = () => {
    const next = !offlineMode;
    onToggleOfflineMode(next);
    if (isVoiceActive) {
      voiceAnnouncer.announceOfflineFieldMode(next);
    }
  };

  const handleSelectConstellationWithVoice = (c: typeof CONSTELLATIONS[number]) => {
    onToggleSatellite(true);
    onSelectConstellation(c.id);
    const nextIdx = indexPresetForSatellite(activeTarget, c.id);
    onSelectSpectralBand(nextIdx.recommendedBandId);
    if (c.id === 'sentinel') {
      onToggleSentinelIndex?.(true);
    } else if (c.id === 'landsat') {
      onToggleLandsatIndex?.(true);
    } else {
      onToggleSentinelIndex?.(true);
      onToggleLandsatIndex?.(true);
      onChangeSelectedSatellites?.(ALL_SATELLITE_IDS);
    }
    if (isVoiceActive) {
      voiceAnnouncer.announceConstellationLock(c.name, c.sub, telemetrySnr, telemetryElevation);
    }
    setVoiceReportBanner(`${c.name} seçildi ve uygulandı (${telemetrySnr} dB · ${telemetryElevation}°)`);
  };

  const handleSelectBandWithVoice = (band: typeof SPECTRAL_BANDS[number]) => {
    onSelectSpectralBand(band.id);
    if (band.id === 'soymetal_pure') {
      onToggleSolidGroundMode?.(true);
    }
    if (isVoiceActive) {
      voiceAnnouncer.announceSpectralBandAnalysis(band.id, band.name);
    }
    setVoiceReportBanner(`Spektral Filtre: ${band.name} — ${band.desc}`);
  };

  const handleSpeakFullSatelliteReport = () => {
    const activeConst = CONSTELLATIONS.find((c) => c.id === selectedConstellation)?.name || 'Sentinel-2A/2B + S1 SAR';
    const activeBand = SPECTRAL_BANDS.find((b) => b.id === spectralBand)?.name || 'SWIR Mineral';

    setVoiceReportBanner(
      `${activeConst} (${fusionResult.activeSystemCount} Uydu) | ${activeBand} | Derinlik: ${fusionResult.estimatedDepthMeters}m (${fusionResult.estimatedDepthCm} cm) · Soymetal: %${fusionResult.soymetalPurityScore}`
    );

    if (isVoiceActive) {
      voiceAnnouncer.announceSatelliteFullReport(
        activeConst,
        activeBand,
        activeTarget.name,
        activeTarget.displayFrequency,
        fusionResult.estimatedDepthMeters,
        telemetrySnr
      );
    } else {
      audioSynth.playSuccessChime();
    }
  };

  const handleRunAllSentinel = () => {
    const sentinelEntries = indexAllPresetsForSatellite(allPresets, 'sentinel');
    const activeIdx = indexPresetForSatellite(activeTarget, 'sentinel');
    onToggleSatellite(true);
    onSelectConstellation('sentinel');
    onSelectSpectralBand(activeIdx.recommendedBandId);
    onToggleSentinelIndex?.(true);
    onApplyAllSentinelAndRun?.(sentinelEntries);
    setVoiceReportBanner(
      `TÜM ${sentinelEntries.length} FREKANS SENTINEL-2 MSI + SENTINEL-1 SAR'A UYGULANDI VE ÇALIŞTIRILDI · Derinlik: ${fusionResult.estimatedDepthMeters}m`
    );
    if (isVoiceActive) {
      audioSynth.playDetectorDitPattern('satellite');
    } else {
      audioSynth.playSuccessChime();
    }
  };

  const handleRunAllLandsat = () => {
    const landsatEntries = indexAllPresetsForSatellite(allPresets, 'landsat');
    const activeIdx = indexPresetForSatellite(activeTarget, 'landsat');
    onToggleSatellite(true);
    onSelectConstellation('landsat');
    onSelectSpectralBand(activeIdx.recommendedBandId);
    onToggleLandsatIndex?.(true);
    onApplyAllLandsatAndRun?.(landsatEntries);
    setVoiceReportBanner(
      `TÜM ${landsatEntries.length} FREKANS LANDSAT-8/9'A ENDEKSLENDİ VE UYDU SİSTEMİYLE ÇALIŞTIRILDI · Derinlik: ${fusionResult.estimatedDepthMeters}m`
    );
    if (isVoiceActive) {
      audioSynth.playDetectorDitPattern('satellite');
    } else {
      audioSynth.playSuccessChime();
    }
  };

  const handleRunSingleIndexed = (entry: LandsatIndexedPreset) => {
    const targetConstellation = selectedConstellation;
    const tunedEntry = indexPresetForSatellite(entry.preset, targetConstellation);
    onToggleSatellite(true);
    onSelectConstellation(targetConstellation);
    onSelectSpectralBand(tunedEntry.recommendedBandId);
    if (targetConstellation === 'sentinel') {
      onToggleSentinelIndex?.(true);
    } else {
      onToggleLandsatIndex?.(true);
    }
    onApplyAndRunLandsatEntry?.(tunedEntry);
    const activeSummary =
      targetConstellation === 'sentinel' ? tunedEntry.sentinelNetDataSummary : tunedEntry.netDataSummary;
    setVoiceReportBanner(
      `UYDU + DERİNLİK FÜZYONU UYGULANDI: ${tunedEntry.preset.name} (${tunedEntry.preset.displayFrequency}) → ${activeSummary}`
    );
    if (isVoiceActive) {
      audioSynth.playDetectorDitPattern('lock');
    } else {
      audioSynth.playTargetLock();
    }
  };

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}d ${s < 10 ? '0' : ''}${s}s`;
  };

  return (
    <div className="instrument-panel rounded-xl p-4 flex flex-col gap-4 shadow-2xl">
      {/* Header and Master Switches */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-3">
          <div className={`p-2.5 rounded-lg border transition-all ${
            satelliteActive
              ? 'bg-cyan-950/80 border-cyan-500/50 text-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.3)]'
              : 'bg-slate-900 border-slate-800 text-slate-500'
          }`}>
            <Satellite size={22} className={satelliteActive ? 'animate-pulse' : ''} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-tech font-bold uppercase tracking-wider text-slate-100">
                TÜM UYDU SİSTEMLERİ SEÇ, UYGULA &amp; OTOMATİK DERİNLİK ENTEGRASYONU
              </h3>
              <span className={`text-[10px] font-mono-code px-2 py-0.5 rounded font-bold uppercase border ${
                satelliteActive
                  ? 'bg-emerald-950/80 border-emerald-500 text-emerald-400'
                  : 'bg-red-950/80 border-red-800 text-red-400'
              }`}>
                {satelliteActive ? `${fusionResult.activeSystemCount} UYDU AKTİF` : 'UYDU KAPALI (OFF)'}
              </span>
              {isSolidGroundMode && (
                <span className="text-[10px] font-mono-code px-2 py-0.5 rounded font-bold uppercase border bg-yellow-500/20 border-yellow-400 text-yellow-200">
                  ✨ BOŞLUKSUZ TOPRAK SOYMETAL MODU
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 font-mono-code">
              SAR-Lupe 1/2, IRIS-T, GEORADAR-DE, Kondor-FKA, Razdan, ARCH-IR, THERM-DIG, RUIN-SWIR, MOUND-LWIR &amp; {TACTICAL_SATELLITE_SYSTEMS.length} Uydu ile Otomatik Derinlik Hesabı
            </p>
          </div>
        </div>

        {/* Master ON / OFF & Apply All Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleApplyAllTacticalSatellites}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg font-tech font-bold text-xs uppercase tracking-wider transition-all border bg-gradient-to-r from-cyan-400 via-emerald-400 to-amber-300 hover:brightness-110 border-cyan-200 text-slate-950 shadow-[0_0_18px_rgba(34,211,238,0.45)]"
          >
            <Satellite size={15} />
            <span>TÜM UYDULARI SEÇ &amp; UYGULA ({TACTICAL_SATELLITE_SYSTEMS.length})</span>
          </button>

          <button
            onClick={handleRunAllSentinel}
            className="flex items-center gap-2 px-3 py-2 rounded-lg font-tech font-bold text-xs uppercase tracking-wider transition-all border bg-cyan-500/20 hover:bg-cyan-500 text-cyan-200 hover:text-slate-950 border-cyan-400"
          >
            <span>SENTINEL ({indexedEntries.length})</span>
          </button>

          <button
            onClick={handleRunAllLandsat}
            className="flex items-center gap-2 px-3 py-2 rounded-lg font-tech font-bold text-xs uppercase tracking-wider transition-all border bg-amber-500/20 hover:bg-amber-400 text-amber-200 hover:text-slate-950 border-amber-400"
          >
            <Zap size={14} />
            <span>LANDSAT ({indexedEntries.length})</span>
          </button>

          <button
            onClick={handleSpeakFullSatelliteReport}
            disabled={!satelliteActive}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg font-tech font-bold text-xs uppercase tracking-wider transition-all bg-emerald-500 hover:bg-emerald-400 text-slate-950 disabled:opacity-40"
          >
            <Volume2 size={14} />
            <span>DIT TEST</span>
          </button>

          <button
            onClick={handleToggleSatWithVoice}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg font-tech font-bold text-xs uppercase tracking-wider transition-all border ${
              satelliteActive
                ? 'bg-red-600 hover:bg-red-500 border-red-400 text-white'
                : 'bg-cyan-600 hover:bg-cyan-500 border-cyan-400 text-slate-950'
            }`}
          >
            <Power size={14} />
            <span>{satelliteActive ? 'KAPAT' : 'ÇALIŞTIR'}</span>
          </button>

          <button
            onClick={handleToggleOfflineWithVoice}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg font-tech font-bold text-xs uppercase tracking-wider transition-all border ${
              offlineMode
                ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {offlineMode ? <WifiOff size={14} /> : <Wifi size={14} />}
            <span>{offlineMode ? 'OFFLINE' : 'ONLINE'}</span>
          </button>
        </div>
      </div>

      {/* Live Multi-Satellite Depth & Solid Ground Soymetal Fusion HUD */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#04101a] via-[#041417] to-[#08121f] border border-cyan-500/40 flex flex-wrap items-center justify-between gap-3 text-xs font-mono-code">
        <div>
          <span className="text-[10px] text-cyan-400 uppercase font-bold block">
            OTOMATİK UYDU + DERİNLİK FÜZYON ÇIKTISI ({fusionResult.activeSystemCount} SEÇİLİ UYDU):
          </span>
          <span className="text-sm font-tech font-bold text-slate-100">
            {activeTarget.name} ({activeTarget.displayFrequency})
          </span>
          <span className="block text-[11px] text-emerald-300 mt-0.5">
            {fusionResult.classificationLabel} · {fusionResult.layerProfileSummary}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onToggleSolidGroundMode && (
            <button
              onClick={() => {
                onToggleSolidGroundMode(!isSolidGroundMode);
                audioSynth.playDit(1320, 0.05, 1, 0, 'sine');
              }}
              className={`px-3 py-1.5 rounded-lg border font-tech font-bold text-[11px] flex items-center gap-1.5 transition ${
                isSolidGroundMode
                  ? 'bg-yellow-400 border-yellow-200 text-slate-950'
                  : 'bg-slate-950 border-yellow-600/50 text-yellow-200 hover:bg-yellow-950/60'
              }`}
            >
              <Sparkles size={13} />
              <span>{isSolidGroundMode ? 'BOŞLUKSUZ TOPRAK AKTİF' : 'Boşluksuz Toprak Soymetal'}</span>
            </button>
          )}
          <div className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-center">
            <span className="text-[9px] text-slate-500 block">UYDU DERİNLİK</span>
            <span className="text-amber-300 font-bold">
              {fusionResult.estimatedDepthMeters} m ({fusionResult.estimatedDepthCm} cm)
            </span>
          </div>
          <div className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-center">
            <span className="text-[9px] text-slate-500 block">SOYMETAL / GÜVEN</span>
            <span className="text-emerald-400 font-bold">
              %{fusionResult.soymetalPurityScore} / %{fusionResult.depthConfidencePercent}
            </span>
          </div>
          <button
            onClick={() => handleRunSingleIndexed(currentIndexed)}
            className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-tech font-bold text-xs uppercase flex items-center gap-1.5 shadow-[0_0_12px_rgba(16,185,129,0.4)] transition"
          >
            <Play size={13} />
            <span>UYDUDAN ÇALIŞTIR</span>
          </button>
        </div>
      </div>

      {voiceReportBanner && (
        <div className="px-3.5 py-2 rounded-lg bg-cyan-950/70 border border-cyan-500/50 text-cyan-200 text-xs font-mono-code flex items-center gap-2">
          <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
          <span>{voiceReportBanner}</span>
        </div>
      )}

      {/* Full Multi-National & Subsurface Imaging Satellite Matrix Selector */}
      <div className="bg-[#030710] rounded-xl border border-cyan-500/40 p-3.5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          <div>
            <h4 className="text-xs font-tech font-bold uppercase text-cyan-300 flex items-center gap-2">
              <Ruler size={14} />
              <span>
                ASKERİ, SAR, ELINT/SIGINT &amp; YERALTI GÖRÜNTÜLEME UYDU SEÇİCİ ({selectedSatelliteIds.length} / {TACTICAL_SATELLITE_SYSTEMS.length} SEÇİLİ)
              </span>
            </h4>
            <span className="text-[10px] font-mono-code text-slate-400 block">
              İstediğiniz uydu sistemlerini seçip aktif derinlik &amp; soymetal füzyonuna anında uygulayın
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-tech font-bold">
            <button
              onClick={handleApplyAllTacticalSatellites}
              className="px-2.5 py-1 rounded bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition"
            >
              TÜMÜNÜ SEÇ &amp; UYGULA
            </button>
            <button
              onClick={() => handleSelectSatGroupAndApply('yeralti_ir_yapi')}
              className="px-2.5 py-1 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 hover:bg-amber-500 hover:text-slate-950 transition"
            >
              YERALTI IR/RADAR (20)
            </button>
            <button
              onClick={() => handleSelectSatGroupAndApply('alman_nato')}
              className="px-2.5 py-1 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 hover:bg-cyan-500 hover:text-slate-950 transition"
            >
              ALMAN/NATO SAR (20)
            </button>
            <button
              onClick={() => handleSelectSatGroupAndApply('rus_elint_sar')}
              className="px-2.5 py-1 rounded bg-purple-500/20 border border-purple-400/50 text-purple-200 hover:bg-purple-500 hover:text-slate-950 transition"
            >
              RUS/ELINT/RAZDAN (21)
            </button>
            <button
              onClick={() => handleSelectSatGroupAndApply('akdeniz_italyan')}
              className="px-2.5 py-1 rounded bg-rose-500/20 border border-rose-400/50 text-rose-200 hover:bg-rose-500 hover:text-slate-950 transition"
            >
              COSMO/VELA/ROMA (19)
            </button>
          </div>
        </div>

        {/* Satellite Filter Chips & Search */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1 text-[10px] font-tech font-bold">
            {[
              { id: 'all', label: `TÜM SİSTEMLER (${TACTICAL_SATELLITE_SYSTEMS.length})` },
              { id: 'yeralti_ir_yapi', label: 'ARCH-IR / THERM-DIG / RUIN-RADAR (20)' },
              { id: 'alman_nato', label: 'SAR-Lupe / IRIS-T / GEORADAR-DE (20)' },
              { id: 'rus_elint_sar', label: 'Liana-1 / Kondor-FKA / Razdan (21)' },
              { id: 'akdeniz_italyan', label: 'COSMO-1 / IRIDE-X / VELA-SAR (19)' },
              { id: 'sivil_multispektral', label: 'Sentinel / Landsat (2)' },
            ].map((grp) => (
              <button
                key={grp.id}
                onClick={() => setSatGroupFilter(grp.id as typeof satGroupFilter)}
                className={`px-2.5 py-1 rounded border transition ${
                  satGroupFilter === grp.id
                    ? 'bg-cyan-500 border-cyan-300 text-slate-950'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {grp.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search size={12} className="absolute left-2.5 top-2 text-slate-500" />
            <input
              type="text"
              value={satSearch}
              onChange={(e) => setSatSearch(e.target.value)}
              placeholder="Uydu ara (SAR-Lupe, Razdan, KILN-HEAT)..."
              className="w-full pl-7 pr-3 py-1 bg-slate-950 border border-slate-800 rounded text-xs font-mono-code text-slate-200 focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        {/* Interactive Satellite Cards Grid with Live Calculated Depth per Satellite */}
        <div className="max-h-[420px] overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {filteredSatellites.map((sat) => {
            const isSelected = selectedSatelliteIds.includes(sat.id);
            const telemetry = fusionResult.perSatelliteTelemetry.find((t) => t.system.id === sat.id);
            return (
              <button
                key={sat.id}
                onClick={() => handleToggleOneSatellite(sat.id)}
                className={`p-3 rounded-xl border text-left transition flex flex-col justify-between gap-1.5 ${
                  isSelected
                    ? 'bg-cyan-950/40 border-cyan-400 text-cyan-100 shadow-[0_0_10px_rgba(34,211,238,0.2)]'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:border-slate-600'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs sm:text-[13px] font-tech font-bold text-slate-100 break-words whitespace-normal leading-snug">
                    {sat.name}
                  </span>
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center shrink-0 mt-0.5 border ${
                      isSelected
                        ? 'bg-cyan-400 border-cyan-300 text-slate-950'
                        : 'bg-slate-900 border-slate-700 text-transparent'
                    }`}
                  >
                    <Check size={11} />
                  </span>
                </div>

                <span className="text-[11px] font-mono-code text-cyan-300 break-words leading-snug">
                  {sat.wavelengthOrFreq} · Maks {sat.maxDepthMeters}m
                </span>
                <span className="text-[11px] font-mono-code text-slate-300 break-words leading-snug">
                  {sat.specialty}
                </span>

                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-mono-code pt-1.5 border-t border-slate-800/80">
                  <span className="text-amber-300 font-bold">
                    Derinlik: {telemetry ? `${telemetry.depthMeters}m` : `${sat.maxDepthMeters}m`}
                  </span>
                  <span className="text-emerald-400 font-bold">
                    Soymetal: %{sat.soymetalSensitivity}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Grid: Constellation Quick Switcher, Spectral Bands, Offline Storage */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono-code">
        <div className="bg-[#03060a] p-3 rounded-lg border border-slate-800/80 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-1 text-slate-400 text-[11px] mb-2 uppercase font-semibold">
              <span className="flex items-center gap-1.5">
                <Globe2 size={13} className="text-cyan-400" />
                <span>Uydu Sistemi Seç &amp; Uygula</span>
              </span>
              <span className="text-emerald-400 font-mono-code font-bold">
                {fusionResult.activeSystemCount} SATELLITE FIX
              </span>
            </div>

            <div className="space-y-2">
              {CONSTELLATIONS.map((c) => {
                const isSelected = selectedConstellation === c.id && satelliteActive;
                return (
                  <button
                    key={c.id}
                    onClick={() => handleSelectConstellationWithVoice(c)}
                    className={`w-full p-2.5 rounded-lg text-left transition-colors border flex flex-wrap items-center justify-between gap-2 ${
                      isSelected
                        ? 'border-cyan-400 bg-cyan-950/50 text-cyan-100 font-bold shadow-[0_0_10px_rgba(34,211,238,0.2)]'
                        : 'border-slate-800/80 bg-slate-950/60 text-slate-300 hover:text-slate-100 hover:border-cyan-700/60'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold break-words leading-snug">{c.name}</div>
                      <div className="text-[11px] text-slate-400 break-words leading-snug mt-0.5">{c.sub}</div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-tech font-bold shrink-0 ${
                        isSelected
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-slate-900 border border-slate-700 text-cyan-300'
                      }`}
                    >
                      {isSelected ? 'UYGULANDI ✓' : 'SEÇ & UYGULA'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-2 pt-2 border-t border-slate-900 flex justify-between text-[11px] text-slate-400">
            <span>Yörünge Geçişi:</span>
            <span className="text-cyan-300 font-bold">{formatSeconds(satellitePassSeconds)}</span>
          </div>
        </div>

        {/* Spectral Band Selector */}
        <div className="bg-[#03060a] p-3 rounded-lg border border-slate-800/80">
          <div className="flex items-center justify-between text-slate-400 text-[11px] mb-2 uppercase font-semibold">
            <span className="flex items-center gap-1.5">
              <Layers size={13} className="text-emerald-400" />
              <span>Spektral &amp; Görüntüleme Katmanları</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {SPECTRAL_BANDS.map((band) => (
              <button
                key={band.id}
                onClick={() => handleSelectBandWithVoice(band)}
                disabled={!satelliteActive}
                className={`p-2.5 rounded-lg text-left transition-colors border ${
                  spectralBand === band.id && satelliteActive
                    ? 'border-emerald-500 bg-emerald-950/40 text-emerald-200 font-bold'
                    : 'border-slate-800/80 bg-slate-950/60 text-slate-300 hover:text-slate-100 disabled:opacity-50'
                }`}
              >
                <div className="text-[11px] font-bold break-words leading-snug">{band.name}</div>
                <div className="text-[10px] text-slate-400 break-words leading-snug mt-0.5">{band.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Offline Cache & Telemetry Details */}
        <div className="bg-[#03060a] p-3 rounded-lg border border-slate-800/80 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-400 text-[10px] mb-2 uppercase font-semibold">
              <span className="flex items-center gap-1.5">
                <HardDrive size={13} className="text-amber-400" />
                <span>İnternetsiz Yerel Depolama</span>
              </span>
              <span className={offlineMode ? 'text-amber-400 font-bold' : 'text-slate-500'}>
                {offlineMode ? 'OFFLINE MODU AÇIK' : 'ONLINE MOD'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[10px] bg-slate-950 p-2.5 rounded border border-slate-900 mb-2">
              <div>
                <span className="text-slate-500 block">Önbellek Karoları:</span>
                <span className="text-amber-300 font-bold">{cachedTiles} Karo</span>
              </div>
              <div>
                <span className="text-slate-500 block">Endeksli Frekans:</span>
                <span className="text-emerald-400 font-bold">{indexedEntries.length} Hedef</span>
              </div>
              <div>
                <span className="text-slate-500 block">Yükseklik / SNR:</span>
                <span className="text-cyan-400 font-bold">{telemetryElevation}° / {telemetrySnr}dB</span>
              </div>
              <div>
                <span className="text-slate-500 block">Konum Hassasiyeti:</span>
                <span className="text-emerald-400 font-bold">±0.15 Metre</span>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-900 flex items-center justify-between text-[10px]">
            <span className="text-slate-400">Otomatik Derinlik Füzyonu</span>
            <button
              onClick={handleSyncOfflineData}
              disabled={isSyncing}
              className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-cyan-400 rounded border border-slate-800 flex items-center gap-1 transition-colors disabled:opacity-50"
            >
              <RefreshCw size={11} className={isSyncing ? 'animate-spin' : ''} />
              <span>{isSyncing ? 'Senkronize...' : 'Önbellek Güncelle'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Full Spectral Index Directory across all frequencies */}
      <div className="bg-[#03060a] rounded-xl border border-slate-800 p-3 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div>
            <span className="text-xs font-tech font-bold uppercase text-cyan-300">
              UYDU SİSTEMİ + DERİNLİK ENDEKS TABLOSU ({filteredIndexed.length} / {indexedEntries.length})
            </span>
            <span className="block text-[10px] font-mono-code text-slate-400">
              Boşluksuz toprak soymetalleri ve tüm derinlik frekanslarını aktif uydu grubuyla doğrudan çalıştırın
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={12} className="absolute left-2.5 top-2 text-slate-500" />
              <input
                type="text"
                value={landsatSearch}
                onChange={(e) => setLandsatSearch(e.target.value)}
                placeholder="Frekans ara (Boşluksuz, Altın, Küp)..."
                className="pl-7 pr-3 py-1 bg-slate-950 border border-slate-800 rounded text-xs font-mono-code text-slate-200 focus:outline-none focus:border-cyan-500 w-56 sm:w-64"
              />
            </div>

            <select
              value={landsatCatFilter}
              onChange={(e) => setLandsatCatFilter(e.target.value)}
              className="px-2 py-1 bg-slate-950 border border-slate-800 rounded text-xs font-mono-code text-slate-300 focus:outline-none focus:border-cyan-500"
            >
              <option value="all">Tüm Kategoriler ({indexedEntries.length})</option>
              <option value="soymetal">Soymetal / Boşluksuz Toprak (%0 Fe)</option>
              <option value="altin">Altın &amp; Sikke</option>
              <option value="gumus">Gümüş</option>
              <option value="kup_defineler">Küp Defineler</option>
              <option value="oda_ici">Oda İçi</option>
              <option value="bosluk_oda_tunel">Tümülüs / Höyük / Oda</option>
              <option value="kuyu_yapilar">Kuyular &amp; Sarnıç</option>
              <option value="heykel">Heykeller</option>
              <option value="mucevher">Mücevher</option>
              <option value="su_hidroloji">Su Damarları</option>
              <option value="tuzak_gaz">Tuzak &amp; Gaz</option>
            </select>
          </div>
        </div>

        <div className="max-h-72 overflow-y-auto pr-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
          {filteredIndexed.map((entry) => {
            const isActive = currentIndexed.preset.id === entry.preset.id;
            const entryFusion = computeMultiSatelliteDepthFusion(
              entry.preset,
              selectedSatelliteIds,
              isSolidGroundMode
            );
            return (
              <div
                key={entry.preset.id}
                className={`p-2.5 rounded-lg border font-mono-code text-[10px] flex flex-col justify-between gap-1.5 transition ${
                  isActive
                    ? 'bg-emerald-950/40 border-emerald-400 text-emerald-100 ring-1 ring-emerald-400/50'
                    : 'bg-slate-950/80 border-slate-800/90 text-slate-300 hover:border-cyan-500/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-tech font-bold text-xs text-slate-100 leading-tight">
                    {entry.preset.name}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-cyan-950 border border-cyan-600/50 text-cyan-300 font-bold shrink-0">
                    {entry.preset.displayFrequency.split('(')[0].trim()}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[9px] text-slate-400">
                  <span>Uydu: <b className="text-cyan-300">{entryFusion.activeSystemCount}</b></span>
                  <span>Saflık: <b className="text-emerald-400">%{entryFusion.soymetalPurityScore}</b></span>
                  <span>Derinlik: <b className="text-amber-300">{entryFusion.estimatedDepthMeters}m ({entryFusion.estimatedDepthCm}cm)</b></span>
                </div>

                <button
                  onClick={() => handleRunSingleIndexed(entry)}
                  className={`w-full py-1 rounded font-tech font-bold text-[10px] uppercase flex items-center justify-center gap-1 transition ${
                    isActive
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-900 hover:bg-cyan-500 hover:text-slate-950 text-cyan-300 border border-slate-700'
                  }`}
                >
                  <Play size={11} />
                  <span>{isActive ? 'UYDUDA ÇALIŞIYOR ✓' : 'SEÇİLİ UYDULARLA ÇALIŞTIR'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
