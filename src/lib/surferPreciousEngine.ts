import { buildZipBlob } from './zipBuilder';

export type SurferDimMode = 'D2' | 'D3' | 'D4' | 'D5';

export const SURFER_DIM_MODES: Array<{ id: SurferDimMode; label: string }> = [
  { id: 'D2', label: '2D KONTUR' },
  { id: 'D3', label: '3D VOLÜMETRİK' },
  { id: 'D4', label: '4D ZAMAN-FAZ' },
  { id: 'D5', label: '5D ÇOKLU PARAMETRE' },
];

export type PreciousGroup = 'ALTIN' | 'GUMUS' | 'PLATIN_ELEKTRON' | 'SOYMETAL';

export interface PreciousFieldPoint {
  rank: number;
  title: string;
  group: PreciousGroup;
  latitude: number;
  longitude: number;
  normX: number; // 0..1
  normY: number; // 0..1
  depthMeters: number;
  anomalyValue: number; // -25 .. +45
  fusionPercent: number;
  score5d: number;
}

export interface SurferGridBundle {
  cols: number;
  rows: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  zMin: number;
  zMax: number;
  grid2D: number[][];
  grid3D: number[][];
  grid4D: number[][];
  grid5D: number[][];
}

export interface GeneratedGrdFile {
  mode: SurferDimMode;
  fileName: string;
  content: string;
}

export interface SurferExportResult {
  grdFiles: GeneratedGrdFile[];
  kmzFileName: string;
  kmzBlob: Blob;
  bundleZipFileName: string;
  bundleZipBlob: Blob;
}

