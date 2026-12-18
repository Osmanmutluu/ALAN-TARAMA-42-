import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Copy,
  Check,
  Download,
  FileCode2,
  FileJson,
  Globe,
  HardDriveDownload,
  Monitor,
  Package,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { copyTextToClipboard } from '../lib/clipboard';
import { buildZipBlob } from '../lib/zipBuilder';
import { buildAndroidApkProjectFiles } from '../lib/androidApkBuilder';
import {
  BLOCKED_GOOGLE_DOMAINS,
  SHARED_PUBLIC_WEBURL,
  WEBURL_UPDATED_EVENT,
  WebUrlEndpointBundle,
  buildApkApiJson,
  buildWebUrlLauncherHtml,
  formatAllUrlsSummary,
  loadSavedWebUrlState,
  sanitizeWebUrl,
  saveAndBroadcastWebUrlState,
} from '../lib/webUrlConfig';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [swStatus, setSwStatus] = useState<'checking' | 'ready' | 'unsupported'>('checking');
  const [cacheMessage, setCacheMessage] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'weburl' | 'all' | null>(null);
  const [downloadingHtml, setDownloadingHtml] = useState(false);
  const [downloadingHtmlZip, setDownloadingHtmlZip] = useState(false);
  const [downloadingApkZip, setDownloadingApkZip] = useState(false);

  const [urlBundle, setUrlBundle] = useState<WebUrlEndpointBundle>(() => loadSavedWebUrlState());
  const [customWebUrl, setCustomWebUrl] = useState<string>(() => loadSavedWebUrlState().activeWebUrl);
  const [customTargetUrl, setCustomTargetUrl] = useState<string>(() => loadSavedWebUrlState().targetUrl);

  const [platformTab, setPlatformTab] = useState<'android' | 'desktop' | 'ios'>(() => {
    if (typeof navigator !== 'undefined') {
      const ua = navigator.userAgent.toLowerCase();
      if (/iphone|ipad|ipod/.test(ua)) return 'ios';
      if (/android/.test(ua)) return 'android';
    }
    return 'android';
  });

  useEffect(() => {
    if (isIOS) setPlatformTab('ios');
    else if (isAndroid) setPlatformTab('android');
  }, [isIOS, isAndroid]);

  useEffect(() => {
    const syncHandler = () => {
      const next = loadSavedWebUrlState();
      setUrlBundle(next);
      setCustomWebUrl(next.activeWebUrl);
      setCustomTargetUrl(next.targetUrl);
    };
    window.addEventListener(WEBURL_UPDATED_EVENT, syncHandler);
    return () => window.removeEventListener(WEBURL_UPDATED_EVENT, syncHandler);
  }, []);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) {
      setSwStatus('unsupported');
      return;
    }
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        setSwStatus(reg ? 'ready' : 'checking');
      })
      .catch(() => setSwStatus('checking'));
  }, []);

  if (isInstalled) {
    return (
      <span className="hidden sm:inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-950/50 px-2 py-0.5 text-[10px] font-tech font-bold text-emerald-300">
        <CheckCircle2 size={11} />
        <span>KURULU UYGULAMA</span>
      </span>
    );
  }

  const resolvedWebUrl = sanitizeWebUrl(customWebUrl, SHARED_PUBLIC_WEBURL);
  const resolvedTargetUrl = sanitizeWebUrl(customTargetUrl, urlBundle.standaloneHtmlUrl);

  const activeBundle: WebUrlEndpointBundle = {
    ...urlBundle,
    activeWebUrl: resolvedWebUrl,
    targetUrl: resolvedTargetUrl,
  };

  const handleOneClickUpdateUrls = (overrideWebUrl?: string, overrideTargetUrl?: string) => {
    const updated = saveAndBroadcastWebUrlState(
      overrideWebUrl ?? customWebUrl,
      overrideTargetUrl ?? customTargetUrl
    );
    setUrlBundle(updated);
    setCustomWebUrl(updated.activeWebUrl);
    setCustomTargetUrl(updated.targetUrl);
    setCacheMessage(
      `WebURL ve URL güncellendi: ${updated.activeWebUrl} (HTML ZIP, WebURL APK ve JSON dosyalarına otomatik işlendi).`
    );
  };

  const handlePrimaryClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuideModal(true);
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const fetchStandaloneHtmlContent = async () => {
    if (window.location.protocol.startsWith('http')) {
      const res = await fetch('/terra-rf-9000-standalone.html');
      if (res.ok) {
        return await res.text();
      }
    }
    return `<!doctype html>\n${document.documentElement.outerHTML}`;
  };

  const handleDownloadStandaloneHtml = async () => {
    setDownloadingHtml(true);
    setCacheMessage(null);
    try {
      const htmlContent = await fetchStandaloneHtmlContent();
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      triggerDownload(blob, 'TERRA-RF-9000-PRO-BAGIMSIZ.html');
      setCacheMessage(
        'Gmail / Google hesabı gerektirmeyen tek dosya HTML APK paketi indirildi! Doğrudan çevrimdışı açabilirsiniz.'
      );
    } catch {
      setCacheMessage('Tek dosya HTML hazırlanırken hata oluştu. HTML ZIP İNDİR (.ZIP) ile indirebilirsiniz.');
    } finally {
      setDownloadingHtml(false);
    }
  };

  const handleDownloadHtmlZip = async () => {
    setDownloadingHtmlZip(true);
    setCacheMessage(null);
    try {
      const updated = saveAndBroadcastWebUrlState(resolvedWebUrl, resolvedTargetUrl);
      setUrlBundle(updated);
      const htmlContent = await fetchStandaloneHtmlContent();
      const apiConfigJson = buildApkApiJson(updated.activeWebUrl, updated.targetUrl);
      const webUrlLauncherHtml = buildWebUrlLauncherHtml(updated.activeWebUrl, updated.targetUrl);
      const urlSummaryTxt = formatAllUrlsSummary(updated);
      const zipReadme = `TERRA-RF 9000 PRO — ZIP HTML PAKETİ (GMAİLSİZ & ÇEVRİMDIŞI)
Aktif WebURL: ${updated.activeWebUrl}
Hedef URL: ${updated.targetUrl}

İçerik:
1. index.html — Çevrimdışı ve Gmailsiz tam bağımsız HTML yazılımı
2. terra-rf-9000-standalone.html — Web2Apk / WebView uyumlu HTML dosyası
3. terra-rf-9000-weburl.html — Gmailsiz ve URL güncellemeli WebURL APK başlatıcısı
4. apk-api-manifest.json — Ücretsiz açık API yapılandırması (82 uydu, sıfır Gmail/kredi kartı)
5. WEBURL_VE_URL_ADRESLERI.txt — Tüm güncel WebURL ve doğrudan URL listesi
`;

      const zipBlob = buildZipBlob([
        { path: 'index.html', content: htmlContent },
        { path: 'terra-rf-9000-standalone.html', content: htmlContent },
        { path: 'terra-rf-9000-weburl.html', content: webUrlLauncherHtml },
        { path: 'apk-api-manifest.json', content: apiConfigJson },
        { path: 'WEBURL_VE_URL_ADRESLERI.txt', content: urlSummaryTxt },
        { path: 'OKU_KULLANIM.txt', content: zipReadme },
      ]);

      triggerDownload(zipBlob, 'TERRA-RF-9000-HTML-PAKETI.zip');
      setCacheMessage(
        `Güncel WebURL (${updated.activeWebUrl}) ve tüm URL adresleriyle TERRA-RF-9000-HTML-PAKETI.zip indirildi!`
      );
    } catch {
      setCacheMessage('ZIP HTML paketi hazırlanırken hata oluştu.');
    } finally {
      setDownloadingHtmlZip(false);
    }
  };

  const handleDownloadWebUrlLauncher = () => {
    const updated = saveAndBroadcastWebUrlState(resolvedWebUrl, resolvedTargetUrl);
    setUrlBundle(updated);
    const html = buildWebUrlLauncherHtml(updated.activeWebUrl, updated.targetUrl);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    triggerDownload(blob, 'TERRA-RF-9000-WEBURL-APK.html');
    setCacheMessage(
      `Güncel WebURL (${updated.activeWebUrl}) ile Gmailsiz WebURL APK başlatıcı (.HTML) indirildi!`
    );
  };

  const handleDownloadApkApiConfig = () => {
    const updated = saveAndBroadcastWebUrlState(resolvedWebUrl, resolvedTargetUrl);
    setUrlBundle(updated);
    const json = buildApkApiJson(updated.activeWebUrl, updated.targetUrl);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    triggerDownload(blob, 'terra-rf-9000-apk-api.json');
    setCacheMessage(
      'Güncel WebURL ve URL adreslerini içeren APK API yapılandırma dosyası (.JSON) indirildi.'
    );
  };

  const handleDownloadAndroidApkProject = async () => {
    setDownloadingApkZip(true);
    setCacheMessage(null);
    try {
      const updated = saveAndBroadcastWebUrlState(resolvedWebUrl, resolvedTargetUrl);
      setUrlBundle(updated);
      const htmlContent = await fetchStandaloneHtmlContent();
      const projectFiles = buildAndroidApkProjectFiles(htmlContent, updated);
      const zipBlob = buildZipBlob(projectFiles);

      triggerDownload(zipBlob, 'TERRA-RF-9000-ANDROID-APK-PROJESI.zip');
      setCacheMessage(
        'Tam Android Studio / GitHub APK projesi (Gradle, MainActivity.kt, izinler, ikon, GitHub Actions APK derleyici) paketlenip indirildi!'
      );
    } catch {
      setCacheMessage('APK proje paketi oluşturulurken hata oluştu.');
    } finally {
      setDownloadingApkZip(false);
    }
  };

  const handlePrepareOfflineCache = async () => {
    if (!('serviceWorker' in navigator) || !window.location.protocol.startsWith('http')) {
      setCacheMessage('Yerel HTML dosya modunda zaten tamamen çevrimdışı çalışıyorsunuz.');
      return;
    }
    try {
      const reg = await navigator.serviceWorker.register('/sw.js');
      await reg.update();
      setSwStatus('ready');
      setCacheMessage('Çevrimdışı saha önbelleği güncellendi ve kurulum için hazır!');
    } catch {
      setCacheMessage('Önizleme penceresi nedeniyle önbellek sınırlı; HTML ZIP İNDİR ile bağımsız kullanabilirsiniz.');
    }
  };

  const handleCopyWebUrl = async () => {
    const ok = await copyTextToClipboard(resolvedWebUrl);
    if (ok) {
      setCopiedKey('weburl');
      setTimeout(() => setCopiedKey(null), 2500);
    }
  };

  const handleCopyAllUrls = async () => {
    const ok = await copyTextToClipboard(formatAllUrlsSummary(activeBundle));
    if (ok) {
      setCopiedKey('all');
      setTimeout(() => setCopiedKey(null), 2500);
    }
  };

  return (
    <>
      <button
        onClick={() => void handleDownloadHtmlZip()}
        disabled={downloadingHtmlZip}
        className="flex items-center gap-1 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-60 px-2.5 py-1 text-[11px] font-tech font-bold text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.35)] transition-all cursor-pointer"
        title="Gmail yönlendirmesi olmadan yazılımın çalışan HTML ZIP paketini hemen indir"
      >
        <Package size={13} />
        <span>{downloadingHtmlZip ? 'ZIP...' : 'ZIP İNDİR'}</span>
      </button>

      <button
        onClick={handlePrimaryClick}
        className="flex items-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-2.5 sm:px-3 py-1 text-[11px] font-tech font-bold text-slate-950 shadow-[0_0_14px_rgba(16,185,129,0.45)] transition-all cursor-pointer"
        title="Bağımsız Alan Tarama APK Yükle veya Çevrimdışı HTML / APK ZIP İndir"
      >
        <Download size={13} />
        <span>{isInstallable ? 'APK YÜKLE (TEK TIK)' : 'APK YÜKLE / BAĞIMSIZ KUR'}</span>
      </button>

      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-xl border border-emerald-500/40 bg-[#080e18] p-4 sm:p-5 shadow-2xl text-slate-200 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-tech font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-2 break-words">
                <HardDriveDownload size={17} className="shrink-0" />
                <span>BAĞIMSIZ ALAN TARAMA APK YÜKLEME &amp; KURULUMU</span>
              </h3>
              <button
                onClick={() => setShowGuideModal(false)}
                className="p-1 text-slate-400 hover:text-white rounded"
                aria-label="Kapat"
              >
                <X size={16} />
              </button>
            </div>

            {/* Zero-Gmail / Zero-Billing Guarantee Banner */}
            <div className="mt-3 rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-2.5 text-[11px] font-mono-code text-emerald-200 flex items-start gap-2">
              <ShieldCheck size={16} className="text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong>Gmaile Yönlendirme Yok · Ücretsiz Açık API:</strong> Tüm APK, WebURL ve ZIP HTML dosyaları Google hesabı, Gmail yönlendirmesi, Play Store ve kredi kartı olmadan çalışır.
              </span>
            </div>

            {/* 1-Click WebURL & URL Ver / Güncelle Center */}
            <div className="mt-3 rounded-xl border border-cyan-500/40 bg-slate-950/95 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[11px] font-tech font-bold uppercase text-cyan-300 flex items-center gap-1.5">
                  <Globe size={13} />
                  <span>TEK TIKLA WEBURL &amp; URL VER / GÜNCELLE</span>
                </label>
                <div className="flex flex-wrap items-center gap-1 text-[10px] font-tech font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomWebUrl(activeBundle.publicAppWebUrl);
                      setCustomTargetUrl(activeBundle.standaloneHtmlUrl);
                      handleOneClickUpdateUrls(
                        activeBundle.publicAppWebUrl,
                        activeBundle.standaloneHtmlUrl
                      );
                    }}
                    className="px-2 py-1 rounded bg-cyan-950 border border-cyan-500/40 text-cyan-200 hover:bg-cyan-900 transition"
                  >
                    CANLI WEBURL
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomWebUrl(activeBundle.webUrlApkLauncherUrl);
                      setCustomTargetUrl(activeBundle.standaloneHtmlUrl);
                      handleOneClickUpdateUrls(
                        activeBundle.webUrlApkLauncherUrl,
                        activeBundle.standaloneHtmlUrl
                      );
                    }}
                    className="px-2 py-1 rounded bg-indigo-950 border border-indigo-500/40 text-indigo-200 hover:bg-indigo-900 transition"
                  >
                    WEBURL APK URL
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomWebUrl(activeBundle.htmlZipPackageUrl);
                      setCustomTargetUrl(activeBundle.standaloneHtmlUrl);
                      handleOneClickUpdateUrls(
                        activeBundle.htmlZipPackageUrl,
                        activeBundle.standaloneHtmlUrl
                      );
                    }}
                    className="px-2 py-1 rounded bg-amber-950 border border-amber-500/40 text-amber-200 hover:bg-amber-900 transition"
                  >
                    HTML ZIP URL
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomWebUrl('./terra-rf-9000-standalone.html');
                      setCustomTargetUrl('./terra-rf-9000-standalone.html');
                      handleOneClickUpdateUrls(
                        './terra-rf-9000-standalone.html',
                        './terra-rf-9000-standalone.html'
                      );
                    }}
                    className="px-2 py-1 rounded bg-emerald-950 border border-emerald-500/40 text-emerald-200 hover:bg-emerald-900 transition"
                  >
                    YEREL APK İÇİ
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div>
                  <span className="text-[10px] font-mono-code text-slate-400 block mb-0.5">
                    Ana WebURL Adresi (Gmaile yönlendirmez):
                  </span>
                  <input
                    type="text"
                    value={customWebUrl}
                    onChange={(e) => setCustomWebUrl(e.target.value)}
                    placeholder={SHARED_PUBLIC_WEBURL}
                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs font-mono-code text-cyan-200 focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <span className="text-[10px] font-mono-code text-slate-400 block mb-0.5">
                    Doğrudan Uygulama / HTML Hedef URL:
                  </span>
                  <input
                    type="text"
                    value={customTargetUrl}
                    onChange={(e) => setCustomTargetUrl(e.target.value)}
                    placeholder={activeBundle.standaloneHtmlUrl}
                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs font-mono-code text-emerald-200 focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              {/* 1-Click Update & Copy URL Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleOneClickUpdateUrls()}
                  className="w-full rounded-lg bg-cyan-500 hover:bg-cyan-400 py-2 px-2.5 text-[11px] font-tech font-bold uppercase text-slate-950 flex items-center justify-center gap-1.5 shadow-[0_0_12px_rgba(6,182,212,0.35)] transition"
                >
                  <RefreshCw size={13} />
                  <span>WEBURL &amp; URL GÜNCELLE</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopyWebUrl()}
                  className="w-full rounded-lg border border-emerald-500/60 bg-emerald-950/50 hover:bg-emerald-900/60 py-2 px-2.5 text-[11px] font-tech font-bold uppercase text-emerald-200 flex items-center justify-center gap-1.5 transition"
                >
                  {copiedKey === 'weburl' ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedKey === 'weburl' ? 'WEBURL KOPYALANDI' : 'WEBURL VER / KOPYALA'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopyAllUrls()}
                  className="w-full rounded-lg border border-amber-500/60 bg-amber-950/40 hover:bg-amber-900/60 py-2 px-2.5 text-[11px] font-tech font-bold uppercase text-amber-200 flex items-center justify-center gap-1.5 transition"
                >
                  {copiedKey === 'all' ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedKey === 'all' ? 'TÜM URL KOPYALANDI' : "TÜM URL'LERİ VER"}</span>
                </button>
              </div>

              {/* Readable Live URL Summary Box */}
              <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5 text-[11px] font-mono-code space-y-1">
                <div className="break-all text-cyan-300">
                  <strong className="text-slate-400">WebURL: </strong>
                  {resolvedWebUrl}
                </div>
                <div className="break-all text-emerald-300">
                  <strong className="text-slate-400">ZIP URL: </strong>
                  {activeBundle.htmlZipPackageUrl}
                </div>
                <div className="break-all text-amber-300">
                  <strong className="text-slate-400">APK WebURL: </strong>
                  {activeBundle.webUrlApkLauncherUrl}
                </div>
              </div>
            </div>

            {/* Standalone Google-Free Downloads */}
            <div className="mt-3 rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-3 space-y-2.5">
              <p className="text-[11px] font-tech font-bold uppercase text-emerald-300">
                Bağımsız Alan Tarama APK &amp; Çevrimdışı Kurulum Dosyaları:
              </p>

              <button
                onClick={handleDownloadAndroidApkProject}
                disabled={downloadingApkZip}
                className="w-full rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-400 hover:brightness-105 disabled:opacity-60 py-2.5 px-3 text-xs font-tech font-bold uppercase text-slate-950 flex items-center justify-center gap-2 shadow-[0_0_16px_rgba(16,185,129,0.45)] transition"
              >
                <Smartphone size={15} />
                <span>
                  {downloadingApkZip
                    ? 'ANDROİD APK PROJESİ PAKETLENİYOR...'
                    : 'ANDROİD APK PROJESİ İNDİR (.ZIP — HAZIR GRADLE & GİTHUB APK)'}
                </span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  onClick={handleDownloadStandaloneHtml}
                  disabled={downloadingHtml}
                  className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 py-2.5 px-3 text-xs font-tech font-bold uppercase text-white flex items-center justify-center gap-2 shadow-[0_0_14px_rgba(16,185,129,0.3)] transition"
                >
                  <FileCode2 size={15} />
                  <span>
                    {downloadingHtml
                      ? 'TEK DOSYA HTML HAZIRLANIYOR...'
                      : 'BAĞIMSIZ TEK DOSYA (.HTML)'}
                  </span>
                </button>

                <button
                  onClick={handleDownloadHtmlZip}
                  disabled={downloadingHtmlZip}
                  className="w-full rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 hover:brightness-105 disabled:opacity-60 py-2.5 px-3 text-xs font-tech font-bold uppercase text-slate-950 flex items-center justify-center gap-2 shadow-[0_0_16px_rgba(251,191,36,0.4)] transition"
                >
                  <Package size={15} />
                  <span>
                    {downloadingHtmlZip ? 'ZIP HTML HAZIRLANIYOR...' : 'HTML ZIP İNDİR (.ZIP)'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  onClick={handleDownloadWebUrlLauncher}
                  className="w-full rounded-lg border border-cyan-500/60 bg-cyan-950/40 hover:bg-cyan-900/50 py-2 px-3 text-[11px] font-tech font-bold uppercase text-cyan-200 flex items-center justify-center gap-1.5 transition"
                >
                  <Globe size={14} />
                  <span>WEBURL APK BAŞLATICI (.HTML)</span>
                </button>

                <button
                  onClick={handleDownloadApkApiConfig}
                  className="w-full rounded-lg border border-purple-500/60 bg-purple-950/40 hover:bg-purple-900/50 py-2 px-3 text-[11px] font-tech font-bold uppercase text-purple-200 flex items-center justify-center gap-1.5 transition"
                >
                  <FileJson size={14} />
                  <span>APK API YAPILANDIRMA (.JSON)</span>
                </button>
              </div>

              {/* Direct File Download Links for Mobile / WebView Browsers */}
              <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-2 text-[10px] font-mono-code flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-400">Doğrudan Bağlantılar:</span>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={activeBundle.androidApkProjectUrl}
                    download="TERRA-RF-9000-ANDROID-APK-PROJESI.zip"
                    className="text-emerald-300 underline hover:text-emerald-200"
                  >
                    APK Projesi (.zip)
                  </a>
                  <a
                    href={activeBundle.standaloneHtmlUrl}
                    download="TERRA-RF-9000-PRO-BAGIMSIZ.html"
                    className="text-cyan-300 underline hover:text-cyan-200"
                  >
                    Bağımsız (.html)
                  </a>
                  <a
                    href={activeBundle.htmlZipPackageUrl}
                    download="TERRA-RF-9000-HTML-PAKETI.zip"
                    className="text-amber-300 underline hover:text-amber-200"
                  >
                    HTML Paketi (.zip)
                  </a>
                </div>
              </div>
            </div>

            {/* Platform Tabs */}
            <div className="mt-3 grid grid-cols-3 gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800 text-[11px] font-tech font-bold">
              <button
                onClick={() => setPlatformTab('android')}
                className={`py-1.5 rounded flex items-center justify-center gap-1 transition ${
                  platformTab === 'android'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Smartphone size={12} />
                <span>ANDROİD</span>
              </button>
              <button
                onClick={() => setPlatformTab('desktop')}
                className={`py-1.5 rounded flex items-center justify-center gap-1 transition ${
                  platformTab === 'desktop'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Monitor size={12} />
                <span>BİLGİSAYAR</span>
              </button>
              <button
                onClick={() => setPlatformTab('ios')}
                className={`py-1.5 rounded flex items-center justify-center gap-1 transition ${
                  platformTab === 'ios'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Smartphone size={12} />
                <span>iPHONE / iOS</span>
              </button>
            </div>

            {/* Platform Instructions */}
            {platformTab === 'android' && (
              <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/80 p-3 text-xs font-mono-code text-slate-300 space-y-2 leading-relaxed">
                <p className="text-emerald-400 font-bold">Gmailsiz WebURL &amp; APK Yolu:</p>
                <div className="rounded bg-slate-900 border border-slate-800 px-2.5 py-1.5 text-[11px] text-cyan-300 break-all">
                  {resolvedWebUrl}
                </div>
                <p>
                  1. <strong>HTML ZIP İNDİR (.ZIP)</strong> ile tüm güncel WebURL ve Gmailsiz çevrimdışı HTML dosyalarını tek pakette indirin.
                </p>
                <p>
                  2. <code>MainActivity.kt</code> içindeki <code>TerraApkApi</code> köprüsü tüm Google/Gmail yönlendirmelerini otomatik engeller ve doğrudan yerel <code>index.html</code> dosyasını açar.
                </p>
              </div>
            )}

            {platformTab === 'desktop' && (
              <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/80 p-3 text-xs font-mono-code text-slate-300 space-y-2 leading-relaxed">
                <p className="text-emerald-400 font-bold">Windows / Mac Çevrimdışı Kurulum:</p>
                <p>
                  1. İndirdiğiniz <code>TERRA-RF-9000-HTML-PAKETI.zip</code> içindeki <code>index.html</code> dosyasına çift tıklayın; sunucusuz ve Google/Gmail bağlantısı olmadan açılır.
                </p>
                <p>
                  2. Veya Chrome/Edge adres çubuğundaki <strong>Uygulamayı yükle</strong> simgesinden masaüstü kısayolu oluşturun.
                </p>
              </div>
            )}

            {platformTab === 'ios' && (
              <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/80 p-3 text-xs font-mono-code text-slate-300 space-y-2 leading-relaxed">
                <p className="text-emerald-400 font-bold">iPhone / iPad (Safari) Kurulumu:</p>
                <p>
                  1. Güncel WebURL bağlantısını <strong>Safari</strong> tarayıcısında açın veya indirilen HTML dosyasını Dosyalar uygulamasından açın.
                </p>
                <p>
                  2. Alt çubuktaki <strong>Paylaş → Ana Ekrana Ekle</strong> seçeneğine dokunun.
                </p>
              </div>
            )}

            {/* Quick Actions */}
            <div className="mt-3 space-y-2">
              {isInstallable && (
                <button
                  onClick={install}
                  className="w-full rounded-lg bg-emerald-500 hover:bg-emerald-400 py-2 text-xs font-tech font-bold uppercase text-slate-950 flex items-center justify-center gap-2 transition"
                >
                  <Download size={14} />
                  <span>ŞİMDİ CİHAZA KUR (OTOMATİK)</span>
                </button>
              )}

              <button
                onClick={handlePrepareOfflineCache}
                className="w-full rounded-lg border border-cyan-500/50 bg-cyan-950/50 hover:bg-cyan-900/60 py-2 text-xs font-tech font-bold uppercase text-cyan-200 flex items-center justify-center gap-2 transition"
              >
                <HardDriveDownload size={14} />
                <span>
                  {swStatus === 'ready'
                    ? 'ÇEVRİMDIŞI ÖNBELLEK HAZIR (YENİLE)'
                    : 'ÇEVRİMDIŞI SAHA ÖNBELLEĞİNİ KUR'}
                </span>
              </button>

              {cacheMessage && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/40 px-3 py-2 text-[11px] font-mono-code text-emerald-300 break-words">
                  {cacheMessage}
                </div>
              )}
            </div>

            <button
              onClick={() => setShowGuideModal(false)}
              className="mt-4 w-full rounded-lg bg-slate-800 hover:bg-slate-700 py-2 text-xs font-tech font-bold uppercase text-slate-200 transition"
            >
              Kapat
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-500/95 border border-amber-300 px-3 py-1.5 text-xs font-tech font-bold text-slate-950 shadow-xl backdrop-blur-md">
      <WifiOff size={14} className="animate-pulse" />
      <span>ÇEVRİMDIŞI SAHA MODU — Önbellekteki Veriler Kullanılıyor</span>
    </div>
  );
};
