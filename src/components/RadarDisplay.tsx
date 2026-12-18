import React, { useState, useEffect, useRef } from 'react';
import { TargetPreset, MapAnomaly } from '../types/detector';
import { audioSynth } from '../services/audioSynthesizer';
import { 
  Crosshair, 
  Volume2, 
  VolumeX, 
  Activity, 
  Target, 
  Sliders,
  ShieldAlert,
  Compass
} from 'lucide-react';

import { SatelliteConstellation } from '../lib/terraEngine';

interface RadarDisplayProps {
  currentPreset?: TargetPreset;
  anomalies?: MapAnomaly[];
  onSelectAnomaly?: (anomaly: MapAnomaly) => void;
  selectedAnomaly?: MapAnomaly | null;
  feRatio?: number;
  sensitivity?: number;
  offlineMode?: boolean;
  satelliteUplinkActive?: boolean;
  isScanRunning?: boolean;
  isSoymetalActive?: boolean;
  selectedConstellation?: SatelliteConstellation;
  onSelectConstellation?: (c: SatelliteConstellation) => void;
}

interface RadarTarget {
  id: string;
  name: string;
  category: string;
  distanceMeters: number;
  azimuthDeg: number;
  depthMeters: number;
  frequency: string;
  feRatio: number;
  signalStrength: number;
  period?: string;
  trapWarning?: boolean;
}

