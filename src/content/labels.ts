/**
 * Человекочитаемые подписи для значений PresetMeta — общий словарь Атласа, Тренажёра и Шпаргалки.
 * Формулировки — по методичке (основное) и чек-листу.
 */
import type { ArrhythmiaKey, AxisClass, BlockKey, LeadName, MIStage, PresetMeta, RhythmSource } from '../ecg/model';
import { AXIS_LABEL } from '../ecg/measure';

export type HypertrophyKey = PresetMeta['hypertrophy'][number];
export type IschemiaType = NonNullable<PresetMeta['ischemia']>['type'];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ───────────────────────── Водитель ритма ─────────────────────────

export const RHYTHM_SOURCE_LABEL: Record<RhythmSource, string> = {
  sinus: 'Синусовый ритм',
  atrial: 'Предсердный ритм',
  junctional: 'АВ-узловой ритм',
  ventricular: 'Желудочковый (идиовентрикулярный) ритм',
  af: 'Фибрилляция предсердий',
  aflutter: 'Трепетание предсердий',
  svt: 'Пароксизмальная наджелудочковая тахикардия',
  vt: 'Пароксизмальная желудочковая тахикардия',
  vf: 'Фибрилляция желудочков',
  vflutter: 'Трепетание желудочков',
};

/** Ключевые признаки водителя ритма (методичка, с. 90–100; чек-лист, с. 13–14). */
export const RHYTHM_SOURCE_SIGNS: Record<RhythmSource, string> = {
  sinus: 'P перед каждым QRS, P (+) во II и (−) в aVR, одинаковой формы',
  atrial: 'P изменён (может быть отрицательным), PQ < 0,12 с, ЧСС до 60',
  junctional: 'P (−) перед QRS, на QRS или после него; QRS не изменён; ЧСС 40–60',
  ventricular: 'Нет P, QRS расширены и деформированы, ЧСС ≤ 40',
  af: 'Нет P, беспорядочные волны f, разные интервалы R-R',
  aflutter: 'Нет P, пилообразные волны F, проведение 2:1, 3:1, 4:1',
  svt: 'Внезапный приступ регулярной тахикардии, QRS не изменён',
  vt: 'Внезапный приступ тахикардии из широких деформированных QRS — «ЖЭ подряд»',
  vf: 'Хаотичные волны разной формы и амплитуды, QRS не различимы',
  vflutter: 'Регулярная «синусоида» без изолинии, зубцы не различаются',
};

export const RHYTHM_SOURCE_ORDER: RhythmSource[] = ['sinus', 'atrial', 'junctional', 'ventricular', 'af', 'aflutter', 'svt', 'vt', 'vf', 'vflutter'];

// ───────────────────────── ЭОС ─────────────────────────

export const AXIS_ORDER: AxisClass[] = ['horizontal', 'normal', 'vertical', 'left', 'sharpLeft', 'right', 'sharpRight', 'indeterminate'];

/** «Нормальное положение» → с большой буквы, для таблиц и вариантов ответа. */
export const axisLabel = (a: AxisClass) => cap(AXIS_LABEL[a]);

/** Диапазон угла α для класса ЭОС (методичка, с. 91). */
export const AXIS_RANGE: Record<AxisClass, string> = {
  horizontal: '0…+30°',
  normal: '+30…+70°',
  vertical: '+70…+90°',
  left: '0…−30°',
  sharpLeft: '< −30°',
  right: '+90…+120°',
  sharpRight: '> +120°',
  indeterminate: 'не определяется',
};

/** Соседние классы, которые считаются «почти верным» ответом (влево / резко влево и т. п.). */
export const AXIS_NEIGHBOURS: Partial<Record<AxisClass, AxisClass>> = {
  left: 'sharpLeft',
  sharpLeft: 'left',
  right: 'sharpRight',
  sharpRight: 'right',
};

export const fmtDeg = (d: number) => `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(Math.round(d))}°`;

