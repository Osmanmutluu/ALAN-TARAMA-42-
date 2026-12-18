import React, { useEffect, useMemo, useState } from 'react';
import { TargetPreset } from '../types/detector';
import { TARGET_PRESETS } from '../data/presets';
import {
  SDK_METADATA,
  normalizeFrequencyToKhz,
} from '../lib/terraEngine';
import {
  copyTextToClipboard,
  formatPresetListCopyText,
  formatSinglePresetCopyText,
} from '../lib/clipboard';
import { buildZipBlob } from '../lib/zipBuilder';
import { buildAndroidApkProjectFiles } from '../lib/androidApkBuilder';
import {
  SHARED_PUBLIC_WEBURL,
  WEBURL_UPDATED_EVENT,
  WebUrlEndpointBundle,
  buildApkApiJson,
  buildWebUrlLauncherHtml,
  formatAllUrlsSummary,
  loadSavedWebUrlState,
  saveAndBroadcastWebUrlState,
} from '../lib/webUrlConfig';
import { audioSynth } from '../services/audioSynthesizer';
import { voiceAnnouncer } from '../services/voiceAnnouncer';
import {
  Package,
  Download,
  Copy,
  Check,
  FileCode2,
  FolderTree,
  Search,
  Terminal,
  Layers,
  FileJson,
  BookOpen,
  FileSpreadsheet,
  FileText,
  Play,
  Sparkles,
  Eye,
  X,
  Plus,
  Trash2,
  Globe,
  RefreshCw,
} from 'lucide-react';

const RAW_PROJECT_FILES = import.meta.glob(
  [
    '/src/**/*.{ts,tsx,css}',
    '!/src/components/LibraryExporterModule.tsx',
    '/index.html',
    '/package.json',
    '/tsconfig.json',
    '/vite.config.ts',
    '/vite.lib.config.ts',
    '/README_SDK.md',
    '/public/icon.svg',
  ],
  { query: '?raw', import: 'default', eager: true }
) as Record<string, string>;

interface FileEntry {
  path: string;
  content: string;
  lines: number;
  bytes: number;
  group: 'lib' | 'components' | 'services' | 'data_types' | 'config';
}

type CopyModalFormat = 'text' | 'freq_only' | 'json' | 'csv';

interface OpenedCopyDialog {
  title: string;
  presets: TargetPreset[];
  singlePreset?: TargetPreset;
}

interface LibraryExporterModuleProps {
  currentPreset: TargetPreset;
  isSoymetalActive: boolean;
  isVoiceActive: boolean;
  customPresets?: TargetPreset[];
  basePresets?: TargetPreset[];
  onSelectPreset?: (preset: TargetPreset) => void;
  onOpenCreateModal?: () => void;
  onDeleteCustomPreset?: (id: string) => void;
}

