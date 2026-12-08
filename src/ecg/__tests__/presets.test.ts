/** Проверка всех пресетов реестра: генерация без ошибок, ЧСС и регулярность совпадают с meta. */
import { describe, expect, it } from 'vitest';
import { generate, hrRange, isRegular, rrIntervals, ALL_LEADS } from '..';
import { axisFromLeads, classifyAxis, qrsAmplitudes } from '../measure';
import { PRESETS } from '../presets';

describe.each(PRESETS.map((p) => [p.id, p] as const))('пресет %s', (_id, preset) => {
  const rec = generate(preset, { duration: 10 });
  it('сигнал конечный во всех отведениях', () => {
    for (const lead of ALL_LEADS) {
      const tr = rec.trace(lead);
      expect(tr.every((v) => Number.isFinite(v))).toBe(true);
      expect(Math.max(...tr.map(Math.abs))).toBeLessThan(5);
    }
  });
  const hasBeats = rec.beats.some((b) => b.qrsOn !== undefined);
  it.runIf(hasBeats)('ЧСС попадает в meta.hr (±6)', () => {
    const [lo, hi] = hrRange(rec);
    expect(lo).toBeGreaterThanOrEqual(preset.meta.hr[0] - 6);
    expect(hi).toBeLessThanOrEqual(preset.meta.hr[1] + 6);
  });
  it.runIf(hasBeats)('регулярность совпадает с meta.regular', () => {
    expect(isRegular(rrIntervals(rec).filter((x) => x > 0.15))).toBe(preset.meta.regular);
  });
  it('ключевые отведения и заключение заданы', () => {
    expect(preset.keyLeads.length).toBeGreaterThan(0);
    expect(preset.meta.conclusion.length).toBeGreaterThan(10);
  });
  it('класс ЭОС по R − S в I и aVF совпадает с meta.axis', () => {
    if (preset.meta.axis === 'indeterminate') return;
    const deg = axisFromLeads(qrsAmplitudes(preset.morph, 'I').net, qrsAmplitudes(preset.morph, 'aVF').net);
    expect(classifyAxis(deg)).toBe(preset.meta.axis);
  });
});

describe('крупный просмотр отведения показывает ту же запись, что и 12 отведений', () => {
  // Ecg12Lead генерирует 10,5 с, LeadViewer (через EcgStrip) — 11 с: первые 10 с должны совпадать
  it.each(PRESETS.map((p) => [p.id, p] as const))('%s', (_id, p) => {
    for (const seed of [undefined, 7]) {
      const a = generate(p, { duration: 10.5, seed });
      const b = generate(p, { duration: 11, seed });
      for (let t = 0; t < 10; t += 0.05) {
        expect(b.sample('II', t)).toBeCloseTo(a.sample('II', t), 6);
        expect(b.sample('V1', t)).toBeCloseTo(a.sample('V1', t), 6);
      }
    }
  });
});
