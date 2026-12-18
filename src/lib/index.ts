// TERRA-RF 9000 PRO — Unified Software Library & SDK Barrel Entry
// Tüm tipler, veri setleri, DSP/jeofizik motoru, ses/sesli anons servisleri,
// Android sensör hook'ları ve React arayüz bileşenleri tek kütüphane altında dışa aktarılır.

// 1. Tipler (Types)
export type {
  FrequencyUnit,
  WaveformType,
  AntennaType,
  AntennaState,
  TargetCategory,
  TargetPreset,
  MapAnomaly,
  StrataLayer,
} from '../types/detector';

export type { AppTab } from '../components/AndroidHeader';
export type { LiveGeoLocation } from '../types/detector';

// 2. Veri Setleri (Presets, Anomalies & Strata)
export {
  TARGET_PRESETS,
  BOSLUKSUZ_TOPRAK_SOYMETAL_PRESETS,
  ROMA_BIZANS_DEGIRMEN_PRESETS,
  TURKEY_ANOMALIES,
  GEOLOGICAL_STRATA,
} from '../data/presets';

// 3. Çekirdek Kütüphane Motoru & Yardımcılar (Core Engine & ZIP Builder)
export {
  SDK_METADATA,
  normalizeFrequencyToKhz,
  filterPresetsBySoymetal,
  filterPresetsByCategory,
  computeRodBearing,
  classifyVdiSignal,
  computeMagneticAnomaly,
  generateKmlDocument,
  haversineDistanceAndBearing,
  buildArtemisGrid,
  parseArtemisCoordinateBatch,
  parseSingleCoordinateInput,
  analyzeCoordinateTarget,
  indexPresetForLandsat,
  indexAllPresetsForLandsat,
  indexPresetForSentinel,
  indexAllPresetsForSentinel,
  indexPresetForSatellite,
  indexAllPresetsForSatellite,
  convertFrequencyValue,
  formatFrequencyDisplay,
  convertAllPresetsUnit,
  applyWrittenFrequencyCommand,
} from './terraEngine';
export type {
  ArtemisTargetKind,
  ArtemisGridCell,
  ParsedArtemisEntry,
  CoordinateDetectedKind,
  CoordinateDetectionResult,
  SatelliteConstellation,
  LandsatIndexedPreset,
  SentinelIndexedPreset,
  FrequencyCommandResult,
} from './terraEngine';

export {
  TACTICAL_SATELLITE_SYSTEMS,
  ALL_SATELLITE_IDS,
  computeMultiSatelliteDepthFusion,
  resolveWrittenFrequencyQueue,
  generateSoymetalCoordScanPlan,
} from './satelliteSystems';
export type {
  SatelliteSystemGroup,
  TacticalSatelliteSystem,
  MultiSatelliteDepthFusionResult,
  AutoCoordGroundScanResult,
} from './satelliteSystems';

export {
  ISIK_HIZI_CM_NS,
  TOPRAK_DIELEKTRIK,
  DEFAULT_CALIBRATION_TARGETS,
  CHAMBER_TUNNEL_ENTRANCE_SOYMETAL_TARGETS,
  GPR_TARGET_KIND_META,
  hesaplaDerinlikCm,
  hesaplaZamanNs,
  metalSiniflandir,
  rickerDalgacigi,
  uretSentinelAlterasyonHaritasi,
  parseFieldScanCsv,
  runGprEmiSimulation,
  hedefleriOtomatikTespitEt,
  buildGprReportCsv,
  computeQuadBandFromDepthAndSatellite,
} from './gprEmiEngine';
export type {
  SoilTypeKey,
  GprCalibrationTarget,
  GprDetectedTarget,
  SatelliteAlterationGrid,
  GprFieldScanResult,
  GprTargetKind,
  QuadBandDepthSynthesis,
} from './gprEmiEngine';

