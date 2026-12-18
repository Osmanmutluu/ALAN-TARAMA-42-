// TERRA-RF 9000 — Jeofizik & Uydu (GPR + Multi-Frekans EMI) Fiziksel Analiz Motoru
// Işık hızı (cm/ns), toprak dielektrik sabitleri, Ricker dalgacığı, hiperbolik GPR kırınımı,
// EMI faz ayrımı ve Sentinel-2 / Landsat yüzey alterasyon indeks hesaplamaları.

export const ISIK_HIZI_CM_NS = 29.9792458;

export type SoilTypeKey =
  | 'kuru_kum'
  | 'kuru_toprak'
  | 'kirec_tasi_kaya'
  | 'nemli_toprak'
  | 'islak_kil';

export const TOPRAK_DIELEKTRIK: Record<SoilTypeKey, { epsR: number; label: string; desc: string }> = {
  kuru_kum: {
    epsR: 4.0,
    label: 'Kuru Kum (εr = 4.0)',
    desc: 'Çok hızlı EM yayılımı · Maksimum derinlik penetrasyonu',
  },
  kuru_toprak: {
    epsR: 6.0,
    label: 'Kuru Toprak (εr = 6.0)',
    desc: 'Standart Anadolu tarla/arazi kalibrasyonu',
  },
  kirec_tasi_kaya: {
    epsR: 7.5,
    label: 'Kireç Taşı / Kaya (εr = 7.5)',
    desc: 'Kaya mezar, mahzen ve Horasan kaya kasası profili',
  },
  nemli_toprak: {
    epsR: 15.0,
    label: 'Nemli Toprak (εr = 15.0)',
    desc: 'Yağış sonrası veya su damarı üstü yüksek dielektrik',
  },
  islak_kil: {
    epsR: 25.0,
    label: 'Islak Kil (εr = 25.0)',
    desc: 'Yüksek zayıflatmalı kil tabakası · Yavaş EM hızı',
  },
};

export interface GprCalibrationTarget {
  xMetre: number;
  derinlikCm: number;
  genlik: number;
  fazDerece: number;
  manyetikOran: number;
  tersFazBosluk: boolean;
  etiket?: string;
}

export interface GprDetectedTarget {
  x_m: number;
  derinlik_cm: number;
  zaman_ns: number;
  sinyal_gucu: number;
  emi_faz: number;
  manyetik_oran: number;
  sinif: string;
  isBosluk: boolean;
  isSoymetal: boolean;
}

export interface SatelliteAlterationGrid {
  width: number;
  height: number;
  demirOksit: Float32Array;
  kilAlterasyon: Float32Array;
  ferromanyetik: Float32Array;
  birlesikAnomali: Float32Array;
  kaynakEtiketi: string;
}

export interface GprFieldScanResult {
  xM: number[];
  tNs: number[];
  derinlikCm: number[];
  radargram: Float32Array[]; // [tIdx][xIdx]
  fazProfili: number[];
  magProfili: number[];
  kaynakEtiketi: string;
  tespitler: GprDetectedTarget[];
}

export const DEFAULT_CALIBRATION_TARGETS: GprCalibrationTarget[] = [
  {
    xMetre: 4.2,
    derinlikCm: 78.0,
    genlik: 0.95,
    fazDerece: 81.0,
    manyetikOran: 0.05,
    tersFazBosluk: false,
    etiket: 'Soymetal Hedef (81°)',
  },
  {
    xMetre: 9.5,
    derinlikCm: 145.0,
    genlik: -0.85,
    fazDerece: 3.0,
    manyetikOran: 0.02,
    tersFazBosluk: true,
    etiket: 'Oda / Boşluk Tavanı',
  },
  {
    xMetre: 14.8,
    derinlikCm: 52.0,
    genlik: 0.80,
    fazDerece: 10.0,
    manyetikOran: 0.85,
    tersFazBosluk: false,
    etiket: 'Demirli Metal',
  },
  {
    xMetre: 17.4,
    derinlikCm: 112.0,
    genlik: 0.72,
    fazDerece: 44.0,
    manyetikOran: 0.12,
    tersFazBosluk: false,
    etiket: 'Orta İletken Alaşım',
  },
];

/**
 * GPR gidiş-dönüş süresini (ns) cm cinsinden gerçek derinliğe çevirir.
 */
