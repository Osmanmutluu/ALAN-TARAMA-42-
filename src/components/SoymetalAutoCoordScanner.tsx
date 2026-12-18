import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LiveGeoLocation, MapAnomaly, TargetPreset } from '../types/detector';
import {
  ALL_SATELLITE_IDS,
  AutoCoordGroundScanResult,
  TACTICAL_SATELLITE_SYSTEMS,
  generateSoymetalCoordScanPlan,
  resolveWrittenFrequencyQueue,
} from '../lib/satelliteSystems';
import { CoordinateDetectionResult } from '../lib/terraEngine';
import { audioSynth } from '../services/audioSynthesizer';
import { bluetoothController } from '../services/bluetoothController';
import {
  CheckCircle2,
  Compass,
  Crosshair,
  MapPin,
  Play,
  Radar,
  RefreshCw,
  Satellite,
  Sparkles,
  Square,
  Zap,
} from 'lucide-react';

interface SoymetalAutoCoordScannerProps {
  allPresets: TargetPreset[];
  liveLocation: LiveGeoLocation | null;
  onUpdateLiveLocation: (loc: LiveGeoLocation) => void;
  selectedSatelliteIds: string[];
  isSolidGroundMode: boolean;
  isVoiceActive: boolean;
  onActivateAllSatellites: () => void;
  onAutoPowerBoostAndApplyPreset: (
    preset: TargetPreset,
    detection: CoordinateDetectionResult,
    pin: MapAnomaly,
    autoSoymetal: boolean
  ) => void;
}

const REGION_SEEDS: Array<{ label: string; lat: number; lng: number }> = [
  { label: 'İç Anadolu (Ankara / Aksaray)', lat: 38.368712, lng: 34.036981 },
  { label: 'Ege (İzmir / Sardes)', lat: 38.488321, lng: 28.040214 },
  { label: 'Marmara (Bursa / İznik)', lat: 40.429015, lng: 29.721452 },
  { label: 'Akdeniz (Antalya / Patara)', lat: 36.261248, lng: 29.314512 },
  { label: 'Karadeniz (Amasya / Hattuşa)', lat: 40.019725, lng: 34.615291 },
];

