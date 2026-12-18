import React, { useState, useEffect } from 'react';
import { TargetPreset, FrequencyUnit, WaveformType } from '../types/detector';
import { TARGET_PRESETS } from '../data/presets';
import {
  indexPresetForSatellite,
  SatelliteConstellation,
  convertFrequencyValue,
  convertAllPresetsUnit,
  applyWrittenFrequencyCommand,
} from '../lib/terraEngine';
import { audioSynth } from '../services/audioSynthesizer';
import {
  copyTextToClipboard,
  formatPresetListCopyText,
  formatSinglePresetCopyText,
} from '../lib/clipboard';
import { 
  Radio, 
  Sliders, 
  Volume2, 
  VolumeX, 
  Sparkles,
  Layers,
  ShieldAlert,
  Flame,
  Droplets,
  Landmark,
  Eye,
  Check,
  Copy,
  X,
  Terminal,
  RefreshCw
} from 'lucide-react';

interface FrequencyControlProps {
  currentPreset?: TargetPreset;
  onSelectPreset?: (preset: TargetPreset) => void;
  frequency?: number;
  frequencyUnit?: FrequencyUnit;
  onChangeFrequency?: (freq: number, unit: FrequencyUnit) => void;
  waveform?: WaveformType;
  onChangeWaveform?: (wave: WaveformType) => void;
  feRatio?: number;
  isAudioActive?: boolean;
  onToggleAudio?: () => void;
  volume?: number;
  onChangeVolume?: (vol: number) => void;
  customPresets?: TargetPreset[];
  basePresets?: TargetPreset[];
  globalUnitSystem?: FrequencyUnit | 'mixed';
  onChangeGlobalUnitSystem?: (unit: FrequencyUnit, mode: 'convert' | 'assign') => void;
  onExecuteFrequencyCommand?: (commandText: string) => { summary: string; changedCount: number };
  onResetPresetsToFactory?: () => void;
  isSoymetalActive?: boolean;
  onToggleSoymetal?: () => void;
  isLandsatIndexActive?: boolean;
  onToggleLandsatIndex?: () => void;
  isSentinelIndexActive?: boolean;
  onToggleSentinelIndex?: () => void;
  selectedConstellation?: SatelliteConstellation;
  onSelectConstellation?: (c: SatelliteConstellation) => void;
}

