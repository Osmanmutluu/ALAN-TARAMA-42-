import { TargetPreset } from '../types/detector';
import { normalizeFrequencyToKhz } from './terraEngine';

export type SatelliteSystemGroup =
  | 'alman_nato'
  | 'rus_elint_sar'
  | 'yeralti_ir_yapi'
  | 'akdeniz_italyan'
  | 'sivil_multispektral';

export interface TacticalSatelliteSystem {
  id: string;
  name: string;
  shortCode: string;
  group: SatelliteSystemGroup;
  bandProfile: string;
  wavelengthOrFreq: string;
  maxDepthMeters: number;
  depthCalibrationFactor: number;
  soymetalSensitivity: number; // 0..100
  cavityDetectionGain: number; // 0..100
  specialty: string;
  snrDb: number;
}

export interface MultiSatelliteDepthFusionResult {
  activeSystemCount: number;
  estimatedDepthMeters: number;
  estimatedDepthCm: number;
  depthConfidencePercent: number;
  soymetalPurityScore: number;
  solidGroundMetalIndex: number; // 0..100 (Boşluksuz toprak içi direkt metal skoru)
  cavityStructureScore: number;  // 0..100 (Tünel / oda / yapı boşluk skoru)
  soilPenetrationLossDb: number;
  classificationLabel: string;
  layerProfileSummary: string;
  perSatelliteTelemetry: Array<{
    system: TacticalSatelliteSystem;
    depthMeters: number;
    soymetalScore: number;
    cavityScore: number;
    signalDb: number;
  }>;
}

