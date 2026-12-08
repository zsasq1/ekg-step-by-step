/**
 * Разбор шага тренажёра «на этой ЭКГ»: 2–4 коротких пункта с числами, измеренными на самой записи,
 * и пометки прямо на плёнке (номер пункта ↔ номер пометки) и на 12 отведениях.
 *
 * Вывод в каждом пункте берётся из ответа (preset.meta), а числа — из записи,
 * поэтому объяснение никогда не спорит с правильным ответом (это проверяют тесты).
 */
import { generate, type LeadName, type Preset, type Recording, type TimedBeat } from '../../ecg';
import { fmtNum } from '../../ecg/measure';
import { LIMITS } from '../../content/norms';
import { AXIS_RANGE, axisLabel, fmtLeads } from '../../content/labels';
import { hrCatsFor, type StepId } from './trainer';

export type ExplainMark =
  /** Стрелка с номером к точке на кривой (t — с, mv — мВ). */
  | { kind: 'point'; n: number; t: number; mv: number; label?: string }
  /** Скобка с номером и подписью между моментами a и b (с). */
  | { kind: 'span'; n: number; a: number; b: number; label: string };

export type CellTone = 'direct' | 'reciprocal' | 'focus';
export interface ExplainCell {
  n: number;
  lead: LeadName;
  tag: string;
  tone: CellTone;
}
export interface Explanation {
  /** Отведение полосы ритма, на котором нарисованы пометки. */
  lead: LeadName;
  /** Пункты разбора — нумерация совпадает с пометками. */
  items: string[];
  marks: ExplainMark[];
  cells: ExplainCell[];
}

const DUR = 10;
const recCache = new WeakMap<Preset, Recording>();
/** Та же запись, что рисует полоса ритма тренажёра (EcgStrip: start 0 + 10 с + 1 с). */
export function recordingOf(p: Preset): Recording {
  let r = recCache.get(p);
  if (!r) {
    r = generate(p, { duration: DUR + 1 });
    recCache.set(p, r);
  }
  return r;
}

// ───────────────────────── Измерения ─────────────────────────

const r2 = (x: number) => Math.round(x * 100) / 100;
/** «0,16 с» */
export const sec = (x: number) => `${fmtNum(r2(x), 2)} с`;
/** мВ → «2,5» (мм, шаг 0,5 мм — как считают по клеткам) */
const mmNum = (mv: number) => Math.round(Math.abs(mv) * 10 * 2) / 2;
const mmStr = (mv: number) => {
  const v = mmNum(mv);
  return fmtNum(v, Number.isInteger(v) ? 0 : 1);
};
/** Число больших клеток (до десятых) для R-R при 25 мм/с. */
const cellsNum = (s: number) => Math.round(((s * 25) / 5) * 10) / 10;
/** «4,2 большой клетки» · «4 большие клетки» · «6 больших клеток» */
const cellsText = (s: number) => {
  const n = cellsNum(s);
  if (!Number.isInteger(n)) return `${fmtNum(n, 1)} большой клетки`;
  const d = n % 10;
  const dd = n % 100;
  return `${n} ${d === 1 && dd !== 11 ? 'большая клетка' : d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? 'большие клетки' : 'больших клеток'}`;
};
const cellsShort = (s: number) => fmtNum(cellsNum(s), 1).replace(',0', '');

interface Peak {
  t: number;
  v: number;
}
function peakAt(rec: Recording, lead: LeadName, a: number, b: number, sign: 1 | -1 | 0 = 0): Peak {
  let best: Peak = { t: a, v: sign === 0 ? 0 : sign === 1 ? -Infinity : Infinity };
  for (let t = a; t <= b + 1e-9; t += 0.002) {
    const v = rec.sample(lead, t);
    if (sign === 1 ? v > best.v : sign === -1 ? v < best.v : Math.abs(v) > Math.abs(best.v)) best = { t, v };
  }
  return best;
}

const isNormal = (b: TimedBeat) => (b.vKind ?? 'normal') === 'normal';
const inWin = (t: number | undefined, a = 0.25, z = DUR - 0.15) => t !== undefined && t >= a && t <= z;

function analyse(p: Preset) {
  const rec = recordingOf(p);
  const beats = rec.beats.filter((b) => (b.marks.qrsOn ?? b.marks.pOn ?? Infinity) < DUR);
  const qrs = beats.filter((b) => b.marks.qrsOn !== undefined && b.marks.qrsOff !== undefined && b.marks.rPeak !== undefined && inWin(b.marks.qrsOn) && b.marks.qrsOff! < DUR);
  const normal = qrs.filter(isNormal);
  const main = normal.find((b) => b.marks.tOff !== undefined && b.marks.tOff < DUR) ?? normal[0] ?? qrs[0];
  const rPeaks = beats.map((b) => b.marks.rPeak).filter((t): t is number => t !== undefined && t >= 0 && t <= DUR);
  const rr = rPeaks.slice(1).map((t, i) => ({ a: rPeaks[i], b: t, d: t - rPeaks[i] }));
  return { rec, beats, qrs, normal, main, rPeaks, rr };
}

