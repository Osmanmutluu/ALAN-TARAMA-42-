import React, { useState, useEffect } from 'react';
import { 
  Satellite, 
  Wifi, 
  WifiOff, 
  Power, 
  Radio, 
  Globe, 
  CheckCircle2, 
  AlertTriangle, 
  RefreshCw,
  HardDrive,
  Eye,
  Sliders
} from 'lucide-react';

interface SatelliteUplinkManagerProps {
  satelliteActive: boolean;
  onToggleSatellite: (active: boolean) => void;
  offlineMode: boolean;
  onToggleOfflineMode: (offline: boolean) => void;
  selectedConstellation: 'sentinel' | 'landsat' | 'gnss_hybrid';
  onSelectConstellation: (c: 'sentinel' | 'landsat' | 'gnss_hybrid') => void;
  spectralBand: string;
  onSelectSpectralBand: (band: string) => void;
}

export const SatelliteUplinkManager: React.FC<SatelliteUplinkManagerProps> = ({
  satelliteActive,
  onToggleSatellite,
  offlineMode,
  onToggleOfflineMode,
  selectedConstellation,
  onSelectConstellation,
  spectralBand,
  onSelectSpectralBand,
}) => {
  const [telemetryElevation, setTelemetryElevation] = useState<number>(68.4);
  const [telemetrySnr, setTelemetrySnr] = useState<number>(44.8);
  const [cachedTilesCount, setCachedTilesCount] = useState<number>(1420);
  const [isCalibrating, setIsCalibrating] = useState<boolean>(false);

  // Subtle real-time orbital fluctuations
  useEffect(() => {
    if (!satelliteActive) return;
    const interval = setInterval(() => {
      setTelemetryElevation((prev) => +(prev + (Math.random() * 0.4 - 0.2)).toFixed(1));
      setTelemetrySnr((prev) => +(prev + (Math.random() * 0.6 - 0.3)).toFixed(1));
    }, 2000);
    return () => clearInterval(interval);
  }, [satelliteActive]);

  const handleCalibrate = () => {
    setIsCalibrating(true);
    setTimeout(() => {
      setIsCalibrating(false);
      setCachedTilesCount((prev) => prev + 128);
    }, 1200);
  };

  return (
    <div className="instrument-panel rounded-xl p-4 flex flex-col gap-3 shadow-xl">
      {/* Top Header & Satellite ON / OFF Switch */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          <div className={`p-2 rounded-lg border transition-all ${
            satelliteActive 
              ? 'bg-cyan-950/80 border-cyan-500/50 text-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.3)]' 
              : 'bg-slate-900 border-slate-800 text-slate-500'
          }`}>
            <Satellite size={18} className={satelliteActive ? 'animate-pulse' : ''} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-tech font-bold uppercase tracking-wider text-slate-100">
                SENTINEL & LANDSAT UYDU SİSTEMLERİ
              </h3>
              <span className={`text-[10px] font-mono-code px-2 py-0.5 rounded font-bold uppercase border ${
                satelliteActive 
                  ? 'bg-emerald-950/80 border-emerald-500 text-emerald-400' 
                  : 'bg-red-950/80 border-red-800 text-red-400'
              }`}>
                {satelliteActive ? 'UYDU BAĞLANTISI ÇALIŞIYOR (ON)' : 'UYDU KAPALI (OFF)'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-mono-code">
              ESA Sentinel-2 & NASA Landsat-8/9 Doğrudan Multispektral Jeofizik Entegrasyonu
            </p>
          </div>
        </div>

        {/* Big Satellite ON / OFF Toggle Module */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => onToggleSatellite(!satelliteActive)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-tech font-bold text-xs uppercase tracking-wider transition-all duration-200 border ${
              satelliteActive
                ? 'bg-red-600 hover:bg-red-500 border-red-400 text-white shadow-[0_0_15px_rgba(239,68,68,0.4)]'
                : 'bg-cyan-600 hover:bg-cyan-500 border-cyan-400 text-slate-950 shadow-[0_0_15px_rgba(6,182,212,0.4)]'
            }`}
          >
            <Power size={14} />
            <span>{satelliteActive ? 'UYDULARI KAPAT' : 'UYDULARI ÇALIŞTIR'}</span>
          </button>

          {/* Offline / Field Mode Switch */}
          <button
            onClick={() => onToggleOfflineMode(!offlineMode)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-tech font-bold text-xs uppercase tracking-wider transition-all border ${
              offlineMode
                ? 'bg-amber-500/20 border-amber-400 text-amber-300 ring-1 ring-amber-500/40'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
            title="İnternet bağlantısı olmadan yerel önbellek ile saha operasyonu"
          >
            {offlineMode ? <WifiOff size={14} /> : <Wifi size={14} />}
            <span>{offlineMode ? 'ÇEVRİMDIŞI SAHA (OFFLINE)' : 'ÇEVRİMİÇİ MOD'}</span>
          </button>
        </div>
      </div>

      {/* Satellite Telemetry & Band Selection Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono-code">
        {/* Constellation Selector */}
        <div className="bg-[#03060a] p-3 rounded-lg border border-slate-800/80">
          <span className="text-slate-400 text-[10px] block mb-1 uppercase font-semibold">
            Aktif Uydu Takımyıldızı:
          </span>
          <div className="flex flex-col gap-1.5">
            {[
              { id: 'sentinel', label: 'Sentinel-2A/2B (ESA MSI Multispectral)', spec: '10m Çözünürlük · SWIR B11/B12' },
              { id: 'landsat', label: 'Landsat-8/9 (NASA/USGS OLI/TIRS)', spec: 'Termal IR Termal Anomali' },
              { id: 'gnss_hybrid', label: 'Hibrit GNSS + Sentinel Radar', spec: '18 Uydu 3D Konum Kilit' },
            ].map((c) => (
              <button
                key={c.id}
                onClick={() => onSelectConstellation(c.id as 'sentinel' | 'landsat' | 'gnss_hybrid')}
                disabled={!satelliteActive}
                className={`p-1.5 rounded text-left transition-colors border ${
                  selectedConstellation === c.id && satelliteActive
                    ? 'border-cyan-500 bg-cyan-950/40 text-cyan-200 font-bold'
                    : 'border-slate-800/80 bg-slate-950/60 text-slate-400 hover:text-slate-200 disabled:opacity-50'
                }`}
              >
                <div className="text-[11px] truncate">{c.label}</div>
                <div className="text-[9px] text-slate-500">{c.spec}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Spectral Band Filter */}
        <div className="bg-[#03060a] p-3 rounded-lg border border-slate-800/80">
          <span className="text-slate-400 text-[10px] block mb-1 uppercase font-semibold">
            Spektral Bant Filtresi:
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: 'rgb_natural', name: 'Doğal Renkli RGB', desc: 'Görsel Arazi' },
              { id: 'swir_mineral', name: 'SWIR B11/B12 Mineral', desc: 'Gömülü Yapı & Harç' },
              { id: 'thermal_ir', name: 'Termal IR Sıcaklık', desc: 'Boşluk Isı Farkı' },
              { id: 'iron_oxide', name: 'Fe-Oxide Bant Oranı', desc: 'Demir & Metal Oksit' },
            ].map((b) => (
              <button
                key={b.id}
                onClick={() => onSelectSpectralBand(b.id)}
                disabled={!satelliteActive}
                className={`p-1.5 rounded text-left transition-colors border ${
                  spectralBand === b.id && satelliteActive
                    ? 'border-emerald-500 bg-emerald-950/40 text-emerald-300 font-bold'
                    : 'border-slate-800/80 bg-slate-950/60 text-slate-400 hover:text-slate-200 disabled:opacity-50'
                }`}
              >
                <div className="text-[10px] font-bold truncate">{b.name}</div>
                <div className="text-[8px] text-slate-500">{b.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Telemetry & Offline Cache Storage */}
        <div className="bg-[#03060a] p-3 rounded-lg border border-slate-800/80 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
              <span className="uppercase font-semibold">UYDU TELEMETRİSİ:</span>
              <span className={satelliteActive ? 'text-emerald-400 font-bold' : 'text-slate-600'}>
                {satelliteActive ? 'LOCK 3D FIX' : 'STANDBY'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[10px] bg-slate-950 p-2 rounded border border-slate-900">
              <div>
                <span className="text-slate-500 block">Yükseklik:</span>
                <span className="text-cyan-400 font-bold">705 km (LEO)</span>
              </div>
              <div>
                <span className="text-slate-500 block">Yörünge Açısı:</span>
                <span className="text-cyan-400 font-bold">{telemetryElevation}°</span>
              </div>
              <div>
                <span className="text-slate-500 block">SNR Sinyal:</span>
                <span className="text-emerald-400 font-bold">{telemetrySnr} dB</span>
              </div>
              <div>
                <span className="text-slate-500 block">DOP Hassasiyeti:</span>
                <span className="text-emerald-400 font-bold">0.8 (Santimetrik)</span>
              </div>
            </div>
          </div>

          {/* Local Offline Cache Indicator */}
          <div className="pt-2 border-t border-slate-900 flex items-center justify-between text-[10px]">
            <div className="flex items-center gap-1.5 text-slate-400">
              <HardDrive size={12} className="text-amber-400" />
              <span>Offline Önbellek: <b>{cachedTilesCount} Karo (Türkiye)</b></span>
            </div>
            <button
              onClick={handleCalibrate}
              disabled={isCalibrating}
              className="text-[10px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 disabled:opacity-50"
            >
              <RefreshCw size={10} className={isCalibrating ? 'animate-spin' : ''} />
              <span>{isCalibrating ? 'Yükleniyor...' : 'Önbelleği Güncelle'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