// ───────────────────────── Вольтаж ─────────────────────────

export const VOLTAGE_LABEL: Record<PresetMeta['voltage'], string> = {
  normal: 'Достаточный',
  low: 'Снижен',
};

// ───────────────────────── Гипертрофии ─────────────────────────

export const HYPERTROPHY_ORDER: HypertrophyKey[] = ['RA', 'LA', 'RV', 'LV'];

export const HYPERTROPHY_LABEL: Record<HypertrophyKey, string> = {
  RA: 'Правого предсердия (P-pulmonale)',
  LA: 'Левого предсердия (P-mitrale)',
  RV: 'Правого желудочка',
  LV: 'Левого желудочка',
};

export const HYPERTROPHY_SHORT: Record<HypertrophyKey, string> = {
  RA: 'ПП',
  LA: 'ЛП',
  RV: 'ПЖ',
  LV: 'ЛЖ',
};

// ───────────────────────── Блокады и предвозбуждение ─────────────────────────

export const BLOCK_LABEL: Record<BlockKey, string> = {
  SA: 'Синоатриальная блокада',
  intraatrial: 'Внутрипредсердная блокада',
  AV1: 'АВ-блокада I степени',
  AV2M1: 'АВ-блокада II степени, Мобитц I',
  AV2M2: 'АВ-блокада II степени, Мобитц II',
  AV3: 'АВ-блокада III степени (полная)',
  RBBB: 'Полная блокада правой ножки пучка Гиса',
  iRBBB: 'Неполная блокада правой ножки пучка Гиса',
  LBBB: 'Полная блокада левой ножки пучка Гиса',
  iLBBB: 'Неполная блокада левой ножки пучка Гиса',
  intraventricular: 'Внутрижелудочковая блокада',
  WPW: 'Синдром WPW',
  CLC: 'Синдром CLC',
};

/** Группы блокад — для вариантов ответа в тренажёре. */
export const BLOCK_GROUPS: Array<{ title: string; keys: BlockKey[] }> = [
  { title: 'Синусовый узел и предсердия', keys: ['SA', 'intraatrial'] },
  { title: 'АВ-соединение', keys: ['AV1', 'AV2M1', 'AV2M2', 'AV3'] },
  { title: 'Ножки пучка Гиса', keys: ['RBBB', 'iRBBB', 'LBBB', 'iLBBB', 'intraventricular'] },
  { title: 'Предвозбуждение желудочков', keys: ['WPW', 'CLC'] },
];

// ───────────────────────── Нарушения ритма ─────────────────────────

export const ARRHYTHMIA_LABEL: Record<ArrhythmiaKey, string> = {
  sinusTachy: 'Синусовая тахикардия',
  sinusBrady: 'Синусовая брадикардия',
  sinusArrhythmia: 'Синусовая аритмия',
  SSS: 'Синдром слабости синусового узла',
  atrialRhythm: 'Предсердный ритм',
  junctionalRhythm: 'АВ-узловой ритм',
  idioventricular: 'Идиовентрикулярный ритм',
  PAC: 'Наджелудочковая (предсердная) экстрасистолия',
  PJC: 'Узловая экстрасистолия',
  PVC: 'Желудочковая экстрасистолия',
  bigeminy: 'Бигеминия',
  trigeminy: 'Тригеминия',
  polytopic: 'Политопная экстрасистолия',
  couplet: 'Парная экстрасистолия',
  PSVT: 'Пароксизмальная наджелудочковая тахикардия',
  VT: 'Желудочковая тахикардия',
  AF: 'Фибрилляция предсердий',
  AFL: 'Трепетание предсердий',
  VF: 'Фибрилляция желудочков',
  VFL: 'Трепетание желудочков',
};

// ───────────────────────── Ишемия и инфаркт ─────────────────────────

export const ISCHEMIA_LABEL: Record<IschemiaType, string> = {
  subendocardial: 'Субэндокардиальная ишемия',
  subepicardial: 'Субэпикардиальная ишемия',
  stDepression: 'Депрессия сегмента ST',
};

