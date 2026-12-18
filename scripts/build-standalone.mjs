import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32Buffer(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc & 1) !== 0 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createZipBuffer(entries) {
  const localChunks = [];
  const centralChunks = [];
  let offset = 0;
  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const entry of entries) {
    const nameBytes = Buffer.from(entry.path.replace(/^\/+/, ''), 'utf8');
    const rawBytes = Buffer.isBuffer(entry.content)
      ? entry.content
      : Buffer.from(entry.content, 'utf8');
    const compressedBytes = zlib.deflateRawSync(rawBytes, { level: 9 });
    const crc = crc32Buffer(rawBytes);

    const localHeader = Buffer.alloc(30 + nameBytes.length);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressedBytes.length, 18);
    localHeader.writeUInt32LE(rawBytes.length, 22);
    localHeader.writeUInt16LE(nameBytes.length, 26);
    localHeader.writeUInt16LE(0, 28);
    nameBytes.copy(localHeader, 30);

    localChunks.push(localHeader, compressedBytes);

    const centralHeader = Buffer.alloc(46 + nameBytes.length);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressedBytes.length, 20);
    centralHeader.writeUInt32LE(rawBytes.length, 24);
    centralHeader.writeUInt16LE(nameBytes.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    nameBytes.copy(centralHeader, 46);

    centralChunks.push(centralHeader);
    offset += localHeader.length + compressedBytes.length;
  }

  const centralSize = centralChunks.reduce((acc, b) => acc + b.length, 0);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(centralSize, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, ...centralChunks, endRecord]);
}

const rootDir = path.resolve(import.meta.dirname, '..');
const distDir = path.join(rootDir, 'dist-standalone');
const outHtmlPath = path.join(rootDir, 'public', 'terra-rf-9000-standalone.html');

const jsFile = path.join(distDir, 'terra-rf-standalone.js');
if (!fs.existsSync(jsFile)) {
  console.error('Standalone JS bundle not found:', jsFile);
  process.exit(1);
}

const cssFiles = fs
  .readdirSync(distDir)
  .filter((name) => name.endsWith('.css'))
  .map((name) => fs.readFileSync(path.join(distDir, name), 'utf8'));

const rawCss = cssFiles.join('\n').replace(/<\/style/gi, '<\\/style');
const rawJs = fs.readFileSync(jsFile, 'utf8').replace(/<\/script/gi, '<\\/script');

const iconSvgPath = path.join(rootDir, 'public', 'icon.svg');
const iconSvg = fs.existsSync(iconSvgPath)
  ? fs.readFileSync(iconSvgPath, 'utf8')
  : '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#06090e"/><circle cx="32" cy="32" r="22" fill="none" stroke="#10b981" stroke-width="4"/></svg>';

const iconDataUri = `data:image/svg+xml;base64,${Buffer.from(iconSvg).toString('base64')}`;

const inlineManifest = {
  name: 'TERRA-RF 9000 PRO (Bağımsız Çevrimdışı)',
  short_name: 'TERRA-RF 9000',
  start_url: '.',
  display: 'standalone',
  background_color: '#06090e',
  theme_color: '#06090e',
  icons: [
    {
      src: iconDataUri,
      sizes: '512x512',
      type: 'image/svg+xml',
      purpose: 'any maskable',
    },
  ],
};

const manifestDataUri = `data:application/manifest+json;base64,${Buffer.from(
  JSON.stringify(inlineManifest)
).toString('base64')}`;

const html = `<!doctype html>
<html lang="tr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <meta name="theme-color" content="#06090e" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="TERRA-RF 9000" />
    <link rel="icon" type="image/svg+xml" href="${iconDataUri}" />
    <link rel="manifest" href="${manifestDataUri}" />
    <title>TERRA-RF 9000 PRO - Bağımsız Çevrimdışı HTML Uygulaması</title>
    <style>${rawCss}</style>
  </head>
  <body>
    <div id="root"></div>
    <script>${rawJs}</script>
  </body>
</html>
`;

fs.writeFileSync(outHtmlPath, html, 'utf8');
const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`Built standalone offline HTML app: ${outHtmlPath} (${kb} KB)`);

const SHARED_PUBLIC_WEBURL =
  'https://ais-pre-kujewge4we7rw2a6pgdbyq-671469952226.europe-west1.run.app';

