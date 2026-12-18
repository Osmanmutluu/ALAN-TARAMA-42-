export const SHARED_PUBLIC_WEBURL =
  'https://ais-pre-kujewge4we7rw2a6pgdbyq-671469952226.europe-west1.run.app';

export const BLOCKED_GOOGLE_DOMAINS = [
  'accounts.google.com',
  'mail.google.com',
  'play.google.com',
  'myaccount.google.com',
  'pay.google.com',
  'wallet.google.com',
] as const;

export const WEBURL_STORAGE_KEY = 'terra_rf_custom_weburl_v2';
export const TARGET_URL_STORAGE_KEY = 'terra_rf_custom_target_url_v2';
export const WEBURL_UPDATED_EVENT = 'terra-weburl-updated';

export interface WebUrlEndpointBundle {
  activeWebUrl: string;
  targetUrl: string;
  publicAppWebUrl: string;
  currentOriginUrl: string;
  standaloneHtmlUrl: string;
  webUrlApkLauncherUrl: string;
  htmlZipPackageUrl: string;
  androidApkProjectUrl: string;
  apkManifestJsonUrl: string;
  updatedAtIso: string;
}

export function isBlockedUrl(raw: string): boolean {
  const lower = raw.trim().toLowerCase();
  if (!lower) return false;
  const isAllowedScheme =
    lower.startsWith('http://') ||
    lower.startsWith('https://') ||
    lower.startsWith('file://') ||
    lower.startsWith('./') ||
    lower.startsWith('/');
  const hasExplicitScheme = /^[a-z][a-z0-9+.-]*:/.test(lower);
  if (hasExplicitScheme && !isAllowedScheme) return true;
  return BLOCKED_GOOGLE_DOMAINS.some((domain) => lower.includes(domain));
}

export function sanitizeWebUrl(raw: string, fallback: string): string {
  const trimmed = raw.trim();
  if (!trimmed || isBlockedUrl(trimmed)) {
    return fallback;
  }
  return trimmed;
}

export function getRuntimeBaseOrigin(): string {
  if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    return window.location.origin;
  }
  return SHARED_PUBLIC_WEBURL;
}

export function getDefaultUrlEndpoints(): Omit<
  WebUrlEndpointBundle,
  'activeWebUrl' | 'targetUrl' | 'updatedAtIso'
> {
  const origin = getRuntimeBaseOrigin();
  const baseForShare =
    origin.includes('localhost') || origin.includes('127.0.0.1')
      ? SHARED_PUBLIC_WEBURL
      : origin;

  return {
    publicAppWebUrl: SHARED_PUBLIC_WEBURL,
    currentOriginUrl: origin,
    standaloneHtmlUrl: `${baseForShare}/terra-rf-9000-standalone.html`,
    webUrlApkLauncherUrl: `${baseForShare}/terra-rf-9000-weburl.html`,
    htmlZipPackageUrl: `${baseForShare}/TERRA-RF-9000-HTML-PAKETI.zip`,
    androidApkProjectUrl: `${baseForShare}/TERRA-RF-9000-ANDROID-APK-PROJESI.zip`,
    apkManifestJsonUrl: `${baseForShare}/apk-api-manifest.json`,
  };
}

export function loadSavedWebUrlState(): WebUrlEndpointBundle {
  const defaults = getDefaultUrlEndpoints();
  let savedWebUrl = SHARED_PUBLIC_WEBURL;
  let savedTargetUrl = defaults.standaloneHtmlUrl;

  if (typeof window !== 'undefined') {
    try {
      const rawWeb = window.localStorage.getItem(WEBURL_STORAGE_KEY);
      if (rawWeb) {
        savedWebUrl = sanitizeWebUrl(rawWeb, SHARED_PUBLIC_WEBURL);
      } else {
        savedWebUrl = defaults.publicAppWebUrl;
      }
      const rawTarget = window.localStorage.getItem(TARGET_URL_STORAGE_KEY);
      if (rawTarget) {
        savedTargetUrl = sanitizeWebUrl(rawTarget, defaults.standaloneHtmlUrl);
      }
    } catch {
      // Ignore storage access restrictions in private mode
    }
  }

  return {
    ...defaults,
    activeWebUrl: savedWebUrl,
    targetUrl: savedTargetUrl,
    updatedAtIso: new Date().toISOString(),
  };
}

