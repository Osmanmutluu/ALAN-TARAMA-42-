import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FrequencyUnit, TargetPreset } from '../types/detector';
import { TARGET_PRESETS } from '../data/presets';
import {
  CHAMBER_TUNNEL_ENTRANCE_SOYMETAL_TARGETS,
  DEFAULT_CALIBRATION_TARGETS,
  GPR_TARGET_KIND_META,
  GprCalibrationTarget,
  GprDetectedTarget,
  GprTargetKind,
  ISIK_HIZI_CM_NS,
  SoilTypeKey,
  TOPRAK_DIELEKTRIK,
  buildGprReportCsv,
  computeQuadBandFromDepthAndSatellite,
  parseFieldScanCsv,
  runGprEmiSimulation,
  uretSentinelAlterasyonHaritasi,
} from '../lib/gprEmiEngine';
import { ALL_SATELLITE_IDS, computeMultiSatelliteDepthFusion } from '../lib/satelliteSystems';
import { audioSynth } from '../services/audioSynthesizer';
import {
  Activity,
  Cpu,
  Download,
  FileCode2,
  Layers,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Ruler,
  Satellite,
  Sliders,
  Square,
  Upload,
  Zap,
} from 'lucide-react';

interface GprEmiGeophysicsAnalyzerProps {
  currentPreset: TargetPreset;
  onSelectPreset?: (preset: TargetPreset) => void;
  isVoiceActive?: boolean;
  selectedSatelliteIds?: string[];
}

// Inferno-like colormap RGB lookup (t in 0..1)
function infernoColor(t: number): [number, number, number] {
  const c = Math.max(0, Math.min(1, t));
  if (c < 0.25) {
    const k = c / 0.25;
    return [Math.round(k * 85), Math.round(k * 15), Math.round(12 + k * 95)];
  }
  if (c < 0.5) {
    const k = (c - 0.25) / 0.25;
    return [Math.round(85 + k * 105), Math.round(15 + k * 35), Math.round(107 - k * 20)];
  }
  if (c < 0.75) {
    const k = (c - 0.5) / 0.25;
    return [Math.round(190 + k * 60), Math.round(50 + k * 105), Math.round(87 - k * 65)];
  }
  const k = (c - 0.75) / 0.25;
  return [255, Math.round(155 + k * 95), Math.round(22 + k * 145)];
}

// Seismic blue -> white -> red colormap (v in -0.9..+0.9)
function seismicColor(val: number): [number, number, number] {
  const norm = Math.max(-1, Math.min(1, val / 0.9));
  if (norm < 0) {
    const k = 1 + norm; // 0 at -1 (deep blue), 1 at 0 (white)
    return [Math.round(15 + k * 240), Math.round(50 + k * 205), 255];
  }
  const k = 1 - norm; // 1 at 0 (white), 0 at +1 (crimson red)
  return [255, Math.round(35 + k * 220), Math.round(35 + k * 220)];
}

const PYTHON_EXPORT_SCRIPT = `import os, csv
import numpy as np
import matplotlib.pyplot as plt

ISIK_HIZI_CM_NS = 29.9792458
TOPRAK_DIELEKTRIK = {
    "kuru_kum": 4.0,
    "kuru_toprak": 6.0,
    "kirec_tasi_kaya": 7.5,
    "nemli_toprak": 15.0,
    "islak_kil": 25.0,
}

def hesapla_derinlik_cm(zaman_ns, eps_r):
    return (ISIK_HIZI_CM_NS * zaman_ns) / (2.0 * np.sqrt(eps_r))

def hesapla_zaman_ns(derinlik_cm, eps_r):
    return (2.0 * derinlik_cm * np.sqrt(eps_r)) / ISIK_HIZI_CM_NS
`;

