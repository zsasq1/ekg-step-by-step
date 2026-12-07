/**
 * Построение морфологии комплексов во всех 12 отведениях из высокоуровневых параметров.
 *
 * Отведения от конечностей: проекции трёх векторов деполяризации (септальный → основной → базальный)
 * на оси отведений гексаксиальной системы. Это автоматически даёт закон Эйнтховена (II = I + III),
 * правило «RII > RI > RIII» при нормальной оси и т.д.
 * Грудные отведения: шаблон прогрессии R/S (переходная зона V3) + модификаторы.
 */
import {
  ALL_LEADS,
  CHEST_LEADS,
  LIMB_ANGLE,
  LIMB_LEADS,
  type ChestLead,
  type IschemiaSpec,
  type LeadBeat,
  type LeadName,
  type LimbLead,
  type MorphParams,
  type PKind,
  type StShape,
  type VKind,
  type Wave,
} from './model';

const D2R = Math.PI / 180;
/** Коэффициент усиленных отведений (Гольдбергер): aVR = −(I+II)/2 ⇒ |aVR| = √3/2. */
const AUG = Math.sqrt(3) / 2;

export const isLimb = (l: LeadName): l is LimbLead => (LIMB_LEADS as string[]).includes(l);
export const isChest = (l: LeadName): l is ChestLead => (CHEST_LEADS as string[]).includes(l);

/** Проекция вектора (угол, модуль) на ось отведения от конечностей. */
export function limbProjection(lead: LimbLead, angleDeg: number, magnitude: number): number {
  const gain = lead.startsWith('aV') ? AUG : 1;
  return gain * magnitude * Math.cos((angleDeg - LIMB_ANGLE[lead]) * D2R);
}

/** QRS в виде трёх компонентов: начальный (септальный), основной, конечный (базальный). мВ. */
interface QrsParts {
  init: number;
  main: number;
  term: number;
}

/** Нормальная прогрессия в грудных отведениях (мВ): r/R растёт V1→V4, S убывает, переходная зона V3. */
const CHEST_NORMAL: Record<ChestLead, QrsParts> = {
  V1: { init: 0.22, main: -0.95, term: -0.05 },
  V2: { init: 0.3, main: -1.15, term: -0.1 },
  V3: { init: 0.25, main: 0.55, term: -0.75 },
  V4: { init: 0.05, main: 1.5, term: -0.3 },
  V5: { init: -0.06, main: 1.3, term: 0 },
  V6: { init: -0.08, main: 1.05, term: 0 },
};

const CHEST_T: Record<ChestLead, number> = { V1: 0.08, V2: 0.3, V3: 0.4, V4: 0.4, V5: 0.32, V6: 0.25 };

/** Гипертрофия ЛЖ: глубокий S V1–V2, высокий R V5–V6 (Rv5 > Rv4, Rv5 > 25 мм, Sv1 + Rv5 > 35 мм). */
const CHEST_LVH: Record<ChestLead, QrsParts> = {
  V1: { init: 0.15, main: -1.6, term: -0.1 },
  V2: { init: 0.2, main: -1.9, term: -0.1 },
  V3: { init: 0.2, main: 0.9, term: -0.6 },
  V4: { init: 0.0, main: 2.0, term: -0.2 },
  V5: { init: -0.05, main: 2.7, term: 0 },
  V6: { init: -0.06, main: 2.4, term: 0 },
};

/** Гипертрофия ПЖ: Rv1 ≥ 7 мм, глубокий S V5–V6, переходная зона смещена влево. */
const CHEST_RVH: Record<ChestLead, QrsParts> = {
  V1: { init: 0.1, main: 0.85, term: -0.2 },
  V2: { init: 0.1, main: 0.65, term: -0.5 },
  V3: { init: 0.08, main: 0.45, term: -0.7 },
  V4: { init: 0.05, main: 0.5, term: -0.65 },
  V5: { init: 0.0, main: 0.5, term: -0.55 },
  V6: { init: -0.03, main: 0.45, term: -0.5 },
};

/** Желудочковый эктопический комплекс: «как БЛНПГ» (из ПЖ) или «как БПНПГ» (из ЛЖ). */
const CHEST_VENT_RV: Record<ChestLead, number> = { V1: -1.4, V2: -1.6, V3: -1.0, V4: 0.6, V5: 1.3, V6: 1.2 };
const CHEST_VENT_LV: Record<ChestLead, number> = { V1: 1.4, V2: 1.2, V3: 0.8, V4: -0.4, V5: -0.9, V6: -1.0 };

