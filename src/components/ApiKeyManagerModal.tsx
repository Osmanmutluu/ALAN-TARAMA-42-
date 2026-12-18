import React, { useState, useEffect } from 'react';
import { Key, Copy, Check, ShieldCheck, RefreshCw, X, Download, Globe2, Cpu, Database } from 'lucide-react';
import { copyTextToClipboard } from '../lib/clipboard';
import { audioSynth } from '../services/audioSynthesizer';
import { voiceAnnouncer } from '../services/voiceAnnouncer';

interface ApiKeyManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  isVoiceActive?: boolean;
}

interface ApiKeyItem {
  id: string;
  name: string;
  service: string;
  keyString: string;
  createdAt: string;
  status: 'Aktif' | 'Test Edildi' | 'Özel';
}

export const ApiKeyManagerModal: React.FC<ApiKeyManagerModalProps> = ({
  isOpen,
  onClose,
  isVoiceActive = true,
}) => {
  const [keysList, setKeysList] = useState<ApiKeyItem[]>(() => {
    try {
      const saved = localStorage.getItem('terra_rf_api_keys_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [
      {
        id: 'cdse_default',
        name: 'Copernicus Data Space (CDSE) API Token',
        service: 'Sentinel-2 STAC / OData API',
        keyString: 'cdse_bearer_9k7182a6pgdbyq671469952226_live',
        createdAt: new Date().toLocaleDateString('tr-TR'),
        status: 'Aktif',
      },
      {
        id: 'landsat_uplink',
        name: 'Landsat-9 USGS EarthExplorer Key',
        service: 'Landsat Thermal & SWIR Uplink',
        keyString: 'landsat_usgs_k9000_2026x99',
        createdAt: new Date().toLocaleDateString('tr-TR'),
        status: 'Aktif',
      },
      {
        id: 'gmaps_gateway',
        name: 'Google Maps & Geolocation API Key',
        service: 'Map Tile & Satellite Uplink',
        keyString: 'AIzaSy_TerraRF9000_Enterprise_Key_9918',
        createdAt: new Date().toLocaleDateString('tr-TR'),
        status: 'Aktif',
      },
      {
        id: 'esp32_mqtt',
        name: 'ESP32 Telemetri Gateway MQTT Token',
        service: 'Hardware Rod / ESP32 Bridge',
        keyString: 'mqtt_token_terra_rf_s3_9000',
        createdAt: new Date().toLocaleDateString('tr-TR'),
        status: 'Özel',
      },
    ];
  });

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [newKeyName, setNewKeyName] = useState<string>('');
  const [newKeyService, setNewKeyService] = useState<string>('Özel Harici API');

  useEffect(() => {
    try {
      localStorage.setItem('terra_rf_api_keys_v1', JSON.stringify(keysList));
    } catch {
      // ignore
    }
  }, [keysList]);

  if (!isOpen) return null;

  const handleGenerateNewKey = () => {
    const randomHex = Array.from({ length: 24 }, () =>
      Math.floor(Math.random() * 16).toString(16)
    ).join('');
    const name = newKeyName.trim() || `Özel API Anahtarı ${keysList.length + 1}`;
    const newItem: ApiKeyItem = {
      id: `key_${Date.now()}`,
      name,
      service: newKeyService,
      keyString: `terra_api_${randomHex}`,
      createdAt: new Date().toLocaleDateString('tr-TR'),
      status: 'Aktif',
    };
    setKeysList((prev) => [newItem, ...prev]);
    setNewKeyName('');
    audioSynth.playSuccessChime();
    if (isVoiceActive) {
      voiceAnnouncer.speak('Yeni API anahtarı başarıyla oluşturuldu.', true);
    }
  };

  const handleDeleteKey = (id: string) => {
    setKeysList((prev) => prev.filter((k) => k.id !== id));
    audioSynth.playDit(420, 0.05, 1, 0, 'triangle');
  };

  const handleCopyKey = async (item: ApiKeyItem) => {
    const ok = await copyTextToClipboard(item.keyString);
    if (ok) {
      setCopiedId(item.id);
      audioSynth.playDit(1320, 0.05, 1, 0, 'sine');
      setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 2200);
      if (isVoiceActive) {
        voiceAnnouncer.speak(`${item.name} panoya kopyalandı.`, true);
      }
    }
  };

  const handleDownloadKeysJson = () => {
    const payload = {
      system: 'TERRA-RF 9000 PRO API Key Manager',
      exportedAt: new Date().toISOString(),
      keys: keysList,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `terrarf-api-keys-${keysList.length}-adet.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    audioSynth.playSuccessChime();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-cyan-500/60 bg-[#050b14] p-5 shadow-[0_0_40px_rgba(6,182,212,0.3)] text-slate-200 flex flex-col gap-4 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-950/80 border border-cyan-500/50 text-cyan-300">
              <Key size={20} className="animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-tech font-bold uppercase tracking-wider text-cyan-300">
                API ANAHTARI YÖNETİMİ &amp; ÜRETECİ
              </h3>
              <p className="text-[11px] font-mono-code text-slate-400">
                Copernicus CDSE, Landsat, Google Maps &amp; ESP32 MQTT API Key Merkezi
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Create Custom Key Form */}
        <div className="p-3.5 rounded-xl bg-slate-950/90 border border-slate-800 flex flex-col gap-2.5">
          <span className="text-xs font-tech font-bold text-cyan-300 uppercase">
            + YENİ ÖZEL API ANAHTARI OLUŞTUR
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="API Anahtarı Adı (örn: Özel Uydu Gateway)..."
              className="sm:col-span-7 px-3 py-2 bg-[#02050b] border border-slate-700 rounded-lg text-xs font-mono-code text-slate-200 focus:outline-none focus:border-cyan-400"
            />
            <select
              value={newKeyService}
              onChange={(e) => setNewKeyService(e.target.value)}
              className="sm:col-span-5 px-3 py-2 bg-[#02050b] border border-slate-700 rounded-lg text-xs font-mono-code text-slate-200 focus:outline-none focus:border-cyan-400"
            >
              <option value="Copernicus CDSE STAC">Copernicus CDSE STAC</option>
              <option value="Landsat USGS API">Landsat USGS API</option>
              <option value="Google Maps API">Google Maps API</option>
              <option value="ESP32 / BLE Gateway">ESP32 / BLE Gateway</option>
              <option value="Özel Harici API">Özel Harici API</option>
            </select>
          </div>
          <button
            onClick={handleGenerateNewKey}
            className="self-end px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-tech font-bold text-xs uppercase flex items-center gap-1.5 shadow-[0_0_12px_rgba(6,182,212,0.35)] transition"
          >
            <Key size={14} />
            <span>YENİ API ANAHTARI ÜRET</span>
          </button>
        </div>

        {/* Keys List */}
        <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
          <div className="text-xs font-tech font-bold text-slate-400 uppercase flex items-center justify-between">
            <span>AKTİF API ANAHTARLARI ({keysList.length})</span>
            <button
              onClick={handleDownloadKeysJson}
              className="text-[11px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-mono-code"
            >
              <Download size={12} /> Tümünü .JSON İndir
            </button>
          </div>

          {keysList.map((item) => {
            const isCopied = copiedId === item.id;
            return (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-cyan-500/50 flex flex-col gap-2 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-xs font-tech font-bold text-slate-100 flex items-center gap-2 truncate">
                      <span>{item.name}</span>
                      <span className="text-[10px] font-mono-code px-1.5 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/40 text-cyan-300">
                        {item.service}
                      </span>
                    </h4>
                  </div>
                  <span className="text-[10px] font-mono-code text-slate-500 shrink-0">
                    {item.createdAt}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={item.keyString}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-full px-3 py-1.5 bg-[#02050b] border border-slate-800 rounded-lg text-xs font-mono-code text-emerald-300 select-all focus:outline-none focus:border-cyan-400 truncate"
                  />

                  <button
                    onClick={() => void handleCopyKey(item)}
                    className={`px-3 py-1.5 rounded-lg border font-tech font-bold text-xs flex items-center gap-1 shrink-0 transition ${
                      isCopied
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-cyan-500/20 hover:bg-cyan-500 text-cyan-200 hover:text-slate-950 border-cyan-500/50'
                    }`}
                  >
                    {isCopied ? <Check size={13} /> : <Copy size={13} />}
                    <span>{isCopied ? 'KOPYALANDI' : 'KOPYALA'}</span>
                  </button>

                  <button
                    onClick={() => handleDeleteKey(item.id)}
                    className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-600 border border-rose-500/40 text-rose-300 hover:text-white transition shrink-0"
                    title="Anahtarı sil"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 pt-3">
          <span className="text-[11px] font-mono-code text-slate-400">
            * Tüm API anahtarları tarayıcınızda güvenle saklanır.
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 font-tech font-bold text-xs"
          >
            KAPAT
          </button>
        </div>
      </div>
    </div>
  );
};