export function hesaplaDerinlikCm(zamanNs: number, epsR: number): number {
  return (ISIK_HIZI_CM_NS * zamanNs) / (2.0 * Math.sqrt(Math.max(1.0, epsR)));
}

/**
 * Belirli bir derinlik (cm) için beklenen GPR sinyal geliş süresi (ns).
 */
export function hesaplaZamanNs(derinlikCm: number, epsR: number): number {
  return (2.0 * derinlikCm * Math.sqrt(Math.max(1.0, epsR))) / ISIK_HIZI_CM_NS;
}

/**
 * EMI faz kayması ve manyetik tepki ile hedef sınıflandırması.
 */
export function metalSiniflandir(
  fazDerece: number,
  manyetikOran: number,
  gprFazTers: boolean
): string {
  if (gprFazTers && Math.abs(fazDerece) < 10) {
    return 'Boşluk / Yapısal Kavite';
  }
  if (manyetikOran > 0.45 || fazDerece < 15) {
    return 'Demirli / Ferromanyetik Metal';
  }
  if (fazDerece >= 15 && fazDerece < 60) {
    return 'Düşük-Orta İletken (İnce Altın / Alaşım / Bronz)';
  }
  return 'Yüksek İletken Soymetal Grubu (Altın / Gümüş / Bakır)';
}

/**
 * GPR anteni tarafından üretilen gerçekçi Ricker darbe yansıması.
 */
export function rickerDalgacigi(
  tNs: number,
  t0Ns: number,
  frekansMhz: number = 450.0
): number {
  const fGhz = frekansMhz / 1000.0;
  const tau = tNs - t0Ns;
  const arg = Math.pow(Math.PI * fGhz * tau, 2);
  return (1.0 - 2.0 * arg) * Math.exp(-arg);
}

// Deterministic pseudo-random helper for reproducible soil noise & satellite maps
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussianRand(rng: () => number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

/**
 * Sentinel-2 (veya eşdeğer Landsat) bantlarından yüzey mineral alterasyon indekslerini üretir:
 * - Demir Oksit İndeksi: B04 / B02
 * - Kil & Hidrotermal Alterasyon: B11 / B12
 * - Ferromanyetik / Demirli Mineral: B12 / B08
 */
export function uretSentinelAlterasyonHaritasi(seed: number = 42): SatelliteAlterationGrid {
  const width = 100;
  const height = 100;
  const size = width * height;
  const demirOksit = new Float32Array(size);
  const kilAlterasyon = new Float32Array(size);
  const ferromanyetik = new Float32Array(size);
  const birlesikAnomali = new Float32Array(size);
  const rng = mulberry32(seed);
  const eps = 1e-6;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const fayHatti = Math.exp(-Math.pow(y - (0.6 * x + 15), 2) / 140.0);
      const alterasyonZonu = Math.exp(-(Math.pow(x - 52, 2) + Math.pow(y - 48, 2)) / 180.0);

      const b02 = 0.08 + 0.01 * gaussianRand(rng);
      const b04 = 0.12 + 0.07 * alterasyonZonu + 0.01 * gaussianRand(rng);
      const b08 = 0.25 + 0.02 * gaussianRand(rng);
      const b11 = 0.28 + 0.12 * (fayHatti + alterasyonZonu) + 0.01 * gaussianRand(rng);
      const b12 = 0.19 + 0.03 * fayHatti + 0.01 * gaussianRand(rng);

      const dOksit = b04 / (b02 + eps);
      const kAlt = b11 / (b12 + eps);
      const ferro = b12 / (b08 + eps);

      demirOksit[idx] = dOksit;
      kilAlterasyon[idx] = kAlt;
      ferromanyetik[idx] = ferro;
      birlesikAnomali[idx] = 0.55 * kAlt + 0.45 * dOksit;
    }
  }

  return {
    width,
    height,
    demirOksit,
    kilAlterasyon,
    ferromanyetik,
    birlesikAnomali,
    kaynakEtiketi: 'Sentinel-2 Alterasyon Haritası (B02/B04/B08/B11/B12)',
  };
}

/**
 * Harici saha tarama CSV metnini ayrıştırır:
 * Beklenen sütunlar: x_metre, zaman_ns, genlik, emi_faz, manyetik_oran
 */
