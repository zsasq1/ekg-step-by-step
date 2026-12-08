/** Разбор шага «на этой ЭКГ»: есть на каждом шаге каждого пресета, номера пометок совпадают с пунктами, вывод не спорит с ответом. */
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../../ecg/presets';
import { explainStep } from './explain';
import { STEPS } from './trainer';

describe('explainStep', () => {
  for (const p of PRESETS) {
    it(`${p.id}: пункты и пометки на всех шагах`, () => {
      for (const st of STEPS) {
        const e = explainStep(st.id, p);
        const where = `${p.id}/${st.id}`;
        expect(e.items.length, where).toBeGreaterThan(0);
        expect(e.items.length, where).toBeLessThanOrEqual(5);
        for (const t of e.items) {
          expect(t.trim().length, where).toBeGreaterThan(0);
          expect(t, where).not.toMatch(/NaN|undefined|Infinity/);
        }
        for (const m of e.marks) {
          expect(m.n, where).toBeGreaterThanOrEqual(1);
          expect(m.n, where).toBeLessThanOrEqual(e.items.length);
          if (m.kind === 'point') {
            expect(m.t, where).toBeGreaterThanOrEqual(0);
            expect(m.t, where).toBeLessThanOrEqual(10);
            expect(Number.isFinite(m.mv), where).toBe(true);
          } else {
            expect(m.a, where).toBeGreaterThanOrEqual(0);
            expect(m.b, where).toBeGreaterThan(m.a);
            expect(m.b, where).toBeLessThanOrEqual(10);
            expect(m.label, where).not.toMatch(/NaN|undefined/);
          }
        }
        for (const c of e.cells) {
          expect(c.n, where).toBeGreaterThanOrEqual(1);
          expect(c.n, where).toBeLessThanOrEqual(e.items.length);
          expect(c.tag.length, where).toBeGreaterThan(0);
        }
      }
    });

    it(`${p.id}: вывод о регулярности и ЧСС совпадает с ответом`, () => {
      const reg = explainStep('regular', p).items.join(' ');
      if (p.meta.regular) {
        expect(reg).toMatch(/правильный/);
        expect(reg).not.toMatch(/неправильный/);
      } else expect(reg).toMatch(/неправильный/);

      const hr = explainStep('hr', p).items.join(' ');
      const est = hr.match(/≈ (\d+) в мин →/);
      if (est && p.meta.regular) {
        const [lo, hi] = p.meta.hr;
        const v = Number(est[1]);
        expect(v, hr).toBeGreaterThanOrEqual(lo - 8);
        expect(v, hr).toBeLessThanOrEqual(hi + 8);
      }
    });
  }
});