/** Чистая амплитуда QRS: R (+) и S (−), мВ. */
function qrsRS(rec: Recording, lead: LeadName, b: TimedBeat) {
  const R = peakAt(rec, lead, b.marks.qrsOn!, b.marks.qrsOff!, 1);
  const S = peakAt(rec, lead, b.marks.qrsOn!, b.marks.qrsOff!, -1);
  return { R: { t: R.t, v: Math.max(0, R.v) }, S: { t: S.t, v: Math.min(0, S.v) }, net: Math.max(0, R.v) + Math.min(0, S.v) };
}
/** Смещение ST в точке J + 60 мс (не дальше вершины T), мВ. */
function stPoint(rec: Recording, lead: LeadName, b: TimedBeat): Peak {
  const m = b.marks;
  const t = Math.min(m.qrsOff! + 0.06, (m.tPeak ?? m.qrsOff! + 0.1) - 0.02);
  return { t, v: rec.sample(lead, t) };
}

// ───────────────────────── Сборка ─────────────────────────

class Builder {
  items: string[] = [];
  marks: ExplainMark[] = [];
  cells: ExplainCell[] = [];
  constructor(public lead: LeadName) {}
  add(text: string, o: { points?: Array<{ t: number; mv: number; label?: string }>; spans?: Array<{ a: number; b: number; label: string }>; cells?: Array<{ lead: LeadName; tag: string; tone?: CellTone }> } = {}) {
    const n = this.items.length + 1;
    this.items.push(text);
    for (const p of o.points ?? []) this.marks.push({ kind: 'point', n, ...p });
    for (const s of o.spans ?? []) this.marks.push({ kind: 'span', n, ...s });
    for (const c of o.cells ?? []) this.cells.push({ n, tone: 'focus', ...c });
    return this;
  }
  done(): Explanation {
    return { lead: this.lead, items: this.items, marks: this.marks, cells: this.cells };
  }
}

const hrWord = (hr: [number, number]) => {
  const c = hrCatsFor(hr);
  const w = { brady: 'брадикардия', norm: 'норма', tachy: 'тахикардия' } as const;
  return c.map((x) => w[x]).join(' / ');
};
const hrText = (hr: [number, number]) => (hr[1] - hr[0] <= 6 ? `${Math.round((hr[0] + hr[1]) / 2)}` : `${hr[0]}–${hr[1]}`);

// ───────────────────────── Шаги ─────────────────────────

export function explainStep(step: StepId, p: Preset): Explanation {
  switch (step) {
    case 'source':
      return explainSource(p);
    case 'regular':
      return explainRegular(p);
    case 'hr':
      return explainHr(p);
    case 'axis':
      return explainAxis(p);
    case 'hypertrophy':
      return explainHypertrophy(p);
    case 'blocks':
      return explainBlocks(p);
    case 'ischemia':
      return explainIschemia(p);
  }
}

function pPeaks(rec: Recording, lead: LeadName, bs: TimedBeat[], n = 3) {
  return bs
    .filter((b) => b.marks.pOn !== undefined && b.marks.pOff !== undefined && inWin(b.marks.pOn))
    .slice(0, n)
    .map((b) => peakAt(rec, lead, b.marks.pOn!, b.marks.pOff!));
}
/** Точка на изолинии между двумя соседними R — там видны волны f / F. */
function diastole(rec: Recording, lead: LeadName, rr: Array<{ a: number; b: number }>) {
  const x = rr.find((r) => r.a > 0.3) ?? rr[0];
  const t = x ? x.a + (x.b - x.a) * 0.62 : 1.2;
  return { t, mv: rec.sample(lead, t) };
}