const apkApiManifest = {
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
  blockedRedirectDomains: [
    'accounts.google.com',
    'mail.google.com',
    'play.google.com',
    'myaccount.google.com',
    'pay.google.com',
    'wallet.google.com',
  ],
  publicWebUrl: SHARED_PUBLIC_WEBURL,
  standaloneHtmlUrl: `${SHARED_PUBLIC_WEBURL}/terra-rf-9000-standalone.html`,
  webUrlApkLauncherUrl: `${SHARED_PUBLIC_WEBURL}/terra-rf-9000-weburl.html`,
  zipPackageUrl: `${SHARED_PUBLIC_WEBURL}/TERRA-RF-9000-HTML-PAKETI.zip`,
  androidApkProjectUrl: `${SHARED_PUBLIC_WEBURL}/TERRA-RF-9000-ANDROID-APK-PROJESI.zip`,
  standaloneEntry: './terra-rf-9000-standalone.html',
  webUrlEntry: './terra-rf-9000-weburl.html',
  androidAssetEntry: 'file:///android_asset/index.html',
  javascriptBridgeName: 'TerraApkApi',
  permissions: [
    'android.permission.INTERNET',
    'android.permission.ACCESS_FINE_LOCATION',
    'android.permission.ACCESS_COARSE_LOCATION',
    'android.permission.BLUETOOTH_SCAN',
    'android.permission.BLUETOOTH_CONNECT',
  ],
  satellitesIntegrated: 82,
};

const apiManifestJson = JSON.stringify(apkApiManifest, null, 2);
const outApiJsonPath = path.join(rootDir, 'public', 'apk-api-manifest.json');
fs.writeFileSync(outApiJsonPath, apiManifestJson, 'utf8');
console.log(`Built Gmail-free APK API manifest: ${outApiJsonPath}`);

const webUrlHtml = `<!doctype html>
<html lang="tr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <meta name="theme-color" content="#06090e" />
    <title>TERRA-RF 9000 PRO — Gmailsiz WebURL APK</title>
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
        <input id="terraUrlInput" class="url-input" type="text" value="./terra-rf-9000-standalone.html" aria-label="WebURL" />
        <button id="terraUpdateBtn" class="btn" type="button">URL GÜNCELLE</button>
        <button id="terraCopyBtn" class="btn btn-copy" type="button">KOPYALA</button>
      </div>
      <span class="badge">GMAİLSİZ · ÜCRETSİZ APİ</span>
    </div>
    <iframe
      id="terraWebUrlFrame"
      src="./terra-rf-9000-standalone.html"
      allow="geolocation; bluetooth"
      referrerpolicy="no-referrer"
    ></iframe>
    <script>
      (function () {
        var blocked = ${JSON.stringify(apkApiManifest.blockedRedirectDomains)};
        var frameEl = document.getElementById('terraWebUrlFrame');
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
          creditCardRequired: false,
          redirectToGmail: false,
          webUrl: ${JSON.stringify(SHARED_PUBLIC_WEBURL)},
          targetUrl: './terra-rf-9000-standalone.html',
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

const outWebUrlPath = path.join(rootDir, 'public', 'terra-rf-9000-weburl.html');
fs.writeFileSync(outWebUrlPath, webUrlHtml, 'utf8');
console.log(`Built Gmail-free WebURL APK launcher: ${outWebUrlPath}`);

const urlAddressesTxt = `TERRA-RF 9000 PRO — GMAİLSİZ WEBURL & URL ADRESLERİ
Aktif WebURL: ${SHARED_PUBLIC_WEBURL}
WebURL APK Başlatıcı (.HTML): ${SHARED_PUBLIC_WEBURL}/terra-rf-9000-weburl.html
Bağımsız Çevrimdışı HTML (.HTML): ${SHARED_PUBLIC_WEBURL}/terra-rf-9000-standalone.html
HTML ZIP Paketi (.ZIP): ${SHARED_PUBLIC_WEBURL}/TERRA-RF-9000-HTML-PAKETI.zip
Android APK Stüdyo Projesi (.ZIP): ${SHARED_PUBLIC_WEBURL}/TERRA-RF-9000-ANDROID-APK-PROJESI.zip
APK API Yapılandırma (.JSON): ${SHARED_PUBLIC_WEBURL}/apk-api-manifest.json
`;

const zipReadme = `TERRA-RF 9000 PRO — ÇEVRİMDIŞI HTML & GMAILSİZ WEBURL APK ZIP PAKETİ
Aktif WebURL: ${SHARED_PUBLIC_WEBURL}

