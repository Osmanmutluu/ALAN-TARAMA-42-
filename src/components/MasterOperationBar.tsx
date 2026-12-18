import React, { useEffect, useState } from 'react';
import { 
  Power, 
  Play, 
  Square, 
  Sparkles, 
  Volume2, 
  VolumeX, 
  Mic, 
  Radio, 
  Activity,
  Layers,
  Zap,
  Volume1,
  Bluetooth
} from 'lucide-react';
import { TargetPreset } from '../types/detector';
import { audioSynth } from '../services/audioSynthesizer';
import { bluetoothController, BluetoothStatusSnapshot } from '../services/bluetoothController';

interface MasterOperationBarProps {
  isDevicePoweredOn: boolean;
  onTogglePower: () => void;
  isScanRunning: boolean;
  onToggleScan: () => void;
  onOpenCreateModal: () => void;
  isVoiceActive: boolean;
  onToggleVoice: () => void;
  isAudioActive: boolean;
  onToggleAudio: () => void;
  isSoymetalActive?: boolean;
  onToggleSoymetal?: () => void;
  currentPreset: TargetPreset;
}

export const MasterOperationBar: React.FC<MasterOperationBarProps> = ({
  isDevicePoweredOn,
  onTogglePower,
  isScanRunning,
  onToggleScan,
  onOpenCreateModal,
  isVoiceActive,
  onToggleVoice,
  isAudioActive,
  onToggleAudio,
  isSoymetalActive = false,
  onToggleSoymetal,
  currentPreset,
}) => {
  const [btStatus, setBtStatus] = useState<BluetoothStatusSnapshot>(() => bluetoothController.getSnapshot());

  useEffect(() => {
    const unsub = bluetoothController.subscribe(setBtStatus);
    return () => unsub();
  }, []);

  const handleToggleBluetoothWireless = async () => {
    if (!btStatus.connected) {
      bluetoothController.openScannerModal(true);
      audioSynth.playDit(1120, 0.05, 1, 0, 'sine');
      return;
    }

    const nextRun = !btStatus.wirelessRunning;
    await bluetoothController.setWirelessRunning(nextRun);
    if (nextRun) {
      await bluetoothController.sendFrequencySync(
        currentPreset.frequency,
        currentPreset.frequencyUnit,
        currentPreset.name
      );
      if (!isScanRunning) onToggleScan();
      audioSynth.playDit(1260, 0.06, 2, 0.04, 'sine');
    } else {
      audioSynth.playDit(520, 0.06, 1, 0, 'triangle');
    }
  };

  const handleTestVoice = () => {
    audioSynth.playDit(1220, 0.065, 3, 0.05, 'sine');
  };

  return (
    <div className="instrument-panel rounded-xl p-3 sm:p-4 border border-slate-800 bg-[#04070d] shadow-2xl flex flex-col gap-3">
      {/* Top Cockpit Command Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left Side: Core Physical Master Controls */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {/* 1. AÇ / KAPA (Master Power Switch) */}
          <button
            onClick={onTogglePower}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl border font-tech font-bold text-xs uppercase tracking-wider transition-all duration-200 shadow-lg ${
              isDevicePoweredOn
                ? 'bg-emerald-950/90 border-emerald-500/80 text-emerald-200 shadow-[0_0_15px_rgba(16,185,129,0.3)] hover:bg-emerald-900/90'
                : 'bg-rose-950/80 border-rose-600/80 text-rose-300 shadow-[0_0_15px_rgba(244,63,94,0.3)] hover:bg-rose-900/80 animate-pulse'
            }`}
            title="Cihaz Genel Güç Açma / Kapatma Anahtarı"
          >
            <div className={`p-1 rounded-full ${isDevicePoweredOn ? 'bg-emerald-500 text-slate-950' : 'bg-rose-500 text-slate-950'}`}>
              <Power size={14} className={isDevicePoweredOn ? '' : 'animate-spin'} />
            </div>
            <div className="text-left">
              <span className="block text-[9px] font-mono-code text-slate-400 leading-none">
                CİHAZ GÜÇ
              </span>
              <span className="text-xs">{isDevicePoweredOn ? 'AÇIK (ON)' : 'KAPALI (OFF)'}</span>
            </div>
          </button>

          {/* 2. ÇALIŞTIR / KAPAT (Scan RUN / STOP Switch) */}
          <button
            onClick={onToggleScan}
            disabled={!isDevicePoweredOn}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl border font-tech font-bold text-xs uppercase tracking-wider transition-all duration-200 shadow-lg ${
              !isDevicePoweredOn
                ? 'opacity-40 cursor-not-allowed border-slate-800 bg-slate-900 text-slate-500'
                : isScanRunning
                ? 'bg-cyan-950/90 border-cyan-400 text-cyan-200 shadow-[0_0_15px_rgba(34,211,238,0.3)] hover:bg-cyan-900/90'
                : 'bg-amber-950/80 border-amber-500 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.25)] hover:bg-amber-900/80'
            }`}
            title="Alan Tarama & Çubuk Yönelim Çalıştırma / Durdurma"
          >
            <div className={`p-1 rounded-full ${isScanRunning ? 'bg-cyan-400 text-slate-950' : 'bg-amber-400 text-slate-950'}`}>
              {isScanRunning ? <Play size={14} className="animate-pulse" /> : <Square size={14} />}
            </div>
            <div className="text-left">
              <span className="block text-[9px] font-mono-code text-slate-400 leading-none">
                TARAMA & ÇUBUK
              </span>
              <span className="text-xs">{isScanRunning ? 'ÇALIŞIYOR' : 'DURDURULDU'}</span>
            </div>
          </button>

          {/* 2.5. BLUETOOTH KABLOSUZ ERİŞİM & ÇALIŞTIRMA */}
          <button
            onClick={handleToggleBluetoothWireless}
            disabled={!isDevicePoweredOn}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl border font-tech font-bold text-xs uppercase tracking-wider transition-all duration-200 shadow-lg ${
              !isDevicePoweredOn
                ? 'opacity-40 cursor-not-allowed border-slate-800 bg-slate-900 text-slate-500'
                : btStatus.connected && btStatus.wirelessRunning
                ? 'bg-sky-500 border-sky-300 text-slate-950 shadow-[0_0_16px_rgba(56,189,248,0.45)] hover:bg-sky-400'
                : btStatus.connected
                ? 'bg-sky-950/80 border-sky-500/70 text-sky-200 hover:bg-sky-900/70'
                : 'bg-slate-900/90 border-cyan-500/50 text-cyan-200 hover:bg-cyan-950/60'
            }`}
            title="Bluetooth BLE Bağlantısı Kur & Kablosuz Çalıştır"
          >
            <div className={`p-1 rounded-full ${btStatus.connected && btStatus.wirelessRunning ? 'bg-slate-950 text-sky-400' : 'bg-sky-500 text-slate-950'}`}>
              <Bluetooth size={14} className={btStatus.connecting ? 'animate-spin' : btStatus.connected && btStatus.wirelessRunning ? 'animate-pulse' : ''} />
            </div>
            <div className="text-left">
              <span className={`block text-[9px] font-mono-code leading-none ${btStatus.connected && btStatus.wirelessRunning ? 'text-slate-900' : 'text-sky-300/80'}`}>
                {btStatus.connecting ? 'BLE ARANIYOR' : btStatus.connected ? `${btStatus.rssiDbm} dBm BLE` : 'BLUETOOTH BLE'}
              </span>
              <span className="text-xs">
                {btStatus.connected
                  ? btStatus.wirelessRunning
                    ? 'KABLOSUZ AÇIK'
                    : 'BAĞLI (BAŞLAT)'
                  : 'BAĞLAN & ÇALIŞTIR'}
              </span>
            </div>
          </button>

          {/* 3. SOYMETAL MODU (HEPSİNE UYGULA) */}
          {onToggleSoymetal && (
            <button
              onClick={onToggleSoymetal}
              disabled={!isDevicePoweredOn}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl border font-tech font-bold text-xs uppercase tracking-wider transition-all duration-200 shadow-lg ${
                !isDevicePoweredOn
                  ? 'opacity-40 cursor-not-allowed border-slate-800 bg-slate-900 text-slate-500'
                  : isSoymetalActive
                  ? 'bg-yellow-500 border-yellow-300 text-slate-950 shadow-[0_0_20px_rgba(234,179,8,0.5)]'
                  : 'bg-yellow-950/60 border-yellow-600/60 text-yellow-300 hover:bg-yellow-900/60'
              }`}
              title="Soymetal Frekansı (%0 Fe) - Tüm Modüllere Uygula"
            >
              <div className={`p-1 rounded-full ${isSoymetalActive ? 'bg-slate-950 text-yellow-400' : 'bg-yellow-500 text-slate-950'}`}>
                <Zap size={14} />
              </div>
              <div className="text-left">
                <span className={`block text-[9px] font-mono-code leading-none ${isSoymetalActive ? 'text-slate-900' : 'text-yellow-400/80'}`}>
                  SOYMETAL (%0 Fe)
                </span>
                <span className="text-xs">{isSoymetalActive ? 'HEPSİNE UYGULANDI' : 'SOYMETAL UYGULA'}</span>
              </div>
            </button>
          )}

          {/* 4. OLUŞTUR (Serbest Manuel Frekans Oluşturucu) */}
          <button
            onClick={onOpenCreateModal}
            disabled={!isDevicePoweredOn}
            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-purple-500/80 bg-purple-950/80 hover:bg-purple-900/90 text-purple-200 font-tech font-bold text-xs uppercase tracking-wider shadow-[0_0_15px_rgba(168,85,247,0.3)] transition-all hover:scale-105 disabled:opacity-40 disabled:cursor-not-allowed"
            title="Manuel Yeni Frekans Oluştur ve Cihaza Yükle"
          >
            <div className="p-1 rounded-full bg-purple-400 text-slate-950">
              <Sparkles size={14} />
            </div>
            <div className="text-left">
              <span className="block text-[9px] font-mono-code text-purple-300 leading-none">
                SERBEST DDS
              </span>
              <span className="text-xs">OLUŞTUR (+)</span>
            </div>
          </button>

          {/* 5. DIT SESİ (Dedektör Bip/Dıt Sinyali & RF Ton) */}
          <div className="flex items-center gap-1 bg-[#020508] p-1 rounded-xl border border-slate-800">
            <button
              onClick={onToggleVoice}
              disabled={!isDevicePoweredOn}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-tech font-bold transition-colors ${
                isVoiceActive
                  ? 'bg-emerald-500 text-slate-950 shadow-[0_0_10px_rgba(16,185,129,0.3)]'
                  : 'text-slate-400 hover:text-slate-200 bg-slate-900'
              } disabled:opacity-40 disabled:cursor-not-allowed`}
              title="Dedektör Dıt / Bip İkaz Sesi"
            >
              <Mic size={13} />
              <span>{isVoiceActive ? 'DIT SESİ: AÇIK' : 'DIT SESİ: KAPALI'}</span>
            </button>

            <button
              onClick={onToggleAudio}
              disabled={!isDevicePoweredOn}
              className={`p-2 rounded-lg text-xs font-tech transition-colors ${
                isAudioActive
                  ? 'bg-cyan-500 text-slate-950 shadow-[0_0_10px_rgba(34,211,238,0.3)]'
                  : 'text-slate-400 hover:text-slate-200 bg-slate-900'
              } disabled:opacity-40 disabled:cursor-not-allowed`}
              title="RF Rezonans Sürekli Ton Sesi"
            >
              {isAudioActive ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>

            {isVoiceActive && isDevicePoweredOn && (
              <button
                onClick={handleTestVoice}
                className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-mono-code transition-colors"
                title="Dıt Sesini Test Et"
              >
                DIT TEST
              </button>
            )}
          </div>
        </div>

        {/* Right Side: Active Target HUD Readout */}
        <div className="bg-[#020508] border border-slate-800/80 px-3 py-2 rounded-xl flex items-center gap-3 font-mono-code text-xs ml-auto">
          <div className="flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full ${
              !isDevicePoweredOn 
                ? 'bg-rose-500' 
                : isScanRunning 
                ? 'bg-emerald-400 animate-ping' 
                : 'bg-amber-400'
            }`} />
            <div>
              <span className="block text-[9px] text-slate-500 uppercase tracking-widest leading-none">
                AKTİF KİLİT FREKANSI
              </span>
              <span className="font-tech font-bold text-emerald-300 text-sm">
                {currentPreset.displayFrequency}
              </span>
            </div>
          </div>

          <div className="hidden md:block pl-3 border-l border-slate-800 text-[11px]">
            <span className="text-slate-400 block truncate max-w-[150px]">
              {currentPreset.name}
            </span>
            <span className="text-sky-400 font-bold">
              {currentPreset.depthRange}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
