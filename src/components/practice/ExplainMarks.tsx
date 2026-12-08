import type { CSSProperties } from 'react';
import type { StripGeometry } from '../ecg/EcgStrip';
import type { ExplainMark } from './explain';
import s from './ExplainMarks.module.css';

/**
 * Пометки разбора на полосе ритма: номер (как у пункта в тексте) + короткая подпись.
 *  • point — «булавка» к точке на кривой (вверх от положительных зубцов, вниз от отрицательных);
 *  • span — скобка под кривой с пунктирными границами (R-R, PQ, QRS…).
 * Все размеры — в CSS px через g.px(), поэтому подписи читаются на любом масштабе.
 */

const H = 18; // высота пилюли
const FS = 11; // шрифт подписи
const GAP = 4;
const SPAN_TOP = 8; // от верха зоны скобок до линии скобки
const SPAN_ROW = 22;
const DOWN_ROOM = 32;
/** Самый мелкий масштаб плёнки (px на мм) — по нему заранее раскладываем скобки по рядам. */
const MIN_SCALE = 2.4;

const pillW = (label: string | undefined) => (label ? H + 3 + label.length * FS * 0.6 + 8 : H);

type Span = Extract<ExplainMark, { kind: 'span' }>;
type Point = Extract<ExplainMark, { kind: 'point' }>;

/** Ряды подписей скобок: соседние подписи не должны налезать друг на друга. */
function spanRows(spans: Span[]): number[] {
  const order = spans.map((m, i) => i).sort((i, j) => spans[i].a + spans[i].b - (spans[j].a + spans[j].b));
  const rows: number[] = new Array(spans.length).fill(0);
  const ends: number[] = []; // правый край последней подписи в ряду, с
  for (const i of order) {
    const m = spans[i];
    const half = pillW(`${m.label}`) / 2 / MIN_SCALE / 25 + 0.02;
    const mid = (m.a + m.b) / 2;
    let r = ends.findIndex((e) => e <= mid - half);
    if (r < 0) r = ends.length < 2 ? ends.length : ends.indexOf(Math.min(...ends));
    rows[i] = r;
    ends[r] = mid + half;
  }
  return rows;
}

const isDown = (m: Point) => m.mv < -0.05;

/** Сколько места (CSS px) нужно сверху и снизу плёнки под пометки. */
export function explainPad(marks: ExplainMark[]): { top: number; bottom: number } {
  const points = marks.filter((m): m is Point => m.kind === 'point');
  const spans = marks.filter((m): m is Span => m.kind === 'span');
  const rows = spans.length ? Math.max(...spanRows(spans)) + 1 : 0;
  return {
    top: points.some((m) => !isDown(m)) ? 16 : 0,
    bottom: (points.some(isDown) ? DOWN_ROOM : 0) + (rows ? SPAN_TOP + 4 + rows * SPAN_ROW : 0),
  };
}

