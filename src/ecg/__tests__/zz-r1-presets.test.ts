/* ВРЕМЕННЫЙ файл ревьюера R1 — удалить после прогона. */
import { it } from 'vitest';
import {
  ALL_LEADS,
  DEFAULT_ECTOPIC,
  PRESETS,
  axisFromLeads,
  buildLeadBeats,
  buildPWaves,
  classifyAxis,
  generate,
  getPreset,
  hrRange,
  isRegular,
  mulberry32,
  pDuration,
  qrsAmplitudes,
  rrIntervals,
} from '..';
import type { LeadName, Preset, Wave } from '..';

const g = (ws: Wave[], t: number) =>
  ws.reduce((v, w) => {
    const d = t - w.c;
    const s = d < 0 ? w.w1 : (w.w2 ?? w.w1);
    return v + w.a * Math.exp(-(d * d) / (2 * s * s));
  }, 0);
const f2 = (x: number | undefined) => (x === undefined ? '—' : x.toFixed(2));
const f3 = (x: number | undefined) => (x === undefined ? '—' : x.toFixed(3));
const mm = (mv: number) => (mv * 10).toFixed(1);

function qrsInfo(ws: Wave[], thr = 0.01) {
  const pts: Array<[number, number]> = [];
  for (let t = -0.08; t <= 0.4; t += 0.0005) pts.push([t, g(ws, t)]);
  const iOn = pts.findIndex((p) => Math.abs(p[1]) > thr);
  let iOff = pts.length - 1;
  while (iOff > 0 && Math.abs(pts[iOff][1]) <= thr) iOff--;
  const on = iOn >= 0 ? pts[iOn][0] : 0;
  const off = pts[iOff][0];
  const r = Math.max(0, ...pts.map((p) => p[1]));
  const s = -Math.min(0, ...pts.map((p) => p[1]));
  let q = 0;
  let qDur = 0;
  if (iOn >= 0 && pts[iOn][1] < 0) {
    let i = iOn;
    while (i < pts.length && pts[i][1] < 0) {
      q = Math.min(q, pts[i][1]);
      i++;
    }
    qDur = pts[Math.min(i, pts.length - 1)][0] - on;
  }
  const ext: string[] = [];
  for (let i = 1; i < pts.length - 1; i++) {
    const v = pts[i][1];
    if (Math.abs(v) < 0.03) continue;
    if ((v > 0 && v > pts[i - 1][1] && v >= pts[i + 1][1]) || (v < 0 && v < pts[i - 1][1] && v <= pts[i + 1][1]))
      ext.push(`${v > 0 ? '+' : ''}${mm(v)}@${Math.round(pts[i][0] * 1000)}`);
  }
  // время от начала до вершины R (ВВО) и до 50 % R (дельта)
  const iR = pts.reduce((bi, p, i) => (p[1] > pts[bi][1] ? i : bi), 0);
  const tR = pts[iR][0] - on;
  const i50 = pts.findIndex((p) => p[1] > 0.5 * r);
  const t50 = i50 >= 0 ? pts[i50][0] - on : NaN;
  return { on, off, dur: off - on, r, s, q: -q, qDur, ext: ext.join(' '), tR, t50 };
}

function qrsWidth(morph: Preset['morph'], vKind: any = 'normal', thr = 0.01) {
  const set = buildLeadBeats(morph, vKind);
  let on = 1;
  let off = -1;
  for (const l of ALL_LEADS) {
    const i = qrsInfo(set.beats[l].qrs, thr);
    on = Math.min(on, i.on);
    off = Math.max(off, i.off);
  }
  return { declared: set.qrsDur, measured: off - on };
}

function pInfo(morph: Preset['morph'], kind: any, lead: LeadName) {
  const ws = buildPWaves(morph, kind)[lead];
  const pts: Array<[number, number]> = [];
  for (let t = -0.05; t <= 0.25; t += 0.0005) pts.push([t, g(ws, t)]);
  const thr = 0.005;
  const iOn = pts.findIndex((p) => Math.abs(p[1]) > thr);
  let iOff = pts.length - 1;
  while (iOff > 0 && Math.abs(pts[iOff][1]) <= thr) iOff--;
  const max = Math.max(0, ...pts.map((p) => p[1]));
  const min = Math.min(0, ...pts.map((p) => p[1]));
  let peaks = 0;
  for (let i = 1; i < pts.length - 1; i++) if (pts[i][1] > 0.02 && pts[i][1] > pts[i - 1][1] && pts[i][1] >= pts[i + 1][1]) peaks++;
  let pos = 0;
  let neg = 0;
  for (const p of pts) (p[1] > 0 ? (pos += p[1]) : (neg += p[1]));
  return { max, min, dur: iOn >= 0 ? pts[iOff][0] - pts[iOn][0] : 0, peaks, posArea: pos * 0.0005, negArea: -neg * 0.0005 };
}

