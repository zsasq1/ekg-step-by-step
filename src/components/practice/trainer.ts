/**
 * Логика тренажёра расшифровки: 7 шагов, варианты ответа и проверка по `preset.meta`.
 * Чистые функции — не зависят от конкретных пресетов, работают с любым набором PRESETS.
 */
import type { AxisClass, BlockKey, LeadName, MIStage, PresetMeta, RhythmSource } from '../../ecg/model';
import { LIMITS } from '../../content/norms';
import {
  AXIS_NEIGHBOURS,
  AXIS_ORDER,
  AXIS_RANGE,
  BLOCK_GROUPS,
  BLOCK_LABEL,
  HYPERTROPHY_LABEL,
  HYPERTROPHY_ORDER,
  ISCHEMIA_LABEL,
  MI_LOCALIZATION_OPTIONS,
  MI_STAGE_LABEL,
  MI_STAGE_ORDER,
  MI_STAGE_SIGNS,
  RHYTHM_SOURCE_LABEL,
  RHYTHM_SOURCE_ORDER,
  RHYTHM_SOURCE_SIGNS,
  axisLabel,
  classifyMILocalization,
  fmtDeg,
  fmtHr,
  fmtLeads,
  type HypertrophyKey,
} from '../../content/labels';
import type { OptionItem } from './OptionGroup';

export type StepId = 'source' | 'regular' | 'hr' | 'axis' | 'hypertrophy' | 'blocks' | 'ischemia';

export interface StepDef {
  id: StepId;
  /** Короткое название шага. */
  title: string;
  question: string;
  /** Где смотреть (показывается после проверки). */
  where: string;
  /** Отведения, на которые смотрим на этом шаге (подсветка «смотрим сюда», не раскрывает ответ). */
  focus: LeadName[];
  multi?: boolean;
}

/** 7 шагов — по плану расшифровки (методичка, с. 90; чек-лист, с. 5). */
export const STEPS: StepDef[] = [
  {
    id: 'source',
    title: 'Водитель ритма',
    question: 'Откуда исходит ритм?',
    where: 'Ищите зубец P во II отведении и на ритмограмме: есть ли он перед каждым QRS, (+) ли он во II и (−) в aVR, одинаковой ли формы. Нет P — смотрите на волны f/F и ширину QRS.',
    focus: ['II', 'aVR', 'V1'],
  },
  {
    id: 'regular',
    title: 'Регулярность',
    question: 'Ритм правильный (регулярный)?',
    where: 'Сравните интервалы R-R на длинной полосе ритма: разница больше 0,10 с — ритм неправильный (методичка, с. 90).',
    focus: ['II'],
  },
  {
    id: 'hr',
    title: 'ЧСС',
    question: 'Какова частота сокращений желудочков?',
    where: 'ЧСС = 60 / R-R (с). При 25 мм/с — 300 / число больших клеток между R-R (1 мм = 0,04 с). При неправильном ритме — диапазон по наибольшему и наименьшему R-R.',
    focus: ['II'],
  },
  {
    id: 'axis',
    title: 'ЭОС',
    question: 'Как расположена электрическая ось сердца?',
    where: 'Сравните R (за вычетом S) в I, II, III: RII > RI > RIII — нормальное положение; RI > RII > RIII — горизонтальное, если в aVF R ≥ S, и отклонение влево, если в aVF S > R (в чек-листе: SIII > RIII); RIII > RII > RI и SI > RI — вправо; R aVL максимальный — влево.',
    focus: ['I', 'II', 'III', 'aVL', 'aVF'],
  },
  {
    id: 'hypertrophy',
    title: 'Гипертрофии',
    question: 'Есть ли признаки гипертрофии (дилатации) отделов сердца?',
    where: 'Предсердия — зубец P во II, III, aVF (высокий, острый — ПП) и в I, II, aVL (широкий, двугорбый — ЛП). Желудочки — R и S в V1–V2 и V5–V6.',
    focus: ['II', 'V1', 'V2', 'V5', 'V6'],
    multi: true,
  },
  {
    id: 'blocks',
    title: 'Блокады',
    question: 'Есть ли нарушения проводимости?',
    where: 'PQ во II — АВ-блокады и предвозбуждение (PQ < 0,12 с); выпадения PQRST — СА-блокада; ширина и форма QRS в V1–V2 (правая ножка) и V5–V6 (левая ножка).',
    focus: ['II', 'V1', 'V2', 'V5', 'V6'],
    multi: true,
  },
  {
    id: 'ischemia',
    title: 'Ишемия и ИМ',
    question: 'Есть ли ишемия или инфаркт миокарда?',
    where: 'Патологический Q, смещение ST и форма T — во всех 12 отведениях. По группе отведений с прямыми изменениями — локализация; в противоположных — реципрокная депрессия ST.',
    focus: [],
  },
];