İçerik:
1. index.html — Tam bağımsız tek dosya HTML uygulaması (internetsiz ve Gmailsiz çalışır).
2. terra-rf-9000-standalone.html — Android Web2Apk / WebView için yedek HTML giriş dosyası.
3. terra-rf-9000-weburl.html — Gmailsiz ve URL güncellemeli WebURL APK başlatıcı sayfası.
4. apk-api-manifest.json — Ücretsiz açık API, sıfır Gmail/kredi kartı yapılandırması.
5. WEBURL_VE_URL_ADRESLERI.txt — Doğrudan güncel WebURL ve indirme URL adresleri.
`;

const htmlZipBuf = createZipBuffer([
  { path: 'index.html', content: html },
  { path: 'terra-rf-9000-standalone.html', content: html },
  { path: 'terra-rf-9000-weburl.html', content: webUrlHtml },
  { path: 'apk-api-manifest.json', content: apiManifestJson },
  { path: 'WEBURL_VE_URL_ADRESLERI.txt', content: urlAddressesTxt },
  { path: 'OKU_KULLANIM.txt', content: zipReadme },
]);

const outHtmlZipPath = path.join(rootDir, 'public', 'TERRA-RF-9000-HTML-PAKETI.zip');
fs.writeFileSync(outHtmlZipPath, htmlZipBuf);
const zipKb = (htmlZipBuf.length / 1024).toFixed(1);
console.log(`Built standalone HTML ZIP bundle: ${outHtmlZipPath} (${zipKb} KB)`);

// Also build complete Android Gradle/Kotlin APK Studio Project ZIP at /public/TERRA-RF-9000-ANDROID-APK-PROJESI.zip
const apkReadmeTxt = `TERRA-RF 9000 PRO — TAM ANDROİD APK PROJESİ (GMAİLSİZ & ÇEVRİMDIŞI)
Paket Adı: com.artemis.geoscan.android
Uygulama Adı: TERRA-RF 9000 PRO
Aktif WebURL: ${SHARED_PUBLIC_WEBURL}

APK DERLEME SEÇENEKLERİ:
1) Android Studio: Klasörü açın -> Build -> Build APK(s)
2) GitHub Actions (Ücretsiz Bulut APK): Klasörü GitHub'a yükleyin -> Actions -> "Build TERRA-RF 9000 APK" -> hazır .apk indirin.
3) Komut Satırı: chmod +x build-apk.sh && ./build-apk.sh
`;

const apkZipBuf = createZipBuffer([
  { path: 'README_APK_KURULUM.txt', content: apkReadmeTxt },
  { path: 'WEBURL_VE_URL_ADRESLERI.txt', content: urlAddressesTxt },
  {
    path: 'build-apk.sh',
    content:
      '#!/usr/bin/env bash\nset -e\ngradle assembleDebug assembleRelease --no-daemon\nfind app/build/outputs/apk -name "*.apk"\n',
  },
  {
    path: '.github/workflows/build-apk.yml',
    content: `name: Build TERRA-RF 9000 APK

on:
  workflow_dispatch:
  push:
    branches: [ main, master ]

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 17
      - uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: 8.9
      - name: Build Debug & Release APK
        run: gradle assembleDebug assembleRelease --no-daemon
      - name: Upload TERRA-RF 9000 APK
        uses: actions/upload-artifact@v4
        with:
          name: TERRA-RF-9000-PRO-APK
          path: app/build/outputs/apk/**/*.apk
