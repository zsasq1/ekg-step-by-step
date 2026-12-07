/**
 * Справочные данные модуля «Основы»: электроды и 12 отведений.
 * Источники: чек-лист (стр. 2 «Электроды», рукописные пометки ✍︎) и методичка (с. 87–92, 109–110).
 */
import { LIMB_ANGLE, type ChestLead, type LeadName, type LimbLead } from '../../ecg';

/** Электроды конечностей: R — правая рука, L — левая рука, F — левая нога, N — правая нога (заземление). */
export type Electrode = 'R' | 'L' | 'F' | 'N';

export interface ElectrodeInfo {
  id: Electrode;
  /** Цвет электрода словом. */
  color: string;
  /** Где накладывают. */
  place: string;
  /** Короткое место (для чипов). */
  short: string;
  /** Слово мнемоники «Каждая Женщина Знает Черта». */
  word: string;
  /** Буква внутри кружка на схеме. */
  letter: string;
  /** CSS-переменная цвета (задаётся в ElectrodePlacement.module.css). */
  cssVar: string;
  /** Отведения, в которых участвует электрод, и его полюс. */
  leads: Array<{ lead: LimbLead; pole: '+' | '−' }>;
  /** «Своё» усиленное отведение (где электрод — активный, +). */
  own?: LimbLead;
}

export const ELECTRODES: Record<Electrode, ElectrodeInfo> = {
  R: {
    id: 'R',
    color: 'Красный',
    place: 'правая рука (предплечье)',
    short: 'правая рука',
    word: 'Каждая',
    letter: 'К',
    cssVar: 'var(--el-red)',
    leads: [
      { lead: 'I', pole: '−' },
      { lead: 'II', pole: '−' },
      { lead: 'aVR', pole: '+' },
    ],
    own: 'aVR',
  },
  L: {
    id: 'L',
    color: 'Жёлтый',
    place: 'левая рука (предплечье)',
    short: 'левая рука',
    word: 'Женщина',
    letter: 'Ж',
    cssVar: 'var(--el-yellow)',
    leads: [
      { lead: 'I', pole: '+' },
      { lead: 'III', pole: '−' },
      { lead: 'aVL', pole: '+' },
    ],
    own: 'aVL',
  },
  F: {
    id: 'F',
    color: 'Зелёный',
    place: 'левая нога (голень)',
    short: 'левая нога',
    word: 'Знает',
    letter: 'З',
    cssVar: 'var(--el-green)',
    leads: [
      { lead: 'II', pole: '+' },
      { lead: 'III', pole: '+' },
      { lead: 'aVF', pole: '+' },
    ],
    own: 'aVF',
  },
  N: {
    id: 'N',
    color: 'Чёрный',
    place: 'правая нога (голень)',
    short: 'правая нога',
    word: 'Черта',
    letter: 'Ч',
    cssVar: 'var(--el-black)',
    leads: [],
  },
};

export const ELECTRODE_ORDER: Electrode[] = ['R', 'L', 'F', 'N'];

export interface LimbLeadInfo {
  kind: 'standard' | 'augmented';
  plus: Electrode;
  /** Для стандартных — отрицательный электрод; для усиленных — объединённый электрод из двух других. */
  minus: Electrode[];
  angle: number;
  /** Что регистрирует (формулировка чек-листа / методички). */
  records: string;
  /** Отделы сердца: печатный чек-лист. */
  region: string;
  /** Рукописная пометка чек-листа. */
  regionNote?: string;
  /** Что важно в норме (методичка). */
  normal: string;
}

