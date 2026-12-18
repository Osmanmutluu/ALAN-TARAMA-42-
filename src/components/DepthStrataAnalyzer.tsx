import React, { useMemo, useState } from 'react';
import { TargetPreset } from '../types/detector';
import { GEOLOGICAL_STRATA, TARGET_PRESETS } from '../data/presets';
import {
  ALL_SATELLITE_IDS,
  computeMultiSatelliteDepthFusion,
} from '../lib/satelliteSystems';
import { SubsurfaceArchitectureVisualizer } from './SubsurfaceArchitectureVisualizer';
import { 
  Ruler, 
  DoorOpen, 
  Building2, 
  Activity
} from 'lucide-react';

interface DepthStrataAnalyzerProps {
  currentPreset: TargetPreset;
  feRatio: number;
  onSelectPreset?: (preset: TargetPreset) => void;
  selectedSatelliteIds?: string[];
  isSolidGroundMode?: boolean;
  onToggleSolidGroundMode?: (solid: boolean) => void;
}

export const DepthStrataAnalyzer: React.FC<DepthStrataAnalyzerProps> = ({
  currentPreset,
  onSelectPreset,
  selectedSatelliteIds = ALL_SATELLITE_IDS,
  isSolidGroundMode = false,
  onToggleSolidGroundMode,
}) => {
  const [selectedDepthMode, setSelectedDepthMode] = useState<'metals_100m' | 'water_1000m'>('metals_100m');
  const [detectedRooms, setDetectedRooms] = useState<number>(3); // 1-5+ oda sayacı
  const [targetDepth, setTargetDepth] = useState<number>(currentPreset.depthMeters || 3.8);

  const fusion = useMemo(
    () => computeMultiSatelliteDepthFusion(currentPreset, selectedSatelliteIds, isSolidGroundMode),
    [currentPreset, selectedSatelliteIds, isSolidGroundMode]
  );

  // Depth presets list
  const depthPresets = TARGET_PRESETS.filter(p => p.category === 'derinlik_olcum');

  const handleSelectDepthPreset = (preset: TargetPreset) => {
    if (preset.depthMeters) {
      setTargetDepth(preset.depthMeters);
    }
    onSelectPreset?.(preset);
  };

  // Targets and distances synced with active satellite fusion
  const effectiveCeilingDepth = fusion.estimatedDepthMeters || targetDepth;
  const distances = {
    tumulusDist: 340, // meters
    hoyukDist: 1250,   // meters
    wellDist: 45,      // meters
    tunnelLength: 18.5,// meters
    roomCeiling: effectiveCeilingDepth,
    roomFloor: effectiveCeilingDepth + 2.2,
  };

  return (
    <div className="flex flex-col gap-5">
      <SubsurfaceArchitectureVisualizer
        currentPreset={currentPreset}
        selectedSatelliteIds={selectedSatelliteIds}
        isSolidGroundMode={isSolidGroundMode}
        onToggleSolidGroundMode={onToggleSolidGroundMode}
      />

      <div className="instrument-panel rounded-xl p-4 sm:p-5 flex flex-col gap-4 shadow-2xl">
      {/* Header & Depth Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-emerald-950/70 border border-emerald-500/40 rounded-lg text-emerald-400">
            <Ruler size={18} className="animate-pulse" />
          </div>
          <div>
            <h3 className="text-sm font-tech font-bold uppercase tracking-wider text-slate-100 flex items-center gap-2">
              <span>DERİNLİK, KATMAN VE ÇOKLU ODA ANALİZÖRÜ</span>
              <span className="text-[10px] font-mono-code bg-emerald-950/80 border border-emerald-600 text-emerald-300 px-2 py-0.5 rounded font-bold">
                {fusion.activeSystemCount} UYDU SENKRON · %{fusion.depthConfidencePercent} GÜVEN
              </span>
            </h3>
            <p className="text-[11px] text-slate-400 font-mono-code">
              Metallerde ve Yapılarda 100 Metre, Sularda 1000 Metre Derinlik · Kaç Oda Var Analizi
            </p>
          </div>
        </div>

        {/* 100m vs 1000m Mode Switcher */}
        <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-lg border border-slate-800 text-xs font-mono-code">
          <button
            onClick={() => setSelectedDepthMode('metals_100m')}
            className={`px-3 py-1.5 rounded transition-colors ${
              selectedDepthMode === 'metals_100m'
                ? 'bg-emerald-500 text-slate-950 font-bold shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Metaller / Yapılar (0 - 100m)
          </button>
          <button
            onClick={() => setSelectedDepthMode('water_1000m')}
            className={`px-3 py-1.5 rounded transition-colors ${
              selectedDepthMode === 'water_1000m'
                ? 'bg-blue-600 text-white font-bold shadow-[0_0_12px_rgba(59,130,246,0.3)]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Yeraltı Suları (0 - 1000m)
          </button>
        </div>
      </div>

      {/* Main Grid: Strata Cross-Section & Room Counter Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Strata Cross-Section Visualizer */}
        <div className="lg:col-span-7 bg-[#02050a] rounded-xl border border-slate-800 p-4 flex flex-col justify-between min-h-[360px]">
          <div className="flex items-center justify-between text-xs font-mono-code text-slate-400 mb-2">
            <span className="text-emerald-400 uppercase tracking-widest text-[10px]">
              DİKEY JEOLOJİK KESİT (STRATİGRAFİ)
            </span>
            <span className="text-slate-500">Maksimum Ölçek: {selectedDepthMode === 'metals_100m' ? '100 Metre' : '1000 Metre'}</span>
          </div>

          {/* Geological Layers Stack */}
          <div className="flex flex-col gap-1 w-full my-auto">
            {GEOLOGICAL_STRATA.map((layer, idx) => (
              <div
                key={layer.name}
                className="p-2 rounded border border-slate-800/80 flex items-center justify-between text-xs font-mono-code transition-all hover:border-slate-600"
                style={{ backgroundColor: `${layer.color}40` }}
              >
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded" style={{ backgroundColor: layer.color }} />
                  <div>
                    <span className="text-slate-200 font-bold block leading-tight">{layer.name}</span>
                    <span className="text-[10px] text-slate-400">{layer.notes}</span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-emerald-400 font-bold text-xs">
                    {layer.depthStart} - {layer.depthEnd} m
                  </span>
                  <span className="block text-[9px] text-slate-500">{layer.density}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Bottom Depth Ruler */}
          <div className="pt-2 border-t border-slate-900 flex justify-between text-[10px] font-mono-code text-slate-500">
            <span>0m (Yüzey)</span>
            <span>20m</span>
            <span>40m</span>
            <span>60m</span>
            <span>80m</span>
            <span>100m (Maks Algılama)</span>
          </div>
        </div>

        {/* Right: Multi-Chamber "Kaç Oda Var" & Proximity Distance Console */}
        <div className="lg:col-span-5 bg-[#05080e] rounded-xl border border-slate-800 p-4 flex flex-col justify-between text-xs font-mono-code">
          <div>
            {/* Room Count Detector Box */}
            <div className="bg-[#02050a] p-3 rounded-lg border border-slate-800 mb-3">
              <div className="flex items-center justify-between mb-2">
                <span className="font-tech font-bold text-slate-200 flex items-center gap-1.5 uppercase">
                  <Building2 size={15} className="text-emerald-400" />
                  <span>KAÇ ODA VAR? (ODA SAYACI)</span>
                </span>
                <span className="text-emerald-400 font-bold text-sm bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-700">
                  {detectedRooms} ODA TESPİT EDİLDİ
                </span>
              </div>

              {/* Room Visual Representations */}
              <div className="grid grid-cols-5 gap-1.5 my-2">
                {[1, 2, 3, 4, 5].map((roomNum) => (
                  <button
                    key={roomNum}
                    onClick={() => setDetectedRooms(roomNum)}
                    className={`py-2 rounded flex flex-col items-center justify-center border transition-all ${
                      roomNum <= detectedRooms
                        ? 'border-emerald-500 bg-emerald-950/50 text-emerald-300 font-bold'
                        : 'border-slate-800 bg-slate-950 text-slate-600'
                    }`}
                  >
                    <DoorOpen size={14} className={roomNum <= detectedRooms ? 'text-emerald-400' : 'text-slate-700'} />
                    <span className="text-[10px] mt-1">{roomNum}. Oda</span>
                  </button>
                ))}
              </div>

              <p className="text-[10px] text-slate-400 leading-relaxed mt-1">
                Roma & Bizans kraliyet oda mezarlarında ardışık geçiş duvarları akustik ve RF dielektrik sıçrama ile sayılmıştır.
              </p>
            </div>

            {/* Target Distance Meters (Tümülüs, Höyük, Kuyular Kaç Metre Mesafede?) */}
            <div className="space-y-2">
              <span className="text-slate-400 font-tech font-semibold block text-[11px] uppercase">
                YAPILAR VE MESAFE RADARI:
              </span>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-slate-950 p-2 rounded border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">TÜMÜLÜS MESAFESİ:</span>
                  <span className="text-amber-400 font-bold text-sm">{distances.tumulusDist} Metre</span>
                </div>
                <div className="bg-slate-950 p-2 rounded border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">HÖYÜK MESAFESİ:</span>
                  <span className="text-cyan-400 font-bold text-sm">{distances.hoyukDist} Metre</span>
                </div>
                <div className="bg-slate-950 p-2 rounded border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">KAPALI KUYU MESAFESİ:</span>
                  <span className="text-emerald-400 font-bold text-sm">{distances.wellDist} Metre</span>
                </div>
                <div className="bg-slate-950 p-2 rounded border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">TÜNEL UZUNLUĞU:</span>
                  <span className="text-purple-400 font-bold text-sm">{distances.tunnelLength} Metre</span>
                </div>
              </div>
            </div>
          </div>

          {/* Target Ceiling and Floor Depth Readout */}
          <div className="pt-3 border-t border-slate-800 mt-3 space-y-1.5 bg-slate-950 p-3 rounded-lg border border-slate-900">
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-400">Oda Üstü Tavan Derinliği (Kot 1):</span>
              <span className="text-emerald-400 font-bold bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800">
                {distances.roomCeiling.toFixed(1)} Metre (740 Hz)
              </span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-400">Oda İçi Taban Derinliği (Kot 2):</span>
              <span className="text-cyan-400 font-bold bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-800">
                {distances.roomFloor.toFixed(1)} Metre (825 Hz)
              </span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-400">Net İç Yükseklik Farkı:</span>
              <span className="text-amber-400 font-bold">2.2 Metre</span>
            </div>
            <div className="flex justify-between items-center text-[11px] pt-1 border-t border-slate-900 text-slate-400">
              <span>Anten Geriye Atma Sınırı:</span>
              <span className="text-rose-400 font-bold font-mono-code">{distances.roomCeiling.toFixed(1)}m Geri Adım</span>
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated Depth Calibration Presets Quick Bar (1m - 1000m) */}
      <div className="pt-3 border-t border-slate-800 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="p-1 bg-sky-500/20 text-sky-400 rounded text-xs">
              <Activity size={14} />
            </span>
            <span className="text-xs font-tech font-bold text-slate-200 uppercase tracking-wider">
              DERİNLİK KALİBRASYON FREKANSLARI & HIZLI KİLİT PANELİ ({depthPresets.length} KANAL)
            </span>
          </div>
          <span className="text-[10px] font-mono-code text-slate-500">
            Tavan · Taban · 1m - 100m Metal &amp; Yapı · 1000m Su
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
          {depthPresets.map((preset) => {
            const isCurrent = currentPreset.id === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => handleSelectDepthPreset(preset)}
                className={`p-2 rounded-lg border text-left transition-all flex flex-col justify-between text-xs font-mono-code ${
                  isCurrent
                    ? 'border-sky-400 bg-sky-950/70 text-sky-100 ring-2 ring-sky-400/50'
                    : 'border-slate-800 bg-[#05080e] hover:border-slate-700 text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-sky-400 font-bold">{preset.displayFrequency.split(' ')[0]} {preset.frequencyUnit}</span>
                  <span className="text-slate-500">{preset.depthRange.split(' ')[0]}m</span>
                </div>
                <span className="font-tech font-bold truncate text-[11px] text-slate-100 mt-1">
                  {preset.name.replace('Derinlik Kalibrasyon Frekansı', '').replace('Frekansı', '').trim()}
                </span>
                <span className="text-[9px] text-slate-400 truncate mt-0.5">
                  {preset.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
    </div>
  );
};