function explainSource(p: Preset): Explanation {
  const m = p.meta;
  const { rec, qrs, normal, main, rr } = analyse(p);
  const b = new Builder('II');
  const qrsW = main ? main.marks.qrsOff! - main.marks.qrsOn! : 0;
  const qrsSpan = main ? [{ a: main.marks.qrsOn!, b: main.marks.qrsOff!, label: `QRS ${sec(qrsW)}` }] : [];
  const rrMed = rr.length ? rr.map((x) => x.d).sort((a, z) => a - z)[Math.floor(rr.length / 2)] : 0;
  const rrSpan = rr.length ? [{ a: rr[Math.min(1, rr.length - 1)].a, b: rr[Math.min(1, rr.length - 1)].b, label: `R-R ${sec(rr[Math.min(1, rr.length - 1)].d)}` }] : [];

  if (m.blocks.includes('AV3')) {
    const ps = pPeaks(rec, 'II', rec.beats, 5);
    b.add(`Зубцы P идут ровно, ~${m.atrialRate ?? 80} в мин, но не связаны с QRS`, { points: ps.map((x) => ({ t: x.t, mv: x.v, label: 'P' })) });
    b.add(`QRS узкие (${sec(qrsW)}) и редкие — ${hrText(m.hr)} в мин`, { spans: qrsSpan });
    b.add('→ желудочки ведёт АВ-соединение (замещающий узловой ритм)');
    return b.done();
  }
  switch (m.rhythmSource) {
    case 'sinus': {
      const ps = pPeaks(rec, 'II', normal);
      const extra = qrs.filter((x) => !isNormal(x) || (x.pKind && x.pKind !== 'sinus'));
      b.add(extra.length ? 'Перед обычными QRS есть зубец P, все P одинаковые' : 'Перед каждым QRS есть зубец P, все P одинаковые', {
        points: ps.map((x) => ({ t: x.t, mv: x.v, label: 'P' })),
      });
      b.add('Во II P смотрит вверх ↑, в aVR — вниз ↓', {
        cells: [
          { lead: 'II', tag: 'P ↑' },
          { lead: 'aVR', tag: 'P ↓' },
        ],
      });
      if (extra.length) {
        const e = extra[0];
        b.add(`Внеочередной комплекс — это экстрасистола, основной ритм всё равно синусовый`, { points: [{ t: e.marks.rPeak!, mv: rec.sample('II', e.marks.rPeak!), label: 'экстрасистола' }] });
      } else b.add('→ синусовый ритм');
      return b.done();
    }
    case 'atrial': {
      const ps = pPeaks(rec, 'II', normal);
      const pq = main?.marks.pOn !== undefined ? main.marks.qrsOn! - main.marks.pOn : 0;
      const neg = (ps[0]?.v ?? 0) < 0;
      b.add(`P перед QRS есть, но во II он ${neg ? 'отрицательный ↓' : 'изменённый'} — не синусовый`, { points: ps.map((x) => ({ t: x.t, mv: x.v, label: neg ? 'P ↓' : 'P' })), cells: [{ lead: 'II', tag: neg ? 'P ↓' : 'P' }] });
      if (main?.marks.pOn !== undefined) b.add(`PQ = ${sec(pq)}, ЧСС ${hrText(m.hr)} в мин`, { spans: [{ a: main.marks.pOn, b: main.marks.qrsOn!, label: `PQ ${sec(pq)}` }] });
      b.add('→ предсердный (эктопический) ритм');
      return b.done();
    }
    case 'junctional': {
      const x = main;
      const pOn = x?.marks.pOn;
      const where = pOn === undefined ? 'P не видно — он спрятан в QRS' : pOn > x!.marks.qrsOn! ? 'P отрицательный и стоит после QRS' : 'P отрицательный и стоит вплотную к QRS';
      const pts = x && pOn !== undefined ? pPeaks(rec, 'II', [x], 1).map((q) => ({ t: q.t, mv: q.v, label: 'P ↓' })) : [];
      b.add(`Во II ${where}`, { points: pts });
      b.add(`QRS узкий (${sec(qrsW)}), ЧСС ${hrText(m.hr)} в мин (норма для узла 40–60)`, { spans: qrsSpan });
      b.add('→ ритм из АВ-соединения');
      return b.done();
    }
    case 'ventricular': {
      b.add('Зубцов P нет');
      b.add(`QRS широкий (${sec(qrsW)}) и деформированный`, { spans: qrsSpan });
      b.add(`ЧСС ${hrText(m.hr)} в мин — очень редкий (≤ 40)`, { spans: rrSpan });
      b.add('→ желудочковый (идиовентрикулярный) ритм');
      return b.done();
    }
    case 'af': {
      const d = diastole(rec, 'V1', rr);
      b.lead = 'V1';
      const mn = rr.reduce((a, x) => (x.d < a.d ? x : a), rr[0]);
      const mx = rr.reduce((a, x) => (x.d > a.d ? x : a), rr[0]);
      b.add('Зубцов P нет — изолиния «дрожит»: это волны f', { points: [{ t: d.t, mv: d.mv, label: 'волны f' }], cells: [{ lead: 'V1', tag: 'f' }] });
      b.add(`Все R-R разные: от ${sec(mn.d)} до ${sec(mx.d)}`, {
        spans: [
          { a: mn.a, b: mn.b, label: sec(mn.d) },
          { a: mx.a, b: mx.b, label: sec(mx.d) },
        ],
      });
      b.add('→ фибрилляция предсердий');
      return b.done();
    }
    case 'aflutter': {
      const d = diastole(rec, 'II', rr);
      const k = Math.max(2, Math.round((m.atrialRate ?? 300) / ((m.hr[0] + m.hr[1]) / 2)));
      b.add('Вместо P — ровная «пила» из волн F', { points: [{ t: d.t, mv: d.mv, label: 'волны F' }], cells: ['II', 'III', 'aVF'].map((l) => ({ lead: l as LeadName, tag: 'F' })) });
      b.add(`На каждый QRS приходится ${k} волны F (${k}:1)`, { spans: rrSpan });
      b.add('→ трепетание предсердий');
      return b.done();
    }
    case 'svt': {
      b.add(`QRS узкие (${sec(qrsW)})`, { spans: qrsSpan });
      b.add(`Ритм частый и ровный: R-R ${sec(rrMed)} → ${hrText(m.hr)} в мин`, { spans: rrSpan });
      b.add('P не видны — прячутся в T → наджелудочковая пароксизмальная тахикардия');
      return b.done();
    }
    case 'vt': {
      b.add(`QRS широкие (${sec(qrsW)}) и деформированные`, { spans: qrsSpan });
      b.add(`Частые и ровные: ${hrText(m.hr)} в мин`, { spans: rrSpan });
      b.add('Зубцов P перед QRS нет → желудочковая тахикардия');
      return b.done();
    }
    case 'vf': {
      b.add('Нет ни P, ни QRS — только хаотичные волны разной высоты', { points: [{ t: 1.5, mv: rec.sample('II', 1.5), label: 'хаос' }] });
      b.add('Изолинии нет → фибрилляция желудочков');
      return b.done();
    }
    case 'vflutter': {
      b.add(`Ровная «синусоида» ~${hrText(m.hr)} в мин`, { points: [{ t: 1.5, mv: rec.sample('II', 1.5), label: 'волны' }] });
      b.add('QRS, ST и T не различить, изолинии нет → трепетание желудочков');
      return b.done();
    }
  }
}

