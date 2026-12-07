/**
 * Единый источник норм. Основное значение — по методичке (кардио.pdf, гл. 4),
 * поле `checklist` — как в чек-листе @medstagram (показывается мелкой пометкой).
 * В уроках используйте компонент <Norm k="..."/> или NORMS[k], а не пишите числа вручную.
 */

export interface NormEntry {
  /** Название параметра. */
  label: string;
  /** Основное значение (методичка). */
  value: string;
  /** Значение в чек-листе, если отличается. */
  checklist?: string;
  /** Пояснение. */
  note?: string;
  /** Страница методички. */
  page?: number;
}

export const NORMS = {
  hr: { label: 'ЧСС', value: '60–90 в мин', checklist: '60–80 уд/мин', note: '< 60 — брадикардия, > 90 — тахикардия', page: 91 },
  brady: { label: 'Брадикардия', value: 'ЧСС < 60 в мин', page: 91 },
  tachy: { label: 'Тахикардия', value: 'ЧСС > 90 в мин', checklist: '> 80 уд/мин', page: 91 },
  rrRegular: { label: 'Регулярность ритма', value: 'разница между R-R ≤ 0,10 с', page: 90 },
  rrNormal: { label: 'Интервал R-R', value: '≈ 0,80 с при ЧСС ~70 в мин', page: 90 },
  pDur: { label: 'Длительность P', value: '≤ 0,10 с', checklist: '≤ 0,11 с', page: 88 },
  pAmp: { label: 'Амплитуда P', value: '≤ 2,5 мм', checklist: '< 2,5 мм (на стр. «Гипертрофии» — ≤ 2 мм)', page: 88 },
  pPolarity: { label: 'Полярность P', value: 'всегда (+) во II, (−) в aVR', page: 88 },
  pq: { label: 'Интервал PQ', value: '0,12–0,20 с', checklist: '0,12–0,21 с', note: 'от начала P до начала Q (или R)', page: 88 },
  qrs: { label: 'Комплекс QRS', value: '0,06–0,10 с', page: 88 },
  q: { label: 'Зубец Q', value: 'глубина ≤ 1/4 R, длительность ≤ 0,03 с', note: 'в V1–V3 Q быть не должно; в aVR возможен QS', page: 88 },
  r: { label: 'Зубец R', value: '5–15 мм', note: 'нарастает от V1 к V4, затем уменьшается к V6', page: 89 },
  s: { label: 'Зубец S', value: 'уменьшается от V1 к V4, в V5–V6 отсутствует', page: 89 },
  transition: { label: 'Переходная зона', value: 'R = S в V3', page: 89 },
  st: { label: 'Сегмент ST', value: 'на изолинии', note: 'в V1–V3 допустима элевация ≤ 2 мм, в V5–V6 депрессия ≤ 0,5 мм', page: 89 },
  tAmp: { label: 'Амплитуда T', value: 'до 5 мм в отведениях от конечностей, до 15 мм в грудных', checklist: '≤ 3/4 R; 0,16–0,24 с', note: 'T(+) кроме aVR; TV6 > TV1; форма туповершинная, асимметричная', page: 89 },
  qt: { label: 'Интервал QT (QRST)', value: 'до 0,40 с (зависит от ЧСС)', checklist: '< 0,44 с', note: 'электрическая систола желудочков', page: 89 },
  voltage: { label: 'Вольтаж', value: 'Rmax > 5 мм и RI + RII + RIII > 15 мм', page: 91 },
  axisNormal: { label: 'ЭОС в норме', value: 'α от 0° до +90°', note: '0…+30° горизонтальное, +30…+70° нормальное, +70…+90° вертикальное', page: 91 },
  axisLeft: { label: 'Отклонение ЭОС влево', value: 'α < 0° (резкое — < −30°)', checklist: 'RI > RII > RIII, SIII > RIII', page: 91 },
  axisRight: { label: 'Отклонение ЭОС вправо', value: 'α > +90° (резкое — > +120°)', checklist: 'RIII > RII > RI, SI > RI', page: 91 },
  speed25: { label: '25 мм/с', value: '1 мм = 0,04 с; ЧСС = 300 / число больших клеток R-R', page: 91, note: 'формула 300 / n — из чек-листа (с. 6)' },
  speed50: { label: '50 мм/с', value: '1 мм = 0,02 с; ЧСС = 600 / число больших клеток R-R', page: 91, note: 'формула 600 / n — из чек-листа (с. 6)' },
  // Патология
  av1: { label: 'АВ-блокада I ст.', value: 'PQ > 0,20 с постоянно, без выпадений QRS', checklist: 'PQ > 0,21 с', page: 101 },
  av3Rate: { label: 'Полная АВ-блокада', value: 'желудочки 30–60 в мин, предсердия 60–90; P-P < R-R', checklist: 'ЧСС 40–60 в мин', page: 101 },
  bbb: { label: 'Блокада ножки', value: 'QRS 0,10–0,12 с — неполная, > 0,12 с — полная', checklist: 'QRS ≥ 0,12 с', page: 102 },
  wpw: { label: 'WPW', value: 'PQ < 0,12 с + Δ-волна', page: 104 },
  psvtRate: { label: 'Пароксизмальная тахикардия', value: '110–220 в мин, регулярный ритм', checklist: '140–250 уд/мин', page: 98 },
  afRate: { label: 'Фибрилляция предсердий', value: 'предсердия > 360 в мин; желудочки: < 60 бради-, 60–90 нормо-, > 90 тахисистолическая форма', checklist: '350–700 в мин', page: 99 },
  aflRate: { label: 'Трепетание предсердий', value: '220–360 в мин, волны F', checklist: '200–400 в мин', page: 99 },
  junctionalRate: { label: 'Узловой ритм', value: '40–60 в мин', page: 96 },
  ventricularRate: { label: 'Желудочковый ритм', value: '≤ 40 в мин', page: 96 },
  atrialRate: { label: 'Предсердный ритм', value: 'до 60 в мин, PQ < 0,12 с', page: 95 },
  raa: { label: 'P-pulmonale', value: 'P > 2,5 мм во II, III, aVF; длительность не увеличена', page: 104 },
  laa: { label: 'P-mitrale', value: 'P > 0,10 с, двугорбый в I, II, aVL', checklist: 'P > 0,11 с', page: 105 },
  rvh: { label: 'ГПЖ', value: 'Rv1 > 7 мм; Rv1 + Sv6 > 10,5 мм', checklist: 'R V1/V2 + S V5/V6 ≥ 10,5 мм; R V1 ≥ 7 мм', page: 106 },
  lvh: { label: 'ГЛЖ', value: 'Rv5,6 > 25 мм; Rv5,6 + Sv1,2 > 35 мм', checklist: 'S V1/V2 + R V5/V6 ≥ 35 мм (Соколов–Лайон)', page: 106 },
  anginaSt: { label: 'Стенокардия', value: 'депрессия ST > 1 мм с динамикой в ближайшие часы', page: 107 },
  miStages: {
    label: 'Сроки стадий ИМ',
    value: 'острейшая — часы–сутки; острая — 1–2 нед.; подострая — 2–5 нед.; рубцовая — с 2–3 мес.',
    checklist: 'острая — до 7 сут; подострая — до 28 сут; рубцевание — через 4 нед. и пожизненно',
    page: 109,
  },
} satisfies Record<string, NormEntry>;

