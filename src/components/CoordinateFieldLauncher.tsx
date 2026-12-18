import React, { useState, useMemo } from 'react';
import { MapAnomaly, TargetPreset, LiveGeoLocation } from '../types/detector';
import {
  CoordinateDetectionResult,
  analyzeCoordinateTarget,
  haversineDistanceAndBearing,
  parseSingleCoordinateInput,
} from '../lib/terraEngine';
import { audioSynth } from '../services/audioSynthesizer';
import {
  Crosshair,
  MapPin,
  Play,
  Square,
  Radio,
  Compass,
  Zap,
  Volume2,
  CheckCircle2,
} from 'lucide-react';

interface CoordinateFieldLauncherProps {
  presets: TargetPreset[];
  knownAnomalies: MapAnomaly[];
  liveLocation: LiveGeoLocation | null;
  onUpdateLiveLocation: (loc: LiveGeoLocation) => void;
  activeFieldDetection: CoordinateDetectionResult | null;
  isFieldRunning: boolean;
  onLaunchFieldSystem: (result: CoordinateDetectionResult) => void;
  onStopFieldSystem: () => void;
  isVoiceActive: boolean;
}

export const CoordinateFieldLauncher: React.FC<CoordinateFieldLauncherProps> = ({
  presets,
  knownAnomalies,
  liveLocation,
  onUpdateLiveLocation,
  activeFieldDetection,
  isFieldRunning,
  onLaunchFieldSystem,
  onStopFieldSystem,
  isVoiceActive,
}) => {
  const [quickCoordInput, setQuickCoordInput] = useState<string>('39.920845, 32.854120');
  const [latInput, setLatInput] = useState<string>('39.920845');
  const [lngInput, setLngInput] = useState<string>('32.854120');
  const [hintInput, setHintInput] = useState<string>('');
  const [manualDepthInput, setManualDepthInput] = useState<string>('');
  const [gpsLoading, setGpsLoading] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const parsedLat = parseFloat(latInput.replace(',', '.'));
  const parsedLng = parseFloat(lngInput.replace(',', '.'));
  const isValidCoords =
    !isNaN(parsedLat) &&
    !isNaN(parsedLng) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180;

  const manualDepth = parseFloat(manualDepthInput.replace(',', '.'));

  // Live automatic coordinate analysis (Metal / Boşluk / Oda Üstü Metal / Su -> Target Frequency)
  const previewDetection = useMemo<CoordinateDetectionResult | null>(() => {
    if (!isValidCoords) return null;
    return analyzeCoordinateTarget({
      lat: parsedLat,
      lng: parsedLng,
      hintText: hintInput,
      manualDepthMeters: !isNaN(manualDepth) && manualDepth > 0 ? manualDepth : undefined,
      presets,
      knownAnomalies,
    });
  }, [isValidCoords, parsedLat, parsedLng, hintInput, manualDepth, presets, knownAnomalies]);

  const handleQuickInputChange = (val: string) => {
    setQuickCoordInput(val);
    const parsed = parseSingleCoordinateInput(val);
    if (parsed) {
      setLatInput(parsed.lat.toFixed(6));
      setLngInput(parsed.lng.toFixed(6));
      if (parsed.hintText) {
        setHintInput(parsed.hintText);
      }
    }
  };

  const handleUseDeviceGps = () => {
    if (liveLocation) {
      const latStr = liveLocation.lat.toFixed(6);
      const lngStr = liveLocation.lng.toFixed(6);
      setLatInput(latStr);
      setLngInput(lngStr);
      setQuickCoordInput(`${latStr}, ${lngStr}`);
      setNotice('Cihaz canlı GPS koordinatı yüklendi.');
      setTimeout(() => setNotice(null), 4000);
      return;
    }

    if (!('geolocation' in navigator)) {
      setNotice('Bu cihaz GPS konum servisini desteklemiyor; koordinatı elle girebilirsiniz.');
      setTimeout(() => setNotice(null), 4000);
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        const latStr = pos.coords.latitude.toFixed(6);
        const lngStr = pos.coords.longitude.toFixed(6);
        setLatInput(latStr);
        setLngInput(lngStr);
        setQuickCoordInput(`${latStr}, ${lngStr}`);
        onUpdateLiveLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          altitude: pos.coords.altitude,
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp,
        });
        setNotice(`Canlı GPS alındı (±${Math.round(pos.coords.accuracy)} m).`);
        setTimeout(() => setNotice(null), 4000);
      },
      () => {
        setGpsLoading(false);
        setNotice('GPS konumu alınamadı; koordinatı yukarıdaki kutuya yazabilirsiniz.');
        setTimeout(() => setNotice(null), 4000);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const emitDetectionDit = (det: CoordinateDetectionResult) => {
    if (!isVoiceActive) return;
    if (det.detectedKind === 'oda_ustu_metal' || det.detectedKind === 'kup_altin' || det.detectedKind === 'kaya_kup') {
      audioSynth.playRoomOverMetalDit('gold', 0.96);
    } else if (det.detectedKind === 'gumus') {
      audioSynth.playMetalDiscriminationTone('silver', 0.95);
    } else if (det.detectedKind === 'oda_bosluk') {
      audioSynth.playMetalDiscriminationTone('cavity', 0.95);
    } else if (det.detectedKind === 'altin') {
      audioSynth.playMetalDiscriminationTone('gold', 0.95);
    } else {
      audioSynth.playDit(960, 0.065, 2, 0.05, 'sine');
    }
  };

  const handleLoadAndRun = () => {
    if (!previewDetection) {
      setNotice('Geçerli bir Enlem ve Boylam koordinatı giriniz.');
      return;
    }
    emitDetectionDit(previewDetection);
    onLaunchFieldSystem(previewDetection);
    setNotice(
      `Sistem yüklendi ve arazide çalıştırıldı: ${previewDetection.typeLabel} → ${previewDetection.frequencyDisplay}`
    );
    setTimeout(() => setNotice(null), 6000);
  };

  // Distance & bearing to launched coordinate (if liveLocation available)
  const liveGuidance = useMemo(() => {
    if (!activeFieldDetection) return null;
    const opLat = liveLocation?.lat ?? activeFieldDetection.lat;
    const opLng = liveLocation?.lng ?? activeFieldDetection.lng;
    return haversineDistanceAndBearing(
      opLat,
      opLng,
      activeFieldDetection.lat,
      activeFieldDetection.lng
    );
  }, [activeFieldDetection, liveLocation]);

  return (
    <div className="instrument-panel rounded-xl p-4 sm:p-5 border border-emerald-500/40 bg-gradient-to-br from-[#040a14] via-[#041114] to-[#05080f] shadow-2xl flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 pb-3">
        <div className="flex items-center gap-3">
          <div
            className={`p-2.5 rounded-xl border ${
              isFieldRunning
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.4)] animate-pulse'
                : 'bg-cyan-950/70 border-cyan-500/50 text-cyan-300'
            }`}
          >
            <Radio size={20} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-tech font-bold uppercase tracking-wider text-slate-100">
                KOORDİNAT OTOMATİK ALGILAMA &amp; ARAZİDE ÇALIŞTIR (SİSTEMİ YÜKLE)
              </h2>
              <span
                className={`text-[10px] font-mono-code px-2 py-0.5 rounded font-bold border ${
                  isFieldRunning
                    ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                    : 'bg-slate-900 text-cyan-300 border-cyan-500/40'
                }`}
              >
                {isFieldRunning ? 'ARAZİDE DEVREDE (ÇALIŞIYOR)' : 'KOORDİNAT HAZIR'}
              </span>
            </div>
            <p className="text-[11px] font-mono-code text-slate-400">
              Koordinatı girin → Metal / Oda Üstü Metal / Boşluk otomatik algılansın → Uygun frekans devreye girip arazide çalışsın
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleUseDeviceGps}
            className="px-3 py-1.5 rounded-lg bg-cyan-950/80 hover:bg-cyan-900/80 border border-cyan-500/50 text-cyan-200 font-tech font-bold text-xs flex items-center gap-1.5 transition"
          >
            <Crosshair size={14} className={gpsLoading ? 'animate-spin' : ''} />
            <span>{gpsLoading ? 'GPS ALINIYOR...' : "GPS'TEN KOORDİNAT AL"}</span>
          </button>

          {isFieldRunning && (
            <button
              onClick={onStopFieldSystem}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-tech font-bold text-xs flex items-center gap-1.5 transition"
            >
              <Square size={13} />
              <span>ARAZİ ÇALIŞMASINI DURDUR</span>
            </button>
          )}
        </div>
      </div>

      {/* Coordinate Inputs + Auto-Detection Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left 7 Cols: Input Controls */}
        <div className="lg:col-span-7 bg-[#03060d] border border-slate-800 rounded-xl p-3.5 flex flex-col gap-3">
          <div>
            <label className="text-[10px] font-mono-code text-emerald-300 block mb-1 font-bold">
              TEK SATIR KOORDİNAT GİRİŞİ (ENLEM, BOYLAM + İSTEĞE BAĞLI METAL/BOŞLUK NOTU)
            </label>
            <input
              type="text"
              value={quickCoordInput}
              onChange={(e) => handleQuickInputChange(e.target.value)}
              placeholder="Ör: 39.920845, 32.854120 veya 38.4237, 27.1428 Oda Altın"
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100 font-mono-code text-xs focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="text-[9px] font-mono-code text-slate-400 block mb-1">ENLEM (LAT)</label>
              <input
                type="text"
                value={latInput}
                onChange={(e) => {
                  setLatInput(e.target.value);
                  setQuickCoordInput(`${e.target.value}, ${lngInput}${hintInput ? ` ${hintInput}` : ''}`);
                }}
                className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-emerald-300 font-mono-code text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="text-[9px] font-mono-code text-slate-400 block mb-1">BOYLAM (LNG)</label>
              <input
                type="text"
                value={lngInput}
                onChange={(e) => {
                  setLngInput(e.target.value);
                  setQuickCoordInput(`${latInput}, ${e.target.value}${hintInput ? ` ${hintInput}` : ''}`);
                }}
                className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-cyan-300 font-mono-code text-xs focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="text-[9px] font-mono-code text-slate-400 block mb-1">HEDEF İPUCU (OPSİYONEL)</label>
              <input
                type="text"
                value={hintInput}
                onChange={(e) => setHintInput(e.target.value)}
                placeholder="Oto (Metal/Oda)"
                className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-amber-200 font-mono-code text-xs focus:outline-none focus:border-amber-500"
              />
            </div>
            <div>
              <label className="text-[9px] font-mono-code text-slate-400 block mb-1">DERİNLİK (OTO / m)</label>
              <input
                type="text"
                value={manualDepthInput}
                onChange={(e) => setManualDepthInput(e.target.value)}
                placeholder="Oto (m)"
                className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-200 font-mono-code text-xs focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              onClick={handleLoadAndRun}
              disabled={!previewDetection}
              className="flex-1 min-w-[230px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-cyan-400 hover:brightness-110 text-slate-950 font-tech font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(16,185,129,0.45)] transition-all disabled:opacity-40"
            >
              <Zap size={16} />
              <span>ALGILA, FREKANSI DEVREYE AL &amp; ARAZİDE ÇALIŞTIR</span>
            </button>

            {previewDetection && (
              <button
                onClick={() => emitDetectionDit(previewDetection)}
                className="py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 font-tech font-bold text-xs flex items-center gap-1.5 transition"
                title="Bu hedef sınıfının dıt sinyalini dinle"
              >
                <Volume2 size={14} />
                <span>DIT TEST</span>
              </button>
            )}
          </div>
        </div>

        {/* Right 5 Cols: Automatic Signal Detection Result & Frequency Assignment */}
        <div className="lg:col-span-5 bg-[#03060d] border border-cyan-500/30 rounded-xl p-3.5 flex flex-col justify-between gap-2.5">
          {previewDetection ? (
            <>
              <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2">
                <div>
                  <span className="text-[9px] font-mono-code text-slate-400 uppercase block">
                    OTOMATİK ALGILANAN HEDEF SINIFI
                  </span>
                  <span className="text-sm font-tech font-bold text-amber-300 block">
                    {previewDetection.typeLabel}
                  </span>
                </div>
                <span className="text-xs font-mono-code px-2 py-1 rounded bg-emerald-950 border border-emerald-500/60 text-emerald-300 font-bold shrink-0">
                  {previewDetection.frequencyDisplay.split('(')[0].trim()}
                </span>
              </div>

              {/* Signal Bars: Metal / Boşluk / Su */}
              <div className="space-y-1.5 font-mono-code text-[10px]">
                <div className="flex items-center gap-2">
                  <span className="w-24 text-yellow-300 font-bold">METAL İNDEKSİ</span>
                  <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-yellow-300"
                      style={{ width: `${previewDetection.metalScore}%` }}
                    />
                  </div>
                  <span className="w-9 text-right text-yellow-300 font-bold">%{previewDetection.metalScore}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-24 text-cyan-300 font-bold">ODA / BOŞLUK</span>
                  <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-600 to-cyan-300"
                      style={{ width: `${previewDetection.cavityScore}%` }}
                    />
                  </div>
                  <span className="w-9 text-right text-cyan-300 font-bold">%{previewDetection.cavityScore}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-24 text-blue-300 font-bold">SU DAMARI</span>
                  <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-600 to-sky-400"
                      style={{ width: `${previewDetection.waterScore}%` }}
                    />
                  </div>
                  <span className="w-9 text-right text-blue-300 font-bold">%{previewDetection.waterScore}</span>
                </div>
              </div>

              <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-2 font-mono-code text-[10px] text-slate-300 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Seçilen Frekans Bankı:</span>
                  <b className="text-emerald-300 truncate max-w-[180px]">{previewDetection.recommendedPreset.name}</b>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Tahmini Derinlik &amp; Fe:</span>
                  <b className="text-cyan-300">
                    {previewDetection.estimatedDepthMeters} m · %{previewDetection.feIndex} Fe · Güven %{previewDetection.confidenceScore}
                  </b>
                </div>
                <p className="text-[9px] text-slate-400 pt-0.5 border-t border-slate-900">
                  {previewDetection.summaryReason}
                </p>
              </div>
            </>
          ) : (
            <div className="text-center py-6 text-xs font-mono-code text-slate-500">
              Geçerli Enlem (-90..90) ve Boylam (-180..180) girdiğinizde metal/boşluk frekansı otomatik belirlenir.
            </div>
          )}
        </div>
      </div>

      {/* Active Field Guidance Strip when Launched */}
      {isFieldRunning && activeFieldDetection && liveGuidance && (
        <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-400/60 flex flex-wrap items-center justify-between gap-3 text-xs font-mono-code">
          <div className="flex items-center gap-2.5">
            <Play size={16} className="text-emerald-400 animate-pulse shrink-0" />
            <div>
              <span className="text-emerald-300 font-bold block">
                ARAZİ ÇALIŞMA SİSTEMİ YÜKLENDİ · {activeFieldDetection.typeLabel}
              </span>
              <span className="text-[11px] text-slate-300">
                Hedef: {activeFieldDetection.lat.toFixed(6)}° K, {activeFieldDetection.lng.toFixed(6)}° D · Devredeki Frekans:{' '}
                <b className="text-yellow-300">{activeFieldDetection.frequencyDisplay}</b> ({activeFieldDetection.estimatedDepthMeters} m)
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-2.5 py-1 rounded bg-slate-950 border border-slate-800 flex items-center gap-1.5">
              <Compass size={13} className="text-cyan-400" />
              <span className="text-cyan-300 font-bold">
                {liveGuidance.bearingDeg}° {liveGuidance.cardinal}
              </span>
            </div>
            <div className="px-2.5 py-1 rounded bg-slate-950 border border-slate-800 flex items-center gap-1.5">
              <MapPin size={13} className="text-amber-400" />
              <span className="text-amber-300 font-bold">
                {liveLocation
                  ? `Mesafe: ${liveGuidance.distanceMeters.toFixed(1)} m`
                  : 'Canlı GPS Bekleniyor'}
              </span>
            </div>
          </div>
        </div>
      )}

      {notice && (
        <div className="px-3 py-2 rounded-lg bg-emerald-950/70 border border-emerald-500/60 text-emerald-300 text-xs font-mono-code flex items-center gap-2">
          <CheckCircle2 size={14} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}
    </div>
  );
};
