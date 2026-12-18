import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LiveGeoLocation, TargetPreset } from '../types/detector';
import {
  ALL_SATELLITE_IDS,
  TACTICAL_SATELLITE_SYSTEMS,
  computeMultiSatelliteDepthFusion,
} from '../lib/satelliteSystems';
import { resolveAddressOrCoordinate } from '../lib/mathAutoScanEngine';
import { audioSynth } from '../services/audioSynthesizer';
import {
  Building2,
  Compass,
  Layers,
  MapPin,
  Navigation,
  Play,
  Radar,
  Search,
  Sparkles,
  Square,
} from 'lucide-react';

export type ImagingEngineId =
  | 'kiln_heat'
  | 'ruin_radar'
  | 'citadel_th'
  | 'tombs_scan'
  | 'ancient_ir'
  | 'dig_lens'
  | 'site_heat';

export type SurferDimensionMode = '2d' | '3d' | '4d' | '5d';

const IMAGING_ENGINES: Array<{
  id: ImagingEngineId;
  label: string;
  desc: string;
  accent: string;
}> = [
  { id: 'kiln_heat', label: 'KILN-HEAT', desc: 'Termal Fırın, Horasan & Metal Isı İzi', accent: '#f97316' },
  { id: 'ruin_radar', label: 'RUIN-RADAR', desc: 'Mimari Kalıntı, Tünel & Duvar Radarı', accent: '#22d3ee' },
  { id: 'citadel_th', label: 'CITADEL-TH', desc: 'Hisar, Mahzen & Kalın Taş Duvar IR', accent: '#eab308' },
  { id: 'tombs_scan', label: 'TOMBS-SCAN', desc: 'Lahit, Oda Mezar & Çoklu Kemer Tarama', accent: '#a855f7' },
  { id: 'ancient_ir', label: 'ANCIENT-IR', desc: 'Boşluksuz Toprak Soymetal & Antik IR', accent: '#10b981' },
  { id: 'dig_lens', label: 'DIG-LENS', desc: 'Kazı Noktası Mikro-Katman Odak', accent: '#38bdf8' },
  { id: 'site_heat', label: 'SITE-HEAT', desc: 'Alan Termal İletkenlik Farkı', accent: '#f43f5e' },
];

interface SubsurfaceArchitectureVisualizerProps {
  currentPreset: TargetPreset;
  selectedSatelliteIds?: string[];
  isSolidGroundMode?: boolean;
  onToggleSolidGroundMode?: (solid: boolean) => void;
  onSelectImagingEngine?: (engineId: ImagingEngineId) => void;
  liveLocation?: LiveGeoLocation | null;
  onUpdateLiveLocation?: (loc: LiveGeoLocation) => void;
}