// ───────────────────────── Ответы ─────────────────────────

export type HrCat = 'brady' | 'norm' | 'tachy';
export type IschemiaKind = 'none' | 'ischemia' | 'mi';

export interface Answers {
  source: string[];
  regular: string[];
  /** Введённое число (строка из поля). */
  hrValue: string;
  /** Или выбранный диапазон. */
  hrCat: HrCat | null;
  axis: string[];
  hypertrophy: string[];
  blocks: string[];
  ischKind: string[];
  miStage: string[];
  miLoc: string[];
}

export const emptyAnswers = (): Answers => ({
  source: [],
  regular: [],
  hrValue: '',
  hrCat: null,
  axis: [],
  hypertrophy: [],
  blocks: [],
  ischKind: [],
  miStage: [],
  miLoc: [],
});

export interface StepResult {
  ok: boolean;
  /** Ответ засчитан, но требует уточнения (соседний класс ЭОС). */
  near?: boolean;
  your: string;
  correct: string;
  /** Пояснение к правильному ответу. */
  note?: string;
  /** Разбор по частям (для шага «Ишемия и ИМ»). */
  parts?: Array<{ label: string; ok: boolean; your: string; correct: string }>;
}

// ───────────────────────── Варианты ─────────────────────────

export const NONE = 'none';

export const SOURCE_OPTIONS: OptionItem[] = RHYTHM_SOURCE_ORDER.map((v) => ({ value: v, label: RHYTHM_SOURCE_LABEL[v] }));

export const REGULAR_OPTIONS: OptionItem[] = [
  { value: 'yes', label: 'Да, правильный', hint: 'R-R различаются не больше чем на 0,10 с' },
  { value: 'no', label: 'Нет, неправильный', hint: 'разница R-R больше 0,10 с' },
];

export const HR_CATS: Array<{ value: HrCat; label: string; hint: string }> = [
  { value: 'brady', label: `< ${LIMITS.hrMin}`, hint: 'брадикардия' },
  { value: 'norm', label: `${LIMITS.hrMin}–${LIMITS.hrMax}`, hint: 'норма' },
  { value: 'tachy', label: `> ${LIMITS.hrMax}`, hint: 'тахикардия' },
];

export const AXIS_OPTIONS: OptionItem[] = AXIS_ORDER.map((a) => ({
  value: a,
  label: axisLabel(a),
  hint: AXIS_RANGE[a],
  group: a === 'horizontal' || a === 'normal' || a === 'vertical' ? 'Варианты нормы' : a === 'indeterminate' ? 'Другое' : 'Отклонения',
}));

export const HYPERTROPHY_OPTIONS: OptionItem[] = [
  ...HYPERTROPHY_ORDER.map((h) => ({ value: h, label: HYPERTROPHY_LABEL[h] })),
  { value: NONE, label: 'Нет гипертрофий' },
];

export const BLOCK_OPTIONS: OptionItem[] = [
  ...BLOCK_GROUPS.flatMap((g) => g.keys.map((k) => ({ value: k, label: BLOCK_LABEL[k], group: g.title }))),
  { value: NONE, label: 'Нет нарушений проводимости', group: 'Нет' },
];

export const ISCH_KIND_OPTIONS: OptionItem[] = [
  { value: 'none', label: 'Нет ишемии и инфаркта' },
  { value: 'ischemia', label: 'Ишемия (без инфаркта)' },
  { value: 'mi', label: 'Инфаркт миокарда' },
];

export const MI_STAGE_OPTIONS: OptionItem[] = MI_STAGE_ORDER.map((st) => ({ value: st, label: MI_STAGE_LABEL[st] }));