// ───────────────────────── P-зубец ─────────────────────────

/** Зубцы P (времена — от начала P) во всех отведениях для заданного типа предсердной активации. */
export function buildPWaves(m: MorphParams, kind: PKind): Record<LeadName, Wave[]> {
  const out = {} as Record<LeadName, Wave[]>;
  const amp = m.pAmp ?? 0.14;
  const shape = kind === 'sinus' ? m.pShape ?? 'normal' : kind;
  const dur = m.pDur ?? (shape === 'mitrale' ? 0.13 : shape === 'wide' ? 0.13 : 0.09);

  for (const lead of ALL_LEADS) {
    const waves: Wave[] = [];
    if (shape === 'none') {
      out[lead] = waves;
      continue;
    }
    if (isLimb(lead)) {
      if (shape === 'mitrale') {
        // Двугорбый широкий P (позднее возбуждение ЛП): лучше всего в I, II, aVL.
        const a1 = limbProjection(lead, 45, amp * 0.8);
        const a2 = limbProjection(lead, 30, amp * 0.9);
        waves.push({ a: a1, c: 0.035, w1: 0.016, w2: 0.014 }, { a: a2, c: 0.088, w1: 0.016, w2: 0.018 });
      } else if (shape === 'pulmonale') {
        // Высокий остроконечный P во II, III, aVF.
        const a = limbProjection(lead, 75, Math.max(amp, 0.3));
        waves.push({ a, c: 0.045, w1: 0.014, w2: 0.013 });
      } else if (shape === 'wide') {
        // Внутрипредсердная блокада: широкий расщеплённый P.
        const a = limbProjection(lead, 55, amp * 0.85);
        waves.push({ a, c: 0.04, w1: 0.018, w2: 0.015 }, { a: a * 0.9, c: 0.09, w1: 0.016, w2: 0.018 });
      } else if (shape === 'ectopic') {
        // Эктопический предсердный: изменённое направление (из нижних отделов предсердий).
        const a = limbProjection(lead, -50, amp * 0.85);
        waves.push({ a, c: 0.04, w1: 0.016, w2: 0.016 });
      } else if (shape === 'retrograde') {
        // Ретроградный P (АВ-узел): отрицательный во II, III, aVF.
        const a = limbProjection(lead, -90, amp * 0.9);
        waves.push({ a, c: 0.03, w1: 0.012, w2: 0.012 });
      } else {
        const a = limbProjection(lead, 55, amp);
        waves.push({ a, c: dur / 2, w1: dur / 5, w2: dur / 5 });
      }
    } else {
      const k = amp / 0.14;
      if (lead === 'V1') {
        // Двухфазный P в V1: первая (+) фаза — ПП, вторая (−) — ЛП.
        if (shape === 'pulmonale') waves.push({ a: 0.16, c: 0.035, w1: 0.013, w2: 0.013 }, { a: -0.03, c: 0.075, w1: 0.012 });
        else if (shape === 'mitrale') waves.push({ a: 0.04, c: 0.03, w1: 0.012 }, { a: -0.11, c: 0.085, w1: 0.022, w2: 0.022 });
        else if (shape === 'retrograde' || shape === 'ectopic') waves.push({ a: 0.05, c: 0.035, w1: 0.014 });
        else waves.push({ a: 0.05 * k, c: 0.03, w1: 0.012 }, { a: -0.04 * k, c: 0.065, w1: 0.012 });
      } else {
        const base = { V2: 0.08, V3: 0.08, V4: 0.08, V5: 0.07, V6: 0.06 }[lead as Exclude<ChestLead, 'V1'>];
        if (shape === 'retrograde' || shape === 'ectopic') waves.push({ a: -base * 0.6, c: 0.035, w1: 0.013 });
        else if (shape === 'mitrale') waves.push({ a: base * 0.8, c: 0.035, w1: 0.016 }, { a: base * 0.9, c: 0.088, w1: 0.016 });
        else if (shape === 'pulmonale') waves.push({ a: base * 1.5, c: 0.045, w1: 0.014 });
        else waves.push({ a: base * k, c: dur / 2, w1: dur / 5 });
      }
    }
    out[lead] = waves;
  }
  return out;
}

