/**
 * Генерация записи ЭКГ: события ритма + морфология отведений → дискретный сигнал (мВ) по каждому отведению.
 */
import { buildLeadBeats, buildPWaves, pDuration, type LeadBeatSet } from './leads';
import {
  ALL_LEADS,
  type BeatMarks,
  type LeadName,
  type MorphParams,
  type PKind,
  type Preset,
  type Recording,
  type StShape,
  type TimedBeat,
  type VKind,
  type Wave,
} from './model';

/** Детерминированный ГПСЧ (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Морфология эктопических комплексов по умолчанию. */
export const DEFAULT_ECTOPIC: Record<Exclude<VKind, 'normal'>, MorphParams> = {
  pvc: { conduction: 'ventricular', axis: -60, origin: 'RV' },
  pvc2: { conduction: 'ventricular', axis: 120, origin: 'LV' },
  escapeV: { conduction: 'ventricular', axis: -30, origin: 'RV', qrsScale: 0.85 },
  aberrant: { conduction: 'RBBB' },
};

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** QT по Базетту (QTc ≈ 0,40 с) с ограничениями. */
export function qtFor(rr: number, qrsDur: number, fixed?: number): number {
  const base = fixed ?? clamp(0.4 * Math.sqrt(clamp(rr, 0.3, 2)), 0.26, 0.46);
  return base + Math.max(0, qrsDur - 0.08) * 0.8;
}

function stFactor(shape: StShape, u: number): number {
  switch (shape) {
    case 'downsloping':
      return 0.35 + 0.65 * u;
    case 'upsloping':
      return 1 - 0.75 * u;
    case 'convex':
      return 0.72 + 0.38 * Math.sin(Math.PI * u);
    default:
      return 1;
  }
}

function addWave(buf: Float32Array, fs: number, w: Wave, t0: number, sigmaScale = 1) {
  const c = t0 + w.c;
  const s1 = w.w1 * sigmaScale;
  const s2 = (w.w2 ?? w.w1) * sigmaScale;
  const i0 = Math.max(0, Math.floor((c - 5 * s1) * fs));
  const i1 = Math.min(buf.length - 1, Math.ceil((c + 5 * s2) * fs));
  for (let i = i0; i <= i1; i++) {
    const d = i / fs - c;
    const s = d < 0 ? s1 : s2;
    buf[i] += w.a * Math.exp(-(d * d) / (2 * s * s));
  }
}

export interface GenerateOptions {
  duration?: number;
  seed?: number;
  fs?: number;
}