export const MI_STAGE_ORDER: MIStage[] = ['hyperacute', 'acute', 'subacute', 'scar'];

export const MI_STAGE_LABEL: Record<MIStage, string> = {
  hyperacute: 'Острейшая',
  acute: 'Острая',
  subacute: 'Подострая',
  scar: 'Рубцовая',
};

/** ЭКГ-картина стадий Q-инфаркта (методичка, табл. 6, с. 108–109). */
export const MI_STAGE_SIGNS: Record<MIStage, string> = {
  hyperacute: 'ST и T слиты в одну волну (монофазная кривая), Q ещё нет',
  acute: 'Патологический Q, ST приподнят, формируется отрицательный T',
  subacute: 'Q (QS) сохраняется, ST на изолинии, T отрицательный',
  scar: 'Патологический Q остаётся, ST на изолинии, T реинвертируется',
};

/** Сроки стадий: методичка (табл. 6) и чек-лист. */
export const MI_STAGE_TIME: Record<MIStage, { m: string; c: string }> = {
  hyperacute: { m: 'часы, сутки от начала', c: 'до начала формирования некроза' },
  acute: { m: '1–2 недели', c: 'до 7 суток' },
  subacute: { m: '2–5 недель', c: 'до 28 суток' },
  scar: { m: 'с 2–3 месяцев', c: 'через 4 недели и пожизненно' },
};

/** Варианты локализации ИМ (методичка, табл. 7 + чек-лист, с. 10–11). */
export interface MILocalizationOption {
  id: string;
  label: string;
  leads: LeadName[];
  /** Как записано в источниках. */
  note: string;
}