export {
  QUAD_FREQUENCY_BANDS,
  FULL_SUBSURFACE_CATALOG,
  runMathematicalAutoScan,
  catalogItemToPreset,
  resolveAddressOrCoordinate,
} from './mathAutoScanEngine';
export type {
  QuadBandId,
  QuadFrequencyBandMeta,
  SubsurfaceCatalogItem,
  MathematicalAutoScanResult,
  ResolvedLocationAddress,
} from './mathAutoScanEngine';

export {
  SURFER_DIM_MODES,
  ALL_PRECIOUS_TARGETS,
  classifyPreciousGroup,
  surferScaleColor,
  project3dIso,
  scanAllPreciousTargets,
  buildSurferGridBundle,
  exportAllDimensionsGrdAndKmz,
} from './surferPreciousEngine';
export type {
  SurferDimMode,
  PreciousGroup,
  PreciousFieldPoint,
  SurferGridBundle,
  GeneratedGrdFile,
  SurferExportResult,
} from './surferPreciousEngine';

export { buildZipBlob } from './zipBuilder';
export type { ZipInputFile } from './zipBuilder';

export { buildAndroidApkProjectFiles } from './androidApkBuilder';

export {
  SHARED_PUBLIC_WEBURL,
  BLOCKED_GOOGLE_DOMAINS,
  isBlockedUrl,
  sanitizeWebUrl,
  getDefaultUrlEndpoints,
  loadSavedWebUrlState,
  saveAndBroadcastWebUrlState,
  formatAllUrlsSummary,
  buildApkApiJson,
  buildWebUrlLauncherHtml,
} from './webUrlConfig';
export type { WebUrlEndpointBundle } from './webUrlConfig';

// 4. Ses, Dıt Sinyal & Bluetooth Kablosuz Kontrol Servisleri
export { audioSynth } from '../services/audioSynthesizer';
export { voiceAnnouncer } from '../services/voiceAnnouncer';
export { bluetoothController } from '../services/bluetoothController';
export type {
  BluetoothConnectionMode,
  BluetoothStatusSnapshot,
  DiscoveredBluetoothDevice,
} from '../services/bluetoothController';

// 5. Android PWA & Bağlantı Hook'ları
export { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';

// 6. Modüler React Arayüz Bileşenleri (UI Components)
export { AndroidHeader } from '../components/AndroidHeader';
export { MasterOperationBar } from '../components/MasterOperationBar';
export { SoymetalAutoCoordScanner } from '../components/SoymetalAutoCoordScanner';
export { CoordinateFieldLauncher } from '../components/CoordinateFieldLauncher';
export { RadarDisplay } from '../components/RadarDisplay';
export { Radar360Svg } from '../components/Radar360Svg';
export { FrequencyControl } from '../components/FrequencyControl';
export { AntennaSimulator } from '../components/AntennaSimulator';
export { DepthStrataAnalyzer } from '../components/DepthStrataAnalyzer';
export { SubsurfaceArchitectureVisualizer } from '../components/SubsurfaceArchitectureVisualizer';
export { GprEmiGeophysicsAnalyzer } from '../components/GprEmiGeophysicsAnalyzer';
export { RadarSatelliteThermalAutoScanPanel } from '../components/RadarSatelliteThermalAutoScanPanel';
export { SurferPreciousMapPanel } from '../components/SurferPreciousMapPanel';
export { OfflineSatelliteUplink } from '../components/OfflineSatelliteUplink';
export { SatelliteUplinkManager } from '../components/SatelliteUplinkManager';
export { CreateFrequencyModal } from '../components/CreateFrequencyModal';
export { BluetoothConnectModal } from '../components/BluetoothConnectModal';
export { PWAInstallButton, OfflineIndicator } from '../components/PWAInstallButton';
export { LibraryExporterModule } from '../components/LibraryExporterModule';

// 7. Tam Uygulama Bileşeni (Full Studio Application)
export { default as TerraRFApp } from '../App';
