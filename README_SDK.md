# TERRA-RF 9000 PRO — Yazılım Kütüphanesi & SDK (`terra-rf-9000-sdk`)

Bu paket, **TERRA-RF 9000 PRO** alan tarama, soymetal metal dedektörü, 360° polar radar, jeolojik derinlik analizörü, Android telefon donanım sensörleri (Manyetometre, Pusula/Eğim, Sismik İvmeölçer, GPS) ve Türkiye KML uydu haritası yazılımının **tüm kodlarını, modüllerini ve veri setlerini** yeniden kullanılabilir TypeScript / React kütüphanesi olarak içerir.

## Kütüphane Yapısı

- `src/lib/index.ts`: Tüm tipleri, bileşenleri, veri setlerini, servisleri ve motor fonksiyonlarını dışa aktaran ana SDK giriş noktası.
- `src/lib/terraEngine.ts`: Saf TypeScript çekirdek algoritmalar (`normalizeFrequencyToKhz`, `filterPresetsBySoymetal`, `computeRodBearing`, `classifyVdiSignal`, `computeMagneticAnomaly`, `generateKmlDocument`).
- `src/lib/zipBuilder.ts`: Sıfır bağımlılıklı ZIP arşiv oluşturucu.
- `src/data/presets.ts`: Altın, gümüş, soymetal, tarihi imparatorluk oda/kapı/tümülüs/höyük/kilise/istavroz, derinlik kalibrasyonu ve su frekans veri setleri.
- `src/services/audioSynthesizer.ts` & `src/services/voiceAnnouncer.ts`: Web Audio DDS ton sentezleyici ve Türkçe sesli anons motoru.
- `src/components/*`: Tam modüler React + Tailwind CSS v4 bileşenleri (`RadarDisplay`, `AntennaSimulator`, `MetalDetectorModule`, `AndroidSensorModule`, `SatelliteMap`, `DepthStrataAnalyzer`, vb.).
- `vite.lib.config.ts`: Kütüphaneyi tek başına `dist-lib/` altına ES/CJS paket olarak derleyen Vite yapılandırması.

## Kullanım Örnekleri

### 1. Sadece Çekirdek Algoritma ve Frekans Verisini Kullanma (Node.js / Web / React Native)

```ts
import {
  TARGET_PRESETS,
  filterPresetsBySoymetal,
  classifyVdiSignal,
  computeRodBearing,
  computeMagneticAnomaly,
} from './src/lib';

// Soymetal filtresi (%0 - %10 Fe)
const soymetaller = filterPresetsBySoymetal(TARGET_PRESETS, true);

// VDI Sınıflandırma
const sonuc = classifyVdiSignal(56, true); // -> { metalType: 'gold', label: 'Soymetal: ALTIN (Au)', isRejected: false }

// Hedef frekansa göre 360° çubuk yönelim açısı
const aci = computeRodBearing(soymetaller[0]);
```

### 2. Tüm Uygulamayı veya Tekil Bileşenleri Gömme (React / Android WebView / Capacitor)

```tsx
import { TerraRFApp, MetalDetectorModule, AndroidSensorModule } from './src/lib';

export function MyFieldApp() {
  return <TerraRFApp />;
}
```

### 3. Kütüphane Paketi Derleme (`npm run build:lib`)

```bash
npm install
npm run build:lib
```
Bu komut tüm yazılımı `dist-lib/terra-rf-9000-sdk.es.js` ve `dist-lib/terra-rf-9000-sdk.cjs.js` kütüphane dosyaları olarak derler.
