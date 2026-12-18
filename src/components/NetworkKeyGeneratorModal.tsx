import React, { useState } from 'react';
import { Key, Copy, Check, ShieldCheck, RefreshCw, X, Download, Wifi, Bluetooth } from 'lucide-react';
import { copyTextToClipboard } from '../lib/clipboard';
import { audioSynth } from '../services/audioSynthesizer';
import { voiceAnnouncer } from '../services/voiceAnnouncer';

interface NetworkKeyGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  isVoiceActive?: boolean;
}

type KeyType = 'wpa_psk' | 'ble_passkey' | 'aes_hex' | 'rf_mesh' | 'uart_token';

export const NetworkKeyGeneratorModal: React.FC<NetworkKeyGeneratorModalProps> = ({
  isOpen,
  onClose,
  isVoiceActive = true,
}) => {
  const [keyType, setKeyType] = useState<KeyType>('wpa_psk');
  const [ssid, setSsid] = useState<string>('TERRA_RF_9000_ANTEN');
  const [generatedKey, setGeneratedKey] = useState<string>(() => generateKeyString('wpa_psk'));
  const [copied, setCopied] = useState<boolean>(false);

  if (!isOpen) return null;

  function generateKeyString(type: KeyType): string {
    const charsHex = '0123456789ABCDEF';
    const charsAlphaNum = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const charsAll = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%&*';

    if (type === 'ble_passkey') {
      // 6 digit numeric passkey for BLE pairing
      let res = '';
      for (let i = 0; i < 6; i++) {
        res += Math.floor(Math.random() * 10);
      }
      return res;
    }

    if (type === 'aes_hex') {
      // 32 chars hex key (128-bit)
      let res = '';
      for (let i = 0; i < 32; i++) {
        res += charsHex[Math.floor(Math.random() * charsHex.length)];
      }
      return res;
    }

    if (type === 'uart_token') {
      // 16 chars token
      let res = 'TERRA-';
      for (let i = 0; i < 10; i++) {
        res += charsAlphaNum[Math.floor(Math.random() * charsAlphaNum.length)];
      }
      return res;
    }

    if (type === 'rf_mesh') {
      // 24 chars secure mesh key
      let res = 'RF9K-';
      for (let i = 0; i < 18; i++) {
        res += charsAlphaNum[Math.floor(Math.random() * charsAlphaNum.length)];
      }
      return res;
    }

    // WPA2 / WPA3 PSK (16 chars secure alphanumeric)
    let res = 'Terra9k_';
    for (let i = 0; i < 12; i++) {
      res += charsAll[Math.floor(Math.random() * charsAll.length)];
    }
    return res;
  }

  const handleRegenerate = () => {
    const newK = generateKeyString(keyType);
    setGeneratedKey(newK);
    setCopied(false);
    audioSynth.playDit(1280, 0.05, 1, 0, 'sine');
  };

  const handleKeyTypeChange = (t: KeyType) => {
    setKeyType(t);
    const newK = generateKeyString(t);
    setGeneratedKey(newK);
    setCopied(false);
    audioSynth.playDit(1150, 0.04, 1, 0, 'sine');
  };

  const handleCopy = async () => {
    const payload =
      keyType === 'wpa_psk'
        ? `Ağ Adı (SSID): ${ssid}\nAğ Güvenlik Anahtarı (WPA Key): ${generatedKey}`
        : generatedKey;

    const ok = await copyTextToClipboard(payload);
    if (ok) {
      setCopied(true);
      audioSynth.playSuccessChime();
      setTimeout(() => setCopied(false), 2200);
      if (isVoiceActive) {
        voiceAnnouncer.speak('Ağ güvenlik anahtarı panoya kopyalandı.', true);
      }
    }
  };

  const handleDownloadKeyFile = () => {
    const content = [
      '========================================================================',
      'TERRA-RF 9000 PRO — KABLOSUZ AĞ GÜVENLİK ANAHTARI (NETWORK KEY)',
      `Oluşturulma Zamanı: ${new Date().toLocaleString('tr-TR')}`,
      `Anahtar Türü: ${keyType.toUpperCase()}`,
      `Ağ SSID: ${ssid}`,
      `Güvenlik Anahtarı (Key): ${generatedKey}`,
      '========================================================================',
      '',
      'Açıklama: Bu anahtar ESP32, Bluetooth BLE 5.2 ve RF kablosuz köprü',
      'cihazlarının şifreli haberleşmesi ve uzaktan veri aktarımı için kullanılır.',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `terrarf-network-key-${keyType}.key`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    audioSynth.playSuccessChime();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-cyan-500/60 bg-[#050b14] p-5 shadow-[0_0_40px_rgba(6,182,212,0.3)] text-slate-200 flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-950/80 border border-cyan-500/50 text-cyan-300">
              <Key size={20} className="animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-tech font-bold uppercase tracking-wider text-cyan-300">
                AĞ GÜVENLİK ANAHTARI OLUŞTURUCU
              </h3>
              <p className="text-[11px] font-mono-code text-slate-400">
                Bluetooth BLE, Wi-Fi AP ve RF Telemetri Şifreleme Key Üreteci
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

        {/* Key Type Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-tech font-bold uppercase text-slate-400">
            ANAHTAR / BAĞLANTI TÜRÜ:
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px] font-tech font-bold">
            {[
              { id: 'wpa_psk', label: 'Wi-Fi WPA2/3 PSK', icon: Wifi },
              { id: 'ble_passkey', label: 'BLE Eşleşme PIN', icon: Bluetooth },
              { id: 'aes_hex', label: 'AES-128 Hex Key', icon: ShieldCheck },
              { id: 'rf_mesh', label: 'RF Telemetri Key', icon: Key },
              { id: 'uart_token', label: 'UART Seri Token', icon: RefreshCw },
            ].map((t) => {
              const IconComp = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => handleKeyTypeChange(t.id as KeyType)}
                  className={`p-2 rounded-lg border text-center flex items-center justify-center gap-1.5 transition ${
                    keyType === t.id
                      ? 'border-cyan-400 bg-cyan-950/80 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.3)]'
                      : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <IconComp size={13} className="shrink-0" />
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* SSID configuration if Wi-Fi */}
        {keyType === 'wpa_psk' && (
          <div className="space-y-1">
            <label className="block text-xs font-tech font-bold uppercase text-slate-400">
              KABLOSUZ AĞ ADI (SSID):
            </label>
            <input
              type="text"
              value={ssid}
              onChange={(e) => setSsid(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs font-mono-code text-cyan-300 focus:outline-none focus:border-cyan-400"
            />
          </div>
        )}

        {/* Generated Key Display Box */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-tech font-bold">
            <span className="text-slate-400 uppercase">OLUŞTURULAN GÜVENLİK ANAHTARI:</span>
            <button
              onClick={handleRegenerate}
              className="text-[11px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-mono-code"
            >
              <RefreshCw size={12} /> Yeniden Üret
            </button>
          </div>

          <div className="relative">
            <input
              type="text"
              readOnly
              value={generatedKey}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full px-3.5 py-3 bg-[#02050b] border border-cyan-500/50 rounded-xl text-sm font-mono-code font-bold text-emerald-300 tracking-wider select-all focus:outline-none focus:border-cyan-400"
            />
          </div>
          <p className="text-[10px] font-mono-code text-slate-500">
            * Bu anahtar cihazlar arası kablosuz eşleştirme ve şifreli veri aktarımı için güvenle kullanılabilir.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
          <button
            onClick={handleDownloadKeyFile}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-tech font-bold text-xs flex items-center gap-1.5 transition"
          >
            <Download size={14} />
            <span>.KEY DOSYASI İNDİR</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 text-xs font-tech font-bold"
            >
              KAPAT
            </button>
            <button
              onClick={() => void handleCopy()}
              className={`px-4 py-2 rounded-lg font-tech font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition ${
                copied
                  ? 'bg-emerald-500 text-slate-950 shadow-[0_0_15px_rgba(16,185,129,0.5)]'
                  : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-[0_0_15px_rgba(6,182,212,0.4)]'
              }`}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? 'PANOYA KOPYALANDI' : 'AĞ KEYİNİ KOPYALA'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