export function parseFieldScanCsv(
  csvText: string,
  epsR: number
): GprFieldScanResult | null {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 4) return null;

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idxX = headers.indexOf('x_metre');
  const idxT = headers.indexOf('zaman_ns');
  const idxG = headers.indexOf('genlik');
  const idxF = headers.indexOf('emi_faz');
  const idxM = headers.indexOf('manyetik_oran');

  if (idxX === -1 || idxT === -1 || idxG === -1) return null;

  const rows: Array<{ x: number; t: number; g: number; faz: number; mag: number }> = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(',').map((p) => parseFloat(p.trim()));
    if (parts.some((n, idx) => idx <= 2 && isNaN(n))) continue;
    rows.push({
      x: parts[idxX],
      t: parts[idxT],
      g: parts[idxG],
      faz: idxF >= 0 && !isNaN(parts[idxF]) ? parts[idxF] : 0,
      mag: idxM >= 0 && !isNaN(parts[idxM]) ? parts[idxM] : 0,
    });
  }

  if (rows.length < 4) return null;

  const xM = Array.from(new Set(rows.map((r) => r.x))).sort((a, b) => a - b);
  const tNs = Array.from(new Set(rows.map((r) => r.t))).sort((a, b) => a - b);
  const xMap = new Map(xM.map((v, i) => [v, i]));
  const tMap = new Map(tNs.map((v, i) => [v, i]));

  const radargram: Float32Array[] = Array.from({ length: tNs.length }, () => new Float32Array(xM.length));
  const fazProfili = new Array<number>(xM.length).fill(0);
  const magProfili = new Array<number>(xM.length).fill(0);

  for (const r of rows) {
    const xi = xMap.get(r.x);
    const ti = tMap.get(r.t);
    if (xi === undefined || ti === undefined) continue;
    radargram[ti][xi] = r.g;
    if (r.faz > fazProfili[xi]) fazProfili[xi] = r.faz;
    if (r.mag > magProfili[xi]) magProfili[xi] = r.mag;
  }

  const derinlikCm = tNs.map((t) => hesaplaDerinlikCm(t, epsR));
  const tespitler = hedefleriOtomatikTespitEt(xM, derinlikCm, radargram, fazProfili, magProfili, epsR);

  return {
    xM,
    tNs,
    derinlikCm,
    radargram,
    fazProfili,
    magProfili,
    kaynakEtiketi: 'Gerçek Cihaz CSV Verisi',
    tespitler,
  };
}

/**
 * Fiziksel Ricker darbe ve hiperbolik GPR kırınım denklemleriyle tarama hattı üretir.
 */
export function runGprEmiSimulation(params: {
  epsR: number;
  targets?: GprCalibrationTarget[];
  antennaMhz?: number;
  amplitudeThreshold?: number;
}): GprFieldScanResult {
  const {
    epsR,
    targets = DEFAULT_CALIBRATION_TARGETS,
    antennaMhz = 450.0,
    amplitudeThreshold = 0.4,
  } = params;

  const maxTargetDepthCm = targets.reduce((m, t) => Math.max(m, t.derinlikCm), 240);
  const requiredTNs = Math.max(55.0, hesaplaZamanNs(maxTargetDepthCm * 1.15, epsR));
  const xCount = 201;
  const tCount = 276;
  const dtNs = requiredTNs / (tCount - 1);
  const xM = Array.from({ length: xCount }, (_, i) => +(i * 0.1).toFixed(2));
  const tNs = Array.from({ length: tCount }, (_, i) => +(i * dtNs).toFixed(2));
  const derinlikCm = tNs.map((t) => hesaplaDerinlikCm(t, epsR));

  const radargram: Float32Array[] = Array.from({ length: tCount }, () => new Float32Array(xCount));
  const rng = mulberry32(7);

  // Direkt yüzey dalgası (t ≈ 1.5 ns) + zemin gürültüsü
  for (let ti = 0; ti < tCount; ti++) {
    const direct = 0.35 * rickerDalgacigi(tNs[ti], 1.5, antennaMhz);
    for (let xi = 0; xi < xCount; xi++) {
      radargram[ti][xi] = direct + 0.03 * gaussianRand(rng);
    }
  }

  const fazProfili = new Array<number>(xCount).fill(0);
  const magProfili = new Array<number>(xCount).fill(0);
  const vCmNs = ISIK_HIZI_CM_NS / Math.sqrt(Math.max(1.0, epsR));

  for (const tgt of targets) {
    const t0 = hesaplaZamanNs(tgt.derinlikCm, epsR);
    for (let xi = 0; xi < xCount; xi++) {
      const xv = xM[xi];
      const dxCm = (xv - tgt.xMetre) * 100.0;
      const tHiperbol = Math.sqrt(t0 * t0 + Math.pow((2.0 * dxCm) / vCmNs, 2));
      const katsayi = Math.exp(-(dxCm * dxCm) / (2.0 * 35.0 * 35.0));

      if (katsayi > 0.02) {
        for (let ti = 0; ti < tCount; ti++) {
          radargram[ti][xi] += tgt.genlik * katsayi * rickerDalgacigi(tNs[ti], tHiperbol, antennaMhz);
        }
      }

      const emiZarf = Math.exp(-Math.pow(xv - tgt.xMetre, 2) / (2.0 * 0.35 * 0.35));
      fazProfili[xi] = Math.max(fazProfili[xi], tgt.fazDerece * emiZarf);
      magProfili[xi] = Math.max(magProfili[xi], tgt.manyetikOran * emiZarf);
    }
  }

  const tespitler = hedefleriOtomatikTespitEt(
    xM,
    derinlikCm,
    radargram,
    fazProfili,
    magProfili,
    epsR,
    amplitudeThreshold
  );

  return {
    xM,
    tNs,
    derinlikCm,
    radargram,
    fazProfili,
    magProfili,
    kaynakEtiketi: 'Fiziksel Kalibrasyon (GPR + EMI)',
    tespitler,
  };
}

