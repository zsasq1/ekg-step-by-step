import { describe, expect, it } from 'vitest';
import {
  axisFromLeads,
  buildLeadBeats,
  classifyAxis,
  generate,
  hrFromBigSquares,
  hrFromRR,
  isRegular,
  premature,
  qrsAmplitudes,
  rrIntervals,
  afib,
  wenckebach,
  type Preset,
} from '..';
import { getPreset } from '../presets';

const mk = (over: Partial<Preset>): Preset => ({ ...getPreset('normal'), ...over });

describe('формулы', () => {
  it('ЧСС', () => {
    expect(hrFromRR(0.8)).toBe(75);
    expect(hrFromBigSquares(4, 25)).toBe(75);
    expect(hrFromBigSquares(8, 50)).toBe(75);
  });
  it('классификация ЭОС по методичке', () => {
    expect(classifyAxis(15)).toBe('horizontal');
    expect(classifyAxis(50)).toBe('normal');
    expect(classifyAxis(80)).toBe('vertical');
    expect(classifyAxis(-20)).toBe('left');
    expect(classifyAxis(-45)).toBe('sharpLeft');
    expect(classifyAxis(105)).toBe('right');
    expect(classifyAxis(150)).toBe('sharpRight');
  });
  it('регулярность: разница R-R ≤ 0,10 с', () => {
    expect(isRegular([0.8, 0.85, 0.9])).toBe(true);
    expect(isRegular([0.7, 0.85, 0.95])).toBe(false);
  });
});

describe('отведения от конечностей', () => {
  it('закон Эйнтховена: II = I + III', () => {
    for (const axis of [-60, -20, 30, 60, 100, 150]) {
      const { beats } = buildLeadBeats({ axis });
      beats.II.qrs.forEach((w, i) => expect(w.a).toBeCloseTo(beats.I.qrs[i].a + beats.III.qrs[i].a, 6));
    }
  });
  it('норма: RII > RI > RIII', () => {
    const m = { axis: 50 };
    const [i, ii, iii] = (['I', 'II', 'III'] as const).map((l) => qrsAmplitudes(m, l).net);
    expect(ii).toBeGreaterThan(i);
    expect(i).toBeGreaterThan(iii);
  });
  // Чек-лист: «из высоты R вычитаем S — итоговая величина обозначена как R» → сравниваем net = R − S.
  it('отклонение влево: RI > RII > RIII, SIII > RIII', () => {
    const m = { axis: -40 };
    const I = qrsAmplitudes(m, 'I');
    const II = qrsAmplitudes(m, 'II');
    const III = qrsAmplitudes(m, 'III');
    expect(I.net).toBeGreaterThan(II.net);
    expect(II.net).toBeGreaterThan(III.net);
    expect(III.s).toBeGreaterThan(III.r);
  });
  it('отклонение вправо: RIII > RII > RI, SI > RI', () => {
    const m = { axis: 115 };
    const I = qrsAmplitudes(m, 'I');
    const II = qrsAmplitudes(m, 'II');
    const III = qrsAmplitudes(m, 'III');
    expect(III.net).toBeGreaterThan(II.net);
    expect(II.net).toBeGreaterThan(I.net);
    expect(I.s).toBeGreaterThan(I.r);
  });
  it('ось восстанавливается по I и aVF', () => {
    for (const axis of [-40, 20, 60, 110]) {
      const m = { axis };
      const deg = axisFromLeads(qrsAmplitudes(m, 'I').net, qrsAmplitudes(m, 'aVF').net);
      expect(Math.abs(deg - axis)).toBeLessThan(15);
    }
  });
  it('P положительный во II и отрицательный в aVR при синусовом ритме', () => {
    const rec = generate(getPreset('normal'), { duration: 3 });
    const b = rec.beats.find((x) => x.marks.pOn! > 0.3)!;
    const tp = (b.marks.pOn! + b.marks.pOff!) / 2;
    expect(rec.sample('II', tp)).toBeGreaterThan(0.08);
    expect(rec.sample('aVR', tp)).toBeLessThan(-0.05);
  });
});

describe('грудные отведения', () => {
  it('норма: R растёт V1→V4, переходная зона V3', () => {
    const r = (['V1', 'V2', 'V3', 'V4'] as const).map((l) => qrsAmplitudes({}, l).r);
    expect(r[0]).toBeLessThan(r[1] + 0.05);
    expect(r[1]).toBeLessThan(r[3]);
    const v3 = qrsAmplitudes({}, 'V3');
    expect(Math.abs(v3.r - v3.s)).toBeLessThan(0.35);
  });
  it('ГЛЖ: Sv1 + Rv5 > 35 мм и Rv5 > 25 мм', () => {
    const m = { hypertrophy: ['LV' as const], axis: -15 };
    const sv1 = qrsAmplitudes(m, 'V1').s;
    const rv5 = qrsAmplitudes(m, 'V5').r;
    expect((sv1 + rv5) * 10).toBeGreaterThan(35);
    expect(rv5 * 10).toBeGreaterThan(25);
  });
  it('ГПЖ: Rv1 ≥ 7 мм, Rv1 + Sv6 > 10,5 мм', () => {
    const m = { hypertrophy: ['RV' as const], axis: 115 };
    const rv1 = qrsAmplitudes(m, 'V1').r;
    const sv6 = qrsAmplitudes(m, 'V6').s;
    expect(rv1 * 10).toBeGreaterThanOrEqual(7);
    expect((rv1 + sv6) * 10).toBeGreaterThan(10.5);
  });
  it('низкий вольтаж: RI + RII + RIII < 15 мм', () => {
    const m = { qrsScale: 0.38 };
    const sum = (['I', 'II', 'III'] as const).reduce((s, l) => s + qrsAmplitudes(m, l).r, 0);
    expect(sum * 10).toBeLessThan(15);
  });
});