export const FrequencyControl: React.FC<FrequencyControlProps> = ({
  currentPreset = TARGET_PRESETS[0],
  onSelectPreset,
  frequency: externalFreq,
  frequencyUnit: externalUnit = 'kHz',
  onChangeFrequency,
  waveform: externalWave = 'sine',
  onChangeWaveform,
  feRatio = 4,
  isAudioActive = false,
  onToggleAudio,
  volume = 0.2,
  onChangeVolume,
  customPresets = [],
  basePresets: externalBasePresets,
  globalUnitSystem = 'mixed',
  onChangeGlobalUnitSystem,
  onExecuteFrequencyCommand,
  onResetPresetsToFactory,
  isSoymetalActive = false,
  onToggleSoymetal,
  isLandsatIndexActive = false,
  onToggleLandsatIndex,
  isSentinelIndexActive = false,
  onToggleSentinelIndex,
  selectedConstellation = 'sentinel',
  onSelectConstellation,
}) => {
  // Local fallback if basePresets prop isn't provided
  const [localBasePresets, setLocalBasePresets] = useState<TargetPreset[]>(TARGET_PRESETS);
  const effectiveBasePresets = externalBasePresets ?? localBasePresets;

  // Local state management for self-contained or synchronized frequency control
  const [selectedFreq, setSelectedFreq] = useState<number>(externalFreq ?? currentPreset.frequency);
  const [selectedUnit, setSelectedUnit] = useState<FrequencyUnit>(externalUnit);
  const [selectedWave, setSelectedWave] = useState<WaveformType>(externalWave);
  const [activeTargetId, setActiveTargetId] = useState<string>(currentPreset.id);
  const [freqMeterMode, setFreqMeterMode] = useState<'auto' | 'manual'>('auto');
  const [openCopyModal, setOpenCopyModal] = useState<'single' | 'custom_list' | null>(null);
  const [modalCopied, setModalCopied] = useState<boolean>(false);

  // Global Frequency Unit Switcher & Batch Command State
  const [unitSwitchMode, setUnitSwitchMode] = useState<'convert' | 'assign'>('convert');
  const [commandInput, setCommandInput] = useState<string>(
    'Altın = 6.250 kHz, Gümüş = 9.100 kHz, Küp Altın = 5.550 kHz'
  );
  const [commandStatus, setCommandStatus] = useState<string | null>(null);

  // Sync with external props if they change
  useEffect(() => {
    if (externalFreq !== undefined) {
      setSelectedFreq(externalFreq);
    }
  }, [externalFreq]);

  useEffect(() => {
    if (externalUnit) {
      setSelectedUnit(externalUnit);
    }
  }, [externalUnit]);

  useEffect(() => {
    setActiveTargetId(currentPreset.id);
  }, [currentPreset.id]);

  // Base Frequency range limits per unit (dynamically widened when values are converted across units)
  const rangeConfig: Record<FrequencyUnit, { min: number; max: number; step: number; description: string }> = {
    Hz: { min: 10, max: 35000, step: 1, description: 'Hz Sistem: ELF / VLF & Dönüştürülmüş Tüm Bantlar' },
    kHz: { min: 0.05, max: 50.0, step: 0.05, description: 'Altın, Gümüş, Maden, Heykel & Lahit Bandı' },
    MHz: { min: 0.001, max: 200.0, step: 0.001, description: 'MHz Yüksek Hızlı RF & Jeoradar Tarama' },
    GHz: { min: 0.0001, max: 10.0, step: 0.001, description: 'Mikrodalga Dielektrik Katman Analizi' },
  };

  const baseRange = rangeConfig[selectedUnit];
  const dynamicMin =
    selectedFreq > 0 && selectedFreq < baseRange.min
      ? Math.max(0.000001, selectedFreq * 0.1)
      : baseRange.min;
  const dynamicMax =
    selectedFreq > baseRange.max ? Math.ceil(selectedFreq * 1.5) : baseRange.max;
  const dynamicStep =
    dynamicMax <= 0.1
      ? 0.0001
      : dynamicMax <= 10
      ? 0.001
      : dynamicMax <= 100
      ? 0.05
      : dynamicMax <= 5000
      ? 1
      : Math.max(10, Math.round(dynamicMax / 500));

  const currentRange = {
    min: dynamicMin,
    max: dynamicMax,
    step: dynamicStep,
    description: baseRange.description,
  };

  // Helper to convert to kHz for Web Audio API audio synthesis
  const toKhz = (val: number, unit: FrequencyUnit): number => {
    if (unit === 'Hz') return val / 1000;
    if (unit === 'MHz') return val * 1000;
    if (unit === 'GHz') return val * 1000000;
    return val;
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setSelectedFreq(val);
    onChangeFrequency?.(val, selectedUnit);
    if (isAudioActive) {
      audioSynth.updateFrequency(toKhz(val, selectedUnit));
    }
  };

  const handleUnitChange = (unit: FrequencyUnit) => {
    const converted = convertFrequencyValue(selectedFreq, selectedUnit, unit);
    setSelectedUnit(unit);
    setSelectedFreq(converted);
    onChangeFrequency?.(converted, unit);
    if (isAudioActive) {
      audioSynth.updateFrequency(toKhz(converted, unit));
    }
  };

  const handleGlobalUnitApply = (unit: FrequencyUnit) => {
    if (onChangeGlobalUnitSystem) {
      onChangeGlobalUnitSystem(unit, unitSwitchMode);
    } else {
      setLocalBasePresets((prev) => convertAllPresetsUnit(prev, unit, unitSwitchMode));
      handleUnitChange(unit);
    }
    setCommandStatus(
      `Tüm frekans sistemi ${unit} birimine ${
        unitSwitchMode === 'convert' ? 'fiziksel dönüştürülerek' : 'doğrudan atanarak'
      } güncellendi.`
    );
    audioSynth.playDit(1320, 0.055, 2, 0.035, 'sine');
  };

  const handleRunWrittenCommand = (rawCmd?: string) => {
    const cmd = (rawCmd ?? commandInput).trim();
    if (!cmd) return;
    if (onExecuteFrequencyCommand) {
      const res = onExecuteFrequencyCommand(cmd);
      setCommandStatus(res.summary);
    } else {
      const res = applyWrittenFrequencyCommand(cmd, effectiveBasePresets);
      setLocalBasePresets(res.updatedPresets);
      if (res.primaryPreset) {
        handleSelectFullPreset(res.primaryPreset);
      }
      setCommandStatus(res.summary);
    }
    audioSynth.playSuccessChime();
  };

  const handleResetAllFrequencies = () => {
    if (onResetPresetsToFactory) {
      onResetPresetsToFactory();
    } else {
      setLocalBasePresets(TARGET_PRESETS);
      handleSelectFullPreset(TARGET_PRESETS[0]);
    }
    setCommandStatus('Tüm frekanslar fabrika varsayılan değerlerine sıfırlandı.');
    audioSynth.playDit(980, 0.05, 1, 0, 'sine');
  };

  const handleStepAdjust = (delta: number) => {
    const nextVal = Math.max(
      currentRange.min,
      Math.min(currentRange.max, Math.round((selectedFreq + delta) * 1000000) / 1000000)
    );
    setSelectedFreq(nextVal);
    onChangeFrequency?.(nextVal, selectedUnit);
    if (isAudioActive) {
      audioSynth.updateFrequency(toKhz(nextVal, selectedUnit));
    }
  };

  // Full Categorized Preset Filter and Search
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Combined presets (custom created first + managed base presets)
  const allPresets = React.useMemo(
    () => [...customPresets, ...effectiveBasePresets],
    [customPresets, effectiveBasePresets]
  );

  // Categories list
  const categories = [
    { id: 'all', name: `TÜMÜ (${allPresets.length} FREKANS)` },
    { id: 'custom_created', name: `★ OLUŞTURDUĞUM (${customPresets.length})` },
    { id: 'soymetal', name: '✨ SOYMETAL (ASİL METALLER)' },
    { id: 'altin', name: 'ALTIN & SİKKE' },
    { id: 'gumus', name: 'GÜMÜŞ & KÜLÇE' },
    { id: 'kup_defineler', name: 'KÜP ALTIN, KAYA & SAKLAMA' },
    { id: 'mucevher', name: 'ZÜMRÜT & MÜCEVHER' },
    { id: 'lahit_mezar', name: 'LAHİTLER & MEZARLAR' },
    { id: 'kuyu_yapilar', name: 'KUYULAR, KUYU TÜNELLERİ & SARNIÇLAR' },
    { id: 'bosluk_oda_tunel', name: 'BOŞLUK ODA, TÜMÜLÜS & HÖYÜK' },
    { id: 'su_hidroloji', name: 'SU ÇEŞİTLERİ (1000m)' },
    { id: 'oda_ici', name: 'ODA İÇİNDE KÜP & DEFİNELER' },
    { id: 'heykel', name: 'HEYKELLER & BÜSTLER' },
    { id: 'sarap_mahzen', name: 'ŞARAP & MAHZEN AMFORALARI' },
    { id: 'derinlik_olcum', name: 'DERİNLİK ÖLÇÜMÜ (1m - 1000m)' },
    { id: 'tuzak_gaz', name: 'TUZAKLAR & CIVA & GAZ' },
    { id: 'tarihi_donem', name: 'KİTABELER, KALE, KİLİSE & DEĞİRMEN' },
    { id: 'zemin_katman', name: 'HORASAN & ZEMİN' },
    { id: 'diger_metaller', name: 'DİĞER METALLER' },
  ];

  // Filtered presets (respects Soymetal global filter when active)
  const filteredPresets = allPresets.filter((p) => {
    const matchesCat =
      selectedCategory === 'all'
        ? true
        : selectedCategory === 'custom_created'
        ? customPresets.some((cp) => cp.id === p.id)
        : p.category === selectedCategory;
    const matchesSoymetal =
      !isSoymetalActive ||
      p.category === 'soymetal' ||
      p.feIndex <= 10;
    const matchesSearch = 
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.displayFrequency.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSoymetal && matchesSearch;
  });

  const handleSelectFullPreset = (p: TargetPreset) => {
    setActiveTargetId(p.id);
    setSelectedFreq(p.frequency);
    setSelectedUnit(p.frequencyUnit);
    onChangeFrequency?.(p.frequency, p.frequencyUnit);
    onSelectPreset?.(p);
    if (p.signalWave) {
      setSelectedWave(p.signalWave);
      onChangeWaveform?.(p.signalWave);
    }
    if (isAudioActive) {
      audioSynth.startTone(toKhz(p.frequency, p.frequencyUnit), p.signalWave === 'pulse' ? 'square' : p.signalWave);
    }
    audioSynth.playTargetLock();
  };

  const getCategoryColor = (cat: string) => {
    switch (cat) {
      case 'soymetal':
        return 'border-yellow-400/80 bg-yellow-950/50 text-yellow-200 hover:bg-yellow-900/60';
      case 'altin':
        return 'border-yellow-500/60 bg-yellow-950/30 text-yellow-300 hover:bg-yellow-900/40';
      case 'gumus':
        return 'border-slate-400/60 bg-slate-900/40 text-slate-200 hover:bg-slate-800/50';
      case 'kup_defineler':
        return 'border-amber-600/60 bg-amber-950/30 text-amber-300 hover:bg-amber-900/40';
      case 'mucevher':
        return 'border-emerald-500/60 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-900/40';
      case 'lahit_mezar':
        return 'border-purple-500/60 bg-purple-950/30 text-purple-300 hover:bg-purple-900/40';
      case 'kuyu_yapilar':
        return 'border-indigo-500/60 bg-indigo-950/30 text-indigo-300 hover:bg-indigo-900/40';
      case 'bosluk_oda_tunel':
        return 'border-cyan-500/60 bg-cyan-950/30 text-cyan-300 hover:bg-cyan-900/40';
      case 'derinlik_olcum':
        return 'border-sky-400/60 bg-sky-950/40 text-sky-200 hover:bg-sky-900/50';
      case 'su_hidroloji':
        return 'border-blue-500/60 bg-blue-950/30 text-blue-300 hover:bg-blue-900/40';
      case 'tuzak_gaz':
        return 'border-red-500/60 bg-red-950/30 text-red-300 hover:bg-red-900/40';
      case 'oda_ici':
        return 'border-teal-500/60 bg-teal-950/40 text-teal-300 hover:bg-teal-900/50';
      case 'heykel':
        return 'border-amber-400/60 bg-amber-950/40 text-amber-200 hover:bg-amber-900/50';
      case 'sarap_mahzen':
        return 'border-red-600/60 bg-red-950/40 text-rose-300 hover:bg-red-900/50';
      case 'tarihi_donem':
        return 'border-rose-500/60 bg-rose-950/30 text-rose-300 hover:bg-rose-900/40';
      case 'zemin_katman':
        return 'border-stone-500/60 bg-stone-900/40 text-stone-300 hover:bg-stone-800/40';
      default:
        return 'border-slate-700 bg-slate-900/40 text-slate-300 hover:bg-slate-800/40';
    }
  };

  return (
    <div className="instrument-panel rounded-xl p-4 sm:p-5 flex flex-col gap-4 text-slate-200 shadow-2xl">
      {/* Module Title & Audio Output Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-emerald-950/70 border border-emerald-500/40 rounded-lg text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.2)]">
            <Radio size={18} className="animate-pulse" />
          </div>
          <div>
            <h2 className="text-sm font-tech font-bold uppercase tracking-wider text-slate-100 flex items-center gap-2">
              <span>FREKANS KONTROL MODÜLÜ (FREQUENCY CONTROL)</span>
              <span className="text-[10px] text-emerald-400 font-mono-code bg-emerald-950/60 border border-emerald-800 px-1.5 py-0.5 rounded">
                DDS SYNTHESIZER
              </span>
            </h2>
            <p className="text-[11px] text-slate-400 font-mono-code">
              Hz / kHz / MHz hassas kaydırıcı & rezonans materyal hafıza bankası
            </p>
          </div>
        </div>

        {/* Audio Output Tone Generator */}
        <div className="flex items-center gap-2 bg-slate-900/90 border border-slate-800 px-3 py-1.5 rounded-lg">
          <button
            onClick={onToggleAudio}
            className={`flex items-center gap-1.5 text-xs font-tech font-bold px-2.5 py-1 rounded transition-colors ${
              isAudioActive
                ? 'bg-emerald-500 text-slate-950 shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                : 'bg-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {isAudioActive ? <Volume2 size={14} /> : <VolumeX size={14} />}
            <span>{isAudioActive ? 'RF TON AKTİF' : 'SESİ AÇ'}</span>
          </button>

          {onChangeVolume && (
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={(e) => onChangeVolume(parseFloat(e.target.value))}
              className="w-16 accent-emerald-500 h-1 bg-slate-800 rounded cursor-pointer"
              title="Ses Seviyesi"
            />
          )}
        </div>
      </div>

      {/* SİSTEM FREKANS BİRİMİ (Hz / kHz / MHz) & YAZARAK TOPLU FREKANS DEĞİŞTİRME KOMUTU */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#040a14] via-[#06121b] to-[#08101c] border border-cyan-500/40 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
          <div className="flex items-center gap-2">
            <Terminal size={15} className="text-cyan-400 shrink-0" />
            <div>
              <span className="text-xs font-tech font-bold uppercase text-cyan-300 block">
                TÜM SİSTEM BİRİMİ (Hz / kHz / MHz) &amp; YAZARAK TOPLU FREKANS DEĞİŞTİRME KOMUTU
              </span>
              <span className="text-[10px] font-mono-code text-slate-400">
                Aktif Birim Sistemi: <b className="text-emerald-300">{globalUnitSystem === 'mixed' ? 'KARMA (Hz/kHz/MHz)' : `TÜMÜ ${globalUnitSystem}`}</b> · Sistemdeki tüm {allPresets.length} frekansı tek tuşla çevirin veya yazarak değiştirin
              </span>
            </div>
          </div>

          {/* Convert vs Assign Mode + Global Hz / kHz / MHz Switch Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-[10px] font-mono-code">
              <button
                type="button"
                onClick={() => setUnitSwitchMode('convert')}
                className={`px-2 py-1 rounded font-bold transition ${
                  unitSwitchMode === 'convert'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Örneğin 5.145 kHz -> 5145 Hz veya 0.005145 MHz yapar"
              >
                Fiziksel Dönüştür
              </button>
              <button
                type="button"
                onClick={() => setUnitSwitchMode('assign')}
                className={`px-2 py-1 rounded font-bold transition ${
                  unitSwitchMode === 'assign'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Sayıyı koruyarak tüm birimleri doğrudan değiştirir"
              >
                Birimi Ata
              </button>
            </div>

            {(['Hz', 'kHz', 'MHz'] as FrequencyUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => handleGlobalUnitApply(u)}
                className={`px-3 py-1 rounded-lg font-tech font-bold text-xs border transition ${
                  globalUnitSystem === u
                    ? 'bg-cyan-400 border-cyan-200 text-slate-950 shadow-[0_0_12px_rgba(34,211,238,0.45)]'
                    : 'bg-slate-950 border-cyan-500/40 text-cyan-200 hover:bg-cyan-500 hover:text-slate-950'
                }`}
              >
                TÜMÜ {u}
              </button>
            ))}
          </div>
        </div>

        {/* Batch Command Input Box ("tüm frekansları yazdığım gibi değiştir") */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleRunWrittenCommand();
                }
              }}
              placeholder="Komut yaz: hepsini MHz yap | Altın = 6.250 kHz, Gümüş = 9.100 kHz | 5.145 kHz, 7.350 kHz | +500 Hz"
              className="flex-1 min-w-[240px] px-3 py-2 rounded-lg bg-[#02050a] border border-cyan-500/40 text-emerald-200 font-mono-code text-xs focus:outline-none focus:border-emerald-400"
            />
            <button
              type="button"
              onClick={() => handleRunWrittenCommand()}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-400 hover:brightness-110 text-slate-950 font-tech font-bold text-xs uppercase tracking-wider shadow-[0_0_14px_rgba(16,185,129,0.4)] transition"
            >
              KOMUTU UYGULA &amp; DEĞİŞTİR
            </button>
            <button
              type="button"
              onClick={handleResetAllFrequencies}
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-tech font-bold text-xs flex items-center gap-1 transition"
              title="Tüm frekansları fabrika ayarlarına döndür"
            >
              <RefreshCw size={13} />
              <span>SIFIRLA</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono-code">
            <span className="text-slate-500 font-bold">HIZLI KOMUTLAR:</span>
            {[
              { label: 'Hepsini Hz Yap', cmd: 'hepsini Hz yap' },
              { label: 'Hepsini kHz Yap', cmd: 'hepsini kHz yap' },
              { label: 'Hepsini MHz Yap', cmd: 'hepsini MHz yap' },
              { label: 'Altın=6.25 kHz, Gümüş=9.1 kHz', cmd: 'Altın = 6.250 kHz, Gümüş = 9.100 kHz' },
              { label: 'Hepsi 5.145 kHz', cmd: 'hepsi 5.145 kHz' },
              { label: '+500 Hz Kaydır', cmd: '+500 Hz' },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  setCommandInput(chip.cmd);
                  handleRunWrittenCommand(chip.cmd);
                }}
                className="px-2 py-0.5 rounded bg-slate-950 hover:bg-cyan-500/20 border border-slate-800 hover:border-cyan-400 text-slate-300 hover:text-cyan-200 transition"
              >
                {chip.label}
              </button>
            ))}
          </div>

          {commandStatus && (
            <div className="px-3 py-1.5 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-[11px] font-mono-code">
              ✓ {commandStatus}
            </div>
          )}
        </div>
      </div>

      {/* Frekansmetre Otomatik / Manuel Seçme & 1m-100m Derinlik Algılama Barı */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 rounded-xl bg-[#03060d] border border-slate-800 text-xs font-mono-code">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400 font-tech font-bold uppercase">FREKANSMETRE MODU:</span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setFreqMeterMode('auto')}
              className={`px-3 py-1 rounded font-bold transition ${
                freqMeterMode === 'auto'
                  ? 'bg-emerald-500 text-slate-950 shadow-[0_0_10px_rgba(16,185,129,0.35)]'
                  : 'bg-slate-900 text-slate-400 border border-slate-800'
              }`}
            >
              OTOMATİK KİLİT
            </button>
            <button
              onClick={() => setFreqMeterMode('manual')}
              className={`px-3 py-1 rounded font-bold transition ${
                freqMeterMode === 'manual'
                  ? 'bg-cyan-500 text-slate-950 shadow-[0_0_10px_rgba(6,182,212,0.35)]'
                  : 'bg-slate-900 text-slate-400 border border-slate-800'
              }`}
            >
              MANUEL HASSAS
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
          <span className="text-amber-400 font-bold uppercase">DERİNLİK (1m - 100m cm):</span>
          <span className="text-emerald-300 font-bold">
            {(() => {
              const depthM =
                freqMeterMode === 'auto' && currentPreset.depthMeters
                  ? Math.min(100, Math.max(0.5, currentPreset.depthMeters))
                  : Math.min(100, Math.max(1, (selectedFreq % 98) + 1.5));
              return `${depthM.toFixed(2)} Metre (${Math.round(depthM * 100)} cm)`;
            })()}
          </span>
        </div>
      </div>

      {/* Main OLED Digital Frequency Display & Sliders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: High-Contrast OLED Digital Counter */}
        <div className="lg:col-span-5 bg-[#02050a] rounded-xl border border-emerald-500/40 p-4 flex flex-col justify-between shadow-inner relative overflow-hidden">
          <div className="flex items-center justify-between text-xs font-mono-code text-slate-400 z-10">
            <span className="text-emerald-400 uppercase tracking-widest text-[10px]">
              REZONANS FREKANSI
            </span>
            {/* Unit Buttons */}
            <div className="flex items-center gap-1">
              {(['Hz', 'kHz', 'MHz', 'GHz'] as FrequencyUnit[]).map((unit) => (
                <button
                  key={unit}
                  onClick={() => handleUnitChange(unit)}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono-code transition-colors ${
                    selectedUnit === unit
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                  }`}
                >
                  {unit}
                </button>
              ))}
            </div>
          </div>

          {/* Large Digital Frequency Readout */}
          <div className="my-3 z-10 min-w-0">
            <div className="font-mono-code font-bold text-2xl sm:text-3xl md:text-4xl text-emerald-400 tracking-wide flex flex-wrap items-baseline gap-x-2 gap-y-1 break-all drop-shadow-[0_0_15px_rgba(16,185,129,0.4)]">
              <span>{selectedFreq.toLocaleString('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 6 })}</span>
              <span className="text-lg sm:text-xl text-emerald-500/80 font-tech">{selectedUnit}</span>
            </div>
            <div className="text-xs text-slate-400 font-mono-code mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="text-slate-500">SEÇİLİ HEDEF:</span>
              <span className="text-amber-400 font-bold break-words whitespace-normal">
                {allPresets.find((p) => p.id === activeTargetId)?.name || currentPreset.name}
              </span>
            </div>
          </div>

          {/* Fe (Demir / Ferrous Index) Discriminator Bar */}
          <div className="z-10 pt-2 border-t border-slate-900">
            <div className="flex justify-between items-center text-[10px] font-mono-code mb-1">
              <span className="text-emerald-400">KIYMETLİ METAL (NON-FE)</span>
              <span className="text-slate-400">Fe İndeksi: %{feRatio}</span>
              <span className="text-red-400">DEMİR (FE)</span>
            </div>
            <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden flex border border-slate-800">
              <div 
                className="bg-gradient-to-r from-emerald-500 via-amber-400 to-red-500 h-full transition-all duration-300"
                style={{ width: `${Math.max(5, feRatio)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right: Frequency Range Slider & Fine Step Controls */}
        <div className="lg:col-span-7 bg-[#05080e] rounded-xl border border-slate-800 p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-mono-code mb-1.5">
              <span className="text-slate-300 font-tech font-bold flex items-center gap-1.5">
                <Sliders size={14} className="text-emerald-400" />
                <span>HASSAS FREKANS KAYDIRICI (RANGE SLIDER)</span>
              </span>
              <span className="text-[11px] text-slate-500">
                {currentRange.min} - {currentRange.max} {selectedUnit}
              </span>
            </div>

            {/* Range Slider Control */}
            <div className="relative py-2">
              <input
                type="range"
                min={currentRange.min}
                max={currentRange.max}
                step={currentRange.step}
                value={selectedFreq}
                onChange={handleSliderChange}
                className="w-full h-3 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-emerald-400 border border-slate-800"
              />
              <div className="flex justify-between text-[10px] font-mono-code text-slate-500 mt-1">
                <span>{currentRange.min} {selectedUnit}</span>
                <span className="text-emerald-400/80">{currentRange.description}</span>
                <span>{currentRange.max} {selectedUnit}</span>
              </div>
            </div>
          </div>

          {/* Fine Tuning Step Buttons */}
          <div className="pt-3 border-t border-slate-800/80">
            <span className="text-[10px] font-mono-code text-slate-400 block mb-1.5 uppercase">
              Hassas Ayar Adımları (Fine Adjust Steps):
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => handleStepAdjust(-1.0)}
                className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded text-xs font-mono-code text-slate-300"
              >
                -1.0
              </button>
              <button
                onClick={() => handleStepAdjust(-0.1)}
                className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded text-xs font-mono-code text-slate-300"
              >
                -0.1
              </button>
              <button
                onClick={() => handleStepAdjust(-0.01)}
                className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded text-xs font-mono-code text-slate-300"
              >
                -0.01
              </button>
              <button
                onClick={() => handleStepAdjust(0.01)}
                className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded text-xs font-mono-code text-emerald-400"
              >
                +0.01
              </button>
              <button
                onClick={() => handleStepAdjust(0.1)}
                className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded text-xs font-mono-code text-emerald-400"
              >
                +0.1
              </button>
              <button
                onClick={() => handleStepAdjust(1.0)}
                className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded text-xs font-mono-code text-emerald-400"
              >
                +1.0
              </button>

              <div className="ml-auto flex items-center gap-1 text-[11px] font-mono-code bg-slate-950 px-2.5 py-1 rounded border border-slate-800">
                <span className="text-slate-500">Maks Derinlik:</span>
                <span className="text-amber-400 font-bold">{currentPreset.depthRange}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Master Frequency Database: Category Tabs, Search and 70+ Presets */}
      <div className="space-y-3 pt-2 border-t border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="p-1 bg-amber-500/20 text-amber-400 rounded text-xs">
              <Sparkles size={14} />
            </span>
            <span className="text-xs font-tech font-bold text-slate-200 uppercase tracking-wider">
              TÜM FREKANSLAR HAFIZA BANKASI ({filteredPresets.length} / {allPresets.length} YÜKLÜ)
            </span>
            {onToggleSoymetal && (
              <button
                onClick={onToggleSoymetal}
                className={`px-2 py-0.5 rounded text-[10px] font-mono-code font-bold border transition-all ${
                  isSoymetalActive
                    ? 'bg-yellow-500 border-yellow-300 text-slate-950'
                    : 'bg-yellow-950/50 border-yellow-600/50 text-yellow-300 hover:bg-yellow-900/60'
                }`}
              >
                {isSoymetalActive ? '✨ SOYMETAL FİLTRESİ AKTİF (%0 Fe)' : 'Soymetal Filtresini Uygula'}
              </button>
            )}
            {onSelectConstellation && (
              <div className="flex flex-wrap items-center gap-1 bg-slate-950 p-1 rounded border border-slate-800 text-[11px] font-mono-code">
                <span className="text-slate-400 px-1.5 uppercase font-bold">UYDU SEÇ:</span>
                {([
                  { id: 'sentinel', label: 'Sentinel-2/1' },
                  { id: 'landsat', label: 'Landsat-8/9' },
                  { id: 'gnss_hybrid', label: 'Tüm Uydular (63)' },
                ] as const).map((sat) => (
                  <button
                    key={sat.id}
                    onClick={() => onSelectConstellation(sat.id)}
                    className={`px-2 py-0.5 rounded font-bold transition-all ${
                      selectedConstellation === sat.id
                        ? sat.id === 'sentinel'
                          ? 'bg-cyan-400 text-slate-950 shadow-[0_0_8px_rgba(34,211,238,0.45)]'
                          : sat.id === 'landsat'
                          ? 'bg-amber-400 text-slate-950 shadow-[0_0_8px_rgba(251,191,36,0.4)]'
                          : 'bg-emerald-400 text-slate-950'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sat.label}
                  </button>
                ))}
              </div>
            )}
            {onToggleSentinelIndex && (
              <button
                onClick={onToggleSentinelIndex}
                className={`px-2 py-0.5 rounded text-[10px] font-mono-code font-bold border transition-all ${
                  isSentinelIndexActive && selectedConstellation === 'sentinel'
                    ? 'bg-cyan-400 border-cyan-300 text-slate-950 shadow-[0_0_10px_rgba(34,211,238,0.45)]'
                    : 'bg-cyan-950/60 border-cyan-600/50 text-cyan-300 hover:bg-cyan-900/60'
                }`}
              >
                {isSentinelIndexActive && selectedConstellation === 'sentinel'
                  ? '🛰️ SENTINEL UYDU SİSTEMİ UYGULANDI'
                  : '🛰️ Sentinel Satellite Uygula & Çalıştır'}
              </button>
            )}
            {onToggleLandsatIndex && (
              <button
                onClick={onToggleLandsatIndex}
                className={`px-2 py-0.5 rounded text-[10px] font-mono-code font-bold border transition-all ${
                  isLandsatIndexActive && selectedConstellation === 'landsat'
                    ? 'bg-amber-400 border-amber-300 text-slate-950 shadow-[0_0_10px_rgba(251,191,36,0.4)]'
                    : 'bg-slate-900/80 border-amber-600/50 text-amber-300 hover:bg-amber-950/50'
                }`}
              >
                {isLandsatIndexActive && selectedConstellation === 'landsat'
                  ? '🛰️ LANDSAT TÜM FREKANSLAR ENDEKSLİ'
                  : '🛰️ Landsat Tüm Frekansları Endeksle & Çalıştır'}
              </button>
            )}
            <button
              onClick={() => {
                setModalCopied(false);
                setOpenCopyModal('single');
              }}
              className="px-2 py-0.5 rounded text-[10px] font-mono-code font-bold border border-cyan-500/50 bg-cyan-950/60 text-cyan-200 hover:bg-cyan-500 hover:text-slate-950 flex items-center gap-1 transition-all"
              title="Aktif frekansı aç ve kopyala"
            >
              <Copy size={11} />
              <span>Frekansı Aç &amp; Kopyala</span>
            </button>

            {customPresets.length > 0 && (
              <button
                onClick={() => {
                  setModalCopied(false);
                  setOpenCopyModal('custom_list');
                }}
                className="px-2 py-0.5 rounded text-[10px] font-mono-code font-bold border border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500 hover:text-slate-950 flex items-center gap-1 transition-all"
                title="Oluşturduğunuz tüm frekansları açıp kopyalayın"
              >
                <Eye size={11} />
                <span>Oluşturduğum ({customPresets.length}) Aç &amp; Kopyala</span>
              </button>
            )}
          </div>

          {/* Search Box */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <input
              type="text"
              placeholder="Frekans ara (örn: İstavroz, Kilise, Soymetal, Küp)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3 py-1 bg-slate-950 border border-slate-800 rounded text-xs font-mono-code text-slate-200 placeholder-slate-600 focus:outline-none focus:border-emerald-500 w-full sm:w-72"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="text-xs text-slate-400 hover:text-slate-200 font-mono-code px-1"
              >
                Temizle
              </button>
            )}
          </div>
        </div>

        {/* Category Horizontal Filter Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] font-mono-code">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-2.5 py-1 rounded whitespace-nowrap transition-colors border ${
                selectedCategory === cat.id
                  ? 'bg-emerald-500 border-emerald-400 text-slate-950 font-bold shadow-[0_0_10px_rgba(16,185,129,0.3)]'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Presets Grid - Full Legible Cards Fitted Cleanly on Screen */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 max-h-[460px] overflow-y-auto pr-1">
          {filteredPresets.map((preset) => {
            const isSelected = activeTargetId === preset.id || currentPreset.id === preset.id;
            const categoryStyle = getCategoryColor(preset.category);
            const showSatMeta = isSentinelIndexActive || isLandsatIndexActive;
            const satInfo = showSatMeta ? indexPresetForSatellite(preset, selectedConstellation) : null;

            return (
              <button
                key={preset.id}
                onClick={() => handleSelectFullPreset(preset)}
                className={`p-3 rounded-xl border text-left transition-all duration-200 flex flex-col justify-between gap-1.5 min-h-[6rem] group relative ${
                  isSelected
                    ? 'border-emerald-400 bg-emerald-950/40 text-emerald-100 ring-2 ring-emerald-400/50'
                    : categoryStyle
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <span className="text-[10px] font-mono-code font-bold uppercase opacity-85 break-words leading-tight">
                    {preset.category.replace(/_/g, ' ')}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {preset.trapWarning && (
                      <span className="text-[10px] text-red-400 font-bold">⚠️ TUZAK</span>
                    )}
                    {isSelected && (
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-ping" />
                    )}
                  </div>
                </div>

                <div className="space-y-1 min-w-0">
                  <span className="block text-xs sm:text-[13px] font-tech font-bold break-words whitespace-normal leading-snug group-hover:text-white">
                    {preset.name}
                  </span>
                  {satInfo && (
                    <span className="block text-[10px] font-mono-code text-cyan-300 break-words leading-tight">
                      {selectedConstellation === 'sentinel'
                        ? `${satInfo.sentinelBandCode.split('+')[0].trim()} · ${satInfo.sarBackscatterDb}dB`
                        : `${satInfo.landsatBandCode.split('+')[0].trim()} · %${satInfo.netPurityPercent} Net`}
                    </span>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-mono-code pt-1 border-t border-slate-800/60">
                    <span className="text-emerald-300 font-bold break-words">{preset.displayFrequency}</span>
                    <span className="text-slate-300 text-[11px] font-semibold">{preset.depthRange}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Open & Copy Modal inside Frequency Control */}
      {openCopyModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="instrument-panel rounded-xl max-w-xl w-full border border-cyan-500/60 p-5 shadow-[0_0_35px_rgba(6,182,212,0.25)] flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="text-sm font-tech font-bold uppercase text-cyan-300 flex items-center gap-2">
                <Copy size={16} />
                <span>
                  {openCopyModal === 'custom_list'
                    ? `OLUŞTURDUĞUM FREKANSLAR (${customPresets.length}) — AÇ & KOPYALA`
                    : `${currentPreset.name} — AÇ & KOPYALA`}
                </span>
              </h3>
              <button
                onClick={() => setOpenCopyModal(null)}
                className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X size={16} />
              </button>
            </div>

            {(() => {
              const textToCopy =
                openCopyModal === 'custom_list'
                  ? formatPresetListCopyText(customPresets, 'OLUŞTURDUĞUM FREKANSLAR')
                  : formatSinglePresetCopyText({
                      ...currentPreset,
                      frequency: selectedFreq,
                      frequencyUnit: selectedUnit,
                      signalWave: selectedWave,
                    });
              return (
                <>
                  <textarea
                    readOnly
                    value={textToCopy}
                    onFocus={(e) => e.currentTarget.select()}
                    rows={9}
                    className="w-full p-3 rounded-lg bg-[#02050b] border border-slate-700 text-xs font-mono-code text-emerald-200 select-all focus:outline-none focus:border-cyan-400"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => setOpenCopyModal(null)}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 text-xs font-tech font-bold"
                    >
                      KAPAT
                    </button>
                    <button
                      onClick={async () => {
                        const ok = await copyTextToClipboard(textToCopy);
                        if (ok) {
                          setModalCopied(true);
                          audioSynth.playSuccessChime();
                          setTimeout(() => setModalCopied(false), 2200);
                        }
                      }}
                      className={`px-4 py-1.5 rounded-lg text-xs font-tech font-bold flex items-center gap-1.5 transition ${
                        modalCopied
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                      }`}
                    >
                      {modalCopied ? <Check size={14} /> : <Copy size={14} />}
                      <span>{modalCopied ? 'PANOYA KOPYALANDI' : 'PANOYA KOPYALA'}</span>
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