/** Длительность P (для разметки интервалов). */
export function pDuration(m: MorphParams, kind: PKind): number {
  const shape = kind === 'sinus' ? m.pShape ?? 'normal' : kind;
  if (shape === 'none') return 0;
  if (m.pDur) return m.pDur;
  if (shape === 'mitrale' || shape === 'wide') return 0.13;
  if (shape === 'retrograde') return 0.06;
  return 0.09;
}

// ───────────────────────── QRS-ST-T ─────────────────────────

/** Нормальный T: асимметричный, пологий подъём и более крутой спуск. Центр — относительно вершины T. */
const normalT = (a: number): Wave[] => [{ a, c: 0, w1: 0.055, w2: 0.036 }];
/** «Коронарный» T: симметричный, остроконечный — широкое основание + узкая вершина (одна гауссиана даёт купол). */
const symmetricT = (a: number): Wave[] => [
  { a: a * 0.58, c: 0, w1: 0.036, w2: 0.036 },
  { a: a * 0.42, c: 0, w1: 0.012, w2: 0.012 },
];

function tWaves(a: number, shape: NonNullable<IschemiaSpec['tShape']>): Wave[] {
  switch (shape) {
    case 'symmetric':
      return symmetricT(a);
    case 'biphasicPosNeg':
      return [
        { a: Math.abs(a), c: -0.045, w1: 0.03, w2: 0.025 },
        { a: -Math.abs(a), c: 0.035, w1: 0.025, w2: 0.03 },
      ];
    case 'biphasicNegPos':
      return [
        { a: -Math.abs(a), c: -0.045, w1: 0.03, w2: 0.025 },
        { a: Math.abs(a), c: 0.035, w1: 0.025, w2: 0.03 },
      ];
    case 'flat':
      return normalT(Math.sign(a || 1) * 0.04);
    default:
      return normalT(a);
  }
}

/** Перевод QRS-компонентов в волны с учётом длительности QRS. */
/** Компоненты QRS в отведении от конечностей для угла основного вектора. */
function limbParts(lead: LimbLead, axis: number, scale: number, lvh: boolean): QrsParts {
  return {
    init: limbProjection(lead, axis + 150, 0.12 * scale),
    main: limbProjection(lead, axis, 1.1 * scale * (lvh ? 1.3 : 1)),
    term: limbProjection(lead, axis - 150, 0.22 * scale),
  };
}

const axisCache = new Map<string, number>();
/**
 * Студент определяет ЭОС по пикам R и S (R − S в I и aVF). Из-за несимметричных начального и конечного
 * векторов такая «измеренная» ось отстаёт от угла основного вектора на 3–7°. Подбираем угол основного
 * вектора так, чтобы ось, измеренная по R − S, совпадала с заданной (важно у границ классов ЭОС).
 */
function effectiveAxis(axis: number, scale: number, lvh: boolean, qrsDur: number): number {
  const key = `${axis}|${scale}|${lvh}|${qrsDur}`;
  const hit = axisCache.get(key);
  if (hit !== undefined) return hit;
  const net = (lead: LimbLead, a: number) => {
    const waves = partsToWaves(limbParts(lead, a, scale, lvh), qrsDur);
    let max = 0;
    let min = 0;
    for (let t = -0.02; t <= qrsDur + 0.04; t += 0.001) {
      let v = 0;
      for (const w of waves) {
        const d = t - w.c;
        const sd = d < 0 ? w.w1 : w.w2 ?? w.w1;
        v += w.a * Math.exp(-(d * d) / (2 * sd * sd));
      }
      if (v > max) max = v;
      if (v < min) min = v;
    }
    return max + min;
  };
  const measured = (a: number) => (Math.atan2(net('aVF', a) / AUG, net('I', a)) * 180) / Math.PI;
  let a = axis;
  for (let i = 0; i < 5; i++) {
    const d = ((axis - measured(a) + 540) % 360) - 180;
    if (Math.abs(d) < 0.2) break;
    a += d;
  }
  // страховка от расхождения итераций
  if (Math.abs(a - axis) > 12) a = axis;
  axisCache.set(key, a);
  return a;
}