export const MI_LOC_OPTIONS: OptionItem[] = MI_LOCALIZATION_OPTIONS.map((o) => ({ value: o.id, label: o.label, hint: o.note }));

// ───────────────────────── Правильные ответы ─────────────────────────

export const hrTolerance = (hr: [number, number]) => Math.max(5, Math.round(((hr[0] + hr[1]) / 2) * 0.1));

export function hrCatsFor(hr: [number, number]): HrCat[] {
  const [lo, hi] = hr;
  const out: HrCat[] = [];
  if (lo < LIMITS.hrMin) out.push('brady');
  if (hi >= LIMITS.hrMin && lo <= LIMITS.hrMax) out.push('norm');
  if (hi > LIMITS.hrMax) out.push('tachy');
  return out;
}

export const ischKindOf = (m: PresetMeta): IschemiaKind => (m.mi ? 'mi' : m.ischemia ? 'ischemia' : 'none');

/** Вариант локализации для пресета; если строка не распознана — null (тогда засчитывается любой выбор с пометкой). */
export const miLocOf = (m: PresetMeta) => (m.mi ? classifyMILocalization(m.mi.localization, m.mi.leads) : null);

/** Значения, которые подсвечиваются как правильные в OptionGroup. */
export function correctValues(step: StepId | 'miStage' | 'miLoc', m: PresetMeta): string[] {
  switch (step) {
    case 'source':
      return [m.rhythmSource];
    case 'regular':
      return [m.regular ? 'yes' : 'no'];
    case 'hr':
      return hrCatsFor(m.hr);
    case 'axis':
      return [m.axis];
    case 'hypertrophy':
      return m.hypertrophy.length ? [...m.hypertrophy] : [NONE];
    case 'blocks':
      return m.blocks.length ? [...m.blocks] : [NONE];
    case 'ischemia':
      return [ischKindOf(m)];
    case 'miStage':
      return m.mi ? [m.mi.stage] : [];
    case 'miLoc': {
      const o = miLocOf(m);
      return o ? [o.id] : [];
    }
  }
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
const labelOf = (opts: OptionItem[], v: string) => String(opts.find((o) => o.value === v)?.label ?? v);
const listOf = (opts: OptionItem[], vs: string[]) => (vs.length ? vs.map((v) => labelOf(opts, v)).join('; ') : '—');

/** Готов ли ответ к проверке. */
export function isAnswered(step: StepId, a: Answers): boolean {
  switch (step) {
    case 'hr':
      return a.hrCat !== null || (a.hrValue.trim() !== '' && Number.isFinite(Number(a.hrValue.replace(',', '.'))) && Number(a.hrValue.replace(',', '.')) > 0);
    case 'ischemia':
      return a.ischKind.length > 0 && (a.ischKind[0] !== 'mi' || (a.miStage.length > 0 && a.miLoc.length > 0));
    default:
      return (a[step] as string[]).length > 0;
  }
}

/** Проверка шага. */
export function evaluate(step: StepId, m: PresetMeta, a: Answers): StepResult {
  switch (step) {
    case 'source': {
      const ok = a.source[0] === m.rhythmSource;
      return {
        ok,
        your: listOf(SOURCE_OPTIONS, a.source),
        correct: RHYTHM_SOURCE_LABEL[m.rhythmSource as RhythmSource],
        note: RHYTHM_SOURCE_SIGNS[m.rhythmSource],
      };
    }
    case 'regular': {
      const ok = (a.regular[0] === 'yes') === m.regular;
      return { ok, your: listOf(REGULAR_OPTIONS, a.regular), correct: m.regular ? 'Ритм правильный' : 'Ритм неправильный' };
    }
    case 'hr': {
      const [lo, hi] = m.hr;
      const correct = fmtHr(m.hr);
      const catLabel = (c: HrCat) => {
        const x = HR_CATS.find((h) => h.value === c)!;
        return `${x.label} в мин (${x.hint})`;
      };
      if (a.hrCat) {
        const ok = hrCatsFor(m.hr).includes(a.hrCat);
        return { ok, your: catLabel(a.hrCat), correct, note: `Норма по методичке — ${LIMITS.hrMin}–${LIMITS.hrMax} в мин (в чек-листе 60–80).` };
      }
      const v = Number(a.hrValue.replace(',', '.'));
      const tol = hrTolerance(m.hr);
      const ok = v >= lo - tol && v <= hi + tol;
      return {
        ok,
        your: `${Math.round(v)} в мин`,
        correct,
        note: `Засчитывается ответ в пределах ±${tol} в мин. ${hi - lo > 6 ? 'Ритм неправильный — ЧСС указывают диапазоном.' : ''}`.trim(),
      };
    }
    case 'axis': {
      const pick = a.axis[0] as AxisClass | undefined;
      const exact = pick === m.axis;
      const near = !exact && pick !== undefined && AXIS_NEIGHBOURS[pick] === m.axis;
      const deg = m.axisDeg !== undefined ? ` (α ≈ ${fmtDeg(m.axisDeg)})` : '';
      return {
        ok: exact || near,
        near,
        your: pick ? axisLabel(pick) : '—',
        correct: axisLabel(m.axis) + deg,
        note: near ? `Направление верное; точнее — ${axisLabel(m.axis).toLowerCase()}: ${AXIS_RANGE[m.axis]}.` : `${axisLabel(m.axis)}: ${AXIS_RANGE[m.axis]}.`,
      };
    }
    case 'hypertrophy': {
      const want = correctValues('hypertrophy', m);
      return {
        ok: same(a.hypertrophy, want),
        your: listOf(HYPERTROPHY_OPTIONS, a.hypertrophy),
        correct: m.hypertrophy.length ? m.hypertrophy.map((h: HypertrophyKey) => HYPERTROPHY_LABEL[h]).join('; ') : 'Нет гипертрофий',
      };
    }
    case 'blocks': {
      const want = correctValues('blocks', m);
      return {
        ok: same(a.blocks, want) || (m.acceptBlocks ?? []).some((alt) => same(a.blocks, alt)),
        your: listOf(BLOCK_OPTIONS, a.blocks),
        correct:
          (m.blocks.length ? m.blocks.map((b: BlockKey) => BLOCK_LABEL[b]).join('; ') : 'Нет нарушений проводимости') +
          (m.acceptBlocks?.length ? ` (засчитывается и: ${m.acceptBlocks.map((alt) => alt.map((b) => BLOCK_LABEL[b]).join('; ')).join(' / ')})` : ''),
      };
    }
    case 'ischemia': {
      const truth = ischKindOf(m);
      const kindOk = a.ischKind[0] === truth;
      const parts: NonNullable<StepResult['parts']> = [
        { label: 'Вывод', ok: kindOk, your: listOf(ISCH_KIND_OPTIONS, a.ischKind), correct: labelOf(ISCH_KIND_OPTIONS, truth) },
      ];
      let ok = kindOk;
      let correct = labelOf(ISCH_KIND_OPTIONS, truth);
      let note: string | undefined;
      if (m.ischemia && !m.mi) {
        correct = `${ISCHEMIA_LABEL[m.ischemia.type]} — ${fmtLeads(m.ischemia.leads)}`;
      }
      if (m.mi) {
        const stageOk = a.miStage[0] === m.mi.stage;
        const loc = miLocOf(m);
        const locOk = loc ? a.miLoc[0] === loc.id : a.miLoc.length > 0;
        if (a.ischKind[0] === 'mi') {
          parts.push({ label: 'Стадия', ok: stageOk, your: listOf(MI_STAGE_OPTIONS, a.miStage), correct: MI_STAGE_LABEL[m.mi.stage as MIStage] });
          parts.push({ label: 'Локализация', ok: locOk, your: listOf(MI_LOC_OPTIONS, a.miLoc), correct: loc ? loc.label : m.mi.localization });
          ok = kindOk && stageOk && locOk;
        }
        correct = `ИМ: ${MI_STAGE_LABEL[m.mi.stage].toLowerCase()} стадия, ${m.mi.localization}${m.mi.qWave ? '' : ' (без зубца Q)'}`;
        note = `${MI_STAGE_SIGNS[m.mi.stage]}. Прямые изменения: ${fmtLeads(m.mi.leads)}${m.mi.reciprocal?.length ? `; реципрокные: ${fmtLeads(m.mi.reciprocal)}` : ''}.`;
      }
      return { ok, your: parts.map((p) => p.your).join(' · '), correct, note, parts };
    }
  }
}