describe('ритмы', () => {
  it('ЖЭ: полная компенсаторная пауза = 2 RR', () => {
    const rec = generate(mk({ rhythm: premature({ rate: 75, pattern: 'NNNV' }) }), { duration: 10 });
    const q = rec.beats.filter((b) => b.qrsOn !== undefined);
    const i = q.findIndex((b, k) => k > 0 && b.vKind === 'pvc');
    const before = q[i].qrsOn! - q[i - 1].qrsOn!;
    const after = q[i + 1].qrsOn! - q[i].qrsOn!;
    expect(before + after).toBeCloseTo(2 * 0.8, 2);
  });
  it('НЖЭ: неполная компенсаторная пауза (< 2 RR)', () => {
    const rec = generate(mk({ rhythm: premature({ rate: 75, pattern: 'NNNA' }) }), { duration: 10 });
    const q = rec.beats.filter((b) => b.qrsOn !== undefined);
    const i = q.findIndex((b, k) => k > 0 && b.pKind === 'ectopic');
    const sum = q[i + 1].qrsOn! - q[i - 1].qrsOn!;
    expect(sum).toBeLessThan(2 * 0.8 - 0.05);
  });
  it('Мобитц I: PQ удлиняется до выпадения QRS', () => {
    const rec = generate(mk({ rhythm: wenckebach({ rate: 80 }) }), { duration: 10 });
    const seq = rec.beats.filter((b) => b.pOn !== undefined && b.pOn > 0).map((b) => (b.qrsOn !== undefined ? b.qrsOn - b.pOn! : null));
    const drop = seq.indexOf(null);
    expect(drop).toBeGreaterThan(0);
    const run = seq.slice(drop + 1, drop + 4) as number[];
    expect(run[1]).toBeGreaterThan(run[0]);
    expect(run[2]).toBeGreaterThan(run[1]);
    expect(seq[drop + 4]).toBeNull();
  });
  it('ФП: R-R нерегулярны (разброс > 0,10 с)', () => {
    const rec = generate(mk({ rhythm: afib({ ventRate: 100 }) }), { duration: 10 });
    expect(isRegular(rrIntervals(rec))).toBe(false);
  });
});

describe('ось, измеренная по R − S, совпадает с заданной', () => {
  it.each([-60, -30, -10, 0, 15, 30, 50, 70, 80, 90, 110, 150])('α = %i°', (a) => {
    const deg = axisFromLeads(qrsAmplitudes({ axis: a }, 'I').net, qrsAmplitudes({ axis: a }, 'aVF').net);
    expect(Math.abs(deg - a)).toBeLessThan(1);
  });
});

/** Видимая ширина QRS по крутизне кривой (как её мерил бы студент): от отрыва от изолинии до выхода на ST. */
function visibleQrs(id: string, lead: 'V1' | 'V6'): number {
  const rec = generate(getPreset(id), { duration: 6 });
  const b = rec.beats.find((x) => x.qrsOn !== undefined && x.qrsOn > 1)!;
  const fs = rec.fs;
  const tr = rec.trace(lead);
  let i0 = Math.round((b.marks.pOff! + 0.01) * fs);
  while (Math.abs(tr[i0]) < 0.05) i0++;
  let last = Math.round(b.marks.qrsOn! * fs);
  for (let i = last; i < Math.round(b.marks.tOn! * fs); i++) if (Math.abs(tr[i + 1] - tr[i]) * fs > 2) last = i;
  return (last - i0) / fs;
}

describe('блокады ножек: видимая ширина QRS соответствует методичке (с. 102)', () => {
  it.each(['irbbb', 'ilbbb'])('%s — неполная: 0,10–0,12 с', (id) => {
    for (const lead of ['V1', 'V6'] as const) expect(visibleQrs(id, lead)).toBeLessThanOrEqual(0.12);
    expect(Math.max(visibleQrs(id, 'V1'), visibleQrs(id, 'V6'))).toBeGreaterThanOrEqual(0.1);
  });
  it.each(['rbbb', 'lbbb'])('%s — полная: > 0,12 с', (id) => {
    expect(Math.max(visibleQrs(id, 'V1'), visibleQrs(id, 'V6'))).toBeGreaterThan(0.12);
  });
});