/** Сгенерировать запись по пресету. */
export function generate(preset: Preset, opts: GenerateOptions = {}): Recording {
  const duration = opts.duration ?? preset.duration ?? 10;
  const fs = opts.fs ?? 500;
  const seed = opts.seed ?? preset.seed ?? 7;
  const rng = mulberry32(seed);
  const rhythm = preset.rhythm(duration, rng);

  const morphFor = (k: VKind): MorphParams =>
    k === 'normal'
      ? preset.morph
      : k === 'aberrant'
        ? { ...preset.morph, ...DEFAULT_ECTOPIC.aberrant, ...preset.ectopic?.aberrant }
        : { ...DEFAULT_ECTOPIC[k], ...preset.ectopic?.[k] };

  const vSets = new Map<VKind, LeadBeatSet>();
  const getV = (k: VKind) => {
    if (!vSets.has(k)) vSets.set(k, buildLeadBeats(morphFor(k), k));
    return vSets.get(k)!;
  };
  const pSets = new Map<PKind, Record<LeadName, Wave[]>>();
  const getP = (k: PKind) => {
    if (!pSets.has(k)) pSets.set(k, buildPWaves(preset.morph, k));
    return pSets.get(k)!;
  };

  const events = [...rhythm.events].sort((a, b) => (a.qrsOn ?? a.pOn ?? 0) - (b.qrsOn ?? b.pOn ?? 0));
  const qrsTimes = events.filter((e) => e.qrsOn !== undefined).map((e) => e.qrsOn!);

  const beats: TimedBeat[] = events.map((e) => {
    const marks: BeatMarks = {};
    if (e.pOn !== undefined) {
      const pk = e.pKind ?? 'sinus';
      marks.pOn = e.pOn;
      marks.pOff = e.pOn + pDuration(preset.morph, pk);
    }
    if (e.qrsOn !== undefined) {
      const vk = e.vKind ?? 'normal';
      const set = getV(vk);
      const idx = qrsTimes.indexOf(e.qrsOn);
      const rr = idx > 0 ? e.qrsOn - qrsTimes[idx - 1] : idx < qrsTimes.length - 1 ? qrsTimes[idx + 1] - e.qrsOn : 0.85;
      const qt = qtFor(rr, set.qrsDur, morphFor(vk).qt);
      const sT = qt / 0.38;
      marks.qrsOn = e.qrsOn;
      marks.qrsOff = e.qrsOn + set.qrsDur;
      marks.tPeak = e.qrsOn + qt - 0.085 * sT;
      marks.tOn = marks.tPeak - 0.13 * sT;
      marks.tOff = e.qrsOn + qt;
      const lead2 = set.beats.II.qrs;
      const dom = lead2.reduce((b, w) => (Math.abs(w.a) > Math.abs(b.a) ? w : b), lead2[0]);
      marks.rPeak = e.qrsOn + (dom?.c ?? set.qrsDur / 2);
    }
    return { ...e, marks };
  });

  const cache = new Map<LeadName, Float32Array>();
  const n = Math.round(duration * fs);

  const build = (lead: LeadName): Float32Array => {
    const buf = new Float32Array(n);
    for (const b of beats) {
      if (b.pOn !== undefined) {
        for (const w of getP(b.pKind ?? 'sinus')[lead]) addWave(buf, fs, w, b.pOn);
      }
      if (b.qrsOn !== undefined) {
        const set = getV(b.vKind ?? 'normal');
        const lb = set.beats[lead];
        for (const w of lb.qrs) addWave(buf, fs, w, b.qrsOn);
        const sT = (b.marks.tOff! - b.qrsOn) / 0.38;
        for (const w of lb.t) addWave(buf, fs, { ...w, c: (b.marks.tPeak! - b.qrsOn) + w.c * sT }, b.qrsOn, sT);
        if (lb.st) {
          const j = b.marks.qrsOff!;
          const tp = b.marks.tPeak!;
          const i0 = Math.max(0, Math.floor((j - 0.03) * fs));
          const i1 = Math.min(n - 1, Math.ceil((b.marks.tOff! + 0.06) * fs));
          const span = Math.max(0.03, tp - j - 0.04);
          for (let i = i0; i <= i1; i++) {
            const t = i / fs;
            const box = sigmoid((t - j) / 0.004) * sigmoid((tp - 0.01 - t) / 0.028);
            const u = clamp((t - j) / span, 0, 1);
            buf[i] += lb.st * stFactor(lb.stShape, u) * box;
          }
        }
      }
    }
    // Волны f / F (фибрилляция / трепетание предсердий)
    if (rhythm.atrial) {
      const { kind, rate, amp } = rhythm.atrial;
      const f = ATRIAL_FACTOR[kind][lead];
      if (kind === 'F') {
        const T = 60 / rate;
        for (let i = 0; i < n; i++) {
          const u = ((i / fs) / T) % 1;
          // Пилообразная волна: медленный спуск, быстрый подъём (во II, III, aVF — «пила» вниз).
          const saw = u < 0.72 ? -u / 0.72 : -1 + (u - 0.72) / 0.28;
          buf[i] += amp * f * (saw + 0.5);
        }
      } else {
        const r2 = mulberry32(seed + 101);
        const comps = Array.from({ length: 4 }, () => ({
          fr: (rate / 60) * (0.75 + r2() * 0.5),
          ph: r2() * Math.PI * 2,
          a: 0.5 + r2() * 0.5,
        }));
        for (let i = 0; i < n; i++) {
          const t = i / fs;
          let v = 0;
          for (const c of comps) v += c.a * Math.sin(2 * Math.PI * c.fr * t + c.ph);
          buf[i] += amp * f * (v / 2.2) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 0.37 * t + 1));
        }
      }
    }
    // Фибрилляция / трепетание желудочков
    if (rhythm.ventricular) {
      const { kind, rate, amp } = rhythm.ventricular;
      const f = VENT_FACTOR[lead];
      if (kind === 'VFL') {
        const fr = rate / 60;
        for (let i = 0; i < n; i++) {
          const t = i / fs;
          const ph = 2 * Math.PI * fr * t;
          buf[i] += amp * f * (Math.sin(ph) + 0.18 * Math.sin(2 * ph + 0.6));
        }
      } else {
        const r2 = mulberry32(seed + 202 + lead.length);
        const comps = Array.from({ length: 5 }, () => ({
          fr: (rate / 60) * (0.6 + r2() * 0.9),
          ph: r2() * Math.PI * 2,
          a: 0.4 + r2() * 0.6,
        }));
        for (let i = 0; i < n; i++) {
          const t = i / fs;
          let v = 0;
          for (const c of comps) v += c.a * Math.sin(2 * Math.PI * c.fr * t + c.ph);
          const env = 0.55 + 0.45 * Math.sin(2 * Math.PI * 0.45 * t + 0.4);
          buf[i] += amp * f * (v / 2.4) * env;
        }
      }
    }
    return buf;
  };

  const trace = (lead: LeadName) => {
    if (!cache.has(lead)) cache.set(lead, build(lead));
    return cache.get(lead)!;
  };

  return {
    preset,
    duration,
    fs,
    beats,
    trace,
    sample(lead, t) {
      const buf = trace(lead);
      const x = clamp(t * fs, 0, n - 1);
      const i = Math.floor(x);
      const fr = x - i;
      return buf[i] * (1 - fr) + (buf[Math.min(n - 1, i + 1)] ?? 0) * fr;
    },
  };
}

/** Видимость предсердных волн по отведениям (лучше всего — II, III, aVF, V1). */
const ATRIAL_FACTOR: Record<'f' | 'F', Record<LeadName, number>> = {
  f: { I: 0.3, II: 0.75, III: 0.85, aVR: -0.5, aVL: 0.3, aVF: 0.8, V1: 1.1, V2: 0.7, V3: 0.4, V4: 0.3, V5: 0.25, V6: 0.25 },
  F: { I: 0.2, II: 1, III: 1, aVR: -0.55, aVL: -0.3, aVF: 1, V1: -0.6, V2: -0.4, V3: 0.2, V4: 0.2, V5: 0.2, V6: 0.2 },
};

const VENT_FACTOR: Record<LeadName, number> = {
  I: 0.7, II: 1, III: 0.85, aVR: -0.8, aVL: 0.5, aVF: 0.9, V1: 1.1, V2: 1.2, V3: 1.1, V4: 1, V5: 0.9, V6: 0.8,
};

export { ALL_LEADS };
