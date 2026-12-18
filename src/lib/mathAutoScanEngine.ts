import { FrequencyUnit, TargetPreset } from '../types/detector';
import { computeQuadBandFromDepthAndSatellite, GprTargetKind } from './gprEmiEngine';

export type QuadBandId = 'BAND_HZ' | 'BAND_KHZ' | 'BAND_MHZ' | 'BAND_GHZ';

export interface QuadFrequencyBandMeta {
  id: QuadBandId;
  unitLabel: FrequencyUnit;
  titleTr: string;
  presets: number[];
  referenceValue: number;
  roleNoteTr: string;
}

export const QUAD_FREQUENCY_BANDS: Record<QuadBandId, QuadFrequencyBandMeta> = {
  BAND_HZ: {
    id: 'BAND_HZ',
    unitLabel: 'Hz',
    titleTr: 'Düşük Frekans / Manyetik-Sismik (Hz)',
    presets: [5.0, 20.0, 50.0, 120.0, 250.0],
    referenceValue: 50.0,
    roleNoteTr: 'Derin katman, büyük kütle, oda/tünel sürekliliği ve düşük frekanslı örnekleme',
  },
  BAND_KHZ: {
    id: 'BAND_KHZ',
    unitLabel: 'kHz',
    titleTr: 'EM / İndüksiyon & Girdap Akımı (kHz)',
    presets: [4.0, 7.18, 8.86, 9.14, 12.0, 14.62, 16.85, 24.0, 48.0, 96.0],
    referenceValue: 24.0,
    roleNoteTr: 'Metal/alaşım iletkenliği, para mürekkebi/folyosu, nem/su/kil yanıtı ve yakın-orta derinlik ayrımı',
  },
  BAND_MHZ: {
    id: 'BAND_MHZ',
    unitLabel: 'MHz',
    titleTr: 'GPR Radar Darbe Bandı (MHz)',
    presets: [100.0, 250.0, 400.0, 900.0, 1500.0],
    referenceValue: 400.0,
    roleNoteTr: 'TWT yansıması, katman/boşluk/tünel/lahit/heykel sınır derinliği (0–100 m)',
  },
  BAND_GHZ: {
    id: 'BAND_GHZ',
    unitLabel: 'GHz',
    titleTr: 'Yüksek Çözünürlük Radar / Mikrodalga (GHz)',
    presets: [1.2, 2.0, 2.6, 4.0, 6.0],
    referenceValue: 2.0,
    roleNoteTr: 'Çok sığ yüzey altı, ince şerit/folyo/plastik/dolar-euro para/sikke/heykel yüzeyi yüksek çözünürlük',
  },
};

export interface SubsurfaceCatalogItem {
  code: string;
  titleTr: string;
  groupTr: string;
  idealAnomaly01: number;
  idealThermalDeltaC: number;
  idealDielectricEr: number;
  depthWindowM: [number, number];
  bestBand: QuadBandId;
  recommendedFreqValue: number;
  feIndex: number;
}

