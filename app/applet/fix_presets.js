const fs = require('fs');
const filePath = '/app/applet/src/data/presets.ts';
let code = fs.readFileSync(filePath, 'utf8');

const anomalyStart = code.indexOf('export const TURKEY_ANOMALIES: MapAnomaly[] = [');
const strataStart = code.indexOf('export const GEOLOGICAL_STRATA: StrataLayer[] = [');

// Let's find anom-10 closing bracket
const anom10Marker = "notes: 'Mesafe: 75m. Urartu kaya oyuğu kapalı mahzen. Kırmızı cıva ve metan gazı tehlike alarmı aktif.'\n  }";
const anom10Pos = code.indexOf(anom10Marker);
const splitPos = anom10Pos + anom10Marker.length;

// Part 1: everything up to anom-10 close + \n];\n\n
const part1 = code.substring(0, splitPos) + '\n];\n\n';

// Part 2: the misplaced presets that were inside TURKEY_ANOMALIES
const misplacedPresets = code.substring(splitPos, strataStart);
// Remove trailing ]; if any in misplacedPresets
const cleanedPresets = misplacedPresets.replace(/\s*\];\s*/g, '').trim();

// Now find where TARGET_PRESETS closes: before `export const TURKEY_ANOMALIES`
const targetPresetEnd = code.lastIndexOf('];', anomalyStart);

// We want to insert cleanedPresets right before TARGET_PRESETS closing `];` (with a comma if needed)
const targetCode = code.substring(0, targetPresetEnd).trimEnd();
const remainderCode = code.substring(anomalyStart);

const newCode = targetCode + ',\n  ' + cleanedPresets + '\n];\n\n// 5 km Geniş Alan Taraması için Zenginleştirilmiş Türkiye Anomali Veritabanı\n' + remainderCode.substring(anomalyStart + 'export const TURKEY_ANOMALIES: MapAnomaly[] = ['.length);

fs.writeFileSync(filePath, newCode, 'utf8');
console.log('Successfully fixed presets.ts structure!');
