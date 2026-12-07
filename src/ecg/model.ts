/**
 * ЭКГ-движок: типы.
 * Единицы: время — секунды, амплитуда — мВ. Бумага: 10 мм/мВ, 25 или 50 мм/с.
 */

export type LimbLead = 'I' | 'II' | 'III' | 'aVR' | 'aVL' | 'aVF';
export type ChestLead = 'V1' | 'V2' | 'V3' | 'V4' | 'V5' | 'V6';
export type LeadName = LimbLead | ChestLead;

export const LIMB_LEADS: LimbLead[] = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF'];
export const CHEST_LEADS: ChestLead[] = ['V1', 'V2', 'V3', 'V4', 'V5', 'V6'];
export const ALL_LEADS: LeadName[] = [...LIMB_LEADS, ...CHEST_LEADS];

/** Угол оси отведения во фронтальной плоскости (гексаксиальная система Бейли). */
export const LIMB_ANGLE: Record<LimbLead, number> = { I: 0, II: 60, III: 120, aVR: -150, aVL: -30, aVF: 90 };

/** Асимметричная гауссиана: a — амплитуда (мВ), c — центр (с), w1/w2 — σ слева/справа (с). */
export interface Wave {
  a: number;
  c: number;
  w1: number;
  w2?: number;
}

export type StShape = 'horizontal' | 'downsloping' | 'upsloping' | 'convex';

/** Морфология одного комплекса в одном отведении. Времена QRS/ST/T — от начала QRS; P — от начала P. */
export interface LeadBeat {
  p: Wave[];
  qrs: Wave[];
  /** Смещение ST (мВ): + элевация, − депрессия. */
  st: number;
  stShape: StShape;
  t: Wave[];
}

/** Тип желудочкового комплекса. */
export type VKind = 'normal' | 'pvc' | 'pvc2' | 'escapeV' | 'aberrant';
/** Тип предсердного зубца. */
export type PKind = 'sinus' | 'ectopic' | 'retrograde';

/** Тип внутрижелудочкового проведения. */
export type Conduction =
  | 'normal'
  | 'RBBB'
  | 'iRBBB'
  | 'LBBB'
  | 'iLBBB'
  | 'WPW'
  | 'intraventricular'
  | 'ventricular';

export type MIStage = 'hyperacute' | 'acute' | 'subacute' | 'scar';

/** Высокоуровневые параметры морфологии (из них строятся все 12 отведений). */
export interface MorphParams {
  /** Электрическая ось QRS во фронтальной плоскости, градусы (по умолчанию +60°). */
  axis?: number;
  /** Множитель амплитуды QRS (1 = норма; 0.4 = низкий вольтаж). */
  qrsScale?: number;
  /** Длительность QRS, с (по умолчанию 0.08; при блокадах — больше). */
  qrsDur?: number;
  conduction?: Conduction;
  /** Для желудочковых комплексов: откуда эктопический очаг (RV — «как БЛНПГ», LV — «как БПНПГ»). */
  origin?: 'RV' | 'LV';
  /** Форма P. */
  pShape?: 'normal' | 'pulmonale' | 'mitrale' | 'ectopic' | 'retrograde' | 'none' | 'wide';
  pAmp?: number;
  pDur?: number;
  /** Амплитуда T в отведениях от конечностей, мВ (по умолчанию 0.3). */
  tAmp?: number;
  /** Интервал QT, с (если не задан — по формуле Базетта от RR). */
  qt?: number;
  hypertrophy?: Array<'LV' | 'RV'>;
  /** Систолическая перегрузка: депрессия ST + отрицательный T в отведениях гипертрофированного желудочка. */
  strain?: boolean;
  /** Ишемия/повреждение в заданных отведениях. */
  ischemia?: IschemiaSpec[];
  /** Инфаркт миокарда. */
  mi?: MISpec;
  /** Ручные переопределения конкретных отведений (применяются последними). */
  leadOverrides?: Partial<Record<LeadName, Partial<LeadBeat>>>;
}

export interface IschemiaSpec {
  leads: LeadName[];
  /** Смещение ST, мВ (−0.1 = депрессия 1 мм). */
  st?: number;
  stShape?: StShape;
  /** Зубец T: амплитуда (мВ, знак = направление) и форма. */
  t?: number;
  tShape?: 'normal' | 'symmetric' | 'biphasicPosNeg' | 'biphasicNegPos' | 'flat';
}

export interface MISpec {
  stage: MIStage;
  /** Отведения над зоной инфаркта (прямые признаки). */
  leads: LeadName[];
  /** Отведения с реципрокными (зеркальными) изменениями. */
  reciprocal?: LeadName[];
  /** Q-инфаркт (по умолчанию true). false — без Q (субэндокардиальный/интрамуральный). */
  qWave?: boolean;
  /** QS вместо Qr (трансмуральный). */
  qs?: boolean;
}