function stt(rec: ReturnType<typeof generate>, lead: LeadName) {
  const b = rec.beats.find((x) => x.qrsOn !== undefined && x.qrsOn > 2 && (x.vKind ?? 'normal') === 'normal') ?? rec.beats.find((x) => x.qrsOn !== undefined && x.qrsOn > 1)!;
  if (!b) return { st40: 0, st80: 0, tMax: 0, tMin: 0, b0: 0 };
  const m = b.marks;
  const b0 = rec.sample(lead, m.qrsOn! - 0.008);
  const j = m.qrsOff!;
  const st40 = rec.sample(lead, j + 0.04) - b0;
  const st80 = rec.sample(lead, j + 0.08) - b0;
  let tMax = -9;
  let tMin = 9;
  for (let t = m.tOn!; t <= m.tOff!; t += 0.002) {
    const v = rec.sample(lead, t) - b0;
    tMax = Math.max(tMax, v);
    tMin = Math.min(tMin, v);
  }
  return { st40, st80, tMax, tMin, b0 };
}

const out: string[] = [];
const log = (s: string) => out.push(s);

it('R1: численная сверка пресетов', () => {
  for (const p of PRESETS) {
    const rec = generate(p, { duration: 12 });
    const rr = rrIntervals(rec).filter((x) => x > 0.15);
    const hr = rr.length ? hrRange(rec) : [0, 0];
    const reg = rr.length ? isRegular(rr) : true;
    const axDeg = axisFromLeads(qrsAmplitudes(p.morph, 'I').net, qrsAmplitudes(p.morph, 'aVF').net);
    const pq = rec.beats.filter((b) => b.pOn !== undefined && b.qrsOn !== undefined && b.qrsOn > b.pOn!).map((b) => b.qrsOn! - b.pOn!);
    const pqU = [...new Set(pq.map((x) => x.toFixed(3)))].slice(0, 8);
    const w = qrsWidth(p.morph);
    const pk = rec.beats.find((b) => b.pOn !== undefined)?.pKind ?? 'sinus';
    const pdur = rec.beats.some((b) => b.pOn !== undefined) ? pDuration(p.morph, pk as any) : undefined;
    const vk = [...new Set(rec.beats.map((b) => b.vKind ?? (b.qrsOn !== undefined ? 'normal' : '-')))].join(',');
    const pCount = rec.beats.filter((b) => b.pOn !== undefined).length;
    const qCount = rec.beats.filter((b) => b.qrsOn !== undefined).length;
    log(
      `\n### ${p.id} | meta hr ${p.meta.hr.join('–')} reg ${p.meta.regular} axis ${p.meta.axis}(${p.meta.axisDeg ?? '-'}) | ` +
        `measured hr ${hr.join('–')} reg ${reg} axis ${axDeg.toFixed(0)}° ${classifyAxis(axDeg)} | RR ${f2(Math.min(...rr))}–${f2(Math.max(...rr))} | ` +
        `PQ {${pqU.join(',')}} | QRS decl ${f3(w.declared)} meas ${f3(w.measured)} | Pdur ${f3(pdur)} pKind ${pk} | vKinds ${vk} | P ${pCount} QRS ${qCount}`,
    );
    // R − S в стандартных
    const net = (l: LeadName) => qrsAmplitudes(p.morph, l);
    const I = net('I');
    const II = net('II');
    const III = net('III');
    log(
      `  limb R/S mm: I ${mm(I.r)}/${mm(I.s)} II ${mm(II.r)}/${mm(II.s)} III ${mm(III.r)}/${mm(III.s)} aVL ${mm(net('aVL').r)}/${mm(net('aVL').s)} aVF ${mm(net('aVF').r)}/${mm(net('aVF').s)} | sumR ${mm(I.r + II.r + III.r)}`,
    );
    // ST/T в ключевых и всех отведениях
    const lines: string[] = [];
    for (const l of ALL_LEADS) {
      const x = stt(rec, l);
      lines.push(`${l}:ST${mm(x.st40)}/${mm(x.st80)} T${mm(x.tMax)}/${mm(x.tMin)}`);
    }
    log('  ' + lines.join(' '));
  }
  console.log(out.join('\n'));
});