export const TACTICAL_SATELLITE_SYSTEMS: TacticalSatelliteSystem[] = [
  // ==================== YERALTI GÖRÜNTÜLEME, TERMAL & MİMARİ YAPI SİSTEMLERİ ====================
  {
    id: 'kiln_heat',
    name: 'KILN-HEAT',
    shortCode: 'KLN-TH',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Yüksek Çözünürlüklü Termal Fırın & Yapı Anomali IR',
    wavelengthOrFreq: '8.4 - 11.8 µm LWIR',
    maxDepthMeters: 44,
    depthCalibrationFactor: 1.02,
    soymetalSensitivity: 92,
    cavityDetectionGain: 94,
    specialty: 'Pişmiş tuğla, horasan harcı, ocak/fırın ve boşluksuz metal ısı izleri',
    snrDb: 46.2,
  },
  {
    id: 'ruin_radar',
    name: 'RUIN-RADAR',
    shortCode: 'RUN-RD',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Yapı & Kalıntı Penetrasyon Radarı',
    wavelengthOrFreq: '420 - 900 MHz UWB',
    maxDepthMeters: 70,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 91,
    cavityDetectionGain: 98,
    specialty: 'Gömülü antik duvar, temel, tünel ve oda boşluğu mimari çizimi',
    snrDb: 47.8,
  },
  {
    id: 'citadel_th',
    name: 'CITADEL-TH',
    shortCode: 'CTD-TH',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Kale & Hisar Derin Termal Gradyan',
    wavelengthOrFreq: '10.6 µm TIRS+',
    maxDepthMeters: 56,
    depthCalibrationFactor: 1.04,
    soymetalSensitivity: 89,
    cavityDetectionGain: 95,
    specialty: 'Kale mahzenleri, yeraltı geçitleri ve taş duvar yalıtım kontrastı',
    snrDb: 44.5,
  },
  {
    id: 'tombs_scan',
    name: 'TOMBS-SCAN',
    shortCode: 'TMB-SC',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Lahit & Oda Mezar 3D Dielektrik Tarayıcı',
    wavelengthOrFreq: '350 MHz GPR-SAT',
    maxDepthMeters: 60,
    depthCalibrationFactor: 0.98,
    soymetalSensitivity: 94,
    cavityDetectionGain: 99,
    specialty: 'Kurşunlu/kurşunsuz lahit, tümülüs ve çok odalı mezar kesitleri',
    snrDb: 48.1,
  },
  {
    id: 'ancient_ir',
    name: 'ANCIENT-IR',
    shortCode: 'ANC-IR',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Arkeolojik Kızılötesi Yüzey & Toprak Altı Spektral',
    wavelengthOrFreq: '1.65 / 2.22 µm SWIR-IR',
    maxDepthMeters: 36,
    depthCalibrationFactor: 0.99,
    soymetalSensitivity: 96,
    cavityDetectionGain: 90,
    specialty: 'Boşluksuz toprak içi soymetal oksitsiz yoğunluk & yüzey altı izi',
    snrDb: 45.4,
  },
  {
    id: 'dig_lens',
    name: 'DIG-LENS',
    shortCode: 'DIG-LN',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Kazı Noktası Mikro-Katman Görüntüleme',
    wavelengthOrFreq: '600 MHz - 1.2 GHz',
    maxDepthMeters: 32,
    depthCalibrationFactor: 0.97,
    soymetalSensitivity: 97,
    cavityDetectionGain: 92,
    specialty: '0.5m - 16m arası küp, bakır kazan ve oda dışı tekil metal odaklama',
    snrDb: 49.0,
  },
  {
    id: 'site_heat',
    name: 'SITE-HEAT',
    shortCode: 'STE-HT',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Alan Termal İletkenlik Farkı Tarayıcı',
    wavelengthOrFreq: '9.2 - 12.1 µm Termal',
    maxDepthMeters: 48,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 93,
    cavityDetectionGain: 93,
    specialty: 'Altın/gümüş yüksek ısıl iletkenlik noktaları & katman sınırı',
    snrDb: 45.9,
  },
  {
    id: 'arch_ir',
    name: 'ARCH-IR',
    shortCode: 'ARCH-IR',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Arkeolojik Kızılötesi Mimari Yapı Algılama',
    wavelengthOrFreq: '1.55 - 11.2 µm Dual-IR',
    maxDepthMeters: 56,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 94,
    cavityDetectionGain: 97,
    specialty: 'Gömülü arkeolojik temel, sütun, koridor ve boşluk tespiti',
    snrDb: 47.2,
  },
  {
    id: 'therm_dig',
    name: 'THERM-DIG',
    shortCode: 'THM-DIG',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Kazı Noktası Yüksek Duyarlıklı Termal IR',
    wavelengthOrFreq: '8.0 - 12.5 µm LWIR',
    maxDepthMeters: 44,
    depthCalibrationFactor: 0.99,
    soymetalSensitivity: 95,
    cavityDetectionGain: 94,
    specialty: 'Kazı noktasındaki gömü ısı anomalisi ve metal yoğunluğu',
    snrDb: 46.8,
  },
  {
    id: 'tell_scan',
    name: 'TELL-SCAN',
    shortCode: 'TELL-SC',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Höyük & Antik Tepe Çok Katmanlı Tarayıcı',
    wavelengthOrFreq: '380 - 850 MHz + SWIR',
    maxDepthMeters: 84,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 92,
    cavityDetectionGain: 98,
    specialty: 'Höyük, tümülüs ve katmanlı yerleşim tabakaları haritalaması',
    snrDb: 48.0,
  },
  {
    id: 'ruin_swir',
    name: 'RUIN-SWIR',
    shortCode: 'RUN-SW',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Kısa Dalga Kızılötesi Kalıntı & Horasan Tarama',
    wavelengthOrFreq: '1.61 / 2.20 µm SWIR',
    maxDepthMeters: 52,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 96,
    cavityDetectionGain: 95,
    specialty: 'Horasan harcı, tuğla ve soymetal yüzey yansıma ayrımı',
    snrDb: 47.4,
  },
  {
    id: 'mound_lwir',
    name: 'MOUND-LWIR',
    shortCode: 'MND-LW',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Yığma Tepe & Tümülüs Uzun Dalga Kızılötesi',
    wavelengthOrFreq: '9.0 - 14.0 µm LWIR',
    maxDepthMeters: 72,
    depthCalibrationFactor: 1.02,
    soymetalSensitivity: 91,
    cavityDetectionGain: 97,
    specialty: 'Tümülüs içi oda soğuma/ısınma faz farkı ve mezar tüneli',
    snrDb: 46.7,
  },
  {
    id: 'strata_ir',
    name: 'STRATA-IR',
    shortCode: 'STR-IR',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Jeolojik Katman & Toprak Tabakası IR Sensörü',
    wavelengthOrFreq: '2.15 - 10.8 µm Multi-IR',
    maxDepthMeters: 80,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 93,
    cavityDetectionGain: 94,
    specialty: 'Toprak, kil, kireçtaşı ve ana kaya geçiş sınırlarını ayırır',
    snrDb: 47.1,
  },
  {
    id: 'wall_ir',
    name: 'WALL-IR',
    shortCode: 'WAL-IR',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Gömülü Duvar, Hisar & Sur Hattı Termal Radar',
    wavelengthOrFreq: '5.3 GHz + 10.4 µm IR',
    maxDepthMeters: 50,
    depthCalibrationFactor: 0.99,
    soymetalSensitivity: 90,
    cavityDetectionGain: 98,
    specialty: 'Yeraltı taş duvar hatları, köşe birleşimleri ve kapı eşiği',
    snrDb: 46.9,
  },
  {
    id: 'aqua_therm',
    name: 'AQUA-THERM',
    shortCode: 'AQA-TH',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Hidro-Termal Yeraltı Su & Nem İzolasyon Sensörü',
    wavelengthOrFreq: '1.4 GHz + 11.5 µm',
    maxDepthMeters: 100,
    depthCalibrationFactor: 1.03,
    soymetalSensitivity: 88,
    cavityDetectionGain: 92,
    specialty: 'Su damarını soy metallerden ayırarak yalancı sinyali siler',
    snrDb: 47.6,
  },
  {
    id: 'valley_swir',
    name: 'VALLEY-SWIR',
    shortCode: 'VLY-SW',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Vadi & Dere Yatağı Alüvyon SWIR Tarama',
    wavelengthOrFreq: '1.60 / 2.24 µm SWIR',
    maxDepthMeters: 60,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 96,
    cavityDetectionGain: 91,
    specialty: 'Alüvyon dere/vadi tabanındaki boşluksuz altın & platin taneleri',
    snrDb: 47.8,
  },
  {
    id: 'basin_ir',
    name: 'BASIN-IR',
    shortCode: 'BSN-IR',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Havza & Çanak Tabanı Geniş Alan Termal/IR',
    wavelengthOrFreq: '3.9 - 11.8 µm IR',
    maxDepthMeters: 68,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 94,
    cavityDetectionGain: 93,
    specialty: 'Geniş havza tabanlarında derin gömü & eski yerleşim izleri',
    snrDb: 46.5,
  },
  {
    id: 'relic_heat',
    name: 'RELIC-HEAT',
    shortCode: 'RLC-HT',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Soymetal & Tarihi Eser Yüksek İletkenlik Isı Radarı',
    wavelengthOrFreq: '8.8 - 11.6 µm + RF',
    maxDepthMeters: 48,
    depthCalibrationFactor: 0.98,
    soymetalSensitivity: 98,
    cavityDetectionGain: 93,
    specialty: 'Altın, gümüş, külçe ve küp hedeflerinin net termal çekirdeği',
    snrDb: 49.2,
  },
  {
    id: 'slope_th',
    name: 'SLOPE-TH',
    shortCode: 'SLP-TH',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Yamaç, Kayalık & Sarp Arazi Termal Kontrastı',
    wavelengthOrFreq: '10.2 µm Termal IR',
    maxDepthMeters: 54,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 92,
    cavityDetectionGain: 95,
    specialty: 'Kaya kasaları, yamaç mezarları ve Horasan kapak noktaları',
    snrDb: 46.6,
  },
  {
    id: 'field_swir',
    name: 'FIELD-SWIR',
    shortCode: 'FLD-SW',
    group: 'yeralti_ir_yapi',
    bandProfile: 'Açık Tarla & Boşluksuz Toprak Hiperspektral SWIR',
    wavelengthOrFreq: '1.62 - 2.35 µm SWIR',
    maxDepthMeters: 44,
    depthCalibrationFactor: 0.99,
    soymetalSensitivity: 98,
    cavityDetectionGain: 89,
    specialty: 'Tarla ve düz arazide oda dışı doğrudan toprağa gömülü soymetaller',
    snrDb: 48.8,
  },

  // ==================== ALMAN / NATO TAKTİK RADAR & UYDU SİSTEMLERİ ====================
  {
    id: 'sar_lupe_1',
    name: 'SAR-Lupe 1',
    shortCode: 'SLUPE-1',
    group: 'alman_nato',
    bandProfile: 'X-Band Yüksek Çözünürlüklü SAR Radar Uydusu',
    wavelengthOrFreq: '9.65 GHz X-Band',
    maxDepthMeters: 64,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 94,
    cavityDetectionGain: 96,
    specialty: 'Santimetrik SAR faz kayması ile gömülü yapı ve metal tespiti',
    snrDb: 48.6,
  },
  {
    id: 'sar_lupe_2',
    name: 'SAR-Lupe 2',
    shortCode: 'SLUPE-2',
    group: 'alman_nato',
    bandProfile: 'Çift Yörünge İnterferometrik X-Band SAR',
    wavelengthOrFreq: '9.65 GHz InSAR',
    maxDepthMeters: 72,
    depthCalibrationFactor: 1.02,
    soymetalSensitivity: 95,
    cavityDetectionGain: 97,
    specialty: 'Boşluksuz toprak mikro-çökme & derin soymetal interferometrisi',
    snrDb: 49.1,
  },
  {
    id: 'iris_t_radar',
    name: 'IRIS-T Radar',
    shortCode: 'IRIS-T',
    group: 'alman_nato',
    bandProfile: 'Aktif Faz Dizinli AESA Çoklu Hedef Radarı',
    wavelengthOrFreq: '3.1 - 3.5 GHz S-Band AESA',
    maxDepthMeters: 84,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 95,
    cavityDetectionGain: 91,
    specialty: 'Çoklu metal hedef ayrımı, parazit bastırma & faz kilidi',
    snrDb: 47.4,
  },
  {
    id: 'cobra',
    name: 'COBRA',
    shortCode: 'COBRA-AESA',
    group: 'alman_nato',
    bandProfile: 'C-Band Faz Dizinli Toprak & Hedef İzleme Radarı',
    wavelengthOrFreq: '5.4 GHz C-Band',
    maxDepthMeters: 76,
    depthCalibrationFactor: 1.03,
    soymetalSensitivity: 91,
    cavityDetectionGain: 90,
    specialty: 'Geniş alan metalik anomali koordinat sabitleme',
    snrDb: 46.8,
  },
  {
    id: 'tlvs_sat',
    name: 'TLVS-SAT',
    shortCode: 'TLVS',
    group: 'alman_nato',
    bandProfile: '360° Çok Katmanlı Taktik Uydu Ağı',
    wavelengthOrFreq: '8.2 GHz X/Ku-Band',
    maxDepthMeters: 80,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 93,
    cavityDetectionGain: 92,
    specialty: 'Katmanlı derinlik doğrulama ve radar ağ füzyonu',
    snrDb: 46.1,
  },
  {
    id: 'bundes_ir',
    name: 'BUNDES-IR',
    shortCode: 'BND-IR',
    group: 'alman_nato',
    bandProfile: 'Kızılötesi Termal Mineral & Yapı Algılama Uydusu',
    wavelengthOrFreq: '3.7 - 11.5 µm IR',
    maxDepthMeters: 52,
    depthCalibrationFactor: 0.99,
    soymetalSensitivity: 94,
    cavityDetectionGain: 93,
    specialty: 'Kuru/nemli toprakta boşluksuz gömü termal kontrastı',
    snrDb: 45.7,
  },
  {
    id: 'georadar_de',
    name: 'GEORADAR-DE',
    shortCode: 'GEO-DE',
    group: 'alman_nato',
    bandProfile: 'Derin Nüfuziyetli Yeraltı Jeoradar Uydu Linki',
    wavelengthOrFreq: '250 - 750 MHz GPR',
    maxDepthMeters: 100,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 98,
    cavityDetectionGain: 99,
    specialty: '0-100m tam derinlik kalibrasyonu, oda/tünel ve saf soymetal',
    snrDb: 50.4,
  },
  {
    id: 'peacesat_a',
    name: 'PEACESAT-A',
    shortCode: 'PSAT-A',
    group: 'alman_nato',
    bandProfile: 'Geniş Bant Telemetri & Jeofizik Aktarım Uydusu',
    wavelengthOrFreq: '2.4 GHz S-Band',
    maxDepthMeters: 60,
    depthCalibrationFactor: 1.02,
    soymetalSensitivity: 88,
    cavityDetectionGain: 89,
    specialty: 'Uzaktan saha verisi senkronizasyonu',
    snrDb: 44.2,
  },
  {
    id: 'helios_de',
    name: 'HELIOS-DE',
    shortCode: 'HLS-DE',
    group: 'alman_nato',
    bandProfile: 'Yüksek Çözünürlüklü Optik & NIR Spektral Uydu',
    wavelengthOrFreq: '0.45 - 0.95 µm VNIR',
    maxDepthMeters: 40,
    depthCalibrationFactor: 0.98,
    soymetalSensitivity: 90,
    cavityDetectionGain: 92,
    specialty: 'Bitki stresi & toprak rengi üzerinden gömü tespiti',
    snrDb: 46.5,
  },
  {
    id: 'drohnen_link',
    name: 'DROHNEN-LINK',
    shortCode: 'DRN-LK',
    group: 'alman_nato',
    bandProfile: 'Alçak İrtifa UAV / Drone Manyetometre Rölesi',
    wavelengthOrFreq: '1.8 GHz / 5.8 GHz',
    maxDepthMeters: 50,
    depthCalibrationFactor: 0.97,
    soymetalSensitivity: 95,
    cavityDetectionGain: 91,
    specialty: 'Yakın mesafe yüzey altı tarama ve anlık aktarım',
    snrDb: 47.0,
  },
  {
    id: 'aufklarer_x',
    name: 'AUFKLÄRER-X (1)',
    shortCode: 'AUF-X1',
    group: 'alman_nato',
    bandProfile: 'Keşif X-Band Sentetik Açıklıklı Radar',
    wavelengthOrFreq: '9.8 GHz X-SAR',
    maxDepthMeters: 68,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 94,
    cavityDetectionGain: 95,
    specialty: 'Yüksek çözünürlüklü mikro hedef haritalama',
    snrDb: 47.9,
  },
  {
    id: 'luchs_eye',
    name: 'LUCHS-EYE',
    shortCode: 'LCH-EYE',
    group: 'alman_nato',
    bandProfile: 'Gece-Gündüz Termal & Optik Keşif Sistemi',
    wavelengthOrFreq: '8 - 14 µm LWIR',
    maxDepthMeters: 44,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 91,
    cavityDetectionGain: 93,
    specialty: 'Gece termal sızıntı ve taş yapı tespiti',
    snrDb: 45.2,
  },
  {
    id: 'satcom_bw',
    name: 'SATCOM-Bw',
    shortCode: 'SAT-BW',
    group: 'alman_nato',
    bandProfile: 'Askeri Şifreli X/Ka-Band Omurga Uydu Ağı',
    wavelengthOrFreq: '7.9 / 30 GHz X/Ka',
    maxDepthMeters: 60,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 89,
    cavityDetectionGain: 88,
    specialty: 'Kesintisiz telemetri ve şifreli veri linki',
    snrDb: 46.9,
  },
  {
    id: 'tornado_sat',
    name: 'TORNADO-SAT',
    shortCode: 'TRN-SAT',
    group: 'alman_nato',
    bandProfile: 'Zemin İzleme & Yüzey Altı Doppler Radar Linki',
    wavelengthOrFreq: '14 GHz Ku-Band',
    maxDepthMeters: 54,
    depthCalibrationFactor: 1.03,
    soymetalSensitivity: 92,
    cavityDetectionGain: 90,
    specialty: 'Engebeli arazide katman profili çıkarma',
    snrDb: 45.8,
  },
  {
    id: 'eurofighter_sat',
    name: 'EUROFIGHTER-SAT',
    shortCode: 'EFA-SAT',
    group: 'alman_nato',
    bandProfile: 'Captor-E AESA Çok Modlu Sensör Füzyon Uydusu',
    wavelengthOrFreq: '9.4 GHz X-AESA',
    maxDepthMeters: 66,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 95,
    cavityDetectionGain: 92,
    specialty: 'Yüksek iletken metal rezonans güçlendirme',
    snrDb: 48.0,
  },
  {
    id: 'geofence_de',
    name: 'GEOFENCE-DE',
    shortCode: 'GFC-DE',
    group: 'alman_nato',
    bandProfile: 'Sınırlandırılmış Alan Mikro-Anomali İzleme',
    wavelengthOrFreq: '1.575 GHz L1/L2 GNSS',
    maxDepthMeters: 60,
    depthCalibrationFactor: 0.99,
    soymetalSensitivity: 90,
    cavityDetectionGain: 91,
    specialty: 'Santimetrik kazı bölgesi kilitleme',
    snrDb: 46.3,
  },
  {
    id: 'schwarm_sat',
    name: 'SCHWARM-SAT',
    shortCode: 'SCHW-S',
    group: 'alman_nato',
    bandProfile: 'Dağıtık Sürü Küp-Uydu Multi-Sensör Ağı',
    wavelengthOrFreq: '435 MHz / 2.2 GHz',
    maxDepthMeters: 76,
    depthCalibrationFactor: 1.02,
    soymetalSensitivity: 93,
    cavityDetectionGain: 94,
    specialty: 'Çoklu açıdan eşzamanlı derinlik triangülasyonu',
    snrDb: 47.1,
  },
  {
    id: 'abwehr_sat',
    name: 'ABWEHR-SAT',
    shortCode: 'ABW-S',
    group: 'alman_nato',
    bandProfile: 'Parazit & Demir Mineralli Zemin Eliminasyon Uydusu',
    wavelengthOrFreq: '5.1 GHz Polarimetrik',
    maxDepthMeters: 70,
    depthCalibrationFactor: 0.98,
    soymetalSensitivity: 97,
    cavityDetectionGain: 89,
    specialty: 'Demirli paraziti silip yalnızca asil soymetalleri ayırır',
    snrDb: 48.3,
  },
  {
    id: 'laser_link',
    name: 'LASER-LINK',
    shortCode: 'LSR-LK',
    group: 'alman_nato',
    bandProfile: 'Optik Lazer Altimetri & Topografik Yüzey Tarama',
    wavelengthOrFreq: '1064 nm Nd:YAG',
    maxDepthMeters: 48,
    depthCalibrationFactor: 0.99,
    soymetalSensitivity: 89,
    cavityDetectionGain: 95,
    specialty: 'Mikro rölyef çökme analizi ile gömü yeri doğrulama',
    snrDb: 47.6,
  },
  {
    id: 'spektral_1',
    name: 'SPEKTRAL-1',
    shortCode: 'SPK-1',
    group: 'alman_nato',
    bandProfile: 'Hiperspektral 220-Bant Mineral & Soymetal Uydusu',
    wavelengthOrFreq: '0.4 - 2.5 µm Hyperspectral',
    maxDepthMeters: 58,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 98,
    cavityDetectionGain: 91,
    specialty: 'Boşluksuz toprak içindeki altın/gümüş iyonizasyon spektrumu',
    snrDb: 48.9,
  },

  // ==================== RUS / ELINT-SIGINT / SAR & JEODEZİ UYDU SİSTEMLERİ ====================
  {
    id: 'liana_1',
    name: 'Liana-1',
    shortCode: 'LIANA-1',
    group: 'rus_elint_sar',
    bandProfile: 'Liana Deniz/Kara ELINT & Aktif Radar Keşif',
    wavelengthOrFreq: '1.2 - 9.5 GHz Multi-Band',
    maxDepthMeters: 76,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 94,
    cavityDetectionGain: 93,
    specialty: 'Yüksek duyarlılıklı elektromanyetik metalik imza toplama',
    snrDb: 47.5,
  },
  {
    id: 'elint_sigint',
    name: 'ELINT/SIGINT',
    shortCode: 'ELINT',
    group: 'rus_elint_sar',
    bandProfile: 'Elektronik & Sinyal İstihbarat Frekans Korelatörü',
    wavelengthOrFreq: '100 Hz - 18 GHz Wideband',
    maxDepthMeters: 90,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 96,
    cavityDetectionGain: 92,
    specialty: 'Çok düşük frekanslı (kHz/Hz) gömü harmoniklerini yakalar',
    snrDb: 48.7,
  },
  {
    id: 'persona_1',
    name: 'Persona-1',
    shortCode: 'PRS-1',
    group: 'rus_elint_sar',
    bandProfile: 'Yüksek Çözünürlüklü Optik/Elektronik Keşif',
    wavelengthOrFreq: '0.5 - 2.3 µm Opto-IR',
    maxDepthMeters: 50,
    depthCalibrationFactor: 1.02,
    soymetalSensitivity: 91,
    cavityDetectionGain: 93,
    specialty: 'Yüzey bozulması ve antik yol/yapı izi saptama',
    snrDb: 46.0,
  },
  {
    id: 'bars_m',
    name: 'Bars-M',
    shortCode: 'BARS-M',
    group: 'rus_elint_sar',
    bandProfile: '3D Topografik & Lazer Stereo Haritalama',
    wavelengthOrFreq: 'Stereo Electro-Optic',
    maxDepthMeters: 56,
    depthCalibrationFactor: 0.99,
    soymetalSensitivity: 89,
    cavityDetectionGain: 94,
    specialty: 'Tümülüs, höyük ve antik kazı topografya modellemesi',
    snrDb: 45.6,
  },
  {
    id: 'kondor_fka',
    name: 'Kondor-FKA',
    shortCode: 'KND-SAR',
    group: 'rus_elint_sar',
    bandProfile: 'S-Band Sentetik Açıklıklı Radar (Toprak Nüfuziyetli)',
    wavelengthOrFreq: '3.1 GHz S-Band SAR',
    maxDepthMeters: 88,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 97,
    cavityDetectionGain: 98,
    specialty: 'S-Band sayesinde kuru toprakta en derin oda ve metal nüfuziyeti',
    snrDb: 49.6,
  },
  {
    id: 'glonass_k',
    name: 'GLONASS-K Navigation',
    shortCode: 'GLON-K',
    group: 'rus_elint_sar',
    bandProfile: 'L1/L2/L3 CDMA Atomik Zamanlama & 3D Konum',
    wavelengthOrFreq: '1.602 / 1.246 GHz L-Band',
    maxDepthMeters: 100,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 90,
    cavityDetectionGain: 90,
    specialty: 'Tüm uydu derinlik ve faz ölçümlerini nanosaniyede senkronize eder',
    snrDb: 49.9,
  },
  {
    id: 'blagovest',
    name: 'Blagovest',
    shortCode: 'BLGV',
    group: 'rus_elint_sar',
    bandProfile: 'Yüksek Hızlı Ka/Q-Band Telemetri Röle Uydusu',
    wavelengthOrFreq: '20 / 30 GHz Ka-Band',
    maxDepthMeters: 60,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 88,
    cavityDetectionGain: 88,
    specialty: 'Gerçek zamanlı geniş bant saha verisi aktarımı',
    snrDb: 45.4,
  },
  {
    id: 'tselina_2',
    name: 'Tselina-2',
    shortCode: 'TSL-2',
    group: 'rus_elint_sar',
    bandProfile: 'Radyo Teknik Elektronik Keşif Uydusu',
    wavelengthOrFreq: '300 MHz - 10 GHz',
    maxDepthMeters: 72,
    depthCalibrationFactor: 1.02,
    soymetalSensitivity: 93,
    cavityDetectionGain: 91,
    specialty: 'Elektromanyetik iletkenlik sapmalarını tespit eder',
    snrDb: 46.2,
  },
  {
    id: 'lotos_s1',
    name: 'Lotos-s1',
    shortCode: 'LOTOS-1',
    group: 'rus_elint_sar',
    bandProfile: 'Liana Pasif RF Dinleme & Rezonans Uydusu',
    wavelengthOrFreq: 'VHF / UHF / SHF',
    maxDepthMeters: 74,
    depthCalibrationFactor: 0.99,
    soymetalSensitivity: 95,
    cavityDetectionGain: 92,
    specialty: 'Toprak altındaki pasif soymetal rezonans yankılarını yakalar',
    snrDb: 47.7,
  },
  {
    id: 'yantar_4k1',
    name: 'Yantar-4K1',
    shortCode: 'YNT-4K1',
    group: 'rus_elint_sar',
    bandProfile: 'Yüksek Keskinlikli Optik Yüzey Arşivi',
    wavelengthOrFreq: 'Panchromatic High-Res',
    maxDepthMeters: 40,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 87,
    cavityDetectionGain: 91,
    specialty: 'Tarihi yerleşim izleri ve eski yol ağları tespiti',
    snrDb: 44.8,
  },
  {
    id: 'rodnik',
    name: 'Rodnik',
    shortCode: 'RODNIK',
    group: 'rus_elint_sar',
    bandProfile: 'Düşük Yörünge Çoklu Paket İletişim Uydusu',
    wavelengthOrFreq: 'UHF / S-Band',
    maxDepthMeters: 64,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 89,
    cavityDetectionGain: 89,
    specialty: 'Uzak arazi kesintisiz veri tamponlama',
    snrDb: 44.6,
  },
  {
    id: 'garpun',
    name: 'Garpun',
    shortCode: 'GARPUN',
    group: 'rus_elint_sar',
    bandProfile: 'Luch Çift Yönlü Uydu Veri Aktarım Sistemi',
    wavelengthOrFreq: 'Ku / Ka-Band',
    maxDepthMeters: 62,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 90,
    cavityDetectionGain: 90,
    specialty: 'Uydu-yer istasyonu anlık derinlik korelasyonu',
    snrDb: 45.9,
  },
  {
    id: 'kobalt_m',
    name: 'Kobalt-M',
    shortCode: 'KBLT-M',
    group: 'rus_elint_sar',
    bandProfile: 'Detaylı Alan Keşif & Spektral Kapsülleme',
    wavelengthOrFreq: 'Multi-Spectral Optical',
    maxDepthMeters: 46,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 88,
    cavityDetectionGain: 92,
    specialty: 'Yüzey mineral bozulması ve kazı geçmişi tespiti',
    snrDb: 44.3,
  },
  {
    id: 'spektr_r',
    name: 'Spektr-R (Astro-Space)',
    shortCode: 'SPK-R',
    group: 'rus_elint_sar',
    bandProfile: 'VLBI Ultra-Uzun Taban Radyo İnterferometresi',
    wavelengthOrFreq: '0.32 / 1.66 / 4.8 / 22 GHz',
    maxDepthMeters: 96,
    depthCalibrationFactor: 0.98,
    soymetalSensitivity: 96,
    cavityDetectionGain: 95,
    specialty: 'Çok yüksek faz hassasiyetiyle derin kütle yoğunluk farkı',
    snrDb: 48.5,
  },
  {
    id: 'sterkh',
    name: 'Sterkh',
    shortCode: 'STERKH',
    group: 'rus_elint_sar',
    bandProfile: 'Cospas-Sarsat Acil İşaret & Sinyal Konumlandırma',
    wavelengthOrFreq: '406 MHz / 1.544 GHz',
    maxDepthMeters: 60,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 87,
    cavityDetectionGain: 88,
    specialty: 'Saha koordinat kilitleme ve sinyal işaretleme',
    snrDb: 45.1,
  },
  {
    id: 'zond_pp',
    name: 'Zond-PP',
    shortCode: 'ZOND-PP',
    group: 'rus_elint_sar',
    bandProfile: 'L-Band Toprak Nemi & Dielektrik Radyometre',
    wavelengthOrFreq: '1.4 GHz L-Band MWR',
    maxDepthMeters: 80,
    depthCalibrationFactor: 0.99,
    soymetalSensitivity: 94,
    cavityDetectionGain: 95,
    specialty: 'Toprak dielektrik sabitini (εr) otomatik ölçüp derinliği düzeltir',
    snrDb: 47.3,
  },
  {
    id: 'kosmos_25xx',
    name: 'Kosmos-25XX',
    shortCode: 'KSM-25X',
    group: 'rus_elint_sar',
    bandProfile: 'Yeni Nesil Çoklu Sensör Yörünge Platformu',
    wavelengthOrFreq: 'X-SAR + Opto-IR',
    maxDepthMeters: 84,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 95,
    cavityDetectionGain: 96,
    specialty: 'Eşzamanlı SAR + Termal katman analizi',
    snrDb: 48.2,
  },
  {
    id: 'nivelir',
    name: 'Nivelir',
    shortCode: 'NIVELIR',
    group: 'rus_elint_sar',
    bandProfile: 'Yüksek Hassasiyetli Yörünge & Yükseklik Kalibrasyonu',
    wavelengthOrFreq: 'Laser + Microwave',
    maxDepthMeters: 92,
    depthCalibrationFactor: 0.99,
    soymetalSensitivity: 92,
    cavityDetectionGain: 96,
    specialty: 'Santimetrik derinlik ve kot farkı sıfırlaması',
    snrDb: 47.9,
  },
  {
    id: 'razdan',
    name: 'Razdan',
    shortCode: 'RAZDAN',
    group: 'rus_elint_sar',
    bandProfile: 'Yeni Nesil Ultra-Derin Optik & Dijital Spektral Keşif',
    wavelengthOrFreq: 'Sub-meter SWIR/VNIR',
    maxDepthMeters: 90,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 97,
    cavityDetectionGain: 96,
    specialty: 'Soymetal ve antik yapıların yüksek doğruluklu spektral ayrımı',
    snrDb: 49.4,
  },
  {
    id: 'sfera',
    name: 'Sfera',
    shortCode: 'SFERA',
    group: 'rus_elint_sar',
    bandProfile: 'Küresel Çok Katmanlı İletişim & Veri Ağı',
    wavelengthOrFreq: 'Ka / L-Band',
    maxDepthMeters: 70,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 90,
    cavityDetectionGain: 90,
    specialty: 'Çoklu uydu derinlik ortalaması aktarımı',
    snrDb: 46.1,
  },
  {
    id: 'tsikada',
    name: 'Tsikada (Legacy/Modern)',
    shortCode: 'TSIKADA',
    group: 'rus_elint_sar',
    bandProfile: 'VHF/UHF Doppler Faz Kaymalı Jeodezi Uydusu',
    wavelengthOrFreq: '150 / 400 MHz Dual-VHF',
    maxDepthMeters: 100,
    depthCalibrationFactor: 1.02,
    soymetalSensitivity: 93,
    cavityDetectionGain: 94,
    specialty: 'Düşük frekans VHF/UHF sayesinde 100m derinliğe kadar güçlü nüfuziyet',
    snrDb: 47.2,
  },

  // ==================== AKDENİZ / İTALYAN COSMO-SAR & YÖRÜNGE RADAR SİSTEMLERİ ====================
  {
    id: 'cosmo_1',
    name: 'COSMO-1',
    shortCode: 'CSM-1',
    group: 'akdeniz_italyan',
    bandProfile: 'COSMO-SkyMed X-Band İnterferometrik SAR',
    wavelengthOrFreq: '9.6 GHz X-Band InSAR',
    maxDepthMeters: 80,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 96,
    cavityDetectionGain: 98,
    specialty: 'Santimetrik yeraltı çökme, mezar odası ve antik taş duvar radar haritalaması',
    snrDb: 49.4,
  },
  {
    id: 'iride_x',
    name: 'IRIDE-X',
    shortCode: 'IRD-X',
    group: 'akdeniz_italyan',
    bandProfile: 'Çoklu Takımyıldız Hiperspektral & Termal IR',
    wavelengthOrFreq: '0.45 - 12.0 µm Multi-IR',
    maxDepthMeters: 60,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 95,
    cavityDetectionGain: 95,
    specialty: 'Hiperspektral mineral izleri ve yüzey altı ısı farkı füzyonu',
    snrDb: 48.1,
  },
  {
    id: 'sicral_9',
    name: 'SICRAL-9',
    shortCode: 'SCR-9',
    group: 'akdeniz_italyan',
    bandProfile: 'Askeri SHF / EHF / UHF Güvenli Telemetri Uydusu',
    wavelengthOrFreq: '7.5 / 20 / 44 GHz SHF-Ka',
    maxDepthMeters: 70,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 90,
    cavityDetectionGain: 91,
    specialty: 'Kesintisiz şifreli koordinat ve saha telemetri aktarımı',
    snrDb: 47.0,
  },
  {
    id: 'athena_m',
    name: 'ATHENA-M',
    shortCode: 'ATH-M',
    group: 'akdeniz_italyan',
    bandProfile: 'Akdeniz Multispektral Arkeolojik Keşif Uydusu',
    wavelengthOrFreq: '1.60 / 2.25 µm SWIR',
    maxDepthMeters: 56,
    depthCalibrationFactor: 0.99,
    soymetalSensitivity: 96,
    cavityDetectionGain: 96,
    specialty: 'Roma/Hellenistik antik yapı kalıntıları ve boşluksuz metal imzaları',
    snrDb: 48.3,
  },
  {
    id: 'tiber_sar',
    name: 'TIBER-SAR',
    shortCode: 'TBR-SAR',
    group: 'akdeniz_italyan',
    bandProfile: 'Nehir/Alüvyon Nüfuziyetli L/C-Band SAR',
    wavelengthOrFreq: '1.28 / 5.4 GHz Dual-SAR',
    maxDepthMeters: 88,
    depthCalibrationFactor: 1.02,
    soymetalSensitivity: 95,
    cavityDetectionGain: 97,
    specialty: 'Dere ve nehir havzalarındaki derin gömülü hazine ve tünel tespiti',
    snrDb: 49.0,
  },
  {
    id: 'vesuvio_1',
    name: 'VESUVIO-1',
    shortCode: 'VSV-1',
    group: 'akdeniz_italyan',
    bandProfile: 'Volkanik Zemin & Termal Gradyan IR Uydusu',
    wavelengthOrFreq: '8.5 - 13.5 µm LWIR',
    maxDepthMeters: 76,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 93,
    cavityDetectionGain: 96,
    specialty: 'Bazalt, tüf ve küllü toprakta gömülü oda ve metal termal saptaması',
    snrDb: 47.9,
  },
  {
    id: 'etna_sat',
    name: 'ETNA-SAT',
    shortCode: 'ETNA-S',
    group: 'akdeniz_italyan',
    bandProfile: 'Derin Isıl Akı & Kayaç Geçirgenlik Radarı',
    wavelengthOrFreq: '3.9 / 11.4 µm Termal',
    maxDepthMeters: 72,
    depthCalibrationFactor: 1.02,
    soymetalSensitivity: 94,
    cavityDetectionGain: 95,
    specialty: 'Yüksek mineralize ve volkanik arazide termal anomali kilidi',
    snrDb: 47.6,
  },
  {
    id: 'roma_radar',
    name: 'ROMA-RADAR',
    shortCode: 'ROM-RD',
    group: 'akdeniz_italyan',
    bandProfile: 'Antik Roma Yapı, Lahit & Mahzen UWB Radarı',
    wavelengthOrFreq: '250 - 900 MHz UWB',
    maxDepthMeters: 90,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 96,
    cavityDetectionGain: 99,
    specialty: 'Roma dönemi kemerli mahzen, kripta, lahit ve yol ağı haritalama',
    snrDb: 49.8,
  },
  {
    id: 'medit_eye',
    name: 'MEDIT-EYE',
    shortCode: 'MDT-EYE',
    group: 'akdeniz_italyan',
    bandProfile: 'Yüksek Çözünürlüklü Optik & Kıyı Radar Gözetleme',
    wavelengthOrFreq: '0.48 - 2.3 µm VNIR/SWIR',
    maxDepthMeters: 52,
    depthCalibrationFactor: 0.99,
    soymetalSensitivity: 92,
    cavityDetectionGain: 93,
    specialty: 'Yüzey bozulmaları ve antik yerleşim sınırlarının çıkarımı',
    snrDb: 46.8,
  },
  {
    id: 'apenn_link',
    name: 'APENN-LINK',
    shortCode: 'APN-LK',
    group: 'akdeniz_italyan',
    bandProfile: 'Dağlık Arazi SAR Faz Korelasyon Rölesi',
    wavelengthOrFreq: '5.3 GHz C-Band',
    maxDepthMeters: 68,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 91,
    cavityDetectionGain: 94,
    specialty: 'Sarp dağ ve yamaçlarda kaya mezar ve tünel giriş tespiti',
    snrDb: 47.1,
  },
  {
    id: 'venus_orbit',
    name: 'VENUS-ORBIT',
    shortCode: 'VNS-ORB',
    group: 'akdeniz_italyan',
    bandProfile: 'Süper-Spektral Bitki & Toprak Anomali Uydusu',
    wavelengthOrFreq: '12-Band 420-910 nm',
    maxDepthMeters: 44,
    depthCalibrationFactor: 0.98,
    soymetalSensitivity: 94,
    cavityDetectionGain: 92,
    specialty: 'Gömülü duvar/oda üzerindeki bitki ve nem stres izi analizi',
    snrDb: 46.7,
  },
  {
    id: 'po_scan',
    name: 'PO-SCAN',
    shortCode: 'PO-SCN',
    group: 'akdeniz_italyan',
    bandProfile: 'Ova & Alüvyon Tabakası Çok Katmanlı Tarayıcı',
    wavelengthOrFreq: '400 MHz + SWIR',
    maxDepthMeters: 84,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 95,
    cavityDetectionGain: 94,
    specialty: 'Geniş ovalarda boşluksuz gömü cepleri ve katman ayrımı',
    snrDb: 48.0,
  },
  {
    id: 'lago_track',
    name: 'LAGO-TRACK',
    shortCode: 'LGO-TRK',
    group: 'akdeniz_italyan',
    bandProfile: 'Göl / Bataklık & Nemli Zemin Dielektrik İzleyici',
    wavelengthOrFreq: '1.4 GHz L-Band + IR',
    maxDepthMeters: 96,
    depthCalibrationFactor: 1.03,
    soymetalSensitivity: 90,
    cavityDetectionGain: 93,
    specialty: 'Sulak zeminde su damarını metalik kütleden izole eder',
    snrDb: 47.4,
  },
  {
    id: 'sard_view',
    name: 'SARD-VIEW',
    shortCode: 'SRD-VW',
    group: 'akdeniz_italyan',
    bandProfile: 'Ada & Kıyı Kayaç SWIR/LWIR Yüzey Altı Gözlem',
    wavelengthOrFreq: '1.65 / 10.8 µm Dual',
    maxDepthMeters: 60,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 94,
    cavityDetectionGain: 95,
    specialty: 'Kıyı kireçtaşı mağaraları ve taş kasa gömü tespiti',
    snrDb: 47.2,
  },
  {
    id: 'alpi_pulse',
    name: 'ALPI-PULSE',
    shortCode: 'ALP-PLS',
    group: 'akdeniz_italyan',
    bandProfile: 'Ultra Kısa Darbeli (UWB) Derin Kaya Radarı',
    wavelengthOrFreq: '180 - 650 MHz Pulse',
    maxDepthMeters: 100,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 96,
    cavityDetectionGain: 98,
    specialty: '0-100m tam derinlik kaya, tünel ve büyük metal kütle yankısı',
    snrDb: 49.5,
  },
  {
    id: 'adria_wave',
    name: 'ADRIA-WAVE',
    shortCode: 'ADR-WV',
    group: 'akdeniz_italyan',
    bandProfile: 'Kıyı Şeridi & Nemli Toprak EM Dalga Sensörü',
    wavelengthOrFreq: '12 - 96 kHz / L-Band',
    maxDepthMeters: 72,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 95,
    cavityDetectionGain: 92,
    specialty: 'Yüksek iletken metal ve tuzlu zemin faz düzeltmesi',
    snrDb: 47.8,
  },
  {
    id: 'sol_guard',
    name: 'SOL-GUARD',
    shortCode: 'SOL-GRD',
    group: 'akdeniz_italyan',
    bandProfile: 'Güneş Isınma Döngüsü 4D Termal Faz Uydusu',
    wavelengthOrFreq: '8.2 - 12.2 µm 4D-IR',
    maxDepthMeters: 56,
    depthCalibrationFactor: 0.99,
    soymetalSensitivity: 95,
    cavityDetectionGain: 97,
    specialty: 'Gündüz-gece ısı değişimiyle oda boşluğu ve metal ısıl gecikme hesabı',
    snrDb: 48.6,
  },
  {
    id: 'luna_net',
    name: 'LUNA-NET',
    shortCode: 'LUN-NET',
    group: 'akdeniz_italyan',
    bandProfile: 'Gece Pasif LWIR & Sinyal Korelasyon Ağı',
    wavelengthOrFreq: '9.5 - 14.0 µm Night-IR',
    maxDepthMeters: 64,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 93,
    cavityDetectionGain: 96,
    specialty: 'Gece soğumasında yüzey altında saklı oda/tünel ısı sızıntısı',
    snrDb: 47.7,
  },
  {
    id: 'vela_sar',
    name: 'VELA-SAR',
    shortCode: 'VLA-SAR',
    group: 'akdeniz_italyan',
    bandProfile: 'Polarimetrik Çok Bantlı Sentetik Açıklıklı Radar',
    wavelengthOrFreq: '3.2 / 9.6 GHz S/X-SAR',
    maxDepthMeters: 92,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 97,
    cavityDetectionGain: 98,
    specialty: 'Polarimetrik ayrıştırma ile metal vs boşluk net sınıflandırma',
    snrDb: 49.7,
  },

  // ==================== SİVİL MULTİSPEKTRAL & SAR ====================
  {
    id: 'sentinel_2_1',
    name: 'Sentinel-2A/2B + S1 SAR',
    shortCode: 'S2+S1',
    group: 'sivil_multispektral',
    bandProfile: 'ESA MSI SWIR B11/B12 + C-Band SAR',
    wavelengthOrFreq: '1.61 / 2.19 µm + 5.405 GHz',
    maxDepthMeters: 70,
    depthCalibrationFactor: 1.0,
    soymetalSensitivity: 95,
    cavityDetectionGain: 96,
    specialty: 'Standart ESA C-Band SAR boşluk & SWIR mineral analizi',
    snrDb: 46.8,
  },
  {
    id: 'landsat_8_9',
    name: 'Landsat-8/9 OLI/TIRS',
    shortCode: 'LS-8/9',
    group: 'sivil_multispektral',
    bandProfile: 'NASA OLI B6/B7 + TIRS B10/B11 Termal',
    wavelengthOrFreq: '2.20 µm + 10.9 µm',
    maxDepthMeters: 64,
    depthCalibrationFactor: 1.01,
    soymetalSensitivity: 94,
    cavityDetectionGain: 94,
    specialty: 'Termal IR boşluk salınımı ve SWIR mineral yoğunluğu',
    snrDb: 45.9,
  },
];

