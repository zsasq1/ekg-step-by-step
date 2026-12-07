/* ВРЕМЕННЫЙ файл ревьюера R1 — удалить после прогона. */
import { it } from 'vitest';
import { generate, getPreset } from '..';
import type { LeadName } from '..';
it('R1: трассы', () => {
  const o: string[] = [];
  const cases: Array<[string, LeadName[]]> = [
    ['normal', ['V6', 'V1', 'II']], ['ilbbb', ['V1', 'V6', 'I']], ['lbbb', ['V1', 'V6', 'I']], ['irbbb', ['V1', 'V6']], ['rbbb', ['V1', 'V6']], ['wpw', ['II', 'V5']], ['clc', ['II']],
    ['axis-right', ['I']], ['rvh', ['I']], ['mi-anterior-acute', ['V2', 'V3', 'V4', 'III']], ['angina-st-depression', ['V5']], ['mi-non-q', ['V5']], ['mi-anterior-hyperacute', ['V2', 'III']], ['lvh-strain', ['V5']],
  ];
  for (const [id, leads] of cases) {
    const rec = generate(getPreset(id), { duration: 6 });
    const b = rec.beats.find((x) => x.qrsOn !== undefined && x.qrsOn > 2)!;
    const m = b.marks;
    o.push(`\n## ${id} pOn ${b.pOn?.toFixed(3)} qrsOn ${m.qrsOn!.toFixed(3)} qrsOff(+${(m.qrsOff! - m.qrsOn!).toFixed(3)}) tOn(+${(m.tOn! - m.qrsOn!).toFixed(3)}) tPeak(+${(m.tPeak! - m.qrsOn!).toFixed(3)}) tOff(+${(m.tOff! - m.qrsOn!).toFixed(3)})`);
    for (const l of leads) {
      const vals: string[] = [];
      const t0 = (b.pOn ?? m.qrsOn!) - 0.02;
      for (let t = t0; t <= m.qrsOn! + 0.3; t += 0.01) vals.push(`${Math.round((t - m.qrsOn!) * 1000)}:${(rec.sample(l, t) * 10).toFixed(1)}`);
      o.push(`  ${l}: ${vals.join(' ')}`);
    }
  }
  console.log(o.join('\n'));
});
