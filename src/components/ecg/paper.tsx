/**
 * Низкоуровневые SVG-примитивы ЭКГ-бумаги. Система координат — миллиметры.
 * 1 мм = 1 маленькая клетка; 5 мм = большая клетка. 10 мм = 1 мВ.
 */
import type { LeadName, Recording } from '../../ecg';
import type { PaperSpeed } from '../../ecg/measure';

export const MM_PER_MV = 10;

/** Определения паттернов сетки (уникальный префикс id на экземпляр). */
/** u — сколько мм приходится на 1 CSS-пиксель (чтобы толщина линий не зависела от масштаба). */
export function PaperDefs({ id, u = 0.26 }: { id: string; u?: number }) {
  const minor = Math.min(0.12, 0.55 * u);
  const major = Math.min(0.24, 1.1 * u);
  return (
    <defs>
      <pattern id={`${id}-minor`} width="1" height="1" patternUnits="userSpaceOnUse">
        <path d="M 1 0 L 0 0 0 1" fill="none" stroke="var(--paper-minor)" strokeWidth={minor} />
      </pattern>
      <pattern id={`${id}-major`} width="5" height="5" patternUnits="userSpaceOnUse">
        <rect width="5" height="5" fill={`url(#${id}-minor)`} />
        <path d="M 5 0 L 0 0 0 5" fill="none" stroke="var(--paper-major)" strokeWidth={major} />
      </pattern>
    </defs>
  );
}

export function PaperGrid({ id, x = 0, y = 0, width, height }: { id: string; x?: number; y?: number; width: number; height: number }) {
  return (
    <>
      <rect x={x} y={y} width={width} height={height} fill="var(--paper-bg)" />
      <rect x={x} y={y} width={width} height={height} fill={`url(#${id}-major)`} />
    </>
  );
}

/** Калибровочный импульс 1 мВ (10 мм высотой, 5 мм шириной). */
export function CalibrationPulse({ x, baseline, width = 5 }: { x: number; baseline: number; width?: number }) {
  const h = MM_PER_MV;
  const d = `M ${x} ${baseline} h 1 v ${-h} h ${width - 2} v ${h} h 1`;
  return <path d={d} fill="none" stroke="var(--trace)" strokeWidth={1.3} vectorEffect="non-scaling-stroke" strokeLinejoin="miter" />;
}

/** SVG-путь кривой отведения на отрезке [t0, t1]. */
export function tracePath(
  rec: Recording,
  lead: LeadName,
  t0: number,
  t1: number,
  speed: PaperSpeed,
  x0: number,
  baseline: number,
): string {
  const buf = rec.trace(lead);
  const fs = rec.fs;
  const i0 = Math.max(0, Math.floor(t0 * fs));
  const i1 = Math.min(buf.length - 1, Math.ceil(t1 * fs));
  // ~0.25 мм по горизонтали между точками достаточно для плавной кривой
  const step = Math.max(1, Math.floor((fs / speed) * 0.2));
  let d = '';
  for (let i = i0; i <= i1; i += step) {
    const x = x0 + (i / fs - t0) * speed;
    const y = baseline - buf[i] * MM_PER_MV;
    d += (i === i0 ? 'M' : 'L') + x.toFixed(2) + ' ' + y.toFixed(2);
  }
  return d;
}

/** Диапазон амплитуд (мВ) отведения на отрезке, с запасом. */
export function autoRange(rec: Recording, lead: LeadName, t0: number, t1: number, min: [number, number] = [-1, 1.4]): [number, number] {
  const buf = rec.trace(lead);
  let lo = min[0];
  let hi = min[1];
  for (let i = Math.max(0, Math.floor(t0 * rec.fs)); i < Math.min(buf.length, t1 * rec.fs); i++) {
    if (buf[i] < lo) lo = buf[i];
    if (buf[i] > hi) hi = buf[i];
  }
  // округляем до 0,5 мВ (= большая клетка)
  return [Math.floor((lo - 0.15) * 2) / 2, Math.ceil((hi + 0.15) * 2) / 2];
}
