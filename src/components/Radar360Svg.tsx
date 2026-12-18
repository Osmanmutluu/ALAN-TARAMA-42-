import React, { useState, useEffect, useRef } from 'react';
import { TargetPreset, MapAnomaly } from '../types/detector';
import { audioSynth } from '../services/audioSynthesizer';
import { 
  Crosshair, 
  ZoomIn, 
  ZoomOut, 
  Volume2, 
  VolumeX, 
  Compass, 
  Radio, 
  Layers, 
  Target, 
  Activity,
  Maximize2
} from 'lucide-react';

interface Radar360SvgProps {
  currentPreset: TargetPreset;
  anomalies: MapAnomaly[];
  onSelectAnomaly: (anomaly: MapAnomaly) => void;
  selectedAnomaly: MapAnomaly | null;
  feRatio: number;
  sensitivity: number;
  offlineMode: boolean;
  satelliteUplinkActive: boolean;
}

interface RadarBlip {
  id: string;
  name: string;
  category: string;
  distanceMeters: number; // in meters (0 to current max range)
  azimuthDeg: number;     // 0 to 360 deg
  depthMeters: number;
  frequency: string;
  feRatio: number;
  signalStrength: number;
  period?: string;
  trapWarning?: boolean;
}

export const Radar360Svg: React.FC<Radar360SvgProps> = ({
  currentPreset,
  anomalies,
  onSelectAnomaly,
  selectedAnomaly,
  feRatio,
  sensitivity,
  offlineMode,
  satelliteUplinkActive,
}) => {
  const [sweepAngle, setSweepAngle] = useState<number>(0);
  const [maxRangeMeters, setMaxRangeMeters] = useState<number>(100);
  const [sweepSpeed, setSweepSpeed] = useState<number>(1.2); // rotations per 10s
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [pulseActive, setPulseActive] = useState<boolean>(true);
  const [pulseRadius, setPulseRadius] = useState<number>(0);
  const [activeBlip, setActiveBlip] = useState<RadarBlip | null>(null);
  const [showPolarGrid, setShowPolarGrid] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<'all' | 'filtered'>('all');

  const prevAngleRef = useRef<number>(0);

  // Convert map anomalies and current selected preset into radar blips on polar plane
  const blips: RadarBlip[] = React.useMemo(() => {
    // Generate deterministic polar positions for the anomalies
    return anomalies.map((anom, idx) => {
      // Deterministic angle and distance based on lat/lng hash
      const hashAngle = Math.abs((anom.lat * 1000 + anom.lng * 2000 + idx * 37) % 360);
      // Normalized distance within 10m to 480m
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
  }, [anomalies]);

  // Real-time animation loop for the scanning sweep beam and radar pulses
  useEffect(() => {
    let animId: number;
    let lastTime = performance.now();

    const animate = (time: number) => {
      const dt = (time - lastTime) / 1000;
      lastTime = time;

      setSweepAngle((prev) => {
        const next = (prev + sweepSpeed * 60 * dt) % 360;
        
        // Check if the beam just crossed any blip within the current view range
        blips.forEach((blip) => {
          if (blip.distanceMeters <= maxRangeMeters) {
            const angleDiff = Math.abs(next - blip.azimuthDeg);
            if (angleDiff < 3 && Math.abs(prev - blip.azimuthDeg) >= 3 && soundEnabled) {
              audioSynth.playRadarPing(blip.trapWarning ? 1200 : 800 + blip.signalStrength * 6);
            }
          }
        });

        prevAngleRef.current = next;
        return next;
      });

      // Pulse expanding circle
      setPulseRadius((prev) => (prev > 180 ? 0 : prev + 90 * dt));

      animId = requestAnimationFrame(animate);
    };

    animId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animId);
  }, [sweepSpeed, blips, maxRangeMeters, soundEnabled]);

  // Center coordinates of the 400x400 SVG radar
  const size = 440;
  const center = size / 2;
  const radius = center - 28;

  // Convert polar coordinates (distance, azimuth) to Cartesian SVG (x, y)
  const polarToCartesian = (distMeters: number, azimuthDegrees: number) => {
    const clampedDist = Math.min(distMeters, maxRangeMeters);
    const r = (clampedDist / maxRangeMeters) * radius;
    // 0 deg = North (top), 90 deg = East (right), clockwise
    const rad = ((azimuthDegrees - 90) * Math.PI) / 180;
    return {
      x: center + r * Math.cos(rad),
      y: center + r * Math.sin(rad),
    };
  };

  // SVG sweep beam geometry (wedge with trailing gradient)
  const sweepRad = ((sweepAngle - 90) * Math.PI) / 180;
  const beamX = center + radius * Math.cos(sweepRad);
  const beamY = center + radius * Math.sin(sweepRad);

  const trailRad = ((sweepAngle - 135) * Math.PI) / 180;
  const trailX = center + radius * Math.cos(trailRad);
  const trailY = center + radius * Math.sin(trailRad);

  // Blip color based on target category
  const getBlipColor = (blip: RadarBlip) => {
    const cat = blip.name.toLowerCase() + ' ' + blip.category.toLowerCase();
    if (blip.trapWarning) return '#ef4444'; // Red for traps
    if (cat.includes('altın') || cat.includes('gold') || cat.includes('kasa')) return '#eab308'; // Gold
    if (cat.includes('gümüş') || cat.includes('silver')) return '#cbd5e1'; // Silver
    if (cat.includes('boşluk') || cat.includes('oda') || cat.includes('tünel')) return '#06b6d4'; // Cyan
    if (cat.includes('su') || cat.includes('akifer')) return '#3b82f6'; // Blue
    if (cat.includes('bronz') || cat.includes('bakır')) return '#f97316'; // Bronze/Orange
    if (cat.includes('elmas') || cat.includes('mücevher')) return '#d946ef'; // Magenta
    if (cat.includes('lahit') || cat.includes('mezar')) return '#a855f7'; // Purple
    return '#10b981'; // Default Emerald
  };

  const handleBlipClick = (blip: RadarBlip) => {
    setActiveBlip(blip);
    audioSynth.playTargetLock();
    const matched = anomalies.find((a) => a.id === blip.id);
    if (matched) {
      onSelectAnomaly(matched);
    }
  };

  // Concentric range circles (4 rings: 25%, 50%, 75%, 100% of max range)
  const rangeRings = [0.25, 0.5, 0.75, 1.0];

  return (
    <div className="flex flex-col lg:flex-row gap-4 items-stretch">
      {/* Radar Canvas / SVG Display */}
      <div className="flex-1 bg-[#05080e] rounded-xl border border-emerald-500/30 p-3 sm:p-5 relative overflow-hidden shadow-2xl flex flex-col items-center">
        {/* Ambient background glow */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.08)_0%,transparent_70%)] pointer-events-none" />

        {/* Top Control Bar inside Radar */}
        <div className="w-full flex items-center justify-between z-10 mb-2 px-1">
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
            <span className="font-tech text-xs tracking-wider text-emerald-400 font-semibold uppercase">
              360° POLAR RADAR TARAYICI
            </span>
            <span className="text-[10px] text-slate-500 font-mono-code hidden sm:inline">
              [AZ: {Math.round(sweepAngle)}°]
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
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

        {/* SVG Viewport */}
        <div className="relative w-full max-w-[420px] aspect-square flex items-center justify-center my-auto">
          <svg
            viewBox={`0 0 ${size} ${size}`}
            className="w-full h-full drop-shadow-[0_0_20px_rgba(16,185,129,0.2)]"
          >
            <defs>
              {/* Radar sweep beam gradient */}
              <radialGradient id="radarSweepGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                <stop offset="80%" stopColor="#10b981" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
              </radialGradient>

              {/* Wedge Gradient */}
              <linearGradient id="beamTrail" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#34d399" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#059669" stopOpacity="0.0" />
              </linearGradient>

              {/* Target glow filter */}
              <filter id="blipGlow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Radar Scope Outer Rim */}
            <circle
              cx={center}
              cy={center}
              r={radius + 12}
              fill="#060c14"
              stroke="#1e293b"
              strokeWidth="4"
            />
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="#02060a"
              stroke="#065f46"
              strokeWidth="2"
            />

            {/* Pulsing Concentric Expanding Wave */}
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

            {/* Concentric Distance Range Rings */}
            {rangeRings.map((fraction, idx) => {
              const r = radius * fraction;
              const distLabel = Math.round(maxRangeMeters * fraction);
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
                  {/* Distance text on north line */}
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

            {/* Polar Coordinate Radial Spokes (Every 30 degrees) */}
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

            {/* Degree Marks along Outer Rim */}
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

            {/* Cardinal Direction Text Labels */}
            <text
              x={center}
              y={center - radius + 20}
              fill="#34d399"
              fontSize="12"
              fontWeight="bold"
              textAnchor="middle"
              fontFamily="Chakra Petch, sans-serif"
            >
              K (0°)
            </text>
            <text
              x={center + radius - 20}
              y={center + 4}
              fill="#34d399"
              fontSize="12"
              fontWeight="bold"
              textAnchor="middle"
              fontFamily="Chakra Petch, sans-serif"
            >
              D (90°)
            </text>
            <text
              x={center}
              y={center + radius - 10}
              fill="#34d399"
              fontSize="12"
              fontWeight="bold"
              textAnchor="middle"
              fontFamily="Chakra Petch, sans-serif"
            >
              G (180°)
            </text>
            <text
              x={center - radius + 20}
              y={center + 4}
              fill="#34d399"
              fontSize="12"
              fontWeight="bold"
              textAnchor="middle"
              fontFamily="Chakra Petch, sans-serif"
            >
              B (270°)
            </text>

            {/* Rotating Sweep Beam with 45° Trailing Sector */}
            <path
              d={`M ${center} ${center} L ${beamX} ${beamY} A ${radius} ${radius} 0 0 0 ${trailX} ${trailY} Z`}
              fill="url(#beamTrail)"
              opacity="0.3"
            />
            {/* Primary Sharp Beam Line */}
            <line
              x1={center}
              y1={center}
              x2={beamX}
              y2={beamY}
              stroke="#6ee7b7"
              strokeWidth="2"
              opacity="0.9"
            />

            {/* Center Origin Crosshair */}
            <circle cx={center} cy={center} r="4" fill="#10b981" />
            <circle cx={center} cy={center} r="10" fill="none" stroke="#10b981" strokeWidth="1" opacity="0.6" />

            {/* Detected Target Blips on Polar Plane */}
            {blips.map((blip) => {
              if (blip.distanceMeters > maxRangeMeters) return null;
              const { x, y } = polarToCartesian(blip.distanceMeters, blip.azimuthDeg);
              const color = getBlipColor(blip);
              const isSelected = selectedAnomaly?.id === blip.id || activeBlip?.id === blip.id;

              // Angular difference between sweep beam and target for phosphor decay brightness
              const deltaAngle = (sweepAngle - blip.azimuthDeg + 360) % 360;
              const isFreshlyScanned = deltaAngle < 50;
              const blipOpacity = isFreshlyScanned ? 1.0 : Math.max(0.35, 1 - deltaAngle / 280);

              return (
                <g
                  key={blip.id}
                  className="cursor-pointer transition-transform hover:scale-125"
                  onClick={() => handleBlipClick(blip)}
                >
                  {/* Outer pulse when selected or freshly swept */}
                  {isSelected && (
                    <circle
                      cx={x}
                      cy={y}
                      r="12"
                      fill="none"
                      stroke={color}
                      strokeWidth="1.5"
                      strokeDasharray="2,2"
                      className="animate-spin"
                    />
                  )}
                  {/* Blip Glow */}
                  <circle
                    cx={x}
                    cy={y}
                    r={isSelected ? 6 : 4.5}
                    fill={color}
                    opacity={blipOpacity}
                    filter="url(#blipGlow)"
                  />
                  {/* Blip Center Dot */}
                  <circle
                    cx={x}
                    cy={y}
                    r={isSelected ? 3 : 2}
                    fill="#ffffff"
                  />

                  {/* Target Label */}
                  <text
                    x={x + 7}
                    y={y + 3}
                    fill={color}
                    fontSize="9"
                    fontWeight={isSelected ? 'bold' : 'normal'}
                    fontFamily="JetBrains Mono, monospace"
                    opacity={isSelected ? 1 : blipOpacity * 0.9}
                  >
                    {blip.name.split('-')[0].split(' ')[0]} ({blip.distanceMeters}m)
                  </text>
                </g>
              );
            })}
          </svg>

          {/* CRT scanlines effect overlay */}
          <div className="absolute inset-0 scanlines rounded-full pointer-events-none" />
        </div>

        {/* Bottom Quick Range & Azimuth Selector */}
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

      {/* Side Tactical Telemetry & Target Inspector */}
      <div className="w-full lg:w-80 flex flex-col gap-3">
        {/* Active Selected Target Box */}
        <div className="bg-[#05080e] rounded-xl border border-slate-800 p-4 shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
            <div className="flex items-center gap-2 text-xs font-tech font-bold text-slate-200">
              <Target size={14} className="text-emerald-400" />
              <span>HEDEF ANALİZÖRÜ (POLAR)</span>
            </div>
            {activeBlip?.trapWarning && (
              <span className="text-[10px] bg-red-950 text-red-400 px-1.5 py-0.5 rounded font-mono-code border border-red-800">
                TUZAKLI BÖLGE
              </span>
            )}
          </div>

          {activeBlip ? (
            <div className="space-y-2.5 text-xs font-mono-code">
              <div>
                <span className="text-slate-500 text-[10px] block">HEDEF ADI:</span>
                <span className="text-slate-200 font-bold text-sm block leading-tight">{activeBlip.name}</span>
                <span className="text-emerald-400 text-[11px]">{activeBlip.period || 'Antik Dönem'}</span>
              </div>

              <div className="grid grid-cols-2 gap-2 bg-slate-950/80 p-2.5 rounded border border-slate-800/80">
                <div>
                  <span className="text-slate-500 text-[10px]">POLAR MESAFE:</span>
                  <p className="text-emerald-400 font-bold text-base">{activeBlip.distanceMeters} m</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px]">AZİMUT AÇISI:</span>
                  <p className="text-cyan-400 font-bold text-base">{activeBlip.azimuthDeg}°</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px]">DERİNLİK (Z):</span>
                  <p className="text-amber-400 font-bold text-base">{activeBlip.depthMeters} m</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px]">SİNYAL REZONANSI:</span>
                  <p className="text-emerald-400 font-bold text-base">%{activeBlip.signalStrength}</p>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] bg-slate-900/60 px-2 py-1.5 rounded">
                <span className="text-slate-400">Frekans:</span>
                <span className="text-emerald-300 font-bold">{activeBlip.frequency}</span>
              </div>

              <div className="flex items-center justify-between text-[11px] bg-slate-900/60 px-2 py-1.5 rounded">
                <span className="text-slate-400">Demir (Fe) İndeksi:</span>
                <span className={activeBlip.feRatio > 20 ? 'text-red-400 font-bold' : 'text-emerald-400 font-bold'}>
                  %{activeBlip.feRatio} {activeBlip.feRatio > 20 ? '(Ferromanyetik)' : '(Kıymetli Metal)'}
                </span>
              </div>

              <button
                onClick={() => {
                  const match = anomalies.find((a) => a.id === activeBlip.id);
                  if (match) onSelectAnomaly(match);
                }}
                className="w-full mt-2 py-2 px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-tech font-bold rounded flex items-center justify-center gap-2 transition-colors"
              >
                <Crosshair size={14} />
                <span>ÇUBUK & JENERATÖRE KİLİTLE</span>
              </button>
            </div>
          ) : (
            <div className="text-center py-6 text-slate-500 font-mono-code text-xs">
              <Crosshair size={24} className="mx-auto mb-2 text-slate-700 animate-pulse" />
              <p>Radar ekranındaki bir hedefe tıklayarak polar ve derinlik verilerini inceleyin.</p>
              <p className="text-[10px] text-slate-600 mt-1">Toplam {blips.length} anomali taranıyor.</p>
            </div>
          )}
        </div>

        {/* Tactical Legend & Status Indicators */}
        <div className="bg-[#05080e] rounded-xl border border-slate-800 p-3.5 text-xs font-mono-code space-y-2">
          <span className="text-slate-400 font-tech font-semibold block text-[11px] border-b border-slate-800 pb-1">
            RADAR RENK LEJANTI
          </span>
          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 inline-block shadow-[0_0_8px_rgba(250,204,21,0.5)]" />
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
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block shadow-[0_0_8px_rgba(239,68,68,0.5)]" />
              <span className="text-red-400 font-bold">Kaya / Su Tuzağı</span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400">
            <span>Uplink Durumu:</span>
            <span className={satelliteUplinkActive ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
              {satelliteUplinkActive ? 'SENTINEL-2 CANLI' : 'LOKAL TAMPONDA'}
            </span>
          </div>
          <div className="flex items-center justify-between text-[10px] text-slate-400">
            <span>Çalışma Modu:</span>
            <span className={offlineMode ? 'text-cyan-400 font-bold' : 'text-emerald-400'}>
              {offlineMode ? 'ÇEVRİMDIŞI SAHA (OFFLINE)' : 'ÇEVRİMİÇİ UYDU'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