function explainRegular(p: Preset): Explanation {
  const m = p.meta;
  const { rec, qrs, rr } = analyse(p);
  const b = new Builder('II');
  if (rr.length < 2) {
    b.add('Комплексов QRS не выделить — интервалы R-R не измерить');
    b.add(`→ ${m.regular ? 'волны идут ровно — ритм правильный' : 'ритм неправильный (хаотичный)'}`);
    return b.done();
  }
  const mn = rr.reduce((a, x) => (x.d < a.d ? x : a), rr[0]);
  const mx = rr.reduce((a, x) => (x.d > a.d ? x : a), rr[0]);
  const diff = mx.d - mn.d;
  const same = Math.abs(mn.a - mx.a) < 1e-6;
  b.add(same || diff < 0.02 ? `Все R-R одинаковые: ${sec(mx.d)}` : `Самый короткий R-R — ${sec(mn.d)}, самый длинный — ${sec(mx.d)}`, {
    spans: same || diff < 0.02 ? [{ a: rr[0].a, b: rr[0].b, label: sec(rr[0].d) }, ...(rr[1] ? [{ a: rr[1].a, b: rr[1].b, label: sec(rr[1].d) }] : [])] : [
      { a: mn.a, b: mn.b, label: sec(mn.d) },
      { a: mx.a, b: mx.b, label: sec(mx.d) },
    ],
  });
  b.add(`Разница ${sec(diff)} — ${diff > LIMITS.rrTolerance ? 'больше' : 'не больше'} 0,10 с → ритм ${m.regular ? 'правильный' : 'неправильный'}`);
  const extra = qrs.find((x) => !isNormal(x) || (x.pKind && x.pKind !== 'sinus'));
  if (!m.regular && extra) b.add('Ритм сбивает внеочередной комплекс (экстрасистола)', { points: [{ t: extra.marks.rPeak!, mv: rec.sample('II', extra.marks.rPeak!), label: 'раньше срока' }] });
  return b.done();
}

function explainHr(p: Preset): Explanation {
  const m = p.meta;
  const { rr } = analyse(p);
  const b = new Builder('II');
  if (rr.length < 2) {
    b.add(`QRS не различить — частоту считают по волнам: ~${hrText(m.hr)} в мин`);
    b.add(`→ ${hrWord(m.hr)}`);
    return b.done();
  }
  if (m.regular) {
    const x = rr.find((r) => r.a > 0.3) ?? rr[0];
    b.add(`Между соседними R — ${cellsText(x.d)} (R-R = ${sec(x.d)})`, { spans: [{ a: x.a, b: x.b, label: `R-R ${sec(x.d)}` }] });
    b.add(`ЧСС = 300 / ${cellsShort(x.d)} ≈ ${Math.round(300 / cellsNum(x.d))} в мин → ${hrWord(m.hr)}`);
    return b.done();
  }
  const mn = rr.reduce((a, x) => (x.d < a.d ? x : a), rr[0]);
  const mx = rr.reduce((a, x) => (x.d > a.d ? x : a), rr[0]);
  b.add(`Самый короткий R-R ${sec(mn.d)} → 60 / ${fmtNum(r2(mn.d), 2)} ≈ ${Math.round(60 / mn.d)} в мин`, { spans: [{ a: mn.a, b: mn.b, label: sec(mn.d) }] });
  b.add(`Самый длинный R-R ${sec(mx.d)} → 60 / ${fmtNum(r2(mx.d), 2)} ≈ ${Math.round(60 / mx.d)} в мин`, { spans: [{ a: mx.a, b: mx.b, label: sec(mx.d) }] });
  b.add(`Ритм неправильный — ЧСС пишут диапазоном: ${hrText(m.hr)} в мин → ${hrWord(m.hr)}`);
  return b.done();
}

function explainAxis(p: Preset): Explanation {
  const m = p.meta;
  const { rec, main } = analyse(p);
  const b = new Builder('II');
  if (!main || m.axis === 'indeterminate') {
    b.add('QRS деформированы (или их нет) — ось по ним не определяют');
    b.add('→ ЭОС не определяется');
    return b.done();
  }
  const net = (l: LeadName) => qrsRS(rec, l, main);
  const v = { I: net('I'), II: net('II'), III: net('III'), aVF: net('aVF'), aVL: net('aVL') };
  const sg = (x: number) => `${x >= 0 ? '+' : '−'}${mmStr(x)}`;
  b.add(`R − S: I ${sg(v.I.net)}, II ${sg(v.II.net)}, III ${sg(v.III.net)} мм`, {
    cells: (['I', 'II', 'III'] as const).map((l) => ({ lead: l, tag: `${sg(v[l].net)} мм` })),
  });
  const order = (['I', 'II', 'III'] as const).slice().sort((a, z) => v[z].net - v[a].net);
  const ord = `R${order[0]} > R${order[1]} > R${order[2]}`;
  // Ведущее отведение для полосы — где ось видно лучше всего
  const show: LeadName = m.axis === 'left' || m.axis === 'sharpLeft' ? 'III' : m.axis === 'right' || m.axis === 'sharpRight' ? 'I' : order[0];
  b.lead = show;
  const rs = qrsRS(rec, show, main);
  const pts = [
    ...(rs.R.v > 0.05 ? [{ t: rs.R.t, mv: rs.R.v, label: `R ${mmStr(rs.R.v)} мм` }] : []),
    ...(rs.S.v < -0.05 ? [{ t: rs.S.t, mv: rs.S.v, label: `S ${mmStr(rs.S.v)} мм` }] : []),
  ];
  switch (m.axis) {
    case 'normal':
      b.add(`Больше всего во II: ${ord}`, { points: pts });
      break;
    case 'horizontal':
      b.add(`${ord}, а в aVF R ≥ S`, { points: pts, cells: [{ lead: 'aVF', tag: `${sg(v.aVF.net)} мм` }] });
      break;
    case 'vertical':
      b.add(`Больше всего во II и III, в I — меньше всего: ${ord}`, { points: pts });
      break;
    case 'left':
    case 'sharpLeft':
      b.add(`${ord}, в III и aVF S глубже R`, { points: pts, cells: [{ lead: 'aVF', tag: `${sg(v.aVF.net)} мм` }] });
      break;
    case 'right':
    case 'sharpRight':
      b.add(`${ord}, в I S глубже R`, { points: pts });
      break;
  }
  b.add(`→ ${axisLabel(m.axis).toLowerCase()} (${AXIS_RANGE[m.axis]})`);
  return b.done();
}

