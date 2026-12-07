/* ВРЕМЕННЫЙ файл ревьюера R1 — удалить после прогона. */
import { it } from 'vitest';
import type { Wave } from '..';
const g = (ws: Wave[], t: number) => ws.reduce((v, w) => { const d = t - w.c; const s = d < 0 ? w.w1 : (w.w2 ?? w.w1); return v + w.a * Math.exp(-(d * d) / (2 * s * s)); }, 0);
function width(ws: Wave[], thrMm: number) {
  let on = NaN, off = NaN, peak = 0;
  for (let t = -0.1; t <= 0.4; t += 0.0005) peak = Math.max(peak, Math.abs(g(ws, t)));
  for (let t = -0.1; t <= 0.4; t += 0.0005) if (Math.abs(g(ws, t)) * 10 > thrMm) { if (isNaN(on)) on = t; off = t; }
  // notch depth: min between the two peaks
  return { on: +on.toFixed(3), off: +off.toFixed(3), w: +(off - on).toFixed(3), peakMm: +(peak * 10).toFixed(1) };
}
it('R1: кандидаты', () => {
  const o: string[] = [];
  for (const [name, dur] of [['iLBBB', 0.11], ['LBBB', 0.15]] as const) {
    const k = dur / 0.08;
    for (const main of [1.15, -1.4]) {
      const cur: Wave[] = main > 0
        ? [{ a: main * 0.8, c: 0.035 * k, w1: 0.016 * k, w2: 0.012 * k }, { a: main * (name === 'LBBB' ? 0.92 : 0.6), c: 0.07 * k, w1: 0.012 * k, w2: 0.016 * k }]
        : [{ a: 0.08, c: 0.012 * k, w1: 0.006 * k }, { a: main, c: 0.055 * k, w1: 0.025 * k, w2: 0.02 * k }];
      const prop: Wave[] = main > 0
        ? [{ a: main * 0.8, c: 0.028 * k, w1: 0.01 * k, w2: 0.008 * k }, { a: main * (name === 'LBBB' ? 0.92 : 0.6), c: 0.056 * k, w1: 0.008 * k, w2: 0.011 * k }]
        : [{ a: 0.08, c: 0.01 * k, w1: 0.005 * k }, { a: main, c: 0.042 * k, w1: 0.016 * k, w2: 0.014 * k }];
      // notch
      let notch = '';
      if (main > 0) { let mn = 9; for (let t = 0.028 * k; t <= 0.056 * k; t += 0.0005) mn = Math.min(mn, g(prop, t)); notch = ` notch-min ${(mn * 10).toFixed(1)} мм`; }
      o.push(`${name} main ${main}: current ${JSON.stringify(width(cur, 0.5))} | proposed ${JSON.stringify(width(prop, 0.5))} thr0.3 ${JSON.stringify(width(prop, 0.3))}${notch}`);
    }
  }
  // V2 QS
  const qs: Wave[] = [{ a: -0.75, c: 0.036, w1: 0.017, w2: 0.02 }];
  o.push(`QS V2: ${JSON.stringify(width(qs, 0.5))}`);
  // rS в I для правограммы
  const rs: Wave[] = [{ a: 0.15, c: 0.016, w1: 0.007, w2: 0.006 }, { a: -0.52, c: 0.042, w1: 0.011, w2: 0.013 }];
  let mx = 0, mn = 0; for (let t = -0.05; t < 0.2; t += 0.0005) { const v = g(rs, t); mx = Math.max(mx, v); mn = Math.min(mn, v); }
  o.push(`rS I: r ${(mx * 10).toFixed(1)} S ${(mn * 10).toFixed(1)} net ${((mx + mn) * 10).toFixed(1)} ${JSON.stringify(width(rs, 0.5))}`);
  console.log(o.join('\n'));
});
