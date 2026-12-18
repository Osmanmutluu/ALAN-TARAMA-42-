import {
  WebUrlEndpointBundle,
  buildApkApiJson,
  buildWebUrlLauncherHtml,
  formatAllUrlsSummary,
} from './webUrlConfig';
import { ZipInputFile } from './zipBuilder';

export function buildAndroidApkProjectFiles(
  htmlContent: string,
  bundle: WebUrlEndpointBundle
): ZipInputFile[] {
  const apiConfigJson = buildApkApiJson(bundle.activeWebUrl, bundle.targetUrl);
  const webUrlLauncherHtml = buildWebUrlLauncherHtml(
    bundle.activeWebUrl,
    bundle.targetUrl
  );
  const urlSummaryTxt = formatAllUrlsSummary(bundle);

  const rootBuildGradleKts = `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`;

  const settingsGradleKts = `pluginManagement {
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
`;

  const gradleProperties = `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`;

  const appBuildGradleKts = `plugins {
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
`;

  const androidManifestXml = `<?xml version="1.0" encoding="utf-8"?>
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
`;

  const stringsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">TERRA-RF 9000 PRO</string>
</resources>
`;

  const icLauncherXml = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="64"
    android:viewportHeight="64">
    <path
        android:fillColor="#06090E"
        android:pathData="M0,0h64v64h-64z" />
    <path
        android:fillColor="#00000000"
        android:strokeColor="#10B981"
        android:strokeWidth="3"
        android:pathData="M32,10 A22,22 0 1,1 31.9,10 Z" />
    <path
        android:fillColor="#00000000"
        android:strokeColor="#06B6D4"
        android:strokeWidth="2.5"
        android:pathData="M32,19 A13,13 0 1,1 31.9,19 Z" />
    <path
        android:fillColor="#FBBF24"
        android:pathData="M32,27 A5,5 0 1,1 31.9,27 Z" />
</vector>
`;

  const mainActivityKt = `package com.artemis.geoscan.android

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
    fun getWebUrl(): String = "${bundle.activeWebUrl.replace(/"/g, '\\"')}"

    @JavascriptInterface
    fun getTargetUrl(): String = "${bundle.targetUrl.replace(/"/g, '\\"')}"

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

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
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
            override fun onGeolocationPermissionsShowPrompt(
                origin: String,
                callback: GeolocationPermissions.Callback
            ) {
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
`;

  const githubWorkflowYml = `name: Build TERRA-RF 9000 APK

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
`;

  const buildApkSh = `#!/usr/bin/env bash
set -e
echo "Building TERRA-RF 9000 PRO APK (Gmail-free offline build)..."
gradle assembleDebug assembleRelease --no-daemon
echo "APK outputs:"
find app/build/outputs/apk -name "*.apk"
`;

  const readmeTxt = `TERRA-RF 9000 PRO — TAM ANDROİD APK PROJESİ (GMAİLSİZ & ÇEVRİMDIŞI)
Paket Adı: com.artemis.geoscan.android
Uygulama Adı: TERRA-RF 9000 PRO
Aktif WebURL: ${bundle.activeWebUrl}
Hedef URL: ${bundle.targetUrl}

ÖZELLİKLER:
- Google Play Services, Google Sign-In, e-posta yönlendirmesi veya faturalandırma kütüphanesi YOKTUR.
- GPS konum ve Bluetooth saha cihazı izinleri otomatik istenir.
- Tüm 82 uydu, frekans dönüştürücü (Hz/kHz/MHz/GHz), Surfer 2D-5D ve yeraltı tarama motoru app/src/main/assets/index.html içinde çevrimdışı çalışır.

APK DERLEME SEÇENEKLERİ:
1) Android Studio: Bu klasörü açın → Build → Build Bundle(s) / APK(s) → Build APK(s)
2) GitHub Otomatik APK: Klasörü yeni bir GitHub deposuna yükleyin → Actions sekmesinden "Build TERRA-RF 9000 APK" çalıştırın → hazır .apk dosyasını indirin.
3) Komut Satırı (Gradle kuruluysa): chmod +x build-apk.sh && ./build-apk.sh
`;

  return [
    { path: 'README_APK_KURULUM.txt', content: readmeTxt },
    { path: 'WEBURL_VE_URL_ADRESLERI.txt', content: urlSummaryTxt },
    { path: 'build-apk.sh', content: buildApkSh },
    { path: '.github/workflows/build-apk.yml', content: githubWorkflowYml },
    { path: 'settings.gradle.kts', content: settingsGradleKts },
    { path: 'build.gradle.kts', content: rootBuildGradleKts },
    { path: 'gradle.properties', content: gradleProperties },
    { path: 'apk-api-config.json', content: apiConfigJson },
    { path: 'weburl-launcher.html', content: webUrlLauncherHtml },
    { path: 'app/build.gradle.kts', content: appBuildGradleKts },
    { path: 'app/src/main/AndroidManifest.xml', content: androidManifestXml },
    { path: 'app/src/main/res/values/strings.xml', content: stringsXml },
    { path: 'app/src/main/res/drawable/ic_launcher.xml', content: icLauncherXml },
    {
      path: 'app/src/main/java/com/artemis/geoscan/android/MainActivity.kt',
      content: mainActivityKt,
    },
    { path: 'app/src/main/assets/index.html', content: htmlContent },
    { path: 'app/src/main/assets/apk-api-config.json', content: apiConfigJson },
    { path: 'app/src/main/assets/weburl-launcher.html', content: webUrlLauncherHtml },
  ];
}