export const LibraryExporterModule: React.FC<LibraryExporterModuleProps> = ({
  customPresets = [],
  basePresets = TARGET_PRESETS,
  isVoiceActive,
  onSelectPreset,
  onOpenCreateModal,
  onDeleteCustomPreset,
}) => {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedGroup, setSelectedGroup] = useState<'all' | FileEntry['group']>('all');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [copiedFreqId, setCopiedFreqId] = useState<string | null>(null);
  const [copiedBulkKey, setCopiedBulkKey] = useState<string | null>(null);
  const [libraryViewMode, setLibraryViewMode] = useState<
    'custom_frequencies' | 'frequency_bank' | 'source_files'
  >(customPresets.length > 0 ? 'custom_frequencies' : 'frequency_bank');
  const [freqSearch, setFreqSearch] = useState<string>('');
  const [selectedCatFilter, setSelectedCatFilter] = useState<string>('all');

  // Interactive "Aç & Kopyala" dialog state (no ZIP needed)
  const [copyDialog, setCopyDialog] = useState<OpenedCopyDialog | null>(null);
  const [copyModalFormat, setCopyModalFormat] = useState<CopyModalFormat>('text');
  const [dialogCopied, setDialogCopied] = useState<boolean>(false);

  // One-click WebURL & URL updater state (synced with PWAInstallButton)
  const [urlBundle, setUrlBundle] = useState<WebUrlEndpointBundle>(() => loadSavedWebUrlState());
  const [editableWebUrl, setEditableWebUrl] = useState<string>(() => loadSavedWebUrlState().activeWebUrl);
  const [urlNotice, setUrlNotice] = useState<string | null>(null);
  const [copiedUrlType, setCopiedUrlType] = useState<'weburl' | 'all' | null>(null);

  useEffect(() => {
    const onSync = () => {
      const latest = loadSavedWebUrlState();
      setUrlBundle(latest);
      setEditableWebUrl(latest.activeWebUrl);
    };
    window.addEventListener(WEBURL_UPDATED_EVENT, onSync);
    return () => window.removeEventListener(WEBURL_UPDATED_EVENT, onSync);
  }, []);

  const customPresetIdSet = useMemo(
    () => new Set(customPresets.map((p) => p.id)),
    [customPresets]
  );

  const allPresets = useMemo(
    () => [...customPresets, ...basePresets],
    [customPresets, basePresets]
  );

  const files = useMemo<FileEntry[]>(() => {
    return Object.entries(RAW_PROJECT_FILES)
      .map(([rawPath, content]) => {
        const cleanPath = rawPath.replace(/^\/+/, '');
        let group: FileEntry['group'] = 'config';
        if (cleanPath.startsWith('src/lib/')) group = 'lib';
        else if (cleanPath.startsWith('src/components/')) group = 'components';
        else if (cleanPath.startsWith('src/services/') || cleanPath.startsWith('src/hooks/'))
          group = 'services';
        else if (cleanPath.startsWith('src/data/') || cleanPath.startsWith('src/types/'))
          group = 'data_types';

        return {
          path: cleanPath,
          content,
          lines: content.split('\n').length,
          bytes: new TextEncoder().encode(content).length,
          group,
        };
      })
      .sort((a, b) => a.path.localeCompare(b.path));
  }, []);

  const [selectedFilePath, setSelectedFilePath] = useState<string>('src/lib/index.ts');

  const filteredFiles = useMemo(() => {
    return files.filter((f) => {
      if (selectedGroup !== 'all' && f.group !== selectedGroup) return false;
      if (searchTerm.trim() && !f.path.toLowerCase().includes(searchTerm.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [files, selectedGroup, searchTerm]);

  const activeFile = useMemo(() => {
    return files.find((f) => f.path === selectedFilePath) || filteredFiles[0] || files[0];
  }, [files, filteredFiles, selectedFilePath]);

  const totalStats = useMemo(() => {
    const totalLines = files.reduce((acc, f) => acc + f.lines, 0);
    const totalBytes = files.reduce((acc, f) => acc + f.bytes, 0);
    return { totalLines, totalBytes };
  }, [files]);

  // Filtered Frequency Bank (includes custom created presets first)
  const filteredPresetsBank = useMemo(() => {
    return allPresets.filter((p) => {
      const matchCat =
        selectedCatFilter === 'all'
          ? true
          : selectedCatFilter === 'custom_created'
          ? customPresetIdSet.has(p.id)
          : p.category === selectedCatFilter;
      const q = freqSearch.trim().toLowerCase();
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.displayFrequency.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [allPresets, customPresetIdSet, freqSearch, selectedCatFilter]);

  const filteredCustomPresets = useMemo(() => {
    const q = freqSearch.trim().toLowerCase();
    return customPresets.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.displayFrequency.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }, [customPresets, freqSearch]);

  // Download Complete Software Source & SDK as ZIP
  const handleDownloadZip = () => {
    const zipBlob = buildZipBlob(
      files.map((f) => ({ path: `terra-rf-9000-sdk/${f.path}`, content: f.content }))
    );
    const url = URL.createObjectURL(zipBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `TERRA-RF-9000-SDK-Tam-Kutuphane-v${SDK_METADATA.version}.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    audioSynth.playSuccessChime();
    if (isVoiceActive) {
      voiceAnnouncer.speak(
        `Yazılımın tüm dosya ve kütüphaneleri zip paketi olarak indirildi. Toplam ${files.length} dosya.`,
        true
      );
    }
  };

  const handleOneClickUpdateWebUrl = (overrideUrl?: string) => {
    const updated = saveAndBroadcastWebUrlState(overrideUrl ?? editableWebUrl);
    setUrlBundle(updated);
    setEditableWebUrl(updated.activeWebUrl);
    setUrlNotice(`WebURL ve URL adresleri güncellendi: ${updated.activeWebUrl}`);
    audioSynth.playDit(1280, 0.055, 2, 0.04, 'sine');
    setTimeout(() => setUrlNotice(null), 4000);
  };

  const handleCopySingleWebUrl = async () => {
    const ok = await copyTextToClipboard(urlBundle.activeWebUrl);
    if (ok) {
      setCopiedUrlType('weburl');
      audioSynth.playDit(1320, 0.05, 1, 0, 'sine');
      setTimeout(() => setCopiedUrlType(null), 2200);
    }
  };

  const handleCopyAllUrlBundle = async () => {
    const ok = await copyTextToClipboard(formatAllUrlsSummary(urlBundle));
    if (ok) {
      setCopiedUrlType('all');
      audioSynth.playSuccessChime();
      setTimeout(() => setCopiedUrlType(null), 2400);
    }
  };

  // Download Packaged Offline HTML Application as ZIP (embeds latest updated WebURL & URLs)
  const handleDownloadHtmlZip = async () => {
    try {
      const updated = saveAndBroadcastWebUrlState(editableWebUrl);
      setUrlBundle(updated);
      let htmlContent = '';
      if (window.location.protocol.startsWith('http')) {
        const res = await fetch('/terra-rf-9000-standalone.html');
        if (res.ok) {
          htmlContent = await res.text();
        }
      }
      if (!htmlContent) {
        htmlContent = `<!doctype html>\n${document.documentElement.outerHTML}`;
      }
      const apiConfigJson = buildApkApiJson(updated.activeWebUrl, updated.targetUrl);
      const webUrlLauncherHtml = buildWebUrlLauncherHtml(updated.activeWebUrl, updated.targetUrl);
      const urlSummaryTxt = formatAllUrlsSummary(updated);
      const zipReadme = `TERRA-RF 9000 PRO — ZIP HTML PAKETİ
Aktif WebURL: ${updated.activeWebUrl}
Hedef URL: ${updated.targetUrl}
Paylaşılan URL: ${updated.publicAppWebUrl}
`;
      const zipBlob = buildZipBlob([
        { path: 'index.html', content: htmlContent },
        { path: 'terra-rf-9000-standalone.html', content: htmlContent },
        { path: 'terra-rf-9000-weburl.html', content: webUrlLauncherHtml },
        { path: 'apk-api-manifest.json', content: apiConfigJson },
        { path: 'WEBURL_VE_URL_ADRESLERI.txt', content: urlSummaryTxt },
        { path: 'OKU_KULLANIM.txt', content: zipReadme },
      ]);
      triggerBlobDownload(zipBlob, 'TERRA-RF-9000-HTML-PAKETI.zip');
      setUrlNotice(`Güncel WebURL ile TERRA-RF-9000-HTML-PAKETI.zip indirildi!`);
      audioSynth.playSuccessChime();
      setTimeout(() => setUrlNotice(null), 4000);
    } catch {
      handleDownloadZip();
    }
  };

  // Download Full Build-Ready Android APK Studio Project (.ZIP)
  const handleDownloadAndroidApkZip = async () => {
    try {
      const updated = saveAndBroadcastWebUrlState(editableWebUrl);
      setUrlBundle(updated);
      let htmlContent = '';
      if (window.location.protocol.startsWith('http')) {
        const res = await fetch('/terra-rf-9000-standalone.html');
        if (res.ok) {
          htmlContent = await res.text();
        }
      }
      if (!htmlContent) {
        htmlContent = `<!doctype html>\n${document.documentElement.outerHTML}`;
      }
      const filesForApk = buildAndroidApkProjectFiles(htmlContent, updated);
      const zipBlob = buildZipBlob(filesForApk);
      triggerBlobDownload(zipBlob, 'TERRA-RF-9000-ANDROID-APK-PROJESI.zip');
      setUrlNotice('Tam Android APK Studio & GitHub Actions derleme projesi indirildi!');
      audioSynth.playSuccessChime();
      setTimeout(() => setUrlNotice(null), 4000);
    } catch {
      handleDownloadZip();
    }
  };

  // Download Single JSON Library Bundle
  const handleDownloadJsonBundle = () => {
    const bundle = {
      sdk: SDK_METADATA,
      exportedAt: new Date().toISOString(),
      fileCount: files.length,
      totalLines: totalStats.totalLines,
      files: files.reduce<Record<string, string>>((acc, f) => {
        acc[f.path] = f.content;
        return acc;
      }, {}),
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `terra-rf-9000-library-bundle.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    audioSynth.playSuccessChime();
  };

  const handleCopyCode = async (path: string, code: string) => {
    const ok = await copyTextToClipboard(code);
    if (ok) {
      setCopiedPath(path);
      setTimeout(() => setCopiedPath(null), 2000);
    }
  };

  const handleDownloadSingleFile = (file: FileEntry) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.path.split('/').pop() || 'file.ts';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // ==================== FREKANS AÇMA, KOPYALAMA & DÜZ DOSYA DIŞA AKTARMA ====================
  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const buildFrequenciesJsonContent = (list: TargetPreset[]) => {
    return JSON.stringify(
      {
        library: SDK_METADATA.name,
        version: SDK_METADATA.version,
        exportedAt: new Date().toISOString(),
        totalFrequencies: list.length,
        frequencies: list.map((p, index) => ({
          index: index + 1,
          id: p.id,
          name: p.name,
          category: p.category,
          frequency: p.frequency,
          frequencyUnit: p.frequencyUnit,
          frequencyKhz: normalizeFrequencyToKhz(p.frequency, p.frequencyUnit),
          displayFrequency: p.displayFrequency,
          depthRange: p.depthRange,
          depthMeters: p.depthMeters ?? null,
          feIndex: p.feIndex,
          signalWave: p.signalWave,
          historicalPeriod: p.historicalPeriod ?? null,
          conductivityRating: p.conductivityRating ?? null,
          description: p.description,
        })),
      },
      null,
      2
    );
  };

  const buildFrequenciesCsvContent = (list: TargetPreset[], includeBom = true) => {
    const headers = [
      'Sıra',
      'ID',
      'Hedef Adı',
      'Kategori',
      'Frekans',
      'Birim',
      'Normalize (kHz)',
      'Görünen Frekans',
      'Derinlik Aralığı',
      'Tahmini Derinlik (m)',
      'Demir İndeksi (Fe)',
      'Dalga Formu',
      'Tarihi Dönem',
      'Açıklama',
    ];
    const escapeCsv = (val: string | number | null | undefined) => {
      const s = String(val ?? '').replace(/"/g, '""');
      return `"${s}"`;
    };
    const rows = list.map((p, idx) =>
      [
        idx + 1,
        p.id,
        p.name,
        p.category,
        p.frequency,
        p.frequencyUnit,
        normalizeFrequencyToKhz(p.frequency, p.frequencyUnit),
        p.displayFrequency,
        p.depthRange,
        p.depthMeters ?? '',
        p.feIndex,
        p.signalWave,
        p.historicalPeriod ?? '',
        p.description,
      ]
        .map(escapeCsv)
        .join(';')
    );
    const body = [headers.map(escapeCsv).join(';'), ...rows].join('\n');
    return includeBom ? '\uFEFF' + body : body;
  };

  const buildFrequenciesTxtContent = (list: TargetPreset[]) => {
    const lines: string[] = [
      '========================================================================',
      `TERRA-RF 9000 PRO — FREKANS LİSTESİ (${list.length} FREKANS)`,
      `Oluşturulma Tarihi: ${new Date().toLocaleString('tr-TR')}`,
      '========================================================================',
      '',
    ];
    list.forEach((p, idx) => {
      lines.push(
        `${String(idx + 1).padStart(3, '0')}. ${p.name} [${p.displayFrequency}]`,
        `     Kategori: ${p.category} | Derinlik: ${p.depthRange} | Fe: ${p.feIndex} | Dalga: ${p.signalWave}`,
        `     Açıklama: ${p.description}`,
        ''
      );
    });
    return lines.join('\n');
  };

  const handleCopySinglePreset = async (preset: TargetPreset) => {
    const text = formatSinglePresetCopyText(preset);
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedFreqId(preset.id);
      audioSynth.playDit(1320, 0.055, 1, 0, 'sine');
      setTimeout(() => setCopiedFreqId((prev) => (prev === preset.id ? null : prev)), 2200);
    }
  };

  const handleCopyPresetListDirect = async (list: TargetPreset[], title: string, key: string) => {
    if (list.length === 0) return;
    const text =
      list.length === 1 ? formatSinglePresetCopyText(list[0]) : formatPresetListCopyText(list, title);
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedBulkKey(key);
      audioSynth.playSuccessChime();
      setTimeout(() => setCopiedBulkKey((prev) => (prev === key ? null : prev)), 2400);
      if (isVoiceActive) {
        voiceAnnouncer.speak(`${list.length} frekans panoya kopyalandı.`, true);
      }
    }
  };

  const openCopyModalForSingle = (preset: TargetPreset) => {
    setCopyDialog({
      title: preset.name,
      presets: [preset],
      singlePreset: preset,
    });
    setCopyModalFormat('text');
    setDialogCopied(false);
    audioSynth.playDit(1240, 0.045, 1, 0, 'sine');
  };

  const openCopyModalForList = (title: string, presets: TargetPreset[]) => {
    setCopyDialog({
      title,
      presets,
    });
    setCopyModalFormat('text');
    setDialogCopied(false);
    audioSynth.playDit(1280, 0.05, 1, 0, 'sine');
  };

  const dialogFormattedContent = useMemo(() => {
    if (!copyDialog) return '';
    const { presets, singlePreset, title } = copyDialog;
    if (presets.length === 0) return 'Henüz oluşturulmuş frekans bulunmuyor.';

    if (copyModalFormat === 'freq_only') {
      return presets
        .map((p) => `${p.name}: ${p.frequency} ${p.frequencyUnit} (${normalizeFrequencyToKhz(p.frequency, p.frequencyUnit)} kHz)`)
        .join('\n');
    }
    if (copyModalFormat === 'json') {
      return singlePreset
        ? JSON.stringify(singlePreset, null, 2)
        : buildFrequenciesJsonContent(presets);
    }
    if (copyModalFormat === 'csv') {
      return buildFrequenciesCsvContent(presets, false);
    }
    // 'text'
    return singlePreset
      ? formatSinglePresetCopyText(singlePreset)
      : formatPresetListCopyText(presets, title);
  }, [copyDialog, copyModalFormat]);

  const handleCopyDialogText = async () => {
    const ok = await copyTextToClipboard(dialogFormattedContent);
    if (ok) {
      setDialogCopied(true);
      audioSynth.playSuccessChime();
      setTimeout(() => setDialogCopied(false), 2200);
    }
  };

  const handleDownloadFrequenciesJson = (list: TargetPreset[]) => {
    const blob = new Blob([buildFrequenciesJsonContent(list)], {
      type: 'application/json;charset=utf-8',
    });
    triggerBlobDownload(blob, `TERRA-RF-9000-Frekanslar-${list.length}-adet.json`);
    audioSynth.playDit(1320, 0.06, 2, 0.04, 'sine');
  };

  const handleDownloadFrequenciesCsv = (list: TargetPreset[]) => {
    const blob = new Blob([buildFrequenciesCsvContent(list, true)], {
      type: 'text/csv;charset=utf-8',
    });
    triggerBlobDownload(blob, `TERRA-RF-9000-Frekanslar-${list.length}-adet.csv`);
    audioSynth.playDit(1280, 0.06, 2, 0.04, 'sine');
  };

  const handleDownloadFrequenciesTxt = (list: TargetPreset[]) => {
    const blob = new Blob([buildFrequenciesTxtContent(list)], {
      type: 'text/plain;charset=utf-8',
    });
    triggerBlobDownload(blob, `TERRA-RF-9000-Frekans-Listesi-${list.length}-adet.txt`);
    audioSynth.playDit(1220, 0.06, 2, 0.04, 'sine');
  };

  const renderFrequencyRow = (p: TargetPreset, idx: number, isCustom: boolean) => {
    const isRowCopied = copiedFreqId === p.id;
    return (
      <div
        key={p.id}
        className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 transition ${
          isCustom
            ? 'bg-emerald-950/20 border-emerald-500/40 hover:border-emerald-400'
            : 'bg-slate-950/80 border-slate-800/80 hover:border-cyan-500/50'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className={`w-8 h-8 rounded-lg border flex items-center justify-center font-mono-code font-bold text-xs shrink-0 ${
              isCustom
                ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300'
                : 'bg-cyan-950/80 border-cyan-500/40 text-cyan-400'
            }`}
          >
            {idx + 1}
          </div>
          <div className="min-w-0">
            <h4 className="text-xs font-tech font-bold text-slate-100 flex flex-wrap items-center gap-2">
              <span>{p.name}</span>
              {isCustom && (
                <span className="text-[9px] font-mono-code px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300">
                  ★ OLUŞTURDUĞUM
                </span>
              )}
              <span className="text-[10px] font-mono-code px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300">
                {p.displayFrequency}
              </span>
            </h4>
            <p className="text-[11px] text-slate-400 font-mono-code mt-0.5">{p.description}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-code shrink-0">
          <div className="text-right mr-1">
            <span className="text-slate-500 block text-[10px]">Derinlik</span>
            <span className="text-emerald-400 font-bold">{p.depthRange}</span>
          </div>
          <div className="text-right mr-1">
            <span className="text-slate-500 block text-[10px]">Demir</span>
            <span className="text-amber-300 font-bold">Fe: {p.feIndex}</span>
          </div>

          <button
            onClick={() => openCopyModalForSingle(p)}
            className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500 text-cyan-200 hover:text-slate-950 border border-cyan-500/50 font-tech font-bold text-[10px] flex items-center gap-1 transition"
            title="Frekans detaylarını ve kopyalanabilir metni aç"
          >
            <Eye size={12} />
            <span>AÇ &amp; KOPYALA</span>
          </button>

          <button
            onClick={() => void handleCopySinglePreset(p)}
            className={`px-2.5 py-1.5 rounded-lg border font-tech font-bold text-[10px] flex items-center gap-1 transition ${
              isRowCopied
                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-emerald-300'
            }`}
            title="Frekans bilgilerini tek tıkla panoya kopyala"
          >
            {isRowCopied ? <Check size={12} /> : <Copy size={12} />}
            <span>{isRowCopied ? 'KOPYALANDI' : 'KOPYALA'}</span>
          </button>

          {onSelectPreset && (
            <button
              onClick={() => {
                onSelectPreset(p);
                audioSynth.playDit(1320, 0.06, 2, 0.04, 'sine');
              }}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-500/50 font-tech font-bold text-[10px] flex items-center gap-1 transition"
              title="Bu frekansı aktif tarama sistemine uygula"
            >
              <Play size={11} />
              <span>UYGULA</span>
            </button>
          )}

          {isCustom && onDeleteCustomPreset && (
            <button
              onClick={() => onDeleteCustomPreset(p.id)}
              className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-600 border border-rose-500/40 text-rose-300 hover:text-white transition"
              title="Bu özel frekansı sil"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="instrument-panel rounded-xl p-4 sm:p-5 flex flex-col gap-5 shadow-2xl">
      {/* Header & Primary Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-400">
            <Package size={22} />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-tech font-bold uppercase tracking-wider text-slate-100 flex flex-wrap items-center gap-2">
              <span>TAM YAZILIM KÜTÜPHANESİ &amp; FREKANS BANKASI</span>
              <span className="text-[10px] font-mono-code px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 font-bold">
                {allPresets.length} Frekans · {customPresets.length} Özel · v{SDK_METADATA.version}
              </span>
            </h2>
            <p className="text-[11px] text-slate-400 font-mono-code">
              Oluşturduğunuz frekansları ZIP olmadan doğrudan açıp kopyalayın veya sisteme uygulayın
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setLibraryViewMode('custom_frequencies');
              if (customPresets.length > 0) {
                openCopyModalForList('OLUŞTURDUĞUM FREKANSLAR', customPresets);
              }
            }}
            className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-tech font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-[0_0_16px_rgba(6,182,212,0.4)] transition-all"
          >
            <Copy size={15} />
            <span>OLUŞTURDUĞUM FREKANSLARI AÇ &amp; KOPYALA ({customPresets.length})</span>
          </button>

          <button
            onClick={handleDownloadJsonBundle}
            className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-tech font-bold text-xs flex items-center gap-1.5 transition"
          >
            <FileJson size={14} />
            <span>SDK .JSON</span>
          </button>

          <button
            onClick={() => void handleDownloadHtmlZip()}
            className="px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-tech font-bold text-xs flex items-center gap-1.5 shadow-[0_0_14px_rgba(251,191,36,0.35)] transition"
          >
            <Download size={14} />
            <span>HTML .ZIP İNDİR</span>
          </button>

          <button
            onClick={() => void handleDownloadAndroidApkZip()}
            className="px-3 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-tech font-bold text-xs flex items-center gap-1.5 shadow-[0_0_14px_rgba(34,211,238,0.35)] transition"
            title="Tam Android Gradle/Kotlin APK projesi ve otomatik GitHub APK derleyicisini indir"
          >
            <Package size={14} />
            <span>APK PROJESİ (.ZIP)</span>
          </button>

          <button
            onClick={() => handleOneClickUpdateWebUrl(SHARED_PUBLIC_WEBURL)}
            className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-tech font-bold text-xs flex items-center gap-1.5 shadow-[0_0_14px_rgba(16,185,129,0.35)] transition"
            title="Tek tıkla canlı WebURL ve URL adreslerini güncelle"
          >
            <RefreshCw size={14} />
            <span>WEBURL &amp; URL GÜNCELLE</span>
          </button>

          <button
            onClick={handleDownloadZip}
            className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-emerald-300 font-tech font-bold text-xs flex items-center gap-1.5 transition"
          >
            <Download size={14} />
            <span>KAYNAK KOD .ZIP</span>
          </button>
        </div>
      </div>

      {/* 1-Click Gmail-Free WebURL & URL Bar */}
      <div className="rounded-xl border border-cyan-500/40 bg-[#030914] p-3.5 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-tech font-bold text-cyan-300">
            <Globe size={15} />
            <span>TEK TIKLA WEBURL &amp; URL MERKEZİ (GMAİLSİZ)</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-tech font-bold">
            <button
              onClick={() => handleOneClickUpdateWebUrl()}
              className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center gap-1.5 transition"
            >
              <RefreshCw size={13} />
              <span>GÜNCELLE</span>
            </button>
            <button
              onClick={() => void handleCopySingleWebUrl()}
              className="px-3 py-1.5 rounded-lg border border-emerald-500/50 bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-200 flex items-center gap-1.5 transition"
            >
              {copiedUrlType === 'weburl' ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedUrlType === 'weburl' ? 'WEBURL KOPYALANDI' : 'WEBURL VER / KOPYALA'}</span>
            </button>
            <button
              onClick={() => void handleCopyAllUrlBundle()}
              className="px-3 py-1.5 rounded-lg border border-amber-500/50 bg-amber-950/40 hover:bg-amber-900/60 text-amber-200 flex items-center gap-1.5 transition"
            >
              {copiedUrlType === 'all' ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedUrlType === 'all' ? 'TÜM URL KOPYALANDI' : "TÜM URL'LERİ VER"}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={editableWebUrl}
            onChange={(e) => setEditableWebUrl(e.target.value)}
            placeholder={SHARED_PUBLIC_WEBURL}
            className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono-code text-cyan-200 focus:outline-none focus:border-cyan-400"
          />
          <button
            onClick={() => handleOneClickUpdateWebUrl(urlBundle.publicAppWebUrl)}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-tech font-bold text-slate-200 transition shrink-0"
          >
            VARSAYILAN CANLI URL
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px] font-mono-code">
          <div className="rounded-lg bg-slate-950 border border-slate-800 p-2 break-all text-cyan-300">
            <span className="text-slate-400 block text-[10px]">CANLI WEBURL:</span>
            {urlBundle.activeWebUrl}
          </div>
          <div className="rounded-lg bg-slate-950 border border-slate-800 p-2 break-all text-amber-300">
            <span className="text-slate-400 block text-[10px]">HTML ZIP URL:</span>
            {urlBundle.htmlZipPackageUrl}
          </div>
          <div className="rounded-lg bg-slate-950 border border-slate-800 p-2 break-all text-emerald-300">
            <span className="text-slate-400 block text-[10px]">ANDROİD APK PROJESİ URL:</span>
            {urlBundle.androidApkProjectUrl}
          </div>
          <div className="rounded-lg bg-slate-950 border border-slate-800 p-2 break-all text-sky-300">
            <span className="text-slate-400 block text-[10px]">WEBURL APK BAŞLATICI:</span>
            {urlBundle.webUrlApkLauncherUrl}
          </div>
        </div>

        {urlNotice && (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-3 py-1.5 text-[11px] font-mono-code text-emerald-300 break-words">
            {urlNotice}
          </div>
        )}
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-code">
        <div className="p-3 rounded-xl bg-[#030710] border border-emerald-500/30">
          <span className="text-[10px] text-slate-500 block">OLUŞTURDUĞUM FREKANSLAR</span>
          <span className="text-xl font-bold text-emerald-400">{customPresets.length} Adet</span>
        </div>
        <div className="p-3 rounded-xl bg-[#030710] border border-slate-800">
          <span className="text-[10px] text-slate-500 block">TOPLAM FREKANS BANKASI</span>
          <span className="text-xl font-bold text-cyan-400">{allPresets.length} Adet</span>
        </div>
        <div className="p-3 rounded-xl bg-[#030710] border border-slate-800">
          <span className="text-[10px] text-slate-500 block">PAKETLENEN DOSYA SAYISI</span>
          <span className="text-xl font-bold text-amber-400">{files.length} Dosya</span>
        </div>
        <div className="p-3 rounded-xl bg-[#030710] border border-slate-800">
          <span className="text-[10px] text-slate-500 block">TOPLAM KAYNAK KOD SATIRI</span>
          <span className="text-sm font-bold text-slate-100 mt-1 block">
            {totalStats.totalLines.toLocaleString('tr-TR')} Satır
          </span>
        </div>
      </div>

      {/* View Mode Selector: Created Frequencies | All Frequencies | Source Files */}
      <div className="flex flex-wrap items-center gap-2 bg-[#02050b] p-1.5 rounded-xl border border-slate-800">
        <button
          onClick={() => setLibraryViewMode('custom_frequencies')}
          className={`flex-1 min-w-[200px] py-2 px-4 rounded-lg font-tech font-bold text-xs flex items-center justify-center gap-2 transition ${
            libraryViewMode === 'custom_frequencies'
              ? 'bg-emerald-500 text-slate-950 shadow-[0_0_12px_rgba(16,185,129,0.35)]'
              : 'text-slate-300 hover:text-white hover:bg-slate-900'
          }`}
        >
          <Sparkles size={16} />
          <span>OLUŞTURDUĞUM FREKANSLAR ({customPresets.length})</span>
        </button>

        <button
          onClick={() => setLibraryViewMode('frequency_bank')}
          className={`flex-1 min-w-[200px] py-2 px-4 rounded-lg font-tech font-bold text-xs flex items-center justify-center gap-2 transition ${
            libraryViewMode === 'frequency_bank'
              ? 'bg-cyan-500 text-slate-950 shadow-[0_0_12px_rgba(6,182,212,0.35)]'
              : 'text-slate-300 hover:text-white hover:bg-slate-900'
          }`}
        >
          <BookOpen size={16} />
          <span>KÜTÜPHANE FREKANS BANKASI ({allPresets.length})</span>
        </button>

        <button
          onClick={() => setLibraryViewMode('source_files')}
          className={`flex-1 min-w-[200px] py-2 px-4 rounded-lg font-tech font-bold text-xs flex items-center justify-center gap-2 transition ${
            libraryViewMode === 'source_files'
              ? 'bg-amber-400 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <FolderTree size={16} />
          <span>KAYNAK KOD DOSYALARI ({files.length})</span>
        </button>
      </div>

      {libraryViewMode === 'custom_frequencies' ? (
        /* User-Created Frequencies Panel: Open & Copy directly without ZIP */
        <div className="bg-[#030710] border border-emerald-500/30 rounded-xl p-4 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-tech font-bold text-emerald-300">
              <Sparkles size={16} />
              <span>
                OLUŞTURDUĞUM ÖZEL FREKANSLAR ({filteredCustomPresets.length} / {customPresets.length})
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onOpenCreateModal && (
                <button
                  onClick={onOpenCreateModal}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-tech font-bold text-xs flex items-center gap-1.5 transition"
                >
                  <Plus size={14} />
                  <span>YENİ FREKANS OLUŞTUR</span>
                </button>
              )}

              <div className="relative w-full sm:w-64">
                <Search size={14} className="absolute left-2.5 top-2.5 text-slate-500" />
                <input
                  type="text"
                  value={freqSearch}
                  onChange={(e) => setFreqSearch(e.target.value)}
                  placeholder="Oluşturulan frekanslarda ara..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono-code text-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          {filteredCustomPresets.length > 0 && (
            <div className="p-3 rounded-xl bg-slate-950/90 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-2.5">
              <div className="text-[11px] font-mono-code text-slate-300">
                <span className="text-emerald-300 font-bold">AÇ &amp; KOPYALA MERKEZİ:</span>{' '}
                <span>
                  ZIP indirmeden oluşturduğunuz <b>{filteredCustomPresets.length}</b> frekansı açıp panoya kopyalayabilirsiniz.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-tech font-bold">
                <button
                  onClick={() =>
                    openCopyModalForList('OLUŞTURDUĞUM FREKANSLAR', filteredCustomPresets)
                  }
                  className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center gap-1.5 transition"
                >
                  <Eye size={13} />
                  <span>HEPSİNİ AÇ &amp; KOPYALA</span>
                </button>

                <button
                  onClick={() =>
                    void handleCopyPresetListDirect(
                      filteredCustomPresets,
                      'OLUŞTURDUĞUM FREKANSLAR',
                      'custom_all'
                    )
                  }
                  className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition ${
                    copiedBulkKey === 'custom_all'
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-emerald-950/60 hover:bg-emerald-900/70 border-emerald-500/50 text-emerald-200'
                  }`}
                >
                  {copiedBulkKey === 'custom_all' ? <Check size={13} /> : <Copy size={13} />}
                  <span>
                    {copiedBulkKey === 'custom_all' ? 'TÜMÜ KOPYALANDI' : 'TEK TIKLA KOPYALA'}
                  </span>
                </button>

                <button
                  onClick={() => handleDownloadFrequenciesTxt(filteredCustomPresets)}
                  className="px-2.5 py-1.5 rounded-lg border border-amber-500/40 bg-amber-950/40 hover:bg-amber-900/60 text-amber-200 flex items-center gap-1.5 transition"
                >
                  <FileText size={13} />
                  <span>.TXT</span>
                </button>
              </div>
            </div>
          )}

          {customPresets.length === 0 ? (
            <div className="p-8 rounded-xl bg-slate-950/70 border border-dashed border-slate-700 text-center flex flex-col items-center gap-3">
              <Sparkles size={28} className="text-emerald-400" />
              <div>
                <h3 className="text-sm font-tech font-bold text-slate-200">
                  Henüz özel frekans oluşturmadınız
                </h3>
                <p className="text-xs font-mono-code text-slate-400 mt-1 max-w-md">
                  Yeni bir frekans oluşturduğunuzda burada otomatik kaydedilir. Oluşturduğunuz frekansları ZIP olmadan doğrudan açıp kopyalayabilirsiniz.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                {onOpenCreateModal && (
                  <button
                    onClick={onOpenCreateModal}
                    className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-tech font-bold text-xs flex items-center gap-1.5 transition"
                  >
                    <Plus size={15} />
                    <span>HEMEN YENİ FREKANS OLUŞTUR</span>
                  </button>
                )}
                <button
                  onClick={() => setLibraryViewMode('frequency_bank')}
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-cyan-300 font-tech font-bold text-xs flex items-center gap-1.5 transition"
                >
                  <BookOpen size={15} />
                  <span>KÜTÜPHANE FREKANSLARINI AÇ &amp; KOPYALA</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="max-h-[500px] overflow-y-auto space-y-2 pr-1">
              {filteredCustomPresets.map((p, idx) => renderFrequencyRow(p, idx, true))}
            </div>
          )}
        </div>
      ) : libraryViewMode === 'source_files' ? (
        /* Split Pane: File Explorer + Source Code Viewer */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[480px]">
          {/* Left: File Explorer */}
          <div className="lg:col-span-4 bg-[#030710] border border-slate-800 rounded-xl p-3 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-xs font-tech font-bold text-slate-200">
              <FolderTree size={16} className="text-emerald-400" />
              <span>KÜTÜPHANE DOSYA AĞACI ({filteredFiles.length})</span>
            </div>

            {/* Search */}
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-2.5 text-slate-500" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Dosya ara (ör. terraEngine, Detector)..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono-code text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Group Filter Chips */}
            <div className="flex flex-wrap gap-1 text-[10px] font-tech font-bold">
              {[
                { id: 'all', label: 'TÜMÜ' },
                { id: 'lib', label: 'SDK / LIB' },
                { id: 'components', label: 'BİLEŞENLER' },
                { id: 'services', label: 'SERVİSLER' },
                { id: 'data_types', label: 'VERİ & TİP' },
                { id: 'config', label: 'YAPILANDIRMA' },
              ].map((grp) => (
                <button
                  key={grp.id}
                  onClick={() => setSelectedGroup(grp.id as typeof selectedGroup)}
                  className={`px-2 py-1 rounded transition ${
                    selectedGroup === grp.id
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {grp.label}
                </button>
              ))}
            </div>

            {/* File List */}
            <div className="flex-1 overflow-y-auto max-h-[380px] space-y-1 pr-1">
              {filteredFiles.map((file) => {
                const isSelected = activeFile?.path === file.path;
                return (
                  <button
                    key={file.path}
                    onClick={() => setSelectedFilePath(file.path)}
                    className={`w-full text-left px-2.5 py-2 rounded-lg text-[11px] font-mono-code flex items-center justify-between gap-2 transition ${
                      isSelected
                        ? 'bg-emerald-950/70 border border-emerald-500/50 text-emerald-300'
                        : 'bg-slate-950/60 border border-transparent hover:border-slate-800 text-slate-300'
                    }`}
                  >
                    <span className="truncate flex items-center gap-1.5">
                      <FileCode2 size={13} className="shrink-0 text-cyan-400" />
                      <span className="truncate">{file.path}</span>
                    </span>
                    <span className="text-[9px] text-slate-500 shrink-0">{file.lines}L</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Code Viewer */}
          <div className="lg:col-span-8 bg-[#02050b] border border-slate-800 rounded-xl flex flex-col overflow-hidden">
            {activeFile && (
              <>
                <div className="px-3.5 py-2.5 bg-[#050a14] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-mono-code">
                    <Terminal size={14} className="text-emerald-400" />
                    <span className="text-slate-100 font-bold">{activeFile.path}</span>
                    <span className="text-[10px] text-slate-500">
                      ({activeFile.lines} satır · {(activeFile.bytes / 1024).toFixed(1)} KB)
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => void handleCopyCode(activeFile.path, activeFile.content)}
                      className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-tech font-bold flex items-center gap-1.5 transition"
                    >
                      {copiedPath === activeFile.path ? (
                        <>
                          <Check size={13} className="text-emerald-400" />
                          <span className="text-emerald-400">KOPYALANDI</span>
                        </>
                      ) : (
                        <>
                          <Copy size={13} />
                          <span>KODU KOPYALA</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => handleDownloadSingleFile(activeFile)}
                      className="px-2.5 py-1 rounded bg-cyan-950/70 hover:bg-cyan-900/70 border border-cyan-500/40 text-cyan-300 text-[11px] font-tech font-bold flex items-center gap-1.5 transition"
                    >
                      <Download size={13} />
                      <span>DOSYAYI İNDİR</span>
                    </button>
                  </div>
                </div>

                <pre className="p-3.5 text-[11px] leading-relaxed font-mono-code text-slate-300 overflow-auto max-h-[430px] select-text">
                  <code>{activeFile.content}</code>
                </pre>
              </>
            )}
          </div>
        </div>
      ) : (
        /* Library Frequency Bank Viewer */
        <div className="bg-[#030710] border border-slate-800 rounded-xl p-4 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-tech font-bold text-cyan-300">
              <BookOpen size={16} />
              <span>
                KÜTÜPHANE KAYITLI FREKANS BANKASI ({filteredPresetsBank.length} / {allPresets.length})
              </span>
            </div>

            {/* Search in Frequency Bank */}
            <div className="relative w-full sm:w-72">
              <Search size={14} className="absolute left-2.5 top-2.5 text-slate-500" />
              <input
                type="text"
                value={freqSearch}
                onChange={(e) => setFreqSearch(e.target.value)}
                placeholder="Frekans adı ara (ör. Roma, Altın, Küp, Lahit)..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono-code text-slate-200 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {/* Frekans Açma & Kopyalama Araç Çubuğu */}
          <div className="p-3 rounded-xl bg-slate-950/90 border border-cyan-500/40 flex flex-wrap items-center justify-between gap-2.5">
            <div className="text-[11px] font-mono-code text-slate-300">
              <span className="text-cyan-300 font-bold">FREKANS AÇ &amp; KOPYALA MERKEZİ:</span>{' '}
              <span>
                Seçili liste (<b>{filteredPresetsBank.length} frekans</b>) ZIP olmadan açılabilir ve kopyalanabilir:
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-tech font-bold">
              <button
                onClick={() =>
                  openCopyModalForList('KÜTÜPHANE FREKANS LİSTESİ', filteredPresetsBank)
                }
                className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center gap-1.5 shadow-[0_0_12px_rgba(6,182,212,0.35)] transition"
              >
                <Eye size={13} />
                <span>LİSTEYİ AÇ &amp; KOPYALA</span>
              </button>
              <button
                onClick={() =>
                  void handleCopyPresetListDirect(
                    filteredPresetsBank,
                    'KÜTÜPHANE FREKANS LİSTESİ',
                    'bank_all'
                  )
                }
                className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 transition ${
                  copiedBulkKey === 'bank_all'
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                    : 'border-emerald-500/50 bg-emerald-950/50 hover:bg-emerald-900/70 text-emerald-200'
                }`}
              >
                {copiedBulkKey === 'bank_all' ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedBulkKey === 'bank_all' ? 'KOPYALANDI' : 'PANOYA KOPYALA'}</span>
              </button>
              <button
                onClick={() => handleDownloadFrequenciesTxt(filteredPresetsBank)}
                className="px-2.5 py-1.5 rounded-lg border border-amber-500/50 bg-amber-950/50 hover:bg-amber-900/70 text-amber-200 flex items-center gap-1.5 transition"
              >
                <FileText size={13} />
                <span>.TXT</span>
              </button>
              <button
                onClick={() => handleDownloadFrequenciesCsv(filteredPresetsBank)}
                className="px-2.5 py-1.5 rounded-lg border border-emerald-500/40 bg-slate-900 hover:bg-slate-800 text-emerald-300 flex items-center gap-1.5 transition"
              >
                <FileSpreadsheet size={13} />
                <span>.CSV</span>
              </button>
              <button
                onClick={() => handleDownloadFrequenciesJson(filteredPresetsBank)}
                className="px-2.5 py-1.5 rounded-lg border border-cyan-500/40 bg-slate-900 hover:bg-slate-800 text-cyan-300 flex items-center gap-1.5 transition"
              >
                <FileJson size={13} />
                <span>.JSON</span>
              </button>
            </div>
          </div>

          {/* Category Filter Chips for Frequency Bank */}
          <div className="flex flex-wrap gap-1.5 text-[11px] font-tech font-bold">
            {[
              { id: 'all', name: 'TÜM KATEGORİLER' },
              { id: 'custom_created', name: `★ OLUŞTURDUĞUM (${customPresets.length})` },
              { id: 'soymetal', name: '✨ SOYMETALLER' },
              { id: 'altin', name: 'ALTIN' },
              { id: 'gumus', name: 'GÜMÜŞ' },
              { id: 'kup_defineler', name: 'KÜP & KAZAN' },
              { id: 'heykel', name: 'HEYKEL & KÜLÇE' },
              { id: 'lahit_mezar', name: 'LAHİT & MEZAR' },
              { id: 'tarihi_donem', name: 'KALE, KİLİSE & KİTABELER' },
              { id: 'bosluk_oda_tunel', name: 'BOŞLUK ODA & TÜMÜLÜS' },
              { id: 'kuyu_yapilar', name: 'KUYU & SARNIÇ' },
              { id: 'mucevher', name: 'MÜCEVHER' },
            ].map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCatFilter(cat.id)}
                className={`px-3 py-1 rounded-lg transition ${
                  selectedCatFilter === cat.id
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Frequency Table / Grid */}
          <div className="max-h-[500px] overflow-y-auto space-y-2 pr-1">
            {filteredPresetsBank.map((p, idx) =>
              renderFrequencyRow(p, idx, customPresetIdSet.has(p.id))
            )}
          </div>
        </div>
      )}

      {/* Modal: Frekans Aç & Kopyala Penceresi (ZIP olmadan doğrudan görüntüle & kopyala) */}
      {copyDialog && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="instrument-panel rounded-xl max-w-2xl w-full border border-cyan-500/60 p-5 shadow-[0_0_40px_rgba(6,182,212,0.28)] flex flex-col gap-4 max-h-[90vh]">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm sm:text-base font-tech font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
                  <Eye size={18} />
                  <span>{copyDialog.title} — AÇ &amp; KOPYALA</span>
                </h3>
                <p className="text-[11px] text-slate-400 font-mono-code mt-0.5">
                  {copyDialog.presets.length} frekans kaydı · Metni seçebilir veya tek tıkla panoya kopyalayabilirsiniz
                </p>
              </div>
              <button
                onClick={() => setCopyDialog(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X size={18} />
              </button>
            </div>

            {copyDialog.singlePreset && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono-code">
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">FREKANS</span>
                  <span className="text-emerald-300 font-bold">
                    {copyDialog.singlePreset.frequency} {copyDialog.singlePreset.frequencyUnit}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">NORMALİZE</span>
                  <span className="text-cyan-300 font-bold">
                    {normalizeFrequencyToKhz(
                      copyDialog.singlePreset.frequency,
                      copyDialog.singlePreset.frequencyUnit
                    )}{' '}
                    kHz
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">DERİNLİK</span>
                  <span className="text-amber-300 font-bold">
                    {copyDialog.singlePreset.depthRange}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block text-[10px]">DALGA / FE</span>
                  <span className="text-slate-200 font-bold">
                    {copyDialog.singlePreset.signalWave} / Fe:{copyDialog.singlePreset.feIndex}
                  </span>
                </div>
              </div>
            )}

            {/* Copy Format Switcher */}
            <div className="flex flex-wrap gap-1.5 text-[11px] font-tech font-bold">
              {(
                [
                  { id: 'text', label: 'OKUNABİLİR METİN' },
                  { id: 'freq_only', label: 'SADECE FREKANSLAR' },
                  { id: 'json', label: 'JSON FORMATI' },
                  { id: 'csv', label: 'CSV / TABLO' },
                ] as const
              ).map((fmt) => (
                <button
                  key={fmt.id}
                  onClick={() => {
                    setCopyModalFormat(fmt.id);
                    setDialogCopied(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg border transition ${
                    copyModalFormat === fmt.id
                      ? 'bg-cyan-500 border-cyan-400 text-slate-950'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-900'
                  }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>

            {/* Selectable Preview Textarea */}
            <textarea
              readOnly
              value={dialogFormattedContent}
              onFocus={(e) => e.currentTarget.select()}
              rows={11}
              className="w-full p-3 rounded-xl bg-[#02050b] border border-slate-700 text-xs font-mono-code text-emerald-200 leading-relaxed focus:outline-none focus:border-cyan-400 select-all resize-y"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {copyDialog.singlePreset && onSelectPreset && (
                  <button
                    onClick={() => {
                      onSelectPreset(copyDialog.singlePreset!);
                      audioSynth.playDit(1320, 0.06, 2, 0.04, 'sine');
                      setCopyDialog(null);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-500/50 font-tech font-bold text-xs flex items-center gap-1.5 transition"
                  >
                    <Play size={14} />
                    <span>SİSTEME UYGULA</span>
                  </button>
                )}

                <button
                  onClick={() => handleDownloadFrequenciesTxt(copyDialog.presets)}
                  className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-tech font-bold text-xs flex items-center gap-1.5 transition"
                >
                  <FileText size={14} />
                  <span>.TXT İNDİR</span>
                </button>
              </div>

              <button
                onClick={() => void handleCopyDialogText()}
                className={`px-5 py-2 rounded-lg font-tech font-bold text-xs uppercase tracking-wider flex items-center gap-2 transition ${
                  dialogCopied
                    ? 'bg-emerald-500 text-slate-950 shadow-[0_0_18px_rgba(16,185,129,0.5)]'
                    : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-[0_0_16px_rgba(6,182,212,0.4)]'
                }`}
              >
                {dialogCopied ? <Check size={15} /> : <Copy size={15} />}
                <span>{dialogCopied ? 'PANOYA KOPYALANDI' : 'PANOYA KOPYALA'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SDK Quick Usage Footer */}
      <div className="p-3 rounded-lg bg-[#040812] border border-slate-800 text-[11px] font-mono-code text-slate-400 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers size={14} className="text-emerald-400 shrink-0" />
          <span>
            <b className="text-slate-200">Kütüphane Derleme Komutu:</b>{' '}
            <code className="text-emerald-300">npm run build:lib</code> →{' '}
            <code className="text-cyan-300">dist-lib/terra-rf-9000-sdk.es.js</code> &amp;{' '}
            <code className="text-cyan-300">dist-lib/terra-rf-9000-sdk.cjs.js</code>
          </span>
        </div>
        <span className="text-amber-300">
          Oluşturduğunuz frekanslar tarayıcı hafızasında saklanır ve doğrudan açılıp kopyalanabilir.
        </span>
      </div>
    </div>
  );
};
