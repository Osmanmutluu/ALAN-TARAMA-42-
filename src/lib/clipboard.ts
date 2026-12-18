import { TargetPreset } from '../types/detector';
import { normalizeFrequencyToKhz } from './terraEngine';

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for file:// or restricted WebView contexts
    }
  }

  if (typeof document !== 'undefined') {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    document.body.removeChild(textarea);
    return ok;
  }

  return false;
}

export function formatSinglePresetCopyText(p: TargetPreset): string {
  const khz = normalizeFrequencyToKhz(p.frequency, p.frequencyUnit);
  return [
    `Hedef Adı: ${p.name}`,
    `Frekans: ${p.frequency} ${p.frequencyUnit} (${p.displayFrequency})`,
    `Normalize Frekans: ${khz} kHz`,
    `Kategori: ${p.category}`,
    `Derinlik Aralığı: ${p.depthRange}${p.depthMeters ? ` (~${p.depthMeters} m)` : ''}`,
    `Demir İndeksi (Fe): ${p.feIndex}`,
    `Dalga Şekli: ${p.signalWave}`,
    ...(p.historicalPeriod ? [`Tarihi Dönem: ${p.historicalPeriod}`] : []),
    `Açıklama: ${p.description}`,
  ].join('\n');
}

export function formatPresetListCopyText(list: TargetPreset[], title = 'OLUŞTURULAN FREKANSLAR'): string {
  const header = [
    `=== ${title} (${list.length} Adet) ===`,
    `Tarih: ${new Date().toLocaleString('tr-TR')}`,
    '',
  ];
  const body = list.map((p, idx) => {
    const khz = normalizeFrequencyToKhz(p.frequency, p.frequencyUnit);
    return [
      `${idx + 1}. ${p.name}`,
      `   Frekans: ${p.frequency} ${p.frequencyUnit} (${p.displayFrequency}) | ${khz} kHz`,
      `   Derinlik: ${p.depthRange} | Fe: ${p.feIndex} | Dalga: ${p.signalWave}`,
      `   Açıklama: ${p.description}`,
    ].join('\n');
  });
  return [...header, ...body].join('\n\n');
}