function explainHypertrophy(p: Preset): Explanation {
  const m = p.meta;
  const { rec, main } = analyse(p);
  const b = new Builder('II');
  if (!main) {
    b.add('Комплексы не различить — признаки гипертрофии не оценить');
    return b.done();
  }
  const pII = main.marks.pOn !== undefined ? peakAt(rec, 'II', main.marks.pOn, main.marks.pOff!) : null;
  const pW = main.marks.pOn !== undefined ? main.marks.pOff! - main.marks.pOn : 0;
  const rs = (l: LeadName) => qrsRS(rec, l, main);
  const R5 = Math.max(rs('V5').R.v, rs('V6').R.v);
  const S1 = Math.max(-rs('V1').S.v, -rs('V2').S.v);
  const r5Lead: LeadName = rs('V5').R.v >= rs('V6').R.v ? 'V5' : 'V6';
  const s1Lead: LeadName = -rs('V1').S.v >= -rs('V2').S.v ? 'V1' : 'V2';
  const sum = mmNum(R5) + mmNum(S1);
  const has = (k: 'RA' | 'LA' | 'RV' | 'LV') => m.hypertrophy.includes(k);
  const wideRhythm = m.rhythmSource === 'ventricular' || m.rhythmSource === 'vt';

  if (has('RA') && pII) b.add(`P во II высокий и острый: ${mmStr(pII.v)} мм (норма ≤ 2,5)`, { points: [{ t: pII.t, mv: pII.v, label: `P ${mmStr(pII.v)} мм` }], cells: (['II', 'III', 'aVF'] as const).map((l) => ({ lead: l, tag: 'P высокий', tone: 'direct' as const })) });
  if (has('LA') && main.marks.pOn !== undefined)
    b.add(`P широкий: ${sec(pW)} (норма ≤ 0,10 с), с двумя горбами`, { spans: [{ a: main.marks.pOn, b: main.marks.pOff!, label: `P ${sec(pW)}` }], cells: (['I', 'II', 'aVL'] as const).map((l) => ({ lead: l, tag: 'P широкий', tone: 'direct' as const })) });
  if (has('RV')) {
    const R1 = rs('V1').R;
    const S6 = -rs('V6').S.v;
    b.lead = 'V1';
    b.add(`В V1 R высокий: ${mmStr(R1.v)} мм (норма < 7), R больше S`, { points: [{ t: R1.t, mv: R1.v, label: `R ${mmStr(R1.v)} мм` }], cells: [{ lead: 'V1', tag: `R ${mmStr(R1.v)} мм`, tone: 'direct' }] });
    b.add(`R V1 + S V6 = ${mmStr(R1.v)} + ${mmStr(S6)} = ${fmtNum(mmNum(R1.v) + mmNum(S6), 1).replace(',0', '')} мм (> 10,5)`, { cells: [{ lead: 'V6', tag: `S ${mmStr(S6)} мм`, tone: 'direct' }] });
  }
  if (has('LV')) {
    const R = rs(r5Lead).R;
    b.lead = r5Lead;
    b.add(`R в ${r5Lead} высокий: ${mmStr(R5)} мм${mmNum(R5) > 25 ? ' (> 25)' : ''}`, { points: [{ t: R.t, mv: R.v, label: `R ${mmStr(R5)} мм` }], cells: [{ lead: r5Lead, tag: `R ${mmStr(R5)} мм`, tone: 'direct' }] });
    b.add(`S ${s1Lead} + R ${r5Lead} = ${mmStr(S1)} + ${mmStr(R5)} = ${fmtNum(sum, 1).replace(',0', '')} мм (> 35)`, { cells: [{ lead: s1Lead, tag: `S ${mmStr(S1)} мм`, tone: 'direct' }] });
  }
  if (!m.hypertrophy.length) {
    if (wideRhythm) {
      b.add('QRS широкие из-за желудочкового ритма — по ним гипертрофию желудочков не оценивают');
      b.add('Зубцов P нет — предсердия тоже не оценить → признаков гипертрофии нет');
      return b.done();
    }
    if (pII && main.marks.pOn !== undefined)
      b.add(
        pW > LIMITS.pDurMax + 0.005
          ? `P во II ${mmStr(pII.v)} мм — не высокий; P широкий (${sec(pW)}), но без двух горбов — это нарушение проводимости (шаг «Блокады»)`
          : `P во II: ${mmStr(pII.v)} мм и ${sec(pW)} — в норме (≤ 2,5 мм, ≤ 0,10 с)`,
        { points: [{ t: pII.t, mv: pII.v, label: `P ${mmStr(pII.v)} мм` }] },
      );
    b.add(`S ${s1Lead} + R ${r5Lead} = ${fmtNum(sum, 1).replace(',0', '')} мм — меньше 35, R в ${r5Lead} ${mmStr(R5)} мм`, {
      cells: [
        { lead: s1Lead, tag: `S ${mmStr(S1)} мм` },
        { lead: r5Lead, tag: `R ${mmStr(R5)} мм` },
      ],
    });
    b.add('→ гипертрофий нет');
  } else b.add(`→ ${m.hypertrophy.map((h) => ({ RA: 'гипертрофия правого предсердия', LA: 'гипертрофия левого предсердия', RV: 'гипертрофия правого желудочка', LV: 'гипертрофия левого желудочка' })[h]).join(', ')}`);
  return b.done();
}