export const GprEmiGeophysicsAnalyzer: React.FC<GprEmiGeophysicsAnalyzerProps> = ({
  currentPreset,
  onSelectPreset,
  isVoiceActive = true,
  selectedSatelliteIds = ALL_SATELLITE_IDS,
}) => {
  const [soilType, setSoilType] = useState<SoilTypeKey>('kuru_toprak');
  const [antennaMhz, setAntennaMhz] = useState<number>(450);
  const [autoTrackMhz, setAutoTrackMhz] = useState<boolean>(true);
  const [amplitudeThreshold, setAmplitudeThreshold] = useState<number>(0.4);
  const [targets, setTargets] = useState<GprCalibrationTarget[]>(
    CHAMBER_TUNNEL_ENTRANCE_SOYMETAL_TARGETS
  );
  const [uploadedCsvText, setUploadedCsvText] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Integrated GPR + Satellite Depth -> Auto 4-Band Math State
  const [scanDepthM, setScanDepthM] = useState<number>(
    Math.max(0.5, Math.min(100, currentPreset.depthMeters ?? 4.2))
  );
  const [targetKind, setTargetKind] = useState<GprTargetKind>('oda_ustu_soymetal');
  const [isAutoSweeping, setIsAutoSweeping] = useState<boolean>(false);

  const epsR = TOPRAK_DIELEKTRIK[soilType].epsR;
  const emVelocityCmNs = ISIK_HIZI_CM_NS / Math.sqrt(epsR);

  const quadMath = useMemo(
    () =>
      computeQuadBandFromDepthAndSatellite({
        depthMeters: scanDepthM,
        epsR,
        targetKind,
        selectedSatelliteCount: selectedSatelliteIds.length,
      }),
    [scanDepthM, epsR, targetKind, selectedSatelliteIds.length]
  );

  const satFusion = useMemo(
    () =>
      computeMultiSatelliteDepthFusion(
        { ...currentPreset, depthMeters: scanDepthM },
        selectedSatelliteIds,
        targetKind === 'bosluksuz_soymetal'
      ),
    [currentPreset, scanDepthM, selectedSatelliteIds, targetKind]
  );

  useEffect(() => {
    if (autoTrackMhz) {
      setAntennaMhz(Math.max(40, Math.min(1500, Math.round(quadMath.mhzValue))));
    }
  }, [autoTrackMhz, quadMath.mhzValue]);

  useEffect(() => {
    if (!isAutoSweeping) return;
    const timer = window.setInterval(() => {
      setScanDepthM((prev) => {
        const step = prev < 10 ? 0.5 : prev < 30 ? 2.0 : 5.0;
        const next = +(prev + step).toFixed(2);
        return next > 100 ? 0.5 : next;
      });
    }, 650);
    return () => window.clearInterval(timer);
  }, [isAutoSweeping]);

  const satCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const gprCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const emiCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const satelliteGrid = useMemo(
    () => uretSentinelAlterasyonHaritasi(42 + Math.round(scanDepthM)),
    [Math.round(scanDepthM)]
  );

  const scanResult = useMemo(() => {
    if (uploadedCsvText) {
      const parsed = parseFieldScanCsv(uploadedCsvText, epsR);
      if (parsed) return parsed;
    }
    return runGprEmiSimulation({
      epsR,
      targets,
      antennaMhz,
      amplitudeThreshold,
    });
  }, [uploadedCsvText, epsR, targets, antennaMhz, amplitudeThreshold]);

  const showToast = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(null), 5000);
  };

  // Inject currently selected preset (up to 100m) onto the radargram scan line
  const handleAddCurrentPresetTarget = () => {
    const rawDepthCm = Math.round((currentPreset.depthMeters ?? 1.5) * 100);
    const clampedDepthCm = Math.max(25, Math.min(10000, rawDepthCm));
    const isCavity =
      currentPreset.category === 'bosluk_oda_tunel' ||
      currentPreset.category === 'kuyu_yapilar' ||
      currentPreset.category === 'lahit_mezar';

    const newTarget: GprCalibrationTarget = {
      xMetre: +(2.2 + ((targets.length * 3.1) % 16.0)).toFixed(1),
      derinlikCm: clampedDepthCm,
      genlik: isCavity ? -0.88 : 0.92,
      fazDerece: isCavity ? 4.0 : currentPreset.feIndex <= 10 ? 78.0 : 42.0,
      manyetikOran: currentPreset.feIndex / 100,
      tersFazBosluk: isCavity,
      etiket: currentPreset.name.split('(')[0].trim(),
    };

    setUploadedCsvText(null);
    setTargets((prev) => [...prev, newTarget]);
    if (isVoiceActive) {
      audioSynth.playDit(1280, 0.055, 2, 0.04, 'sine');
    }
    showToast(
      `Aktif hedef radargrama eklendi: ${currentPreset.name} @ ${newTarget.xMetre}m · ${clampedDepthCm} cm`
    );
  };

  const handleResetSimulation = () => {
    setUploadedCsvText(null);
    setTargets(DEFAULT_CALIBRATION_TARGETS);
    showToast('Fiziksel kalibrasyon hattı (4 referans hedef) sıfırlandı.');
  };

  const handleUploadCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const txt = ev.target?.result as string;
      const testParse = parseFieldScanCsv(txt, epsR);
      if (!testParse) {
        showToast('CSV başlıkları geçersiz (Gerekli: x_metre, zaman_ns, genlik, emi_faz, manyetik_oran)');
        return;
      }
      setUploadedCsvText(txt);
      audioSynth.playSuccessChime();
      showToast(`Gerçek saha CSV verisi yüklendi: ${testParse.tespitler.length} hedef bulundu.`);
    };
    reader.readAsText(file);
  };

  const handleDownloadCsvReport = () => {
    const csvContent = buildGprReportCsv(scanResult.tespitler);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tespit_raporu_${soilType}_${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    audioSynth.playSuccessChime();
    showToast(`Otomatik derinlik & metal raporu indirildi (${scanResult.tespitler.length} hedef).`);
  };

  const handleDownloadPythonScript = () => {
    const blob = new Blob([PYTHON_EXPORT_SCRIPT], { type: 'text/x-python;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'jeofizik_uydu_gpr_emi.py';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Python fiziksel kalibrasyon modülü indirildi.');
  };

  const handleLoadChamberTunnelScenario = () => {
    setUploadedCsvText(null);
    setTargets(CHAMBER_TUNNEL_ENTRANCE_SOYMETAL_TARGETS);
    setTargetKind('oda_ustu_soymetal');
    setScanDepthM(4.2);
    if (isVoiceActive) {
      audioSynth.playDit(1320, 0.055, 2, 0.04, 'sine');
    }
    showToast('Oda Üstü Soymetal + Boşluk + Tünel + Giriş (5 Hedef) senaryosu radargrama yüklendi.');
  };

  const handleInjectDepthTargetToRadargram = () => {
    const meta = GPR_TARGET_KIND_META[targetKind];
    const dCm = Math.round(scanDepthM * 100);
    const newTarget: GprCalibrationTarget = {
      xMetre: +(2.5 + ((targets.length * 3.3) % 15.5)).toFixed(1),
      derinlikCm: dCm,
      genlik: meta.isCavity ? -0.88 : 0.94,
      fazDerece: meta.defaultEmiPhaseDeg,
      manyetikOran: meta.defaultMagRatio,
      tersFazBosluk: meta.isCavity,
      etiket: `${meta.labelTr.split('(')[0].trim()} (${scanDepthM.toFixed(1)}m)`,
    };
    setUploadedCsvText(null);
    setTargets((prev) => [...prev, newTarget]);
    if (isVoiceActive) {
      audioSynth.playDit(1280, 0.055, 2, 0.04, 'sine');
    }
    showToast(
      `${newTarget.etiket} GPR hattına eklendi · ${quadMath.hzValue}Hz / ${quadMath.khzValue}kHz / ${quadMath.mhzValue}MHz / ${quadMath.ghzValue}GHz`
    );
  };

  const handleApplyQuadBandToSystem = (preferredUnit: FrequencyUnit = 'kHz') => {
    const base =
      TARGET_PRESETS.find((p) =>
        targetKind === 'oda_bosluk' || targetKind === 'tunel_koridor' || targetKind === 'giris_kapi'
          ? p.id === 'imparatorluklar_oda_bosluk_kapi'
          : p.id === 'soymetal_1_2m_som_altin'
      ) || TARGET_PRESETS[0];

    const freqVal =
      preferredUnit === 'Hz'
        ? quadMath.hzValue
        : preferredUnit === 'MHz'
        ? quadMath.mhzValue
        : preferredUnit === 'GHz'
        ? quadMath.ghzValue
        : quadMath.khzValue;

    const tuned: TargetPreset = {
      ...base,
      id: `gpr_sat_${targetKind}_${Math.round(scanDepthM * 10)}`,
      name: `${quadMath.targetKindLabelTr} (${scanDepthM.toFixed(2)}m · ${quadMath.activeSatelliteCount} Uydu)`,
      frequency: freqVal,
      frequencyUnit: preferredUnit,
      displayFrequency: `${freqVal} ${preferredUnit} (GPR+Uydu Oto)`,
      depthMeters: quadMath.depthMeters,
      depthRange: `0.2 - ${quadMath.depthMeters.toFixed(1)} Metre`,
      feIndex: targetKind === 'bosluksuz_soymetal' || targetKind === 'oda_ustu_soymetal' ? 0 : 2,
      description: quadMath.formulaSummaryTr,
    };

    onSelectPreset?.(tuned);
    if (isVoiceActive) {
      audioSynth.playDetectorDitPattern(
        targetKind === 'oda_ustu_soymetal' || targetKind === 'bosluksuz_soymetal' ? 'lock' : 'satellite'
      );
    }
    showToast(
      `Sisteme uygulandı: ${freqVal} ${preferredUnit} · ${scanDepthM.toFixed(2)}m (${quadMath.activeSatelliteCount} Uydu Füzyonu)`
    );
  };

  const handleLockDetectedToDetector = (det: GprDetectedTarget) => {
    const detDepthM = +(det.derinlik_cm / 100).toFixed(2);
    const detKind: GprTargetKind = det.isBosluk
      ? 'oda_bosluk'
      : det.isSoymetal
      ? 'oda_ustu_soymetal'
      : 'bosluksuz_soymetal';

    setScanDepthM(detDepthM);
    setTargetKind(detKind);

    const detQuad = computeQuadBandFromDepthAndSatellite({
      depthMeters: detDepthM,
      epsR,
      targetKind: detKind,
      selectedSatelliteCount: selectedSatelliteIds.length,
      emiPhaseDeg: det.emi_faz,
    });

    let targetPresetId = 'soymetal_1_2m_som_altin';
    if (det.isBosluk) {
      targetPresetId = 'imparatorluklar_oda_bosluk_kapi';
    } else if (det.manyetik_oran > 0.45 || det.emi_faz < 15) {
      targetPresetId = 'kuyu_demir_izgara_minarel';
    } else if (det.emi_faz >= 15 && det.emi_faz < 60) {
      targetPresetId = 'soymetal_1_2m_kup_bronz_para';
    }

    const base = TARGET_PRESETS.find((p) => p.id === targetPresetId) || TARGET_PRESETS[0];
    const tuned: TargetPreset = {
      ...base,
      frequency: detQuad.khzValue,
      frequencyUnit: 'kHz',
      displayFrequency: `${detQuad.khzValue} kHz / ${detQuad.mhzValue} MHz`,
      depthMeters: detDepthM,
      depthRange: `${Math.max(0.2, detDepthM - 0.3).toFixed(2)} - ${(detDepthM + 0.3).toFixed(2)} Metre`,
    };
    onSelectPreset?.(tuned);
    if (isVoiceActive) {
      audioSynth.playDetectorDitPattern(det.isSoymetal ? 'lock' : 'satellite');
    }
    showToast(
      `Kilitlendi (${det.derinlik_cm} cm): ${detQuad.hzValue}Hz | ${detQuad.khzValue}kHz | ${detQuad.mhzValue}MHz | ${detQuad.ghzValue}GHz`
    );
  };

  // Draw Panel A: Sentinel-2 Surface Alteration Map
  useEffect(() => {
    const canvas = satCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const { width: gw, height: gh, birlesikAnomali } = satelliteGrid;

    let minV = Infinity;
    let maxV = -Infinity;
    for (let i = 0; i < birlesikAnomali.length; i++) {
      if (birlesikAnomali[i] < minV) minV = birlesikAnomali[i];
      if (birlesikAnomali[i] > maxV) maxV = birlesikAnomali[i];
    }
    const span = Math.max(1e-4, maxV - minV);

    const imgData = ctx.createImageData(w, h);
    for (let py = 0; py < h; py++) {
      // origin='lower' -> bottom of canvas is y=0
      const gy = Math.min(gh - 1, Math.floor(((h - 1 - py) / h) * gh));
      for (let px = 0; px < w; px++) {
        const gx = Math.min(gw - 1, Math.floor((px / w) * gw));
        const val = (birlesikAnomali[gy * gw + gx] - minV) / span;
        const [r, g, b] = infernoColor(val);
        const off = (py * w + px) * 4;
        imgData.data[off] = r;
        imgData.data[off + 1] = g;
        imgData.data[off + 2] = b;
        imgData.data[off + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);

    // Survey scan line [42..62, 48]
    const x1 = (42 / gw) * w;
    const x2 = (62 / gw) * w;
    const yLine = h - (48 / gh) * h;
    ctx.save();
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(x1, yLine);
    ctx.lineTo(x2, yLine);
    ctx.stroke();
    ctx.fillStyle = '#020617cc';
    ctx.fillRect(x1 - 6, yLine - 22, 148, 17);
    ctx.fillStyle = '#67e8f9';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('Saha Tarama Hattı (20m)', x1 - 2, yLine - 10);
    ctx.restore();
  }, [satelliteGrid]);

  // Draw Panel B: GPR Cm-Cm Radargram Depth Cross-Section
  useEffect(() => {
    const canvas = gprCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const padL = 44;
    const padR = 10;
    const padT = 10;
    const padB = 24;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    ctx.fillStyle = '#02050a';
    ctx.fillRect(0, 0, w, h);

    const { xM, derinlikCm, radargram, tespitler } = scanResult;
    const tLen = radargram.length;
    const xLen = xM.length;
    const maxDepth = derinlikCm[tLen - 1] || 300;
    const maxX = xM[xLen - 1] || 20;

    // Render radargram matrix into offscreen plot image
    const imgData = ctx.createImageData(plotW, plotH);
    for (let py = 0; py < plotH; py++) {
      const ti = Math.min(tLen - 1, Math.floor((py / plotH) * tLen));
      const row = radargram[ti];
      for (let px = 0; px < plotW; px++) {
        const xi = Math.min(xLen - 1, Math.floor((px / plotW) * xLen));
        const [r, g, b] = seismicColor(row[xi]);
        const off = (py * plotW + px) * 4;
        imgData.data[off] = r;
        imgData.data[off + 1] = g;
        imgData.data[off + 2] = b;
        imgData.data[off + 3] = 255;
      }
    }
    ctx.putImageData(imgData, padL, padT);

    // Axes & Depth cm labels
    ctx.strokeStyle = '#334155';
    ctx.strokeRect(padL, padT, plotW, plotH);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px monospace';

    const depthTicks = 5;
    for (let i = 0; i <= depthTicks; i++) {
      const frac = i / depthTicks;
      const y = padT + frac * plotH;
      const dLabel = Math.round(frac * maxDepth);
      ctx.fillText(`${dLabel}cm`, 4, y + 3);
      ctx.strokeStyle = 'rgba(148,163,184,0.22)';
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
    }

    for (let m = 0; m <= Math.floor(maxX); m += 5) {
      const x = padL + (m / maxX) * plotW;
      ctx.fillText(`${m}m`, x - 8, h - 6);
    }

    // Plot detected targets with lime markers and yellow cm badges
    for (const t of tespitler) {
      const px = padL + (t.x_m / maxX) * plotW;
      const py = padT + (t.derinlik_cm / maxDepth) * plotH;

      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#22c55e';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#020617';
      ctx.stroke();

      const label = `${t.derinlik_cm} cm`;
      const boxW = label.length * 6.5 + 8;
      const boxX = Math.max(padL + 2, Math.min(padL + plotW - boxW - 2, px - boxW / 2));
      const boxY = Math.max(padT + 2, py - 22);

      ctx.fillStyle = '#facc15';
      ctx.fillRect(boxX, boxY, boxW, 14);
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1;
      ctx.strokeRect(boxX, boxY, boxW, 14);

      ctx.fillStyle = '#020617';
      ctx.font = 'bold 9.5px monospace';
      ctx.fillText(label, boxX + 4, boxY + 10);
    }
  }, [scanResult]);

  // Draw Panel C: Multi-Frequency EMI Phase & Ferromagnetic Separation Profile
  useEffect(() => {
    const canvas = emiCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const padL = 44;
    const padR = 14;
    const padT = 14;
    const padB = 24;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    ctx.fillStyle = '#030710';
    ctx.fillRect(0, 0, w, h);

    const yForDeg = (deg: number) => padT + ((95 - deg) / 100) * plotH;
    const { xM, fazProfili, magProfili, tespitler } = scanResult;
    const maxX = xM[xM.length - 1] || 20;
    const xForM = (xm: number) => padL + (xm / maxX) * plotW;

    // Shaded High-Conductivity Soymetal Zone (60° - 90°)
    const y60 = yForDeg(60);
    const y90 = yForDeg(90);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.12)';
    ctx.fillRect(padL, y90, plotW, y60 - y90);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText('SOYMETAL BÖLGESİ (60°–90°)', padL + 8, y90 + 12);

    // Gridlines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px monospace';
    for (const deg of [0, 30, 60, 90]) {
      const y = yForDeg(deg);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
      ctx.fillText(`${deg}°`, 8, y + 3);
    }

    for (let m = 0; m <= Math.floor(maxX); m += 2) {
      const x = xForM(m);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
      ctx.fillText(`${m}m`, x - 7, h - 6);
    }

    // Ferromagnetic dashed line (mag * 90)
    ctx.save();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    xM.forEach((xm, i) => {
      const px = xForM(xm);
      const py = yForDeg((magProfili[i] ?? 0) * 90);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.restore();

    // EMI Phase line (gold)
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    xM.forEach((xm, i) => {
      const px = xForM(xm);
      const py = yForDeg(fazProfili[i] ?? 0);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    // Vertical markers + annotation cards for detected targets
    for (const t of tespitler) {
      const px = xForM(t.x_m);
      ctx.save();
      ctx.strokeStyle = 'rgba(148,163,184,0.6)';
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(px, padT);
      ctx.lineTo(px, padT + plotH);
      ctx.stroke();
      ctx.restore();

      const shortClass = t.sinif.split('(')[0].trim();
      const boxW = Math.max(76, shortClass.length * 5.6 + 10);
      const boxX = Math.max(padL + 2, Math.min(padL + plotW - boxW - 2, px - boxW / 2));
      const boxY = padT + 20;

      ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
      ctx.fillRect(boxX, boxY, boxW, 28);
      ctx.strokeStyle = t.isSoymetal ? '#facc15' : t.isBosluk ? '#22d3ee' : '#94a3b8';
      ctx.strokeRect(boxX, boxY, boxW, 28);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 9.5px monospace';
      ctx.fillText(`${t.derinlik_cm} cm`, boxX + 5, boxY + 11);
      ctx.fillStyle = t.isSoymetal ? '#fde047' : t.isBosluk ? '#67e8f9' : '#cbd5e1';
      ctx.font = '9px monospace';
      ctx.fillText(shortClass.slice(0, 16), boxX + 5, boxY + 23);
    }
  }, [scanResult]);

  return (
    <div className="instrument-panel rounded-xl p-4 sm:p-5 flex flex-col gap-4 shadow-2xl">
      {/* Header & Soil Dielectric + File Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-cyan-950/80 border border-cyan-500/50 text-cyan-300 shadow-[0_0_14px_rgba(6,182,212,0.3)]">
            <Activity size={20} className="animate-pulse" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-tech font-bold uppercase tracking-wider text-slate-100">
                JEOFİZİK &amp; UYDU (GPR + EMI) OTOMATİK DİJİTAL DERİNLİK MOTORU
              </h2>
              <span className="text-[10px] font-mono-code px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-500/60 text-emerald-300 font-bold">
                εr = {epsR.toFixed(1)} · v = {emVelocityCmNs.toFixed(2)} cm/ns
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-mono-code">
              Sentinel-2 Alterasyon İndeksleri (B04/B02 + B11/B12) · Ricker GPR Hiperbolik Kesit · Çok Frekanslı EMI Faz Ayrımı
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleAddCurrentPresetTarget}
            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-tech font-bold text-xs flex items-center gap-1.5 shadow-[0_0_12px_rgba(245,158,11,0.35)] transition"
          >
            <Plus size={14} />
            <span>AKTİF HEDEFİ HATTA EKLE</span>
          </button>

          <label className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 font-tech font-bold text-xs flex items-center gap-1.5 cursor-pointer transition">
            <Upload size={13} />
            <span>Saha CSV Yükle</span>
            <input type="file" accept=".csv" onChange={handleUploadCsv} className="hidden" />
          </label>

          <button
            onClick={handleDownloadCsvReport}
            className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-tech font-bold text-xs flex items-center gap-1.5 transition"
          >
            <Download size={13} />
            <span>tespit_raporu.csv İndir</span>
          </button>

          <button
            onClick={handleDownloadPythonScript}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-tech font-bold text-xs flex items-center gap-1.5 transition"
          >
            <FileCode2 size={13} />
            <span>.PY İndir</span>
          </button>

          <button
            onClick={handleLoadChamberTunnelScenario}
            className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/60 text-cyan-200 font-tech font-bold text-xs flex items-center gap-1.5 transition"
          >
            <Layers size={13} />
            <span>ODA+TÜNEL+GİRİŞ+SOYMETAL</span>
          </button>

          <button
            onClick={handleResetSimulation}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-400 hover:text-slate-200"
            title="4 Referans Hedefe Sıfırla"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      {statusNotice && (
        <div className="px-3 py-2 rounded-lg bg-emerald-950/70 border border-emerald-500/60 text-emerald-300 text-xs font-mono-code">
          {statusNotice}
        </div>
      )}

      {/* INTEGRATED GPR + SATELLITE -> AUTO 4-BAND (Hz / kHz / MHz / GHz) DEPTH MATH SYNTHESIZER */}
      <div className="rounded-xl border border-amber-500/45 bg-[#050b14] p-3.5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2">
            <Cpu size={16} className="text-amber-300 shrink-0" />
            <div>
              <h3 className="text-xs sm:text-sm font-tech font-bold uppercase tracking-wider text-amber-300">
                GPR + {quadMath.activeSatelliteCount} UYDU ENTEGRE DERİNLİK → OTOMATİK Hz / kHz / MHz / GHz MOTORU
              </h3>
              <p className="text-[11px] font-mono-code text-slate-400">
                Uydu Füzyonu: {quadMath.integratedSatLabels.join(' · ')} · Kazanç: +{quadMath.satelliteGainDb} dB · Güven: %{quadMath.fusedDepthConfidencePct}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleInjectDepthTargetToRadargram}
              className="px-2.5 py-1.5 rounded-lg border border-cyan-500/60 bg-cyan-950/60 hover:bg-cyan-900/70 text-cyan-200 font-tech font-bold text-[11px] uppercase flex items-center gap-1 transition"
            >
              <Plus size={12} />
              <span>DERİNLİĞİ GPR HATTA EKLE</span>
            </button>

            <button
              type="button"
              onClick={() => handleApplyQuadBandToSystem('kHz')}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-tech font-bold text-xs uppercase flex items-center gap-1.5 shadow-[0_0_10px_rgba(16,185,129,0.35)] transition"
            >
              <Zap size={13} />
              <span>4-BANT FREKANSI SİSTEME UYGULA</span>
            </button>
          </div>
        </div>

        {/* Target Class Pills: Oda Üstü Soymetal / Oda Boşluk / Tünel / Giriş / Boşluksuz Soymetal */}
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(GPR_TARGET_KIND_META) as GprTargetKind[]).map((kind) => {
            const active = targetKind === kind;
            return (
              <button
                key={kind}
                type="button"
                onClick={() => {
                  setTargetKind(kind);
                  audioSynth.playDit(1220, 0.04, 1, 0, 'sine');
                }}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-tech font-bold transition ${
                  active
                    ? 'bg-amber-400 border-amber-200 text-slate-950 shadow-[0_0_10px_rgba(251,191,36,0.35)]'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-amber-500/50'
                }`}
              >
                {GPR_TARGET_KIND_META[kind].labelTr}
              </button>
            );
          })}
        </div>

        {/* Depth Sweep Slider (0.5m - 100m) + Auto Sweep */}
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-[#030710] border border-slate-800 p-2.5">
          <div className="flex-1 min-w-[210px]">
            <div className="flex items-center justify-between text-xs font-mono-code mb-1">
              <span className="text-cyan-300 font-bold">
                TARAMA DERİNLİĞİ: {scanDepthM.toFixed(2)} m ({quadMath.depthCm} cm)
              </span>
              <span className="text-slate-400">
                TWT: {quadMath.twtNs} ns · Uydu Katman: {satFusion.layerProfileSummary}
              </span>
            </div>
            <input
              type="range"
              min="0.5"
              max="100"
              step="0.5"
              value={scanDepthM}
              onChange={(e) => setScanDepthM(parseFloat(e.target.value))}
              className="w-full h-2 bg-slate-900 rounded accent-emerald-400 cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0.2"
              max="100"
              step="0.1"
              value={scanDepthM}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                if (Number.isFinite(v) && v >= 0.2 && v <= 100) setScanDepthM(v);
              }}
              aria-label="Derinlik Metre"
              className="w-20 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs font-mono-code text-amber-300"
            />
            <span className="text-xs font-mono-code text-slate-400">m</span>

            <button
              type="button"
              onClick={() => setIsAutoSweeping((p) => !p)}
              className={`px-3 py-1.5 rounded-lg border text-[11px] font-tech font-bold uppercase flex items-center gap-1.5 transition ${
                isAutoSweeping
                  ? 'bg-rose-600 border-rose-400 text-white'
                  : 'bg-cyan-500/20 border-cyan-400 text-cyan-200 hover:bg-cyan-500/30'
              }`}
            >
              {isAutoSweeping ? <Square size={12} /> : <Play size={12} />}
              <span>{isAutoSweeping ? 'OTO TARAMAYI DURDUR' : 'OTO DERİNLİK TARAMA'}</span>
            </button>
          </div>
        </div>

        {/* 4 Mathematically Auto-Derived Frequency Cards (Hz / kHz / MHz / GHz) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {[
            {
              unit: 'Hz' as FrequencyUnit,
              val: quadMath.hzValue,
              title: 'DÜŞÜK REZONANS (Hz)',
              note: 'Oda / Tünel / Derin Kavite',
              accent: 'border-cyan-500/50 text-cyan-300',
            },
            {
              unit: 'kHz' as FrequencyUnit,
              val: quadMath.khzValue,
              title: 'EM SOYMETAL (kHz)',
              note: 'Altın / Gümüş Faz Kompanzasyonu',
              accent: 'border-amber-400/60 text-amber-300',
            },
            {
              unit: 'MHz' as FrequencyUnit,
              val: quadMath.mhzValue,
              title: 'GPR RADAR (MHz)',
              note: 'Optimum Penetran Merkez Bant',
              accent: 'border-emerald-500/55 text-emerald-300',
            },
            {
              unit: 'GHz' as FrequencyUnit,
              val: quadMath.ghzValue,
              title: 'MİKRODALGA (GHz)',
              note: 'Sınır / Yüzey Yüksek Çözünürlük',
              accent: 'border-purple-500/55 text-purple-300',
            },
          ].map((card) => (
            <button
              key={card.unit}
              type="button"
              onClick={() => handleApplyQuadBandToSystem(card.unit)}
              className={`text-left rounded-xl border bg-[#030710] hover:bg-slate-900/80 p-3 transition ${card.accent}`}
            >
              <div className="text-[10px] font-tech font-bold uppercase opacity-80">
                {card.title}
              </div>
              <div className="text-base sm:text-lg font-mono-code font-bold text-white mt-0.5">
                {card.val} {card.unit}
              </div>
              <div className="text-[10px] font-mono-code text-slate-400 mt-0.5">
                {card.note} · Tıkla Uygula
              </div>
            </button>
          ))}
        </div>

        <div className="text-[11px] font-mono-code text-emerald-300 bg-[#030710] border border-slate-800 rounded-lg px-3 py-1.5">
          Matematiksel Denklem: {quadMath.formulaSummaryTr}
        </div>
      </div>

      {/* Soil Dielectric Profiles & GPR Parameters Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs font-mono-code">
        <div className="lg:col-span-7 bg-[#030710] border border-slate-800 rounded-xl p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-tech font-bold text-cyan-300 uppercase flex items-center gap-1.5">
              <Layers size={13} />
              <span>TOPRAK DİELEKTRİK PROFİLİ (εr — CM DERİNLİK KALİBRASYONU)</span>
            </span>
            <span className="text-[10px] text-slate-400">{TOPRAK_DIELEKTRIK[soilType].desc}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(TOPRAK_DIELEKTRIK) as SoilTypeKey[]).map((key) => {
              const info = TOPRAK_DIELEKTRIK[key];
              return (
                <button
                  key={key}
                  onClick={() => setSoilType(key)}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition ${
                    soilType === key
                      ? 'bg-cyan-400 border-cyan-300 text-slate-950 shadow-[0_0_10px_rgba(34,211,238,0.35)]'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {info.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#030710] border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-tech font-bold text-slate-400 uppercase">
                GPR ANTEN FREKANSI
              </span>
              <button
                type="button"
                onClick={() => setAutoTrackMhz((p) => !p)}
                className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                  autoTrackMhz
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {autoTrackMhz ? 'OTO MHz: AÇIK' : 'MANUEL'}
              </button>
            </div>
            <div className="flex items-center gap-1">
              {[100, 250, 450, 900].map((mhz) => (
                <button
                  key={mhz}
                  onClick={() => {
                    setAutoTrackMhz(false);
                    setAntennaMhz(mhz);
                  }}
                  className={`px-2 py-1 rounded border font-bold text-[11px] ${
                    Math.abs(antennaMhz - mhz) < 15
                      ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mhz} MHz
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 min-w-[140px]">
            <div className="flex justify-between text-[10px] mb-1">
              <span className="text-slate-400 flex items-center gap-1">
                <Sliders size={11} /> EŞİK GENLİĞİ:
              </span>
              <span className="text-amber-300 font-bold">{amplitudeThreshold.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.20"
              max="0.75"
              step="0.05"
              value={amplitudeThreshold}
              onChange={(e) => setAmplitudeThreshold(parseFloat(e.target.value))}
              className="w-full h-1.5 bg-slate-900 rounded accent-amber-400 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Panels A & B: Sentinel-2 Alteration Map + GPR Radargram */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-[#02050a] border border-slate-800 rounded-xl p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between text-[11px] font-tech font-bold text-amber-300">
            <span className="flex items-center gap-1.5">
              <Satellite size={14} className="text-cyan-400" />
              <span>1. SENTINEL-2 YÜZEY ALTERASYON HARİTASI</span>
            </span>
            <span className="text-[10px] font-mono-code text-slate-400">10m Piksel · B04/B02 + B11/B12</span>
          </div>
          <canvas
            ref={satCanvasRef}
            width={360}
            height={260}
            className="w-full h-60 rounded-lg border border-slate-800 bg-black"
          />
          <p className="text-[10px] font-mono-code text-slate-400">
            Birleşik Anomali = 0.55×(B11/B12 Kil) + 0.45×(B04/B02 Demir Oksit) · Mavi kesikli çizgi: 20m Saha Hattı
          </p>
        </div>

        <div className="lg:col-span-7 bg-[#02050a] border border-slate-800 rounded-xl p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between text-[11px] font-tech font-bold text-emerald-300">
            <span className="flex items-center gap-1.5">
              <Ruler size={14} className="text-emerald-400" />
              <span>2. {scanResult.kaynakEtiketi.toUpperCase()} — CM DİJİTAL DERİNLİK KESİTİ</span>
            </span>
            <span className="text-[10px] font-mono-code text-amber-300">
              {scanResult.tespitler.length} Hedef Tespit Edildi
            </span>
          </div>
          <canvas
            ref={gprCanvasRef}
            width={580}
            height={260}
            className="w-full h-60 rounded-lg border border-slate-800 bg-black"
          />
          <p className="text-[10px] font-mono-code text-slate-400">
            Ricker {antennaMhz} MHz Darbesi · İlk 15 cm yüzey dalgası maskeli · Hiperbolik kırınım tepe noktaları otomatik santimetreye çevrilir
          </p>
        </div>
      </div>

      {/* Panel C: Multi-Frequency EMI Phase & Ferromagnetic Profile */}
      <div className="bg-[#02050a] border border-slate-800 rounded-xl p-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-tech font-bold text-yellow-300">
          <span>3. ÇOK FREKANSLI EMI METAL İLETKENLİK AYRIMI &amp; DERİNLİK EŞLEŞTİRMESİ</span>
          <div className="flex items-center gap-3 text-[10px] font-mono-code">
            <span className="text-yellow-300">━━ EMI Faz Kayması (°)</span>
            <span className="text-rose-400">- - Ferromanyetik Demir Tepkisi</span>
            <span className="text-emerald-300">█ Altın/Gümüş Soymetal Bandı (60°–90°)</span>
          </div>
        </div>
        <canvas
          ref={emiCanvasRef}
          width={960}
          height={210}
          className="w-full h-52 rounded-lg border border-slate-800 bg-black"
        />
      </div>

      {/* Automatic Detected Targets Table */}
      <div className="bg-[#030710] border border-slate-800 rounded-xl p-3 overflow-x-auto">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-tech font-bold uppercase text-emerald-300">
            TESPİT EDİLEN HEDEFLER (OTOMATİK DİJİTAL DERİNLİK &amp; METAL SINIFI)
          </span>
          <span className="text-[10px] font-mono-code text-slate-400">
            D = (c × t) / (2 × √εr)
          </span>
        </div>

        <table className="w-full text-left text-xs font-mono-code">
          <thead>
            <tr className="border-b border-slate-800 text-[10px] text-slate-400 uppercase">
              <th className="py-1.5 pr-3">#</th>
              <th className="py-1.5 pr-3">Konum</th>
              <th className="py-1.5 pr-3">Net Derinlik</th>
              <th className="py-1.5 pr-3">Süre (ns)</th>
              <th className="py-1.5 pr-3">Genlik</th>
              <th className="py-1.5 pr-3">EMI Faz</th>
              <th className="py-1.5 pr-3">Sınıf</th>
              <th className="py-1.5 pr-3">Oto 4-Bant (Hz / kHz / MHz / GHz)</th>
              <th className="py-1.5 text-right">İşlem</th>
            </tr>
          </thead>
          <tbody>
            {scanResult.tespitler.map((det, idx) => {
              const detKind: GprTargetKind = det.isBosluk
                ? 'oda_bosluk'
                : det.isSoymetal
                ? 'oda_ustu_soymetal'
                : 'bosluksuz_soymetal';
              const rowQuad = computeQuadBandFromDepthAndSatellite({
                depthMeters: det.derinlik_cm / 100,
                epsR,
                targetKind: detKind,
                selectedSatelliteCount: selectedSatelliteIds.length,
                emiPhaseDeg: det.emi_faz,
              });
              return (
              <tr
                key={`${det.x_m}-${det.derinlik_cm}-${idx}`}
                className="border-b border-slate-900 hover:bg-slate-900/50 transition"
              >
                <td className="py-2 pr-3 text-slate-500">{idx + 1}</td>
                <td className="py-2 pr-3 text-cyan-300 font-bold">{det.x_m} m</td>
                <td className="py-2 pr-3 text-amber-300 font-bold">
                  {det.derinlik_cm} cm ({(det.derinlik_cm / 100).toFixed(2)} m)
                </td>
                <td className="py-2 pr-3 text-slate-300">{det.zaman_ns} ns</td>
                <td className="py-2 pr-3 text-emerald-400">{det.sinyal_gucu}</td>
                <td className="py-2 pr-3 text-yellow-300">{det.emi_faz}°</td>
                <td className="py-2 pr-3">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      det.isSoymetal
                        ? 'bg-yellow-500/20 border-yellow-400 text-yellow-200'
                        : det.isBosluk
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : det.manyetik_oran > 0.45
                        ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                        : 'bg-amber-500/20 border-amber-400 text-amber-200'
                    }`}
                  >
                    {det.sinif}
                  </span>
                </td>
                <td className="py-2 pr-3 text-[10px] text-cyan-200 whitespace-nowrap">
                  {rowQuad.hzValue}Hz · {rowQuad.khzValue}kHz · {rowQuad.mhzValue}MHz · {rowQuad.ghzValue}GHz
                </td>
                <td className="py-2 text-right">
                  {onSelectPreset && (
                    <button
                      onClick={() => handleLockDetectedToDetector(det)}
                      className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-tech font-bold text-[10px] inline-flex items-center gap-1 transition"
                    >
                      <Radio size={11} />
                      <span>FREKANSA KİLİTLE</span>
                    </button>
                  )}
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