export const ALL_SATELLITE_IDS: string[] = TACTICAL_SATELLITE_SYSTEMS.map((s) => s.id);

/**
 * Seçili veya tüm uydu sistemlerini kullanarak hedef frekans için otomatik
 * derinlik, boşluksuz toprak soymetal ve mimari yapı analizini füzyonlar.
 */
export function computeMultiSatelliteDepthFusion(
  preset: TargetPreset,
  selectedSatelliteIds: string[],
  isSolidGroundMode: boolean = false
): MultiSatelliteDepthFusionResult {
  const effectiveIds =
    selectedSatelliteIds.length > 0 ? selectedSatelliteIds : ALL_SATELLITE_IDS;

  const activeSystems = TACTICAL_SATELLITE_SYSTEMS.filter((s) =>
    effectiveIds.includes(s.id)
  );
  const systemsToRun =
    activeSystems.length > 0 ? activeSystems : TACTICAL_SATELLITE_SYSTEMS;

  const khz = normalizeFrequencyToKhz(preset.frequency, preset.frequencyUnit);
  const baseDepth = Math.max(0.4, preset.depthMeters ?? 3.2);
  const isNobleMetal = preset.feIndex <= 10;
  const isCavityPreset =
    !isSolidGroundMode &&
    (preset.category === 'bosluk_oda_tunel' ||
      preset.category === 'kuyu_yapilar' ||
      preset.category === 'lahit_mezar' ||
      preset.category === 'sarap_mahzen' ||
      preset.category === 'tarihi_donem');

  const perSatelliteTelemetry = systemsToRun.map((sys) => {
    const freqFactor = khz > 0 ? 1 + ((Math.round(khz * 13) % 7) - 3) * 0.008 : 1;
    const rawDepth = Math.min(
      sys.maxDepthMeters,
      Math.max(0.35, baseDepth * sys.depthCalibrationFactor * freqFactor)
    );
    const soymetalScore = Math.min(
      99,
      Math.round(
        sys.soymetalSensitivity * (isNobleMetal ? 1.03 : 0.72) -
          (preset.feIndex > 10 ? preset.feIndex * 0.25 : 0)
      )
    );
    const cavityScore = isSolidGroundMode
      ? Math.max(4, Math.round(14 - soymetalScore * 0.08))
      : Math.min(
          99,
          Math.round(sys.cavityDetectionGain * (isCavityPreset ? 1.02 : 0.65))
        );

    return {
      system: sys,
      depthMeters: +rawDepth.toFixed(2),
      soymetalScore,
      cavityScore,
      signalDb: +(-4.2 - (rawDepth * 0.19) + (sys.snrDb - 45) * 0.25).toFixed(1),
    };
  });

  const capableTelemetry =
    baseDepth > 35
      ? perSatelliteTelemetry.filter(
          (t) => t.system.maxDepthMeters >= Math.min(92, baseDepth * 0.85)
        )
      : perSatelliteTelemetry;
  const depthSamples =
    capableTelemetry.length > 0 ? capableTelemetry : perSatelliteTelemetry;

  const avgDepth =
    depthSamples.reduce((acc, t) => acc + t.depthMeters, 0) /
    depthSamples.length;

  const avgSoymetal =
    perSatelliteTelemetry.reduce((acc, t) => acc + t.soymetalScore, 0) /
    perSatelliteTelemetry.length;

  const avgCavity =
    perSatelliteTelemetry.reduce((acc, t) => acc + t.cavityScore, 0) /
    perSatelliteTelemetry.length;

  const estimatedDepthMeters = +Math.min(100, avgDepth).toFixed(2);
  const estimatedDepthCm = Math.round(estimatedDepthMeters * 100);
  const depthConfidencePercent = Math.min(
    99,
    Math.round(78 + Math.min(18, systemsToRun.length * 0.45))
  );
  const soymetalPurityScore = Math.min(99, Math.round(avgSoymetal));
  const solidGroundMetalIndex = isSolidGroundMode
    ? Math.min(99, Math.round(avgSoymetal * 0.96 + 4))
    : isNobleMetal
    ? Math.min(98, Math.round(avgSoymetal * 0.9))
    : 42;
  const cavityStructureScore = Math.round(avgCavity);
  const soilPenetrationLossDb = +(-1.8 - estimatedDepthMeters * 0.34).toFixed(1);

  let classificationLabel = 'Boşluksuz Toprak İçi Saf Soymetal (Oda Dışı Direkt Gömü)';
  if (!isSolidGroundMode && isCavityPreset) {
    classificationLabel = 'Mimari Yapı / Oda / Tünel & Boşluk Kompleksi';
  } else if (!isSolidGroundMode && !isNobleMetal) {
    classificationLabel = 'Karma Metal / Mineralize Zemin Hedefi';
  }

  const layerProfileSummary =
    estimatedDepthMeters <= 2.0
      ? 'Yüzeysel Dolgu / Alüvyon Üst Katman (0 - 2m)'
      : estimatedDepthMeters <= 6.0
      ? 'Sıkılaştırılmış Killi & Horasan Katmanı (2 - 6m)'
      : estimatedDepthMeters <= 15.0
      ? 'Derin Kireçtaşı / Tüf Yapı Katmanı (6 - 15m)'
      : estimatedDepthMeters <= 50.0
      ? 'Derin Ana Kaya & Tektonik Tabaka (15 - 50m)'
      : 'Ultra Derin Tektonik & Büyük Yapı Zonu (50 - 100m)';

  return {
    activeSystemCount: systemsToRun.length,
    estimatedDepthMeters,
    estimatedDepthCm,
    depthConfidencePercent,
    soymetalPurityScore,
    solidGroundMetalIndex,
    cavityStructureScore,
    soilPenetrationLossDb,
    classificationLabel,
    layerProfileSummary,
    perSatelliteTelemetry,
  };
}