export function ExplainMarks({ g, marks }: { g: StripGeometry; marks: ExplainMark[] }) {
  const { px } = g;
  const inView = (t: number) => t >= g.t0 - 1e-6 && t <= g.t1 + 1e-6;
  const spans = marks.filter((m): m is Span => m.kind === 'span' && inView(m.a) && inView(m.b));
  const points = marks.filter((m): m is Point => m.kind === 'point' && inView(m.t));
  const rows = spanRows(spans);
  const nRows = spans.length ? Math.max(...rows) + 1 : 0;
  const spanZone = g.height - (nRows ? px(SPAN_TOP + 4 + nRows * SPAN_ROW) : 0);
  const pointFloor = spanZone;
  const xMin = g.x0 + px(2);
  const xMax = g.width - px(2);
  const clampX = (cx: number, w: number) => Math.min(xMax - w / 2, Math.max(xMin + w / 2, cx));
  const order = [...new Set(marks.map((m) => m.n))].sort((a, b) => a - b);
  const delay = (n: number): CSSProperties => ({ ['--i' as string]: order.indexOf(n) });

  // ── Булавки: раскладываем слева направо, сдвигая вправо, если подписи налезают
  const placed: Array<{ left: number; right: number; top: number }> = [];
  const pins = [...points]
    .sort((a, b) => a.t - b.t)
    .map((m) => {
      const w = pillW(m.label);
      const ax = g.x(m.t);
      const ay = g.y(m.mv);
      const ring = px(5);
      /** Крайние точки кривой под подписью шириной w с центром cx — подпись не должна закрывать зубцы. */
      const extent = (cx: number) => {
        let hi = m.mv;
        let lo = m.mv;
        const ta = Math.max(g.t0, g.tAt(cx - px(w) / 2 - px(GAP)));
        const tb = Math.min(g.t1, g.tAt(cx + px(w) / 2 + px(GAP)));
        for (let t = ta; t <= tb; t += 0.004) {
          const v = g.rec.sample(g.lead, t);
          if (v > hi) hi = v;
          if (v < lo) lo = v;
        }
        return { hi, lo };
      };
      const place = (cx: number, wantDown: boolean) => {
        const { hi, lo } = extent(cx);
        const up = Math.max(px(2), Math.min(ay - ring - px(6), g.y(hi) - px(5)) - px(H));
        const down = Math.min(Math.max(ay + ring + px(6), g.y(lo) + px(5)), pointFloor - px(H) - px(2));
        if (!wantDown) return up + px(H) <= ay - ring ? up : down;
        return down >= ay + ring ? down : up;
      };
      let cx = clampX(ax, px(w));
      let top = place(cx, isDown(m));
      for (const p of placed) {
        const overlapY = top < p.top + px(H) && top + px(H) > p.top;
        if (overlapY && cx - px(w) / 2 < p.right + px(GAP) && cx + px(w) / 2 > p.left - px(GAP)) {
          cx = clampX(p.right + px(GAP) + px(w) / 2, px(w));
          top = place(cx, top > ay);
        }
      }
      placed.push({ left: cx - px(w) / 2, right: cx + px(w) / 2, top });
      return { m, w, ax, ay, ring, top, cx };
    });

  return (
    <g className={s.root} aria-hidden="true">
      {spans.map((m, i) => {
        const a = g.x(m.a);
        const b = g.x(m.b);
        const yb = spanZone + px(SPAN_TOP);
        const w = pillW(m.label);
        const cx = clampX((a + b) / 2, px(w));
        const top = yb + px(4) + rows[i] * px(SPAN_ROW);
        return (
          <g key={`s${i}`} className={s.mark} style={delay(m.n)} data-explain-n={m.n}>
            <line x1={a} x2={a} y1={px(2)} y2={yb} className={s.guide} />
            <line x1={b} x2={b} y1={px(2)} y2={yb} className={s.guide} />
            <line x1={a} x2={b} y1={yb} y2={yb} className={s.bracket} />
            <line x1={a} x2={a} y1={yb - px(4)} y2={yb + px(4)} className={s.bracket} />
            <line x1={b} x2={b} y1={yb - px(4)} y2={yb + px(4)} className={s.bracket} />
            <Pill x={cx - px(w) / 2} y={top} w={w} n={m.n} label={m.label} px={px} />
          </g>
        );
      })}
      {pins.map(({ m, w, ax, ay, ring, top, cx }, i) => {
        const above = top + px(H) <= ay;
        return (
          <g key={`p${i}`} className={s.mark} style={delay(m.n)} data-explain-n={m.n}>
            <line x1={ax} y1={above ? ay - ring : ay + ring} x2={cx} y2={above ? top + px(H) : top} className={s.stem} />
            <circle cx={ax} cy={ay} r={ring} className={s.ring} />
            <Pill x={cx - px(w) / 2} y={top} w={w} n={m.n} label={m.label} px={px} />
          </g>
        );
      })}
    </g>
  );
}

function Pill({ x, y, w, n, label, px }: { x: number; y: number; w: number; n: number; label?: string; px: (n: number) => number }) {
  const r = px(H / 2);
  const cy = y + r;
  return (
    <g>
      {label && <rect x={x} y={y} width={px(w)} height={px(H)} rx={r} className={s.pill} />}
      <circle cx={x + r} cy={cy} r={r - px(label ? 2 : 0)} className={s.num} />
      <text x={x + r} y={cy + px(3.8)} fontSize={px(FS)} textAnchor="middle" className={s.numText}>
        {n}
      </text>
      {label && (
        <text x={x + px(H + 3)} y={cy + px(3.9)} fontSize={px(FS)} className={s.label}>
          {label}
        </text>
      )}
    </g>
  );
}