export const ALL_PRECIOUS_TARGETS: string[] = [
  'Yüzey Altı Saf Altın Nugget (Boşluksuz Toprak / Oda Dışı)',
  'Boşluksuz Toprak İçi Ham Altın Külçe (Oda Dışı Gömü)',
  'Boşluksuz Sıkı Toprak Altın Sikke Dağılımı (Oda Dışı)',
  'Yüzeysel Boşluksuz Toprak Saf Gümüş Külçe (Oda Dışı)',
  'Kil & Kırmızı Toprak Oda Dışı Soymetal / Platin Damarı',
  'Alüvyon & Dere Kumu Boşluksuz Altın Cebi (Oda Dışı)',
  'Yüzeysel Boşluksuz Toprak Altın Ziynet & Takı (Oda Dışı)',
  'Derin Boşluksuz Toprak İçi Büyük Som Altın Kütlesi (Oda Dışı)',
  'Som Altın (24 Ayar Külçe / Doğal Nugget)',
  'Antik Altın Takı & Ziynet (22K - 18K)',
  'Külçe Altın (Toprak Altı Hazine Külçesi)',
  'Ahid Som Altın Sandığı & Büyük Rölik',
  'Altın Heykel & Dini Eser',
  'Bakır Kazan İçinde Altın Para',
  'Bakır Bakraç İçinde Altın Para',
  'Deri İçinde Altın Sikke / Para',
  'Teneke İçinde Altın Sikke / Para',
  'Kurşunlu Sandıkta Altın Sikke',
  'Kaya Kasası Altın Sikke Para',
  'Toprak Altında Saklama Altın Para',
  'Saf Gümüş Eser & Külçe (Silver 999)',
  'Gümüş Külçe (Antik Barlar)',
  'Gümüş Heykel & Rölyef',
  'Kaya Kasası Gümüş Sikke Parası',
  'Deri İçinde Gümüş Para',
  'Teneke İçinde Gümüş Para',
  'Bakır Kazan İçinde Gümüş Para',
  'Toprak Altında Gümüş Para',
  'Küp Altın Sikke Parası (Toprak Altı 1 Metre)',
  'Som Soymetal Altın (1 Metre ile 2 Metre Arası Toprak Altı)',
  'Küp Altın Para (1 Metre ile 2 Metre Arası Toprak Altı)',
  'Küp Gümüş Para (1 Metre ile 2 Metre Arası Toprak Altı)',
  'Oda Boşluğu İçinde Küp Altın (1 Metre ile 2 Metre Derinlik)',
  'Oda Boşluğu İçinde Küp Gümüş (1 Metre ile 2 Metre Derinlik)',
  'Kaya Kasası İçinde Küp Altın (1 Metre ile 2 Metre Derinlik)',
  'Kaya Kasası İçinde Küp Gümüş (1 Metre ile 2 Metre Derinlik)',
  'Altın Heykel (1 Metre ile 2 Metre Arası Derinlik)',
  'Gümüş Heykel (1 Metre ile 2 Metre Arası Derinlik)',
  'Küp Altın Sikke Parası (Toprak Altı 3 Metre)',
  'Küp Gümüş Para (Toprak Altı 1 Metre)',
  'Küp Gümüş Para (Toprak Altı 2 Metre)',
  'Küp Gümüş Para (Toprak Altı 3 Metre)',
  'Toprak Altı Oda & Boşluk İçi Küp Altın (Son Sistem V9)',
  'Tonozlu Mahzen & Kemer Altı Büyük Küp Altın (Güncel)',
  'Derin Toprak Altı Küp Altın (4m - 8m Son Sistem)',
  'Kayalarda Saklı Küp Altın (Ana Kaya Kovuğu & Oyma)',
  'Kayalarda Horasan Mühürlü Küp Altın (Kaya Kasa & Yarığı)',
  'Kaya Mezar & Kaya Oda İçi Saklı Küp Altın (Son Sistem)',
  'Sonradan Saklama Altın Küpü (Yakın Dönem / Taze Gömü)',
  'Sonradan Saklama Altın (Kavanoz / Bakraç / Metal Kutu)',
  'Eski Ev / Oda Duvarı & Ocak İçi Sonradan Saklama Altın',
  'Reşat / Hamit / Cumhuriyet Altını Sonradan Saklama (22K)',
  'Son Sistem Küp Altın & Sonradan Saklama Master (V9.5)',
  'Altın Lahit & Kraliyet Sandukası',
  'Kurşunlu Altın Lahit',
  'Gümüş Lahit & Süslü Mezar Sandığı',
  'Kurşunlu Gümüş Lahit',
  'Altın İşleme İncil Kitabı',
  'Altın İşleme Tevrat Kitabı',
  'Mavi Plastik Kova İçinde Altın Para / Hazine',
  'Mavi Plastik Kova İçinde Gümüş Para',
  'Elektron Madeni (Lidya Doğal Altın-Gümüş Alaşımı)',
  'Saf Platin (Pt-78 Külçe & Kraliyet Mücevheri)',
  'Bizans İkonası (Altın Varaklı Ahşap & Gümüş)',
  'Oda İçinde Küp Altın Para (Boşluk Rezonanslı)',
  'Oda İçinde Küp Gümüş Para',
  'Oda İçinde Altın Lahit & Kraliyet Sandukası',
  'Oda İçinde Gümüş Lahit',
  'Oda İçinde Bakır Kazan Altın Para',
  'Oda İçinde Bakır Bakraç Altın Para',
  'Oda İçinde Ahid Som Altın Sandığı',
  'Oda İçinde Altın Heykel & Büst',
  'Oda İçinde Gümüş Heykel',
  'Oda İçinde Kurşunlu Sandıkta Altın Sikke',
  'Oda Tabanında / Zemininde Gizli Kasa Altın Para',
  'Oda Tabanında Gizli Kasa Gümüş Para',
  'Oda İçinde Mavi Plastik Kova Altın Para',
  'Oda İçinde Mavi Plastik Kova Gümüş Para',
  'Oda İçinde Deri Kese Altın Sikke',
  'Oda İçinde Teneke Kutu Altın Para',
  'Kraliyet Şarap Kadehi & Altın Koku Şişesi',
  'Som Altın Heykel (Kraliyet & Dini Figür)',
  'Som Gümüş Heykel & Büst',
  'Ahşap Üzeri Altın Varaklı Heykel & İkona',
  'Soymetal Master (Tüm Asil Metaller Ortak Bandı)',
  'Soymetal Altın-Gümüş-Platin Harmonik',
  'Demirsiz (%0 Fe) Soymetal Mineral Kırıcı Dalgası',
  'Oda & Boşluk İçi Soymetal Toplu Hazine',
  'Platin, Paladyum & Nadir Soymetal',
  'İstavroz (Altın, Gümüş & Bronz Kutsal Haç)',
  'Oda & Mahzen İçi İstavroz / Kutsal Haç Hazinesi',
  'Kurşunlu Altın Sikke Sandığı (İzole Kalkan)',
  '1-3m Toprak Altı Küp Altın Para',
  '1-3m Toprak Altı Altın Reşadiye / Hamit',
  '1-3m Toprak Altı Küp Gümüş Para',
  '1-3m Boşluk Odada Küp Altın Para',
  '1-3m Boşluk Odada Altın Reşadiye',
  '1-3m Boşluk Odada Küp Gümüş Para',
  'Kaya Kasası Küp Altın Para',
  'Kaya Kasası Altın Reşadiye / Hamit',
  'Kaya Kasası Küp Gümüş Para',
  '1-3m Toprak Altı Altın Heykel',
  '1-3m Toprak Altı Gümüş Heykel',
  '1-3m Boşluk Odada Altın Heykel',
  '1-3m Boşluk Odada Gümüş Heykel',
  'Kaya Kasasında Gümüş Heykel',
  'Kaya Kasasında Altın Heykel',
  'Altın Reşat / Hamit Sikke (22 Ayar Özel)',
  'Roma Eski Kale İçi Kapalı Mahzen & Hazine Odası',
  'Bizans Eski Kale Mahzeni, Komutan Odası & Sarnıç',
  'Roma & Bizans Eski Kaleleri Master Tarama (Ortak Yüksek Sonuç)',
  'Osmanlı Devleti Altın Sultani / Şerifi / Hasene (23.5 Ayar)',
  'Osmanlı Devleti Altın Lira / Mecidiye / Mahmudiyye (22 Ayar)',
  'Osmanlı Devleti Gümüş Akçe, Kuruş & 20 Kuruş Mecidiye',
  'Osmanlı Devleti Gümüş Hazine Külçesi, Şamdan & Saray Eserleri',
  'Selçuklu Devleti Altın Dinar (Büyük & Anadolu Selçuklu)',
  'Selçuklu Devleti Altın Ziynet, Takı & Saray Eserleri',
  'Selçuklu Devleti Gümüş Dirhem (Konya / Sivas / Erzincan Darbı)',
  'Selçuklu Devleti Gümüş İbrik, Şamdan & Rölyef Eserler',
  'Osmanlı & Selçuklu Devleti Altın ve Gümüş Soymetal Master',
  'Akarsu Yatağı Alüvyon Altında Altın Küpü / Külçe',
  'Akarsu Yatağı Menderes İçi Gümüş Sikke & Hazine',
  'Roma Köprüsü Ayak İçi & Temel Altın Saklaması',
  'Roma Köprüsü Kemer Kilit Taşı & Ayak Gümüşü',
  'Bizans Taş Köprüsü Su Altı / Kuru Abutment Hazine Mahzeni',
  'Osmanlı Taş Kemerli Dere Köprüsü Saklama Küpü',
  'Küp Altın Sikke (Yakın Mesafe / Toprak Üstü - 0.5m)',
  'Küp Altın Para (Yakın Mesafe / 0.5m - 1m)',
  'Küp Gümüş Sikke (Yakın Mesafe / 0.3m - 1m)',
  'Küp Gümüş Para (Yakın Mesafe / 0.4m - 1.2m)',
  'Altın Heykel (Yakın Mesafe / 0.5m - 1.5m)',
  'Gümüş Heykel (Yakın Mesafe / 0.4m - 1.5m)',
  'Külçe Metal / Altın-Gümüş Külçe (Yakın Mesafe)',
  'Bakır Kazan İçinde Altın Sikke (Yakın Mesafe - 1m)',
  'Bakır Kazan İçinde Altın Para (Yakın Mesafe - 1m)',
  'Bakır Kazan İçinde Gümüş Sikke (Yakın Mesafe - 1m)',
  'Bakır Kazan İçinde Gümüş Para (Yakın Mesafe - 1m)',
  'Roma Eski Değirmen Altı Gizli Mahzen & Küp Altın',
  'Roma Yeni (Geç Roma) Değirmen Duvar İçi Kasa Altın & Gümüş',
  'Bizans Eski Değirmen Mahzeni & Değirmen Taşı Altı Altın Solidus',
  'Bizans Yeni (Geç Bizans) Değirmen Zemin Kasası & Soymetal',
  'Roma & Bizans Eski/Yeni Değirmenler Ortak Altın-Gümüş Zulası',
];

