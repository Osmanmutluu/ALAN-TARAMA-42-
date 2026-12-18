import React, { useState } from 'react';
import { TargetPreset, FrequencyUnit, WaveformType, TargetCategory } from '../types/detector';
import { voiceAnnouncer } from '../services/voiceAnnouncer';
import { audioSynth } from '../services/audioSynthesizer';
import { 
  Sparkles, 
  X, 
  Activity, 
  Layers, 
  Ruler, 
  CheckCircle2, 
  Radio
} from 'lucide-react';

interface CreateFrequencyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreatePreset: (preset: TargetPreset) => void;
}

export const CreateFrequencyModal: React.FC<CreateFrequencyModalProps> = ({
  isOpen,
  onClose,
  onCreatePreset,
}) => {
  const [name, setName] = useState<string>('Özel Hedef Frekansı');
  const [frequency, setFrequency] = useState<string>('5.240');
  const [unit, setUnit] = useState<FrequencyUnit>('kHz');
  const [wave, setWave] = useState<WaveformType>('sine');
  const [category, setCategory] = useState<TargetCategory>('altin');
  const [depth, setDepth] = useState<string>('6.5');
  const [feIndex, setFeIndex] = useState<number>(3);
  const [notes, setNotes] = useState<string>('Kullanıcı tarafından oluşturulan özel rezonans dalgası.');

  if (!isOpen) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedFreq = parseFloat(frequency) || 5.000;
    const parsedDepth = parseFloat(depth) || 5.0;

    const newPreset: TargetPreset = {
      id: `custom_${Date.now()}`,
      name: name.trim() || `Özel ${parsedFreq} ${unit}`,
      category,
      frequency: parsedFreq,
      frequencyUnit: unit,
      displayFrequency: `${parsedFreq.toFixed(3)} ${unit} (Özel)`,
      depthRange: `0 - ${(parsedDepth * 1.5).toFixed(0)} Metre`,
      feIndex,
      signalWave: wave,
      description: notes,
      depthMeters: parsedDepth,
      conductivityRating: 'Özel Kalibrasyon'
    };

    onCreatePreset(newPreset);
    voiceAnnouncer.announceCustomCreated(newPreset.name, newPreset.displayFrequency);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="instrument-panel rounded-xl max-w-lg w-full border border-emerald-500/50 p-5 shadow-[0_0_40px_rgba(16,185,129,0.25)] relative text-slate-200 animate-in fade-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-950/80 border border-emerald-500/50 rounded-lg text-emerald-400">
              <Sparkles size={20} className="animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-tech font-bold uppercase tracking-wider text-slate-100 flex items-center gap-2">
                <span>SERBEST MANUEL FREKANS OLUŞTURUCU</span>
              </h3>
              <p className="text-[11px] text-slate-400 font-mono-code">
                Hz / kHz / MHz / GHz serbest sentezleyici ve özel hedef kaydı
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Creation Form */}
        <form onSubmit={handleCreate} className="space-y-4 text-xs font-mono-code">
          {/* Target Name */}
          <div>
            <label className="block text-slate-400 mb-1 font-tech uppercase text-[11px]">
              HEDEF VEYA MATERYAL ADI:
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="örn: Özel Kral Mezarı, Külçe Altın, Çift Taban Boşluk..."
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500"
              required
            />
          </div>

          {/* Frequency & Unit Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-7">
              <label className="block text-slate-400 mb-1 font-tech uppercase text-[11px]">
                FREKANS DEĞERİ:
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.001"
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  placeholder="5.250"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-emerald-400 font-bold text-sm focus:outline-none focus:border-emerald-500"
                  required
                />
                <span className="absolute right-3 top-2.5 text-slate-500 text-xs font-bold">
                  {unit}
                </span>
              </div>
            </div>

            {/* Frequency Unit Selector */}
            <div className="sm:col-span-5">
              <label className="block text-slate-400 mb-1 font-tech uppercase text-[11px]">
                BİRİM:
              </label>
              <div className="grid grid-cols-4 gap-1">
                {(['Hz', 'kHz', 'MHz', 'GHz'] as FrequencyUnit[]).map((u) => (
                  <button
                    type="button"
                    key={u}
                    onClick={() => setUnit(u)}
                    className={`py-2 text-center rounded border transition-colors ${
                      unit === u
                        ? 'border-emerald-500 bg-emerald-950 text-emerald-300 font-bold'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Waveform & Target Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 mb-1 font-tech uppercase text-[11px]">
                DALGA ŞEKLİ (WAVEFORM):
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'sine', label: 'Sinüs ~' },
                  { id: 'square', label: 'Kare ⎍' },
                  { id: 'triangle', label: 'Üçgen ⋀' },
                  { id: 'pulse', label: 'Darbe ⎍ı' }
                ].map((w) => (
                  <button
                    type="button"
                    key={w.id}
                    onClick={() => setWave(w.id as WaveformType)}
                    className={`p-1.5 rounded border text-center transition-colors ${
                      wave === w.id
                        ? 'border-emerald-500 bg-emerald-950/80 text-emerald-300 font-bold'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-slate-400 mb-1 font-tech uppercase text-[11px]">
                KATEGORİ:
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TargetCategory)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="soymetal">Soymetal (Asil Metaller %0 Fe)</option>
                <option value="altin">Altın & Külçe & Sikke</option>
                <option value="gumus">Gümüş & Külçe</option>
                <option value="kup_defineler">Küp Defineleri (1m, 2m, 3m)</option>
                <option value="bosluk_oda_tunel">Boşluk, Mezar Odası, Kapı & Tünel</option>
                <option value="lahit_mezar">Lahit & Mermer Mezar</option>
                <option value="tarihi_donem">Kilise, İstavroz & Kitabeler</option>
                <option value="derinlik_olcum">Derinlik Ölçüm Frekansı</option>
                <option value="tuzak_gaz">Tuzaklar & Gaz & Cıva</option>
                <option value="su_hidroloji">Su Damarları (1000m)</option>
                <option value="oda_ici">Oda İçi Defineler</option>
                <option value="mucevher">Zümrüt & Elmas & Mücevher</option>
                <option value="diger_metaller">Bronz & Bakır & Diğer Metaller</option>
              </select>
            </div>
          </div>

          {/* Depth in Meters & Fe Ratio */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 mb-1 font-tech uppercase text-[11px]">
                TAHMİNİ DERİNLİK (METRE):
              </label>
              <input
                type="number"
                step="0.5"
                value={depth}
                onChange={(e) => setDepth(e.target.value)}
                placeholder="6.5"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1 font-tech uppercase text-[11px] flex justify-between">
                <span>DEMİR / FE ORANI:</span>
                <span className="text-emerald-400 font-bold">{feIndex}% Fe</span>
              </label>
              <input
                type="range"
                min="0"
                max="100"
                value={feIndex}
                onChange={(e) => setFeIndex(parseInt(e.target.value))}
                className="w-full accent-emerald-500 h-2 bg-slate-800 rounded cursor-pointer mt-2"
              />
            </div>
          </div>

          {/* Notes / Description */}
          <div>
            <label className="block text-slate-400 mb-1 font-tech uppercase text-[11px]">
              AÇIKLAMA / SAHA NOTU:
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Arazide tespit edilen özel kaya oyuğu veya sinyal..."
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-200 placeholder-slate-600 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 font-tech font-bold uppercase transition-colors"
            >
              İPTAL
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-tech font-bold uppercase tracking-wider shadow-[0_0_15px_rgba(16,185,129,0.4)] flex items-center gap-2 transition-all hover:scale-105"
            >
              <CheckCircle2 size={16} />
              <span>OLUŞTUR VE CİHAZA YÜKLE</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