function explainBlocks(p: Preset): Explanation {
  const m = p.meta;
  const { rec, beats, main, normal, rr } = analyse(p);
  const b = new Builder('II');
  if (!main) {
    b.add('Комплексы не различить — проводимость не оценить');
    return b.done();
  }
  const pq = (x: TimedBeat) => x.marks.qrsOn! - x.marks.pOn!;
  const withPq = normal.filter((x) => x.marks.pOn !== undefined && inWin(x.marks.pOn));
  const pqSpan = (x: TimedBeat) => ({ a: x.marks.pOn!, b: x.marks.qrsOn!, label: `PQ ${sec(pq(x))}` });
  const qrsW = main.marks.qrsOff! - main.marks.qrsOn!;
  const qrsSpan = { a: main.marks.qrsOn!, b: main.marks.qrsOff!, label: `QRS ${sec(qrsW)}` };
  const dropped = beats.filter((x) => x.marks.pOn !== undefined && x.marks.qrsOn === undefined && inWin(x.marks.pOn));
  const droppedPt = (x: TimedBeat) => {
    const pk = peakAt(rec, 'II', x.marks.pOn!, x.marks.pOff!);
    return { t: pk.t, mv: pk.v, label: 'P без QRS' };
  };
  const has = (k: (typeof m.blocks)[number]) => m.blocks.includes(k);

  if (!m.blocks.length) {
    const x = withPq.find((y) => pq(y) > 0);
    if (x) {
      const v = pq(x);
      b.add(
        v < LIMITS.prMin - 0.005
          ? `PQ = ${sec(v)} — короче 0,12 с: импульс идёт не из синусового узла (это сам ритм, не блокада)`
          : `PQ = ${sec(v)} — норма (0,12–0,20 с)`,
        { spans: [pqSpan(x)] },
      );
    } else b.add('Зубцов P перед QRS нет — PQ не измерить');
    b.add(
      qrsW > LIMITS.qrsMax + 0.005
        ? `QRS = ${sec(qrsW)} — широкий, потому что ритм желудочковый (это не блокада ножки)`
        : `QRS = ${sec(qrsW)} — узкий (≤ 0,10 с)`,
      { spans: [qrsSpan] },
    );
    b.add('Выпадений комплексов нет → блокад нет');
    return b.done();
  }
  if (has('AV1') && withPq[0]) {
    b.add(`PQ = ${sec(pq(withPq[0]))} — длиннее 0,20 с`, { spans: withPq.slice(0, 2).map(pqSpan) });
    b.add('Каждый P проводится на QRS — выпадений нет → АВ-блокада I степени');
  }
  if (has('AV2M1')) {
    // серия PQ перед первым выпадением
    // первый цикл Венкебаха, в котором видно ≥ 2 проведённых P до выпадения
    let drop = dropped[0];
    let series = withPq.slice(0, 3);
    for (let i = 0; i < dropped.length; i++) {
      const from = i > 0 ? dropped[i - 1].marks.pOn! : -Infinity;
      const run = withPq.filter((x) => x.marks.pOn! > from && x.marks.pOn! < dropped[i].marks.pOn!);
      if (run.length >= 2) {
        drop = dropped[i];
        series = run.slice(-3);
        break;
      }
    }
    b.add(`PQ с каждым ударом длиннее: ${series.map((x) => fmtNum(r2(pq(x)), 2)).join(' → ')} с`, { spans: series.map(pqSpan) });
    if (drop) b.add('Потом P без QRS — комплекс выпал (и всё сначала) → Мобитц I', { points: [droppedPt(drop)] });
  }
  if (has('AV2M2')) {
    const x = withPq[0];
    const twoToOne = dropped.length >= Math.floor(withPq.length * 0.8);
    if (x) b.add(`PQ всегда одинаковый: ${sec(pq(x))}`, { spans: withPq.slice(0, 2).map(pqSpan) });
    if (dropped[0]) b.add(twoToOne ? 'Каждый второй P без QRS (проведение 2:1)' : 'Время от времени P без QRS — выпадение без удлинения PQ', { points: dropped.slice(0, 2).map(droppedPt) });
    b.add(`→ АВ-блокада II степени${twoToOne ? ' (2:1)' : ', Мобитц II'}`);
  }
  if (has('AV3')) {
    const ps = rec.beats.filter((x) => x.marks.pOn !== undefined && inWin(x.marks.pOn)).slice(0, 5).map((x) => peakAt(rec, 'II', x.marks.pOn!, x.marks.pOff!));
    b.add(`P идут ровно и чаще (~${m.atrialRate ?? 80} в мин)`, { points: ps.map((x) => ({ t: x.t, mv: x.v, label: 'P' })) });
    const nearP = normal.slice(0, 3).map((x) => {
      const prev = rec.beats.filter((y) => y.marks.pOn !== undefined && y.marks.pOn < x.marks.qrsOn!).pop();
      return prev ? { a: prev.marks.pOn!, b: x.marks.qrsOn!, label: sec(x.marks.qrsOn! - prev.marks.pOn!) } : null;
    }).filter((x): x is { a: number; b: number; label: string } => !!x);
    b.add(`QRS реже (${hrText(m.hr)} в мин), «PQ» каждый раз разный — P и QRS не связаны`, { spans: nearP });
    b.add('→ полная АВ-блокада (III степени)');
  }
  if (has('SA')) {
    const mx = rr.reduce((a, x) => (x.d > a.d ? x : a), rr[0]);
    const usual = rr.filter((x) => x !== mx).map((x) => x.d).sort((a, z) => a - z)[0] ?? mx.d / 2;
    b.add(`Пауза ${sec(mx.d)} ≈ 2 × обычный R-R (${sec(usual)})`, { spans: [{ a: mx.a, b: mx.b, label: `пауза ${sec(mx.d)}` }] });
    b.add('В паузе нет ни P, ни QRS — выпал весь комплекс → СА-блокада');
  }
  if (has('intraatrial') && main.marks.pOn !== undefined) {
    const w = main.marks.pOff! - main.marks.pOn;
    b.add(`P широкий: ${sec(w)} (норма ≤ 0,10 с)`, { spans: [{ a: main.marks.pOn, b: main.marks.pOff!, label: `P ${sec(w)}` }] });
    b.add('PQ и QRS в норме → внутрипредсердная блокада');
  }
  if (has('RBBB') || has('iRBBB')) {
    b.lead = 'V1';
    const late = peakAt(rec, 'V1', main.marks.qrsOn! + qrsW * 0.5, main.marks.qrsOff!, 1);
    b.add(`QRS = ${sec(qrsW)} — ${qrsW >= LIMITS.bbbComplete - 1e-6 ? '≥ 0,12 с: блокада полная' : '0,10–0,12 с: блокада неполная'}`, { spans: [qrsSpan] });
    b.add('В V1 QRS в форме «М» (rSR′), в V6 — широкий S', {
      points: late.v > 0.05 ? [{ t: late.t, mv: late.v, label: 'R′' }] : [],
      cells: [
        { lead: 'V1', tag: 'rSR′', tone: 'direct' },
        { lead: 'V6', tag: 'широкий S', tone: 'direct' },
      ],
    });
    b.add('→ блокада правой ножки пучка Гиса');
  }
  if (has('LBBB') || has('iLBBB')) {
    b.lead = 'V6';
    const R = peakAt(rec, 'V6', main.marks.qrsOn!, main.marks.qrsOff!, 1);
    b.add(`QRS = ${sec(qrsW)} — ${qrsW >= LIMITS.bbbComplete - 1e-6 ? '≥ 0,12 с: блокада полная' : '0,10–0,12 с: блокада неполная'}`, { spans: [qrsSpan] });
    b.add('В V6 широкий R с зазубриной, в V1 — глубокий широкий S', {
      points: [{ t: R.t, mv: R.v, label: 'широкий R' }],
      cells: [
        { lead: 'V6', tag: 'широкий R', tone: 'direct' },
        { lead: 'V1', tag: 'глубокий S', tone: 'direct' },
      ],
    });
    b.add('→ блокада левой ножки пучка Гиса');
  }
  if (has('intraventricular')) {
    const l: LeadName = p.keyLeads.find((x) => x.startsWith('V')) ?? 'V5';
    b.lead = l;
    const R = peakAt(rec, l, main.marks.qrsOn!, main.marks.qrsOff!, 1);
    b.add(`QRS = ${sec(qrsW)} — ${qrsW > LIMITS.qrsMax + 0.005 ? 'расширен' : 'не расширен'}, формы «М» в V1 нет`, { spans: [qrsSpan] });
    b.add('На зубце R (II, V4–V5) — зазубрина → внутрижелудочковая блокада', { points: [{ t: R.t, mv: R.v, label: 'зазубрина' }], cells: (['II', 'V4', 'V5'] as const).map((x) => ({ lead: x, tag: 'R зазубрен', tone: 'direct' as const })) });
  }
  if (has('WPW')) {
    const x = withPq[0] ?? main;
    b.add(`PQ короткий: ${sec(pq(x))} (< 0,12 с)`, { spans: [pqSpan(x)] });
    const t = x.marks.qrsOn! + 0.025;
    b.add(`QRS начинается пологой Δ-волной, QRS ${sec(qrsW)}`, { points: [{ t, mv: rec.sample('II', t), label: 'Δ-волна' }] });
    b.add('→ синдром WPW');
  }
  if (has('CLC')) {
    const x = withPq[0] ?? main;
    b.add(`PQ короткий: ${sec(pq(x))} (< 0,12 с)`, { spans: [pqSpan(x)] });
    b.add(`QRS узкий (${sec(qrsW)}), Δ-волны нет → синдром CLC`, { spans: [qrsSpan] });
  }
  return b.done();
}