/** Событие ритма: предсердная и/или желудочковая активация. */
export interface BeatEvent {
  /** Начало P, с. */
  pOn?: number;
  pKind?: PKind;
  /** Начало QRS, с. */
  qrsOn?: number;
  vKind?: VKind;
  /** Подпись на плёнке (например «ЖЭ», «выпадение QRS»). */
  label?: string;
}

export interface AtrialActivity {
  kind: 'f' | 'F';
  /** Частота предсердных волн в минуту. */
  rate: number;
  /** Амплитуда, мВ (во II отведении). */
  amp: number;
}

export interface VentricularActivity {
  kind: 'VF' | 'VFL';
  rate: number;
  amp: number;
}

export interface RhythmResult {
  events: BeatEvent[];
  atrial?: AtrialActivity;
  ventricular?: VentricularActivity;
}

/** Генератор ритма: длительность записи (с) и ГПСЧ → события. */
export type RhythmBuilder = (duration: number, rng: () => number) => RhythmResult;

// ───────────────────────── Метаданные пресета (для тренажёра и атласа) ─────────────────────────

export type RhythmSource =
  | 'sinus'
  | 'atrial'
  | 'junctional'
  | 'ventricular'
  | 'af'
  | 'aflutter'
  | 'svt'
  | 'vt'
  | 'vf'
  | 'vflutter';

export type AxisClass =
  | 'normal'
  | 'horizontal'
  | 'vertical'
  | 'left'
  | 'sharpLeft'
  | 'right'
  | 'sharpRight'
  | 'indeterminate';

export type BlockKey =
  | 'SA'
  | 'intraatrial'
  | 'AV1'
  | 'AV2M1'
  | 'AV2M2'
  | 'AV3'
  | 'RBBB'
  | 'iRBBB'
  | 'LBBB'
  | 'iLBBB'
  | 'intraventricular'
  | 'WPW'
  | 'CLC';

export type ArrhythmiaKey =
  | 'sinusTachy'
  | 'sinusBrady'
  | 'sinusArrhythmia'
  | 'SSS'
  | 'atrialRhythm'
  | 'junctionalRhythm'
  | 'idioventricular'
  | 'PAC'
  | 'PJC'
  | 'PVC'
  | 'bigeminy'
  | 'trigeminy'
  | 'polytopic'
  | 'couplet'
  | 'PSVT'
  | 'VT'
  | 'AF'
  | 'AFL'
  | 'VF'
  | 'VFL';

export interface PresetMeta {
  rhythmSource: RhythmSource;
  regular: boolean;
  /** Частота желудочковых сокращений [мин, макс] в минуту. */
  hr: [number, number];
  atrialRate?: number;
  axis: AxisClass;
  axisDeg?: number;
  voltage: 'normal' | 'low';
  hypertrophy: Array<'RA' | 'LA' | 'RV' | 'LV'>;
  blocks: BlockKey[];
  /** Другие наборы блокад, которые тоже засчитываются (например, 2:1 — тип Мобитца по фрагменту не определить). */
  acceptBlocks?: BlockKey[][];
  arrhythmias: ArrhythmiaKey[];
  ischemia?: { type: 'subendocardial' | 'subepicardial' | 'stDepression'; leads: LeadName[] };
  mi?: { stage: MIStage; localization: string; leads: LeadName[]; reciprocal?: LeadName[]; qWave: boolean };
  /** Готовое заключение (как пишут в протоколе). */
  conclusion: string;
  /** Ключевые находки — список для разбора. */
  findings: string[];
}

export type PresetGroup = 'norm' | 'rhythm' | 'conduction' | 'hypertrophy' | 'ischemia';

export interface Preset {
  id: string;
  title: string;
  group: PresetGroup;
  /** Короткое описание для атласа. */
  summary?: string;
  morph: MorphParams;
  /** Морфология эктопических комплексов (pvc, pvc2, escapeV, aberrant). */
  ectopic?: Partial<Record<Exclude<VKind, 'normal'>, MorphParams>>;
  rhythm: RhythmBuilder;
  /** Отведения, в которых лучше всего видна патология (для одиночной плёнки). */
  keyLeads: LeadName[];
  /** Сколько секунд показывать по умолчанию. */
  duration?: number;
  seed?: number;
  meta: PresetMeta;
}

/** Временные метки одного комплекса (не зависят от отведения). */
export interface BeatMarks {
  pOn?: number;
  pOff?: number;
  qrsOn?: number;
  qrsOff?: number;
  rPeak?: number;
  tOn?: number;
  tPeak?: number;
  tOff?: number;
}

export interface TimedBeat extends BeatEvent {
  marks: BeatMarks;
}

export interface Recording {
  preset: Preset;
  duration: number;
  /** Частота дискретизации, Гц. */
  fs: number;
  beats: TimedBeat[];
  /** Сигнал отведения, мВ, длина = duration·fs. */
  trace(lead: LeadName): Float32Array;
  /** Значение в момент t. */
  sample(lead: LeadName, t: number): number;
}