it('R1: детали по группам', () => {
  const o: string[] = [];
  const L = (s: string) => o.push(s);
  const beatsDesc = (id: string, dur = 12) => {
    const rec = generate(getPreset(id), { duration: dur });
    return rec.beats
      .map((b) => `[P ${f2(b.pOn)}${b.pKind && b.pKind !== 'sinus' ? b.pKind[0] : ''} Q ${f2(b.qrsOn)}${b.vKind && b.vKind !== 'normal' ? b.vKind : ''}${b.pOn !== undefined && b.qrsOn !== undefined ? ' PQ' + f2(b.qrsOn - b.pOn) : ''}${b.label ? ' «' + b.label + '»' : ''}]`)
      .join(' ');
  };
  for (const id of ['av1', 'av2-mobitz1', 'av2-mobitz2', 'av2-2to1', 'av3', 'sa-block', 'sss', 'pac', 'pjc', 'pvc', 'pvc-couplet', 'bigeminy', 'trigeminy', 'polytopic-pvc', 'junctional-rhythm', 'atrial-rhythm', 'idioventricular', 'psvt', 'vt', 'wpw', 'clc', 'sinus-arrhythmia'])
    L(`\n## ${id}: ${beatsDesc(id)}`);

  // AV3 независимость
  {
    const rec = generate(getPreset('av3'), { duration: 12 });
    const ps = rec.beats.filter((b) => b.pOn !== undefined).map((b) => b.pOn!);
    const qs = rec.beats.filter((b) => b.qrsOn !== undefined).map((b) => b.qrsOn!);
    const pp = ps.slice(1).map((x, i) => x - ps[i]);
    const rrv = qs.slice(1).map((x, i) => x - qs[i]);
    const lastP = qs.map((q) => q - Math.max(...ps.filter((p) => p < q)));
    L(`\nAV3: PP ${f2(Math.min(...pp))}–${f2(Math.max(...pp))} (${(60 / pp[0]).toFixed(0)}/мин) RR ${f2(Math.min(...rrv))}–${f2(Math.max(...rrv))} (${(60 / rrv[0]).toFixed(0)}/мин); P→QRS ${lastP.map(f2).join(',')}`);
    L(`AV3 QRS width: ${JSON.stringify(qrsWidth(getPreset('av3').morph))}; vKinds ${[...new Set(rec.beats.map((b) => b.vKind))].join(',')}`);
  }

  // Экстрасистолы: сцепление / пауза
  for (const id of ['pac', 'pjc', 'pvc', 'pvc-couplet', 'bigeminy', 'trigeminy', 'polytopic-pvc']) {
    const p = getPreset(id);
    const rec = generate(p, { duration: 14 });
    const qb = rec.beats.filter((b) => b.qrsOn !== undefined);
    const res: string[] = [];
    for (let i = 1; i < qb.length - 1; i++) {
      const b = qb[i];
      const ect = (b.vKind && b.vKind !== 'normal') || (b.pKind && b.pKind !== 'sinus') || b.label;
      if (!ect) continue;
      const prev = qb[i - 1];
      const next = qb[i + 1];
      const prevRR = i >= 2 ? prev.qrsOn! - qb[i - 2].qrsOn! : NaN;
      const coupling = b.qrsOn! - prev.qrsOn!;
      const pause = next.qrsOn! - b.qrsOn!;
      const couplingR = b.marks.rPeak! - prev.marks.rPeak!;
      const pauseR = next.marks.rPeak! - b.marks.rPeak!;
      res.push(`#${i} ${b.vKind ?? ''}${b.pKind ?? ''} RRprev ${f2(prevRR)} coup ${f2(coupling)} pause ${f2(pause)} sum ${f2(coupling + pause)} vs 2RR ${f2(2 * prevRR)} | by rPeak coup ${f2(couplingR)} pause ${f2(pauseR)}`);
    }
    const ws = qrsWidth(p.morph, 'pvc');
    const morphPvc = { ...(p.ectopic?.pvc ?? {}) };
    L(`\nES ${id}: ${res.slice(0, 4).join(' || ')}`);
    if (id === 'pvc' || id === 'polytopic-pvc' || id === 'vt') {
      const set1 = buildLeadBeats({ ...(DEFAULT_ECTOPIC.pvc), ...morphPvc }, 'pvc');
      L(`  PVC qrsDur ${set1.qrsDur}; width(meas) ${ws.measured.toFixed(3)}; V1 ${qrsInfo(set1.beats.V1.qrs).ext} | V6 ${qrsInfo(set1.beats.V6.qrs).ext}`);
    }
  }

  // ФП / ТП / ФЖ / ТЖ
  for (const id of ['afib', 'afib-tachy', 'afib-brady', 'aflutter-2-1', 'aflutter-4-1', 'vfib', 'vflutter']) {
    if (!PRESETS.some((x) => x.id === id)) {
      L(`\n${id}: нет такого id`);
      continue;
    }
    const p = getPreset(id);
    const r = p.rhythm(12, mulberry32(p.seed ?? 7));
    const qs = r.events.filter((e) => e.qrsOn !== undefined).map((e) => e.qrsOn!);
    const rrv = qs.slice(1).map((x, i) => x - qs[i]);
    const mean = rrv.reduce((a, b) => a + b, 0) / (rrv.length || 1);
    const ratio = r.atrial ? rrv.map((x) => (x / (60 / r.atrial!.rate)).toFixed(2)) : [];
    L(`\n${id}: atrial ${JSON.stringify(r.atrial)} vent ${JSON.stringify(r.ventricular)} P-events ${r.events.filter((e) => e.pOn !== undefined).length} | RR ${f2(Math.min(...rrv))}–${f2(Math.max(...rrv))} mean ${f2(mean)} (meanHR ${(60 / mean).toFixed(0)}) | RR/F ${[...new Set(ratio)].join(',')} | meta ${p.meta.hr}`);
  }
  console.log(o.join('\n'));
});