function explainIschemia(p: Preset): Explanation {
  const m = p.meta;
  const { rec, main } = analyse(p);
  const b = new Builder('II');
  if (!main) {
    b.add('Комплексы не различить — ST и T не оценить');
    return b.done();
  }
  const st = (l: LeadName) => stPoint(rec, l, main);
  const tPk = (l: LeadName) => ({ t: main.marks.tPeak!, v: rec.sample(l, main.marks.tPeak!) });
  const q = (l: LeadName) => peakAt(rec, l, main.marks.qrsOn!, main.marks.qrsOn! + 0.045, -1);
  const R = (l: LeadName) => peakAt(rec, l, main.marks.qrsOn!, main.marks.qrsOff!, 1);
  const stTag = (v: number) => (Math.abs(v) < 0.05 ? 'ST 0' : `ST ${v > 0 ? '↑' : '↓'} ${mmStr(v)}`);
  const best = (ls: LeadName[], f: (l: LeadName) => number) => ls.reduce((a, l) => (f(l) > f(a) ? l : a), ls[0]);

  if (!m.mi && !m.ischemia) {
    const s2 = st('II');
    b.add('ST на изолинии во всех отведениях', { points: [{ t: s2.t, mv: s2.v, label: 'ST на изолинии' }] });
    b.add('Глубоких Q нет, T положительные (в aVR отрицательный — это норма)', { cells: [{ lead: 'aVR', tag: 'T ↓ — норма' }] });
    b.add('→ ишемии и инфаркта нет');
    return b.done();
  }
  if (m.ischemia && !m.mi) {
    const ls = m.ischemia.leads;
    if (m.ischemia.type === 'stDepression') {
      const l = best(ls, (x) => -st(x).v);
      const s = st(l);
      b.lead = l;
      b.add(`ST ниже изолинии на ${mmStr(s.v)} мм в ${fmtLeads(ls)}`, { points: [{ t: s.t, mv: s.v, label: `ST ↓ ${mmStr(s.v)} мм` }], cells: ls.map((x) => ({ lead: x, tag: stTag(st(x).v), tone: 'direct' as const })) });
    } else {
      const neg = m.ischemia.type === 'subepicardial';
      const l = best(ls, (x) => Math.abs(tPk(x).v));
      const t = tPk(l);
      b.lead = l;
      b.add(neg ? `T отрицательный в ${fmtLeads(ls)}` : `T высокий и острый в ${fmtLeads(ls)}: до ${mmStr(t.v)} мм`, {
        points: [{ t: t.t, mv: t.v, label: neg ? 'T ↓' : `T ${mmStr(t.v)} мм` }],
        cells: ls.map((x) => ({ lead: x, tag: neg ? 'T ↓' : 'T ↑', tone: 'direct' as const })),
      });
    }
    b.add('Патологического Q нет → это ишемия, а не инфаркт');
    return b.done();
  }
  const mi = m.mi!;
  const ls = mi.leads;
  const lead = best(ls, (x) => Math.abs(st(x).v) + (mi.qWave ? -q(x).v : 0));
  b.lead = lead;
  const s = st(lead);
  const stUp = s.v > 0.05;
  if (mi.stage === 'hyperacute') b.add(`ST поднят и слит с T (монофазная кривая) в ${fmtLeads(ls)}: до ${mmStr(s.v)} мм`, { points: [{ t: s.t, mv: s.v, label: `ST ↑ ${mmStr(s.v)} мм` }], cells: ls.map((x) => ({ lead: x, tag: stTag(st(x).v), tone: 'direct' as const })) });
  else if (mi.stage === 'acute' && (stUp || s.v < -0.05))
    b.add(stUp ? `ST поднят на ${mmStr(s.v)} мм в ${fmtLeads(ls)}` : `ST опущен на ${mmStr(s.v)} мм в ${fmtLeads(ls)}`, {
      points: [{ t: s.t, mv: s.v, label: `${stTag(s.v)} мм` }],
      cells: ls.map((x) => ({ lead: x, tag: stTag(st(x).v), tone: 'direct' as const })),
    });
  else {
    const t = tPk(lead);
    const neg = t.v < 0;
    b.add(`ST на изолинии, T ${neg ? 'отрицательный' : 'положительный'} в ${fmtLeads(ls)}`, { points: [{ t: t.t, mv: t.v, label: neg ? 'T ↓' : 'T ↑' }], cells: ls.map((x) => ({ lead: x, tag: tPk(x).v < 0 ? 'T ↓' : 'T ↑', tone: 'direct' as const })) });
  }
  if (mi.stage === 'hyperacute') b.add('Патологического Q ещё нет — он появится позже → острейшая стадия');
  else if (mi.qWave) {
    const qq = q(lead);
    const rr = R(lead);
    const qs = rr.v < 0.1;
    b.add(`${qs ? 'Вместо R — глубокий QS' : 'Глубокий патологический Q'} в ${fmtLeads(ls)}`, { points: [{ t: qq.t, mv: qq.v, label: qs ? 'QS' : 'Q' }] });
  } else b.add('Патологического Q нет → инфаркт без зубца Q');
  if (mi.qWave && mi.stage !== 'hyperacute') b.add(mi.stage === 'acute' ? 'Q + поднятый ST → острая стадия' : mi.stage === 'subacute' ? 'Q есть, ST уже на изолинии, T отрицательный → подострая стадия' : 'Остался Q, ST на изолинии, изменения больше не меняются → рубцовая стадия');
  if (mi.reciprocal?.length) {
    const rl = mi.reciprocal;
    const down = rl.some((x) => st(x).v < -0.05);
    const tallT = rl.some((x) => tPk(x).v > 0.3);
    if (down) b.add(`Зеркально в ${fmtLeads(rl)} — ST вниз`, { cells: rl.map((x) => ({ lead: x, tag: stTag(st(x).v), tone: 'reciprocal' as const })) });
    else if (tallT) b.add(`Зеркально в ${fmtLeads(rl)} — высокий положительный T`, { cells: rl.map((x) => ({ lead: x, tag: 'T ↑', tone: 'reciprocal' as const })) });
  }
  b.add(`Изменения в ${fmtLeads(ls)} → ${mi.localization}`);
  return b.done();
}
