import React, { useEffect, useMemo, useState } from 'react';
import { LiveGeoLocation, TargetPreset } from '../types/detector';
import {
  FULL_SUBSURFACE_CATALOG,
  MathematicalAutoScanResult,
  QUAD_FREQUENCY_BANDS,
  QuadBandId,
  SubsurfaceCatalogItem,
  catalogItemToPreset,
  runMathematicalAutoScan,
} from '../lib/mathAutoScanEngine';
import { audioSynth } from '../services/audioSynthesizer';
import {
  Activity,
  Cpu,
  Play,
  Square,
  StepForward,
  Zap,
} from 'lucide-react';

interface RadarSatelliteThermalAutoScanPanelProps {
  liveLocation: LiveGeoLocation | null;
  onSyncPresetAndScanResult?: (
    preset: TargetPreset,
    result: MathematicalAutoScanResult
  ) => void;
}

const BAND_ORDER: QuadBandId[] = ['BAND_HZ', 'BAND_KHZ', 'BAND_MHZ', 'BAND_GHZ'];

export const RadarSatelliteThermalAutoScanPanel: React.FC<
  RadarSatelliteThermalAutoScanPanelProps
> = ({ liveLocation, onSyncPresetAndScanResult }) => {
  const [selectedBand, setSelectedBand] = useState<QuadBandId>('BAND_MHZ');
  const [hzVal, setHzVal] = useState<number>(50.0);
  const [khzVal, setKhzVal] = useState<number>(24.0);
  const [mhzVal, setMhzVal] = useState<number>(400.0);
  const [ghzVal, setGhzVal] = useState<number>(2.0);
  const [forcedItem, setForcedItem] = useState<SubsurfaceCatalogItem | null>(null);
  const [maxDepthCapM, setMaxDepthCapM] = useState<25 | 50 | 100>(100);
  const [stepCount, setStepCount] = useState<number>(1);
  const [autoScanning, setAutoScanning] = useState<boolean>(false);

  const centerLat = liveLocation?.lat ?? 39.92077;
  const centerLon = liveLocation?.lng ?? 32.85411;

  const result = useMemo(
    () =>
      runMathematicalAutoScan({
        stepIndex: stepCount,
        centerLat,
        centerLon,
        selectedBand,
        hzValue: hzVal,
        khzValue: khzVal,
        mhzValue: mhzVal,
        ghzValue: ghzVal,
        forcedItem,
        maxDepthCapM,
      }),
    [stepCount, centerLat, centerLon, selectedBand, hzVal, khzVal, mhzVal, ghzVal, forcedItem, maxDepthCapM]
  );

  useEffect(() => {
    if (!autoScanning) return;
    const timer = window.setInterval(() => {
      setStepCount((prev) => prev + 1);
    }, 650);
    return () => window.clearInterval(timer);
  }, [autoScanning]);

  const activeBandMeta = QUAD_FREQUENCY_BANDS[selectedBand];
  const currentBandValue =
    selectedBand === 'BAND_HZ'
      ? hzVal
      : selectedBand === 'BAND_KHZ'
      ? khzVal
      : selectedBand === 'BAND_MHZ'
      ? mhzVal
      : ghzVal;

  const setBandValue = (next: number) => {
    if (!Number.isFinite(next) || next <= 0) return;
    if (selectedBand === 'BAND_HZ') setHzVal(next);
    else if (selectedBand === 'BAND_KHZ') setKhzVal(next);
    else if (selectedBand === 'BAND_MHZ') setMhzVal(next);
    else setGhzVal(next);
  };

  const handleApplyToSystem = () => {
    const preset = catalogItemToPreset(result.matchedItem, result);
    onSyncPresetAndScanResult?.(preset, result);
    audioSynth.playDit(1320, 0.06, 2, 0.04, 'sine');
  };

  return (
    <div className="instrument-panel rounded-xl p-4 sm:p-5 border border-amber-500/45 bg-[#090f17] shadow-2xl flex flex-col gap-3.5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-300">
            <Cpu size={18} />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-tech font-bold uppercase tracking-wider text-amber-300 break-words">
              RADAR/GPR • UYDU • TERMAL • Hz/kHz/MHz/GHz • OTO DERİNLİK MOTORU
            </h3>
            <p className="text-[11px] font-mono-code text-slate-400 break-words">
              {activeBandMeta.titleTr} — {activeBandMeta.roleNoteTr}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleApplyToSystem}
          className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-tech font-bold text-xs uppercase flex items-center gap-1.5 shadow-[0_0_12px_rgba(16,185,129,0.4)] transition"
        >
          <Zap size={14} />
          <span>FREKANSI SİSTEME &amp; HARİTAYA UYGULA</span>
        </button>
      </div>

      {/* 1. 4-Band Switcher: Hz, kHz, MHz, GHz */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {BAND_ORDER.map((bandId) => {
          const meta = QUAD_FREQUENCY_BANDS[bandId];
          const isSel = selectedBand === bandId;
          return (
            <button
              key={bandId}
              type="button"
              onClick={() => {
                setSelectedBand(bandId);
                audioSynth.playDit(1180, 0.04, 1, 0, 'sine');
              }}
              className={`py-2 px-3 rounded-lg border text-xs font-tech font-bold uppercase transition ${
                isSel
                  ? 'bg-amber-400 border-amber-200 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-amber-500/50'
              }`}
            >
              {meta.unitLabel} BANDI
            </button>
          );
        })}
      </div>

      {/* 2. Presets + Custom Numeric Input for Selected Band */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5 flex-1">
          {activeBandMeta.presets.map((val) => {
            const label =
              selectedBand === 'BAND_GHZ'
                ? `${val.toFixed(1)} GHz`
                : `${val} ${activeBandMeta.unitLabel}`;
            const isAct = currentBandValue === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setBandValue(val);
                  setStepCount((prev) => prev + 1);
                  audioSynth.playDit(1260, 0.04, 1, 0, 'sine');
                }}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono-code font-bold transition ${
                  isAct
                    ? 'bg-cyan-500 border-cyan-300 text-slate-950'
                    : 'bg-slate-950 border-slate-800 text-cyan-200 hover:border-cyan-500/50'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <input
            type="number"
            step="any"
            min="0.1"
            value={currentBandValue}
            onChange={(e) => setBandValue(parseFloat(e.target.value))}
            aria-label="Özel Bant Frekansı"
            className="w-24 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono-code text-amber-300 focus:outline-none focus:border-amber-400"
          />
          <span className="text-xs font-tech font-bold text-slate-300">
            {activeBandMeta.unitLabel}
          </span>
        </div>
      </div>

      {/* 2b. Derinlik Kapasitesi Seçici (25m / 50m / 100m) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#050911] border border-slate-800">
        <span className="text-[11px] font-tech font-bold uppercase text-cyan-300">
          DERİNLİK ALGILAMA KAPASİTESİ (0 - {maxDepthCapM}m):
        </span>
        <div className="flex items-center gap-1.5">
          {([25, 50, 100] as const).map((cap) => {
            const active = maxDepthCapM === cap;
            return (
              <button
                key={cap}
                type="button"
                onClick={() => {
                  setMaxDepthCapM(cap);
                  setStepCount((prev) => prev + 1);
                  audioSynth.playDit(cap === 100 ? 1360 : 1140, 0.04, 1, 0, 'sine');
                }}
                className={`px-2.5 py-1 rounded-md border text-[11px] font-mono-code font-bold transition ${
                  active
                    ? 'bg-emerald-500 border-emerald-300 text-slate-950 shadow-[0_0_8px_rgba(16,185,129,0.4)]'
                    : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-emerald-500/50'
                }`}
              >
                {cap}m{cap === 100 ? ' MAKS' : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Full 38-Item Catalog Selector (Dolar Para, Euro Para, Çelik, Alüminyum, Demir, Heykel, Lahit, Tuzak, Kazan...) */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-tech font-bold uppercase text-slate-400 block">
          HEDEF / PARA / METAL / HEYKEL / LAHİT / TUZAK KATALOĞU (38 SİSTEM):
        </span>
        <div className="max-h-36 overflow-y-auto flex flex-wrap gap-1.5 p-2 rounded-lg bg-[#050911] border border-slate-800">
          <button
            type="button"
            onClick={() => setForcedItem(null)}
            className={`px-2.5 py-1 rounded-md border text-[11px] font-tech font-bold transition ${
              forcedItem === null
                ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            Matematiksel Oto
          </button>
          {FULL_SUBSURFACE_CATALOG.map((item) => {
            const selected = forcedItem?.code === item.code;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => {
                  setForcedItem(item);
                  setSelectedBand(item.bestBand);
                  if (item.bestBand === 'BAND_HZ') setHzVal(item.recommendedFreqValue);
                  else if (item.bestBand === 'BAND_KHZ') setKhzVal(item.recommendedFreqValue);
                  else if (item.bestBand === 'BAND_MHZ') setMhzVal(item.recommendedFreqValue);
                  else setGhzVal(item.recommendedFreqValue);
                  setStepCount((prev) => prev + 1);
                  audioSynth.playDit(1220, 0.04, 1, 0, 'sine');
                }}
                className={`px-2.5 py-1 rounded-md border text-[11px] font-tech font-bold transition ${
                  selected
                    ? 'bg-amber-400 border-amber-200 text-slate-950'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-cyan-500/50'
                }`}
              >
                {item.titleTr}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Scan Action Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setStepCount((prev) => prev + 1)}
          className="py-2 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-tech font-bold text-xs uppercase flex items-center justify-center gap-2 transition"
        >
          <StepForward size={15} />
          <span>Sonraki Tarama (#{result.stepIndex + 1})</span>
        </button>

        <button
          type="button"
          onClick={() => setAutoScanning((prev) => !prev)}
          className={`py-2 px-4 rounded-lg font-tech font-bold text-xs uppercase flex items-center justify-center gap-2 border transition ${
            autoScanning
              ? 'bg-rose-600 hover:bg-rose-500 border-rose-400 text-white'
              : 'bg-emerald-500/20 hover:bg-emerald-500 text-emerald-200 hover:text-slate-950 border-emerald-400'
          }`}
        >
          {autoScanning ? <Square size={14} /> : <Play size={14} />}
          <span>{autoScanning ? 'Oto Taramayı Durdur' : 'Oto Taramayı Başlat'}</span>
        </button>
      </div>

      {/* 5. Mathematical Output Readout */}
      <div className="rounded-xl border border-slate-800 bg-[#040810] p-3.5 space-y-1.5 font-mono-code">
        <div className="flex items-center gap-2 text-sm sm:text-base font-tech font-bold text-white break-words">
          <Activity size={16} className="text-emerald-400 shrink-0" />
          <span>{result.exactDepthStatementTr}</span>
        </div>

        <div className="text-xs font-bold text-emerald-400 break-words">
          Uyum Skoru: %{result.matchProbabilityPct} • Anomali: {result.anomaly01.toFixed(2)} • TWT:{' '}
          {result.twtNs.toFixed(1)} ns
        </div>

        <div className="text-xs text-cyan-300 break-words">
          Uydu/GPS: {result.latitude.toFixed(6)}°, {result.longitude.toFixed(6)}° • Kot:{' '}
          {result.elevationSurfaceM.toFixed(1)} m
        </div>

        <div className="text-[11px] text-slate-300 break-words">
          {result.mathFormulaSummaryTr}
        </div>

        <div className="text-[11px] text-amber-300 font-bold break-words">
          Seçili Girişler: {hzVal} Hz • {khzVal} kHz • {mhzVal} MHz • {ghzVal.toFixed(1)} GHz
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
          <div className="text-[11px] text-cyan-300 font-bold break-words">
            Derinlikten Oto Türetilen ({result.autoDepthM.toFixed(2)}m): {result.derivedHz} Hz •{' '}
            {result.derivedKhz} kHz • {result.derivedMhz} MHz • {result.derivedGhz} GHz
          </div>
          <button
            type="button"
            onClick={() => {
              setHzVal(result.derivedHz);
              setKhzVal(result.derivedKhz);
              setMhzVal(result.derivedMhz);
              setGhzVal(result.derivedGhz);
              audioSynth.playDit(1380, 0.05, 2, 0.03, 'sine');
            }}
            className="px-2.5 py-1 rounded border border-cyan-500/60 bg-cyan-950/60 hover:bg-cyan-900/70 text-cyan-200 font-tech font-bold text-[10px] uppercase transition"
          >
            DERİNLİK FREKANSLARINI EŞİTLE
          </button>
        </div>
      </div>
    </div>
  );
};