export const LIMB_INFO: Record<LimbLead, LimbLeadInfo> = {
  I: {
    kind: 'standard',
    plus: 'L',
    minus: ['R'],
    angle: LIMB_ANGLE.I,
    records: 'Разность потенциалов между левым и правым предплечьями.',
    region: 'левые отделы',
    regionNote: 'высокие боковые отделы ЛЖ',
    normal: 'От оси I отведения (0°) отсчитывают угол α электрической оси сердца (методичка, с. 91).',
  },
  II: {
    kind: 'standard',
    plus: 'F',
    minus: ['R'],
    angle: LIMB_ANGLE.II,
    records: 'Разность потенциалов между правым предплечьем и левой голенью.',
    region: 'переходные',
    regionNote: '«все отделы сердца»',
    normal: 'Зубец P здесь всегда положительный — признак синусового ритма; при нормальной оси RII — самый высокий из I–III (методичка, с. 88, 92).',
  },
  III: {
    kind: 'standard',
    plus: 'F',
    minus: ['L'],
    angle: LIMB_ANGLE.III,
    records: 'Разность потенциалов между левым предплечьем и левой голенью.',
    region: 'правые отделы',
    regionNote: 'нижняя стенка ЛЖ',
    normal: 'Зубец T может быть отрицательным при горизонтальном положении оси — вариант нормы (методичка, с. 89).',
  },
  aVR: {
    kind: 'augmented',
    plus: 'R',
    minus: ['L', 'F'],
    angle: LIMB_ANGLE.aVR,
    records: 'Потенциал правой руки относительно объединённого электрода левой руки и левой ноги.',
    region: 'левые отделы',
    regionNote: 'правые отделы',
    normal: 'P отрицательный, T отрицательный (единственное такое отведение), QRS может быть типа QS (методичка, с. 88–89).',
  },
  aVL: {
    kind: 'augmented',
    plus: 'L',
    minus: ['R', 'F'],
    angle: LIMB_ANGLE.aVL,
    records: 'Потенциал левой руки относительно объединённого электрода правой руки и левой ноги. Сходно с отведением I.',
    region: 'левые отделы',
    regionNote: 'высокие боковые отделы ЛЖ',
    normal: 'Зубец T может быть отрицательным при вертикальном положении оси (методичка, с. 89).',
  },
  aVF: {
    kind: 'augmented',
    plus: 'F',
    minus: ['R', 'L'],
    angle: LIMB_ANGLE.aVF,
    records: 'Потенциал левой ноги относительно объединённого электрода обеих рук. Сходно со II и III.',
    region: 'правые отделы',
    regionNote: 'нижняя стенка ЛЖ',
    normal: 'Вместе со II и III — «нижние» отведения: в них ищут нижний инфаркт (методичка, с. 110).',
  },
};

export interface ChestLeadInfo {
  position: string;
  /** Межреберье (IV или V). */
  ics: 'IV' | 'V';
  line: string;
  region: string;
  regionNote: string;
  normal: string;
}

export const CHEST_INFO: Record<ChestLead, ChestLeadInfo> = {
  V1: {
    position: 'IV межреберье по правому краю грудины',
    ics: 'IV',
    line: 'правый край грудины',
    region: 'правые отделы',
    regionNote: 'перегородка / передняя стенка',
    normal: 'Маленький r и глубокий S; зубца Q быть не должно; допустим подъём ST до 2 мм (методичка, с. 88–89).',
  },
  V2: {
    position: 'IV межреберье по левому краю грудины («отражение» V1)',
    ics: 'IV',
    line: 'левый край грудины',
    region: 'правые отделы',
    regionNote: 'перегородка / передняя стенка',
    normal: 'r чуть больше, чем в V1, S глубокий; Q быть не должно (методичка, с. 88–89).',
  },
  V3: {
    position: 'посередине между V2 и V4',
    ics: 'IV',
    line: 'между V2 и V4',
    region: 'переходные',
    regionNote: 'межжелудочковая перегородка',
    normal: 'R ≈ S — переходная зона; Q быть не должно (методичка, с. 88–89).',
  },
  V4: {
    position: 'V межреберье по левой среднеключичной линии',
    ics: 'V',
    line: 'среднеключичная линия',
    region: 'переходные',
    regionNote: 'верхушка сердца',
    normal: 'Здесь R достигает максимума, дальше к V6 уменьшается (методичка, с. 89).',
  },
  V5: {
    position: 'V межреберье по левой передней подмышечной линии',
    ics: 'V',
    line: 'передняя подмышечная линия',
    region: 'левые отделы',
    regionNote: 'боковая стенка ЛЖ',
    normal: 'Зубца S быть не должно; допустима депрессия ST до 0,5 мм (методичка, с. 89).',
  },
  V6: {
    position: 'V межреберье по левой средней подмышечной линии',
    ics: 'V',
    line: 'средняя подмышечная линия',
    region: 'левые отделы',
    regionNote: 'боковая стенка ЛЖ',
    normal: 'Зубца S быть не должно; T в V6 выше, чем в V1 (методичка, с. 89).',
  },
};

export const STANDARD: LimbLead[] = ['I', 'II', 'III'];
export const AUGMENTED: LimbLead[] = ['aVR', 'aVL', 'aVF'];
export const CHEST: ChestLead[] = ['V1', 'V2', 'V3', 'V4', 'V5', 'V6'];

export const isLimbLead = (l: LeadName): l is LimbLead => (STANDARD as string[]).includes(l) || (AUGMENTED as string[]).includes(l);

/** Угол со знаком: 60 → «+60°», −30 → «−30°», 0 → «0°». */
export const fmtAngle = (a: number) => (a > 0 ? `+${a}°` : a < 0 ? `−${Math.abs(a)}°` : '0°');

/** Противоположный конец оси отведения. */
export const oppositeAngle = (a: number) => (a > 0 ? a - 180 : a + 180);