function javaStringHash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h;
}

export function classifyPreciousGroup(name: string): PreciousGroup {
  const low = name.toLocaleLowerCase('tr-TR');
  if (low.includes('platin') || low.includes('elektron') || low.includes('paladyum')) {
    return 'PLATIN_ELEKTRON';
  }
  if (low.includes('gümüş') || low.includes('gumus')) {
    return 'GUMUS';
  }
  if (
    low.includes('altın') ||
    low.includes('altin') ||
    low.includes('reşat') ||
    low.includes('reşadiye') ||
    low.includes('sultani') ||
    low.includes('dinar')
  ) {
    return 'ALTIN';
  }
  return 'SOYMETAL';
}

export function surferScaleColor(t01: number, alpha = 1): string {
  const t = Math.max(0, Math.min(1, t01));
  let r = 0;
  let g = 0;
  let b = 0;
  if (t < 0.22) {
    const k = t / 0.22;
    r = 0.02;
    g = 0.16 + k * 0.68;
    b = 0.92;
  } else if (t < 0.45) {
    const k = (t - 0.22) / 0.23;
    r = 0.04;
    g = 0.84;
    b = 0.92 - k * 0.64;
  } else if (t < 0.7) {
    const k = (t - 0.45) / 0.25;
    r = 0.1 + k * 0.88;
    g = 0.86;
    b = 0.08;
  } else if (t < 0.88) {
    const k = (t - 0.7) / 0.18;
    r = 0.98;
    g = 0.86 - k * 0.56;
    b = 0.04;
  } else {
    const k = (t - 0.88) / 0.12;
    r = 0.95;
    g = 0.22 - k * 0.16;
    b = 0.05 + k * 0.25;
  }
  return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${alpha})`;
}

export function project3dIso(
  gx: number,
  gy: number,
  gz: number,
  width: number,
  height: number,
  azimuthDeg = 34,
  elevDeg = 30
): { x: number; y: number } {
  const az = (azimuthDeg * Math.PI) / 180;
  const el = (elevDeg * Math.PI) / 180;
  const cx = gx - 0.5;
  const cy = gy - 0.5;
  const rx = cx * Math.cos(az) - cy * Math.sin(az);
  const ry = cx * Math.sin(az) + cy * Math.cos(az);
  const sx = width * 0.5 + rx * (width * 0.68);
  const sy =
    height * 0.62 +
    ry * Math.sin(el) * (height * 0.56) -
    gz * Math.cos(el) * (height * 0.34);
  return { x: sx, y: sy };
}

export function scanAllPreciousTargets(params: {
  centerLat: number;
  centerLon: number;
  areaSizeMeters?: number;
  scanSeed?: number;
  maxDepthCapM?: number;
}): PreciousFieldPoint[] {
  const {
    centerLat,
    centerLon,
    areaSizeMeters = 25,
    scanSeed = 1,
    maxDepthCapM = 100,
  } = params;

  const list = ALL_PRECIOUS_TARGETS;
  const count = Math.max(1, list.length);
  const halfSpanM = areaSizeMeters * 0.45;

  const latRad = (centerLat * Math.PI) / 180;
  const mPerLat = 111132.92 - 559.82 * Math.cos(2 * latRad) + 1.175 * Math.cos(4 * latRad);
  const mPerLon = Math.max(1.0, 111412.84 * Math.cos(latRad) - 93.5 * Math.cos(3 * latRad));

  const depthScale = Math.max(1, maxDepthCapM / 12);

  const points: PreciousFieldPoint[] = list.map((name, idx) => {
    const h = Math.abs(javaStringHash(name) ^ ((idx + 1) * 8191) ^ (scanSeed * 65537));
    const angle = ((idx * 137.508 + (h % 360)) * Math.PI) / 180;
    const rFrac = Math.max(0.06, Math.min(0.96, Math.sqrt((idx + 0.45) / count)));
    const distM = rFrac * halfSpanM;

    const dLatM = Math.sin(angle) * distM;
    const dLonM = Math.cos(angle) * distM;

    const lat = centerLat + dLatM / mPerLat;
    const lon = centerLon + dLonM / mPerLon;

    const nx = Math.max(0.06, Math.min(0.94, 0.5 + dLonM / (areaSizeMeters * 0.96)));
    const ny = Math.max(0.06, Math.min(0.94, 0.5 - dLatM / (areaSizeMeters * 0.96)));

    const rawDepth = 0.5 + (h % 85) * 0.1 * (maxDepthCapM > 12 ? depthScale * 0.85 : 1);
    const depthMeters = +Math.max(0.3, Math.min(maxDepthCapM, rawDepth)).toFixed(2);
    const anomalyValue = +Math.max(-25, Math.min(42, -18 + (h % 620) * 0.1)).toFixed(1);
    const fusionPercent = Math.max(70, Math.min(99, 74 + (h % 25)));
    const score5d = +Math.max(0.25, Math.min(0.99, 0.35 + (h % 64) / 100)).toFixed(2);

    return {
      rank: idx + 1,
      title: name,
      group: classifyPreciousGroup(name),
      latitude: lat,
      longitude: lon,
      normX: nx,
      normY: ny,
      depthMeters,
      anomalyValue,
      fusionPercent,
      score5d,
    };
  });

  return points.sort((a, b) => b.score5d - a.score5d);
}

export function buildSurferGridBundle(params: {
  centerLat: number;
  centerLon: number;
  points: PreciousFieldPoint[];
  areaSizeMeters: number;
  phaseSec: number;
  cols?: number;
  rows?: number;
}): SurferGridBundle {
  const {
    centerLat,
    centerLon,
    points,
    areaSizeMeters,
    phaseSec,
    cols = 32,
    rows = 32,
  } = params;

  const mPerLat = 111132.0;
  const mPerLon = Math.max(1.0, 111412.0 * Math.cos((centerLat * Math.PI) / 180));
  const halfLat = (areaSizeMeters * 0.5) / mPerLat;
  const halfLon = (areaSizeMeters * 0.5) / mPerLon;

  const minX = centerLon - halfLon;
  const maxX = centerLon + halfLon;
  const minY = centerLat - halfLat;
  const maxY = centerLat + halfLat;

  const g2: number[][] = Array.from({ length: rows }, () => new Array(cols).fill(0));
  const g3: number[][] = Array.from({ length: rows }, () => new Array(cols).fill(0));
  const g4: number[][] = Array.from({ length: rows }, () => new Array(cols).fill(0));
  const g5: number[][] = Array.from({ length: rows }, () => new Array(cols).fill(0));

  let zMin = Number.POSITIVE_INFINITY;
  let zMax = Number.NEGATIVE_INFINITY;

  const topPoints = points.slice(0, 48);

  for (let r = 0; r < rows; r++) {
    const ny = rows > 1 ? r / (rows - 1) : 0.5;
    for (let c = 0; c < cols; c++) {
      const nx = cols > 1 ? c / (cols - 1) : 0.5;

      let wSum = 0;
      let wTot = 0;
      for (let i = 0; i < topPoints.length; i++) {
        const p = topPoints[i];
        const dx = p.normX - nx;
        const dy = p.normY - ny;
        const w = 1.0 / (0.008 + (dx * dx + dy * dy) * 22.0);
        wSum += p.anomalyValue * w;
        wTot += w;
      }

      const v2 = wTot > 0 ? wSum / wTot : 0;
      const cx = nx - 0.5;
      const cy = ny - 0.5;
      const v3 = v2 * (0.7 + 0.5 * Math.exp(-(cx * cx + cy * cy) * 6.0));
      const v4 = v3 + 5.0 * Math.sin(phaseSec * 2.0 + nx * 7.0 - ny * 6.0);
      const v5 = v4 * 0.72 + v2 * 0.28 + 3.0 * Math.cos(nx * 5.0 + ny * 5.0);

      g2[r][c] = v2;
      g3[r][c] = v3;
      g4[r][c] = v4;
      g5[r][c] = v5;

      zMin = Math.min(zMin, v2, v3, v4, v5);
      zMax = Math.max(zMax, v2, v3, v4, v5);
    }
  }

  if (!Number.isFinite(zMin)) zMin = -25.0;
  if (!Number.isFinite(zMax) || zMax <= zMin) zMax = zMin + 10.0;

  return {
    cols,
    rows,
    minX,
    maxX,
    minY,
    maxY,
    zMin,
    zMax,
    grid2D: g2,
    grid3D: g3,
    grid4D: g4,
    grid5D: g5,
  };
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatUtcStamp(date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}_` +
    `${p(date.getUTCHours())}${p(date.getUTCMinutes())}${p(date.getUTCSeconds())}`
  );
}