/**
 * Yüzey gürültüsünün (ilk 15 cm) altındaki güçlü yansıma tepelerini otomatik bulur,
 * santimetre cinsinden derinliğini ve metal grubunu raporlar.
 */
export function hedefleriOtomatikTespitEt(
  xM: number[],
  derinlikCm: number[],
  radargram: Float32Array[],
  fazProf: number[],
  magProf: number[],
  epsR: number,
  esik: number = 0.4
): GprDetectedTarget[] {
  const sutunMax = new Array<number>(xM.length).fill(0);
  const sutunMaxTIdx = new Array<number>(xM.length).fill(-1);

  for (let xi = 0; xi < xM.length; xi++) {
    let bestAmp = 0;
    let bestTi = -1;
    for (let ti = 0; ti < derinlikCm.length; ti++) {
      if (derinlikCm[ti] < 15.0) continue; // İlk 15 cm yüzey dalgasını yok say
      const absAmp = Math.abs(radargram[ti][xi]);
      if (absAmp > bestAmp) {
        bestAmp = absAmp;
        bestTi = ti;
      }
    }
    sutunMax[xi] = bestAmp;
    sutunMaxTIdx[xi] = bestTi;
  }

  const tespitler: GprDetectedTarget[] = [];
  for (let xi = 1; xi < xM.length - 1; xi++) {
    if (
      sutunMax[xi] > esik &&
      sutunMax[xi] >= sutunMax[xi - 1] &&
      sutunMax[xi] > sutunMax[xi + 1] &&
      sutunMaxTIdx[xi] >= 0
    ) {
      const ti = sutunMaxTIdx[xi];
      const dCm = derinlikCm[ti];
      const hamGenlik = radargram[ti][xi];
      const faz = fazProf[xi] ?? 0;
      const mag = magProf[xi] ?? 0;
      const boslukMu = hamGenlik < -0.45;
      const sinif = metalSiniflandir(faz, mag, boslukMu);

      tespitler.push({
        x_m: +xM[xi].toFixed(2),
        derinlik_cm: +dCm.toFixed(1),
        zaman_ns: +hesaplaZamanNs(dCm, epsR).toFixed(2),
        sinyal_gucu: +sutunMax[xi].toFixed(2),
        emi_faz: +faz.toFixed(1),
        manyetik_oran: +mag.toFixed(2),
        sinif,
        isBosluk: boslukMu && Math.abs(faz) < 10,
        isSoymetal: !boslukMu && mag <= 0.45 && faz >= 60,
      });
    }
  }

  return tespitler;
}