export const FULL_SUBSURFACE_CATALOG: SubsurfaceCatalogItem[] = [
  // Soymetaller, Metaller, Alaşımlar & Kıymetliler
  { code: 'ALTIN', titleTr: 'Altın', groupTr: 'Soymetal', idealAnomaly01: 0.82, idealThermalDeltaC: 1.4, idealDielectricEr: 16.0, depthWindowM: [1.0, 100.0], bestBand: 'BAND_MHZ', recommendedFreqValue: 5.145, feIndex: 0 },
  { code: 'GUMUS', titleTr: 'Gümüş', groupTr: 'Soymetal', idealAnomaly01: 0.72, idealThermalDeltaC: 1.1, idealDielectricEr: 15.0, depthWindowM: [0.8, 85.0], bestBand: 'BAND_KHZ', recommendedFreqValue: 8.70, feIndex: 2 },
  { code: 'BRONZ', titleTr: 'Bronz', groupTr: 'Metal Alaşım', idealAnomaly01: 0.66, idealThermalDeltaC: 0.9, idealDielectricEr: 14.0, depthWindowM: [0.6, 80.0], bestBand: 'BAND_KHZ', recommendedFreqValue: 11.4, feIndex: 10 },
  { code: 'ALTIN_MUCEVHER', titleTr: 'Altın Mücevher', groupTr: 'Kıymetli', idealAnomaly01: 0.60, idealThermalDeltaC: 0.8, idealDielectricEr: 12.0, depthWindowM: [0.3, 45.0], bestBand: 'BAND_GHZ', recommendedFreqValue: 2.0, feIndex: 1 },
  { code: 'DEMIR', titleTr: 'Demir', groupTr: 'Ferromanyetik', idealAnomaly01: 0.90, idealThermalDeltaC: 1.6, idealDielectricEr: 18.0, depthWindowM: [0.3, 100.0], bestBand: 'BAND_HZ', recommendedFreqValue: 50.0, feIndex: 96 },
  { code: 'BAKIR', titleTr: 'Bakır', groupTr: 'İletken Metal', idealAnomaly01: 0.68, idealThermalDeltaC: 1.1, idealDielectricEr: 15.5, depthWindowM: [0.5, 75.0], bestBand: 'BAND_KHZ', recommendedFreqValue: 11.7, feIndex: 6 },
  { code: 'KURSUN', titleTr: 'Kurşun', groupTr: 'Ağır Metal', idealAnomaly01: 0.54, idealThermalDeltaC: 0.6, idealDielectricEr: 13.0, depthWindowM: [0.5, 70.0], bestBand: 'BAND_KHZ', recommendedFreqValue: 4.5, feIndex: 10 },
  { code: 'ELMAS', titleTr: 'Elmas', groupTr: 'Kıymetli Taş', idealAnomaly01: 0.25, idealThermalDeltaC: 0.4, idealDielectricEr: 5.7, depthWindowM: [2.5, 100.0], bestBand: 'BAND_MHZ', recommendedFreqValue: 400.0, feIndex: 1 },
  { code: 'CELIK', titleTr: 'Çelik', groupTr: 'Ferromanyetik Alaşım', idealAnomaly01: 0.87, idealThermalDeltaC: 1.5, idealDielectricEr: 17.5, depthWindowM: [0.3, 100.0], bestBand: 'BAND_HZ', recommendedFreqValue: 50.0, feIndex: 87 },
  { code: 'ALUMINYUM', titleTr: 'Alüminyum', groupTr: 'Hafif Metal', idealAnomaly01: 0.55, idealThermalDeltaC: 0.9, idealDielectricEr: 13.5, depthWindowM: [0.2, 55.0], bestBand: 'BAND_KHZ', recommendedFreqValue: 7.18, feIndex: 8 },

  // Diğer Malzemeler, Para & Plastik
  { code: 'CAM', titleTr: 'Cam', groupTr: 'Dielektrik', idealAnomaly01: 0.19, idealThermalDeltaC: -0.5, idealDielectricEr: 6.5, depthWindowM: [0.2, 35.0], bestBand: 'BAND_GHZ', recommendedFreqValue: 2.0, feIndex: 0 },
  { code: 'KEMIK', titleTr: 'Kemik', groupTr: 'Organik Kalıntı', idealAnomaly01: 0.23, idealThermalDeltaC: -0.3, idealDielectricEr: 8.0, depthWindowM: [0.4, 40.0], bestBand: 'BAND_MHZ', recommendedFreqValue: 400.0, feIndex: 0 },
  { code: 'PLASTIK', titleTr: 'Plastik', groupTr: 'Polimer', idealAnomaly01: 0.21, idealThermalDeltaC: -0.4, idealDielectricEr: 3.0, depthWindowM: [0.2, 30.0], bestBand: 'BAND_GHZ', recommendedFreqValue: 2.6, feIndex: 0 },
  { code: 'MAVI_PLASTIK', titleTr: 'Mavi Plastik', groupTr: 'Renkli Polimer', idealAnomaly01: 0.24, idealThermalDeltaC: -0.3, idealDielectricEr: 3.2, depthWindowM: [0.2, 30.0], bestBand: 'BAND_GHZ', recommendedFreqValue: 2.6, feIndex: 0 },
  { code: 'DOLAR_PARA', titleTr: 'Dolar Para', groupTr: 'Kâğıt Para / Şerit', idealAnomaly01: 0.35, idealThermalDeltaC: 0.2, idealDielectricEr: 4.5, depthWindowM: [0.2, 25.0], bestBand: 'BAND_GHZ', recommendedFreqValue: 2.0, feIndex: 5 },
  { code: 'EURO_PARA', titleTr: 'Euro Para', groupTr: 'Para / Folyo', idealAnomaly01: 0.42, idealThermalDeltaC: 0.3, idealDielectricEr: 5.2, depthWindowM: [0.2, 28.0], bestBand: 'BAND_GHZ', recommendedFreqValue: 2.6, feIndex: 7 },

  // Heykeller
  { code: 'MERMER_HEYKEL', titleTr: 'Mermer Heykel', groupTr: 'Heykel / Taş', idealAnomaly01: 0.38, idealThermalDeltaC: -0.6, idealDielectricEr: 8.5, depthWindowM: [0.8, 65.0], bestBand: 'BAND_MHZ', recommendedFreqValue: 400.0, feIndex: 1 },
  { code: 'CAM_HEYKEL', titleTr: 'Cam Heykel', groupTr: 'Heykel / Cam', idealAnomaly01: 0.20, idealThermalDeltaC: -0.5, idealDielectricEr: 6.5, depthWindowM: [0.5, 45.0], bestBand: 'BAND_GHZ', recommendedFreqValue: 2.0, feIndex: 0 },
  { code: 'GUMUS_HEYKEL', titleTr: 'Gümüş Heykel', groupTr: 'Heykel / Soymetal', idealAnomaly01: 0.73, idealThermalDeltaC: 1.1, idealDielectricEr: 15.0, depthWindowM: [0.8, 65.0], bestBand: 'BAND_KHZ', recommendedFreqValue: 12.0, feIndex: 4 },
  { code: 'BRONZ_HEYKEL', titleTr: 'Bronz Heykel', groupTr: 'Heykel / Metal', idealAnomaly01: 0.67, idealThermalDeltaC: 0.9, idealDielectricEr: 14.0, depthWindowM: [0.8, 65.0], bestBand: 'BAND_KHZ', recommendedFreqValue: 12.0, feIndex: 11 },
  { code: 'ALTIN_HEYKEL', titleTr: 'Altın Heykel', groupTr: 'Heykel / Soymetal', idealAnomaly01: 0.83, idealThermalDeltaC: 1.4, idealDielectricEr: 16.0, depthWindowM: [1.0, 75.0], bestBand: 'BAND_MHZ', recommendedFreqValue: 250.0, feIndex: 1 },

  // Lahitler
  { code: 'ALTIN_LAHIT', titleTr: 'Altın Lahit', groupTr: 'Lahit / Soymetal', idealAnomaly01: 0.85, idealThermalDeltaC: 1.5, idealDielectricEr: 16.5, depthWindowM: [2.0, 95.0], bestBand: 'BAND_MHZ', recommendedFreqValue: 250.0, feIndex: 3 },
  { code: 'GUMUS_LAHIT', titleTr: 'Gümüş Lahit', groupTr: 'Lahit / Soymetal', idealAnomaly01: 0.75, idealThermalDeltaC: 1.2, idealDielectricEr: 15.5, depthWindowM: [1.5, 90.0], bestBand: 'BAND_MHZ', recommendedFreqValue: 250.0, feIndex: 6 },
  { code: 'MERMER_LAHIT', titleTr: 'Mermer Lahit', groupTr: 'Lahit / Taş', idealAnomaly01: 0.40, idealThermalDeltaC: -0.7, idealDielectricEr: 8.8, depthWindowM: [1.0, 80.0], bestBand: 'BAND_MHZ', recommendedFreqValue: 400.0, feIndex: 1 },
  { code: 'BRONZ_LAHIT', titleTr: 'Bronz Lahit', groupTr: 'Lahit / Metal', idealAnomaly01: 0.71, idealThermalDeltaC: 1.0, idealDielectricEr: 14.5, depthWindowM: [1.2, 80.0], bestBand: 'BAND_KHZ', recommendedFreqValue: 12.0, feIndex: 11 },
  { code: 'CAM_LAHIT', titleTr: 'Cam Lahit', groupTr: 'Lahit / Cam', idealAnomaly01: 0.22, idealThermalDeltaC: -0.6, idealDielectricEr: 6.8, depthWindowM: [1.0, 55.0], bestBand: 'BAND_GHZ', recommendedFreqValue: 1.2, feIndex: 0 },

  // Tuzaklar, Su, Boşluk, Tünel, Katmanlar, Giriş, Oda & Kap/Kazan
  { code: 'SU_TUZAGI_VE_SU', titleTr: 'Su Tuzakları ve Su', groupTr: 'Su & Tuzak', idealAnomaly01: 0.48, idealThermalDeltaC: -1.8, idealDielectricEr: 80.0, depthWindowM: [1.0, 100.0], bestBand: 'BAND_MHZ', recommendedFreqValue: 100.0, feIndex: 0 },
  { code: 'KAYA_TUZAGI', titleTr: 'Kaya Tuzakları', groupTr: 'Tuzak / Kaya', idealAnomaly01: 0.81, idealThermalDeltaC: 1.2, idealDielectricEr: 11.0, depthWindowM: [1.0, 90.0], bestBand: 'BAND_MHZ', recommendedFreqValue: 250.0, feIndex: 2 },
  { code: 'KUM_TUZAGI', titleTr: 'Kum Tuzakları', groupTr: 'Tuzak / Kum', idealAnomaly01: 0.29, idealThermalDeltaC: -0.4, idealDielectricEr: 5.0, depthWindowM: [0.8, 70.0], bestBand: 'BAND_MHZ', recommendedFreqValue: 400.0, feIndex: 1 },
  { code: 'TOPRAK_TUZAGI', titleTr: 'Toprak Tuzakları', groupTr: 'Tuzak / Toprak', idealAnomaly01: 0.33, idealThermalDeltaC: -0.2, idealDielectricEr: 12.0, depthWindowM: [0.5, 65.0], bestBand: 'BAND_KHZ', recommendedFreqValue: 4.0, feIndex: 2 },
  { code: 'GIRIS_TUNEL_TUZAGI', titleTr: 'Giriş Tünel Tuzakları', groupTr: 'Tuzak / Tünel', idealAnomaly01: 0.74, idealThermalDeltaC: -1.2, idealDielectricEr: 6.0, depthWindowM: [1.0, 100.0], bestBand: 'BAND_MHZ', recommendedFreqValue: 250.0, feIndex: 3 },
  { code: 'BOSLUK', titleTr: 'Boşluk', groupTr: 'Kavite', idealAnomaly01: 0.16, idealThermalDeltaC: -1.5, idealDielectricEr: 1.5, depthWindowM: [1.0, 100.0], bestBand: 'BAND_MHZ', recommendedFreqValue: 100.0, feIndex: 0 },
  { code: 'TUNEL', titleTr: 'Tünel', groupTr: 'Geçit / Tünel', idealAnomaly01: 0.27, idealThermalDeltaC: -1.3, idealDielectricEr: 2.5, depthWindowM: [1.5, 100.0], bestBand: 'BAND_HZ', recommendedFreqValue: 20.0, feIndex: 0 },
  { code: 'KATMANLAR', titleTr: 'Katmanlar', groupTr: 'Stratigrafi', idealAnomaly01: 0.44, idealThermalDeltaC: 0.2, idealDielectricEr: 9.5, depthWindowM: [0.0, 100.0], bestBand: 'BAND_HZ', recommendedFreqValue: 20.0, feIndex: 4 },
  { code: 'GIRIS', titleTr: 'Giriş', groupTr: 'Geçit / Giriş', idealAnomaly01: 0.39, idealThermalDeltaC: -0.9, idealDielectricEr: 4.5, depthWindowM: [0.5, 75.0], bestBand: 'BAND_MHZ', recommendedFreqValue: 250.0, feIndex: 2 },
  { code: 'ODA_BOSLUKLARI', titleTr: 'Oda Boşlukları', groupTr: 'Oda / Kavite', idealAnomaly01: 0.18, idealThermalDeltaC: -1.6, idealDielectricEr: 1.8, depthWindowM: [1.5, 100.0], bestBand: 'BAND_MHZ', recommendedFreqValue: 100.0, feIndex: 1 },
  { code: 'KUP', titleTr: 'Küp', groupTr: 'Seramik Kap', idealAnomaly01: 0.41, idealThermalDeltaC: -0.4, idealDielectricEr: 7.2, depthWindowM: [0.6, 55.0], bestBand: 'BAND_MHZ', recommendedFreqValue: 400.0, feIndex: 2 },
  { code: 'BAKIR_KAZAN_ALTIN_SIKKE', titleTr: 'Bakır Kazan Dolusu Altın veya Sikke', groupTr: 'Kazan & Altın/Sikke', idealAnomaly01: 0.88, idealThermalDeltaC: 1.5, idealDielectricEr: 17.0, depthWindowM: [1.0, 85.0], bestBand: 'BAND_KHZ', recommendedFreqValue: 12.0, feIndex: 4 },
];