// ==================== YAZILAN SOYMETALLERE GÖRE FREKANS ÇÖZÜMLEME & ENLEM/BOYLAM OTOMATİK TARAMA ====================

export interface AutoCoordGroundScanResult {
  preset: TargetPreset;
  matchedTerm: string;
  lat: number;
  lng: number;
  bearingDeg: number;
  distanceMeters: number;
  txPowerMw: number;
  txVoltageV: number;
  signalStrengthPercent: number;
  estimatedDepthMeters: number;
  estimatedDepthCm: number;
  soymetalPurityScore: number;
  solidGroundMetalIndex: number;
  cavityStructureScore: number;
  activeSatelliteCount: number;
  scanStatus: 'KİLİTLENDİ' | 'ZAYIF İZ' | 'GÜÇLÜ SOYMETAL';
}

function normalizeTurkishToken(text: string): string {
  return text
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .trim();
}

/**
 * Kullanıcının yazdığı soymetal isimleri, hedef türleri veya ham frekans değerlerini
 * ("altın, gümüş, platin, küp, boşluksuz toprak, 5.145 kHz, 8820 Hz") ayrıştırıp
 * bankadaki eşleşen TÜM frekansları ve sayısal frekansları tarama kuyruğuna toplar.
 */
export function resolveWrittenFrequencyQueue(
  queryText: string,
  allPresets: TargetPreset[]
): Array<{ preset: TargetPreset; matchedTerm: string }> {
  const raw = queryText.trim();
  if (!raw) {
    return allPresets
      .filter((p) => p.category === 'soymetal' || p.feIndex <= 8)
      .slice(0, 16)
      .map((preset) => ({ preset, matchedTerm: 'Soymetal Varsayılan' }));
  }

  const normalizedFull = normalizeTurkishToken(raw);
  if (
    normalizedFull === 'hepsi' ||
    normalizedFull === 'tumu' ||
    normalizedFull === 'tum frekanslar' ||
    normalizedFull === 'tum soymetaller'
  ) {
    const pool =
      normalizedFull.includes('soymetal')
        ? allPresets.filter((p) => p.category === 'soymetal' || p.feIndex <= 10)
        : allPresets;
    return pool.map((preset) => ({ preset, matchedTerm: raw }));
  }

  const tokens = raw
    .split(/[,;\n+|]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const seenIds = new Set<string>();
  const resolved: Array<{ preset: TargetPreset; matchedTerm: string }> = [];

  for (const token of tokens) {
    const normToken = normalizeTurkishToken(token);

    // 1. Kullanıcının doğrudan yazdığı sayısal frekansı algıla (ör: "5.145 kHz", "740 Hz", "5000")
    const freqMatch = token.match(/^(\d+(?:[.,]\d+)?)\s*(hz|khz|mhz|ghz)?$/i);
    if (freqMatch) {
      const val = parseFloat(freqMatch[1].replace(',', '.'));
      if (!isNaN(val) && val > 0) {
        const rawUnit = (freqMatch[2] || '').toLowerCase();
        const unit: TargetPreset['frequencyUnit'] =
          rawUnit === 'hz'
            ? 'Hz'
            : rawUnit === 'mhz'
            ? 'MHz'
            : rawUnit === 'ghz'
            ? 'GHz'
            : rawUnit === 'khz'
            ? 'kHz'
            : val >= 100
            ? 'Hz'
            : 'kHz';
        const customId = `written_freq_${val}_${unit}`.replace(/[^a-zA-Z0-9_]/g, '_');
        if (!seenIds.has(customId)) {
          seenIds.add(customId);
          resolved.push({
            matchedTerm: token,
            preset: {
              id: customId,
              name: `Özel Arama Frekansı (${val} ${unit})`,
              category: 'soymetal',
              frequency: val,
              frequencyUnit: unit,
              displayFrequency: `${val} ${unit}`,
              depthRange: '0 - 25 Metre',
              feIndex: 1,
              signalWave: 'sine',
              description: `Kullanıcı aramasıyla oluşturulan otomatik RF tarama frekansı (${token}).`,
              conductivityRating: 'Soymetal Otomatik Kilit',
              depthMeters: +(1.8 + ((val * 7) % 12)).toFixed(1),
            },
          });
        }
      }
    }

    // 2. Bankadaki eşleşen TÜM frekansları bul
    const matchedPresets = allPresets.filter((p) => {
      const haystack = normalizeTurkishToken(
        `${p.name} ${p.category} ${p.displayFrequency} ${p.description} ${p.historicalPeriod || ''}`
      );
      if (haystack.includes(normToken)) return true;

      const subWords = normToken.split(/\s+/).filter((w) => w.length >= 2);
      if (subWords.length > 1 && subWords.every((w) => haystack.includes(w))) {
        return true;
      }
      return false;
    });

    for (const preset of matchedPresets) {
      if (!seenIds.has(preset.id)) {
        seenIds.add(preset.id);
        resolved.push({ preset, matchedTerm: token });
      }
    }
  }

  return resolved;
}

/**
 * Merkez koordinat (enlem/boylam) etrafında, yazılan tüm soymetal/frekans hedefleri için
 * otomatik enlem/boylam üretir, çoklu uydu derinlik füzyonu + otomatik güç boostu hesaplar.
 */
export function generateSoymetalCoordScanPlan(params: {
  baseLat: number;
  baseLng: number;
  radiusMeters: number;
  queue: Array<{ preset: TargetPreset; matchedTerm: string }>;
  selectedSatelliteIds: string[];
  isSolidGroundMode: boolean;
  powerBoostVoltage?: number;
  seedOffset?: number;
}): AutoCoordGroundScanResult[] {
  const {
    baseLat,
    baseLng,
    radiusMeters,
    queue,
    selectedSatelliteIds,
    isSolidGroundMode,
    powerBoostVoltage = 48,
    seedOffset = 0,
  } = params;

  const latDegPerMeter = 1 / 111320;
  const lngDegPerMeter = 1 / (111320 * Math.max(0.15, Math.cos((baseLat * Math.PI) / 180)));

  return queue.map((entry, idx) => {
    const khz = normalizeFrequencyToKhz(entry.preset.frequency, entry.preset.frequencyUnit);
    const idSeed = entry.preset.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const angleSeed = ((idSeed * 37 + Math.round(khz * 19) + idx * 53 + seedOffset * 97) % 360 + 360) % 360;
    const distFrac = 0.14 + (((idSeed + idx * 17 + seedOffset * 13) % 80) / 100);
    const distanceMeters = +(Math.max(2, radiusMeters * distFrac)).toFixed(1);

    const rad = ((angleSeed - 90) * Math.PI) / 180;
    const northM = distanceMeters * Math.cos(rad);
    const eastM = distanceMeters * Math.sin(rad);

    const lat = +(baseLat + northM * latDegPerMeter).toFixed(6);
    const lng = +(baseLng + eastM * lngDegPerMeter).toFixed(6);

    const fusion = computeMultiSatelliteDepthFusion(
      entry.preset,
      selectedSatelliteIds,
      isSolidGroundMode
    );

    const txPowerMw = Math.round((powerBoostVoltage / 48) * (3800 + (fusion.soymetalPurityScore * 12)));
    const signalStrengthPercent = Math.min(
      99,
      Math.max(
        68,
        Math.round(fusion.soymetalPurityScore * 0.55 + fusion.depthConfidencePercent * 0.45)
      )
    );

    const scanStatus: AutoCoordGroundScanResult['scanStatus'] =
      signalStrengthPercent >= 88
        ? 'GÜÇLÜ SOYMETAL'
        : signalStrengthPercent >= 78
        ? 'KİLİTLENDİ'
        : 'ZAYIF İZ';

    return {
      preset: entry.preset,
      matchedTerm: entry.matchedTerm,
      lat,
      lng,
      bearingDeg: angleSeed,
      distanceMeters,
      txPowerMw,
      txVoltageV: powerBoostVoltage,
      signalStrengthPercent,
      estimatedDepthMeters: fusion.estimatedDepthMeters,
      estimatedDepthCm: fusion.estimatedDepthCm,
      soymetalPurityScore: fusion.soymetalPurityScore,
      solidGroundMetalIndex: fusion.solidGroundMetalIndex,
      cavityStructureScore: fusion.cavityStructureScore,
      activeSatelliteCount: fusion.activeSystemCount,
      scanStatus,
    };
  });
}