export type NormKey = keyof typeof NORMS;

/** Числовые пороги (для тренажёра и виджетов) — по методичке. */
export const LIMITS = {
  hrMin: 60,
  hrMax: 90,
  rrTolerance: 0.1,
  pDurMax: 0.1,
  pAmpMaxMm: 2.5,
  prMin: 0.12,
  prMax: 0.2,
  qrsMin: 0.06,
  qrsMax: 0.1,
  qDurMax: 0.03,
  qtMax: 0.4,
  voltageRmaxMm: 5,
  voltageSumMm: 15,
  bbbIncomplete: 0.1,
  bbbComplete: 0.12,
} as const;

/** Локализация ИМ — по методичке (табл. 7) и по чек-листу. */
export const MI_LOCALIZATION = {
  methodichka: [
    { name: 'Передний', leads: 'V2–V4' },
    { name: 'Передне-перегородочный', leads: 'V1–V4' },
    { name: 'Передне-боковой', leads: 'V4–V6, I, aVL' },
    { name: 'Нижний', leads: 'II, III, aVF' },
    { name: 'Боковой', leads: 'I, aVL, V5–V6' },
  ],
  checklist: [
    { name: 'Переднеперегородочный', leads: 'V1–V2' },
    { name: 'Передневерхушечный', leads: 'V3–V4' },
    { name: 'Переднебоковой', leads: 'V5–V6' },
    { name: 'Боковой', leads: 'I, aVL' },
    { name: 'Распространённый передний', leads: 'I, aVL, V1–V6' },
    { name: 'Заднедиафрагмальный (нижний)', leads: 'II, III, aVF' },
  ],
} as const;