`,
  },
  {
    path: 'settings.gradle.kts',
    content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "TerraRF9000Pro"
include(":app")
`,
  },
  {
    path: 'build.gradle.kts',
    content: `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`,
  },
  {
    path: 'gradle.properties',
    content:
      'org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8\nandroid.useAndroidX=true\nkotlin.code.style=official\nandroid.nonTransitiveRClass=true\n',
  },
  { path: 'apk-api-config.json', content: apiManifestJson },
  { path: 'weburl-launcher.html', content: webUrlHtml },
  {
    path: 'app/build.gradle.kts',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.artemis.geoscan.android"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.artemis.geoscan.android"
        minSdk = 26
        targetSdk = 35
        versionCode = 9
        versionName = "9.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.webkit:webkit:1.12.1")
}
`,
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
    <uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.BLUETOOTH_SCAN" />
    <uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
    <uses-permission android:name="android.permission.VIBRATE" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />

    <application
        android:allowBackup="true"
        android:usesCleartextTraffic="true"
        android:icon="@drawable/ic_launcher"
        android:label="@string/app_name"
        android:theme="@android:style/Theme.NoTitleBar.Fullscreen">
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:screenOrientation="unspecified"
            android:configChanges="orientation|screenSize|keyboardHidden|keyboard">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`,
  },
  {
    path: 'app/src/main/res/values/strings.xml',
    content: '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <string name="app_name">TERRA-RF 9000 PRO</string>\n</resources>\n',
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher.xml',
    content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="64"
    android:viewportHeight="64">
    <path android:fillColor="#06090E" android:pathData="M0,0h64v64h-64z" />
    <path android:fillColor="#00000000" android:strokeColor="#10B981" android:strokeWidth="3" android:pathData="M32,10 A22,22 0 1,1 31.9,10 Z" />
    <path android:fillColor="#00000000" android:strokeColor="#06B6D4" android:strokeWidth="2.5" android:pathData="M32,19 A13,13 0 1,1 31.9,19 Z" />
    <path android:fillColor="#FBBF24" android:pathData="M32,27 A5,5 0 1,1 31.9,27 Z" />
</vector>
`,
  },
  {
    path: 'app/src/main/java/com/artemis/geoscan/android/MainActivity.kt',
    content: `package com.artemis.geoscan.android

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat

class TerraApkApiBridge(private val activity: Activity) {
    @JavascriptInterface
    fun isGmailAuthRequired(): Boolean = false

    @JavascriptInterface
    fun isFreeOfflineApi(): Boolean = true

    @JavascriptInterface
    fun getWebUrl(): String = "${SHARED_PUBLIC_WEBURL}"

    @JavascriptInterface
    fun getTargetUrl(): String = "file:///android_asset/index.html"

    @JavascriptInterface
    fun getApiConfigJson(): String {
        return try {
            activity.assets.open("apk-api-config.json").bufferedReader().use { it.readText() }
        } catch (e: Exception) {
            "{\\"gmailAuthRequired\\":false,\\"billingRequired\\":false}"
        }
    }
}

class MainActivity : Activity() {
    private lateinit var webView: WebView

    private fun requestFieldPermissions() {
        val wanted = mutableListOf(
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            wanted.add(Manifest.permission.BLUETOOTH_SCAN)
            wanted.add(Manifest.permission.BLUETOOTH_CONNECT)
        }
        val missing = wanted.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isNotEmpty()) {
            ActivityCompat.requestPermissions(this, missing.toTypedArray(), 9001)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        requestFieldPermissions()

        webView = WebView(this)
        setContentView(webView)

        val settings: WebSettings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.allowFileAccess = true
        settings.allowContentAccess = true
        settings.mediaPlaybackRequiresUserGesture = false
        settings.setGeolocationEnabled(true)
        settings.setSupportMultipleWindows(false)

        webView.addJavascriptInterface(TerraApkApiBridge(this), "TerraApkApi")

        val blockedHosts = listOf(
            "com.google.android.gm",
            "accounts.google.com",
            "mail.google.com",
            "play.google.com",
            "myaccount.google.com",
            "pay.google.com",
            "wallet.google.com"
        )

        webView.webViewClient = object : WebViewClient() {
            private fun isGmailOrBlockedMail(url: String?): Boolean {
                if (url.isNullOrBlank()) return false
                val lower = url.lowercase()
                val blockedPrefix = String(charArrayOf('m', 'a', 'i', 'l', 't', 'o', ':'))
                return lower.startsWith(blockedPrefix) ||
                    blockedHosts.any { lower.contains(it) }
            }

            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val uri = request?.url ?: return true
                val url = uri.toString()
                val scheme = uri.scheme?.lowercase()

                if (isGmailOrBlockedMail(url)) {
                    return true
                }

                // Yalnızca http, https ve yerel file bağlantıları WebView içinde açılsın
                return !(scheme == "http" || scheme == "https" || scheme == "file")
            }

            @Deprecated("Deprecated in Java")
            override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean {
                if (url.isNullOrBlank() || isGmailOrBlockedMail(url)) {
                    return true
                }
                val lower = url.lowercase()
                return !(lower.startsWith("http://") || lower.startsWith("https://") || lower.startsWith("file://"))
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
                callback.invoke(origin, true, false)
            }
        }

        webView.loadUrl("file:///android_asset/index.html")
    }

    override fun onBackPressed() {
        if (this::webView.isInitialized && webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }
}
`,
  },
  { path: 'app/src/main/assets/index.html', content: html },
  { path: 'app/src/main/assets/apk-api-config.json', content: apiManifestJson },
  { path: 'app/src/main/assets/weburl-launcher.html', content: webUrlHtml },
]);

const outApkZipPath = path.join(rootDir, 'public', 'TERRA-RF-9000-ANDROID-APK-PROJESI.zip');
fs.writeFileSync(outApkZipPath, apkZipBuf);
const apkZipKb = (apkZipBuf.length / 1024).toFixed(1);
console.log(`Built Android APK Studio project ZIP: ${outApkZipPath} (${apkZipKb} KB)`);


