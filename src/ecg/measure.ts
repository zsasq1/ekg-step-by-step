/**
 * Измерения и расчёты по ЭКГ (формулы из методички и чек-листа).
 */
import { buildLeadBeats } from './leads';
import type { AxisClass, LeadName, MorphParams, Recording } from './model';

export type PaperSpeed = 25 | 50;

/** Секунд в 1 мм плёнки: 25 мм/с → 0,04 с; 50 мм/с → 0,02 с. */
export const secPerMm = (speed: PaperSpeed) => 1 / speed;
/** 1 мВ = 10 мм. */
export const MM_PER_MV = 10;

/** ЧСС = 60 / R-R (с). */
export const hrFromRR = (rrSec: number) => 60 / rrSec;
/** ЧСС по числу больших клеток между R-R: 300/n (25 мм/с) или 600/n (50 мм/с). */
export const hrFromBigSquares = (n: number, speed: PaperSpeed = 25) => (speed === 25 ? 300 : 600) / n;
/** ЧСС по числу маленьких клеток: 1500/n (25 мм/с) или 3000/n (50 мм/с). */
export const hrFromSmallSquares = (n: number, speed: PaperSpeed = 25) => (speed === 25 ? 1500 : 3000) / n;

/** Классификация ЭОС по углу α (методичка, с. 91). */
export function classifyAxis(deg: number): AxisClass {
  let a = ((deg + 180) % 360 + 360) % 360 - 180; // (−180; 180]
  if (a === -180) a = 180;
  if (a >= 0 && a < 30) return 'horizontal';
  if (a >= 30 && a <= 70) return 'normal';
  if (a > 70 && a <= 90) return 'vertical';
  if (a < 0 && a >= -30) return 'left';
  if (a < -30 && a >= -90) return 'sharpLeft';
  if (a > 90 && a <= 120) return 'right';
  if (a > 120) return 'sharpRight';
  return 'indeterminate';
}

export const AXIS_LABEL: Record<AxisClass, string> = {
  normal: 'нормальное положение',
  horizontal: 'горизонтальное положение',
  vertical: 'вертикальное положение',
  left: 'отклонение влево',
  sharpLeft: 'резкое отклонение влево',
  right: 'отклонение вправо',
  sharpRight: 'резкое отклонение вправо',
  indeterminate: 'неопределённое положение',
};

/** Угол ЭОС по алгебраическим суммам QRS в I и aVF. */
export function axisFromLeads(netI: number, netAVF: number): number {
  return (Math.atan2(netAVF / (Math.sqrt(3) / 2), netI) * 180) / Math.PI;
}

export interface QrsAmplitudes {
  /** Высота R (мВ). */
  r: number;
  /** Глубина S или Q (мВ, положительное число). */
  s: number;
  /** Алгебраическая сумма R − S (мВ). */
  net: number;
}

/** Амплитуды QRS одного нормального комплекса в отведении (по оцифрованной форме). */
export function qrsAmplitudes(morph: MorphParams, lead: LeadName): QrsAmplitudes {
  const { beats, qrsDur } = buildLeadBeats(morph, 'normal');
  const waves = beats[lead].qrs;
  let max = 0;
  let min = 0;
  for (let t = -0.02; t <= qrsDur + 0.04; t += 0.001) {
    let v = 0;
    for (const w of waves) {
      const d = t - w.c;
      const s = d < 0 ? w.w1 : w.w2 ?? w.w1;
      v += w.a * Math.exp(-(d * d) / (2 * s * s));
    }
    max = Math.max(max, v);
    min = Math.min(min, v);
  }
  return { r: max, s: -min, net: max + min };
}

/** Интервалы R-R записи (с). */
export function rrIntervals(rec: Recording): number[] {
  const r = rec.beats.filter((b) => b.marks.rPeak !== undefined).map((b) => b.marks.rPeak!);
  const out: number[] = [];
  for (let i = 1; i < r.length; i++) out.push(r[i] - r[i - 1]);
  return out;
}

/** Ритм правильный, если разница между R-R не больше 0,10 с (методичка, с. 90). */
export const isRegular = (rr: number[], tol = 0.1) => (rr.length < 2 ? true : Math.max(...rr) - Math.min(...rr) <= tol + 1e-9);

/** Диапазон ЧСС по наибольшему и наименьшему R-R. */
export function hrRange(rec: Recording): [number, number] {
  const rr = rrIntervals(rec).filter((x) => x > 0.15);
  if (!rr.length) return [0, 0];
  return [Math.round(60 / Math.max(...rr)), Math.round(60 / Math.min(...rr))];
}

/** Формат секунд по-русски: 0.16 → «0,16 с». */
export const fmtSec = (s: number, digits = 2) => `${s.toFixed(digits).replace('.', ',')} с`;
/** Формат числа с запятой. */
export const fmtNum = (x: number, digits = 1) => x.toFixed(digits).replace('.', ',');