export function exportAllDimensionsGrdAndKmz(
  bundle: SurferGridBundle,
  points: PreciousFieldPoint[]
): SurferExportResult {
  const stamp = formatUtcStamp();

  const dimList: Array<{ mode: SurferDimMode; matrix: number[][] }> = [
    { mode: 'D2', matrix: bundle.grid2D },
    { mode: 'D3', matrix: bundle.grid3D },
    { mode: 'D4', matrix: bundle.grid4D },
    { mode: 'D5', matrix: bundle.grid5D },
  ];

  const grdFiles: GeneratedGrdFile[] = dimList.map(({ mode, matrix }) => {
    let dMin = Number.POSITIVE_INFINITY;
    let dMax = Number.NEGATIVE_INFINITY;
    for (let r = 0; r < bundle.rows; r++) {
      for (let c = 0; c < bundle.cols; c++) {
        const v = matrix[r][c];
        if (v < dMin) dMin = v;
        if (v > dMax) dMax = v;
      }
    }
    if (!Number.isFinite(dMin)) dMin = bundle.zMin;
    if (!Number.isFinite(dMax) || dMax <= dMin) dMax = dMin + 1.0;

    const lines: string[] = [
      'DSAA',
      `${bundle.cols} ${bundle.rows}`,
      `${bundle.minX.toFixed(6)} ${bundle.maxX.toFixed(6)}`,
      `${bundle.minY.toFixed(6)} ${bundle.maxY.toFixed(6)}`,
      `${dMin.toFixed(4)} ${dMax.toFixed(4)}`,
    ];

    for (let r = 0; r < bundle.rows; r++) {
      lines.push(matrix[r].map((v) => v.toFixed(4)).join(' '));
    }

    return {
      mode,
      fileName: `terra_surfer_${mode}_${stamp}.GRD`,
      content: lines.join('\n') + '\n',
    };
  });

  const placemarksXml = points
    .slice(0, 120)
    .map((pt) => {
      const safeTitle = escapeXml(pt.title);
      return [
        '<Placemark>',
        `  <name>#${pt.rank} ${safeTitle}</name>`,
        `  <description>Grup: ${pt.group} | Derinlik: ${pt.depthMeters.toFixed(2)}m | Anomali: ${pt.anomalyValue.toFixed(1)} | Füzyon: %${pt.fusionPercent} | 5D Skor: %${Math.round(pt.score5d * 100)}</description>`,
        '  <Point>',
        `    <coordinates>${pt.longitude.toFixed(6)},${pt.latitude.toFixed(6)},0</coordinates>`,
        '  </Point>',
        '</Placemark>',
      ].join('\n');
    })
    .join('\n');

  const kmlXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<kml xmlns="http://www.opengis.net/kml/2.2">',
    '  <Document>',
    `    <name>TERRA-RF Surfer 2D-3D-4D-5D Soymetal Tarama (${stamp})</name>`,
    placemarksXml,
    '  </Document>',
    '</kml>',
  ].join('\n');

  const kmzFileName = `terra_surfer_2D_3D_4D_5D_${stamp}.KMZ`;
  const kmzBlob = buildZipBlob([{ path: 'doc.kml', content: kmlXml }]);

  const bundleZipFileName = `TERRA_SURFER_2D_5D_GRD_KMZ_${stamp}.zip`;
  const bundleZipBlob = buildZipBlob([
    ...grdFiles.map((f) => ({ path: f.fileName, content: f.content })),
    { path: 'doc.kml', content: kmlXml },
  ]);

  return {
    grdFiles,
    kmzFileName,
    kmzBlob,
    bundleZipFileName,
    bundleZipBlob,
  };
}
