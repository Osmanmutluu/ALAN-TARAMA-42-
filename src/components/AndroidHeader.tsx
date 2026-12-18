import React, { useState, useEffect } from 'react';
import { 
  BatteryCharging, 
  Satellite, 
  Volume2, 
  VolumeX, 
  Clock, 
  Compass, 
  Radio,
  Ruler,
  Package,
  Activity,
  Bluetooth,
  Layers
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { bluetoothController, BluetoothStatusSnapshot } from '../services/bluetoothController';

export type AppTab =
  | 'radar_freq'
  | 'surfer_precious'
  | 'antenna'
  | 'depth'
  | 'gpr_emi'
  | 'satellite_manager'
  | 'library';

interface AndroidHeaderProps {
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
  offlineMode: boolean;
  satelliteActive: boolean;
  isAudioActive: boolean;
  onToggleAudio: () => void;
  activeSatelliteCount?: number;
}

export const AndroidHeader: React.FC<AndroidHeaderProps> = ({
  activeTab,
  onChangeTab,
  offlineMode,
  satelliteActive,
  isAudioActive,
  onToggleAudio,
  activeSatelliteCount = 82,
}) => {
  const [currentTime, setCurrentTime] = useState<string>('');
  const [btStatus, setBtStatus] = useState<BluetoothStatusSnapshot>(() => bluetoothController.getSnapshot());

  useEffect(() => {
    const unsub = bluetoothController.subscribe(setBtStatus);
    return () => unsub();
  }, []);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="w-full bg-[#05080e] border-b border-slate-800 text-slate-200 sticky top-0 z-50 shadow-xl backdrop-blur-md">
      {/* Top Android Status Bar */}
      <div className="px-4 py-1.5 bg-[#020508] border-b border-slate-900 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-code text-slate-400">
        <div className="flex items-center gap-3">
          <span className="font-tech font-bold text-emerald-400 tracking-wider">
            TERRA-RF 9000 PRO
          </span>
          <span className="text-slate-600">|</span>
          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${satelliteActive ? 'bg-cyan-400 animate-pulse' : 'bg-slate-600'}`} />
            <span className={satelliteActive ? 'text-cyan-300 font-bold' : 'text-slate-500'}>
              {satelliteActive ? `${activeSatelliteCount} UYDU AKTİF (SAR/IR/ELINT)` : 'UYDU STANDBY'}
            </span>
          </div>
          <span className="text-slate-600 hidden sm:inline">|</span>
          <span className={`hidden sm:inline ${offlineMode ? 'text-amber-400 font-bold' : 'text-emerald-400'}`}>
            {offlineMode ? 'SAHA OFFLINE MOD' : 'MULTI-SAT FÜZYON'}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => bluetoothController.openScannerModal(true)}
            className={`flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-tech font-bold transition-all cursor-pointer ${
              btStatus.connected
                ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.25)]'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-cyan-500/60 hover:text-cyan-300'
            }`}
            title="Bluetooth Cihaz Ara, Eşleştir & Bağlantıyı Yönet"
          >
            <Bluetooth size={11} className={btStatus.scanning ? 'animate-spin text-cyan-300' : btStatus.connected ? 'animate-pulse text-cyan-300' : ''} />
            <span>{btStatus.scanning ? 'BLE ARANIYOR' : btStatus.connected ? (btStatus.wirelessRunning ? 'BT KABLOSUZ AKTİF' : 'BT BAĞLI') : 'BT ARA & BAĞLAN'}</span>
          </button>
          <PWAInstallButton />
          <button
            onClick={onToggleAudio}
            className="text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-1"
            aria-label="Sesi Aç Kapat"
          >
            {isAudioActive ? <Volume2 size={13} className="text-emerald-400" /> : <VolumeX size={13} />}
          </button>
          <div className="flex items-center gap-1 text-emerald-400">
            <BatteryCharging size={14} />
            <span className="font-bold">98%</span>
          </div>
          <div className="flex items-center gap-1 text-slate-300 font-bold">
            <Clock size={12} className="text-slate-500" />
            <span>{currentTime || '12:00:00'}</span>
          </div>
        </div>
      </div>

      {/* Main Tactical Tab Switcher Bar */}
      <div className="px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-emerald-500/10 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <Radio size={18} />
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-tech font-bold uppercase tracking-wider text-slate-100 flex items-center gap-2">
              <span>ALAN TARAMA &amp; YERALTI GÖRÜNTÜLEME</span>
            </h1>
            <p className="text-[10px] text-slate-400 font-mono-code hidden sm:block">
              RF Dijital Sentezleyici · Çift Çubuk · KILN-HEAT / RUIN-RADAR / TOMBS-SCAN · Multi-Uydu Derinlik Füzyonu
            </p>
          </div>
        </div>

        {/* Navigation Tabs — Requested Modules Removed */}
        <nav className="flex items-center gap-1 bg-[#020508] p-1 rounded-lg border border-slate-800 text-xs font-tech font-bold overflow-x-auto max-w-full">
          {[
            { id: 'radar_freq', label: '360° RADAR & FREKANS', icon: <Radio size={14} /> },
            { id: 'surfer_precious', label: 'SURFER 2D–5D HARİTA', icon: <Layers size={14} /> },
            { id: 'antenna', label: 'ÇİFT ÇUBUK SİSTEMİ', icon: <Compass size={14} /> },
            { id: 'depth', label: 'DERİNLİK, YAPI & ODA', icon: <Ruler size={14} /> },
            { id: 'gpr_emi', label: 'GPR / EMI JEOFİZİK', icon: <Activity size={14} /> },
            { id: 'satellite_manager', label: 'UYDU SİSTEMİ SEÇ & UYGULA', icon: <Satellite size={14} /> },
            { id: 'library', label: 'KÜTÜPHANE & SDK', icon: <Package size={14} /> },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => onChangeTab(tab.id as AppTab)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded transition-all whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-emerald-500 text-slate-950 shadow-[0_0_12px_rgba(16,185,129,0.35)]'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
};