function partsToWaves(p: QrsParts, dur: number, initWidth = 1): Wave[] {
  const k = dur / 0.08;
  const waves: Wave[] = [];
  if (p.init) waves.push({ a: p.init, c: 0.014 * k, w1: 0.006 * k * initWidth, w2: 0.006 * k * initWidth });
  if (p.main) waves.push({ a: p.main, c: 0.038 * k, w1: 0.0105 * k, w2: 0.0095 * k });
  if (p.term) waves.push({ a: p.term, c: 0.063 * k, w1: 0.008 * k, w2: 0.008 * k });
  return waves;
}

export interface LeadBeatSet {
  beats: Record<LeadName, LeadBeat>;
  qrsDur: number;
}

/** Морфология комплекса (QRS-ST-T) во всех отведениях. */
export function buildLeadBeats(m: MorphParams, vKind: VKind = 'normal'): LeadBeatSet {
  const conduction = m.conduction ?? (vKind === 'normal' ? 'normal' : 'ventricular');
  const axis = m.axis ?? 50;
  const scale = m.qrsScale ?? 1;
  const tAmp = m.tAmp ?? 0.3;
  const defaultDur: Record<string, number> = {
    normal: 0.08,
    RBBB: 0.14,
    iRBBB: 0.11,
    LBBB: 0.15,
    iLBBB: 0.11,
    WPW: 0.12,
    intraventricular: 0.09,
    ventricular: 0.15,
  };
  let qrsDur = m.qrsDur ?? defaultDur[conduction];
  const hasLVH = m.hypertrophy?.includes('LV');
  const hasRVH = m.hypertrophy?.includes('RV');
  if (hasLVH && !m.qrsDur && conduction === 'normal') qrsDur = 0.1;

  const beats = {} as Record<LeadName, LeadBeat>;
  const tAngle = Math.max(-10, Math.min(80, axis * 0.6 + 15));

  for (const lead of ALL_LEADS) {
    let qrs: Wave[];
    let st = 0;
    let stShape: StShape = 'horizontal';
    let t: Wave[];

    if (conduction === 'ventricular') {
      // Широкий деформированный QRS, ST-T дискордантны (направлены противоположно QRS).
      const origin = m.origin ?? 'RV';
      const main = isLimb(lead)
        ? limbProjection(lead, axis, 1.5 * scale)
        : (origin === 'RV' ? CHEST_VENT_RV : CHEST_VENT_LV)[lead as ChestLead] * scale;
      const k = qrsDur / 0.15;
      qrs = [
        { a: main * 0.25, c: 0.03 * k, w1: 0.02 * k, w2: 0.02 * k },
        { a: main, c: 0.075 * k, w1: 0.03 * k, w2: 0.026 * k },
      ];
      const sgn = Math.sign(main) || 1;
      st = -0.12 * sgn * Math.min(1, Math.abs(main));
      stShape = 'downsloping';
      // дискордантный T: широкий, слегка асимметричный
      t = [{ a: -0.4 * sgn * Math.min(1, Math.abs(main) + 0.2), c: 0, w1: 0.06, w2: 0.045 }];
      beats[lead] = { p: [], qrs, st, stShape, t };
      continue;
    }

    // Базовые компоненты QRS
    let parts: QrsParts;
    if (isLimb(lead)) {
      parts = limbParts(lead, effectiveAxis(axis, scale, !!hasLVH, qrsDur), scale, !!hasLVH);
    } else {
      const tpl = hasLVH ? CHEST_LVH : hasRVH ? CHEST_RVH : CHEST_NORMAL;
      const p = tpl[lead as ChestLead];
      parts = { init: p.init * scale, main: p.main * scale, term: p.term * scale };
    }

    // T по умолчанию
    const tBase = isLimb(lead)
      ? limbProjection(lead as LimbLead, tAngle, tAmp)
      : CHEST_T[lead as ChestLead] * (tAmp / 0.3);
    t = normalT(tBase);

    // ── Блокады ножек и предвозбуждение
    if (conduction === 'RBBB' || conduction === 'iRBBB') {
      const full = conduction === 'RBBB';
      const k = qrsDur / 0.08;
      // Поздний вектор возбуждения ПЖ: вправо и кпереди → R' в V1–V2 и aVR, широкий S в I, V5–V6.
      const termMag = full ? 0.38 : 0.2;
      const termAmp = isLimb(lead)
        ? limbProjection(lead, 180, termMag)
        : { V1: 0.85, V2: 0.6, V3: 0.15, V4: -0.15, V5: -0.3, V6: -0.32 }[lead as ChestLead] * (full ? 1 : 0.45);
      const base = partsToWaves({ ...parts, term: 0 }, 0.08);
      if (lead === 'V1' || lead === 'V2') {
        // rsR': уменьшаем S, чтобы получилось «М»
        base.forEach((w) => {
          if (w.a < 0) w.a *= 0.4;
        });
      }
      qrs = [...base, { a: termAmp, c: 0.08 + 0.025 * (k - 1) * 0.9, w1: 0.016, w2: full ? 0.02 : 0.012 }];
      if (full && (lead === 'V1' || lead === 'V2')) {
        st = -0.08;
        stShape = 'downsloping';
        t = normalT(-0.18);
      }
    } else if (conduction === 'LBBB' || conduction === 'iLBBB') {
      const full = conduction === 'LBBB';
      const k = qrsDur / 0.08;
      // Нет септального q слева; широкий зазубренный R в I, aVL, V5–V6; широкий QS/rS в V1–V3.
      let main: number;
      if (isLimb(lead)) main = limbProjection(lead, axis, 1.2 * scale);
      else main = { V1: -1.4, V2: -1.7, V3: -1.2, V4: 0.5, V5: 1.3, V6: 1.15 }[lead as ChestLead] * scale;
      const init = lead === 'V1' || lead === 'V2' ? 0.08 : 0;
      if (main > 0) {
        // Ширина волн подобрана так, чтобы видимый QRS совпадал с qrsDur (иначе неполная блокада «выглядела» полной)
        qrs = [
          { a: main * 0.8, c: 0.028 * k, w1: 0.01 * k, w2: 0.01 * k },
          { a: main * (full ? 0.92 : 0.6), c: 0.056 * k, w1: 0.01 * k, w2: 0.011 * k },
        ];
      } else {
        qrs = [
          ...(init ? [{ a: init, c: 0.01 * k, w1: 0.005 * k }] : []),
          { a: main, c: 0.042 * k, w1: 0.016 * k, w2: 0.014 * k },
        ];
      }
      if (full) {
        const sgn = Math.sign(main) || 1;
        st = -0.13 * sgn * Math.min(1, Math.abs(main));
        stShape = sgn > 0 ? 'downsloping' : 'upsloping';
        t = normalT(-0.28 * sgn * Math.min(1, Math.abs(main) + 0.2));
      }
    } else if (conduction === 'WPW') {
      // Дельта-волна: пологий начальный подъём (возбуждение по пучку Кента), QRS расширен.
      const net = parts.init + parts.main + parts.term;
      // Δ-волна должна быть заметна уже при 25 мм/с: шире и выше, основная часть QRS сдвинута за неё.
      const delta = 0.42 * Math.sign(net || 1) * Math.min(1, Math.abs(net) + 0.3);
      const k = qrsDur / 0.08;
      qrs = [
        { a: delta, c: 0.05, w1: 0.032, w2: 0.008 },
        ...partsToWaves({ ...parts, init: 0 }, 0.08).map((w) => ({ ...w, c: w.c + 0.015 + 0.03 * (k - 1) * 1.2 })),
      ];
      st = -0.04 * Math.sign(net || 1);
      t = normalT(tBase * 0.6);
    } else if (conduction === 'intraventricular') {
      // QRS не уширен, зазубренность R.
      qrs = partsToWaves(parts, qrsDur);
      const main = qrs.find((w) => w.a === parts.main);
      if (main && main.a > 0.3) {
        main.a *= 0.75;
        qrs.push({ a: main.a * 0.85, c: main.c + 0.018, w1: 0.006, w2: 0.007 });
        main.c -= 0.006;
      }
    } else {
      qrs = partsToWaves(parts, qrsDur);
    }

    // ── Систолическая перегрузка при гипертрофии
    if (m.strain) {
      const lvLeads: LeadName[] = ['V5', 'V6', 'I', 'aVL'];
      const rvLeads: LeadName[] = ['V1', 'V2', 'III', 'aVF'];
      if ((hasLVH && lvLeads.includes(lead)) || (hasRVH && rvLeads.includes(lead))) {
        st = -0.12;
        stShape = 'downsloping';
        t = [{ a: -0.24, c: 0, w1: 0.06, w2: 0.032 }];
      }
    }

    beats[lead] = { p: [], qrs, st, stShape, t };
  }

  // ── Инфаркт миокарда
  if (m.mi) applyMI(beats, m, qrsDur);

  // ── Ишемия / повреждение (последние — перекрывают)
  for (const isch of m.ischemia ?? []) {
    for (const lead of isch.leads) {
      const b = beats[lead];
      if (isch.st !== undefined) {
        b.st = isch.st;
        b.stShape = isch.stShape ?? 'horizontal';
      }
      if (isch.t !== undefined || isch.tShape) {
        b.t = tWaves(isch.t ?? b.t[0]?.a ?? 0.3, isch.tShape ?? 'normal');
      }
    }
  }

  // ── Ручные переопределения
  for (const [lead, ov] of Object.entries(m.leadOverrides ?? {})) {
    Object.assign(beats[lead as LeadName], ov);
  }

  return { beats, qrsDur };
}

