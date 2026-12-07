/**
 * Пресеты: нарушения ритма (модуль 3).
 * Источники: методичка Кировского ГМУ, с. 93–100; чек-лист, стр. 13–14.
 *
 * Помимо реестра `rhythmPresets` (атлас, тренажёр, тест presets.test.ts) файл экспортирует `rhythmVariants` —
 * учебные варианты для уроков (начало пароксизма, разные положения P при узловом ритме и т. п.).
 * Они не попадают в атлас и тренажёр.
 */
import type { BeatEvent, MorphParams, Preset, PresetMeta, RhythmBuilder, VKind } from '../model';
import {
  afib,
  aflutter,
  atrialRhythm,
  idioventricular,
  junctional,
  premature,
  sinus,
  svt,
  vfib,
  vflutter,
  vt,
} from '../rhythm';

// ───────────────────────── Вспомогательные построители (композиция движка, без его правки) ─────────────────────────

/**
 * Сдвинуть комплексы заданного типа во времени (с). Нужен для политопных экстрасистол: по методичке у них
 * не только разная форма, но и разные интервалы сцепления, а `premature` даёт один `coupling` на все очаги.
 * Сдвиг желудочкового комплекса не меняет время следующего синусового — пауза остаётся полной.
 */
function shiftKinds(builder: RhythmBuilder, shift: Partial<Record<VKind, number>>): RhythmBuilder {
  return (dur, rng) => {
    const res = builder(dur, rng);
    return {
      ...res,
      events: res.events.map((e) => {
        const dt = e.vKind ? shift[e.vKind] : undefined;
        return dt && e.qrsOn !== undefined ? { ...e, qrsOn: e.qrsOn + dt } : e;
      }),
    };
  };
}

/**
 * Синусовая брадикардия → внезапная пауза (остановка синусового узла) → замещающий комплекс из АВ-соединения
 * (узкий QRS без P) → синусовый ритм возобновляется. Пауза — от R последнего синусового до R замещающего.
 * (Встроенный `sinusWithPause({ escape: true })` ставит следующий синусовый комплекс через 0,25·pause после
 * замещающего — получается ложный «скачок» ЧСС; поэтому здесь свой построитель.)
 */
function sinusArrest(o: { rate: number; pr?: number; pauseAt: number; pause: number }): RhythmBuilder {
  const pr = o.pr ?? 0.16;
  const RR = 60 / o.rate;
  return () => {
    const events: BeatEvent[] = [];
    let p = -1.1 + 0.25;
    let paused = false;
    while (p < 12) {
      const q = p + pr;
      events.push({ pOn: p, qrsOn: q });
      if (!paused && q > o.pauseAt) {
        paused = true;
        const esc = q + o.pause;
        events.push({ qrsOn: esc, label: 'замещающий' });
        p = esc + RR - pr;
      } else {
        p += RR;
      }
    }
    return { events };
  };
}

/**
 * Пароксизм целиком: синусовый ритм → внезапное начало (первый эктопический комплекс преждевременный) →
 * тахикардия → внезапное окончание (короткая пауза) → снова синусовый ритм.
 */
function paroxysm(o: {
  kind: 'svt' | 'vt';
  sinusRate: number;
  rate: number;
  /** Начало и конец приступа, с. */
  from: number;
  to: number;
  pr?: number;
}): RhythmBuilder {
  const pr = o.pr ?? 0.16;
  const RR = 60 / o.sinusRate;
  const TT = 60 / o.rate;
  return () => {
    const events: BeatEvent[] = [];
    let p = -1.1 + 0.3;
    let lastQ = p - RR + pr;
    // синусовые до приступа
    while (p + pr < o.from) {
      events.push({ pOn: p, qrsOn: p + pr });
      lastQ = p + pr;
      p += RR;
    }
    // приступ: первый комплекс — преждевременный
    let q = lastQ + (o.kind === 'svt' ? 0.6 : 0.55) * RR;
    let first = true;
    while (q < o.to) {
      const label = first ? (o.kind === 'svt' ? 'начало пароксизма' : 'начало ЖТ') : undefined;
      events.push(o.kind === 'svt' ? { qrsOn: q, pOn: q + 0.11, pKind: 'retrograde', label } : { qrsOn: q, vKind: 'pvc', label });
      first = false;
      lastQ = q;
      q += TT;
    }
    // окончание: пауза чуть длиннее синусового R-R, затем синусовый ритм
    p = lastQ + RR * 1.25 - pr;
    events.push({ pOn: p, qrsOn: p + pr, label: 'конец пароксизма' });
    p += RR;
    while (p < 14) {
      events.push({ pOn: p, qrsOn: p + pr });
      p += RR;
    }
    return { events };
  };
}

