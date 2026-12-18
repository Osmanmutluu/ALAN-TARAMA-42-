import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LiveGeoLocation, MapAnomaly, TargetPreset } from '../types/detector';
import {
  PreciousFieldPoint,
  PreciousGroup,
  SURFER_DIM_MODES,
  SurferDimMode,
  buildSurferGridBundle,
  exportAllDimensionsGrdAndKmz,
  project3dIso,
  scanAllPreciousTargets,
  surferScaleColor,
} from '../lib/surferPreciousEngine';
import { audioSynth } from '../services/audioSynthesizer';
import {
  Compass,
  Crosshair,
  Download,
  FileSpreadsheet,
  Globe,
  Layers,
  MapPin,
  Navigation,
  Radar,
  Search,
  Tag,
} from 'lucide-react';

interface SurferPreciousMapPanelProps {
  allPresets: TargetPreset[];
  liveLocation: LiveGeoLocation | null;
  onUpdateLiveLocation: (loc: LiveGeoLocation) => void;
  onSelectTargetToSystem?: (
    preset: TargetPreset,
    pin: MapAnomaly,
    point: PreciousFieldPoint
  ) => void;
}

const DEFAULT_LAT = 36.776857;
const DEFAULT_LON = 36.520832;

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export const SurferPreciousMapPanel: React.FC<SurferPreciousMapPanelProps> = ({
  allPresets,
  liveLocation,
  onUpdateLiveLocation,
  onSelectTargetToSystem,
}) => {
  const initialLat = liveLocation?.lat ?? DEFAULT_LAT;
  const initialLon = liveLocation?.lng ?? DEFAULT_LON;

  const [latInput, setLatInput] = useState<string>(initialLat.toFixed(6));
  const [lonInput, setLonInput] = useState<string>(initialLon.toFixed(6));
  const [centerLat, setCenterLat] = useState<number>(initialLat);
  const [centerLon, setCenterLon] = useState<number>(initialLon);

  const [dimMode, setDimMode] = useState<SurferDimMode>('D5');
  const [groupFilter, setGroupFilter] = useState<'TUMU' | PreciousGroup>('TUMU');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [areaMeters, setAreaMeters] = useState<number>(25);
  const [maxDepthCapM, setMaxDepthCapM] = useState<number>(100);
  const [scanSeed, setScanSeed] = useState<number>(1);
  const [phaseSec, setPhaseSec] = useState<number>(0);
  const [showLabelsOnMap, setShowLabelsOnMap] = useState<boolean>(true);
  const [selectedPoint, setSelectedPoint] = useState<PreciousFieldPoint | null>(null);
  const [azimuth3d, setAzimuth3d] = useState<number>(34);
  const [exportStatus, setExportStatus] = useState<string>('');
  const [gpsLoading, setGpsLoading] = useState<boolean>(false);

  const syncedLiveRef = useRef<{ lat: number | null; lon: number | null }>({
    lat: null,
    lon: null,
  });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Canlı GPS konum güncellendiğinde otomatik senkronize et ve taramayı yenile
  useEffect(() => {
    if (!liveLocation) return;
    const moved =
      syncedLiveRef.current.lat !== liveLocation.lat ||
      syncedLiveRef.current.lon !== liveLocation.lng;
    if (moved) {
      syncedLiveRef.current = { lat: liveLocation.lat, lon: liveLocation.lng };
      setCenterLat(liveLocation.lat);
      setCenterLon(liveLocation.lng);
      setLatInput(liveLocation.lat.toFixed(6));
      setLonInput(liveLocation.lng.toFixed(6));
      setScanSeed((prev) => prev + 1);
      setExportStatus(
        `Canlı GPS fiksi senkronize edildi ve tarama başlatıldı: ${liveLocation.lat.toFixed(6)}, ${liveLocation.lng.toFixed(6)}`
      );
    }
  }, [liveLocation]);

  // 4D/5D zaman-faz animasyonu
  useEffect(() => {
    const timer = window.setInterval(() => {
      setPhaseSec((prev) => prev + 0.85);
    }, 850);
    return () => window.clearInterval(timer);
  }, [dimMode]);

  const allScannedPoints = useMemo(
    () =>
      scanAllPreciousTargets({
        centerLat,
        centerLon,
        areaSizeMeters: areaMeters,
        scanSeed,
        maxDepthCapM,
      }),
    [centerLat, centerLon, areaMeters, scanSeed, maxDepthCapM]
  );

  const filteredPoints = useMemo(() => {
    const byGroup =
      groupFilter === 'TUMU'
        ? allScannedPoints
        : allScannedPoints.filter((p) => p.group === groupFilter);
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    if (!q) return byGroup;
    return byGroup.filter(
      (p) =>
        p.title.toLocaleLowerCase('tr-TR').includes(q) ||
        String(p.rank).includes(q)
    );
  }, [allScannedPoints, groupFilter, searchQuery]);

  useEffect(() => {
    if (!selectedPoint || !filteredPoints.some((p) => p.rank === selectedPoint.rank)) {
      setSelectedPoint(filteredPoints[0] ?? null);
    }
  }, [filteredPoints, selectedPoint]);

  const gridBundle = useMemo(
    () =>
      buildSurferGridBundle({
        centerLat,
        centerLon,
        points: filteredPoints,
        areaSizeMeters: areaMeters,
        phaseSec: Math.floor(phaseSec),
        cols: 32,
        rows: 32,
      }),
    [centerLat, centerLon, filteredPoints, areaMeters, Math.floor(phaseSec)]
  );

  // Canvas çizimi (2D / 3D / 4D / 5D + Hedef Noktaları)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Arazi koyu zemin + koordinat ızgarası
    ctx.fillStyle = '#152017';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 8; i++) {
      const y = (i / 8) * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let j = 0; j <= 8; j++) {
      const x = (j / 8) * w;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    const activeGrid =
      dimMode === 'D2'
        ? gridBundle.grid2D
        : dimMode === 'D3'
        ? gridBundle.grid3D
        : dimMode === 'D4'
        ? gridBundle.grid4D
        : gridBundle.grid5D;

    const spanZ = Math.max(0.001, gridBundle.zMax - gridBundle.zMin);

    if (dimMode === 'D3') {
      for (let r = 0; r < gridBundle.rows - 1; r++) {
        const gy0 = r / (gridBundle.rows - 1);
        const gy1 = (r + 1) / (gridBundle.rows - 1);
        for (let c = 0; c < gridBundle.cols - 1; c++) {
          const gx0 = c / (gridBundle.cols - 1);
          const gx1 = (c + 1) / (gridBundle.cols - 1);

          const z00 = Math.max(0, Math.min(1, (activeGrid[r][c] - gridBundle.zMin) / spanZ));
          const z10 = Math.max(0, Math.min(1, (activeGrid[r][c + 1] - gridBundle.zMin) / spanZ));
          const z11 = Math.max(
            0,
            Math.min(1, (activeGrid[r + 1][c + 1] - gridBundle.zMin) / spanZ)
          );
          const z01 = Math.max(0, Math.min(1, (activeGrid[r + 1][c] - gridBundle.zMin) / spanZ));

          const p00 = project3dIso(gx0, gy0, z00, w, h, azimuth3d, 30);
          const p10 = project3dIso(gx1, gy0, z10, w, h, azimuth3d, 30);
          const p11 = project3dIso(gx1, gy1, z11, w, h, azimuth3d, 30);
          const p01 = project3dIso(gx0, gy1, z01, w, h, azimuth3d, 30);

          const avgZ = (z00 + z10 + z11 + z01) * 0.25;
          ctx.beginPath();
          ctx.moveTo(p00.x, p00.y);
          ctx.lineTo(p10.x, p10.y);
          ctx.lineTo(p11.x, p11.y);
          ctx.lineTo(p01.x, p01.y);
          ctx.closePath();
          ctx.fillStyle = surferScaleColor(avgZ, 0.88);
          ctx.fill();
          ctx.strokeStyle = 'rgba(5, 10, 16, 0.24)';
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }
      }
    } else {
      const cellW = w / gridBundle.cols;
      const cellH = h / gridBundle.rows;
      for (let r = 0; r < gridBundle.rows; r++) {
        const drawRow = gridBundle.rows - 1 - r;
        for (let c = 0; c < gridBundle.cols; c++) {
          const norm = Math.max(0, Math.min(1, (activeGrid[r][c] - gridBundle.zMin) / spanZ));
          ctx.fillStyle = surferScaleColor(norm, 0.82);
          ctx.fillRect(c * cellW, drawRow * cellH, cellW + 0.8, cellH + 0.8);
        }
      }
    }

    // Taranan soymetal noktaları
    filteredPoints.forEach((pt) => {
      const px = pt.normX * w;
      const py = pt.normY * h;
      const isSel = pt.rank === selectedPoint?.rank;
      const dotColor =
        pt.group === 'ALTIN'
          ? '#FFD54F'
          : pt.group === 'GUMUS'
          ? '#80DEEA'
          : pt.group === 'PLATIN_ELEKTRON'
          ? '#EA80FC'
          : '#B9F6CA';

      ctx.beginPath();
      ctx.arc(px, py, isSel ? 7.5 : 4.2, 0, Math.PI * 2);
      ctx.fillStyle = isSel ? '#FFFFFF' : dotColor;
      ctx.fill();

      if (isSel) {
        ctx.beginPath();
        ctx.arc(px, py, 12.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
    });
  }, [dimMode, gridBundle, filteredPoints, selectedPoint, azimuth3d]);

  const handleManualScan = () => {
    const parsedLat = parseFloat(latInput.replace(',', '.').trim());
    const parsedLon = parseFloat(lonInput.replace(',', '.').trim());
    if (
      Number.isFinite(parsedLat) &&
      Number.isFinite(parsedLon) &&
      parsedLat >= -90 &&
      parsedLat <= 90 &&
      parsedLon >= -180 &&
      parsedLon <= 180
    ) {
      setCenterLat(parsedLat);
      setCenterLon(parsedLon);
      setScanSeed((prev) => prev + 1);
      setExportStatus(
        `Koordinat tarandı (${filteredPoints.length} hedef): ${parsedLat.toFixed(6)}, ${parsedLon.toFixed(6)}`
      );
      audioSynth.playDit(1280, 0.05, 2, 0.04, 'sine');
    } else {
      setExportStatus('Geçersiz enlem/boylam formatı.');
    }
  };

  const handleApplyCurrentGps = () => {
    if (!('geolocation' in navigator)) {
      if (liveLocation) {
        setCenterLat(liveLocation.lat);
        setCenterLon(liveLocation.lng);
        setLatInput(liveLocation.lat.toFixed(6));
        setLonInput(liveLocation.lng.toFixed(6));
        setScanSeed((prev) => prev + 1);
      }
      setExportStatus('Tarayıcı konum servisi desteklenmiyor; mevcut koordinatla tarama yenilendi.');
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = +pos.coords.latitude.toFixed(6);
        const lng = +pos.coords.longitude.toFixed(6);
        syncedLiveRef.current = { lat, lon: lng };
        setCenterLat(lat);
        setCenterLon(lng);
        setLatInput(lat.toFixed(6));
        setLonInput(lng.toFixed(6));
        setScanSeed((prev) => prev + 1);
        onUpdateLiveLocation({
          lat,
          lng,
          altitude: pos.coords.altitude,
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp,
        });
        setExportStatus(`Güncel GPS alındı ve tarama yenilendi: ${lat.toFixed(6)}, ${lng.toFixed(6)}`);
        setGpsLoading(false);
        audioSynth.playSuccessChime();
      },
      () => {
        setGpsLoading(false);
        setScanSeed((prev) => prev + 1);
        setExportStatus('GPS fiksi bekleniyor; mevcut koordinatla tarama yenilendi.');
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 1500 }
    );
  };

  const handleExportAllGrdAndKmz = () => {
    const batch = exportAllDimensionsGrdAndKmz(gridBundle, filteredPoints);
    triggerBlobDownload(batch.bundleZipBlob, batch.bundleZipFileName);
    setExportStatus(
      `${batch.grdFiles.length}x GRD (2D–5D) + ${batch.kmzFileName} paketi indirildi`
    );
    audioSynth.playSuccessChime();
  };

  const handleExportActiveGrd = () => {
    const batch = exportAllDimensionsGrdAndKmz(gridBundle, filteredPoints);
    const activeGrd =
      batch.grdFiles.find((f) => f.mode === dimMode) || batch.grdFiles[batch.grdFiles.length - 1];
    const blob = new Blob([activeGrd.content], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(blob, activeGrd.fileName);
    setExportStatus(`Aktif ${dimMode} GRD aktarıldı: ${activeGrd.fileName}`);
    audioSynth.playDit(1320, 0.05, 1, 0, 'sine');
  };

  const handleExportKmzOnly = () => {
    const batch = exportAllDimensionsGrdAndKmz(gridBundle, filteredPoints);
    triggerBlobDownload(batch.kmzBlob, batch.kmzFileName);
    setExportStatus(`KMZ arşivi aktarıldı: ${batch.kmzFileName}`);
    audioSynth.playDit(1320, 0.05, 1, 0, 'sine');
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (filteredPoints.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const tx = (e.clientX - rect.left) / rect.width;
    const ty = (e.clientY - rect.top) / rect.height;

    let nearest = filteredPoints[0];
    let minD2 = Number.POSITIVE_INFINITY;
    for (const p of filteredPoints) {
      const dx = p.normX - tx;
      const dy = p.normY - ty;
      const d2 = dx * dx + dy * dy;
      if (d2 < minD2) {
        minD2 = d2;
        nearest = p;
      }
    }
    setSelectedPoint(nearest);
    audioSynth.playDit(1240, 0.04, 1, 0, 'sine');
  };

  const handleSendSelectedToSystem = (pt: PreciousFieldPoint) => {
    const matchedPreset =
      allPresets.find((p) => {
        const n = p.name.toLocaleLowerCase('tr-TR');
        return (
          (pt.group === 'GUMUS' && (n.includes('gümüş') || p.category === 'gumus')) ||
          (pt.group === 'PLATIN_ELEKTRON' && (n.includes('platin') || p.category === 'soymetal')) ||
          (pt.group === 'ALTIN' && (n.includes('altın') || p.category === 'altin'))
        );
      }) || allPresets[0];

    const customPreset: TargetPreset = {
      ...matchedPreset,
      id: `surfer_pt_${pt.rank}`,
      name: pt.title,
      depthMeters: pt.depthMeters,
      depthRange: `0.3 - ${pt.depthMeters.toFixed(1)} Metre`,
      feIndex: pt.group === 'SOYMETAL' ? 4 : 0,
      description: `Surfer ${dimMode} koordinat taraması (${pt.latitude.toFixed(6)}, ${pt.longitude.toFixed(6)}) · Füzyon %${pt.fusionPercent}`,
    };

    const pin: MapAnomaly = {
      id: `surfer-pin-${pt.rank}-${scanSeed}`,
      title: `#${pt.rank} ${pt.title}`,
      lat: pt.latitude,
      lng: pt.longitude,
      city: 'Surfer 2D-5D Alan Haritası',
      period: `${dimMode} Soymetal Füzyon`,
      targetType: pt.title,
      targetId: customPreset.id,
      depthMeters: pt.depthMeters,
      frequency: customPreset.displayFrequency,
      signalStrength: pt.fusionPercent,
      feRatio: customPreset.feIndex,
      notes: `Anomali: ${pt.anomalyValue.toFixed(1)} | 5D Skor: %${Math.round(pt.score5d * 100)}`,
    };

    onSelectTargetToSystem?.(customPreset, pin, pt);
    setExportStatus(`#${pt.rank} "${pt.title.slice(0, 32)}..." radar & frekans sistemine yüklendi.`);
    audioSynth.playSuccessChime();
  };

  const goldCount = allScannedPoints.filter((p) => p.group === 'ALTIN').length;
  const silverCount = allScannedPoints.filter((p) => p.group === 'GUMUS').length;
  const platinCount = allScannedPoints.filter((p) => p.group === 'PLATIN_ELEKTRON').length;
  const otherCount = allScannedPoints.filter((p) => p.group === 'SOYMETAL').length;

  const verticalGradientStyle = {
    background: `linear-gradient(to bottom, ${Array.from({ length: 13 }, (_, i) =>
      surferScaleColor(1 - i / 12, 1)
    ).join(', ')})`,
  };

  return (
    <div className="instrument-panel rounded-xl p-4 sm:p-5 border border-amber-500/45 bg-[#0a0f14] shadow-2xl flex flex-col gap-3.5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-300">
            <Globe size={19} />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-tech font-bold uppercase tracking-wider text-amber-300">
              SURFER 2D–5D SOYMETAL ALAN HARİTASI · GRD / KMZ &amp; CANLI GPS
            </h2>
            <p className="text-[11px] font-mono-code text-slate-400">
              {allScannedPoints.length} Soymetal Hedefi · Altın / Gümüş / Platin / Elektron · DSAA .GRD (2D–5D) + .KMZ Dışa Aktarım
            </p>
          </div>
        </div>

        {/* GRD/KMZ Export Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleExportAllGrdAndKmz}
            className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-tech font-bold text-xs uppercase flex items-center gap-1.5 shadow-[0_0_12px_rgba(16,185,129,0.35)] transition"
          >
            <Download size={13} />
            <span>GRD/KMZ PAKETİ (2D–5D)</span>
          </button>
          <button
            type="button"
            onClick={handleExportActiveGrd}
            className="px-2.5 py-1.5 rounded-lg border border-cyan-500/50 bg-cyan-950/50 hover:bg-cyan-900/60 text-cyan-200 font-tech font-bold text-[11px] uppercase flex items-center gap-1 transition"
          >
            <FileSpreadsheet size={12} />
            <span>{dimMode} .GRD</span>
          </button>
          <button
            type="button"
            onClick={handleExportKmzOnly}
            className="px-2.5 py-1.5 rounded-lg border border-amber-500/50 bg-amber-950/50 hover:bg-amber-900/60 text-amber-200 font-tech font-bold text-[11px] uppercase flex items-center gap-1 transition"
          >
            <MapPin size={12} />
            <span>.KMZ</span>
          </button>
        </div>
      </div>

      {/* Üst Konum & Koordinat Bar */}
      <div className="rounded-xl border border-[#283847] bg-[#151e27] p-3 flex flex-wrap items-end gap-2">
        <div className="flex-1 min-w-[130px]">
          <label className="block text-[10px] font-mono-code text-slate-400 mb-1">
            Enlem (Latitude)
          </label>
          <input
            type="text"
            value={latInput}
            onChange={(e) => setLatInput(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#090f15] border border-slate-700 text-xs font-mono-code text-cyan-200 focus:outline-none focus:border-amber-400"
          />
        </div>

        <div className="flex-1 min-w-[130px]">
          <label className="block text-[10px] font-mono-code text-slate-400 mb-1">
            Boylam (Longitude)
          </label>
          <input
            type="text"
            value={lonInput}
            onChange={(e) => setLonInput(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#090f15] border border-slate-700 text-xs font-mono-code text-cyan-200 focus:outline-none focus:border-amber-400"
          />
        </div>

        <div>
          <label className="block text-[10px] font-mono-code text-slate-400 mb-1">
            Saha Alanı
          </label>
          <select
            value={areaMeters}
            onChange={(e) => setAreaMeters(Number(e.target.value))}
            className="px-2.5 py-1.5 rounded-lg bg-[#090f15] border border-slate-700 text-xs font-mono-code text-amber-300 focus:outline-none"
          >
            <option value={25}>25m x 25m</option>
            <option value={50}>50m x 50m</option>
            <option value={100}>100m x 100m</option>
            <option value={250}>250m x 250m</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-mono-code text-slate-400 mb-1">
            Maks Derinlik
          </label>
          <select
            value={maxDepthCapM}
            onChange={(e) => setMaxDepthCapM(Number(e.target.value))}
            className="px-2.5 py-1.5 rounded-lg bg-[#090f15] border border-slate-700 text-xs font-mono-code text-emerald-300 focus:outline-none"
          >
            <option value={12}>12m Sığ</option>
            <option value={50}>50m Orta</option>
            <option value={100}>100m Maks</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleManualScan}
          className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-tech font-bold text-xs uppercase flex items-center gap-1.5 transition"
        >
          <Crosshair size={13} />
          <span>TARA</span>
        </button>

        <button
          type="button"
          onClick={handleApplyCurrentGps}
          disabled={gpsLoading}
          className="px-3 py-1.5 rounded-lg border border-cyan-400/60 bg-cyan-950/60 hover:bg-cyan-900/70 text-cyan-200 font-tech font-bold text-xs uppercase flex items-center gap-1.5 transition disabled:opacity-50"
        >
          <Navigation size={13} className={gpsLoading ? 'animate-spin' : ''} />
          <span>{gpsLoading ? 'GPS ALINIYOR...' : "GPS'İ AL"}</span>
        </button>
      </div>

      {/* Status Toast / GPS / Export Readout */}
      {exportStatus && (
        <div className="px-3 py-1.5 rounded-lg bg-teal-950/50 border border-teal-500/40 text-teal-200 text-xs font-mono-code">
          {exportStatus}
        </div>
      )}

      {/* 2D / 3D / 4D / 5D Mod Seçicileri + Etiket Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {SURFER_DIM_MODES.map((m) => {
            const active = dimMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setDimMode(m.id);
                  audioSynth.playDit(1220, 0.04, 1, 0, 'sine');
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-tech font-bold transition ${
                  active
                    ? 'bg-amber-400 border-amber-200 text-slate-950 shadow-[0_0_10px_rgba(251,191,36,0.4)]'
                    : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-amber-400/50'
                }`}
              >
                {m.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowLabelsOnMap((prev) => !prev)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-tech font-bold flex items-center gap-1 transition ${
              showLabelsOnMap
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : 'bg-slate-950 border-slate-700 text-slate-400'
            }`}
          >
            <Tag size={12} />
            <span>{showLabelsOnMap ? 'Etiket: AÇIK' : 'Etiket: KAPALI'}</span>
          </button>
        </div>

        {dimMode === 'D3' && (
          <label className="flex items-center gap-2 text-xs font-mono-code text-slate-300">
            <span>3D Açı: {azimuth3d}°</span>
            <input
              type="range"
              min={10}
              max={80}
              value={azimuth3d}
              onChange={(e) => setAzimuth3d(Number(e.target.value))}
              className="w-24 accent-amber-400"
            />
          </label>
        )}
      </div>

      {/* Soymetal Grup Filtreleri & Hedef Arama */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: 'TUMU' as const, label: `Tümü (${allScannedPoints.length})` },
            { key: 'ALTIN' as const, label: `Altın (${goldCount})` },
            { key: 'GUMUS' as const, label: `Gümüş (${silverCount})` },
            { key: 'PLATIN_ELEKTRON' as const, label: `Platin/Elektron (${platinCount})` },
            { key: 'SOYMETAL' as const, label: `Diğer Soymetal (${otherCount})` },
          ].map((g) => (
            <button
              key={g.key}
              type="button"
              onClick={() => setGroupFilter(g.key)}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-tech font-bold transition ${
                groupFilter === g.key
                  ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                  : 'bg-[#0e161e] border-slate-700 text-slate-300 hover:border-emerald-500/50'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[200px] flex-1 max-w-xs">
          <Search size={13} className="absolute left-2.5 top-2 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Hedef ara (Küp, Lahit, Osmanlı...)"
            className="w-full pl-8 pr-3 py-1 rounded-lg bg-[#090f15] border border-slate-700 text-xs font-mono-code text-slate-200 focus:outline-none focus:border-emerald-400"
          />
        </div>
      </div>

      {/* Arazi Harita + Surfer 2D/3D/4D/5D Katmanı + Sağ Dikey Renk Skalası */}
      <div className="flex items-stretch gap-2">
        <div className="relative flex-1 rounded-xl border border-[#334756] bg-[#152017] overflow-hidden">
          <canvas
            ref={canvasRef}
            width={820}
            height={300}
            onClick={handleCanvasClick}
            className="w-full h-[260px] sm:h-[300px] block cursor-crosshair"
          />

          {/* Harita üzerinde en güçlü 4 nokta etiketi */}
          {showLabelsOnMap &&
            filteredPoints.slice(0, 4).map((pt) => {
              const leftPct = Math.max(2, Math.min(68, pt.normX * 100));
              const topPct = Math.max(4, Math.min(78, pt.normY * 100));
              return (
                <button
                  key={pt.rank}
                  type="button"
                  onClick={() => setSelectedPoint(pt)}
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                  className="absolute text-left px-1.5 py-0.5 rounded bg-[#0a1118]/85 border border-amber-400 hover:bg-[#13202c] shadow-lg transition max-w-[190px]"
                >
                  <div className="text-[10px] font-tech font-bold text-amber-300 truncate">
                    {pt.title.slice(0, 22)} • {pt.depthMeters.toFixed(1)}m
                  </div>
                  <div className="text-[9px] font-mono-code text-white truncate">
                    {pt.latitude.toFixed(5)}, {pt.longitude.toFixed(5)}
                  </div>
                </button>
              );
            })}
        </div>

        {/* Sağ Dikey Surfer Renk Skalası */}
        <div className="w-8 flex flex-col items-center justify-between py-1 select-none">
          <span className="text-[10px] font-mono-code font-bold text-white">
            +{gridBundle.zMax.toFixed(0)}
          </span>
          <div
            className="w-3.5 flex-1 my-1 rounded border border-slate-600"
            style={verticalGradientStyle}
          />
          <span className="text-[10px] font-mono-code font-bold text-white">
            {gridBundle.zMin.toFixed(0)}
          </span>
        </div>
      </div>

      {/* Seçili Soymetal Hedef Detayı */}
      {selectedPoint && (
        <div className="rounded-xl border border-amber-400 bg-[#13202c] p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-xs sm:text-sm font-tech font-bold text-amber-300 break-words">
              #{selectedPoint.rank} {selectedPoint.title}
            </div>
            <div className="text-xs font-mono-code text-white break-words">
              Koordinat: {selectedPoint.latitude.toFixed(6)}, {selectedPoint.longitude.toFixed(6)} •
              Derinlik: {selectedPoint.depthMeters.toFixed(2)}m • Füzyon: %{selectedPoint.fusionPercent} •
              Anomali: {selectedPoint.anomalyValue.toFixed(1)} • 5D Skor: %
              {Math.round(selectedPoint.score5d * 100)}
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSendSelectedToSystem(selectedPoint)}
            className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-tech font-bold text-xs uppercase flex items-center gap-1.5 shrink-0 transition"
          >
            <Radar size={13} />
            <span>RADAR &amp; ANTENDE AÇ</span>
          </button>
        </div>
      )}

      {/* Taranan Tüm Soymetalleri Koordinat ve Derinlikle Listeleyen Bölüm */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-tech font-bold text-slate-400 uppercase">
          <span className="flex items-center gap-1.5">
            <Layers size={13} className="text-emerald-400" />
            <span>TARANAN SOYMETAL HEDEFLERİ ({filteredPoints.length} NOKTA)</span>
          </span>
          <span className="font-mono-code text-cyan-300">
            Merkez: {centerLat.toFixed(5)}, {centerLon.toFixed(5)}
          </span>
        </div>

        <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
          {filteredPoints.map((pt) => {
            const active = pt.rank === selectedPoint?.rank;
            return (
              <button
                key={pt.rank}
                type="button"
                onClick={() => setSelectedPoint(pt)}
                className={`w-full text-left rounded-lg px-3 py-2 border flex items-center justify-between gap-2 transition ${
                  active
                    ? 'bg-[#1f3245] border-amber-400'
                    : 'bg-[#0e161e] border-[#1e2d3b] hover:border-cyan-500/40'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-tech font-semibold text-white truncate">
                    #{pt.rank} {pt.title}
                  </div>
                  <div className="text-[11px] font-mono-code text-slate-400 truncate">
                    Lat: {pt.latitude.toFixed(5)} | Lon: {pt.longitude.toFixed(5)} • Derinlik:{' '}
                    {pt.depthMeters.toFixed(2)}m • Füzyon: %{pt.fusionPercent}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-mono-code font-bold text-emerald-400">
                    {pt.anomalyValue > 0 ? `+${pt.anomalyValue.toFixed(1)}` : pt.anomalyValue.toFixed(1)}
                  </span>
                  <Compass
                    size={13}
                    className={active ? 'text-amber-300' : 'text-slate-600'}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