export function saveAndBroadcastWebUrlState(
  nextWebUrl: string,
  nextTargetUrl?: string
): WebUrlEndpointBundle {
  const defaults = getDefaultUrlEndpoints();
  const cleanWebUrl = sanitizeWebUrl(nextWebUrl, SHARED_PUBLIC_WEBURL);
  const cleanTargetUrl = sanitizeWebUrl(
    nextTargetUrl ?? cleanWebUrl,
    defaults.standaloneHtmlUrl
  );

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(WEBURL_STORAGE_KEY, cleanWebUrl);
      window.localStorage.setItem(TARGET_URL_STORAGE_KEY, cleanTargetUrl);
      window.dispatchEvent(
        new CustomEvent(WEBURL_UPDATED_EVENT, {
          detail: { activeWebUrl: cleanWebUrl, targetUrl: cleanTargetUrl },
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  return {
    ...defaults,
    activeWebUrl: cleanWebUrl,
    targetUrl: cleanTargetUrl,
    updatedAtIso: new Date().toISOString(),
  };
}

export function formatAllUrlsSummary(bundle: WebUrlEndpointBundle): string {
  return [
    'TERRA-RF 9000 PRO — GMAILSİZ WEBURL & URL ADRESLERİ',
    `Aktif WebURL: ${bundle.activeWebUrl}`,
    `Hedef Uygulama URL: ${bundle.targetUrl}`,
    `Paylaşılan Canlı WebURL: ${bundle.publicAppWebUrl}`,
    `WebURL APK Başlatıcı (.HTML): ${bundle.webUrlApkLauncherUrl}`,
    `Bağımsız Çevrimdışı HTML (.HTML): ${bundle.standaloneHtmlUrl}`,
    `HTML ZIP Paketi (.ZIP): ${bundle.htmlZipPackageUrl}`,
    `Android APK Stüdyo Projesi (.ZIP): ${bundle.androidApkProjectUrl}`,
    `APK API Yapılandırma (.JSON): ${bundle.apkManifestJsonUrl}`,
    'Not: Gmail / Google hesabı / Play Store yönlendirmesi YOKTUR.',
  ].join('\n');
}

export function buildApkApiJson(webUrl: string, targetUrl?: string): string {
  const defaults = getDefaultUrlEndpoints();
  const safeWebUrl = sanitizeWebUrl(webUrl, SHARED_PUBLIC_WEBURL);
  const safeTargetUrl = sanitizeWebUrl(
    targetUrl ?? safeWebUrl,
    defaults.standaloneHtmlUrl
  );

  return JSON.stringify(
    {
      appName: 'TERRA-RF 9000 PRO',
      packageId: 'com.artemis.geoscan.android',
      versionName: '9.0.0',
      versionCode: 9,
      updatedAt: new Date().toISOString(),
      license: 'FREE_OPEN_FIELD_API',
      billingRequired: false,
      creditCardRequired: false,
      gmailAuthRequired: false,
      googlePlayRequired: false,
      redirectToGmail: false,
      blockedRedirectDomains: [...BLOCKED_GOOGLE_DOMAINS],
      offlineEntryAsset: 'file:///android_asset/index.html',
      webUrlEntry: safeWebUrl,
      targetUrlEntry: safeTargetUrl,
      publicWebUrl: defaults.publicAppWebUrl,
      zipPackageUrl: defaults.htmlZipPackageUrl,
      androidApkProjectUrl: defaults.androidApkProjectUrl,
      standaloneHtmlUrl: defaults.standaloneHtmlUrl,
      webUrlApkLauncherUrl: defaults.webUrlApkLauncherUrl,
      webUrlLauncherAsset: 'file:///android_asset/weburl-launcher.html',
      javascriptBridgeName: 'TerraApkApi',
      bridgeMethods: [
        'isGmailAuthRequired()',
        'isFreeOfflineApi()',
        'getApiConfigJson()',
        'getWebUrl()',
        'getTargetUrl()',
      ],
      permissions: [
        'android.permission.INTERNET',
        'android.permission.ACCESS_FINE_LOCATION',
        'android.permission.ACCESS_COARSE_LOCATION',
        'android.permission.BLUETOOTH_SCAN',
        'android.permission.BLUETOOTH_CONNECT',
      ],
      satellitesIntegrated: 82,
    },
    null,
    2
  );
}

export function buildWebUrlLauncherHtml(webUrl: string, targetUrl?: string): string {
  const safeWebUrl = sanitizeWebUrl(webUrl, SHARED_PUBLIC_WEBURL);
  const safeTarget = sanitizeWebUrl(
    targetUrl ?? './terra-rf-9000-standalone.html',
    './terra-rf-9000-standalone.html'
  );
  const escapedTarget = safeTarget.replace(/"/g, '&quot;');

  return `<!doctype html>
<html lang="tr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <meta name="theme-color" content="#06090e" />
    <title>TERRA-RF 9000 PRO — Gmailsiz WebURL APK Başlatıcı</title>
    <style>
      html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #06090e; color: #e2e8f0; font-family: system-ui, sans-serif; overflow: hidden; }
      .bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 12px; background: #02050a; border-bottom: 1px solid #1e293b; font-size: 12px; }
      .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; flex: 1; min-width: 240px; }
      .url-input { flex: 1; min-width: 160px; background: #0f172a; border: 1px solid #334155; color: #67e8f9; border-radius: 6px; padding: 4px 8px; font-size: 11px; }
      .btn { background: #10b981; color: #020617; border: 0; border-radius: 6px; padding: 4px 10px; font-weight: 700; font-size: 11px; cursor: pointer; }
      .btn-copy { background: #0891b2; color: #fff; }
      .badge { background: #064e3b; color: #6ee7b7; border: 1px solid #10b981; padding: 2px 8px; border-radius: 6px; font-weight: 700; font-size: 11px; }
      iframe { width: 100%; height: calc(100% - 46px); border: 0; display: block; background: #06090e; }
    </style>
  </head>
  <body>
    <div class="bar">
      <strong>TERRA-RF 9000 · WEBURL APK</strong>
      <div class="controls">
        <input id="terraUrlInput" class="url-input" type="text" value="${escapedTarget}" aria-label="WebURL" />
        <button id="terraUpdateBtn" class="btn" type="button">URL GÜNCELLE</button>
        <button id="terraCopyBtn" class="btn btn-copy" type="button">KOPYALA</button>
      </div>
      <span class="badge">GMAİLSİZ · ÜCRETSİZ APİ</span>
    </div>
    <iframe
      id="terraFrame"
      src="${escapedTarget}"
      allow="geolocation; bluetooth"
      referrerpolicy="no-referrer"
    ></iframe>
    <script>
      (function () {
        var blocked = ${JSON.stringify([...BLOCKED_GOOGLE_DOMAINS])};
        var initialWebUrl = ${JSON.stringify(safeWebUrl)};
        var initialTarget = ${JSON.stringify(safeTarget)};
        var frameEl = document.getElementById('terraFrame');
        var inputEl = document.getElementById('terraUrlInput');
        var updateBtn = document.getElementById('terraUpdateBtn');
        var copyBtn = document.getElementById('terraCopyBtn');

        function isBlocked(url) {
          var low = String(url || '').trim().toLowerCase();
          if (!low) return true;
          var allowedPrefix =
            low.indexOf('http://') === 0 ||
            low.indexOf('https://') === 0 ||
            low.indexOf('file://') === 0 ||
            low.indexOf('./') === 0 ||
            low.indexOf('/') === 0;
          var hasScheme = /^[a-z][a-z0-9+.-]*:/.test(low);
          return (hasScheme && !allowedPrefix) || blocked.some(function (d) { return low.indexOf(d) !== -1; });
        }

        window.TerraWebUrlApi = {
          gmailAuthRequired: false,
          billingRequired: false,
          webUrl: initialWebUrl,
          targetUrl: initialTarget,
          isBlockedRedirect: isBlocked,
          updateUrl: function (nextUrl) {
            var cleaned = String(nextUrl || '').trim();
            if (!cleaned || isBlocked(cleaned)) return false;
            window.TerraWebUrlApi.targetUrl = cleaned;
            window.TerraWebUrlApi.webUrl = cleaned;
            if (inputEl) inputEl.value = cleaned;
            if (frameEl) frameEl.src = cleaned;
            return true;
          }
        };

        if (updateBtn && inputEl) {
          updateBtn.addEventListener('click', function () {
            window.TerraWebUrlApi.updateUrl(inputEl.value);
          });
        }
        if (copyBtn && inputEl) {
          copyBtn.addEventListener('click', function () {
            var val = inputEl.value;
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(val).catch(function () {});
            }
            copyBtn.textContent = 'KOPYALANDI';
            setTimeout(function () { copyBtn.textContent = 'KOPYALA'; }, 1800);
          });
        }
      })();
    </script>
  </body>
</html>
`;
}
