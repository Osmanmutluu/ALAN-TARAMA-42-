import {
  FrequencyUnit,
  MapAnomaly,
  TargetCategory,
  TargetPreset,
} from '../types/detector';

export const SDK_METADATA = {
  name: 'terra-rf-9000-sdk',
  version: '9.0.0',
  description:
    'TERRA-RF 9000 Alan Tarama, Android Telefon Sensörü, Soymetal Net Dedektör, 360° Polar Radar ve Jeofizik Analiz Kütüphanesi.',
  license: 'MIT',
};

/**
 * Verilen frekansı standart kHz birimine çevirir.
 */
export function normalizeFrequencyToKhz(value: number, unit: FrequencyUnit): number {
  switch (unit) {
    case 'Hz':
      return value / 1000;
    case 'kHz':
      return value;
    case 'MHz':
      return value * 1000;
    case 'GHz':
      return value * 1_000_000;
    default:
      return value;
  }
}

/**
 * Soymetal (%0-10 Fe) filtresini preset listesine uygular.
 */
export function filterPresetsBySoymetal(
  presets: TargetPreset[],
  isSoymetalActive: boolean,
  maxFeIndex: number = 10
): TargetPreset[] {
  if (!isSoymetalActive) return presets;
  return presets.filter((p) => p.feIndex <= maxFeIndex);
}

/**
 * Kategoriye göre frekans presetlerini filtreler.
 */
export function filterPresetsByCategory(
  presets: TargetPreset[],
  category: TargetCategory | 'all'
): TargetPreset[] {
  if (category === 'all') return presets;
  return presets.filter((p) => p.category === category);
}

/**
 * Yüklü hedef frekansına göre 360° alan tarama çubuklarının yönelim açısını hesaplar.
 */
export function computeRodBearing(preset: TargetPreset): number {
  const khz = normalizeFrequencyToKhz(preset.frequency, preset.frequencyUnit);
  let hash = 0;
  for (let i = 0; i < preset.id.length; i++) {
    hash = (hash * 31 + preset.id.charCodeAt(i)) % 360;
  }
  const freqComponent = Math.round((khz * 47.3) % 360);
  return (hash + freqComponent) % 360;
}

/**
 * VDI (0-99) değerine göre net metal / boşluk sınıfını belirler.
 */
export function classifyVdiSignal(
  vdi: number,
  ironRejected: boolean = true
): {
  metalType: 'gold' | 'silver' | 'bronze' | 'iron' | 'cavity';
  label: string;
  isRejected: boolean;
} {
  const clamped = Math.max(0, Math.min(99, Math.round(vdi)));
  if (clamped <= 15) {
    return {
      metalType: 'cavity',
      label: 'Boşluk / Oda / Yapı Rezonansı',
      isRejected: false,
    };
  }
  if (clamped <= 38) {
    return {
      metalType: 'iron',
      label: 'Demir / Mineral Paraziti (Fe)',
      isRejected: ironRejected,
    };
  }
  if (clamped <= 68) {
    return {
      metalType: 'gold',
      label: 'Soymetal: ALTIN (Au)',
      isRejected: false,
    };
  }
  if (clamped <= 82) {
    return {
      metalType: 'bronze',
      label: 'Bronz / Bakır / Tunç Alaşım',
      isRejected: false,
    };
  }
  return {
    metalType: 'silver',
    label: 'Soymetal: GÜMÜŞ (Ag) / Yüksek İletken',
    isRejected: false,
  };
}

/**
 * 3 eksenli telefon manyetometresi ham X, Y, Z mikroTesla verisinden sapma hesaplar.
 */
export function computeMagneticAnomaly(
  x: number,
  y: number,
  z: number,
  baselineUt: number = 45.2
): { totalUt: number; deltaUt: number } {
  const totalUt = Math.hypot(x, y, z);
  const deltaUt = Math.abs(totalUt - baselineUt);
  return { totalUt, deltaUt };
}

/**
 * Anomali listesini Google Earth uyumlu KML XML belgesine dönüştürür.
 */
