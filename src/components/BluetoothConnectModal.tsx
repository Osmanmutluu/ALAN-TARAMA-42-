import React, { useEffect, useMemo, useState } from 'react';
import {
  Bluetooth,
  CheckCircle2,
  Key,
  Play,
  Power,
  RefreshCw,
  RotateCcw,
  Search,
  Signal,
  Square,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { TargetPreset } from '../types/detector';
import {
  bluetoothController,
  BluetoothStatusSnapshot,
} from '../services/bluetoothController';
import { audioSynth } from '../services/audioSynthesizer';
import { NetworkKeyGeneratorModal } from './NetworkKeyGeneratorModal';

interface BluetoothConnectModalProps {
  currentPreset: TargetPreset;
  onSyncScanRunning?: (running: boolean) => void;
}

export const BluetoothConnectModal: React.FC<BluetoothConnectModalProps> = ({
  currentPreset,
  onSyncScanRunning,
}) => {
  const [btStatus, setBtStatus] = useState<BluetoothStatusSnapshot>(() =>
    bluetoothController.getSnapshot()
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [connectingDeviceId, setConnectingDeviceId] = useState<string | null>(null);
  const [isKeyGenOpen, setIsKeyGenOpen] = useState<boolean>(false);

  useEffect(() => {
    const unsub = bluetoothController.subscribe(setBtStatus);
    return () => unsub();
  }, []);

  const filteredDevices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return btStatus.discoveredDevices;
    return btStatus.discoveredDevices.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.address.toLowerCase().includes(q) ||
        d.protocol.toLowerCase().includes(q)
    );
  }, [btStatus.discoveredDevices, searchQuery]);

  if (!btStatus.scannerModalOpen) {
    return null;
  }

  const handleScanDevices = async () => {
    audioSynth.playDit(1080, 0.04, 1, 0, 'sine');
    await bluetoothController.scanForDevices();
  };

  const handleReloadSystem = async () => {
    audioSynth.playDit(960, 0.05, 2, 0.03, 'triangle');
    await bluetoothController.reloadSystem();
  };

  const handleConnectDevice = async (deviceId: string) => {
    setConnectingDeviceId(deviceId);
    const ok = await bluetoothController.connectToDiscoveredDevice(deviceId);
    setConnectingDeviceId(null);
    if (ok) {
      await bluetoothController.sendFrequencySync(
        currentPreset.frequency,
        currentPreset.frequencyUnit,
        currentPreset.name
      );
      if (onSyncScanRunning) onSyncScanRunning(true);
      audioSynth.playDit(1320, 0.06, 2, 0.04, 'sine');
    }
  };

  const handleNativeBleSearch = async () => {
    const ok = await bluetoothController.pairNativeWebBluetoothDevice(searchQuery);
    if (ok) {
      await bluetoothController.sendFrequencySync(
        currentPreset.frequency,
        currentPreset.frequencyUnit,
        currentPreset.name
      );
      if (onSyncScanRunning) onSyncScanRunning(true);
      audioSynth.playDit(1360, 0.06, 3, 0.04, 'sine');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-cyan-500/50 bg-[#060c16] p-4 sm:p-5 shadow-2xl text-slate-200 max-h-[92vh] overflow-y-auto flex flex-col gap-3.5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`p-2 rounded-xl border ${
                btStatus.scanning
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 animate-pulse'
                  : btStatus.connected
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                  : 'bg-slate-900 border-slate-700 text-cyan-300'
              }`}
            >
              <Bluetooth size={18} />
            </div>
            <div>
              <h3 className="text-sm font-tech font-bold uppercase tracking-wider text-cyan-300">
                BLUETOOTH BAĞLANTI ARAMA &amp; KABLOSUZ ERİŞİM MERKEZİ
              </h3>
              <p className="text-[11px] font-mono-code text-slate-400">
                BLE 5.2 / GATT Anten Çubuğu Arama, Eşleştirme ve Kablosuz Çalıştırma
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                audioSynth.playDit(1240, 0.04, 1, 0, 'sine');
                setIsKeyGenOpen(true);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-cyan-500/60 bg-cyan-950/60 hover:bg-cyan-900/80 text-cyan-200 text-[11px] font-tech font-bold flex items-center gap-1 transition"
              title="Kablosuz Ağ ve Bluetooth Eşleşme Keyi Oluştur"
            >
              <Key size={12} />
              <span>AĞ KEYİ OLUŞTUR</span>
            </button>

            <button
              onClick={handleReloadSystem}
              className="px-2.5 py-1.5 rounded-lg border border-amber-500/50 bg-amber-950/50 hover:bg-amber-900/70 text-amber-200 text-[11px] font-tech font-bold flex items-center gap-1 transition"
              title="Bluetooth Arama ve Bağlantı Sürücüsünü Yeniden Yükle"
            >
              <RotateCcw size={12} className={btStatus.scanning ? 'animate-spin' : ''} />
              <span>SİSTEMİ YENİDEN YÜKLE</span>
            </button>
            <button
              onClick={() => bluetoothController.closeScannerModal()}
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800"
              aria-label="Kapat"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Active Connection Status Card */}
        <div
          className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono-code ${
            btStatus.connected
              ? 'bg-emerald-950/30 border-emerald-500/50'
              : 'bg-slate-950/80 border-slate-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                btStatus.connected
                  ? 'bg-emerald-400 animate-ping'
                  : btStatus.scanning
                  ? 'bg-cyan-400 animate-pulse'
                  : 'bg-slate-600'
              }`}
            />
            <div>
              <span className="text-[10px] text-slate-400 block uppercase">
                AKTİF BAĞLANTI DURUMU
              </span>
              <span className="font-bold text-slate-100">
                {btStatus.connected
                  ? `${btStatus.deviceName} (${btStatus.rssiDbm} dBm)`
                  : btStatus.scanning
                  ? 'Bluetooth Cihazları Taranıyor...'
                  : 'Bağlı Cihaz Yok — Aşağıdan Seçip Bağlanın'}
              </span>
            </div>
          </div>

          {btStatus.connected && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={async () => {
                  const next = !btStatus.wirelessRunning;
                  await bluetoothController.setWirelessRunning(next);
                  if (onSyncScanRunning) onSyncScanRunning(next);
                  audioSynth.playDit(next ? 1280 : 520, 0.05, 2, 0.03, 'sine');
                }}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-tech font-bold flex items-center gap-1 border transition ${
                  btStatus.wirelessRunning
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                    : 'bg-cyan-500/20 text-cyan-200 border-cyan-500/50'
                }`}
              >
                {btStatus.wirelessRunning ? <Square size={12} /> : <Play size={12} />}
                <span>
                  {btStatus.wirelessRunning ? 'KABLOSUZ DURDUR' : 'KABLOSUZ ÇALIŞTIR'}
                </span>
              </button>

              <button
                onClick={() => {
                  bluetoothController.disconnect();
                  audioSynth.playDit(420, 0.06, 1, 0, 'triangle');
                }}
                className="px-2.5 py-1.5 rounded-lg border border-rose-500/50 bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 text-[11px] font-tech font-bold flex items-center gap-1"
              >
                <Power size={12} />
                <span>BAĞLANTIYI KES</span>
              </button>
            </div>
          )}
        </div>

        {/* Search & Hardware Scanner Action Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cihaz adı, MAC adresi veya BLE protokolü ara..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950 pl-9 pr-3 py-2 text-xs font-mono-code text-slate-200 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <button
            onClick={handleScanDevices}
            disabled={btStatus.scanning}
            className="px-3 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-tech font-bold text-xs uppercase flex items-center gap-1.5 transition"
          >
            <RefreshCw size={13} className={btStatus.scanning ? 'animate-spin' : ''} />
            <span>{btStatus.scanning ? 'TARANIYOR...' : 'CİHAZ TARA'}</span>
          </button>

          <button
            onClick={handleNativeBleSearch}
            className="px-3 py-2 rounded-xl border border-sky-500/60 bg-sky-950/60 hover:bg-sky-900/70 text-sky-200 font-tech font-bold text-xs uppercase flex items-center gap-1.5 transition"
            title="Tarayıcının yerleşik Donanım Bluetooth eşleştirme penceresini aç"
          >
            <Wifi size={13} />
            <span>DONANIM BLE TARA</span>
          </button>
        </div>

        {btStatus.errorNotice && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-[11px] font-mono-code text-amber-200">
            {btStatus.errorNotice}
          </div>
        )}

        {/* Discovered Bluetooth Devices List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono-code text-slate-400 px-1">
            <span>BULUNAN BLUETOOTH CİHAZLARI ({filteredDevices.length})</span>
            <span className="text-cyan-400">
              Hedef Frekans: {currentPreset.displayFrequency}
            </span>
          </div>

          <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
            {filteredDevices.map((dev) => {
              const isThisConnected =
                btStatus.connected &&
                (btStatus.deviceId === dev.address || btStatus.deviceName === dev.name);
              const isConnecting = connectingDeviceId === dev.id;

              return (
                <div
                  key={dev.id}
                  className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3 transition-all ${
                    isThisConnected
                      ? 'border-emerald-500/70 bg-emerald-950/25'
                      : 'border-slate-800 bg-slate-950/90 hover:border-cyan-500/50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`p-2 rounded-lg border ${
                        isThisConnected
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                          : 'bg-slate-900 border-slate-800 text-cyan-400'
                      }`}
                    >
                      {isThisConnected ? (
                        <CheckCircle2 size={16} />
                      ) : (
                        <Bluetooth size={16} />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-tech font-bold text-slate-100 truncate">
                          {dev.name}
                        </span>
                        <span className="text-[9px] font-mono-code px-1.5 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/40 text-cyan-300">
                          {dev.protocol}
                        </span>
                        {dev.isPairedHardware && (
                          <span className="text-[9px] font-mono-code px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-500/40 text-emerald-300">
                            EŞLEŞMİŞ DONANIM
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono-code text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                        <span>MAC: {dev.address}</span>
                        <span>•</span>
                        <span className="text-emerald-400 flex items-center gap-1">
                          <Signal size={10} />
                          {dev.rssiDbm} dBm ({dev.signalQuality})
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    {isThisConnected ? (
                      <button
                        onClick={() => bluetoothController.disconnect()}
                        className="px-3 py-1.5 rounded-lg border border-rose-500/60 bg-rose-950/60 hover:bg-rose-900/80 text-rose-200 text-[11px] font-tech font-bold uppercase"
                      >
                        KES
                      </button>
                    ) : (
                      <button
                        onClick={() => handleConnectDevice(dev.id)}
                        disabled={isConnecting || btStatus.connecting}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-[11px] font-tech font-bold uppercase transition"
                      >
                        {isConnecting ? 'BAĞLANIYOR...' : 'BAĞLAN'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {filteredDevices.length === 0 && (
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-center text-xs font-mono-code text-slate-500">
                Aramanızla eşleşen Bluetooth cihazı bulunamadı. &ldquo;CİHAZ TARA&rdquo; veya &ldquo;DONANIM BLE TARA&rdquo; ile tekrar deneyin.
              </div>
            )}
          </div>
        </div>

        {/* Conductive Output & Telemetry Bar */}
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-code">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={async () => {
                await bluetoothController.setConductiveOutput(
                  !btStatus.conductiveActive,
                  btStatus.conductiveVoltageMv
                );
                audioSynth.playDit(1400, 0.04, 1, 0, 'sine');
              }}
              className={`px-2.5 py-1 rounded border font-bold flex items-center gap-1 ${
                btStatus.conductiveActive
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                  : 'bg-slate-900 border-slate-700 text-slate-500'
              }`}
            >
              <Zap size={11} />
              <span>İLETKEN AKIM: {btStatus.conductiveActive ? 'AÇIK' : 'KAPALI'}</span>
            </button>
            {[1800, 3600, 5000, 12000].map((mv) => (
              <button
                key={mv}
                onClick={() => bluetoothController.setConductiveOutput(true, mv)}
                className={`px-2 py-1 rounded border text-[10px] font-bold ${
                  btStatus.conductiveVoltageMv === mv
                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                {mv >= 1000 ? `${(mv / 1000).toFixed(1)}V` : `${mv}mV`}
              </button>
            ))}
          </div>

          <div className="text-slate-400 truncate max-w-full">
            <span className="text-cyan-300">{btStatus.lastResponse}</span>
          </div>
        </div>
      </div>

      <NetworkKeyGeneratorModal
        isOpen={isKeyGenOpen}
        onClose={() => setIsKeyGenOpen(false)}
      />
    </div>
  );
};