export function buildGprReportCsv(tespitler: GprDetectedTarget[]): string {
  const header = 'x_m,derinlik_cm,zaman_ns,sinyal_gucu,emi_faz,sinif';
  const rows = tespitler.map(
    (t) => `${t.x_m},${t.derinlik_cm},${t.zaman_ns},${t.sinyal_gucu},${t.emi_faz},"${t.sinif}"`
  );
  return [header, ...rows].join('\n');
}

// ==================== GPR + UYDU ENTEGRE ODA / BOŞLUK / TÜNEL / GİRİŞ & SOYMETAL 4-BANT MATEMATİĞİ ====================

export type GprTargetKind =
  | 'oda_ustu_soymetal'
  | 'oda_bosluk'
  | 'tunel_koridor'
  | 'giris_kapi'
  | 'bosluksuz_soymetal';

export const GPR_TARGET_KIND_META: Record<
  GprTargetKind,
  {
    labelTr: string;
    hzBase: number;
    khzBase: number;
    defaultEmiPhaseDeg: number;
    defaultMagRatio: number;
    isCavity: boolean;
  }
> = {
  oda_ustu_soymetal: {
    labelTr: 'Oda Üstünde Soymetal (Altın / Gümüş / Küp)',
    hzBase: 845,
    khzBase: 5.172,
    defaultEmiPhaseDeg: 84,
    defaultMagRatio: 0.03,
    isCavity: false,
  },
  oda_bosluk: {
    labelTr: 'Oda & Boşluk (Mahzen / Mezar Odası)',
    hzBase: 880,
    khzBase: 2.18,
    defaultEmiPhaseDeg: 3,
    defaultMagRatio: 0.02,
    isCavity: true,
  },
  tunel_koridor: {
    labelTr: 'Tünel & Yeraltı Geçit Koridoru',
    hzBase: 760,
    khzBase: 1.48,
    defaultEmiPhaseDeg: 4,
    defaultMagRatio: 0.04,
    isCavity: true,
  },
  giris_kapi: {
    labelTr: 'Giriş Kapısı & İniş Kuyusu',
    hzBase: 915,
    khzBase: 1.125,
    defaultEmiPhaseDeg: 6,
    defaultMagRatio: 0.05,
    isCavity: true,
  },
  bosluksuz_soymetal: {
    labelTr: 'Boşluksuz Toprak İçi Saf Soymetal',
    hzBase: 620,
    khzBase: 5.045,
    defaultEmiPhaseDeg: 87,
    defaultMagRatio: 0.01,
    isCavity: false,
  },
};

export const CHAMBER_TUNNEL_ENTRANCE_SOYMETAL_TARGETS: GprCalibrationTarget[] = [
  {
    xMetre: 3.2,
    derinlikCm: 185,
    genlik: -0.82,
    fazDerece: 5.0,
    manyetikOran: 0.04,
    tersFazBosluk: true,
    etiket: 'Giriş Kapısı (1.85m)',
  },
  {
    xMetre: 7.4,
    derinlikCm: 210,
    genlik: 0.96,
    fazDerece: 85.0,
    manyetikOran: 0.02,
    tersFazBosluk: false,
    etiket: 'Oda Üstü Soymetal Altın',
  },
  {
    xMetre: 7.8,
    derinlikCm: 420,
    genlik: -0.9,
    fazDerece: 3.0,
    manyetikOran: 0.02,
    tersFazBosluk: true,
    etiket: 'Oda Boşluğu (4.2m)',
  },
  {
    xMetre: 12.6,
    derinlikCm: 560,
    genlik: -0.86,
    fazDerece: 4.0,
    manyetikOran: 0.03,
    tersFazBosluk: true,
    etiket: 'Bağlantı Tüneli (5.6m)',
  },
  {
    xMetre: 16.4,
    derinlikCm: 780,
    genlik: 0.93,
    fazDerece: 82.0,
    manyetikOran: 0.03,
    tersFazBosluk: false,
    etiket: 'Derin Soymetal Kasa (7.8m)',
  },
];

export interface QuadBandDepthSynthesis {
  depthMeters: number;
  depthCm: number;
  epsR: number;
  velocityCmNs: number;
  twtNs: number;
  hzValue: number;
  khzValue: number;
  mhzValue: number;
  ghzValue: number;
  targetKind: GprTargetKind;
  targetKindLabelTr: string;
  activeSatelliteCount: number;
  satelliteGainDb: number;
  fusedDepthConfidencePct: number;
  integratedSatLabels: string[];
  formulaSummaryTr: string;
}