it('R1: морфология (блокады, предвозбуждение, гипертрофии, ИМ)', () => {
  const o: string[] = [];
  const L = (s: string) => o.push(s);
  const chest = ['V1', 'V2', 'V3', 'V4', 'V5', 'V6'] as LeadName[];
  for (const id of ['normal', 'rbbb', 'irbbb', 'lbbb', 'ilbbb', 'intraventricular', 'wpw', 'clc', 'lvh', 'lvh-strain', 'rvh', 'mi-anterior-hyperacute', 'mi-anterior-acute', 'mi-anterior-subacute', 'mi-anterior-scar', 'mi-inferior-acute', 'mi-lateral-acute', 'mi-non-q', 'mi-non-q-intramural', 'subendocardial-ischemia', 'subepicardial-ischemia', 'angina-st-depression', 'axis-horizontal', 'axis-vertical', 'axis-left', 'axis-right', 'low-voltage']) {
    if (!PRESETS.some((x) => x.id === id)) {
      L(`\n${id}: нет такого id`);
      continue;
    }
    const p = getPreset(id);
    const set = buildLeadBeats(p.morph);
    L(`\n## ${id} qrsDur ${set.qrsDur} width ${qrsWidth(p.morph).measured.toFixed(3)} (thr .03: ${qrsWidth(p.morph, 'normal', 0.03).measured.toFixed(3)})`);
    for (const l of ALL_LEADS) {
      const i = qrsInfo(set.beats[l].qrs);
      const lb = set.beats[l];
      L(
        `  ${l.padEnd(3)} R ${mm(i.r)} S ${mm(i.s)} Q ${mm(i.q)}/${f3(i.qDur)} ${i.q > 0 ? (i.q > i.r / 4 || i.qDur > 0.03 ? 'PATH-Q' : 'q') : ''} dur ${f3(i.dur)} tR ${f3(i.tR)} t50 ${f3(i.t50)} | st ${lb.st} ${lb.stShape} | T ${lb.t.map((w) => w.a.toFixed(2)).join('+')} | ${i.ext}`,
      );
    }
    if (['lvh', 'lvh-strain', 'rvh'].includes(id)) {
      const a = Object.fromEntries(chest.map((l) => [l, qrsInfo(set.beats[l].qrs)]));
      L(`  SV1+RV5 ${mm(a.V1.s + a.V5.r)} SV1+RV6 ${mm(a.V1.s + a.V6.r)} SV2+RV5 ${mm(a.V2.s + a.V5.r)} | RV1+SV6 ${mm(a.V1.r + a.V6.s)} RV1+SV5 ${mm(a.V1.r + a.V5.s)} | ВВО V1 ${f3(a.V1.tR)} V5 ${f3(a.V5.tR)} V6 ${f3(a.V6.tR)}`);
    }
  }
  // P-волны
  for (const id of ['normal', 'p-pulmonale', 'p-mitrale', 'intraatrial-block', 'atrial-rhythm']) {
    const p = getPreset(id);
    const kind = id === 'atrial-rhythm' ? 'ectopic' : 'sinus';
    const x = (l: LeadName) => {
      const i = pInfo(p.morph, kind, l);
      return `${l} max ${mm(i.max)} min ${mm(i.min)} dur ${f3(i.dur)} peaks ${i.peaks} +area ${(i.posArea * 1000).toFixed(1)} −area ${(i.negArea * 1000).toFixed(1)}`;
    };
    L(`\nP ${id} (pDuration ${pDuration(p.morph, kind as any)}): ${(['I', 'II', 'III', 'aVL', 'aVF', 'aVR', 'V1'] as LeadName[]).map(x).join(' | ')}`);
  }
  console.log(o.join('\n'));
});