export const SubsurfaceArchitectureVisualizer: React.FC<SubsurfaceArchitectureVisualizerProps> = ({
  currentPreset,
  selectedSatelliteIds = ALL_SATELLITE_IDS,
  isSolidGroundMode = false,
  onToggleSolidGroundMode,
  liveLocation,
  onUpdateLiveLocation,
}) => {
  const [activeEngine, setActiveEngine] = useState<ImagingEngineId>('ruin_radar');
  const [surferMode, setSurferMode] = useState<SurferDimensionMode>('3d');
  const [detectedRoomCount, setDetectedRoomCount] = useState<number>(3);
  const [showTunnelNetwork, setShowTunnelNetwork] = useState<boolean>(true);
  const [showLayersOverlay, setShowLayersOverlay] = useState<boolean>(true);
  const [rotationDeg, setRotationDeg] = useState<number>(36);
  const [phase4dTick, setPhase4dTick] = useState<number>(0);
  const [is4dPlaying, setIs4dPlaying] = useState<boolean>(true);

  // Location / Coordinate / Address Map State
  const [locationQuery, setLocationQuery] = useState<string>('Ankara Gordion (39.92077, 32.85411)');
  const [resolvedAddressLabel, setResolvedAddressLabel] = useState<string>(
    'Ankara / İç Anadolu Bölgesi'
  );
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>({
    lat: liveLocation?.lat ?? 39.92077,
    lng: liveLocation?.lng ?? 32.85411,
  });

  const surferCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (liveLocation) {
      setMapCenter({ lat: liveLocation.lat, lng: liveLocation.lng });
    }
  }, [liveLocation]);

  useEffect(() => {
    if (!is4dPlaying || (surferMode !== '4d' && surferMode !== '5d')) return;
    const id = window.setInterval(() => {
      setPhase4dTick((prev) => (prev + 1) % 360);
    }, 90);
    return () => window.clearInterval(id);
  }, [is4dPlaying, surferMode]);

  const fusion = useMemo(
    () => computeMultiSatelliteDepthFusion(currentPreset, selectedSatelliteIds, isSolidGroundMode),
    [currentPreset, selectedSatelliteIds, isSolidGroundMode]
  );

  const activeMeta = useMemo(
    () => IMAGING_ENGINES.find((e) => e.id === activeEngine) || IMAGING_ENGINES[0],
    [activeEngine]
  );

  const effectiveDepth = fusion.estimatedDepthMeters;
  const targetDepthRatio = Math.max(0.10, Math.min(0.90, effectiveDepth / 100));
  const targetY = 62 + targetDepthRatio * 220;

  // Render Surfer 2D / 3D / 4D / 5D + Coordinate Map Canvas
  useEffect(() => {
    const canvas = surferCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Background dark marine/geophysics grid
    ctx.fillStyle = '#030812';
    ctx.fillRect(0, 0, w, h);

    const tRad = (phase4dTick * Math.PI) / 180;
    const cols = 38;
    const rows = 22;

    const fieldVal = (gx: number, gy: number) => {
      const nx = (gx / (cols - 1)) * 2 - 1;
      const ny = (gy / (rows - 1)) * 2 - 1;
      const r1 = nx * nx + ny * ny;
      const peak1 = Math.exp(-r1 * 5.2) * (0.7 + 0.3 * Math.cos(tRad));
      const peak2 =
        !isSolidGroundMode
          ? Math.exp(-((nx - 0.42) ** 2 + (ny + 0.28) ** 2) * 8.5) * 0.65
          : 0;
      const wave =
        surferMode === '4d' || surferMode === '5d'
          ? 0.14 * Math.sin(nx * 5 + tRad) * Math.cos(ny * 4 - tRad)
          : 0.08 * Math.sin(nx * 4) * Math.cos(ny * 4);
      return Math.max(0, Math.min(1, peak1 + peak2 + wave));
    };

    const jetColor = (val: number, alpha = 0.85) => {
      const r = Math.round(255 * Math.max(0, Math.min(1, 1.5 - Math.abs(4 * val - 3))));
      const g = Math.round(255 * Math.max(0, Math.min(1, 1.5 - Math.abs(4 * val - 2))));
      const b = Math.round(255 * Math.max(0, Math.min(1, 1.5 - Math.abs(4 * val - 1))));
      return `rgba(${r},${g},${b},${alpha})`;
    };

    if (surferMode === '2d') {
      // Surfer 2D Thermal + Magnetic Contour Isoline Map over Lat/Lng Coordinate Grid
      const cw = w / cols;
      const ch = h / rows;
      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          const val = fieldVal(gx, gy);
          ctx.fillStyle = jetColor(val, 0.72);
          ctx.fillRect(gx * cw, gy * ch, cw + 1, ch + 1);
          if (Math.abs((val * 10) % 1 - 0.5) < 0.09) {
            ctx.strokeStyle = 'rgba(255,255,255,0.28)';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(gx * cw, gy * ch, cw, ch);
          }
        }
      }
    } else {
      // Surfer 3D / 4D / 5D Isometric Wireframe Surface & Subsurface Volumetric Projection
      const rad = (rotationDeg * Math.PI) / 180;
      const cosR = Math.cos(rad);
      const sinR = Math.sin(rad);

      const project3D = (nx: number, ny: number, zVal: number) => {
        const rx = nx * cosR - ny * sinR;
        const ry = nx * sinR + ny * cosR;
        const px = w * 0.5 + rx * (w * 0.34);
        const py = h * 0.52 + ry * (h * 0.19) - zVal * (h * 0.32);
        return { px, py };
      };

      for (let gy = 0; gy < rows - 1; gy++) {
        for (let gx = 0; gx < cols - 1; gx++) {
          const nx0 = (gx / (cols - 1)) * 2 - 1;
          const ny0 = (gy / (rows - 1)) * 2 - 1;
          const nx1 = ((gx + 1) / (cols - 1)) * 2 - 1;
          const ny1 = ((gy + 1) / (rows - 1)) * 2 - 1;
          const z00 = fieldVal(gx, gy);
          const z10 = fieldVal(gx + 1, gy);
          const z01 = fieldVal(gx, gy + 1);

          const p00 = project3D(nx0, ny0, z00);
          const p10 = project3D(nx1, ny0, z10);
          const p01 = project3D(nx0, ny1, z01);

          ctx.strokeStyle = jetColor(z00, surferMode === '5d' ? 0.92 : 0.78);
          ctx.lineWidth = surferMode === '5d' ? 1.4 : 1.05;
          ctx.beginPath();
          ctx.moveTo(p00.px, p00.py);
          ctx.lineTo(p10.px, p10.py);
          ctx.moveTo(p00.px, p00.py);
          ctx.lineTo(p01.px, p01.py);
          ctx.stroke();
        }
      }

      // 5D Vector Pillars across Active Satellite Constellations
      if (surferMode === '5d') {
        const pillars = [
          { nx: 0, ny: 0, label: `DERİNLİK ${effectiveDepth}m` },
          { nx: 0.42, ny: -0.28, label: isSolidGroundMode ? 'SOYMETAL' : 'ODA/TÜNEL' },
          { nx: -0.45, ny: 0.32, label: `TERMAL ${activeMeta.label}` },
        ];
        pillars.forEach((pil) => {
          const base = project3D(pil.nx, pil.ny, 0);
          const top = project3D(pil.nx, pil.ny, 1.05);
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(base.px, base.py);
          ctx.lineTo(top.px, top.py);
          ctx.stroke();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(top.px, top.py, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = 'bold 10px monospace';
          ctx.fillText(pil.label, top.px + 7, top.py + 3);
        });
      }
    }

    // Coordinate Map Grid Overlay & Target Crosshair
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.16)';
    ctx.lineWidth = 1;
    for (let x = 60; x < w; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 45; y < h; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Center Coordinate Pin
    const cx = w * 0.5;
    const cy = h * 0.52;
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.moveTo(cx - 24, cy);
    ctx.lineTo(cx + 24, cy);
    ctx.moveTo(cx, cy - 24);
    ctx.lineTo(cx, cy + 24);
    ctx.stroke();

    // Top-left Map Coordinate & Surfer Legend HUD
    ctx.fillStyle = 'rgba(2, 6, 18, 0.86)';
    ctx.fillRect(10, 10, 345, 54);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
    ctx.strokeRect(10, 10, 345, 54);
    ctx.fillStyle = '#22d3ee';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(
      `SURFER ${surferMode.toUpperCase()} · ${mapCenter.lat.toFixed(5)}° K, ${mapCenter.lng.toFixed(5)}° D`,
      18,
      28
    );
    ctx.fillStyle = '#fde047';
    ctx.font = '10px monospace';
    ctx.fillText(
      `${resolvedAddressLabel.slice(0, 44)} · ${fusion.activeSystemCount} UYDU`,
      18,
      44
    );
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText(
      `Derinlik: ${effectiveDepth}m · Saflık: %${fusion.soymetalPurityScore}`,
      18,
      58
    );
  }, [
    surferMode,
    rotationDeg,
    phase4dTick,
    isSolidGroundMode,
    effectiveDepth,
    activeMeta,
    mapCenter,
    resolvedAddressLabel,
    fusion.activeSystemCount,
    fusion.soymetalPurityScore,
  ]);

  const handleResolveLocationOnMap = () => {
    const resolved = resolveAddressOrCoordinate(locationQuery);
    setMapCenter({ lat: resolved.lat, lng: resolved.lng });
    setResolvedAddressLabel(resolved.displayName);
    onUpdateLiveLocation?.({
      lat: resolved.lat,
      lng: resolved.lng,
      altitude: 1045,
      accuracy: 2.5,
      timestamp: Date.now(),
    });
    audioSynth.playDit(1320, 0.055, 2, 0.035, 'sine');
  };

  const handleFetchGpsToMap = () => {
    if (!('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = +pos.coords.latitude.toFixed(6);
        const lng = +pos.coords.longitude.toFixed(6);
        setMapCenter({ lat, lng });
        setLocationQuery(`${lat}, ${lng}`);
        setResolvedAddressLabel(`Canlı Cihaz GPS (${lat}, ${lng})`);
        onUpdateLiveLocation?.({
          lat,
          lng,
          altitude: pos.coords.altitude,
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp,
        });
        audioSynth.playSuccessChime();
      },
      () => {
        handleResolveLocationOnMap();
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="instrument-panel rounded-xl p-4 sm:p-5 flex flex-col gap-4 border border-cyan-500/40 bg-[#040812] shadow-2xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-950/80 border border-cyan-500/50 text-cyan-300 shadow-[0_0_16px_rgba(6,182,212,0.28)]">
            <Building2 size={20} className="animate-pulse" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-tech font-bold uppercase tracking-wider text-slate-100 flex flex-wrap items-center gap-2">
              <span>SURFER 2D / 3D / 4D / 5D YERALTI GÖRÜNTÜLEME &amp; KONUM HARİTASI</span>
              <span className="text-[10px] font-mono-code px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-500/50 text-emerald-300">
                {fusion.activeSystemCount} UYDU FÜZYONU · {fusion.estimatedDepthMeters}m ({fusion.estimatedDepthCm} cm)
              </span>
            </h3>
            <p className="text-[11px] font-mono-code text-slate-400">
              COSMO-1 · VELA-SAR · Liana-1 · SAR-Lupe · ARCH-IR · THERM-DIG · RUIN-SWIR · KILN-HEAT Entegre
            </p>
          </div>
        </div>

        {/* Mode Switcher: Architectural Tunnel/Room vs Solid-Ground Soymetal */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-tech font-bold">
          <button
            onClick={() => {
              onToggleSolidGroundMode?.(false);
              setActiveEngine('ruin_radar');
              audioSynth.playDit(1120, 0.05, 1, 0, 'sine');
            }}
            className={`px-3 py-1.5 rounded-lg border transition flex items-center gap-1.5 ${
              !isSolidGroundMode
                ? 'bg-cyan-500 border-cyan-300 text-slate-950 shadow-[0_0_12px_rgba(6,182,212,0.4)]'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            <Building2 size={14} />
            <span>MİMARİ YAPI, TÜNEL &amp; ODA</span>
          </button>

          <button
            onClick={() => {
              onToggleSolidGroundMode?.(true);
              setActiveEngine('ancient_ir');
              audioSynth.playDit(1360, 0.055, 2, 0.035, 'sine');
            }}
            className={`px-3 py-1.5 rounded-lg border transition flex items-center gap-1.5 ${
              isSolidGroundMode
                ? 'bg-yellow-400 border-yellow-200 text-slate-950 shadow-[0_0_14px_rgba(250,204,21,0.45)]'
                : 'bg-yellow-950/40 border-yellow-600/50 text-yellow-200 hover:bg-yellow-900/50'
            }`}
          >
            <Sparkles size={14} />
            <span>BOŞLUKSUZ TOPRAK SOYMETAL (ODA DIŞI)</span>
          </button>
        </div>
      </div>

      {/* Location / Coordinate / Address Map Generator Bar */}
      <div className="rounded-xl border border-emerald-500/40 bg-[#030b12] p-3 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-tech font-bold uppercase text-emerald-300 flex items-center gap-1.5">
            <MapPin size={14} />
            <span>KONUM, KOORDİNAT &amp; ADRES HARİTA ÜZERİNDE OLUŞTUR</span>
          </span>
          <div className="flex flex-wrap gap-1.5 text-[10px] font-tech font-bold">
            {(['2d', '3d', '4d', '5d'] as SurferDimensionMode[]).map((dim) => (
              <button
                key={dim}
                type="button"
                onClick={() => {
                  setSurferMode(dim);
                  audioSynth.playDit(1220, 0.04, 1, 0, 'sine');
                }}
                className={`px-3 py-1 rounded border uppercase transition ${
                  surferMode === dim
                    ? 'bg-amber-400 border-amber-200 text-slate-950 shadow-[0_0_10px_rgba(251,191,36,0.4)]'
                    : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-amber-400/50'
                }`}
              >
                SURFER {dim.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-2.5 text-slate-500" />
            <input
              type="text"
              value={locationQuery}
              onChange={(e) => setLocationQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleResolveLocationOnMap();
              }}
              placeholder="Adres veya Enlem, Boylam yazın (ör: Ankara, İzmir Efes, 39.92077, 32.85411)..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono-code text-cyan-200 focus:outline-none focus:border-emerald-400"
            />
          </div>
          <button
            type="button"
            onClick={handleResolveLocationOnMap}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-tech font-bold text-xs uppercase flex items-center justify-center gap-1.5 transition shrink-0"
          >
            <Compass size={14} />
            <span>HARİTADA OLUŞTUR</span>
          </button>
          <button
            type="button"
            onClick={handleFetchGpsToMap}
            className="px-3 py-1.5 rounded-lg border border-cyan-500/50 bg-cyan-950/50 hover:bg-cyan-900/60 text-cyan-200 font-tech font-bold text-xs uppercase flex items-center justify-center gap-1.5 transition shrink-0"
          >
            <Navigation size={13} />
            <span>GPS AL</span>
          </button>
        </div>

        {/* Surfer 2D / 3D / 4D / 5D + Coordinate Contour Canvas */}
        <div className="rounded-lg border border-slate-800 bg-[#02060e] overflow-hidden">
          <canvas
            ref={surferCanvasRef}
            width={760}
            height={250}
            className="w-full h-auto block"
          />
          <div className="px-3 py-2 bg-[#040913] border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-code">
            <span className="text-cyan-300">
              <Layers size={12} className="inline mr-1" />
              Mod: <b>SURFER {surferMode.toUpperCase()}</b> · Konum: <b>{resolvedAddressLabel}</b>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {surferMode !== '2d' && (
                <label className="flex items-center gap-1.5 text-slate-300">
                  <span>Açı: {rotationDeg}°</span>
                  <input
                    type="range"
                    min={5}
                    max={85}
                    value={rotationDeg}
                    onChange={(e) => setRotationDeg(Number(e.target.value))}
                    className="w-24 accent-amber-400"
                  />
                </label>
              )}
              {(surferMode === '4d' || surferMode === '5d') && (
                <button
                  type="button"
                  onClick={() => setIs4dPlaying((p) => !p)}
                  className="px-2 py-0.5 rounded border border-amber-500/50 bg-amber-950/50 text-amber-200 flex items-center gap-1"
                >
                  {is4dPlaying ? <Square size={10} /> : <Play size={10} />}
                  <span>{is4dPlaying ? '4D/5D Faz Durdur' : '4D/5D Faz Oynat'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 7 Subsurface Imaging Engines Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2">
        {IMAGING_ENGINES.map((eng) => {
          const active = activeEngine === eng.id;
          return (
            <button
              key={eng.id}
              onClick={() => {
                setActiveEngine(eng.id);
                audioSynth.playDit(1200, 0.04, 1, 0, 'sine');
              }}
              className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between gap-1 ${
                active
                  ? 'bg-slate-900 text-white shadow-[0_0_12px_rgba(34,211,238,0.25)]'
                  : 'bg-[#02050b] border-slate-800/80 text-slate-300 hover:text-white'
              }`}
              style={active ? { borderColor: eng.accent } : undefined}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-tech font-bold" style={{ color: active ? eng.accent : undefined }}>
                  {eng.label}
                </span>
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: eng.accent, opacity: active ? 1 : 0.45 }}
                />
              </div>
              <span className="block text-[11px] font-mono-code text-slate-300 break-words whitespace-normal leading-snug">
                {eng.desc}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Architectural & Subsurface Graphic Canvas + Telemetry */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: High-Contrast Tactical SVG Architectural Cross-Section */}
        <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#02050b] p-3 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-code text-slate-400">
            <span className="flex items-center gap-1.5 font-bold uppercase" style={{ color: activeMeta.accent }}>
              <Radar size={13} />
              <span>{activeMeta.label} CANLI YERALTI KESİT GRAFİĞİ · {activeMeta.desc}</span>
            </span>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowTunnelNetwork(!showTunnelNetwork)}
                className={`px-2 py-0.5 rounded border ${
                  showTunnelNetwork ? 'border-cyan-500/60 bg-cyan-950/50 text-cyan-200' : 'border-slate-800 text-slate-500'
                }`}
              >
                Tünel/Oda Çizimi
              </button>
              <button
                onClick={() => setShowLayersOverlay(!showLayersOverlay)}
                className={`px-2 py-0.5 rounded border ${
                  showLayersOverlay ? 'border-emerald-500/60 bg-emerald-950/50 text-emerald-200' : 'border-slate-800 text-slate-500'
                }`}
              >
                Katman Izgarası
              </button>
            </div>
          </div>

          <div className="w-full overflow-hidden rounded-lg border border-slate-800/80 bg-[#010308]">
            <svg viewBox="0 0 800 320" className="w-full h-auto block">
              <defs>
                <linearGradient id="archHeatGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={activeMeta.accent} stopOpacity="0.28" />
                  <stop offset="50%" stopColor="#0f172a" stopOpacity="0.7" />
                  <stop offset="100%" stopColor="#020617" stopOpacity="0.95" />
                </linearGradient>
                <radialGradient id="soymetalGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#facc15" stopOpacity="0.95" />
                  <stop offset="45%" stopColor="#eab308" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#eab308" stopOpacity="0" />
                </radialGradient>
                <pattern id="archGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(56,189,248,0.08)" strokeWidth="1" />
                </pattern>
              </defs>

              <rect x="0" y="0" width="800" height="58" fill="#030712" />
              <line x1="0" y1="58" x2="800" y2="58" stroke="#10b981" strokeWidth="2" />
              <text x="14" y="20" fill="#22d3ee" fontSize="11" fontFamily="monospace" fontWeight="bold">
                UYDU FÜZYON KİLİDİ: {fusion.activeSystemCount} SİSTEM (COSMO-1 · VELA-SAR · SAR-Lupe · Kondor-FKA · Razdan)
              </text>
              <text x="14" y="42" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                Yüzey Kotu: 0.0m · Surfer {surferMode.toUpperCase()} · Mod: {isSolidGroundMode ? 'BOŞLUKSUZ TOPRAK SOYMETAL' : 'TÜNEL / ODA / BOŞLUK MİMARİ TARAMA'}
              </text>

              {[180, 410, 620].map((sx, i) => (
                <g key={sx}>
                  <polygon
                    points={`${sx},8 ${sx - 55},58 ${sx + 55},58`}
                    fill={activeMeta.accent}
                    fillOpacity="0.08"
                  />
                  <circle cx={sx} cy="12" r="3" fill={activeMeta.accent} />
                  <text x={sx + 8} y="15" fill="#cbd5e1" fontSize="9" fontFamily="monospace">
                    {TACTICAL_SATELLITE_SYSTEMS[(i * 11) % TACTICAL_SATELLITE_SYSTEMS.length].shortCode}
                  </text>
                </g>
              ))}

              <rect x="0" y="58" width="800" height="262" fill="url(#archHeatGrad)" />
              {showLayersOverlay && (
                <>
                  <rect x="0" y="58" width="800" height="262" fill="url(#archGrid)" />
                  <rect x="0" y="58" width="800" height="44" fill="rgba(120, 82, 48, 0.22)" />
                  <line x1="0" y1="102" x2="800" y2="102" stroke="rgba(251, 191, 36, 0.28)" strokeDasharray="4 4" />
                  <text x="14" y="84" fill="#fcd34d" fontSize="10" fontFamily="monospace">
                    Katman 1: Yüzey Bitkisel &amp; Dolgu Toprak (0 - 2.0 m)
                  </text>

                  <rect x="0" y="102" width="800" height="68" fill="rgba(180, 83, 9, 0.16)" />
                  <line x1="0" y1="170" x2="800" y2="170" stroke="rgba(249, 115, 22, 0.28)" strokeDasharray="4 4" />
                  <text x="14" y="124" fill="#fdba74" fontSize="10" fontFamily="monospace">
                    Katman 2: Sıkı Kırmızı Kil &amp; Horasan Harcı (2.0 - 6.0 m)
                  </text>

                  <rect x="0" y="170" width="800" height="80" fill="rgba(71, 85, 105, 0.22)" />
                  <line x1="0" y1="250" x2="800" y2="250" stroke="rgba(56, 189, 248, 0.28)" strokeDasharray="4 4" />
                  <text x="14" y="192" fill="#cbd5e1" fontSize="10" fontFamily="monospace">
                    Katman 3: Kireçtaşı / Tüf &amp; Mimari Taş Bloklar (6.0 - 15.0 m)
                  </text>

                  <text x="14" y="274" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                    Katman 4: Derin Ana Kaya &amp; Tektonik Tabaka (15.0 - 100.0 m)
                  </text>
                </>
              )}

              {!isSolidGroundMode && showTunnelNetwork ? (
                <g>
                  <rect
                    x="130"
                    y="62"
                    width="34"
                    height={Math.max(70, targetY - 62)}
                    fill="#040b18"
                    stroke="#22d3ee"
                    strokeWidth="2"
                  />
                  <text x="104" y="92" fill="#22d3ee" fontSize="9" fontFamily="monospace" fontWeight="bold">
                    GİRİŞ KUYUSU
                  </text>

                  <path
                    d={`M 164 ${targetY - 12} L 290 ${targetY - 12} L 290 ${targetY + 18} L 164 ${targetY + 18} Z`}
                    fill="#030916"
                    stroke="#38bdf8"
                    strokeWidth="2"
                  />
                  <text x="180" y={targetY + 6} fill="#38bdf8" fontSize="10" fontFamily="monospace" fontWeight="bold">
                    BAĞLANTI TÜNELİ
                  </text>

                  {Array.from({ length: detectedRoomCount }).map((_, idx) => {
                    const rx = 295 + idx * 112;
                    const ry = targetY - 38;
                    const rw = 96;
                    const rh = 68;
                    return (
                      <g key={idx}>
                        <path
                          d={`M ${rx} ${ry + rh} L ${rx} ${ry + 18} Q ${rx + rw / 2} ${ry - 10} ${rx + rw} ${ry + 18} L ${rx + rw} ${ry + rh} Z`}
                          fill="#051324"
                          stroke={activeMeta.accent}
                          strokeWidth="2.2"
                        />
                        <text
                          x={rx + 18}
                          y={ry + 28}
                          fill="#e2e8f0"
                          fontSize="10"
                          fontFamily="monospace"
                          fontWeight="bold"
                        >
                          {idx + 1}. ODA
                        </text>
                        <text x={rx + 14} y={ry + 44} fill="#94a3b8" fontSize="9" fontFamily="monospace">
                          BOŞLUK &amp; KUBBE
                        </text>
                        {idx === detectedRoomCount - 1 && (
                          <>
                            <circle cx={rx + rw / 2} cy={ry + rh - 14} r="18" fill="url(#soymetalGlow)" />
                            <rect
                              x={rx + rw / 2 - 12}
                              y={ry + rh - 18}
                              width="24"
                              height="12"
                              rx="2"
                              fill="#facc15"
                              stroke="#fef08a"
                            />
                          </>
                        )}
                      </g>
                    );
                  })}
                </g>
              ) : (
                <g>
                  <circle cx="420" cy={targetY} r="46" fill="url(#soymetalGlow)" />
                  <ellipse
                    cx="420"
                    cy={targetY}
                    rx="24"
                    ry="13"
                    fill="#facc15"
                    stroke="#fef08a"
                    strokeWidth="2"
                  />
                  <circle cx="310" cy={Math.max(85, targetY - 22)} r="10" fill="#fde047" fillOpacity="0.85" />
                  <circle cx="545" cy={Math.min(285, targetY + 18)} r="8" fill="#cbd5e1" fillOpacity="0.9" />
                  <text x="330" y={targetY - 26} fill="#fde047" fontSize="11" fontFamily="monospace" fontWeight="bold">
                    ★ BOŞLUKSUZ TOPRAK İÇİ SAF SOYMETAL (ODA DIŞI)
                  </text>
                  <text x="355" y={targetY + 32} fill="#10b981" fontSize="10" fontFamily="monospace">
                    Katman İçinde Direkt Gömü · Derinlik: {fusion.estimatedDepthMeters} m ({fusion.estimatedDepthCm} cm)
                  </text>
                </g>
              )}

              <line x1="745" y1="58" x2="745" y2={targetY} stroke="#facc15" strokeWidth="1.5" strokeDasharray="3 3" />
              <circle cx="745" cy={targetY} r="4" fill="#facc15" />
              <rect x="652" y={targetY - 12} width="86" height="22" rx="4" fill="#0f172a" stroke="#facc15" />
              <text x="660" y={targetY + 3} fill="#fde047" fontSize="11" fontFamily="monospace" fontWeight="bold">
                {fusion.estimatedDepthMeters} m ({fusion.estimatedDepthCm}cm)
              </text>
            </svg>
          </div>
        </div>

        {/* Right: Multi-Satellite Structural & Depth Fusion Readout */}
        <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#030710] p-3.5 flex flex-col justify-between gap-3 text-xs font-mono-code">
          <div className="space-y-3">
            <div className="border-b border-slate-800 pb-2">
              <span className="text-[10px] text-cyan-400 uppercase font-bold block">
                OTOMATİK UYDU DERİNLİK FÜZYONU
              </span>
              <span className="text-sm font-tech font-bold text-slate-100 block mt-0.5">
                {currentPreset.name}
              </span>
              <span className="text-[11px] text-emerald-300 block">{fusion.classificationLabel}</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[9px] text-slate-500 block">UYDU NET DERİNLİK</span>
                <span className="text-base font-bold text-amber-300">
                  {fusion.estimatedDepthMeters} m
                </span>
                <span className="block text-[10px] text-slate-400">({fusion.estimatedDepthCm} cm)</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[9px] text-slate-500 block">SOYMETAL SAFLIK</span>
                <span className="text-base font-bold text-emerald-400">
                  %{fusion.soymetalPurityScore}
                </span>
                <span className="block text-[10px] text-slate-400">Güven: %{fusion.depthConfidencePercent}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[9px] text-slate-500 block">BOŞLUKSUZ METAL İND.</span>
                <span className="text-sm font-bold text-yellow-300">
                  %{fusion.solidGroundMetalIndex}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[9px] text-slate-500 block">TÜNEL / ODA YAPISI</span>
                <span className="text-sm font-bold text-cyan-300">
                  {isSolidGroundMode ? 'YOK (%0 Boşluk)' : `%${fusion.cavityStructureScore}`}
                </span>
              </div>
            </div>

            {!isSolidGroundMode && (
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-400 block mb-1.5 uppercase">
                  MİMARİ ODA / BÖLME SAYISI:
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {[1, 2, 3, 4].map((cnt) => (
                    <button
                      key={cnt}
                      onClick={() => setDetectedRoomCount(cnt)}
                      className={`py-1 rounded border text-[11px] font-bold transition ${
                        detectedRoomCount === cnt
                          ? 'bg-cyan-500 border-cyan-300 text-slate-950'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {cnt} Oda
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[10px]">
              <span className="text-slate-500 block">KATMAN PROFİLİ:</span>
              <span className="text-slate-200 font-bold">{fusion.layerProfileSummary}</span>
              <span className="block text-slate-400 mt-1">
                Sinyal Zayıflama Kaybı: {fusion.soilPenetrationLossDb} dB
              </span>
            </div>
          </div>

          <div className="text-[10px] text-cyan-300 border-t border-slate-800 pt-2 flex items-center justify-between">
            <span>Aktif Görüntüleme: {activeMeta.label}</span>
            <span>{fusion.activeSystemCount} Uydu Bağlı</span>
          </div>
        </div>
      </div>
    </div>
  );
};