export const SoymetalAutoCoordScanner: React.FC<SoymetalAutoCoordScannerProps> = ({
  allPresets,
  liveLocation,
  onUpdateLiveLocation,
  selectedSatelliteIds = ALL_SATELLITE_IDS,
  isSolidGroundMode,
  isVoiceActive,
  onActivateAllSatellites,
  onAutoPowerBoostAndApplyPreset,
}) => {
  const [soymetalQuery, setSoymetalQuery] = useState<string>(
    'Altın, Gümüş, Küp Altın, Boşluksuz Toprak, 5.145 kHz, 8.820 kHz'
  );
  const [baseLat, setBaseLat] = useState<string>('38.368712');
  const [baseLng, setBaseLng] = useState<string>('34.036981');
  const [scanRadiusMeters, setScanRadiusMeters] = useState<number>(150);
  const [powerBoostVoltage, setPowerBoostVoltage] = useState<24 | 36 | 48>(48);
  const [seedOffset, setSeedOffset] = useState<number>(1);
  const [isAutoSweeping, setIsAutoSweeping] = useState<boolean>(false);
  const [activeSweepIndex, setActiveSweepIndex] = useState<number>(0);
  const [sweptResults, setSweptResults] = useState<AutoCoordGroundScanResult[]>([]);
  const [lockedResult, setLockedResult] = useState<AutoCoordGroundScanResult | null>(null);
  const [gpsBusy, setGpsBusy] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const sweepTimerRef = useRef<number | null>(null);

  const parsedBaseLat = useMemo(() => {
    const v = parseFloat(baseLat.replace(',', '.'));
    return !isNaN(v) && v >= -90 && v <= 90 ? v : 38.368712;
  }, [baseLat]);

  const parsedBaseLng = useMemo(() => {
    const v = parseFloat(baseLng.replace(',', '.'));
    return !isNaN(v) && v >= -180 && v <= 180 ? v : 34.036981;
  }, [baseLng]);

  const matchedQueue = useMemo(
    () => resolveWrittenFrequencyQueue(soymetalQuery, allPresets),
    [soymetalQuery, allPresets]
  );

  const previewScanPlan = useMemo(
    () =>
      generateSoymetalCoordScanPlan({
        baseLat: parsedBaseLat,
        baseLng: parsedBaseLng,
        radiusMeters: scanRadiusMeters,
        queue: matchedQueue,
        selectedSatelliteIds,
        isSolidGroundMode,
        powerBoostVoltage,
        seedOffset,
      }),
    [
      parsedBaseLat,
      parsedBaseLng,
      scanRadiusMeters,
      matchedQueue,
      selectedSatelliteIds,
      isSolidGroundMode,
      powerBoostVoltage,
      seedOffset,
    ]
  );

  const dispatchScanTargetToSystem = (item: AutoCoordGroundScanResult, playSound: boolean) => {
    const detection: CoordinateDetectionResult = {
      lat: item.lat,
      lng: item.lng,
      detectedKind:
        item.preset.category === 'gumus'
          ? 'gumus'
          : item.preset.category === 'bosluk_oda_tunel' || item.preset.category === 'lahit_mezar'
          ? 'oda_bosluk'
          : item.preset.category === 'oda_ici'
          ? 'oda_ustu_metal'
          : item.preset.category === 'kup_defineler'
          ? 'kup_altin'
          : 'altin',
      typeLabel: `${item.preset.name} (${item.scanStatus})`,
      recommendedPreset: item.preset,
      frequencyDisplay: item.preset.displayFrequency,
      estimatedDepthMeters: item.estimatedDepthMeters,
      metalScore: item.soymetalPurityScore,
      cavityScore: item.cavityStructureScore,
      waterScore: 8,
      feIndex: item.preset.feIndex,
      confidenceScore: item.signalStrengthPercent,
      summaryReason: `${item.activeSatelliteCount} Uydu + ${item.txVoltageV}V/${item.txPowerMw}mW Otomatik Güç Taraması (${item.matchedTerm})`,
    };

    const pin: MapAnomaly = {
      id: `auto-coord-${item.preset.id}`,
      title: `${item.preset.name} [${item.lat.toFixed(5)}, ${item.lng.toFixed(5)}]`,
      lat: item.lat,
      lng: item.lng,
      city: 'Otomatik Soymetal Tarama',
      period: `${item.activeSatelliteCount} Uydu Füzyonu`,
      targetType: item.preset.name,
      targetId: item.preset.id,
      depthMeters: item.estimatedDepthMeters,
      frequency: item.preset.displayFrequency,
      signalStrength: item.signalStrengthPercent,
      feRatio: item.preset.feIndex,
      notes: `${item.txVoltageV}V / ${item.txPowerMw}mW Otomatik Güç · Soymetal %${item.soymetalPurityScore}`,
    };

    onAutoPowerBoostAndApplyPreset(item.preset, detection, pin, item.preset.feIndex <= 10);

    if (bluetoothController.getSnapshot().connected) {
      void bluetoothController.setWirelessRunning(true);
      void bluetoothController.setConductiveOutput(true, item.txVoltageV * 250);
      void bluetoothController.sendFrequencySync(
        item.preset.frequency,
        item.preset.frequencyUnit,
        item.preset.name
      );
    }

    if (playSound && isVoiceActive) {
      if (item.signalStrengthPercent >= 88) {
        audioSynth.playMetalDiscriminationTone('gold', 0.95);
      } else {
        audioSynth.playDit(1180 + (item.signalStrengthPercent % 15) * 20, 0.055, 1, 0, 'sine');
      }
    }
  };

  const dispatchRef = useRef(dispatchScanTargetToSystem);
  dispatchRef.current = dispatchScanTargetToSystem;

  // Sweep interval stepping across ALL matched written frequencies
  useEffect(() => {
    if (!isAutoSweeping || previewScanPlan.length === 0) {
      if (sweepTimerRef.current !== null) {
        window.clearInterval(sweepTimerRef.current);
        sweepTimerRef.current = null;
      }
      return;
    }

    sweepTimerRef.current = window.setInterval(() => {
      setActiveSweepIndex((prev) => {
        const next = prev + 1;
        if (next >= previewScanPlan.length) {
          setIsAutoSweeping(false);
          const strongest = [...previewScanPlan].sort(
            (a, b) => b.signalStrengthPercent - a.signalStrengthPercent
          )[0];
          if (strongest) {
            setLockedResult(strongest);
            dispatchRef.current(strongest, true);
            setStatusMessage(
              `TÜM ${previewScanPlan.length} FREKANS TARANDI! En Güçlü Kilit: ${strongest.preset.name} (${strongest.preset.displayFrequency}) → ${strongest.lat.toFixed(6)}, ${strongest.lng.toFixed(6)} (${strongest.estimatedDepthMeters} m)`
            );
          }
          audioSynth.playSuccessChime();
          return previewScanPlan.length - 1;
        }

        const item = previewScanPlan[next];
        setSweptResults((curr) => [item, ...curr.filter((r) => r.preset.id !== item.preset.id)]);
        dispatchRef.current(item, true);
        return next;
      });
    }, 850);

    return () => {
      if (sweepTimerRef.current !== null) {
        window.clearInterval(sweepTimerRef.current);
        sweepTimerRef.current = null;
      }
    };
  }, [isAutoSweeping, previewScanPlan]);

  const handleGenerateNewCoordinates = () => {
    const nextSeed = seedOffset + 1;
    setSeedOffset(nextSeed);
    const region = REGION_SEEDS[nextSeed % REGION_SEEDS.length];
    const jitterLat = ((Math.sin(nextSeed * 19.3) * 0.0045)).toFixed(6);
    const jitterLng = ((Math.cos(nextSeed * 27.1) * 0.0045)).toFixed(6);
    const newLat = (region.lat + parseFloat(jitterLat)).toFixed(6);
    const newLng = (region.lng + parseFloat(jitterLng)).toFixed(6);
    setBaseLat(newLat);
    setBaseLng(newLng);
    setStatusMessage(
      `Yeni Enlem/Boylam oluşturuldu: ${newLat}° K, ${newLng}° D (${region.label}) — ${previewScanPlan.length} hedef koordinatı güncellendi.`
    );
    audioSynth.playDit(1280, 0.05, 2, 0.035, 'sine');
  };

  const handleUseGpsCenter = () => {
    if (liveLocation) {
      setBaseLat(liveLocation.lat.toFixed(6));
      setBaseLng(liveLocation.lng.toFixed(6));
      setStatusMessage('Canlı GPS konumu tarama merkezi olarak ayarlandı.');
      return;
    }
    if (!('geolocation' in navigator)) {
      handleGenerateNewCoordinates();
      return;
    }
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsBusy(false);
        const latStr = pos.coords.latitude.toFixed(6);
        const lngStr = pos.coords.longitude.toFixed(6);
        setBaseLat(latStr);
        setBaseLng(lngStr);
        onUpdateLiveLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          altitude: pos.coords.altitude,
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp,
        });
        setStatusMessage(`GPS konumu merkez alındı: ${latStr}, ${lngStr}`);
      },
      () => {
        setGpsBusy(false);
        handleGenerateNewCoordinates();
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const handleStartPowerAndGroundScan = () => {
    if (previewScanPlan.length === 0) {
      setStatusMessage('Taramak için en az bir soymetal adı veya frekans değeri yazınız.');
      return;
    }

    onActivateAllSatellites();
    setSeedOffset((s) => s + 1);

    const freshPlan = generateSoymetalCoordScanPlan({
      baseLat: parsedBaseLat,
      baseLng: parsedBaseLng,
      radiusMeters: scanRadiusMeters,
      queue: matchedQueue,
      selectedSatelliteIds: ALL_SATELLITE_IDS,
      isSolidGroundMode,
      powerBoostVoltage,
      seedOffset: seedOffset + 1,
    });

    const firstItem = freshPlan[0];
    setActiveSweepIndex(0);
    setSweptResults([firstItem]);
    setLockedResult(firstItem);
    setIsAutoSweeping(true);
    dispatchScanTargetToSystem(firstItem, true);

    setStatusMessage(
      `${powerBoostVoltage}V / ${firstItem.txPowerMw}mW OTOMATİK GÜÇ VERİLDİ · ${TACTICAL_SATELLITE_SYSTEMS.length} UYDU İLE ${freshPlan.length} FREKANS ÜZERİNDEN YER TARANIYOR...`
    );
  };

  const handleStopScan = () => {
    setIsAutoSweeping(false);
    setStatusMessage('Otomatik çoklu frekans yer taraması durduruldu.');
  };

  const currentSweepItem =
    isAutoSweeping && previewScanPlan[activeSweepIndex]
      ? previewScanPlan[activeSweepIndex]
      : lockedResult || previewScanPlan[0] || null;

  return (
    <div className="instrument-panel rounded-xl p-4 sm:p-5 border border-amber-400/50 bg-gradient-to-br from-[#070b14] via-[#071117] to-[#040811] shadow-2xl flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-3">
          <div
            className={`p-2.5 rounded-xl border ${
              isAutoSweeping
                ? 'bg-amber-400/20 border-amber-300 text-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.45)] animate-pulse'
                : 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
            }`}
          >
            <Radar size={21} />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-tech font-bold uppercase tracking-wider text-slate-100 flex flex-wrap items-center gap-2">
              <span>SOYMETAL YAZ → OTOMATİK ENLEM/BOYLAM OLUŞTUR, GÜÇ VER &amp; YERİ TARA</span>
              <span className="text-[10px] font-mono-code px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400 text-amber-200 font-bold">
                {matchedQueue.length} FREKANS · {TACTICAL_SATELLITE_SYSTEMS.length} UYDU
              </span>
            </h2>
            <p className="text-[11px] font-mono-code text-slate-400">
              Arayacağınız soymetalleri veya frekansları yazın → Sistem enlem/boylamı otomatik üretip bulsun, RF gücünü yükseltsin ve tüm eşleşen frekanslarla yeri tarasın
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleUseGpsCenter}
            className="px-3 py-1.5 rounded-lg bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/50 text-cyan-200 font-tech font-bold text-xs flex items-center gap-1.5 transition"
          >
            <Crosshair size={14} className={gpsBusy ? 'animate-spin' : ''} />
            <span>{gpsBusy ? 'GPS ALINIYOR...' : 'GPS MERKEZ AL'}</span>
          </button>

          <button
            onClick={handleGenerateNewCoordinates}
            className="px-3 py-1.5 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/50 text-emerald-200 font-tech font-bold text-xs flex items-center gap-1.5 transition"
          >
            <RefreshCw size={14} />
            <span>YENİ ENLEM / BOYLAM OLUŞTUR</span>
          </button>
        </div>
      </div>

      {/* Input Controls Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left 7 cols: Soymetal & Frequency Writer + Coordinates & Power Boost */}
        <div className="lg:col-span-7 bg-[#03070f] border border-slate-800 rounded-xl p-3.5 flex flex-col gap-3">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label className="text-[10px] font-mono-code font-bold text-amber-300 uppercase">
                ARAYACAĞIN SOYMETALLERİ VEYA FREKANSLARI YAZ (VİRGÜLLE AYIR):
              </label>
              <span className="text-[10px] font-mono-code text-emerald-400 font-bold">
                Eşleşen: {matchedQueue.length} Frekans
              </span>
            </div>
            <textarea
              rows={2}
              value={soymetalQuery}
              onChange={(e) => setSoymetalQuery(e.target.value)}
              placeholder="Ör: Altın, Gümüş, Platin, Küp Altın, Boşluksuz Toprak, 5.145 kHz, 8.820 kHz, 740 Hz veya TÜM SOYMETALLER"
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-amber-500/40 text-amber-100 font-mono-code text-xs focus:outline-none focus:border-amber-400"
            />
            <div className="flex flex-wrap gap-1.5 mt-1.5 text-[10px] font-tech font-bold">
              {[
                { label: '✨ Altın + Gümüş + Platin', q: 'Altın, Gümüş, Platin' },
                { label: '🟡 Boşluksuz Toprak Soymetal', q: 'Boşluksuz Toprak' },
                { label: '🏺 Küp Altın + Oda Üstü', q: 'Küp Altın, Oda Üstü, Kaya' },
                { label: '⚡ Tüm Soymetaller (%0 Fe)', q: 'TÜM SOYMETALLER' },
                { label: '📡 Hepsi (Tüm Frekanslar)', q: 'HEPSİ' },
              ].map((chip) => (
                <button
                  key={chip.label}
                  onClick={() => setSoymetalQuery(chip.q)}
                  className="px-2 py-1 rounded bg-slate-900 hover:bg-amber-500/20 border border-slate-700 hover:border-amber-400 text-slate-300 hover:text-amber-200 transition"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* Generated Lat / Lng / Radius / Auto Power Controls */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="text-[9px] font-mono-code text-slate-400 block mb-1">
                MERKEZ ENLEM (LAT)
              </label>
              <input
                type="text"
                value={baseLat}
                onChange={(e) => setBaseLat(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-emerald-300 font-mono-code text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="text-[9px] font-mono-code text-slate-400 block mb-1">
                MERKEZ BOYLAM (LNG)
              </label>
              <input
                type="text"
                value={baseLng}
                onChange={(e) => setBaseLng(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-cyan-300 font-mono-code text-xs focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="text-[9px] font-mono-code text-slate-400 block mb-1">
                TARAMA ÇAPI (METRE)
              </label>
              <select
                value={scanRadiusMeters}
                onChange={(e) => setScanRadiusMeters(Number(e.target.value))}
                className="w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-200 font-mono-code text-xs focus:outline-none focus:border-cyan-500"
              >
                <option value={25}>25 Metre</option>
                <option value={150}>150 Metre</option>
                <option value={500}>500 Metre</option>
                <option value={2000}>2.000 Metre</option>
              </select>
            </div>
            <div>
              <label className="text-[9px] font-mono-code text-slate-400 block mb-1">
                OTOMATİK RF GÜÇ
              </label>
              <select
                value={powerBoostVoltage}
                onChange={(e) => setPowerBoostVoltage(Number(e.target.value) as 24 | 36 | 48)}
                className="w-full px-2 py-1.5 rounded bg-slate-950 border border-amber-500/40 text-amber-300 font-mono-code text-xs font-bold focus:outline-none focus:border-amber-400"
              >
                <option value={24}>24V PRO (~2400 mW)</option>
                <option value={36}>36V TURBO (~3700 mW)</option>
                <option value={48}>48V ULTRA (~4950 mW)</option>
              </select>
            </div>
          </div>

          {/* Primary Launch & Stop Action */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {!isAutoSweeping ? (
              <button
                onClick={handleStartPowerAndGroundScan}
                className="w-full py-2.5 px-3 sm:px-4 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 hover:brightness-110 text-slate-950 font-tech font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 text-center whitespace-normal leading-snug shadow-[0_0_22px_rgba(251,191,36,0.45)] transition-all"
              >
                <Zap size={16} className="shrink-0" />
                <span>
                  KOORDİNAT BUL, GÜÇ VER ({powerBoostVoltage}V) &amp; {matchedQueue.length} FREKANSLA YERİ TARA
                </span>
              </button>
            ) : (
              <button
                onClick={handleStopScan}
                className="w-full py-2.5 px-3 sm:px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-tech font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 text-center whitespace-normal leading-snug shadow-[0_0_18px_rgba(244,63,94,0.45)] transition-all"
              >
                <Square size={15} className="shrink-0" />
                <span>
                  TARAMAYI DURDUR ({activeSweepIndex + 1} / {previewScanPlan.length})
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Right 5 cols: Live Ground Scan & Power Telemetry Card */}
        <div className="lg:col-span-5 bg-[#03070f] border border-cyan-500/40 rounded-xl p-3.5 flex flex-col justify-between gap-2.5 font-mono-code">
          {currentSweepItem ? (
            <>
              <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2">
                <div>
                  <span className="text-[9px] text-cyan-400 uppercase font-bold block">
                    {isAutoSweeping ? 'CANLI FREKANS TARAMASI & GÜÇ ÇIKIŞI' : 'EN YÜKSEK KİLİT KOORDİNATI'}
                  </span>
                  <span className="text-sm font-tech font-bold text-amber-300 block">
                    {currentSweepItem.preset.name}
                  </span>
                  <span className="text-[10px] text-emerald-300 block">
                    Eşleşme: &quot;{currentSweepItem.matchedTerm}&quot; · {currentSweepItem.scanStatus}
                  </span>
                </div>
                <span className="px-2 py-1 rounded bg-emerald-950 border border-emerald-500/60 text-emerald-300 font-bold text-xs shrink-0">
                  {currentSweepItem.preset.displayFrequency.split('(')[0].trim()}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 rounded bg-slate-950 border border-slate-800">
                  <span className="text-[9px] text-slate-500 block">BULUNAN ENLEM / BOYLAM</span>
                  <span className="text-cyan-300 font-bold block text-[11px]">
                    {currentSweepItem.lat.toFixed(6)}° K
                  </span>
                  <span className="text-cyan-300 font-bold block text-[11px]">
                    {currentSweepItem.lng.toFixed(6)}° D
                  </span>
                </div>
                <div className="p-2 rounded bg-slate-950 border border-slate-800">
                  <span className="text-[9px] text-slate-500 block">OTOMATİK TX GÜÇ &amp; DERİNLİK</span>
                  <span className="text-amber-300 font-bold block">
                    {currentSweepItem.txVoltageV}V · {currentSweepItem.txPowerMw} mW
                  </span>
                  <span className="text-emerald-400 font-bold block">
                    {currentSweepItem.estimatedDepthMeters} m ({currentSweepItem.estimatedDepthCm} cm)
                  </span>
                </div>
              </div>

              {/* Progress / Sweep Bar */}
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <Satellite size={11} className="text-cyan-400" />
                    {currentSweepItem.activeSatelliteCount} Uydu Kilidi · Yön {currentSweepItem.bearingDeg}°
                  </span>
                  <span className="text-yellow-300 font-bold">
                    Sinyal: %{currentSweepItem.signalStrengthPercent}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 via-emerald-400 to-cyan-400 transition-all duration-300"
                    style={{
                      width: `${
                        isAutoSweeping
                          ? Math.round(((activeSweepIndex + 1) / Math.max(1, previewScanPlan.length)) * 100)
                          : currentSweepItem.signalStrengthPercent
                      }%`,
                    }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-900">
                <span>Soymetal Saflık: <b className="text-emerald-400">%{currentSweepItem.soymetalPurityScore}</b></span>
                <span>Mesafe: <b className="text-amber-300">{currentSweepItem.distanceMeters} m</b></span>
              </div>
            </>
          ) : null}
        </div>
      </div>

      {statusMessage && (
        <div className="px-3.5 py-2 rounded-lg bg-amber-950/50 border border-amber-400/50 text-amber-200 text-xs font-mono-code flex items-center gap-2">
          <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Matched & Swept Frequencies + Generated Lat/Lng Matrix */}
      <div className="bg-[#03070f] rounded-xl border border-slate-800 p-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2 text-xs font-tech font-bold">
          <span className="text-cyan-300 flex items-center gap-1.5 uppercase">
            <MapPin size={14} />
            <span>
              OTOMATİK BULUNAN ENLEM/BOYLAM &amp; TARANAN FREKANS SONUÇLARI ({previewScanPlan.length} NOKTA)
            </span>
          </span>
          <span className="text-[10px] font-mono-code text-slate-400">
            İstediğiniz noktaya tıklayarak koordinata ve frekansa kilitleyin
          </span>
        </div>

        <div className="max-h-[360px] overflow-y-auto pr-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {previewScanPlan.map((item, idx) => {
            const isCurrentlySweeping = isAutoSweeping && idx === activeSweepIndex;
            const isAlreadySwept = sweptResults.some((r) => r.preset.id === item.preset.id);
            const isLocked = lockedResult?.preset.id === item.preset.id && !isAutoSweeping;
            return (
              <div
                key={`${item.preset.id}-${idx}`}
                className={`p-3 rounded-xl border font-mono-code text-[11px] flex flex-col justify-between gap-2 transition ${
                  isCurrentlySweeping
                    ? 'bg-amber-950/50 border-amber-300 ring-1 ring-amber-300/60'
                    : isLocked
                    ? 'bg-emerald-950/40 border-emerald-400'
                    : isAlreadySwept
                    ? 'bg-cyan-950/30 border-cyan-500/50'
                    : 'bg-slate-950/80 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-tech font-bold text-xs sm:text-[13px] text-slate-100 leading-snug break-words whitespace-normal">
                    {item.preset.name}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-cyan-500/60 text-cyan-300 font-bold text-[11px] shrink-0">
                    {item.preset.displayFrequency}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-cyan-200">
                  <span>{item.lat.toFixed(6)}°K, {item.lng.toFixed(6)}°D</span>
                  <span className="text-amber-300 font-bold flex items-center gap-0.5">
                    <Compass size={11} /> {item.bearingDeg}°
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-300">
                  <span>Güç: <b className="text-yellow-300">{item.txVoltageV}V/{item.txPowerMw}mW</b></span>
                  <span>Derinlik: <b className="text-emerald-400">{item.estimatedDepthMeters}m</b></span>
                  <span>Sinyal: <b className="text-cyan-300">%{item.signalStrengthPercent}</b></span>
                </div>

                <button
                  onClick={() => {
                    setIsAutoSweeping(false);
                    setLockedResult(item);
                    dispatchScanTargetToSystem(item, true);
                    setStatusMessage(
                      `Koordinat & Frekans Kilitlendi: ${item.preset.name} (${item.preset.displayFrequency}) → ${item.lat.toFixed(6)}, ${item.lng.toFixed(6)}`
                    );
                  }}
                  className={`w-full py-1 rounded font-tech font-bold text-[10px] uppercase flex items-center justify-center gap-1 transition ${
                    isLocked || isCurrentlySweeping
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-900 hover:bg-amber-400 hover:text-slate-950 text-amber-200 border border-slate-700'
                  }`}
                >
                  {isLocked ? <Sparkles size={11} /> : <Play size={11} />}
                  <span>
                    {isCurrentlySweeping
                      ? 'TARANIYOR...'
                      : isLocked
                      ? 'KİLİTLENDİ & ÇALIŞIYOR ✓'
                      : 'GÜÇ VER & BU KOORDİNATA KİLİTLEN'}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