export const MI_LOCALIZATION_OPTIONS: MILocalizationOption[] = [
  { id: 'anterior', label: 'Передний', leads: ['V2', 'V3', 'V4'], note: 'V2–V4' },
  { id: 'anteroseptal', label: 'Передне-перегородочный', leads: ['V1', 'V2', 'V3', 'V4'], note: 'V1–V4 (в чек-листе V1–V2)' },
  { id: 'apical', label: 'Передневерхушечный', leads: ['V3', 'V4'], note: 'V3–V4 (чек-лист)' },
  { id: 'anterolateral', label: 'Передне-боковой', leads: ['V4', 'V5', 'V6', 'I', 'aVL'], note: 'V4–V6, I, aVL (в чек-листе V5–V6)' },
  { id: 'lateral', label: 'Боковой', leads: ['I', 'aVL', 'V5', 'V6'], note: 'I, aVL, V5–V6 (в чек-листе I, aVL)' },
  { id: 'extensive', label: 'Распространённый передний', leads: ['I', 'aVL', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'], note: 'I, aVL, V1–V6 (чек-лист)' },
  { id: 'inferior', label: 'Нижний (задне-диафрагмальный)', leads: ['II', 'III', 'aVF'], note: 'II, III, aVF' },
];

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').replace(/[\s\-–—()]/g, '');

/**
 * Сопоставляет свободную строку локализации из пресета (`meta.mi.localization`) с вариантом ответа.
 * Сначала — по ключевым словам, затем — по совпадению набора отведений.
 */
export function classifyMILocalization(localization: string, leads: LeadName[] = []): MILocalizationOption | null {
  const s = norm(localization);
  const byId = (id: string) => MI_LOCALIZATION_OPTIONS.find((o) => o.id === id) ?? null;
  if (s.includes('распростран')) return byId('extensive');
  if (s.includes('перегород')) return byId('anteroseptal');
  if (s.includes('верхуш')) return byId('apical');
  if (s.includes('переднебоков')) return byId('anterolateral');
  if (s.includes('нижн') || s.includes('диафрагм')) return byId('inferior');
  if (s.includes('боков')) return byId('lateral');
  if (s.includes('передн')) return byId('anterior');
  if (!leads.length) return null;
  // Запасной вариант — наибольший коэффициент Жаккара по отведениям.
  let best: MILocalizationOption | null = null;
  let bestScore = 0;
  for (const o of MI_LOCALIZATION_OPTIONS) {
    const inter = o.leads.filter((l) => leads.includes(l)).length;
    const union = new Set([...o.leads, ...leads]).size;
    const score = union ? inter / union : 0;
    if (score > bestScore) {
      best = o;
      bestScore = score;
    }
  }
  return bestScore >= 0.4 ? best : null;
}

/** Реципрокные пары отведений (методичка, с. 110). */
export const RECIPROCAL_PAIRS = 'I ↔ III, aVL ↔ aVF, III ↔ грудные отведения';

// ───────────────────────── Сводка meta → строки ─────────────────────────

export const fmtHr = (hr: [number, number]) => {
  const [lo, hi] = hr;
  if (!lo && !hi) return '—';
  return hi - lo <= 6 ? `≈ ${Math.round((lo + hi) / 2)} в мин` : `${lo}–${hi} в мин`;
};

export const fmtLeads = (leads: LeadName[]) => leads.join(', ');

export interface MetaRow {
  key: string;
  label: string;
  value: string;
}

/** Свойства пресета в виде строк таблицы (для Атласа и итогов Тренажёра). */
export function metaRows(m: PresetMeta): MetaRow[] {
  const rows: MetaRow[] = [
    { key: 'source', label: 'Водитель ритма', value: RHYTHM_SOURCE_LABEL[m.rhythmSource] },
    { key: 'regular', label: 'Регулярность', value: m.regular ? 'Правильный ритм' : 'Неправильный ритм' },
    { key: 'hr', label: 'ЧСС (желудочки)', value: fmtHr(m.hr) },
  ];
  if (m.atrialRate) rows.push({ key: 'atrial', label: 'Частота предсердий', value: `≈ ${m.atrialRate} в мин` });
  rows.push(
    { key: 'axis', label: 'ЭОС', value: axisLabel(m.axis) + (m.axisDeg !== undefined ? `, α ≈ ${fmtDeg(m.axisDeg)}` : '') },
    { key: 'voltage', label: 'Вольтаж', value: VOLTAGE_LABEL[m.voltage] },
    { key: 'hypertrophy', label: 'Гипертрофии', value: m.hypertrophy.length ? m.hypertrophy.map((h) => HYPERTROPHY_LABEL[h]).join('; ') : 'Нет' },
    { key: 'blocks', label: 'Блокады', value: m.blocks.length ? m.blocks.map((b) => BLOCK_LABEL[b]).join('; ') : 'Нет' },
    { key: 'arrhythmias', label: 'Нарушения ритма', value: m.arrhythmias.length ? m.arrhythmias.map((a) => ARRHYTHMIA_LABEL[a]).join('; ') : 'Нет' },
  );
  if (m.ischemia) rows.push({ key: 'ischemia', label: 'Ишемия', value: `${ISCHEMIA_LABEL[m.ischemia.type]} — ${fmtLeads(m.ischemia.leads)}` });
  if (m.mi) {
    rows.push({
      key: 'mi',
      label: 'Инфаркт миокарда',
      value: `${MI_STAGE_LABEL[m.mi.stage]} стадия, ${m.mi.localization}; ${m.mi.qWave ? 'с зубцом Q' : 'без зубца Q'}`,
    });
    rows.push({ key: 'miLeads', label: 'Прямые признаки', value: fmtLeads(m.mi.leads) });
    if (m.mi.reciprocal?.length) rows.push({ key: 'miRecip', label: 'Реципрокные изменения', value: fmtLeads(m.mi.reciprocal) });
  }
  if (!m.ischemia && !m.mi) rows.push({ key: 'ischemia', label: 'Ишемия / ИМ', value: 'Нет' });
  return rows;
}