export const RadarDisplay: React.FC<RadarDisplayProps> = ({
  currentPreset,
  anomalies = [],
  onSelectAnomaly,
  selectedAnomaly,
  feRatio = 5,
  sensitivity = 85,
  offlineMode = false,
  satelliteUplinkActive = true,
  isScanRunning = true,
  isSoymetalActive = false,
  selectedConstellation = 'sentinel',
  onSelectConstellation,
}) => {
  const [sweepAngle, setSweepAngle] = useState<number>(0);
  const [maxRangeMeters, setMaxRangeMeters] = useState<number>(100);
  const [sweepSpeed, setSweepSpeed] = useState<number>(1.2);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [pulseActive, setPulseActive] = useState<boolean>(true);
  const [pulseRadius, setPulseRadius] = useState<number>(0);
  const [activeTarget, setActiveTarget] = useState<RadarTarget | null>(null);
  const [showPolarGrid, setShowPolarGrid] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<'polar' | 'grid'>('polar');

  // Targets generated from anomalies or standard placeholders
  const targets: RadarTarget[] = React.useMemo(() => {
    let baseList: RadarTarget[];
    if (anomalies.length > 0) {
      baseList = anomalies.map((anom, idx) => {
        const hashAngle = Math.abs((anom.lat * 1000 + anom.lng * 2000 + idx * 37) % 360);
        const hashDist = Math.max(12, Math.min(480, (Math.abs(Math.sin(anom.lat * 10 + idx)) * 180 + 15)));
        return {
          id: anom.id,
          name: anom.title,
          category: anom.targetType,
          distanceMeters: Math.round(hashDist * 10) / 10,
          azimuthDeg: Math.round(hashAngle),
          depthMeters: anom.depthMeters,
          frequency: anom.frequency,
          feRatio: anom.feRatio,
          signalStrength: anom.signalStrength,
          period: anom.period,
          trapWarning: !!anom.trapType,
        };
      });
    } else {
      // Default placeholders if none provided
      baseList = [
        { id: 't-1', name: 'Küp Altın Para (2m)', category: 'Altın', distanceMeters: 22.4, azimuthDeg: 42, depthMeters: 2.1, frequency: '5.145 kHz', feRatio: 5, signalStrength: 94 },
        { id: 't-2', name: 'Mermer Lahit', category: 'Lahit', distanceMeters: 48.0, azimuthDeg: 128, depthMeters: 5.4, frequency: '6.200 kHz', feRatio: 2, signalStrength: 88, trapWarning: true },
        { id: 't-3', name: 'Mezar Odası (3 Oda)', category: 'Boşluk', distanceMeters: 36.2, azimuthDeg: 215, depthMeters: 8.5, frequency: '880 Hz', feRatio: 0, signalStrength: 91 },
        { id: 't-4', name: 'Kaya Kasası Altın', category: 'Altın', distanceMeters: 18.5, azimuthDeg: 310, depthMeters: 2.8, frequency: '5.290 kHz', feRatio: 4, signalStrength: 96 },
        { id: 't-5', name: 'Yeraltı Kaynak Suyu', category: 'Su', distanceMeters: 74.0, azimuthDeg: 175, depthMeters: 45.0, frequency: '1.000 kHz', feRatio: 0, signalStrength: 85 },
        { id: 't-6', name: 'Gümüş Define Küpü', category: 'Gümüş', distanceMeters: 62.1, azimuthDeg: 285, depthMeters: 3.0, frequency: '8.820 kHz', feRatio: 8, signalStrength: 87 },
      ];
    }

    if (isSoymetalActive) {
      return baseList.filter((t) => t.feRatio <= 10);
    }
    return baseList;
  }, [anomalies, isSoymetalActive]);

  // Animation loop for rotating scanner line and pulse
  useEffect(() => {
    let animId: number;
    let lastTime = performance.now();

    const animate = (time: number) => {
      const dt = (time - lastTime) / 1000;
      lastTime = time;

      if (isScanRunning) {
        setSweepAngle((prev) => {
          const next = (prev + sweepSpeed * 60 * dt) % 360;

          // Trigger ping or room-over-metal dit audio if beam sweeps across target
          targets.forEach((tgt) => {
            if (tgt.distanceMeters <= maxRangeMeters) {
              const angleDiff = Math.abs(next - tgt.azimuthDeg);
              if (angleDiff < 3 && Math.abs(prev - tgt.azimuthDeg) >= 3 && soundEnabled) {
                const labelLower = `${tgt.name} ${tgt.category}`.toLowerCase();
                const isRoomOrVaultWithMetal =
                  tgt.feRatio <= 20 &&
                  (labelLower.includes('oda') ||
                    labelLower.includes('mahzen') ||
                    labelLower.includes('küp') ||
                    labelLower.includes('kasa') ||
                    labelLower.includes('lahit') ||
                    labelLower.includes('tümülüs'));

                if (isRoomOrVaultWithMetal) {
                  const mat = labelLower.includes('gümüş') || labelLower.includes('silver')
                    ? 'silver'
                    : labelLower.includes('bronz') || labelLower.includes('bakır')
                    ? 'bronze'
                    : 'gold';
                  audioSynth.playRoomOverMetalDit(mat, tgt.signalStrength / 100);
                } else {
                  audioSynth.playRadarPing(tgt.trapWarning ? 1200 : 800 + tgt.signalStrength * 6);
                }
              }
            }
          });

          return next;
        });

        // Pulse expanding circle
        setPulseRadius((prev) => (prev > 180 ? 0 : prev + 90 * dt));
      }

      animId = requestAnimationFrame(animate);
    };

    animId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animId);
  }, [sweepSpeed, targets, maxRangeMeters, soundEnabled, isScanRunning]);

  const size = 440;
  const center = size / 2;
  const radius = center - 28;

  // Polar to Cartesian conversion
  const polarToCartesian = (distMeters: number, azimuthDegrees: number) => {
    const clampedDist = Math.min(distMeters, maxRangeMeters);
    const r = (clampedDist / maxRangeMeters) * radius;
    const rad = ((azimuthDegrees - 90) * Math.PI) / 180;
    return {
      x: center + r * Math.cos(rad),
      y: center + r * Math.sin(rad),
    };
  };

  const sweepRad = ((sweepAngle - 90) * Math.PI) / 180;
  const beamX = center + radius * Math.cos(sweepRad);
  const beamY = center + radius * Math.sin(sweepRad);

  const trailRad = ((sweepAngle - 135) * Math.PI) / 180;
  const trailX = center + radius * Math.cos(trailRad);
  const trailY = center + radius * Math.sin(trailRad);

  const getTargetColor = (target: RadarTarget) => {
    const cat = (target.name + ' ' + target.category).toLowerCase();
    if (target.trapWarning) return '#ef4444';
    if (cat.includes('altın') || cat.includes('gold') || cat.includes('kasa')) return '#eab308';
    if (cat.includes('gümüş') || cat.includes('silver')) return '#cbd5e1';
    if (cat.includes('boşluk') || cat.includes('oda') || cat.includes('tünel')) return '#06b6d4';
    if (cat.includes('su') || cat.includes('akifer')) return '#3b82f6';
    if (cat.includes('bronz') || cat.includes('bakır')) return '#f97316';
    return '#10b981';
  };

  const handleTargetClick = (target: RadarTarget) => {
    setActiveTarget(target);
    audioSynth.playTargetLock();
    if (onSelectAnomaly) {
      const match = anomalies.find((a) => a.id === target.id);
      if (match) onSelectAnomaly(match);
    }
  };

  const rangeRings = [0.25, 0.5, 0.75, 1.0];

  return (
    <div className="instrument-panel rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row gap-4 items-stretch shadow-2xl">
      {/* Radar Main Viewport */}
      <div className="flex-1 bg-[#05080e] rounded-xl border border-emerald-500/30 p-3 sm:p-4 relative overflow-hidden flex flex-col items-center">
        {/* Glow backdrop */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.08)_0%,transparent_70%)] pointer-events-none" />

        {/* Radar Header */}
        <div className="w-full flex items-center justify-between z-10 mb-2 px-1">
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
            <span className="font-tech text-xs tracking-wider text-emerald-400 font-semibold uppercase">
              360° POLAR RADAR TARAYICI
            </span>
            <span className="text-[10px] text-slate-500 font-mono-code">
              [AZ: {Math.round(sweepAngle)}°]
            </span>
            {onSelectConstellation && (
              <div className="flex flex-wrap items-center gap-1 bg-slate-950 p-1 rounded border border-slate-800 text-[10px] font-mono-code">
                {([
                  { id: 'sentinel', label: 'SENTINEL-2/1' },
                  { id: 'landsat', label: 'LANDSAT' },
                  { id: 'gnss_hybrid', label: 'TÜM UYDULAR (63)' },
                ] as const).map((sat) => (
                  <button
                    key={sat.id}
                    onClick={() => onSelectConstellation(sat.id)}
                    className={`px-2 py-0.5 rounded font-bold transition ${
                      selectedConstellation === sat.id
                        ? sat.id === 'sentinel'
                          ? 'bg-cyan-400 text-slate-950'
                          : sat.id === 'landsat'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-emerald-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {sat.label}
                  </button>
                ))}
              </div>
            )}
            {isSoymetalActive && (
              <span className="text-[9px] font-mono-code bg-yellow-500/20 border border-yellow-400 text-yellow-300 px-1.5 py-0.5 rounded font-bold">
                ✨ SOYMETAL (%0 Fe)
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            {/* View Mode Toggle: Grid vs Polar */}
            <div className="flex items-center bg-slate-950 p-0.5 rounded border border-slate-800 text-[10px] font-mono-code mr-1">
              <button
                onClick={() => setViewMode('polar')}
                className={`px-2 py-0.5 rounded font-bold transition ${
                  viewMode === 'polar'
                    ? 'bg-emerald-500 text-slate-950 shadow-[0_0_8px_rgba(16,185,129,0.4)]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                POLAR
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`px-2 py-0.5 rounded font-bold transition ${
                  viewMode === 'grid'
                    ? 'bg-emerald-500 text-slate-950 shadow-[0_0_8px_rgba(16,185,129,0.4)]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                KARTEZYEN GRİD
              </button>
            </div>

            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              title={soundEnabled ? 'Sesi Kapat' : 'Sesi Aç'}
              className={`p-1.5 rounded border transition-colors ${
                soundEnabled 
                  ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-400' 
                  : 'border-slate-800 bg-slate-900 text-slate-500'
              }`}
            >
              {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>
            <button
              onClick={() => setPulseActive(!pulseActive)}
              title="Darbe Halka Efekti"
              className={`p-1.5 rounded border transition-colors ${
                pulseActive 
                  ? 'border-cyan-500/50 bg-cyan-950/40 text-cyan-400' 
                  : 'border-slate-800 bg-slate-900 text-slate-500'
              }`}
            >
              <Activity size={14} />
            </button>
            <button
              onClick={() => setShowPolarGrid(!showPolarGrid)}
              title="Polar Koordinat Izgarası"
              className={`p-1.5 rounded border transition-colors ${
                showPolarGrid 
                  ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-400' 
                  : 'border-slate-800 bg-slate-900 text-slate-500'
              }`}
            >
              <Crosshair size={14} />
            </button>
          </div>
        </div>

        {/* SVG Canvas Scope / Grid View */}
        <div className="relative w-full max-w-[400px] aspect-square flex items-center justify-center my-auto">
          <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full drop-shadow-[0_0_20px_rgba(16,185,129,0.2)]">
            <defs>
              <linearGradient id="scannerTrail" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#34d399" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#059669" stopOpacity="0.0" />
              </linearGradient>

              <filter id="scannerGlow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {viewMode === 'polar' ? (
              <>
                {/* Outer Rim */}
                <circle cx={center} cy={center} r={radius + 12} fill="#060c14" stroke="#1e293b" strokeWidth="4" />
                <circle cx={center} cy={center} r={radius} fill="#02060a" stroke="#065f46" strokeWidth="2" />

                {/* Pulse Circle */}
                {pulseActive && (
                  <circle
                    cx={center}
                    cy={center}
                    r={pulseRadius}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="1.5"
                    opacity={Math.max(0, 1 - pulseRadius / radius)}
                  />
                )}

                {/* Range Rings */}
                {rangeRings.map((frac, idx) => {
                  const r = radius * frac;
                  const distLabel = Math.round(maxRangeMeters * frac);
                  return (
                    <g key={`ring-${idx}`}>
                      <circle
                        cx={center}
                        cy={center}
                        r={r}
                        fill="none"
                        stroke="#047857"
                        strokeWidth="1"
                        strokeDasharray={idx === rangeRings.length - 1 ? 'none' : '3,4'}
                        opacity="0.65"
                      />
                      <text
                        x={center + 6}
                        y={center - r + 11}
                        fill="#10b981"
                        fontSize="9"
                        fontFamily="JetBrains Mono, monospace"
                        opacity="0.8"
                      >
                        {distLabel}m
                      </text>
                    </g>
                  );
                })}

                {/* Polar Spokes */}
                {showPolarGrid &&
                  Array.from({ length: 12 }).map((_, i) => {
                    const deg = i * 30;
                    const rad = ((deg - 90) * Math.PI) / 180;
                    const x2 = center + radius * Math.cos(rad);
                    const y2 = center + radius * Math.sin(rad);
                    const isCardinal = deg % 90 === 0;

                    return (
                      <line
                        key={`spoke-${deg}`}
                        x1={center}
                        y1={center}
                        x2={x2}
                        y2={y2}
                        stroke={isCardinal ? '#059669' : '#047857'}
                        strokeWidth={isCardinal ? '1.5' : '0.75'}
                        strokeDasharray={isCardinal ? 'none' : '2,4'}
                        opacity={isCardinal ? '0.7' : '0.35'}
                      />
                    );
                  })}

                {/* Degree Marks */}
                {Array.from({ length: 36 }).map((_, i) => {
                  const deg = i * 10;
                  const rad = ((deg - 90) * Math.PI) / 180;
                  const isMajor = deg % 30 === 0;
                  const len = isMajor ? 8 : 4;
                  const x1 = center + (radius - len) * Math.cos(rad);
                  const y1 = center + (radius - len) * Math.sin(rad);
                  const x2 = center + radius * Math.cos(rad);
                  const y2 = center + radius * Math.sin(rad);

                  return (
                    <line
                      key={`deg-${deg}`}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={isMajor ? '#34d399' : '#065f46'}
                      strokeWidth={isMajor ? '1.5' : '1'}
                    />
                  );
                })}

                {/* Cardinals */}
                <text x={center} y={center - radius + 20} fill="#34d399" fontSize="12" fontWeight="bold" textAnchor="middle" fontFamily="Chakra Petch">K (0°)</text>
                <text x={center + radius - 20} y={center + 4} fill="#34d399" fontSize="12" fontWeight="bold" textAnchor="middle" fontFamily="Chakra Petch">D (90°)</text>
                <text x={center} y={center + radius - 10} fill="#34d399" fontSize="12" fontWeight="bold" textAnchor="middle" fontFamily="Chakra Petch">G (180°)</text>
                <text x={center - radius + 20} y={center + 4} fill="#34d399" fontSize="12" fontWeight="bold" textAnchor="middle" fontFamily="Chakra Petch">B (270°)</text>

                {/* Rotating Scanner Wedge & Sharp Line */}
                <path
                  d={`M ${center} ${center} L ${beamX} ${beamY} A ${radius} ${radius} 0 0 0 ${trailX} ${trailY} Z`}
                  fill="url(#scannerTrail)"
                  opacity="0.3"
                />
                <line x1={center} y1={center} x2={beamX} y2={beamY} stroke="#6ee7b7" strokeWidth="2" opacity="0.9" />
              </>
            ) : (
              <>
                {/* Cartesian Grid View */}
                <rect x={center - radius} y={center - radius} width={radius * 2} height={radius * 2} fill="#02060a" stroke="#065f46" strokeWidth="2" rx="8" />
                
                {/* Grid Lines */}
                {Array.from({ length: 9 }).map((_, i) => {
                  const offset = (i - 4) * (radius / 4);
                  const pos = center + offset;
                  return (
                    <g key={`grid-lines-${i}`}>
                      <line x1={center - radius} y1={pos} x2={center + radius} y2={pos} stroke="#047857" strokeWidth={i === 4 ? '1.5' : '0.5'} strokeDasharray={i === 4 ? 'none' : '2,2'} opacity="0.6" />
                      <line x1={pos} y1={center - radius} x2={pos} y2={center + radius} stroke="#047857" strokeWidth={i === 4 ? '1.5' : '0.5'} strokeDasharray={i === 4 ? 'none' : '2,2'} opacity="0.6" />
                    </g>
                  );
                })}

                {/* Axis Labels */}
                <text x={center} y={center - radius + 14} fill="#34d399" fontSize="10" fontWeight="bold" textAnchor="middle" fontFamily="JetBrains Mono">+Y (Kuzey)</text>
                <text x={center} y={center + radius - 6} fill="#34d399" fontSize="10" fontWeight="bold" textAnchor="middle" fontFamily="JetBrains Mono">-Y (Güney)</text>
                <text x={center + radius - 24} y={center + 4} fill="#34d399" fontSize="10" fontWeight="bold" textAnchor="middle" fontFamily="JetBrains Mono">+X (Doğu)</text>
                <text x={center - radius + 24} y={center + 4} fill="#34d399" fontSize="10" fontWeight="bold" textAnchor="middle" fontFamily="JetBrains Mono">-X (Batı)</text>
              </>
            )}

            {/* Center Reticle */}
            <circle cx={center} cy={center} r="4" fill="#10b981" />
            <circle cx={center} cy={center} r="10" fill="none" stroke="#10b981" strokeWidth="1" opacity="0.6" />

            {/* Target Placeholders */}
            {targets.map((tgt) => {
              if (tgt.distanceMeters > maxRangeMeters) return null;
              const { x, y } = polarToCartesian(tgt.distanceMeters, tgt.azimuthDeg);
              const color = getTargetColor(tgt);
              const isSelected = selectedAnomaly?.id === tgt.id || activeTarget?.id === tgt.id;
              const deltaAngle = (sweepAngle - tgt.azimuthDeg + 360) % 360;
              const isFresh = deltaAngle < 50;
              const opacity = isFresh ? 1.0 : Math.max(0.35, 1 - deltaAngle / 280);

              return (
                <g key={tgt.id} className="cursor-pointer" onClick={() => handleTargetClick(tgt)}>
                  {isSelected && (
                    <circle cx={x} cy={y} r="12" fill="none" stroke={color} strokeWidth="1.5" strokeDasharray="2,2" className="animate-spin" />
                  )}
                  <circle cx={x} cy={y} r={isSelected ? 6 : 4.5} fill={color} opacity={opacity} filter="url(#scannerGlow)" />
                  <circle cx={x} cy={y} r={isSelected ? 3 : 2} fill="#ffffff" />
                  <text
                    x={x + 7}
                    y={y + 3}
                    fill={color}
                    fontSize="9"
                    fontWeight={isSelected ? 'bold' : 'normal'}
                    fontFamily="JetBrains Mono, monospace"
                    opacity={isSelected ? 1 : opacity * 0.9}
                  >
                    {tgt.name.split('-')[0].split(' ')[0]} ({tgt.distanceMeters}m)
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="absolute inset-0 scanlines rounded-full pointer-events-none" />
        </div>

        {/* Range and Speed Controls */}
        <div className="w-full mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
          <div className="flex items-center gap-1">
            <span className="text-slate-400 font-mono-code text-[11px]">MENZİL:</span>
            {[25, 50, 100, 250, 500].map((rng) => (
              <button
                key={rng}
                onClick={() => setMaxRangeMeters(rng)}
                className={`px-2 py-0.5 rounded text-[11px] font-mono-code transition-colors ${
                  maxRangeMeters === rng
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                }`}
              >
                {rng}m
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-400 font-mono-code text-[11px]">TARAMA HIZI:</span>
            <input
              type="range"
              min="0.5"
              max="3"
              step="0.1"
              value={sweepSpeed}
              onChange={(e) => setSweepSpeed(parseFloat(e.target.value))}
              className="w-20 accent-emerald-500 h-1 bg-slate-800 rounded-lg cursor-pointer"
            />
            <span className="font-mono-code text-emerald-400 text-[11px]">{sweepSpeed}x</span>
          </div>
        </div>
      </div>

      {/* Target Inspector Side Box */}
      <div className="w-full lg:w-80 flex flex-col gap-3">
        <div className="bg-[#05080e] rounded-xl border border-slate-800 p-4 shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
            <div className="flex items-center gap-2 text-xs font-tech font-bold text-slate-200">
              <Target size={14} className="text-emerald-400" />
              <span>HEDEF ANALİZÖRÜ (POLAR)</span>
            </div>
            {activeTarget?.trapWarning && (
              <span className="text-[10px] bg-red-950 text-red-400 px-1.5 py-0.5 rounded font-mono-code border border-red-800">
                TUZAKLI BÖLGE
              </span>
            )}
          </div>

          {activeTarget ? (
            <div className="space-y-2.5 text-xs font-mono-code">
              <div>
                <span className="text-slate-500 text-[10px] block">HEDEF ADI:</span>
                <span className="text-slate-200 font-bold text-sm block leading-tight">{activeTarget.name}</span>
                <span className="text-emerald-400 text-[11px]">{activeTarget.period || 'Antik Dönem'}</span>
              </div>

              <div className="grid grid-cols-2 gap-2 bg-slate-950/80 p-2.5 rounded border border-slate-800/80">
                <div>
                  <span className="text-slate-500 text-[10px]">POLAR MESAFE:</span>
                  <p className="text-emerald-400 font-bold text-base">{activeTarget.distanceMeters} m</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px]">AZİMUT AÇISI:</span>
                  <p className="text-cyan-400 font-bold text-base">{activeTarget.azimuthDeg}°</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px]">DERİNLİK (Z):</span>
                  <p className="text-amber-400 font-bold text-base">{activeTarget.depthMeters} m</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px]">SİNYAL REZONANSI:</span>
                  <p className="text-emerald-400 font-bold text-base">%{activeTarget.signalStrength}</p>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] bg-slate-900/60 px-2 py-1.5 rounded">
                <span className="text-slate-400">Frekans:</span>
                <span className="text-emerald-300 font-bold">{activeTarget.frequency}</span>
              </div>

              <div className="flex items-center justify-between text-[11px] bg-slate-900/60 px-2 py-1.5 rounded">
                <span className="text-slate-400">Demir (Fe) İndeksi:</span>
                <span className={activeTarget.feRatio > 20 ? 'text-red-400 font-bold' : 'text-emerald-400 font-bold'}>
                  %{activeTarget.feRatio} {activeTarget.feRatio > 20 ? '(Ferromanyetik)' : '(Kıymetli Metal)'}
                </span>
              </div>
            </div>
          ) : (
            <div className="text-center py-6 text-slate-500 font-mono-code text-xs">
              <Crosshair size={24} className="mx-auto mb-2 text-slate-700 animate-pulse" />
              <p>Radar dairesindeki hedeflere tıklayarak polar açı ve derinlik verilerini inceleyin.</p>
            </div>
          )}
        </div>

        {/* Legend */}
        <div className="bg-[#05080e] rounded-xl border border-slate-800 p-3.5 text-xs font-mono-code space-y-2">
          <span className="text-slate-400 font-tech font-semibold block text-[11px] border-b border-slate-800 pb-1">
            RADAR RENK LEJANTI
          </span>
          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 inline-block" />
              <span className="text-slate-300">Altın / Kasa / Küp</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300 inline-block" />
              <span className="text-slate-300">Gümüş (Silver)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" />
              <span className="text-slate-300">Boşluk / Oda / Tünel</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" />
              <span className="text-slate-300">Yeraltı Suyu / Akifer</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" />
              <span className="text-slate-300">Bronz / Bakır</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" />
              <span className="text-red-400 font-bold">Kaya / Su Tuzağı</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
