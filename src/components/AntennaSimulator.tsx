import React, { useState, useEffect, useRef } from 'react';
import { TargetPreset, AntennaType, AntennaState } from '../types/detector';
import { audioSynth } from '../services/audioSynthesizer';
import { voiceAnnouncer } from '../services/voiceAnnouncer';
import { bluetoothController, BluetoothStatusSnapshot } from '../services/bluetoothController';
import { 
  Radio, 
  Compass, 
  RotateCw, 
  Footprints,
  Usb,
  Power,
  Play,
  Square,
  ShieldCheck,
  Zap,
  Target,
  Bluetooth,
  Wifi,
  Cpu
} from 'lucide-react';

interface AntennaSimulatorProps {
  currentPreset: TargetPreset;
  antennaType: AntennaType;
  onChangeAntennaType: (type: AntennaType) => void;
  feRatio: number;
  isScanRunning?: boolean;
  isSoymetalActive?: boolean;
}

// Compute a deterministic target bearing (0-359 deg) from loaded command frequency
const computeBearingFromPreset = (preset: TargetPreset): number => {
  const seed = preset.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const freqFactor = Math.round(preset.frequency * 37);
  return (seed * 13 + freqFactor) % 360;
};

export const AntennaSimulator: React.FC<AntennaSimulatorProps> = ({
  currentPreset,
  antennaType,
  onChangeAntennaType,
  feRatio,
  isScanRunning = true,
  isSoymetalActive = false,
}) => {
  const [antennaState, setAntennaState] = useState<AntennaState>('parallel');
  const [leftRodAngle, setLeftRodAngle] = useState<number>(0);
  const [rightRodAngle, setRightRodAngle] = useState<number>(0);
  const [bearingSensitivity, setBearingSensitivity] = useState<number>(88);
  const [soilBalance, setSoilBalance] = useState<number>(55);
  const [stepDistance, setStepDistance] = useState<number>(0);
  const [calculatedDepth, setCalculatedDepth] = useState<number>(currentPreset.depthMeters || 3.8);

  // ÇUBUKLARI AKTİF ET (BAŞLAT / KAPAT) & 360° KOMUT FREKANSI YÖNELİMİ
  const [rodsActive, setRodsActive] = useState<boolean>(true);
  const [compassBearing, setCompassBearing] = useState<number>(0);
  const [targetBearing, setTargetBearing] = useState<number>(() => computeBearingFromPreset(currentPreset));

  // KABLOSUZ & BLUETOOTH ANTEN ÇUBUK SİSTEMİ (BLE 5.2 / RF KABLOSUZ İLETKENLİK)
  const [btStatus, setBtStatus] = useState<BluetoothStatusSnapshot>(() => bluetoothController.getSnapshot());
  const wirelessMode = btStatus.connected && btStatus.wirelessRunning;
  const bluetoothConnected = btStatus.connected;
  const btDeviceName = btStatus.deviceName;
  const btRssi = btStatus.rssiDbm;
  const conductivePowerActive = btStatus.conductiveActive;
  const conductiveVoltageMv = btStatus.conductiveVoltageMv;

  useEffect(() => {
    const unsub = bluetoothController.subscribe(setBtStatus);
    return () => unsub();
  }, []);

  // TEK USB ANTENLİ ÇUBUK SİSTEMİ & USB TAKILIYKEN ANTENE GÜÇ VERME + ODA/BOŞLUK ÜSTÜ DÖNÜŞ
  const [usbPluggedIn, setUsbPluggedIn] = useState<boolean>(true);
  const [usbDeviceLabel, setUsbDeviceLabel] = useState<string>('USB-OTG RF Anten Adaptörü (Takılı)');
  const [usbPowerConnected, setUsbPowerConnected] = useState<boolean>(true);
  const [usbVoltageMode, setUsbVoltageMode] = useState<'5V-OTG' | '12V-BOOST' | '24V-PRO' | '48V-ULTRA'>('24V-PRO');
  const [roomScanZone, setRoomScanZone] = useState<'oda_bosluk_ustu' | 'oda_ici_metal' | 'kuyu_ustu' | 'acik_alan'>('oda_bosluk_ustu');
  const [isDepthSpinning, setIsDepthSpinning] = useState<boolean>(false);
  const [depthSpinProgress, setDepthSpinProgress] = useState<number>(0); // 0 to 360 degrees
  const [spinTurns, setSpinTurns] = useState<number>(0);
  const [spinLiveCm, setSpinLiveCm] = useState<number>(Math.round((currentPreset.depthMeters || 3.8) * 100));
  const [depthLocked360, setDepthLocked360] = useState<boolean>(false);
  const [usbNotice, setUsbNotice] = useState<string | null>(null);

  // ANTEN GÜÇ SİSTEMİ
  const [powerBoostActive, setPowerBoostActive] = useState<boolean>(true);
  const [antennaVoltage, setAntennaVoltage] = useState<number>(24);
  const [txPowerMw, setTxPowerMw] = useState<number>(2500);
  const [activePowerFreq, setActivePowerFreq] = useState<string>('13.560 MHz (RF Taşıyıcı)');

  const spinTimerRef = useRef<number | null>(null);

  const antennaPowerPresets = [
    { id: 'rf_carrier', name: '13.560 MHz (RF Taşıyıcı Güç)', desc: 'İyonlaştırıcı manyetik alan güçlendirici' },
    { id: 'schumann_boost', name: '7.83 Hz (Schumann Güç Dalgası)', desc: 'Yerküre dip rezonans güç vericisi' },
    { id: 'shock_pulse', name: '1.050 kHz (Anten Şoklama Darbesi)', desc: 'Statik zemin direncini kırma gücü' },
    { id: 'uhf_ion', name: '433.920 MHz (UHF İyon Yükleyici)', desc: 'Anten uçlarında maksimum elektron akışı' },
    { id: 'hf_deep', name: '27.120 MHz (HF Derin Nüfuz Gücü)', desc: '100 metre derinlik için yüksek çıkış gücü' },
  ];

  const targetDepthLimit = Math.max(1.0, Math.min(100.0, currentPreset.depthMeters || 4.5));

  // Whenever loaded command frequency/preset changes, update 360° target bearing and auto-steer rods
  useEffect(() => {
    const newBearing = computeBearingFromPreset(currentPreset);
    setTargetBearing(newBearing);
    setCalculatedDepth(targetDepthLimit);
    setSpinLiveCm(Math.round(targetDepthLimit * 100));
    setSpinTurns(0);
    setDepthLocked360(false);
    setDepthSpinProgress(0);
    setIsDepthSpinning(false);

    if (rodsActive && isScanRunning) {
      // Steer rods dynamically according to target category & bearing
      if (newBearing > 15 && newBearing <= 180) {
        setAntennaState('pull_right');
      } else if (newBearing > 180 && newBearing < 345) {
        setAntennaState('pull_left');
      } else {
        setAntennaState('target_cross');
      }
      setCompassBearing(newBearing);
    }
  }, [currentPreset, rodsActive, isScanRunning]);

  // Animate 360° bearing alignment when rodsActive & isScanRunning are ON (and not in depth spin)
  useEffect(() => {
    if (!rodsActive || !isScanRunning || isDepthSpinning) return;

    const interval = window.setInterval(() => {
      setCompassBearing((prev) => {
        const diff = ((targetBearing - prev + 540) % 360) - 180;
        if (Math.abs(diff) <= 3) return targetBearing;
        return (prev + Math.sign(diff) * Math.min(6, Math.abs(diff)) + 360) % 360;
      });
    }, 60);

    return () => clearInterval(interval);
  }, [rodsActive, isScanRunning, targetBearing, isDepthSpinning]);

  // 360° Anten Dönerek Derinlik Ölçümü (1m - 100m cm hassasiyet, tek anten tam tur sayacı)
  useEffect(() => {
    if (!isDepthSpinning) {
      if (spinTimerRef.current) {
        clearInterval(spinTimerRef.current);
        spinTimerRef.current = null;
      }
      return;
    }

    const totalTargetTurns = Math.max(1, Math.round(targetDepthLimit));
    const stepDeg = 12;

    spinTimerRef.current = window.setInterval(() => {
      setDepthSpinProgress((prev) => {
        const next = prev + stepDeg;
        const fraction = Math.min(1, next / 360);
        const currentTurn = Math.max(1, Math.ceil(fraction * totalTargetTurns));
        const liveCm = Math.round(fraction * targetDepthLimit * 100);

        setSpinTurns(currentTurn);
        setSpinLiveCm(liveCm);
        setCompassBearing((b) => (b + stepDeg * Math.max(1, Math.min(3, Math.round(totalTargetTurns / 4)))) % 360);

        if (antennaType === 'single') {
          // Single antenna continuously rotates 360° × turn scale
          setLeftRodAngle((next * Math.max(1, Math.min(4, Math.ceil(totalTargetTurns / 5)))) % 360);
          setRightRodAngle(0);
        } else {
          setLeftRodAngle(Math.round(Math.sin((next * Math.PI) / 180) * 45));
          setRightRodAngle(Math.round(-Math.sin((next * Math.PI) / 180) * 45));
        }

        if (next % 90 === 0 && next < 360) {
          audioSynth.playDit(1050 + currentTurn * 30, 0.04, 1, 0, 'sine');
        }

        if (next >= 360) {
          setIsDepthSpinning(false);
          setDepthLocked360(true);
          setSpinTurns(totalTargetTurns);
          setSpinLiveCm(Math.round(targetDepthLimit * 100));
          setAntennaState('back_fling');
          setStepDistance(targetDepthLimit);
          setCalculatedDepth(targetDepthLimit);
          setCompassBearing(targetBearing);
          voiceAnnouncer.announceUsbDepthSpin('locked', targetDepthLimit);
          return 360;
        }
        return next;
      });
    }, 65);

    return () => {
      if (spinTimerRef.current) {
        clearInterval(spinTimerRef.current);
      }
    };
  }, [isDepthSpinning, targetDepthLimit, targetBearing, antennaType]);

  // React to antenna state changes
  useEffect(() => {
    if (isDepthSpinning) return;
    switch (antennaState) {
      case 'parallel':
        setLeftRodAngle(0);
        setRightRodAngle(0);
        break;
      case 'pull_left':
        setLeftRodAngle(-35);
        setRightRodAngle(-35);
        break;
      case 'pull_right':
        setLeftRodAngle(35);
        setRightRodAngle(35);
        break;
      case 'target_cross':
        setLeftRodAngle(55);
        setRightRodAngle(-55);
        audioSynth.playTargetLock();
        break;
      case 'back_fling':
        setLeftRodAngle(-88);
        setRightRodAngle(88);
        audioSynth.playRadarPing(1400);
        break;
    }
  }, [antennaState, isDepthSpinning]);

  const handleToggleRodsActive = () => {
    const next = !rodsActive;
    setRodsActive(next);
    if (!next) {
      setIsDepthSpinning(false);
      setAntennaState('parallel');
    } else {
      const b = computeBearingFromPreset(currentPreset);
      setTargetBearing(b);
      setCompassBearing(b);
      setAntennaState(b <= 180 ? 'pull_right' : 'pull_left');
    }
    voiceAnnouncer.announceRodGuidance(next, currentPreset.name, targetBearing);
  };

  // Detect attached WebUSB OTG device if browser exposes navigator.usb
  useEffect(() => {
    const navUsb = (navigator as Navigator & { usb?: { getDevices: () => Promise<Array<{ productName?: string }>> } }).usb;
    if (navUsb && typeof navUsb.getDevices === 'function') {
      navUsb.getDevices().then((devices) => {
        if (devices && devices.length > 0) {
          setUsbPluggedIn(true);
          setUsbDeviceLabel(devices[0].productName || 'WebUSB OTG RF Anten');
        }
      }).catch(() => {});
    }
  }, []);

  const handleRequestWebUsbDevice = async () => {
    const navUsb = (navigator as Navigator & {
      usb?: { requestDevice: (opts: { filters: Array<Record<string, unknown>> }) => Promise<{ productName?: string }> };
    }).usb;

    if (navUsb && typeof navUsb.requestDevice === 'function') {
      try {
        const dev = await navUsb.requestDevice({ filters: [] });
        setUsbPluggedIn(true);
        setUsbPowerConnected(true);
        setUsbDeviceLabel(dev.productName || 'WebUSB OTG RF Anten Bağlı');
        setUsbNotice('Fiziksel USB OTG anten aygıtı bağlandı ve güç verildi.');
        audioSynth.playDit(1320, 0.06, 2, 0.04, 'sine');
        setTimeout(() => setUsbNotice(null), 5000);
        return;
      } catch {
        // User cancelled or no physical USB hardware — keep OTG bridge active
      }
    }
    setUsbPluggedIn(true);
    setUsbPowerConnected(true);
    setUsbDeviceLabel('USB-OTG RF Anten Köprüsü (Takılı & Aktif)');
    setUsbNotice('USB OTG anten bağlantısı aktif edildi ve antene güç verildi.');
    audioSynth.playDit(1260, 0.06, 2, 0.04, 'sine');
    setTimeout(() => setUsbNotice(null), 4000);
  };

  const handleToggleUsbPlug = () => {
    const nextPlug = !usbPluggedIn;
    setUsbPluggedIn(nextPlug);
    if (!nextPlug) {
      setUsbPowerConnected(false);
      setIsDepthSpinning(false);
      setUsbDeviceLabel('USB Kablosu Çıkarıldı (Bağlı Değil)');
      setUsbNotice('USB çıkarıldı: Anten gücü ve dönüşlü derinlik ölçümü beklemede.');
      audioSynth.playDit(480, 0.07, 1, 0, 'triangle');
    } else {
      setUsbPowerConnected(true);
      setUsbDeviceLabel('USB-OTG RF Anten Adaptörü (Takılı)');
      setUsbNotice('USB takıldı ve antene güç verilmeye hazır.');
      audioSynth.playDit(1180, 0.06, 2, 0.04, 'sine');
    }
    setTimeout(() => setUsbNotice(null), 4000);
  };

  const handleStartUsbDepthSpin = () => {
    if (!usbPluggedIn) {
      setUsbPluggedIn(true);
      setUsbDeviceLabel('USB-OTG RF Anten Adaptörü (Takılı)');
    }
    if (!usbPowerConnected) {
      setUsbPowerConnected(true);
    }
    if (!rodsActive) {
      setRodsActive(true);
    }
    if (antennaType !== 'single') {
      onChangeAntennaType('single');
    }
    setDepthLocked360(false);
    setDepthSpinProgress(0);
    setSpinTurns(0);
    setSpinLiveCm(0);
    setIsDepthSpinning(true);
    setUsbNotice('USB antene güç verildi · Oda/boşluk üstünde 360° dönerek derinlik alınıyor...');
    voiceAnnouncer.announceUsbDepthSpin('start');
  };

  const handleStepChange = (steps: number) => {
    setStepDistance(steps);
    if (steps >= targetDepthLimit) {
      setAntennaState('back_fling');
      setCalculatedDepth(steps);
    } else if (steps === 0) {
      setAntennaState('target_cross');
    } else {
      setAntennaState('parallel');
    }
  };

  const isRoomOrCavity =
    currentPreset.category === 'bosluk_oda_tunel' ||
    currentPreset.category === 'kuyu_yapilar' ||
    currentPreset.category === 'lahit_mezar';

  const isEffectiveActive = rodsActive && isScanRunning;

  return (
    <div className="instrument-panel rounded-xl p-4 sm:p-5 flex flex-col gap-4 shadow-2xl">
      {/* Header & Rod Master Activation Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-3">
          <div className={`p-2.5 rounded-lg border ${
            isEffectiveActive
              ? 'bg-amber-950/70 border-amber-500/50 text-amber-400'
              : 'bg-slate-900 border-slate-800 text-slate-500'
          }`}>
            <Radio size={20} className={isEffectiveActive ? 'animate-pulse' : ''} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-tech font-bold uppercase tracking-wider text-slate-100">
                {antennaType === 'single' ? 'TEK USB ANTENLİ ÇUBUK SİSTEMİ (OTG-RF 360°)' : 'ÇİFT ÇUBUK SİSTEMİ (L-ROD 360°)'}
              </h3>
              <span className={`text-[10px] font-mono-code px-2 py-0.5 rounded font-bold uppercase border ${
                usbPluggedIn && usbPowerConnected
                  ? 'bg-cyan-950/80 border-cyan-500/60 text-cyan-300'
                  : 'bg-amber-950/60 border-amber-600/50 text-amber-300'
              }`}>
                {usbPluggedIn ? (usbPowerConnected ? `USB TAKILI · ${usbVoltageMode} GÜÇ AKTİF` : 'USB TAKILI (GÜÇ KAPALI)') : 'USB TAKILI DEĞİL'}
              </span>
              {isSoymetalActive && (
                <span className="text-[10px] font-mono-code bg-yellow-500/20 border border-yellow-400 text-yellow-300 px-2 py-0.5 rounded font-bold uppercase">
                  ✨ SOYMETAL FİLTRESİ AKTİF
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 font-mono-code">
              USB antene güç vererek oda/boşluk üstünde 360° dönerek santimetrik derinlik ölçümü · Hedef: {currentPreset.displayFrequency}
            </p>
          </div>
        </div>

        {/* Rod Controls: BAŞLAT/KAPAT + Dual/Single Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleToggleRodsActive}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-tech font-bold uppercase flex items-center gap-1.5 border transition-all ${
              rodsActive
                ? 'bg-emerald-500 border-emerald-400 text-slate-950 shadow-[0_0_15px_rgba(16,185,129,0.4)]'
                : 'bg-rose-950/80 border-rose-600 text-rose-200'
            }`}
          >
            {rodsActive ? <Play size={13} /> : <Square size={13} />}
            <span>{rodsActive ? 'ÇUBUKLAR AKTİF (BAŞLATILDI)' : 'ÇUBUKLAR KAPALI (BAŞLAT)'}</span>
          </button>

          <button
            onClick={async () => {
              if (!btStatus.connected) {
                const ok = await bluetoothController.connectHardwareBle();
                if (ok) {
                  await bluetoothController.sendFrequencySync(
                    currentPreset.frequency,
                    currentPreset.frequencyUnit,
                    currentPreset.name
                  );
                  setRodsActive(true);
                  audioSynth.playDit(1320, 0.06, 2, 0.04, 'sine');
                }
              } else {
                const nextRun = !btStatus.wirelessRunning;
                await bluetoothController.setWirelessRunning(nextRun);
                if (nextRun) setRodsActive(true);
                audioSynth.playDit(nextRun ? 1240 : 540, 0.05, 2, 0.03, 'sine');
              }
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-tech font-bold uppercase flex items-center gap-1.5 border transition-all ${
              wirelessMode
                ? 'bg-cyan-500 border-cyan-400 text-slate-950 shadow-[0_0_15px_rgba(34,211,238,0.4)]'
                : btStatus.connected
                ? 'bg-cyan-950/70 border-cyan-500/60 text-cyan-200'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-cyan-500/60'
            }`}
          >
            <Bluetooth size={13} className={btStatus.connecting ? 'animate-spin' : ''} />
            <span>
              {btStatus.connecting
                ? 'BLE ARANIYOR...'
                : !btStatus.connected
                ? 'BLUETOOTH BAĞLAN (KABLOSUZ)'
                : btStatus.wirelessRunning
                ? 'KABLOSUZ BLE ÇALIŞIYOR'
                : 'BLE BAĞLI (BAŞLAT)'}
            </span>
          </button>

          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
            <button
              onClick={() => onChangeAntennaType('single')}
              className={`px-2.5 py-1 rounded text-xs font-tech font-bold transition-colors ${
                antennaType === 'single'
                  ? 'bg-cyan-400 text-slate-950 shadow-[0_0_10px_rgba(34,211,238,0.45)]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              TEK USB ANTEN
            </button>
            <button
              onClick={() => onChangeAntennaType('dual')}
              className={`px-2.5 py-1 rounded text-xs font-tech font-bold transition-colors ${
                antennaType === 'dual'
                  ? 'bg-amber-500 text-slate-950 shadow-[0_0_10px_rgba(245,158,11,0.4)]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              ÇİFT ÇUBUK
            </button>
          </div>
        </div>
      </div>

      {/* Bluetooth Wireless & Conductive Transmitter Control Strip */}
      <div className="bg-[#020813] border border-cyan-500/40 rounded-xl p-3 flex flex-col gap-2.5 text-xs font-mono-code">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-lg ${bluetoothConnected ? 'bg-cyan-500/20 text-cyan-300' : 'bg-slate-900 text-slate-400'}`}>
              <Bluetooth size={16} className={bluetoothConnected && btStatus.wirelessRunning ? 'animate-pulse' : ''} />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block uppercase">
                BLUETOOTH KABLOSUZ ERİŞİM & ÇUBUK İLETKENLİK KONTROLÜ (WEB BLE):
              </span>
              <span className="text-xs font-bold text-cyan-200 flex flex-wrap items-center gap-1.5">
                <span>{btDeviceName}</span>
                {bluetoothConnected ? (
                  <span className="text-emerald-400">
                    ({btRssi} dBm · {btStatus.mode === 'hardware_ble' ? 'DONANIM BLE BAĞLI' : 'KABLOSUZ BLE KÖPRÜ'})
                  </span>
                ) : (
                  <span className="text-amber-400">(Bağlı Değil — Eşleştirmek için Bağlan&apos;a basın)</span>
                )}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => bluetoothController.openScannerModal(true)}
              className="px-2.5 py-1.5 rounded border border-cyan-400/70 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 font-bold text-[11px] flex items-center gap-1 transition"
            >
              <Bluetooth size={12} className={btStatus.scanning ? 'animate-spin' : ''} />
              <span>{bluetoothConnected ? 'CİHAZ ARA / DEĞİŞTİR' : 'BLE CİHAZ ARA & BAĞLAN'}</span>
            </button>

            <button
              onClick={() => {
                audioSynth.playDit(960, 0.05, 2, 0.03, 'triangle');
                void bluetoothController.reloadSystem();
              }}
              className="px-2.5 py-1.5 rounded border border-amber-500/50 bg-amber-950/50 hover:bg-amber-900/70 text-amber-200 font-bold text-[11px] flex items-center gap-1 transition"
              title="Bluetooth Arama ve Bağlantı Sistemini Yeniden Yükle"
            >
              <RotateCw size={12} className={btStatus.scanning ? 'animate-spin' : ''} />
              <span>YENİDEN YÜKLE</span>
            </button>

            {bluetoothConnected && (
              <>
                <button
                  onClick={async () => {
                    const nextRun = !btStatus.wirelessRunning;
                    await bluetoothController.setWirelessRunning(nextRun);
                    if (nextRun) setRodsActive(true);
                    audioSynth.playDit(nextRun ? 1250 : 480, 0.05, 2, 0.03, 'sine');
                  }}
                  className={`px-2.5 py-1.5 rounded border text-[11px] font-bold flex items-center gap-1 transition ${
                    btStatus.wirelessRunning
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/60'
                  }`}
                >
                  {btStatus.wirelessRunning ? <Square size={11} /> : <Play size={11} />}
                  <span>{btStatus.wirelessRunning ? 'KABLOSUZ DURDUR' : 'KABLOSUZ ÇALIŞTIR'}</span>
                </button>

                <button
                  onClick={() => {
                    bluetoothController.disconnect();
                    audioSynth.playDit(420, 0.06, 1, 0, 'triangle');
                  }}
                  className="px-2.5 py-1.5 rounded border border-rose-500/50 bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 text-[11px] font-bold transition"
                >
                  KES
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={async () => {
                await bluetoothController.setConductiveOutput(!conductivePowerActive, conductiveVoltageMv);
                audioSynth.playDit(1400, 0.05, 2, 0.02, 'sine');
              }}
              className={`px-2.5 py-1 rounded border text-[11px] font-bold transition-all flex items-center gap-1.5 ${
                conductivePowerActive
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.3)]'
                  : 'bg-slate-900 border-slate-700 text-slate-500'
              }`}
            >
              <Zap size={12} />
              <span>{conductivePowerActive ? 'İLETKEN GÜÇ (ON)' : 'İLETKEN GÜÇ (OFF)'}</span>
            </button>

            <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 p-0.5 rounded">
              {[1800, 3600, 5000, 12000].map((mv) => (
                <button
                  key={mv}
                  onClick={async () => {
                    await bluetoothController.setConductiveOutput(true, mv);
                    audioSynth.playDit(1150, 0.04, 1, 0, 'sine');
                  }}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold transition ${
                    conductiveVoltageMv === mv
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mv >= 1000 ? `${(mv / 1000).toFixed(1)}V` : `${mv}mV`}
                </button>
              ))}
            </div>

            <button
              onClick={async () => {
                if (!bluetoothConnected) {
                  bluetoothController.connectWirelessBridge();
                }
                await bluetoothController.sendFrequencySync(
                  currentPreset.frequency,
                  currentPreset.frequencyUnit,
                  currentPreset.name
                );
                audioSynth.playDit(1380, 0.05, 2, 0.03, 'sine');
              }}
              className="px-2.5 py-1 rounded border border-sky-500/50 bg-sky-950/60 hover:bg-sky-900/70 text-sky-200 text-[10px] font-bold transition"
            >
              FREKANSI KABLOSUZ GÖNDER
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[10px]">
            <span className="text-slate-400">
              TX: <b className="text-cyan-300">{btStatus.txCount}</b>
            </span>
            <span className="text-slate-600">|</span>
            <span className="text-slate-300 truncate max-w-[260px]" title={btStatus.lastCommand}>
              {btStatus.lastCommand}
            </span>
          </div>
        </div>

        {btStatus.errorNotice && (
          <div className="text-[10px] text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded px-2.5 py-1">
            {btStatus.errorNotice}
          </div>
        )}
      </div>

      {/* Loaded Frequency 360° Command Banner */}
      <div className="bg-[#030710] border border-cyan-500/30 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono-code">
        <div className="flex items-center gap-2.5">
          <div className={`p-1.5 rounded-lg ${isRoomOrCavity ? 'bg-cyan-500/20 text-cyan-300' : 'bg-amber-500/20 text-amber-300'}`}>
            <Target size={16} className={isEffectiveActive ? 'animate-spin' : ''} style={{ animationDuration: '6s' }} />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block uppercase">
              YÜKLENEN KOMUT FREKANSI & 360° YÖNELİM HEDEFİ:
            </span>
            <span className="text-sm font-tech font-bold text-slate-100">
              {currentPreset.name} — <span className="text-emerald-400">{currentPreset.displayFrequency}</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-slate-950 border border-slate-800 px-3 py-1 rounded-lg text-center">
            <span className="text-[9px] text-slate-500 block">360° KİLİT AÇISI</span>
            <span className="text-cyan-300 font-bold text-sm">{compassBearing}°</span>
          </div>
          <div className="bg-slate-950 border border-slate-800 px-3 py-1 rounded-lg text-center">
            <span className="text-[9px] text-slate-500 block">HEDEF MODU</span>
            <span className={`font-bold text-xs ${isRoomOrCavity ? 'text-cyan-400' : 'text-amber-400'}`}>
              {isRoomOrCavity ? 'ODA / BOŞLUK / KAPI' : 'METAL / SOYMETAL'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Antenna Visualizer Arena & Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Dynamic 2D/3D Tactical Rod Arena + 360° Top-Down Compass */}
        <div className="lg:col-span-8 bg-[#02050a] rounded-xl border border-slate-800 p-4 flex flex-col justify-between relative overflow-hidden min-h-[380px]">
          {/* Subtle Polar Grid in Arena Background */}
          <div className="absolute inset-0 flex items-center justify-center opacity-10 pointer-events-none">
            <div className="w-80 h-80 rounded-full border border-amber-400" />
            <div className="w-56 h-56 rounded-full border border-amber-400 absolute" />
            <div className="w-32 h-32 rounded-full border border-amber-400 absolute" />
            <div className="w-full h-[1px] bg-amber-400 absolute" />
            <div className="h-full w-[1px] bg-amber-400 absolute" />
          </div>

          {/* Top Status inside Arena */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-code text-slate-400 z-10">
            <div className="flex items-center gap-2">
              <span className="text-slate-500">ÇUBUK DURUMU:</span>
              <span className={`font-bold uppercase font-tech tracking-wide ${
                !isEffectiveActive
                  ? 'text-slate-500'
                  : isDepthSpinning
                  ? 'text-cyan-300 animate-pulse'
                  : 'text-amber-400'
              }`}>
                {!isEffectiveActive && 'KAPALI / BEKLEMEDE (STANDBY)'}
                {isEffectiveActive && isDepthSpinning && `360° USB DERİNLİK DÖNÜŞÜ (${depthSpinProgress}°/360°)`}
                {isEffectiveActive && !isDepthSpinning && antennaState === 'parallel' && 'PARALEL TARAMA (0° / 0°)'}
                {isEffectiveActive && !isDepthSpinning && antennaState === 'pull_left' && `SOLA ÇEKİM → ${compassBearing}° KİLİT`}
                {isEffectiveActive && !isDepthSpinning && antennaState === 'pull_right' && `SAĞA ÇEKİM → ${compassBearing}° KİLİT`}
                {isEffectiveActive && !isDepthSpinning && antennaState === 'target_cross' && 'HEDEF MERKEZİNDE ÇARPI (X-LOCK)'}
                {isEffectiveActive && !isDepthSpinning && antennaState === 'back_fling' && 'GERİYE ATMA! (NET DERİNLİK ALINDI)'}
              </span>
            </div>

            <div className="text-[11px] text-slate-500">
              {antennaType === 'single' ? (
                <>
                  Tek Anten: <b className="text-cyan-300">{leftRodAngle}°</b> · Tur: <b className="text-emerald-300">{spinTurns}</b>
                </>
              ) : (
                <>
                  Sol: <b className="text-slate-200">{leftRodAngle}°</b> · Sağ: <b className="text-slate-200">{rightRodAngle}°</b>
                </>
              )}
            </div>
          </div>

          {/* Middle Split: Rods on Left, 360° Polar Direction Compass on Right */}
          <div className="my-auto py-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center relative z-10">
            {/* Graphical Rod Rendering Viewport */}
            <div className="md:col-span-7 flex items-center justify-center relative">
              {antennaType === 'dual' ? (
                <div className="flex items-center justify-center gap-20 sm:gap-28 w-full max-w-md relative">
                  {powerBoostActive && isEffectiveActive && (
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.18)_0%,rgba(6,182,212,0.12)_50%,transparent_80%)] pointer-events-none animate-pulse" />
                  )}

                  {/* Left Rod Assembly */}
                  <div className="flex flex-col items-center relative z-10">
                    <div 
                      className={`w-2.5 h-40 sm:h-48 bg-gradient-to-t from-amber-600 via-amber-400 to-yellow-200 rounded-full origin-bottom transition-transform duration-300 ease-out ${
                        powerBoostActive && isEffectiveActive
                          ? 'shadow-[0_0_25px_rgba(245,158,11,0.8),0_0_40px_rgba(6,182,212,0.4)]' 
                          : 'shadow-[0_0_10px_rgba(245,158,11,0.3)] opacity-60'
                      }`}
                      style={{ transform: `rotate(${isEffectiveActive ? leftRodAngle : 0}deg)` }}
                    >
                      <div className="w-1.5 h-9 bg-slate-200 mx-auto -mt-5 rounded-t-full" />
                    </div>
                    <div className="w-7 h-14 bg-gradient-to-r from-amber-700 via-yellow-600 to-amber-800 rounded-lg border border-amber-400/60 shadow-lg mt-1 flex flex-col justify-around p-1 items-center">
                      <div className="w-4 h-1 bg-amber-300/40 rounded-full" />
                      <div className="w-4 h-1 bg-amber-300/40 rounded-full" />
                      <div className="w-4 h-1 bg-amber-300/40 rounded-full" />
                    </div>
                    <span className="text-[10px] font-mono-code text-slate-400 mt-1">SOL ANTEN</span>
                  </div>

                  {/* Right Rod Assembly */}
                  <div className="flex flex-col items-center relative z-10">
                    <div 
                      className={`w-2.5 h-40 sm:h-48 bg-gradient-to-t from-amber-600 via-amber-400 to-yellow-200 rounded-full origin-bottom transition-transform duration-300 ease-out ${
                        powerBoostActive && isEffectiveActive
                          ? 'shadow-[0_0_25px_rgba(245,158,11,0.8),0_0_40px_rgba(6,182,212,0.4)]' 
                          : 'shadow-[0_0_10px_rgba(245,158,11,0.3)] opacity-60'
                      }`}
                      style={{ transform: `rotate(${isEffectiveActive ? rightRodAngle : 0}deg)` }}
                    >
                      <div className="w-1.5 h-9 bg-slate-200 mx-auto -mt-5 rounded-t-full" />
                    </div>
                    <div className="w-7 h-14 bg-gradient-to-r from-amber-700 via-yellow-600 to-amber-800 rounded-lg border border-amber-400/60 shadow-lg mt-1 flex flex-col justify-around p-1 items-center">
                      <div className="w-4 h-1 bg-amber-300/40 rounded-full" />
                      <div className="w-4 h-1 bg-amber-300/40 rounded-full" />
                      <div className="w-4 h-1 bg-amber-300/40 rounded-full" />
                    </div>
                    <span className="text-[10px] font-mono-code text-slate-400 mt-1">SAĞ ANTEN</span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center relative w-full">
                  {powerBoostActive && isEffectiveActive && usbPluggedIn && usbPowerConnected && (
                    <div className="absolute inset-0 w-44 h-56 mx-auto bg-cyan-400/15 filter blur-xl animate-pulse" />
                  )}
                  <div className="relative flex items-center justify-center">
                    <div
                      className={`w-48 h-48 rounded-full border-2 border-dashed flex items-center justify-center transition-all ${
                        isDepthSpinning
                          ? 'border-cyan-400/90 shadow-[0_0_28px_rgba(34,211,238,0.4)]'
                          : usbPluggedIn && usbPowerConnected
                          ? 'border-cyan-800/70'
                          : 'border-slate-800/80'
                      }`}
                    >
                      <div
                        className={`w-3 h-40 bg-gradient-to-t from-cyan-600 via-cyan-300 to-white rounded-full origin-center transition-transform duration-100 ease-linear ${
                          powerBoostActive && isEffectiveActive && usbPluggedIn && usbPowerConnected
                            ? 'shadow-[0_0_28px_rgba(6,182,212,0.9),0_0_45px_rgba(59,130,246,0.5)]'
                            : 'shadow-[0_0_15px_rgba(6,182,212,0.4)] opacity-60'
                        }`}
                        style={{ transform: `rotate(${isEffectiveActive ? leftRodAngle : 0}deg)` }}
                      >
                        <div className="w-2.5 h-6 bg-amber-300 mx-auto -mt-3 rounded-t-full shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
                      </div>
                    </div>
                  </div>

                  {/* Single Rod Handle with USB OTG Plug & Powered Wire */}
                  <div className="flex items-center gap-1.5 mt-2 z-10">
                    <div className="w-10 h-11 bg-slate-800 rounded-lg border border-cyan-500 shadow-lg flex flex-col justify-around p-1 items-center">
                      <div className="w-6 h-1 bg-cyan-400/80 rounded-full" />
                      <div className="w-6 h-1 bg-amber-400/80 rounded-full" />
                    </div>
                    <div
                      className={`px-2 py-1 rounded border text-[9px] font-mono-code font-bold flex items-center gap-1 ${
                        usbPluggedIn && usbPowerConnected
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'bg-slate-900 border-slate-700 text-slate-500'
                      }`}
                    >
                      <Usb size={11} />
                      <span>{usbPluggedIn ? (usbPowerConnected ? `${usbVoltageMode} OTG` : 'USB BEKLEME') : 'USB YOK'}</span>
                    </div>
                  </div>

                  {/* Room / Cavity Subsurface Depth Cross-Section directly under Tek USB Anten */}
                  <div className="mt-2.5 w-full max-w-xs bg-[#030a12] border border-cyan-500/40 rounded-lg px-3 py-2 text-[10px] font-mono-code">
                    <div className="flex items-center justify-between text-cyan-300 font-bold mb-1">
                      <span>
                        {roomScanZone === 'oda_bosluk_ustu'
                          ? 'ODA / BOŞLUK ÜSTÜ KESİTİ'
                          : roomScanZone === 'oda_ici_metal'
                          ? 'ODA İÇİ METAL ÜSTÜ'
                          : roomScanZone === 'kuyu_ustu'
                          ? 'KUYU / SARNIÇ AĞZI ÜSTÜ'
                          : 'AÇIK ZEMİN ÖLÇÜMÜ'}
                      </span>
                      <span className="text-amber-300">{spinTurns} TUR</span>
                    </div>
                    <div className="h-7 rounded border border-dashed border-cyan-400/60 bg-slate-950/90 flex items-center justify-between px-2 text-[9px]">
                      <span className="text-emerald-300">
                        Tavan: <b>{(isDepthSpinning ? spinLiveCm / 100 : targetDepthLimit).toFixed(2)} m</b>
                      </span>
                      <span className="text-cyan-400">BOŞLUK 1.80m</span>
                      <span className="text-amber-300">
                        Taban: <b>{((isDepthSpinning ? spinLiveCm / 100 : targetDepthLimit) + 1.8).toFixed(2)} m</b>
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 360° Top-Down Polar Azimuth & Depth Lock Dial */}
            <div className="md:col-span-5 flex flex-col items-center justify-center bg-[#040914] border border-slate-800/80 rounded-xl p-3">
              <span className="text-[10px] font-tech font-bold text-cyan-300 uppercase tracking-wider mb-2">
                360° ANTEN YÖNELİM PUSULASI
              </span>

              <div className="relative w-40 h-40">
                <svg viewBox="0 0 160 160" className="w-full h-full">
                  <circle cx="80" cy="80" r="72" fill="#02050a" stroke="#1e293b" strokeWidth="2" />
                  <circle cx="80" cy="80" r="50" fill="none" stroke="#1e293b" strokeDasharray="3 3" />
                  <circle cx="80" cy="80" r="28" fill="none" stroke="#1e293b" />
                  {/* Degree Ticks */}
                  {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
                    const rad = ((deg - 90) * Math.PI) / 180;
                    const x1 = 80 + 66 * Math.cos(rad);
                    const y1 = 80 + 66 * Math.sin(rad);
                    const x2 = 80 + 72 * Math.cos(rad);
                    const y2 = 80 + 72 * Math.sin(rad);
                    return <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#475569" strokeWidth="1.5" />;
                  })}

                  {/* Cardinal labels */}
                  <text x="80" y="18" textAnchor="middle" fill="#10b981" fontSize="9" fontWeight="bold">K (0°)</text>
                  <text x="145" y="83" textAnchor="middle" fill="#64748b" fontSize="8">D</text>
                  <text x="80" y="149" textAnchor="middle" fill="#64748b" fontSize="8">G</text>
                  <text x="15" y="83" textAnchor="middle" fill="#64748b" fontSize="8">B</text>

                  {/* Rotating Dual Antenna Pointer Needle */}
                  <g transform={`rotate(${isEffectiveActive ? compassBearing : 0} 80 80)`}>
                    <line
                      x1="80"
                      y1="80"
                      x2="80"
                      y2="20"
                      stroke={isDepthSpinning ? '#22d3ee' : '#f59e0b'}
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <polygon points="80,14 75,26 85,26" fill={isDepthSpinning ? '#22d3ee' : '#f59e0b'} />
                  </g>
                  <circle cx="80" cy="80" r="5" fill="#10b981" />
                </svg>
              </div>

              <div className="mt-2 text-center font-mono-code">
                <div className="text-xs font-bold text-emerald-400">
                  {isDepthSpinning
                    ? `DÖNÜŞ: ${depthSpinProgress}° / 360°`
                    : `YÖN AÇISI: ${compassBearing}°`}
                </div>
                <div className="text-[10px] text-slate-400">
                  {depthLocked360
                    ? `DERİNLİK KİLİTLENDİ (${calculatedDepth.toFixed(1)}m)`
                    : `Komut: ${currentPreset.displayFrequency}`}
                </div>
              </div>
            </div>
          </div>

          {/* Quick Rod Motion Simulation Buttons */}
          <div className="z-10 pt-3 border-t border-slate-900 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-mono-code text-slate-500 uppercase">
              Manuel Çubuk Testi:
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setAntennaState('parallel')}
                className={`px-2.5 py-1 rounded text-xs font-mono-code transition-colors border ${
                  antennaState === 'parallel'
                    ? 'bg-slate-800 border-amber-400 text-amber-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Paralel (0°)
              </button>
              <button
                onClick={() => setAntennaState('pull_left')}
                className={`px-2.5 py-1 rounded text-xs font-mono-code transition-colors border ${
                  antennaState === 'pull_left'
                    ? 'bg-slate-800 border-amber-400 text-amber-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Sola Çekim
              </button>
              <button
                onClick={() => setAntennaState('pull_right')}
                className={`px-2.5 py-1 rounded text-xs font-mono-code transition-colors border ${
                  antennaState === 'pull_right'
                    ? 'bg-slate-800 border-amber-400 text-amber-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Sağa Çekim
              </button>
              <button
                onClick={() => setAntennaState('target_cross')}
                className={`px-2.5 py-1 rounded text-xs font-mono-code transition-colors border ${
                  antennaState === 'target_cross'
                    ? 'bg-amber-500 border-amber-400 text-slate-950 font-bold'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Çarpı (X)
              </button>
              <button
                onClick={() => setAntennaState('back_fling')}
                className={`px-2.5 py-1 rounded text-xs font-mono-code transition-colors border ${
                  antennaState === 'back_fling'
                    ? 'bg-red-600 border-red-400 text-white font-bold animate-pulse'
                    : 'bg-slate-950 border-red-900/60 text-red-400 hover:bg-red-950/40'
                }`}
              >
                Geriye Atma!
              </button>
            </div>
          </div>
        </div>

        {/* Right: USB Antenna Power & 360° Depth Measurement Console */}
        <div className="lg:col-span-4 bg-[#05080e] rounded-xl border border-slate-800 p-4 flex flex-col justify-between text-xs font-mono-code gap-3">
          {/* USB TAKILI + ANTENE GÜÇ VER + ODA/BOŞLUK ÜSTÜNDEN DÖNEREK DERİNLİK AL */}
          <div className="bg-[#02060f] p-3 rounded-lg border border-cyan-500/50 space-y-2.5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-tech font-bold text-cyan-300 uppercase flex items-center gap-1.5">
                <Usb size={15} className={usbPluggedIn && usbPowerConnected ? 'text-cyan-400 animate-pulse' : 'text-slate-500'} />
                <span>TEK USB ANTEN GÜÇ &amp; DÖNÜŞ</span>
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={handleToggleUsbPlug}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                    usbPluggedIn
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/60'
                      : 'bg-rose-950/70 text-rose-300 border-rose-700'
                  }`}
                >
                  {usbPluggedIn ? 'USB TAKILI ✓' : 'USB TAK'}
                </button>
                <button
                  onClick={() => {
                    if (!usbPluggedIn) setUsbPluggedIn(true);
                    setUsbPowerConnected(!usbPowerConnected);
                  }}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                    usbPowerConnected && usbPluggedIn
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                      : 'bg-slate-900 text-slate-400 border-slate-700'
                  }`}
                >
                  {usbPowerConnected && usbPluggedIn ? 'GÜÇ AÇIK' : 'GÜÇ VER'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] bg-slate-950 px-2 py-1 rounded border border-slate-800">
              <span className="text-slate-400 truncate max-w-[175px]">{usbDeviceLabel}</span>
              <button
                onClick={handleRequestWebUsbDevice}
                className="text-cyan-300 hover:text-cyan-200 font-bold underline shrink-0"
              >
                USB Cihaz Bağla
              </button>
            </div>

            {/* USB Voltage Mode */}
            <div className="grid grid-cols-4 gap-1">
              {(['5V-OTG', '12V-BOOST', '24V-PRO', '48V-ULTRA'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setUsbVoltageMode(mode)}
                  className={`py-1 rounded text-[9px] font-bold border transition-colors ${
                    usbVoltageMode === mode
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            {/* Oda / Boşluk Üstü Konum Seçici */}
            <div className="grid grid-cols-2 gap-1 text-[9px]">
              {(
                [
                  { id: 'oda_bosluk_ustu', label: 'Oda / Boşluk Üstü' },
                  { id: 'oda_ici_metal', label: 'Oda İçi Metal Üstü' },
                  { id: 'kuyu_ustu', label: 'Kuyu / Sarnıç Ağzı' },
                  { id: 'acik_alan', label: 'Açık Zemin Noktası' },
                ] as const
              ).map((z) => (
                <button
                  key={z.id}
                  onClick={() => setRoomScanZone(z.id)}
                  className={`py-1 px-1.5 rounded border font-bold transition ${
                    roomScanZone === z.id
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {z.label}
                </button>
              ))}
            </div>

            {/* 360° Depth Measurement Spin Action Button */}
            <button
              onClick={handleStartUsbDepthSpin}
              disabled={isDepthSpinning}
              className={`w-full py-2 px-3 rounded-lg font-tech font-bold uppercase text-xs flex items-center justify-center gap-2 transition-all border ${
                isDepthSpinning
                  ? 'bg-cyan-950 border-cyan-400 text-cyan-200 animate-pulse cursor-wait'
                  : 'bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 border-cyan-300 text-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.45)]'
              }`}
            >
              <RotateCw size={15} className={isDepthSpinning ? 'animate-spin' : ''} />
              <span>
                {isDepthSpinning
                  ? `ODA ÜSTÜNDE DÖNÜYOR (${spinTurns} TUR · ${spinLiveCm} cm)`
                  : 'USB GÜÇ VER · ODA/BOŞLUK ÜSTÜNDE DÖNEREK DERİNLİK AL'}
              </span>
            </button>

            {usbNotice && (
              <div className="px-2 py-1 rounded bg-cyan-950/70 border border-cyan-500/50 text-cyan-200 text-[10px]">
                {usbNotice}
              </div>
            )}

            {/* 360 Spin Progress Bar */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px]">
                <span className="text-slate-400">Oda Üstü USB Anten Dönüşü:</span>
                <span className={depthLocked360 ? 'text-emerald-400 font-bold' : 'text-cyan-400'}>
                  {depthLocked360 ? `DERİNLİK ALINDI (${spinTurns} TUR) ✓` : `${Math.round((depthSpinProgress / 360) * 100)}% (${depthSpinProgress}°)`}
                </span>
              </div>
              <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                <div
                  className={`h-full transition-all duration-75 ${
                    depthLocked360 ? 'bg-emerald-400' : 'bg-cyan-400'
                  }`}
                  style={{ width: `${(depthSpinProgress / 360) * 100}%` }}
                />
              </div>
            </div>
          </div>

          {/* Walk-Back & Depth Readout */}
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-1.5 mb-2">
              <span className="font-tech font-bold text-slate-200 uppercase flex items-center gap-1.5">
                <Footprints size={14} className="text-amber-400" />
                <span>GERİYE ADIM DERİNLİK ÖLÇÜMÜ</span>
              </span>
              <span className="text-[10px] text-slate-400">1 Adım ≈ 1m</span>
            </div>

            <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800/80 mb-2">
              <div className="flex justify-between items-center text-[11px] mb-1">
                <span className="text-slate-400">Merkezden Geri Mesafe:</span>
                <span className="text-amber-400 font-bold text-sm">{stepDistance.toFixed(1)} Metre</span>
              </div>
              <input
                type="range"
                min="0"
                max="15"
                step="0.2"
                value={stepDistance}
                onChange={(e) => handleStepChange(parseFloat(e.target.value))}
                className="w-full h-2 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-amber-400 border border-slate-800"
              />
            </div>

            <div className="space-y-1.5 bg-[#02050a] p-2.5 rounded-lg border border-slate-800">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Tavan Net Derinlik (cm):</span>
                <span className="text-emerald-400 font-bold text-sm">
                  {(isDepthSpinning ? spinLiveCm / 100 : targetDepthLimit).toFixed(2)} m ({isDepthSpinning ? spinLiveCm : Math.round(targetDepthLimit * 100)} cm)
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Taban / Dönüş Turu:</span>
                <span className="text-cyan-400 font-bold">
                  {(targetDepthLimit + 1.8).toFixed(2)} m ({spinTurns || Math.round(targetDepthLimit)} Tur)
                </span>
              </div>
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-slate-400">Durum:</span>
                <span className={antennaState === 'back_fling' || depthLocked360 ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                  {depthLocked360
                    ? '360° ANTEN DÖNÜŞÜ KİLİTLENDİ'
                    : antennaState === 'back_fling'
                    ? 'GERİYE ATTI (%100 NET)'
                    : 'ÖLÇÜM HAZIR'}
                </span>
              </div>
            </div>
          </div>

          {/* Rulman & Zemin Hassasiyeti */}
          <div className="pt-2 border-t border-slate-800 space-y-1.5">
            <div>
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Rulman Hassasiyeti:</span>
                <span className="text-amber-400 font-bold">%{bearingSensitivity}</span>
              </div>
              <input
                type="range"
                min="10"
                max="100"
                value={bearingSensitivity}
                onChange={(e) => setBearingSensitivity(parseInt(e.target.value))}
                className="w-full h-1.5 bg-slate-900 rounded appearance-none cursor-pointer accent-amber-500"
              />
            </div>
            <div>
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Zemin Ayarı (Soil Balance):</span>
                <span className="text-emerald-400 font-bold">%{soilBalance}</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={soilBalance}
                onChange={(e) => setSoilBalance(parseInt(e.target.value))}
                className="w-full h-1.5 bg-slate-900 rounded appearance-none cursor-pointer accent-emerald-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ANTEN GÜÇ SİSTEMİ FREKANSLARI & RF AMPLIFIER BOOST MODÜLÜ */}
      <div className="bg-[#02050a] rounded-xl border border-amber-500/40 p-4 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5 mb-3">
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-amber-500/20 text-amber-400 rounded border border-amber-500/40 font-bold text-xs">
              ⚡ GÜÇ SİSTEMİ
            </span>
            <div>
              <span className="font-tech font-bold text-slate-100 text-xs uppercase tracking-wider block">
                ANTENLERE GÜÇ SİSTEMİ FREKANSLARI & VOLTAJ TAKVİYESİ
              </span>
              <span className="text-[10px] font-mono-code text-slate-400">
                USB & RF koaksiyel besleme · Toprak direncini kırıcı iyonlaşma güç frekansları
              </span>
            </div>
          </div>

          <button
            onClick={() => setPowerBoostActive(!powerBoostActive)}
            className={`px-3 py-1.5 rounded-lg text-xs font-tech font-bold uppercase transition-all flex items-center gap-1.5 border ${
              powerBoostActive
                ? 'bg-amber-500 border-amber-400 text-slate-950 shadow-[0_0_15px_rgba(245,158,11,0.5)]'
                : 'bg-slate-900 border-slate-800 text-slate-500'
            }`}
          >
            <span>{powerBoostActive ? '⚡ GÜÇ BOOST AKTİF (ON)' : 'GÜÇ BOOST KAPALI'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs font-mono-code mb-3">
          <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-900">
            <span className="text-slate-500 text-[10px] block mb-1">ANTEN BESLEME VOLTAJI:</span>
            <div className="flex gap-1">
              {[9, 12, 24, 36, 48].map((v) => (
                <button
                  key={v}
                  onClick={() => setAntennaVoltage(v)}
                  className={`flex-1 py-1 rounded text-[11px] font-bold border transition-colors ${
                    antennaVoltage === v
                      ? 'bg-amber-500 border-amber-400 text-slate-950'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {v}V
                </button>
              ))}
            </div>
          </div>

          <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-900">
            <span className="text-slate-500 text-[10px] block mb-1">RF ÇIKIŞ GÜCÜ:</span>
            <div className="flex gap-1">
              {[500, 1000, 2500, 5000].map((p) => (
                <button
                  key={p}
                  onClick={() => setTxPowerMw(p)}
                  className={`flex-1 py-1 rounded text-[10px] font-bold border transition-colors ${
                    txPowerMw === p
                      ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {p >= 1000 ? `${p / 1000}W` : `${p}mW`}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-900 md:col-span-2 flex items-center justify-between">
            <div>
              <span className="text-slate-500 text-[10px] block">AKTİF GÜÇ FREKANSI:</span>
              <span className="text-amber-300 font-bold text-sm">{activePowerFreq}</span>
            </div>
            <div className="text-right">
              <span className="text-slate-500 text-[10px] block">USB / RF Menzil:</span>
              <span className="text-emerald-400 font-bold">50 Metre / 5 km</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2">
          {antennaPowerPresets.map((preset) => (
            <button
              key={preset.id}
              onClick={() => {
                setActivePowerFreq(preset.name);
                audioSynth.playRadarPing(1100);
              }}
              className={`p-2 rounded-lg text-left border transition-all ${
                activePowerFreq === preset.name
                  ? 'border-amber-400 bg-amber-950/40 text-amber-200 ring-1 ring-amber-400/50'
                  : 'border-slate-800/80 bg-slate-950/70 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              <div className="text-[11px] font-bold truncate text-slate-200">{preset.name}</div>
              <div className="text-[9px] text-slate-500 mt-0.5 leading-snug">{preset.desc}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
