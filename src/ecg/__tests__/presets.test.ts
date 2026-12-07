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