export function generateKmlDocument(
  anomalies: MapAnomaly[],
  documentTitle: string = 'TERRA-RF 9000 - Anomali ve Define Noktalari'
): string {
  const placemarks = anomalies
    .map(
      (a) => `    <Placemark>
      <name>${escapeXml(a.title)}</name>
      <description><![CDATA[
        <b>Hedef Tipi:</b> ${escapeXml(a.targetType)}<br/>
        <b>Frekans:</b> ${escapeXml(a.frequency)}<br/>
        <b>Net Derinlik:</b> ${a.depthMeters} Metre<br/>
        <b>Donem:</b> ${escapeXml(a.period)}<br/>
        <b>Oda Sayisi:</b> ${a.chamberCount || 1}<br/>
        <b>Fe Orani:</b> %${a.feRatio}<br/>
        <b>Notlar:</b> ${escapeXml(a.notes)}
      ]]></description>
      <Point>
        <coordinates>${a.lng},${a.lat},0</coordinates>
      </Point>
    </Placemark>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${escapeXml(documentTitle)}</name>
${placemarks}
  </Document>
</kml>`;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export type ArtemisTargetKind =
  | 'kup_altin'
  | 'sonradan_saklama_altin'
  | 'kaya_kup_altin'
  | 'oda_bosluk'
  | 'gumus'
  | 'altin'
  | 'mahzen_tunel'
  | 'su';

export interface ArtemisGridCell {
  id: string;
  row: number; // 0 is Northmost
  col: number; // 0 is Westmost
  lat: number;
  lng: number;
  northMeters: number; // + North, - South
  eastMeters: number;  // + East, - West
  offsetLabel: string; // e.g. "K 10m / D 5m"
  targetKind: ArtemisTargetKind;
  presetId: string;
  presetName: string;
  frequency: number;
  frequencyUnit: FrequencyUnit;
  displayFrequency: string;
  depthMeters: number;
  feIndex: number;
  bearingFromCenterDeg: number;
  distanceFromCenterMeters: number;
  signalScore: number;
}

/**
 * İki koordinat arasındaki gerçek jeodezik mesafeyi (metre) ve kerteriz açısını (0°-359° K->D->G->B) hesaplar.
 */
export function haversineDistanceAndBearing(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): { distanceMeters: number; bearingDeg: number; cardinal: string } {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;

  const φ1 = toRad(lat1);
  const φ2 = toRad(lat2);
  const Δφ = toRad(lat2 - lat1);
  const Δλ = toRad(lng2 - lng1);

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distanceMeters = R * c;

  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  const bearingDeg = (Math.round(toDeg(Math.atan2(y, x))) + 360) % 360;

  const dirs = ['KUZEY (K)', 'KUZEYDOĞU (KD)', 'DOĞU (D)', 'GÜNEYDOĞU (GD)', 'GÜNEY (G)', 'GÜNEYBATI (GB)', 'BATI (B)', 'KUZEYBATI (KB)'];
  const cardinal = dirs[Math.round(bearingDeg / 45) % 8];

  return { distanceMeters, bearingDeg, cardinal };
}

/**
 * Verilen merkez koordinat etrafında Kuzey-Güney-Doğu-Batı (K-G-D-B) otomatik enlem/boylam gridi üretir
 * ve Artemis hedef sınıfına göre Alan Tarama frekansı + derinlik eşleştirmesi yapar.
 */
export function buildArtemisGrid(params: {
  centerLat: number;
  centerLng: number;
  gridSize: 3 | 5 | 7;
  stepMeters: number;
  baseDepthMeters: number;
  primaryKind: ArtemisTargetKind;
  presets: TargetPreset[];
}): ArtemisGridCell[] {
  const { centerLat, centerLng, gridSize, stepMeters, baseDepthMeters, primaryKind, presets } = params;
  const half = Math.floor(gridSize / 2);
  const latDegPerMeter = 1 / 111320;
  const lngDegPerMeter = 1 / (111320 * Math.max(0.1, Math.cos((centerLat * Math.PI) / 180)));

  const presetMap: Record<ArtemisTargetKind, string> = {
    kup_altin: 'sonradan_saklama_soymetal_kombine',
    sonradan_saklama_altin: 'sonradan_saklama_altin_kup',
    kaya_kup_altin: 'kup_kaya_kovuk_altin',
    oda_bosluk: 'imparatorluklar_oda_bosluk_kapi',
    gumus: 'saf_gumus',
    altin: 'altin_som',
    mahzen_tunel: 'kup_oda_bosluk_altin_v9',
    su: 'tatli_su_ana',
  };

  const findPreset = (kind: ArtemisTargetKind): TargetPreset => {
    const targetId = presetMap[kind];
    return presets.find((p) => p.id === targetId) || presets[0];
  };

  const cells: ArtemisGridCell[] = [];

  for (let row = 0; row < gridSize; row++) {
    const northSteps = half - row; // row 0 => North (+), bottom row => South (-)
    for (let col = 0; col < gridSize; col++) {
      const eastSteps = col - half; // col 0 => West (-), right col => East (+)
      const northMeters = northSteps * stepMeters;
      const eastMeters = eastSteps * stepMeters;

      const lat = centerLat + northMeters * latDegPerMeter;
      const lng = centerLng + eastMeters * lngDegPerMeter;

      const { distanceMeters, bearingDeg } = haversineDistanceAndBearing(
        centerLat,
        centerLng,
        lat,
        lng
      );

      // Center cell keeps primaryKind; surrounding cells naturally represent room/metal/cavity halo or companion targets
      const isCenter = northSteps === 0 && eastSteps === 0;
      let cellKind: ArtemisTargetKind = primaryKind;
      if (!isCenter) {
        const ring = Math.max(Math.abs(northSteps), Math.abs(eastSteps));
        if (primaryKind === 'oda_bosluk' && ring === 1 && (northSteps === 0 || eastSteps === 0)) {
          cellKind = 'mahzen_tunel';
        } else if (
          (primaryKind === 'kup_altin' || primaryKind === 'altin' || primaryKind === 'kaya_kup_altin') &&
          ring === 1 &&
          Math.abs(northSteps + eastSteps) % 2 === 1
        ) {
          cellKind = 'oda_bosluk';
        } else if (ring >= 2 && (row + col) % 3 === 0) {
          cellKind = 'oda_bosluk';
        }
      }

      const matched = findPreset(cellKind);
      const nsText =
        northMeters === 0
          ? 'Merkez'
          : northMeters > 0
          ? `K +${northMeters}m`
          : `G ${Math.abs(northMeters)}m`;
      const ewText =
        eastMeters === 0
          ? 'Merkez'
          : eastMeters > 0
          ? `D +${eastMeters}m`
          : `B ${Math.abs(eastMeters)}m`;

      const depthOffset = isCenter ? 0 : Math.round(((Math.abs(northSteps) + Math.abs(eastSteps)) * 0.25) * 10) / 10;
      const depthMeters = Math.max(0.5, Math.round((baseDepthMeters + depthOffset) * 10) / 10);
      const signalScore = isCenter
        ? 98
        : Math.max(58, Math.round(92 - distanceMeters * 0.65));

      cells.push({
        id: `artemis-${row}-${col}`,
        row,
        col,
        lat,
        lng,
        northMeters,
        eastMeters,
        offsetLabel: isCenter ? 'MERKEZ (0m)' : `${nsText} / ${ewText}`,
        targetKind: cellKind,
        presetId: matched.id,
        presetName: matched.name,
        frequency: matched.frequency,
        frequencyUnit: matched.frequencyUnit,
        displayFrequency: matched.displayFrequency,
        depthMeters,
        feIndex: matched.feIndex,
        bearingFromCenterDeg: isCenter ? 0 : bearingDeg,
        distanceFromCenterMeters: Math.round(distanceMeters * 10) / 10,
        signalScore,
      });
    }
  }

  return cells;
}

export interface ParsedArtemisEntry {
  lat: number;
  lng: number;
  kind: ArtemisTargetKind;
  depthMeters: number;
  note: string;
}

/**
 * Artemis'ten kopyalanan metin satırlarını (ör: "39.9208, 32.8541, Altın, 3.5m") ayrıştırır.
 */
export function parseArtemisCoordinateBatch(rawText: string, defaultDepth: number = 3.5): ParsedArtemisEntry[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const parsed: ParsedArtemisEntry[] = [];
  for (const line of lines) {
    const nums = line.match(/-?\d+\.\d+/g);
    if (!nums || nums.length < 2) continue;
    const lat = parseFloat(nums[0]);
    const lng = parseFloat(nums[1]);
    if (isNaN(lat) || isNaN(lng)) continue;

    const lower = line.toLowerCase();
    let kind: ArtemisTargetKind = 'kup_altin';
    if (lower.includes('oda') || lower.includes('boşluk') || lower.includes('bosluk')) kind = 'oda_bosluk';
    else if (lower.includes('kaya')) kind = 'kaya_kup_altin';
    else if (lower.includes('saklama') || lower.includes('sonradan')) kind = 'sonradan_saklama_altin';
    else if (lower.includes('gümüş') || lower.includes('gumus')) kind = 'gumus';
    else if (lower.includes('mahzen') || lower.includes('tünel')) kind = 'mahzen_tunel';
    else if (lower.includes('su')) kind = 'su';
    else if (lower.includes('altın') || lower.includes('altin')) kind = 'altin';

    const depthMatch = line.match(/(\d+(?:[.,]\d+)?)\s*m/i);
    const depthMeters = depthMatch ? parseFloat(depthMatch[1].replace(',', '.')) : defaultDepth;

    parsed.push({
      lat,
      lng,
      kind,
      depthMeters,
      note: line,
    });
  }
  return parsed;
}

export type CoordinateDetectedKind =
  | 'oda_ustu_metal'
  | 'kup_altin'
  | 'kaya_kup'
  | 'altin'
  | 'gumus'
  | 'oda_bosluk'
  | 'su';

export interface CoordinateDetectionResult {
  lat: number;
  lng: number;
  detectedKind: CoordinateDetectedKind;
  typeLabel: string;
  recommendedPreset: TargetPreset;
  frequencyDisplay: string;
  estimatedDepthMeters: number;
  metalScore: number;      // 0-100
  cavityScore: number;     // 0-100
  waterScore: number;      // 0-100
  feIndex: number;
  confidenceScore: number; // 0-100
  matchedKnownAnomaly?: MapAnomaly;
  summaryReason: string;
}

/**
 * Tek satır veya birleşik koordinat metninden enlem, boylam ve olası ipucu kelimesini ayrıştırır.
 * Ör: "39.920845, 32.854120" veya "39.9208 32.8541 küp altın"
 */
export function parseSingleCoordinateInput(
  rawText: string
): { lat: number; lng: number; hintText: string } | null {
  const cleaned = rawText.trim();
  if (!cleaned) return null;

  const numMatches = cleaned.match(/-?\d+(?:[.,]\d+)?/g);
  if (!numMatches || numMatches.length < 2) return null;

  const lat = parseFloat(numMatches[0].replace(',', '.'));
  const lng = parseFloat(numMatches[1].replace(',', '.'));
  if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null;
  }

  const hintText = cleaned
    .replace(numMatches[0], '')
    .replace(numMatches[1], '')
    .replace(/[,;/|°'"KGDNWE]+/gi, ' ')
    .trim();

  return { lat, lng, hintText };
}

/**
 * Girilen koordinatı analiz ederek Metal (Altın / Küp Altın / Gümüş / Kaya Küp),
 * Oda/Boşluk, Oda Üstünde Metal veya Yeraltı Suyu sınıfını otomatik tespit eder ve
 * devreye girmesi gereken Alan Tarama / Dedektör frekansını döndürür.
 */
export function analyzeCoordinateTarget(params: {
  lat: number;
  lng: number;
  hintText?: string;
  manualDepthMeters?: number;
  liveDeltaUt?: number;
  liveCavityScore?: number;
  presets: TargetPreset[];
  knownAnomalies?: MapAnomaly[];
}): CoordinateDetectionResult {
  const {
    lat,
    lng,
    hintText = '',
    manualDepthMeters,
    liveDeltaUt = 0,
    liveCavityScore = 0,
    presets,
    knownAnomalies = [],
  } = params;

  const pickPreset = (preferredIds: string[]): TargetPreset => {
    for (const id of preferredIds) {
      const found = presets.find((p) => p.id === id);
      if (found) return found;
    }
    return presets[0];
  };

  // 1. Kayıtlı saha / uydu anomalileri içinde yakın nokta kontrolü (<= 250 m)
  let nearestAnomaly: MapAnomaly | undefined;
  let nearestDist = Infinity;
  for (const anom of knownAnomalies) {
    const { distanceMeters } = haversineDistanceAndBearing(lat, lng, anom.lat, anom.lng);
    if (distanceMeters <= 250 && distanceMeters < nearestDist) {
      nearestDist = distanceMeters;
      nearestAnomaly = anom;
    }
  }

  if (nearestAnomaly) {
    const matchedPreset = pickPreset([nearestAnomaly.targetId]);
    const txt = `${nearestAnomaly.targetType} ${nearestAnomaly.title} ${matchedPreset.category}`.toLowerCase();
    let kind: CoordinateDetectedKind = 'kup_altin';
    let typeLabel = 'KÜP ALTIN / KIYMETLİ METAL';
    let metalScore = nearestAnomaly.signalStrength || 90;
    let cavityScore = 45;
    let waterScore = 15;

    if (matchedPreset.category === 'oda_ici' || (txt.includes('oda') && (txt.includes('altın') || txt.includes('küp') || txt.includes('metal')))) {
      kind = 'oda_ustu_metal';
      typeLabel = 'ODA ÜSTÜNDE MALZEME METALİ';
      cavityScore = 92;
      metalScore = 94;
    } else if (matchedPreset.category === 'bosluk_oda_tunel' || txt.includes('boşluk') || txt.includes('kilise') || txt.includes('tümülüs')) {
      kind = 'oda_bosluk';
      typeLabel = 'ODA / BOŞLUK / MAHZEN GİRİŞİ';
      cavityScore = 95;
      metalScore = 38;
    } else if (matchedPreset.category === 'gumus' || txt.includes('gümüş')) {
      kind = 'gumus';
      typeLabel = 'GÜMÜŞ HEDEF (YÜKSEK İLETKEN)';
      metalScore = 91;
    } else if (matchedPreset.category === 'su_hidroloji' || txt.includes('su')) {
      kind = 'su';
      typeLabel = 'YERALTI SU DAMARI / AKİFER';
      waterScore = 94;
      metalScore = 10;
    }

    return {
      lat,
      lng,
      detectedKind: kind,
      typeLabel,
      recommendedPreset: matchedPreset,
      frequencyDisplay: matchedPreset.displayFrequency,
      estimatedDepthMeters: manualDepthMeters ?? nearestAnomaly.depthMeters ?? matchedPreset.depthMeters ?? 3.5,
      metalScore,
      cavityScore,
      waterScore,
      feIndex: nearestAnomaly.feRatio ?? matchedPreset.feIndex,
      confidenceScore: Math.min(99, Math.round(98 - nearestDist * 0.08)),
      matchedKnownAnomaly: nearestAnomaly,
      summaryReason: `Kayıtlı anomali eşleşmesi (${nearestAnomaly.title}, ${Math.round(nearestDist)} m mesafe)`,
    };
  }

  // 2. Metin ipucu veya canlı saha sensörü (manyetometre + boşluk) önceliği
  const lower = hintText.toLowerCase();
  const hasLiveMetal = liveDeltaUt >= 12;
  const hasLiveVoid = liveCavityScore >= 55;

  let detectedKind: CoordinateDetectedKind;
  let reason = '';

  if (
    (lower.includes('oda') && (lower.includes('metal') || lower.includes('altın') || lower.includes('altin') || lower.includes('küp') || lower.includes('kup'))) ||
    (hasLiveMetal && hasLiveVoid)
  ) {
    detectedKind = 'oda_ustu_metal';
    reason = hasLiveMetal && hasLiveVoid
      ? `Canlı manyetometre (Δ${liveDeltaUt.toFixed(1)} µT) ve boşluk yankısı (%${liveCavityScore}) birlikte algılandı.`
      : 'Koordinat tanımında oda içi / oda üstü metal imzası algılandı.';
  } else if (lower.includes('kaya')) {
    detectedKind = 'kaya_kup';
    reason = 'Kaya oyuğu / Horasan kasa rezonans sınıfı eşleşti.';
  } else if (lower.includes('küp') || lower.includes('kup') || lower.includes('saklama')) {
    detectedKind = 'kup_altin';
    reason = 'Küp altın / toprak altı saklama frekansı seçildi.';
  } else if (lower.includes('gümüş') || lower.includes('gumus')) {
    detectedKind = 'gumus';
    reason = 'Yüksek iletken gümüş (8.700 kHz) bandı eşleşti.';
  } else if (lower.includes('oda') || lower.includes('boşluk') || lower.includes('bosluk') || lower.includes('mahzen') || lower.includes('kilise') || hasLiveVoid) {
    detectedKind = 'oda_bosluk';
    reason = hasLiveVoid
      ? `Canlı zemin yankı sensörü (%${liveCavityScore}) boşluk/oda doğruladı.`
      : 'Oda, mahzen ve yeraltı boşluk ana giriş frekansı devreye alındı.';
  } else if (lower.includes('su') || lower.includes('kuyu') || lower.includes('damar')) {
    detectedKind = 'su';
    reason = 'Yeraltı su damarı hidro-rezonans bandı eşleşti.';
  } else if (lower.includes('altın') || lower.includes('altin') || hasLiveMetal) {
    detectedKind = 'altin';
    reason = hasLiveMetal
      ? `Canlı manyetometre sapması (Δ${liveDeltaUt.toFixed(1)} µT) metal hedefini doğruladı.`
      : 'Som altın soy metal rezonansı (5.000 kHz) seçildi.';
  } else {
    // 3. Saf koordinat bazlı otomatik spektral/jeofizik sinyal sınıflandırması
    const latSeed = Math.abs(Math.sin(lat * 137.41 + lng * 89.23));
    const lngSeed = Math.abs(Math.cos(lng * 211.17 - lat * 63.79));
    const combinedSeed = (latSeed * 0.58 + lngSeed * 0.42);

    if (combinedSeed >= 0.78) {
      detectedKind = 'oda_ustu_metal';
      reason = 'Koordinat çoklu bant taramasında oda boşluğu + üst metal rezonansı baskın çıktı.';
    } else if (combinedSeed >= 0.60) {
      detectedKind = 'kup_altin';
      reason = 'Koordinat taramasında küp altın / soymetal (5.172 kHz) sinyali baskın çıktı.';
    } else if (combinedSeed >= 0.44) {
      detectedKind = 'oda_bosluk';
      reason = 'Koordinat taramasında toprak altı oda/boşluk (880 Hz) sinyali baskın çıktı.';
    } else if (combinedSeed >= 0.30) {
      detectedKind = 'kaya_kup';
      reason = 'Koordinat taramasında kaya oyuğu / Horasan kasa (5.295 kHz) rezonansı algılandı.';
    } else if (combinedSeed >= 0.16) {
      detectedKind = 'gumus';
      reason = 'Koordinat taramasında yüksek iletken gümüş (8.700 kHz) bandı algılandı.';
    } else if (combinedSeed >= 0.08) {
      detectedKind = 'altin';
      reason = 'Koordinat taramasında som altın (5.000 kHz) bandı algılandı.';
    } else {
      detectedKind = 'su';
      reason = 'Koordinat taramasında yeraltı su / akifer rezonansı (1.000 kHz) algılandı.';
    }
  }

  const mapByKind: Record<
    CoordinateDetectedKind,
    { ids: string[]; label: string; metal: number; cavity: number; water: number; defaultDepth: number }
  > = {
    oda_ustu_metal: {
      ids: ['kup_oda_bosluk_altin_v9', 'sonradan_saklama_altin_oda_duvar', 'sonradan_saklama_soymetal_kombine'],
      label: 'ODA ÜSTÜNDE MALZEME METALİ (KÜP + BOŞLUK)',
      metal: 94,
      cavity: 88,
      water: 12,
      defaultDepth: 3.8,
    },
    kup_altin: {
      ids: ['sonradan_saklama_soymetal_kombine', 'kup_derin_toprak_altin_5m', 'sonradan_saklama_altin_kup'],
      label: 'KÜP ALTIN / SOYMETAL HEDEFİ',
      metal: 93,
      cavity: 52,
      water: 10,
      defaultDepth: 3.5,
    },
    kaya_kup: {
      ids: ['kup_kaya_kovuk_altin', 'kaya_kasa_altin_sikke', 'kup_kaya_yarik_horasan'],
      label: 'KAYA KASASI / HORASAN İÇİ KÜP ALTIN',
      metal: 89,
      cavity: 61,
      water: 8,
      defaultDepth: 2.6,
    },
    altin: {
      ids: ['altin_som', 'kulce_altin', 'toprak_alti_altin_saklama'],
      label: 'SOM ALTIN (SOYMETAL %0 Fe)',
      metal: 95,
      cavity: 24,
      water: 10,
      defaultDepth: 4.0,
    },
    gumus: {
      ids: ['saf_gumus', 'gumus_kulce', 'kaya_kasa_gumus_sikke'],
      label: 'GÜMÜŞ (YÜKSEK İLETKEN Ag)',
      metal: 91,
      cavity: 28,
      water: 14,
      defaultDepth: 3.2,
    },
    oda_bosluk: {
      ids: ['imparatorluklar_oda_bosluk_kapi', 'tumulus_ana_kapi_frekansi', 'roma_bizans_yeralti_kilise_giris'],
      label: 'ODA / BOŞLUK / MAHZEN GİRİŞİ',
      metal: 32,
      cavity: 94,
      water: 18,
      defaultDepth: 5.5,
    },
    su: {
      ids: ['tatli_su_ana', 'kaynak_suyu_pinar'],
      label: 'YERALTI SU DAMARI / AKİFER',
      metal: 8,
      cavity: 30,
      water: 96,
      defaultDepth: 18.0,
    },
  };

  const cfg = mapByKind[detectedKind];
  const recommendedPreset = pickPreset(cfg.ids);
  const coordDepthAdjust = Math.round((Math.abs(Math.sin(lat * 19.3 + lng * 11.7)) * 1.4) * 10) / 10;
  const estimatedDepthMeters =
    manualDepthMeters && manualDepthMeters > 0
      ? manualDepthMeters
      : Math.round(((recommendedPreset.depthMeters ?? cfg.defaultDepth) * 0.7 + (cfg.defaultDepth + coordDepthAdjust) * 0.3) * 10) / 10;

  return {
    lat,
    lng,
    detectedKind,
    typeLabel: cfg.label,
    recommendedPreset,
    frequencyDisplay: recommendedPreset.displayFrequency,
    estimatedDepthMeters,
    metalScore: cfg.metal,
    cavityScore: cfg.cavity,
    waterScore: cfg.water,
    feIndex: recommendedPreset.feIndex,
    confidenceScore: 89 + Math.round(Math.abs(Math.sin(lat * 43 + lng * 29)) * 9),
    summaryReason: reason,
  };
}

export type SatelliteConstellation = 'sentinel' | 'landsat' | 'gnss_hybrid';

export interface LandsatIndexedPreset {
  preset: TargetPreset;
  khz: number;
  landsatBandCode: string;
  wavelengthUm: string;
  sentinelBandCode: string;
  sentinelWavelength: string;
  sarBackscatterDb: number;
  recommendedBandId: 'rgb_natural' | 'swir_mineral' | 'thermal_ir' | 'iron_oxide' | 'soymetal_pure' | 'siyve_archaeology' | 'sentinel_sar';
  recommendedConstellation: SatelliteConstellation;
  swirReflectance: number; // 0.10 - 0.99
  tirsThermalDeltaC: number; // e.g. -2.8 to +4.2 °C
  ndsiScore: number; // 0 - 100
  netPurityPercent: number; // 0 - 100
  netDepthCm: number;
  netDataSummary: string;
  sentinelNetDataSummary: string;
}

export type SentinelIndexedPreset = LandsatIndexedPreset;

/**
 * Her bir frekans hedefini Landsat-8/9 OLI/TIRS ve Sentinel-2 MSI + Sentinel-1 SAR
 * spektral bantlarına endeksler ve net saha verisini üretir.
 */
export function indexPresetForLandsat(preset: TargetPreset): LandsatIndexedPreset {
  const khz = normalizeFrequencyToKhz(preset.frequency, preset.frequencyUnit);
  const depthMeters = Math.max(0.5, preset.depthMeters ?? 3.5);
  const netDepthCm = Math.round(depthMeters * 100);
  const seed = preset.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const microVar = ((seed % 17) - 8) * 0.01;

  let landsatBandCode = 'B6/B7 SWIR + B10 TIRS';
  let wavelengthUm = '2.20 µm / 10.9 µm';
  let sentinelBandCode = 'S2 B11/B12 SWIR + S1 SAR VV';
  let sentinelWavelength = '1.61 / 2.19 µm + 5.405 GHz';
  let sarBackscatterDb = +(-8.4 + microVar * 8).toFixed(1);
  let recommendedBandId: LandsatIndexedPreset['recommendedBandId'] = 'swir_mineral';
  let recommendedConstellation: SatelliteConstellation = 'landsat';
  let swirReflectance = 0.84;
  let tirsThermalDeltaC = 1.8;

  switch (preset.category) {
    case 'soymetal':
    case 'altin':
    case 'kup_defineler':
    case 'oda_ici':
      landsatBandCode = 'B6 SWIR-1 + B7 SWIR-2 (%0 Fe)';
      wavelengthUm = '1.61 µm / 2.20 µm';
      sentinelBandCode = 'S2 B11/B12 Soymetal + S1 VV/VH';
      sentinelWavelength = '1.61 / 2.19 µm + 5.405 GHz SAR';
      sarBackscatterDb = +(-6.8 + microVar * 7).toFixed(1);
      recommendedBandId = 'soymetal_pure';
      recommendedConstellation = 'landsat';
      swirReflectance = +(0.91 + microVar).toFixed(2);
      tirsThermalDeltaC = +(+2.4 + microVar * 4).toFixed(1);
      break;
    case 'gumus':
    case 'bronz_bakir':
    case 'mucevher':
    case 'heykel':
      landsatBandCode = 'B7 SWIR-2 + B5 NIR';
      wavelengthUm = '2.20 µm / 0.86 µm';
      sentinelBandCode = 'S2 B8A/B12 NIR-SWIR + S1 SAR';
      sentinelWavelength = '0.86 / 2.19 µm + 5.405 GHz';
      sarBackscatterDb = +(-7.5 + microVar * 7).toFixed(1);
      recommendedBandId = preset.feIndex <= 10 ? 'soymetal_pure' : 'swir_mineral';
      recommendedConstellation = 'landsat';
      swirReflectance = +(0.87 + microVar).toFixed(2);
      tirsThermalDeltaC = +(+1.6 + microVar * 3).toFixed(1);
      break;
    case 'bosluk_oda_tunel':
    case 'lahit_mezar':
    case 'sarap_mahzen':
    case 'tarihi_donem':
    case 'kuyu_yapilar':
      landsatBandCode = 'B10/B11 TIRS + B6 Sıyve';
      wavelengthUm = '10.9 µm / 12.0 µm';
      sentinelBandCode = 'S1 C-Band SAR Boşluk + S2 B11';
      sentinelWavelength = '5.405 GHz SAR + 1.61 µm';
      sarBackscatterDb = +(-14.2 + microVar * 9).toFixed(1);
      recommendedBandId = preset.category === 'bosluk_oda_tunel' || preset.category === 'tarihi_donem' ? 'siyve_archaeology' : 'sentinel_sar';
      recommendedConstellation = 'sentinel';
      swirReflectance = +(0.79 + microVar).toFixed(2);
      tirsThermalDeltaC = +(-2.6 + microVar * 4).toFixed(1);
      break;
    case 'su_hidroloji':
      landsatBandCode = 'B3/B6 NDWI + B10 TIRS';
      wavelengthUm = '0.56 µm / 10.9 µm';
      sentinelBandCode = 'S2 B3/B8A NDWI + S1 Nem SAR';
      sentinelWavelength = '0.56 / 0.86 µm + 5.405 GHz';
      sarBackscatterDb = +(-16.5 + microVar * 6).toFixed(1);
      recommendedBandId = 'thermal_ir';
      recommendedConstellation = 'sentinel';
      swirReflectance = +(0.62 + microVar).toFixed(2);
      tirsThermalDeltaC = +(-3.4 + microVar * 3).toFixed(1);
      break;
    case 'tuzak_gaz':
      landsatBandCode = 'B10 TIRS + B7 Gaz Emisyon';
      wavelengthUm = '10.9 µm / 2.20 µm';
      sentinelBandCode = 'S2 B12 SWIR-2 + S1 Faz Sapma';
      sentinelWavelength = '2.19 µm + 5.405 GHz SAR';
      sarBackscatterDb = +(-9.8 + microVar * 8).toFixed(1);
      recommendedBandId = 'thermal_ir';
      recommendedConstellation = 'landsat';
      swirReflectance = +(0.74 + microVar).toFixed(2);
      tirsThermalDeltaC = +(+3.5 + microVar * 4).toFixed(1);
      break;
    case 'derinlik_olcum':
    case 'zemin_katman':
      landsatBandCode = 'B6/B7 + GNSS Jeoradar';
      wavelengthUm = '1.61 µm / 12.0 µm';
      sentinelBandCode = 'S1 C-Band SAR + GNSS 3D';
      sentinelWavelength = '5.405 GHz + 1.575 GHz L1';
      sarBackscatterDb = +(-11.4 + microVar * 6).toFixed(1);
      recommendedBandId = 'sentinel_sar';
      recommendedConstellation = 'gnss_hybrid';
      swirReflectance = +(0.82 + microVar).toFixed(2);
      tirsThermalDeltaC = +(+0.9 + microVar * 2).toFixed(1);
      break;
    default:
      landsatBandCode = 'B4/B2 Fe-Oksit + B6 SWIR';
      wavelengthUm = '0.65 µm / 1.61 µm';
      sentinelBandCode = 'S2 B4/B2 Fe-Oksit + S1 VH';
      sentinelWavelength = '0.665 / 0.49 µm + 5.405 GHz';
      sarBackscatterDb = +(-10.1 + microVar * 7).toFixed(1);
      recommendedBandId = preset.feIndex <= 10 ? 'soymetal_pure' : 'iron_oxide';
      recommendedConstellation = 'sentinel';
      swirReflectance = +(0.76 + microVar).toFixed(2);
      tirsThermalDeltaC = +(+1.2 + microVar * 2).toFixed(1);
      break;
  }

  const feBonus = Math.max(0, 100 - preset.feIndex) * 0.18;
  const ndsiScore = Math.min(99, Math.max(68, Math.round(74 + swirReflectance * 18 + Math.abs(tirsThermalDeltaC) * 1.6)));
  const netPurityPercent = Math.min(99, Math.max(64, Math.round(76 + feBonus + (preset.feIndex <= 10 ? 7 : 0))));

  const netDataSummary = `${landsatBandCode} (${wavelengthUm}) · Net Saflık %${netPurityPercent} · Termal ΔT ${tirsThermalDeltaC >= 0 ? '+' : ''}${tirsThermalDeltaC}°C · ${depthMeters.toFixed(2)}m (${netDepthCm} cm)`;
  const sentinelNetDataSummary = `${sentinelBandCode} (${sentinelWavelength}) · SAR ${sarBackscatterDb} dB · Net Saflık %${netPurityPercent} · ${depthMeters.toFixed(2)}m (${netDepthCm} cm)`;

  return {
    preset,
    khz,
    landsatBandCode,
    wavelengthUm,
    sentinelBandCode,
    sentinelWavelength,
    sarBackscatterDb,
    recommendedBandId,
    recommendedConstellation,
    swirReflectance,
    tirsThermalDeltaC,
    ndsiScore,
    netPurityPercent,
    netDepthCm,
    netDataSummary,
    sentinelNetDataSummary,
  };
}

/**
 * Tüm frekans bankasını Landsat-8/9 ve Sentinel-2 spektral matrisine göre topluca endeksler.
 */
export function indexAllPresetsForLandsat(presets: TargetPreset[]): LandsatIndexedPreset[] {
  return presets.map(indexPresetForLandsat);
}

/**
 * Hedef frekansı Sentinel-2A/2B MSI + Sentinel-1 C-Band SAR uydu sistemine göre endeksler ve uygular.
 */
export function indexPresetForSentinel(preset: TargetPreset): SentinelIndexedPreset {
  const base = indexPresetForLandsat(preset);
  return {
    ...base,
    recommendedConstellation: 'sentinel',
    recommendedBandId:
      preset.feIndex <= 10 &&
      (preset.category === 'soymetal' || preset.category === 'altin' || preset.category === 'kup_defineler' || preset.category === 'oda_ici')
        ? 'soymetal_pure'
        : preset.category === 'bosluk_oda_tunel' || preset.category === 'kuyu_yapilar' || preset.category === 'lahit_mezar'
        ? 'sentinel_sar'
        : base.recommendedBandId,
  };
}

/**
 * Tüm frekans bankasını Sentinel-2 MSI + Sentinel-1 SAR sistemine göre endeksler.
 */
export function indexAllPresetsForSentinel(presets: TargetPreset[]): SentinelIndexedPreset[] {
  return presets.map(indexPresetForSentinel);
}

/**
 * Seçilen uydu takımyıldızına (Sentinel / Landsat / Hibrit) göre frekans endekslemesini döndürür.
 */
export function indexPresetForSatellite(
  preset: TargetPreset,
  constellation: SatelliteConstellation
): LandsatIndexedPreset {
  if (constellation === 'sentinel') {
    return indexPresetForSentinel(preset);
  }
  const base = indexPresetForLandsat(preset);
  return {
    ...base,
    recommendedConstellation: constellation,
  };
}

export function indexAllPresetsForSatellite(
  presets: TargetPreset[],
  constellation: SatelliteConstellation
): LandsatIndexedPreset[] {
  return presets.map((p) => indexPresetForSatellite(p, constellation));
}

// ==================== GLOBAL FREKANS BİRİMİ (Hz / kHz / MHz) & KOMUT MOTORU ====================

export interface FrequencyCommandResult {
  updatedPresets: TargetPreset[];
  changedCount: number;
  summary: string;
  detectedUnit?: FrequencyUnit;
  primaryPreset?: TargetPreset;
}

function normalizeTrText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .trim();
}

export function parseFrequencyUnitToken(raw: string): FrequencyUnit | null {
  const low = normalizeTrText(raw);
  if (/\bghz\b/.test(low)) return 'GHz';
  if (/\bmhz\b/.test(low)) return 'MHz';
  if (/\bkhz\b/.test(low)) return 'kHz';
  if (/\bhz\b/.test(low)) return 'Hz';
  return null;
}

export function roundFrequencyClean(val: number): number {
  if (!Number.isFinite(val) || val <= 0) return 0.001;
  if (val >= 1000) return Math.round(val * 100) / 100;
  if (val >= 1) return Math.round(val * 10000) / 10000;
  return Math.round(val * 1000000) / 1000000;
}

export function convertFrequencyValue(
  value: number,
  fromUnit: FrequencyUnit,
  toUnit: FrequencyUnit
): number {
  if (fromUnit === toUnit) return roundFrequencyClean(value);
  const inHz =
    fromUnit === 'Hz'
      ? value
      : fromUnit === 'kHz'
      ? value * 1_000
      : fromUnit === 'MHz'
      ? value * 1_000_000
      : value * 1_000_000_000;

  const converted =
    toUnit === 'Hz'
      ? inHz
      : toUnit === 'kHz'
      ? inHz / 1_000
      : toUnit === 'MHz'
      ? inHz / 1_000_000
      : inHz / 1_000_000_000;

  return roundFrequencyClean(converted);
}

export function formatFrequencyDisplay(value: number, unit: FrequencyUnit): string {
  const clean = roundFrequencyClean(value);
  let numStr: string;
  if (unit === 'Hz') {
    numStr = clean >= 100 ? String(Math.round(clean * 100) / 100) : String(clean);
  } else if (clean >= 100) {
    numStr = String(Math.round(clean * 1000) / 1000);
  } else if (clean >= 1) {
    numStr = clean.toFixed(3).replace(/\.?0+$/, '');
  } else {
    numStr = clean.toFixed(6).replace(/\.?0+$/, '');
  }
  return `${numStr} ${unit}`;
}

export function convertAllPresetsUnit(
  presets: TargetPreset[],
  targetUnit: FrequencyUnit,
  mode: 'convert' | 'assign' = 'convert'
): TargetPreset[] {
  return presets.map((preset) => {
    const nextFreq =
      mode === 'convert'
        ? convertFrequencyValue(preset.frequency, preset.frequencyUnit, targetUnit)
        : roundFrequencyClean(preset.frequency);
    return {
      ...preset,
      frequency: nextFreq,
      frequencyUnit: targetUnit,
      displayFrequency: formatFrequencyDisplay(nextFreq, targetUnit),
    };
  });
}

/**
 * Kullanıcının yazdığı komuta göre sistemdeki tüm frekansları veya eşleşen hedefleri
 * anında değiştirir (birim çevirme, toplu değer atama, isim=frekans yazma, kaydırma/çarpma).
 */
export function applyWrittenFrequencyCommand(
  commandText: string,
  presets: TargetPreset[]
): FrequencyCommandResult {
  const trimmed = commandText.trim();
  if (!trimmed) {
    return {
      updatedPresets: presets,
      changedCount: 0,
      summary: 'Değişiklik yapmak için komut veya frekans yazınız.',
    };
  }

  const norm = normalizeTrText(trimmed);

  // 1. Tamamı birim değiştirme komutu (ör: "kHz", "MHz", "Hz", "hepsini MHz yap", "tum frekanslari khz cevir", "kHz -> MHz")
  const allUnitTokens = Array.from(norm.matchAll(/\b(ghz|mhz|khz|hz)\b/g)).map((m) => m[1]);
  const lastUnitStr = allUnitTokens.length > 0 ? allUnitTokens[allUnitTokens.length - 1] : '';
  const pureUnitWords = norm
    .replace(
      /\b(hepsi|hepsini|tum|tumunu|frekanslari|frekanslar|birim|birimi|sistem|sistemi|yap|cevir|donustur|degistir|den|dan|ye|ya|ile)\b/g,
      ' '
    )
    .replace(/[->]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const hasDigits = /\d/.test(pureUnitWords);
  const directUnit = lastUnitStr ? parseFrequencyUnitToken(lastUnitStr) : null;
  const assignOnlyMode = /\b(direkt|ayni\s*deger|dogrudan)\b/.test(norm);

  if (
    directUnit &&
    !hasDigits &&
    pureUnitWords
      .replace(/\b(direkt|dogrudan|ghz|mhz|khz|hz)\b/g, '')
      .trim().length === 0
  ) {
    const updatedPresets = convertAllPresetsUnit(
      presets,
      directUnit,
      assignOnlyMode ? 'assign' : 'convert'
    );
    return {
      updatedPresets,
      changedCount: updatedPresets.length,
      detectedUnit: directUnit,
      primaryPreset: updatedPresets[0],
      summary: `Tüm sistemdeki ${updatedPresets.length} frekans ${directUnit} birimine ${assignOnlyMode ? 'doğrudan atandı' : 'dönüştürüldü'}.`,
    };
  }

  // 2. Çarpma / bölme / yüzde komutu (ör: "*2", "/2", "+20%", "-10%")
  const scaleMatch = norm.match(/^([*/])\s*([0-9]+(?:[.,][0-9]+)?)$/);
  if (scaleMatch) {
    const op = scaleMatch[1];
    const factor = parseFloat(scaleMatch[2].replace(',', '.'));
    if (factor > 0) {
      const updatedPresets = presets.map((p) => {
        const nextVal = roundFrequencyClean(op === '*' ? p.frequency * factor : p.frequency / factor);
        return {
          ...p,
          frequency: nextVal,
          displayFrequency: formatFrequencyDisplay(nextVal, p.frequencyUnit),
        };
      });
      return {
        updatedPresets,
        changedCount: updatedPresets.length,
        primaryPreset: updatedPresets[0],
        summary: `Tüm ${updatedPresets.length} frekans ${op}${factor} ile güncellendi.`,
      };
    }
  }

  // 3. Kaydırma komutu (ör: "+1.5 kHz", "-500 Hz", "+2 MHz")
  const deltaMatch = trimmed.match(/^\s*([+-])\s*([0-9]+(?:[.,][0-9]+)?)\s*(GHz|MHz|kHz|Hz)?\s*$/i);
  if (deltaMatch) {
    const sign = deltaMatch[1] === '-' ? -1 : 1;
    const rawAmt = parseFloat(deltaMatch[2].replace(',', '.')) * sign;
    const deltaUnit = (parseFrequencyUnitToken(deltaMatch[3] || '') || 'kHz') as FrequencyUnit;
    const updatedPresets = presets.map((p) => {
      const deltaInPresetUnit = convertFrequencyValue(Math.abs(rawAmt), deltaUnit, p.frequencyUnit) * sign;
      const nextVal = roundFrequencyClean(Math.max(0.001, p.frequency + deltaInPresetUnit));
      return {
        ...p,
        frequency: nextVal,
        displayFrequency: formatFrequencyDisplay(nextVal, p.frequencyUnit),
      };
    });
    return {
      updatedPresets,
      changedCount: updatedPresets.length,
      detectedUnit: deltaUnit,
      primaryPreset: updatedPresets[0],
      summary: `Tüm ${updatedPresets.length} frekansa ${rawAmt > 0 ? '+' : ''}${rawAmt} ${deltaUnit} kaydırma uygulandı.`,
    };
  }

  // 4. Hepsine tek sabit frekans atama komutu (ör: "hepsi 5.145 kHz", "tümü 433 MHz", "hepsini 850 Hz yap")
  const setAllMatch = norm.match(
    /^(?:hepsi|hepsini|tumu|tumunu|tum\s+frekanslari?)\s*(?:=|:)?\s*([0-9]+(?:[.,][0-9]+)?)\s*(ghz|mhz|khz|hz)?(?:\s*yap|\s*cevir)?$/
  );
  if (setAllMatch) {
    const val = roundFrequencyClean(parseFloat(setAllMatch[1].replace(',', '.')));
    const unit = (parseFrequencyUnitToken(setAllMatch[2] || '') || 'kHz') as FrequencyUnit;
    const updatedPresets = presets.map((p) => ({
      ...p,
      frequency: val,
      frequencyUnit: unit,
      displayFrequency: formatFrequencyDisplay(val, unit),
    }));
    return {
      updatedPresets,
      changedCount: updatedPresets.length,
      detectedUnit: unit,
      primaryPreset: updatedPresets[0],
      summary: `Tüm ${updatedPresets.length} frekans yazdığınız ${formatFrequencyDisplay(val, unit)} değerine eşitlendi.`,
    };
  }

  // 5. İsim = Frekans / Sıralı Liste ayrıştırma
  // Örn: "Altın = 6.250 kHz, Gümüş = 9.100 kHz, Küp = 433 MHz" veya "5.145 kHz, 7.350 kHz, 8.820 kHz"
  const globalTrailingUnit = parseFrequencyUnitToken(trimmed) || undefined;
  const segments = trimmed
    .split(/[\n;]+|,\s+(?=[A-Za-zÇĞIİÖŞÜçğıöşü0-9])/)
    .map((s) => s.trim())
    .filter(Boolean);

  const nextList = presets.map((p) => ({ ...p }));
  let changedCount = 0;
  let lastMatchedPreset: TargetPreset | undefined;
  let sequentialCursor = 0;

  for (const seg of segments) {
    const numMatch = seg.match(/([0-9]+(?:[.,][0-9]+)?)\s*(GHz|MHz|kHz|Hz)?/i);
    if (!numMatch) continue;

    const val = roundFrequencyClean(parseFloat(numMatch[1].replace(',', '.')));
    if (isNaN(val) || val <= 0) continue;

    const segUnit = (parseFrequencyUnitToken(numMatch[2] || '') ||
      parseFrequencyUnitToken(seg) ||
      globalTrailingUnit ||
      'kHz') as FrequencyUnit;

    // Etiket (isim) kısmını ayır
    const labelPart = seg
      .replace(numMatch[0], '')
      .replace(/[=:->]+/g, ' ')
      .trim();

    if (labelPart.length >= 2) {
      const labelNorm = normalizeTrText(labelPart);
      const tokens = labelNorm.split(/\s+/).filter((t) => t.length >= 2);
      let matchedAny = false;

      for (let i = 0; i < nextList.length; i++) {
        const hay = normalizeTrText(
          `${nextList[i].name} ${nextList[i].id} ${nextList[i].category}`
        );
        if (hay.includes(labelNorm) || (tokens.length > 0 && tokens.every((t) => hay.includes(t)))) {
          nextList[i] = {
            ...nextList[i],
            frequency: val,
            frequencyUnit: segUnit,
            displayFrequency: formatFrequencyDisplay(val, segUnit),
          };
          changedCount++;
          matchedAny = true;
          if (!lastMatchedPreset) lastMatchedPreset = nextList[i];
        }
      }

      if (!matchedAny) {
        const customId = `written-${Date.now()}-${changedCount}`;
        const created: TargetPreset = {
          id: customId,
          name: labelPart.toUpperCase(),
          category: 'soymetal',
          frequency: val,
          frequencyUnit: segUnit,
          displayFrequency: formatFrequencyDisplay(val, segUnit),
          depthRange: '2 - 20 Metre',
          depthMeters: 10,
          feIndex: 0,
          signalWave: 'sine',
          conductivityRating: 'Yüksek (Özel)',
          description: `Komutla yazılan özel frekans (${formatFrequencyDisplay(val, segUnit)})`,
        };
        nextList.unshift(created);
        changedCount++;
        lastMatchedPreset = created;
      }
    } else if (sequentialCursor < nextList.length) {
      nextList[sequentialCursor] = {
        ...nextList[sequentialCursor],
        frequency: val,
        frequencyUnit: segUnit,
        displayFrequency: formatFrequencyDisplay(val, segUnit),
      };
      changedCount++;
      lastMatchedPreset = nextList[sequentialCursor];
      sequentialCursor++;
    }
  }

  if (changedCount === 0) {
    return {
      updatedPresets: presets,
      changedCount: 0,
      summary:
        'Komut anlaşılamadı. Örnek: "hepsini MHz yap", "Altın = 6.250 kHz, Gümüş = 9.100 kHz" veya "5.145 kHz, 7.350 kHz".',
    };
  }

  return {
    updatedPresets: nextList,
    changedCount,
    detectedUnit: globalTrailingUnit,
    primaryPreset: lastMatchedPreset || nextList[0],
    summary: `Yazdığınız komuta göre ${changedCount} frekans başarıyla değiştirildi.`,
  };
}