export interface MathematicalAutoScanResult {
  stepIndex: number;
  latitude: number;
  longitude: number;
  elevationSurfaceM: number;
  activeBand: QuadBandId;
  hzValue: number;
  khzValue: number;
  mhzValue: number;
  ghzValue: number;
  derivedHz: number;
  derivedKhz: number;
  derivedMhz: number;
  derivedGhz: number;
  thermalDeltaC: number;
  dielectricEr: number;
  waveVelocityMPerNs: number;
  twtNs: number;
  autoDepthM: number;
  anomaly01: number;
  matchedItem: SubsurfaceCatalogItem;
  matchProbabilityPct: number;
  exactDepthStatementTr: string;
  mathFormulaSummaryTr: string;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function runMathematicalAutoScan(params: {
  stepIndex: number;
  centerLat: number;
  centerLon: number;
  selectedBand: QuadBandId;
  hzValue: number;
  khzValue: number;
  mhzValue: number;
  ghzValue: number;
  forcedItem: SubsurfaceCatalogItem | null;
  maxDepthCapM?: number;
}): MathematicalAutoScanResult {
  const {
    stepIndex,
    centerLat,
    centerLon,
    selectedBand,
    hzValue,
    khzValue,
    mhzValue,
    ghzValue,
    forcedItem,
    maxDepthCapM = 100.0,
  } = params;

  const k = Math.max(1, stepIndex);
  const tPhase = k * 0.63;

  const dxMeters = 1.8 * Math.cos(tPhase) + 0.6 * Math.sin(2.0 * tPhase);
  const dyMeters = 1.8 * Math.sin(tPhase) + 0.5 * Math.cos(1.7 * tPhase);
  const lat = centerLat + dyMeters / 110540.0;
  const lon =
    centerLon +
    dxMeters / (111320.0 * Math.max(0.25, Math.cos((centerLat * Math.PI) / 180)));

  const zSurface = 1045.0 + 3.8 * Math.sin(dxMeters * 0.14) + 2.4 * Math.cos(dyMeters * 0.12);

  const r2 = dxMeters * dxMeters + dyMeters * dyMeters;
  const gaussCore = Math.exp(-r2 / 14.0);
  const harmonic = 0.24 * Math.sin(tPhase * 1.3) + 0.12 * Math.cos(tPhase * 2.1);
  const anomaly01 = clamp(0.44 + harmonic + gaussCore * 0.34, 0.05, 0.98);

  const thermalDeltaC = clamp(-1.9 + anomaly01 * 3.6 + 0.4 * Math.sin(tPhase), -2.5, 3.0);
  const dielectricEr = clamp(4.0 + anomaly01 * 14.5 + Math.abs(thermalDeltaC) * 4.2, 1.5, 80.0);

  const velMPerNs = 0.299792458 / Math.sqrt(dielectricEr);

  const depthMultiplier = clamp(maxDepthCapM / 50.0, 0.5, 2.0);
  let bandScale = 1.0;
  if (selectedBand === 'BAND_HZ') {
    bandScale = clamp(50.0 / Math.max(1.0, hzValue), 0.5, 2.6) * depthMultiplier;
  } else if (selectedBand === 'BAND_KHZ') {
    bandScale = clamp(24.0 / Math.max(0.5, khzValue), 0.5, 2.2) * depthMultiplier;
  } else if (selectedBand === 'BAND_MHZ') {
    bandScale = clamp(400.0 / Math.max(25.0, mhzValue), 0.4, 2.4) * depthMultiplier;
  } else {
    bandScale = clamp(2.0 / Math.max(0.2, ghzValue), 0.25, 1.4) * Math.min(1.5, depthMultiplier);
  }

  const baseTwtNs = (24.0 + (k % 19) * 18.5 + anomaly01 * 95.0) * bandScale;
  const rawDepthM = velMPerNs * baseTwtNs * 0.5;
  const autoDepthM = clamp(rawDepthM, 0.2, maxDepthCapM);
  const twtNs = clamp((autoDepthM * 2.0) / Math.max(0.01, velMPerNs), 1.0, 3200.0);

  let matched = forcedItem;
  if (!matched) {
    let bestScore = Number.POSITIVE_INFINITY;
    for (const item of FULL_SUBSURFACE_CATALOG) {
      const anomDist = Math.abs(anomaly01 - item.idealAnomaly01) * 1.5;
      const thermDist = clamp(Math.abs(thermalDeltaC - item.idealThermalDeltaC) / 6.0, 0, 1);
      const inWindow = autoDepthM >= item.depthWindowM[0] && autoDepthM <= item.depthWindowM[1];
      const depthPenalty = inWindow ? 0.0 : 0.22;
      const score = anomDist + thermDist * 0.4 + depthPenalty;
      if (score < bestScore) {
        bestScore = score;
        matched = item;
      }
    }
  }
  const finalMatched = matched ?? FULL_SUBSURFACE_CATALOG[FULL_SUBSURFACE_CATALOG.length - 5];

  const anomSim = clamp(1.0 - Math.abs(anomaly01 - finalMatched.idealAnomaly01) * 1.3, 0.2, 1.0);
  const inWindow =
    autoDepthM >= finalMatched.depthWindowM[0] && autoDepthM <= finalMatched.depthWindowM[1];
  const depthSim = inWindow ? 0.94 : 0.6;
  const matchProbabilityPct = Math.round(clamp((anomSim * 0.6 + depthSim * 0.4) * 95, 25, 95));

  const quadKind: GprTargetKind =
    finalMatched.code.includes('TUNEL')
      ? 'tunel_koridor'
      : finalMatched.code.includes('GIRIS')
      ? 'giris_kapi'
      : finalMatched.code.includes('BOSLUK') || finalMatched.code.includes('ODA')
      ? 'oda_bosluk'
      : finalMatched.feIndex <= 4
      ? 'oda_ustu_soymetal'
      : 'bosluksuz_soymetal';

  const derivedQuad = computeQuadBandFromDepthAndSatellite({
    depthMeters: autoDepthM,
    epsR: dielectricEr,
    targetKind: quadKind,
    selectedSatelliteCount: 82,
  });

  const exactDepthStatementTr = `${autoDepthM.toFixed(2)} metrede: ${finalMatched.titleTr} (${finalMatched.groupTr})`;
  const mathFormulaSummaryTr =
    `d = (v·TWT)/2 = ${autoDepthM.toFixed(2)}m • v=${velMPerNs.toFixed(3)}m/ns • ` +
    `ΔT=${thermalDeltaC.toFixed(1)}°C • εr=${dielectricEr.toFixed(1)} • ` +
    `Oto 4-Bant: ${derivedQuad.hzValue}Hz / ${derivedQuad.khzValue}kHz / ${derivedQuad.mhzValue}MHz / ${derivedQuad.ghzValue}GHz`;

  return {
    stepIndex: k,
    latitude: lat,
    longitude: lon,
    elevationSurfaceM: zSurface,
    activeBand: selectedBand,
    hzValue,
    khzValue,
    mhzValue,
    ghzValue,
    derivedHz: derivedQuad.hzValue,
    derivedKhz: derivedQuad.khzValue,
    derivedMhz: derivedQuad.mhzValue,
    derivedGhz: derivedQuad.ghzValue,
    thermalDeltaC,
    dielectricEr,
    waveVelocityMPerNs: velMPerNs,
    twtNs,
    autoDepthM,
    anomaly01,
    matchedItem: finalMatched,
    matchProbabilityPct,
    exactDepthStatementTr,
    mathFormulaSummaryTr,
  };
}

export function catalogItemToPreset(
  item: SubsurfaceCatalogItem,
  result: MathematicalAutoScanResult
): TargetPreset {
  const bandMeta = QUAD_FREQUENCY_BANDS[result.activeBand];
  const activeVal =
    result.activeBand === 'BAND_HZ'
      ? result.hzValue
      : result.activeBand === 'BAND_KHZ'
      ? result.khzValue
      : result.activeBand === 'BAND_MHZ'
      ? result.mhzValue
      : result.ghzValue;

  const category: TargetPreset['category'] =
    item.code === 'ALTIN' || item.code === 'ALTIN_HEYKEL' || item.code === 'ALTIN_MUCEVHER'
      ? 'altin'
      : item.code === 'GUMUS' || item.code === 'GUMUS_HEYKEL'
      ? 'gumus'
      : item.code.includes('LAHIT')
      ? 'lahit_mezar'
      : item.code.includes('HEYKEL')
      ? 'heykel'
      : item.code.includes('BOSLUK') || item.code.includes('TUNEL') || item.code.includes('GIRIS')
      ? 'bosluk_oda_tunel'
      : item.code.includes('TUZAG')
      ? 'tuzak_gaz'
      : item.code === 'KUP' || item.code === 'BAKIR_KAZAN_ALTIN_SIKKE'
      ? 'kup_defineler'
      : 'diger_metaller';

  return {
    id: `math_auto_${item.code.toLowerCase()}`,
    name: `${item.titleTr} (${item.groupTr})`,
    category,
    frequency: activeVal,
    frequencyUnit: bandMeta.unitLabel,
    displayFrequency: `${activeVal} ${bandMeta.unitLabel} (Matematiksel Otomatik)`,
    depthRange: `${item.depthWindowM[0]} - ${item.depthWindowM[1]} Metre`,
    feIndex: item.feIndex,
    signalWave: item.feIndex >= 50 ? 'pulse' : item.feIndex <= 5 ? 'sine' : 'triangle',
    description: `${item.titleTr} — ${result.mathFormulaSummaryTr}`,
    depthMeters: +result.autoDepthM.toFixed(2),
    conductivityRating: `${item.groupTr} · Uyum %${result.matchProbabilityPct}`,
  };
}

// Offline + Named Regional Location / Coordinate / Address Resolver (0 external API keys)
const KNOWN_REGIONAL_LOCATIONS: Array<{
  keywords: string[];
  label: string;
  lat: number;
  lng: number;
}> = [
  { keywords: ['ankara', 'ulus', 'gordion', 'polatlı', 'polatli'], label: 'Ankara / İç Anadolu Bölgesi', lat: 39.92077, lng: 32.85411 },
  { keywords: ['istanbul', 'surici', 'bizans', 'kadikoy', 'kadıköy'], label: 'İstanbul / Marmara Bölgesi', lat: 41.00824, lng: 28.97836 },
  { keywords: ['izmir', 'efes', 'selcuk', 'selçuk', 'bergama', 'pergamon'], label: 'İzmir / Efes & Bergama Bölgesi', lat: 38.42373, lng: 27.14283 },
  { keywords: ['bursa', 'iznik', 'cumalikizik', 'uludag'], label: 'Bursa / İznik Tarihsel Bölgesi', lat: 40.18853, lng: 29.06096 },
  { keywords: ['konya', 'catalhoyuk', 'çatalhöyük', 'karapinar'], label: 'Konya / Çatalhöyük Ovası', lat: 37.87464, lng: 32.49315 },
  { keywords: ['kapadokya', 'nevsehir', 'nevşehir', 'urgup', 'ürgüp', 'derinkuyu'], label: 'Nevşehir / Kapadokya Yeraltı Şehri', lat: 38.62469, lng: 34.71415 },
  { keywords: ['antalya', 'perge', 'side', 'aspendos', 'likya', 'fethiye'], label: 'Antalya / Likya & Pamfilya Bölgesi', lat: 36.89689, lng: 30.71332 },
  { keywords: ['manisa', 'sardes', 'salihli', 'lidya'], label: 'Manisa / Sardes Lidya Başkenti', lat: 38.48834, lng: 28.04028 },
  { keywords: ['corum', 'çorum', 'hattusa', 'hattuşa', 'bogazkale', 'alacahoyuk'], label: 'Çorum / Hattuşa Hitit Bölgesi', lat: 40.01972, lng: 34.61528 },
  { keywords: ['adana', 'tarsus', 'mersin', 'cukurova', 'çukurova'], label: 'Adana / Kilikya & Çukurova', lat: 37.00167, lng: 35.32889 },
  { keywords: ['diyarbakir', 'diyarbakır', 'zerzevan', 'hasankeyf', 'mardin'], label: 'Diyarbakır / Zerzevan & Mezopotamya', lat: 37.91441, lng: 40.23063 },
  { keywords: ['trabzon', 'sumela', 'sümela', 'rize', 'giresun'], label: 'Trabzon / Doğu Karadeniz', lat: 41.00269, lng: 39.71676 },
  { keywords: ['van', 'tusba', 'tuşba', 'urartu'], label: 'Van / Urartu Kaleleri Bölgesi', lat: 38.50121, lng: 43.37297 },
  { keywords: ['canakkale', 'çanakkale', 'troya', 'truva', 'assos'], label: 'Çanakkale / Troya Tarihi Alanı', lat: 39.9575, lng: 26.23889 },
  { keywords: ['roma', 'rome', 'italya', 'italy', 'cosmo', 'vesuvio', 'etna'], label: 'İtalya / Akdeniz COSMO-SAR Referans Alanı', lat: 41.90278, lng: 12.49637 },
];

export interface ResolvedLocationAddress {
  lat: number;
  lng: number;
  displayName: string;
  source: 'coordinate' | 'regional_db' | 'hashed_address';
}

export function resolveAddressOrCoordinate(query: string): ResolvedLocationAddress {
  const trimmed = query.trim();
  const coordMatch = trimmed.match(/(-?\d+(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d+(?:[.,]\d+)?)/);
  if (coordMatch) {
    const lat = parseFloat(coordMatch[1].replace(',', '.'));
    const lng = parseFloat(coordMatch[2].replace(',', '.'));
    if (!Number.isNaN(lat) && !Number.isNaN(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return {
        lat: +lat.toFixed(6),
        lng: +lng.toFixed(6),
        displayName: `Girilen Koordinat (${lat.toFixed(5)}°, ${lng.toFixed(5)}°)`,
        source: 'coordinate',
      };
    }
  }

  const normalized = trimmed
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');

  for (const loc of KNOWN_REGIONAL_LOCATIONS) {
    if (loc.keywords.some((kw) => normalized.includes(kw))) {
      return {
        lat: loc.lat,
        lng: loc.lng,
        displayName: `${trimmed} → ${loc.label}`,
        source: 'regional_db',
      };
    }
  }

  // Deterministic coordinate hash for any custom written town/village/address
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const latOffset = (((hash >>> 0) % 5000) / 1000) - 2.5;
  const lngOffset = ((((hash >>> 12) % 12000) / 1000) - 6.0);
  const lat = +(39.15 + latOffset).toFixed(6);
  const lng = +(34.25 + lngOffset).toFixed(6);

  return {
    lat,
    lng,
    displayName: trimmed ? `${trimmed} (Harita Koordinat Kilidi)` : 'Ankara Merkez Referans',
    source: 'hashed_address',
  };
}