// ───────────────────────── Общие части ─────────────────────────

const NORMAL_MORPH: MorphParams = { axis: 50 };
/**
 * Для эктопических предсердных зубцов: в движке ось эктопического P фиксирована (−50°), а амплитуда берётся из pAmp
 * синусового — при 0,14 мВ во II отведении он почти не виден. 0,2 мВ (2 мм) — ещё норма для синусового P.
 */
const ECTOPIC_P_MORPH: MorphParams = { axis: 50, pAmp: 0.2 };
/** Желудочковая экстрасистола из выносящего тракта ПЖ: широкий высокий R во II, III, aVF, QS в V1, дискордантный T. */
const PVC_RV: MorphParams = { conduction: 'ventricular', axis: 90, origin: 'RV' };
/** Желудочковая экстрасистола из ЛЖ: широкий глубокий S/QS во II, III, aVF, высокий R в V1. */
const PVC_LV: MorphParams = { conduction: 'ventricular', axis: -70, origin: 'LV' };

const meta = (m: Omit<PresetMeta, 'voltage' | 'hypertrophy' | 'blocks'>): PresetMeta => ({ voltage: 'normal', hypertrophy: [], blocks: [], ...m });

// ───────────────────────── Реестр ─────────────────────────

export const rhythmPresets: Preset[] = [
  // ── Нарушения автоматизма синусового узла
  {
    id: 'sinus-tachy',
    title: 'Синусовая тахикардия',
    group: 'rhythm',
    summary: 'Правильный синусовый ритм с ЧСС 115 в мин: P перед каждым QRS, R-R одинаковые, но короткие.',
    morph: NORMAL_MORPH,
    rhythm: sinus({ rate: 115, pr: 0.14 }),
    keyLeads: ['II'],
    meta: meta({
      rhythmSource: 'sinus',
      regular: true,
      hr: [113, 117],
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['sinusTachy'],
      conclusion: 'Ритм синусовый, правильный, ЧСС 115 в мин. Нормальное положение ЭОС. Синусовая тахикардия.',
      findings: [
        'II: зубец P положительный перед каждым QRS, одинаковой формы; в aVR P отрицательный — ритм синусовый',
        'R-R одинаковые ≈ 0,52 с → ЧСС = 60 / 0,52 ≈ 115 в мин (> 90)',
        'PQ 0,14 с, QRS 0,08 с — проведение не нарушено',
        'Укорочены R-R и QT; зубец P подходит близко к T предыдущего комплекса',
      ],
    }),
  },
  {
    id: 'sinus-brady',
    title: 'Синусовая брадикардия',
    group: 'rhythm',
    summary: 'Правильный синусовый ритм с ЧСС 48 в мин: все зубцы на месте, но R-R длинные.',
    morph: NORMAL_MORPH,
    rhythm: sinus({ rate: 48, pr: 0.17 }),
    keyLeads: ['II'],
    meta: meta({
      rhythmSource: 'sinus',
      regular: true,
      hr: [46, 50],
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['sinusBrady'],
      conclusion: 'Ритм синусовый, правильный, ЧСС 48 в мин. Нормальное положение ЭОС. Синусовая брадикардия.',
      findings: [
        'II: P положительный перед каждым QRS, PQ постоянный 0,17 с — ритм синусовый',
        'R-R одинаковые ≈ 1,25 с → ЧСС = 60 / 1,25 = 48 в мин (< 60)',
        'Между T и следующим P — длинная изолиния',
        'QRS не расширен, выпадений комплексов нет (в отличие от блокад)',
      ],
    }),
  },
  {
    id: 'sinus-arrhythmia',
    title: 'Синусовая (дыхательная) аритмия',
    group: 'rhythm',
    summary: 'Синусовый ритм, но R-R плавно укорачиваются на вдохе и удлиняются на выдохе — разница больше 0,10 с.',
    morph: NORMAL_MORPH,
    rhythm: sinus({ rate: 72, resp: 0.18 }),
    keyLeads: ['II'],
    meta: meta({
      rhythmSource: 'sinus',
      regular: false,
      hr: [61, 88],
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['sinusArrhythmia'],
      conclusion: 'Ритм синусовый, неправильный, ЧСС 61–88 в мин. Нормальное положение ЭОС. Синусовая (дыхательная) аритмия.',
      findings: [
        'II: P синусовый (положительный, одинаковой формы) перед каждым QRS, PQ постоянный',
        'R-R различаются больше чем на 0,10 с (≈ 0,69–0,98 с) — ритм неправильный',
        'R-R меняются плавно и периодично (цикл ≈ 4 с): на вдохе ЧСС растёт, на выдохе снижается',
        'ЧСС указывают диапазоном: по наименьшему и наибольшему R-R',
      ],
    }),
  },
  {
    id: 'sss',
    title: 'СССУ: брадикардия и пауза',
    group: 'rhythm',
    summary: 'Синусовая брадикардия, внезапная пауза (отказ синусового узла) и замещающий комплекс из АВ-соединения.',
    morph: NORMAL_MORPH,
    rhythm: sinusArrest({ rate: 46, pr: 0.17, pauseAt: 3.2, pause: 3.0 }),
    keyLeads: ['II'],
    duration: 10,
    meta: meta({
      rhythmSource: 'sinus',
      regular: false,
      hr: [20, 46],
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['sinusBrady', 'SSS'],
      conclusion:
        'Ритм синусовый, неправильный: синусовая брадикардия с ЧСС 46 в мин, пауза 3,0 с, завершающаяся замещающим комплексом из АВ-соединения. Нормальное положение ЭОС. Картина, характерная для синдрома слабости синусового узла.',
      findings: [
        'II: синусовые P перед QRS, R-R ≈ 1,30 с — синусовая брадикардия (46 в мин)',
        'Внезапная пауза ≈ 3,0 с: нет ни P, ни QRS; пауза не кратна P-P (это не СА-блокада 2:1)',
        'Паузу заканчивает узкий QRS без P — замещающий (выскальзывающий) комплекс из АВ-соединения',
        'Затем синусовый ритм возобновляется с той же низкой частотой',
      ],
    }),
  },

  // ── Медленные эктопические (замещающие) ритмы
  {
    id: 'atrial-rhythm',
    title: 'Предсердный ритм',
    group: 'rhythm',
    summary: 'Водитель ритма в нижних отделах предсердий: P отрицательный во II, III, aVF, PQ < 0,12 с, ЧСС 56 в мин.',
    morph: ECTOPIC_P_MORPH,
    rhythm: atrialRhythm({ rate: 56, pr: 0.1 }),
    keyLeads: ['aVF', 'III', 'II'],
    meta: meta({
      rhythmSource: 'atrial',
      regular: true,
      hr: [54, 58],
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['atrialRhythm'],
      conclusion: 'Предсердный (эктопический) ритм, правильный, ЧСС 56 в мин. Нормальное положение ЭОС.',
      findings: [
        'aVF, III (и слабее во II): зубец P отрицательный — водитель ритма в нижних отделах предсердий; в I P положительный',
        'PQ укорочен — 0,10 с (< 0,12 с): очаг ближе к АВ-узлу',
        'QRS не изменён (0,08 с): желудочки возбуждаются обычным путём',
        'ЧСС 56 в мин — до 60, как у замещающего ритма',
      ],
    }),
  },
  {
    id: 'junctional-rhythm',
    title: 'Узловой (АВ) ритм',
    group: 'rhythm',
    summary: 'Водитель ритма в АВ-соединении: ретроградный отрицательный P прямо перед узким QRS, ЧСС 50 в мин.',
    morph: ECTOPIC_P_MORPH,
    rhythm: junctional({ rate: 50, pPosition: 'before' }),
    keyLeads: ['II', 'III', 'aVF'],
    meta: meta({
      rhythmSource: 'junctional',
      regular: true,
      hr: [48, 52],
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['junctionalRhythm'],
      conclusion: 'Ритм из АВ-соединения (узловой), правильный, ЧСС 50 в мин. Нормальное положение ЭОС.',
      findings: [
        'II, III, aVF: зубец P отрицательный (ретроградный) и стоит вплотную к QRS; в aVR — положительный',
        'Отрицательный P перед QRS — водитель ритма в верхней части АВ-узла',
        'QRS узкий, не изменён',
        'ЧСС 50 в мин — в диапазоне узлового ритма 40–60',
      ],
    }),
  },
  {
    id: 'idioventricular',
    title: 'Идиовентрикулярный ритм',
    group: 'rhythm',
    summary: 'Водитель ритма в желудочках: P нет, QRS широкие и деформированные, ЧСС 36 в мин.',
    morph: NORMAL_MORPH,
    ectopic: { escapeV: { conduction: 'ventricular', axis: 60, origin: 'RV', qrsScale: 0.85 } },
    rhythm: idioventricular({ rate: 36 }),
    keyLeads: ['II', 'V1'],
    meta: meta({
      rhythmSource: 'ventricular',
      regular: true,
      hr: [34, 38],
      axis: 'indeterminate',
      arrhythmias: ['idioventricular'],
      conclusion: 'Идиовентрикулярный (желудочковый) ритм, правильный, ЧСС 36 в мин. Зубцы P отсутствуют, комплексы QRS расширены (0,15 с) и деформированы.',
      findings: [
        'Во всех отведениях нет зубцов P',
        'II: широкий (≈ 0,15 с) деформированный R, ST и T направлены в противоположную сторону (дискордантно)',
        'V1: широкий отрицательный QS с положительным T',
        'R-R одинаковые ≈ 1,67 с → ЧСС 36 в мин (≤ 40)',
      ],
    }),
  },

  // ── Экстрасистолы
  {
    id: 'pac',
    title: 'Наджелудочковая (предсердная) экстрасистола',
    group: 'rhythm',
    summary: 'Преждевременный PQRST с изменённым P и узким QRS; пауза после неё неполная.',
    morph: ECTOPIC_P_MORPH,
    rhythm: premature({ rate: 72, pattern: 'NNNNA', coupling: 0.68 }),
    keyLeads: ['aVF', 'II'],
    meta: meta({
      rhythmSource: 'sinus',
      regular: false,
      hr: [70, 106],
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['PAC'],
      conclusion: 'Ритм синусовый, ЧСС 72 в мин. Нормальное положение ЭОС. Наджелудочковая (предсердная) экстрасистолия.',
      findings: [
        'aVF, II: преждевременный комплекс PQRST — перед ним есть свой P, но он изменён: отрицательный в aVF, во II почти плоский',
        'QRS экстрасистолы узкий (0,08 с) и похож на синусовый',
        'Неполная компенсаторная пауза: R-R до + R-R после экстрасистолы < 2 R-R',
        'Пауза после экстрасистолы чуть длиннее обычного R-R',
      ],
    }),
  },
  {
    id: 'pjc',
    title: 'Узловая экстрасистола',
    group: 'rhythm',
    summary: 'Преждевременный узкий QRS с ретроградным (отрицательным) P рядом с ним; пауза неполная.',
    morph: ECTOPIC_P_MORPH,
    rhythm: premature({ rate: 72, pattern: 'NNNNJ', coupling: 0.65 }),
    keyLeads: ['II', 'aVF'],
    meta: meta({
      rhythmSource: 'sinus',
      regular: false,
      hr: [70, 111],
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['PJC'],
      conclusion: 'Ритм синусовый, ЧСС 72 в мин. Нормальное положение ЭОС. Узловая (АВ) экстрасистолия.',
      findings: [
        'II, aVF: преждевременный узкий QRS, похожий на синусовый',
        'Зубец P экстрасистолы отрицательный и стоит вплотную к QRS (PQ < 0,12 с)',
        'Неполная компенсаторная пауза — сумма R-R до и после меньше 2 R-R',
      ],
    }),
  },
  {
    id: 'pvc',
    title: 'Желудочковая экстрасистола',
    group: 'rhythm',
    summary: 'Преждевременный широкий деформированный QRS без P, дискордантный T и полная компенсаторная пауза.',
    morph: NORMAL_MORPH,
    ectopic: { pvc: PVC_RV },
    rhythm: premature({ rate: 72, pattern: 'NNNNV', coupling: 0.6 }),
    keyLeads: ['II', 'V1'],
    meta: meta({
      rhythmSource: 'sinus',
      regular: false,
      hr: [53, 112],
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['PVC'],
      conclusion: 'Ритм синусовый, ЧСС 72 в мин. Нормальное положение ЭОС. Желудочковая экстрасистолия (единичная, монотопная).',
      findings: [
        'II: преждевременный QRS шире 0,10 с (≈ 0,15 с), деформирован; зубца P перед ним нет',
        'ST и T экстрасистолы направлены противоположно главному зубцу QRS (дискордантность)',
        'V1: экстрасистола в виде широкого QS — очаг в правом желудочке',
        'Полная компенсаторная пауза: R-R до + R-R после = 2 R-R',
      ],
    }),
  },
  {
    id: 'pvc-couplet',
    title: 'Парная желудочковая экстрасистолия',
    group: 'rhythm',
    summary: 'Две желудочковые экстрасистолы подряд, затем полная компенсаторная пауза.',
    morph: NORMAL_MORPH,
    ectopic: { pvc: PVC_RV },
    rhythm: premature({ rate: 72, pattern: 'NNNNNVV', coupling: 0.6, offset: 2 }),
    keyLeads: ['II'],
    meta: meta({
      rhythmSource: 'sinus',
      regular: false,
      hr: [41, 120],
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['PVC', 'couplet'],
      conclusion: 'Ритм синусовый, ЧСС 72 в мин. Нормальное положение ЭОС. Желудочковая экстрасистолия, парная.',
      findings: [
        'II: два широких деформированных QRS без P идут подряд — парная экстрасистола',
        'Обе экстрасистолы одинаковой формы — из одного очага',
        'После пары — пауза: следующий синусовый комплекс приходит «по расписанию»',
      ],
    }),
  },
  {
    id: 'bigeminy',
    title: 'Желудочковая бигеминия',
    group: 'rhythm',
    summary: 'Аллоритмия: каждый второй комплекс — желудочковая экстрасистола.',
    morph: NORMAL_MORPH,
    ectopic: { pvc: PVC_RV },
    rhythm: premature({ rate: 75, pattern: 'NV', coupling: 0.6 }),
    keyLeads: ['II', 'V1'],
    meta: meta({
      rhythmSource: 'sinus',
      regular: false,
      hr: [55, 116],
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['PVC', 'bigeminy'],
      conclusion: 'Ритм синусовый, ЧСС 75 в мин. Нормальное положение ЭОС. Частая желудочковая экстрасистолия по типу бигеминии.',
      findings: [
        'II: синусовый комплекс и широкая желудочковая экстрасистола правильно чередуются — каждый второй',
        'Перед экстрасистолами нет P, T дискордантный',
        'R-R чередуются: короткий (сцепление) — длинный (компенсаторная пауза)',
        'Сцепление + пауза = 2 синусовых R-R — пауза полная',
      ],
    }),
  },
  {
    id: 'trigeminy',
    title: 'Желудочковая тригеминия',
    group: 'rhythm',
    summary: 'Аллоритмия: каждый третий комплекс — желудочковая экстрасистола.',
    morph: NORMAL_MORPH,
    ectopic: { pvc: PVC_RV },
    rhythm: premature({ rate: 75, pattern: 'NNV', coupling: 0.6 }),
    keyLeads: ['II'],
    meta: meta({
      rhythmSource: 'sinus',
      regular: false,
      hr: [55, 116],
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['PVC', 'trigeminy'],
      conclusion: 'Ритм синусовый, ЧСС 75 в мин. Нормальное положение ЭОС. Частая желудочковая экстрасистолия по типу тригеминии.',
      findings: [
        'II: два синусовых комплекса, затем желудочковая экстрасистола — и так по кругу (каждый третий)',
        'Экстрасистолы одинаковой формы, широкие, без P',
        'После каждой — полная компенсаторная пауза',
      ],
    }),
  },
  {
    id: 'polytopic-pvc',
    title: 'Политопные желудочковые экстрасистолы',
    group: 'rhythm',
    summary: 'Экстрасистолы из двух очагов: разная форма QRS и разный интервал сцепления.',
    morph: NORMAL_MORPH,
    ectopic: { pvc: PVC_RV, pvc2: PVC_LV },
    rhythm: shiftKinds(premature({ rate: 72, pattern: 'NNNVNNNW', coupling: 0.62, offset: 1 }), { pvc2: -0.1 }),
    keyLeads: ['II', 'V1'],
    meta: meta({
      rhythmSource: 'sinus',
      regular: false,
      hr: [49, 132],
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['PVC', 'polytopic'],
      conclusion: 'Ритм синусовый, ЧСС 72 в мин. Нормальное положение ЭОС. Политопная желудочковая экстрасистолия.',
      findings: [
        'II: две разные по форме желудочковые экстрасистолы — одна с высоким широким R, другая с глубоким широким S',
        'V1: у одной экстрасистолы QRS отрицательный (очаг в ПЖ), у другой положительный (очаг в ЛЖ)',
        'Интервалы сцепления разные (≈ 0,55 и 0,45 с) — признак разных очагов',
        'После каждой — полная компенсаторная пауза',
      ],
    }),
  },

  // ── Пароксизмальные тахикардии
  {
    id: 'psvt',
    title: 'Пароксизмальная наджелудочковая тахикардия',
    group: 'rhythm',
    summary: 'Регулярная тахикардия 180 в мин с узкими QRS; ретроградный P прячется в сегменте ST.',
    morph: NORMAL_MORPH,
    rhythm: svt({ rate: 180 }),
    keyLeads: ['II'],
    meta: meta({
      rhythmSource: 'svt',
      regular: true,
      hr: [178, 182],
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['PSVT'],
      conclusion: 'Пароксизмальная наджелудочковая тахикардия, ЧСС 180 в мин, ритм правильный. QRS не расширены. Нормальное положение ЭОС.',
      findings: [
        'II: частые (180 в мин) одинаковые R-R — ритм правильный',
        'QRS узкие (0,08 с), как синусовые — источник выше желудочков',
        'Отдельного синусового P перед QRS не видно: ретроградный P сливается с ST-T',
        'Начинается и заканчивается внезапно (на мониторе видно начало приступа)',
      ],
    }),
  },
  {
    id: 'vt',
    title: 'Желудочковая тахикардия',
    group: 'rhythm',
    summary: '«Желудочковые экстрасистолы подряд»: регулярные широкие деформированные QRS 160 в мин без P.',
    morph: NORMAL_MORPH,
    ectopic: { pvc: { conduction: 'ventricular', axis: 100, origin: 'LV' } },
    rhythm: vt({ rate: 160 }),
    keyLeads: ['II', 'V1'],
    meta: meta({
      rhythmSource: 'vt',
      regular: true,
      hr: [158, 162],
      axis: 'indeterminate',
      arrhythmias: ['VT'],
      conclusion: 'Пароксизмальная желудочковая тахикардия, ЧСС 160 в мин, ритм правильный. Комплексы QRS расширены и деформированы, зубцы P не определяются.',
      findings: [
        'II: широкие (≈ 0,15 с) деформированные QRS идут подряд с частотой 160 в мин',
        'ST-T дискордантны QRS: за высоким широким R — отрицательный T; изолинии между комплексами почти нет',
        'Зубцов P перед QRS нет',
        'V1: широкий положительный QRS — очаг в левом желудочке',
      ],
    }),
  },

  // ── Фибрилляция и трепетание предсердий
  {
    id: 'afib',
    title: 'Фибрилляция предсердий, нормосистолия',
    group: 'rhythm',
    summary: 'Нет P, вместо них — мелкие беспорядочные волны f; R-R все разные; средняя ЧСС в пределах 60–90.',
    morph: NORMAL_MORPH,
    rhythm: afib({ ventRate: 75, spread: 0.22, fAmp: 0.1 }),
    keyLeads: ['II', 'V1'],
    meta: meta({
      rhythmSource: 'af',
      regular: false,
      hr: [62, 95],
      atrialRate: 420,
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['AF'],
      conclusion: 'Фибрилляция предсердий, нормосистолическая форма, ЧСС 62–95 в мин. Нормальное положение ЭОС.',
      findings: [
        'II, V1: зубцов P нет, изолиния «дрожит» — беспорядочные волны f разной формы и амплитуды',
        'R-R все разные — желудочковый ритм неправильный',
        'QRS узкие, не изменены',
        'ЧСС по наименьшему и наибольшему R-R: 62–95 в мин, в среднем ≈ 75 — нормосистолия',
      ],
    }),
  },
  {
    id: 'afib-tachy',
    title: 'Фибрилляция предсердий, тахисистолия',
    group: 'rhythm',
    summary: 'Фибрилляция предсердий с частым неправильным желудочковым ритмом (в среднем > 90 в мин).',
    morph: NORMAL_MORPH,
    rhythm: afib({ ventRate: 125, spread: 0.25, fAmp: 0.09 }),
    keyLeads: ['II', 'V1'],
    meta: meta({
      rhythmSource: 'af',
      regular: false,
      hr: [100, 160],
      atrialRate: 420,
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['AF'],
      conclusion: 'Фибрилляция предсердий, тахисистолическая форма, ЧСС 100–160 в мин. Нормальное положение ЭОС.',
      findings: [
        'Зубцов P нет, волны f лучше видны в V1 и II',
        'R-R короткие и все разные — «беспорядочная тахикардия»',
        'QRS узкие',
        'Средняя ЧСС ≈ 125 в мин (> 90) — тахисистолическая форма',
      ],
    }),
  },
  {
    id: 'afib-brady',
    title: 'Фибрилляция предсердий, брадисистолия',
    group: 'rhythm',
    summary: 'Фибрилляция предсердий с редким неправильным желудочковым ритмом (в среднем < 60 в мин).',
    morph: NORMAL_MORPH,
    rhythm: afib({ ventRate: 50, spread: 0.2, fAmp: 0.1 }),
    keyLeads: ['II', 'V1'],
    meta: meta({
      rhythmSource: 'af',
      regular: false,
      hr: [42, 61],
      atrialRate: 420,
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['AF'],
      conclusion: 'Фибрилляция предсердий, брадисистолическая форма, ЧСС 42–61 в мин. Нормальное положение ЭОС.',
      findings: [
        'Зубцов P нет, между QRS — волны f',
        'R-R длинные и разные',
        'Средняя ЧСС ≈ 50 в мин (< 60) — брадисистолическая форма',
      ],
    }),
  },
  {
    id: 'aflutter-2-1',
    title: 'Трепетание предсердий 2:1',
    group: 'rhythm',
    summary: 'Пилообразные волны F 300 в мин; к желудочкам проходит каждая вторая — ЧСС 150 в мин.',
    morph: NORMAL_MORPH,
    rhythm: aflutter({ atrialRate: 300, ratio: 2, amp: 0.25 }),
    keyLeads: ['II', 'III', 'aVF'],
    meta: meta({
      rhythmSource: 'aflutter',
      regular: true,
      hr: [148, 152],
      atrialRate: 300,
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['AFL'],
      conclusion: 'Трепетание предсердий с проведением 2:1, частота волн F 300 в мин, ЧСС 150 в мин. Ритм желудочков правильный. Нормальное положение ЭОС.',
      findings: [
        'II, III, aVF: зубцов P нет, вместо них — одинаковые пилообразные волны F',
        'Расстояния между F одинаковые (0,20 с) — 300 в мин',
        'Перед каждым QRS две волны F (одна прячется в QRS и T) — проведение 2:1',
        'R-R одинаковые, ЧСС 150 в мин; QRS узкие',
      ],
    }),
  },
  {
    id: 'aflutter-4-1',
    title: 'Трепетание предсердий 4:1',
    group: 'rhythm',
    summary: 'Чёткая «пила» волн F 300 в мин; проходит каждая четвёртая — ЧСС 75 в мин.',
    morph: NORMAL_MORPH,
    rhythm: aflutter({ atrialRate: 300, ratio: 4, amp: 0.25 }),
    keyLeads: ['II', 'III', 'aVF'],
    meta: meta({
      rhythmSource: 'aflutter',
      regular: true,
      hr: [73, 77],
      atrialRate: 300,
      axis: 'normal',
      axisDeg: 50,
      arrhythmias: ['AFL'],
      conclusion: 'Трепетание предсердий с проведением 4:1, частота волн F 300 в мин, ЧСС 75 в мин. Ритм желудочков правильный. Нормальное положение ЭОС.',
      findings: [
        'II, III, aVF: изолинии нет — «пила» из одинаковых волн F',
        'Интервал F-F 0,20 с → 300 волн в мин, предсердный ритм правильный',
        'Перед каждым QRS — четыре волны F (4:1)',
        'R-R одинаковые, QRS не изменены',
      ],
    }),
  },

  // ── Фибрилляция и трепетание желудочков
  {
    id: 'vfib',
    title: 'Фибрилляция желудочков',
    group: 'rhythm',
    summary: 'Хаотичные волны разной формы и амплитуды; QRS, ST и T не различимы. Остановка кровообращения.',
    morph: NORMAL_MORPH,
    rhythm: vfib({ rate: 300, amp: 0.7 }),
    keyLeads: ['II'],
    meta: meta({
      rhythmSource: 'vf',
      regular: false,
      hr: [200, 300],
      axis: 'indeterminate',
      arrhythmias: ['VF'],
      conclusion: 'Фибрилляция желудочков: беспорядочные волны разной формы и амплитуды с частотой около 300 в мин; комплексы QRS, сегмент ST и зубец T не определяются.',
      findings: [
        'Нет ни одного узнаваемого комплекса QRS, нет P и T',
        'Волны нерегулярные, разной формы и амплитуды',
        'Частота волн 200–300 в мин',
        'Изолинии нет',
      ],
    }),
  },
  {
    id: 'vflutter',
    title: 'Трепетание желудочков',
    group: 'rhythm',
    summary: 'Регулярная «синусоида» 250 в мин без изолинии: зубцы не различимы.',
    morph: NORMAL_MORPH,
    rhythm: vflutter({ rate: 250, amp: 0.9 }),
    keyLeads: ['II'],
    meta: meta({
      rhythmSource: 'vflutter',
      regular: true,
      hr: [250, 250],
      axis: 'indeterminate',
      arrhythmias: ['VFL'],
      conclusion: 'Трепетание желудочков: частые регулярные волны в виде синусоиды, 250 в мин, без изолинии; отдельные зубцы не различимы.',
      findings: [
        'Одинаковые крупные волны, похожие на синусоиду',
        'Частота 250 в мин (200–300), ритм регулярный',
        'Нет изолинии, нельзя выделить QRS, ST и T',
      ],
    }),
  },
];