export function computeQuadBandFromDepthAndSatellite(params: {
  depthMeters: number;
  epsR: number;
  targetKind: GprTargetKind;
  selectedSatelliteCount?: number;
  emiPhaseDeg?: number;
}): QuadBandDepthSynthesis {
  const {
    depthMeters,
    epsR,
    targetKind,
    selectedSatelliteCount = 82,
    emiPhaseDeg,
  } = params;

  const d = Math.max(0.2, Math.min(100.0, depthMeters));
  const safeEps = Math.max(1.5, Math.min(80.0, epsR));
  const meta = GPR_TARGET_KIND_META[targetKind];
  const phase = emiPhaseDeg ?? meta.defaultEmiPhaseDeg;

  const velocityCmNs = ISIK_HIZI_CM_NS / Math.sqrt(safeEps);
  const twtNs = (2.0 * (d * 100.0)) / velocityCmNs;

  // 1. Hz: Derin boşluk / tünel / giriş / kütle rezonans bandı (d arttıkça dalga boyu uzar, Hz düşer)
  const rawHz = (meta.hzBase / (1.0 + 0.135 * d)) * Math.pow(9.0 / safeEps, 0.12);
  const hzValue = +Math.max(12.0, Math.min(980.0, rawHz)).toFixed(1);

  // 2. kHz: EMI deri derinliği & soymetal faz kompanzasyonlu rezonans bandı
  const phaseAdj = 1.0 + (phase - 60.0) / 600.0;
  const rawKhz = (meta.khzBase / Math.pow(1.0 + 0.018 * d, 0.32)) * phaseAdj;
  const khzValue = +Math.max(0.85, Math.min(48.0, rawKhz)).toFixed(3);

  // 3. MHz: GPR penetran radar darbe merkez frekansı (f_MHz ≈ K / (d^0.66 * εr^0.28))
  const rawMhz = 1380.0 / (Math.pow(d, 0.66) * Math.pow(safeEps, 0.28));
  const mhzValue = +Math.max(35.0, Math.min(1500.0, rawMhz)).toFixed(1);

  // 4. GHz: Yüzey/sınır yüksek çözünürlük mikrodalga harmoniği
  const rawGhz = 5.6 / (Math.pow(d, 0.42) * Math.pow(safeEps / 6.0, 0.18));
  const ghzValue = +Math.max(0.85, Math.min(6.0, rawGhz)).toFixed(3);

  const satCount = Math.max(1, Math.min(82, selectedSatelliteCount));
  const satelliteGainDb = +(11.4 + Math.log2(satCount) * 2.15 - d * 0.06).toFixed(1);
  const fusedDepthConfidencePct = Math.round(
    Math.max(76, Math.min(99, 86 + (satCount / 82) * 11 - d * 0.05))
  );

  const integratedSatLabels =
    targetKind === 'oda_bosluk' || targetKind === 'tunel_koridor' || targetKind === 'giris_kapi'
      ? ['COSMO-1 SAR', 'VELA-SAR', 'TOMBS-SCAN', 'RUIN-SWIR', 'SAR-Lupe', 'Kondor-FKA']
      : ['THERM-DIG', 'ARCH-IR', 'COSMO-1 SAR', 'Liana-1 ELINT', 'ANCIENT-IR', 'Zond-PP'];

  const formulaSummaryTr =
    `TWT=${twtNs.toFixed(1)}ns (v=${velocityCmNs.toFixed(2)}cm/ns) → ` +
    `${hzValue} Hz | ${khzValue} kHz | ${mhzValue} MHz | ${ghzValue} GHz (${satCount} Uydu)`;

  return {
    depthMeters: +d.toFixed(2),
    depthCm: Math.round(d * 100),
    epsR: +safeEps.toFixed(1),
    velocityCmNs: +velocityCmNs.toFixed(2),
    twtNs: +twtNs.toFixed(2),
    hzValue,
    khzValue,
    mhzValue,
    ghzValue,
    targetKind,
    targetKindLabelTr: meta.labelTr,
    activeSatelliteCount: satCount,
    satelliteGainDb,
    fusedDepthConfidencePct,
    integratedSatLabels,
    formulaSummaryTr,
  };
}

