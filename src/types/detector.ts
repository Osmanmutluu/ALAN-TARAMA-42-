export type FrequencyUnit = 'Hz' | 'kHz' | 'MHz' | 'GHz';

export type WaveformType = 'sine' | 'square' | 'triangle' | 'pulse';

export type AntennaType = 'dual' | 'single';

export type AntennaState = 'parallel' | 'pull_left' | 'pull_right' | 'target_cross' | 'back_fling';

export type TargetCategory = 
  | 'altin'
  | 'gumus'
  | 'bronz_bakir'
  | 'mucevher'
  | 'lahit_mezar'
  | 'kup_defineler'
  | 'kuyu_yapilar'
  | 'bosluk_oda_tunel'
  | 'tarihi_donem'
  | 'zemin_katman'
  | 'tuzak_gaz'
  | 'su_hidroloji'
  | 'oda_ici'
  | 'heykel'
  | 'sarap_mahzen'
  | 'derinlik_olcum'
  | 'soymetal'
  | 'diger_metaller';

export interface TargetPreset {
  id: string;
  name: string;
  category: TargetCategory;
  frequency: number; // in kHz or Hz as normalized
  frequencyUnit: FrequencyUnit;
  displayFrequency: string;
  depthRange: string;
  feIndex: number; // 0 to 100 (0 = Pure Noble Gold/Diamond, 100 = Pure Iron/Ferrous)
  signalWave: WaveformType;
  description: string;
  resonanceNotes?: string;
  historicalPeriod?: string;
  depthMeters?: number;
  conductivityRating: string;
  trapWarning?: boolean;
}

export interface MapAnomaly {
  id: string;
  title: string;
  lat: number;
  lng: number;
  city: string;
  period: string;
  targetType: string;
  targetId: string;
  depthMeters: number;
  frequency: string;
  signalStrength: number; // 0-100%
  chamberCount?: number;
  trapType?: string;
  feRatio: number;
  notes: string;
}

export interface StrataLayer {
  name: string;
  depthStart: number;
  depthEnd: number;
  color: string;
  density: string;
  eliminationFreq: string;
  notes: string;
}

export interface LiveGeoLocation {
  lat: number;
  lng: number;
  altitude: number | null;
  accuracy: number;
  timestamp: number;
}