// ───────────────────────── Учебные варианты для уроков (не входят в реестр) ─────────────────────────

const byId = (id: string) => rhythmPresets.find((p) => p.id === id)!;
const variant = (id: string, over: Partial<Preset> & { id: string; title: string }): Preset => ({ ...byId(id), ...over });

export const rhythmVariants = {
  /** Нормальный синусовый ритм 75 в мин (точка отсчёта для сравнений). */
  sinus75: variant('sinus-tachy', {
    id: 'v-sinus-75',
    title: 'Синусовый ритм, 75 в мин',
    rhythm: sinus({ rate: 75 }),
    meta: { ...byId('sinus-tachy').meta, hr: [75, 75], arrhythmias: [], conclusion: 'Ритм синусовый, правильный, ЧСС 75 в мин.' },
  }),
  /** Узловой ритм: P внутри QRS (средняя часть узла). */
  junctionalWithin: variant('junctional-rhythm', {
    id: 'v-junctional-within',
    title: 'Узловой ритм: P скрыт в QRS',
    rhythm: junctional({ rate: 50, pPosition: 'within' }),
    meta: {
      ...byId('junctional-rhythm').meta,
      conclusion: 'Ритм из АВ-соединения (узловой), правильный, ЧСС 50 в мин: зубец P не виден — скрыт в QRS (водитель в средней части узла).',
    },
  }),
  /** Узловой ритм: P после QRS (нижняя часть узла). */
  junctionalAfter: variant('junctional-rhythm', {
    id: 'v-junctional-after',
    title: 'Узловой ритм: P после QRS',
    rhythm: junctional({ rate: 50, pPosition: 'after' }),
    meta: {
      ...byId('junctional-rhythm').meta,
      conclusion: 'Ритм из АВ-соединения (узловой), правильный, ЧСС 50 в мин: отрицательный P после QRS (водитель в нижней части узла).',
    },
  }),
  /** Пароксизм НЖТ: внезапное начало и внезапный конец. */
  psvtEpisode: variant('psvt', {
    id: 'v-psvt-episode',
    title: 'Пароксизм НЖТ: начало и конец',
    rhythm: paroxysm({ kind: 'svt', sinusRate: 75, rate: 180, from: 2.2, to: 6.4 }),
    meta: {
      ...byId('psvt').meta,
      rhythmSource: 'sinus',
      regular: false,
      hr: [60, 180],
      conclusion: 'Синусовый ритм 75 в мин, внезапно сменяющийся пароксизмом наджелудочковой тахикардии 180 в мин, который так же внезапно обрывается.',
    },
  }),
  /** Пароксизм ЖТ: внезапное начало. */
  vtEpisode: variant('vt', {
    id: 'v-vt-episode',
    title: 'Пароксизм ЖТ: начало и конец',
    rhythm: paroxysm({ kind: 'vt', sinusRate: 75, rate: 160, from: 2.2, to: 6.4 }),
    meta: {
      ...byId('vt').meta,
      rhythmSource: 'sinus',
      regular: false,
      hr: [62, 160],
      conclusion: 'Синусовый ритм 75 в мин, внезапно сменяющийся пароксизмом желудочковой тахикардии 160 в мин.',
    },
  }),
  /** Групповая желудочковая экстрасистолия (3 подряд). */
  pvcSalvo: variant('pvc-couplet', {
    id: 'v-pvc-salvo',
    title: 'Групповая желудочковая экстрасистолия',
    rhythm: premature({ rate: 72, pattern: 'NNNNNVVV', coupling: 0.6, offset: 2 }),
    meta: {
      ...byId('pvc-couplet').meta,
      hr: [33, 120],
      conclusion: 'Ритм синусовый, ЧСС 72 в мин. Групповая желудочковая экстрасистолия (3 экстрасистолы подряд).',
    },
  }),
} satisfies Record<string, Preset>;