function applyMI(beats: Record<LeadName, LeadBeat>, m: MorphParams, qrsDur: number) {
  const mi = m.mi!;
  const qWave = mi.qWave ?? true;
  const k = qrsDur / 0.08;
  for (const lead of mi.leads) {
    const b = beats[lead];
    const rMax = Math.max(0, ...b.qrs.map((w) => w.a));
    const sMax = Math.max(0, ...b.qrs.map((w) => -w.a));
    const qrsQ = (rFactor: number, qDepth: number): Wave[] => {
      // Патологический Q: глубже 1/4 R и шире 0,03 с; R уменьшен. Где R исходно мал (V1–V2) — QS.
      // Строим «чистый» Qr: наложение исходных q/r/s давало раздробленный W-образный комплекс.
      if (mi.qs || rFactor === 0 || rMax < 0.3 || lead === 'V1' || lead === 'V2') {
        return [{ a: -Math.max(qDepth * 1.6, sMax * 0.75), c: 0.036 * k, w1: 0.017 * k, w2: 0.02 * k }];
      }
      return [
        { a: -qDepth, c: 0.022 * k, w1: 0.011, w2: 0.012 },
        { a: Math.min(0.6, Math.max(0.18, rMax * rFactor)), c: 0.054 * k, w1: 0.008, w2: 0.009 },
      ];
    };
    switch (mi.stage) {
      case 'hyperacute':
        if (!qWave) {
          // ИМ без Q (субэндокардиальный): депрессия ST дугой выпуклостью книзу, Q не формируется.
          b.st = -0.2;
          b.stShape = 'convex';
          break;
        }
        // Острейшая: ST и T сливаются в монофазную кривую, Q ещё нет.
        b.qrs = b.qrs.map((w) => (w.a < 0 && w.c > 0.04 * k ? { ...w, a: w.a * 0.2 } : w));
        b.st = 0.32;
        b.stShape = 'convex';
        b.t = [{ a: 0.42, c: -0.02, w1: 0.07, w2: 0.04 }];
        break;
      case 'acute':
        if (!qWave) {
          b.st = -0.2;
          b.stShape = 'convex';
          break;
        }
        // Острая: патологический Q, ST приподнят куполом, формируется отрицательный T.
        b.qrs = qrsQ(0.35, 0.38);
        b.st = 0.3;
        b.stShape = 'convex';
        b.t = [{ a: -0.22, c: 0.03, w1: 0.034, w2: 0.04 }];
        break;
      case 'subacute':
        // Подострая: Q (QS) остаётся, ST на изолинии, глубокий симметричный отрицательный T.
        if (qWave) b.qrs = qrsQ(0.3, 0.38);
        b.st = 0;
        b.t = symmetricT(-0.36);
        break;
      case 'scar':
        // Рубцовая: Q остаётся, ST на изолинии, T сглажен (слабо отрицательный).
        if (qWave) b.qrs = qrsQ(0.5, 0.3);
        b.st = 0;
        b.t = symmetricT(-0.08);
        break;
    }
  }
  for (const lead of mi.reciprocal ?? []) {
    const b = beats[lead];
    switch (mi.stage) {
      case 'hyperacute':
      case 'acute':
        // Реципрокно: депрессия ST, более высокий R.
        b.qrs = b.qrs.map((w) => (w.a > 0 ? { ...w, a: w.a * 1.2 } : w));
        b.st = -0.16;
        b.stShape = 'horizontal';
        break;
      case 'subacute':
        b.t = symmetricT(Math.abs(b.t[0]?.a ?? 0.3) + 0.12);
        break;
      case 'scar':
        break;
    }
  }
}
