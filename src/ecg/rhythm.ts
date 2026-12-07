/**
 * Построители ритмов. Каждый возвращает RhythmBuilder: (duration, rng) → события.
 * События начинаются немного раньше 0 с, чтобы плёнка открывалась «с середины» ритма.
 */
import type { BeatEvent, PKind, RhythmBuilder, VKind } from './model';

const START = -1.1;

/** Синусовый ритм. resp — амплитуда дыхательной аритмии (доля RR, 0.15 ⇒ ±15 %). */
export function sinus(o: { rate: number; pr?: number; resp?: number; pKind?: PKind }): RhythmBuilder {
  const pr = o.pr ?? 0.16;
  return (dur, rng) => {
    const events: BeatEvent[] = [];
    let t = START + rng() * 0.3;
    while (t < dur + 0.5) {
      events.push({ pOn: t, pKind: o.pKind ?? 'sinus', qrsOn: t + pr });
      const mod = o.resp ? 1 + o.resp * Math.sin((2 * Math.PI * t) / 4.2) : 1;
      t += (60 / o.rate) * mod;
    }
    return { events };
  };
}

/** Предсердный (эктопический) ритм: изменённый P, PQ < 0,12 с, ЧСС до 60. */
export function atrialRhythm(o: { rate: number; pr?: number }): RhythmBuilder {
  return sinus({ rate: o.rate, pr: o.pr ?? 0.1, pKind: 'ectopic' });
}

/** АВ-узловой ритм: ретроградный P до QRS / в QRS / после QRS. */
export function junctional(o: { rate: number; pPosition?: 'before' | 'within' | 'after' }): RhythmBuilder {
  const pos = o.pPosition ?? 'before';
  return (dur, rng) => {
    const events: BeatEvent[] = [];
    let t = START + rng() * 0.3;
    while (t < dur + 0.5) {
      const pOn = pos === 'before' ? t - 0.08 : pos === 'within' ? t + 0.005 : t + 0.13;
      events.push({ qrsOn: t, vKind: 'normal', pOn, pKind: 'retrograde' });
      t += 60 / o.rate;
    }
    return { events };
  };
}

/** Идиовентрикулярный (желудочковый) ритм: нет P, широкие QRS, ЧСС ≤ 40. */
export function idioventricular(o: { rate: number }): RhythmBuilder {
  return (dur, rng) => {
    const events: BeatEvent[] = [];
    let t = START + rng() * 0.3;
    while (t < dur + 0.5) {
      events.push({ qrsOn: t, vKind: 'escapeV' });
      t += 60 / o.rate;
    }
    return { events };
  };
}

/** Синусовый ритм с паузой (отказ синусового узла / СССУ). */
export function sinusWithPause(o: { rate: number; pr?: number; pauseAt: number; pause: number; escape?: boolean }): RhythmBuilder {
  const pr = o.pr ?? 0.16;
  return (dur) => {
    const events: BeatEvent[] = [];
    let t = START + 0.2;
    let paused = false;
    while (t < dur + 0.5) {
      events.push({ pOn: t, qrsOn: t + pr });
      t += 60 / o.rate;
      if (!paused && t > o.pauseAt) {
        paused = true;
        if (o.escape) {
          // Замещающий комплекс, затем синусовый узел «перезапускается» — следующий P через обычный R-R.
          const esc = t + o.pause * 0.75;
          events.push({ qrsOn: esc, vKind: 'normal', label: 'выскальзывающий комплекс' });
          events[events.length - 2].label = 'пауза';
          t = esc + 60 / o.rate - pr;
        } else {
          events[events.length - 1].label = 'пауза';
          t += o.pause;
        }
      }
    }
    return { events };
  };
}

/** Синоатриальная блокада: выпадение всего PQRST каждые N циклов, пауза = 2 P-P. */
export function saBlock(o: { rate: number; every: number; pr?: number }): RhythmBuilder {
  const pr = o.pr ?? 0.16;
  return (dur) => {
    const events: BeatEvent[] = [];
    let t = START + 0.25;
    let k = 0;
    while (t < dur + 0.5) {
      k++;
      // каждый N-й цикл выпадает целиком: ни P, ни QRS
      if (k % o.every !== 0) events.push({ pOn: t, qrsOn: t + pr });
      t += 60 / o.rate;
    }
    // подпись паузы на комплекс после выпадения
    for (let i = 1; i < events.length; i++) {
      const gap = events[i].pOn! - events[i - 1].pOn!;
      if (gap > (60 / o.rate) * 1.5) events[i].label = 'пауза = 2 P-P';
    }
    return { events };
  };
}

/**
 * Синусовый ритм с экстрасистолами по шаблону (повторяется циклически).
 * N — синусовый, A — предсердная (НЖЭ), J — узловая, V — желудочковая, W — желудочковая из другого очага.
 * Пример: 'NV' — бигеминия, 'NNV' — тригеминия, 'NNNNVNNNNNW' — политопные.
 */
export function premature(o: {
  rate: number;
  pattern: string;
  pr?: number;
  /** Интервал сцепления как доля RR (по умолчанию 0,6). */
  coupling?: number;
  /** Индекс первого символа шаблона (сдвиг). */
  offset?: number;
}): RhythmBuilder {
  const pr = o.pr ?? 0.16;
  const RR = 60 / o.rate;
  const c = o.coupling ?? 0.6;
  const labels: Record<string, string> = { A: 'НЖЭ', J: 'узловая ЭС', V: 'ЖЭ', W: 'ЖЭ (др. очаг)' };
  return (dur) => {
    const events: BeatEvent[] = [];
    let t = START + 0.2; // время очередного синусового P
    let prevQrs = t - RR + pr;
    let i = o.offset ?? 0;
    while (t < dur + 0.6) {
      const ch = o.pattern[i % o.pattern.length];
      i++;
      if (ch === 'V' || ch === 'W') {
        const q = prevQrs + c * RR;
        events.push({ qrsOn: q, vKind: (ch === 'V' ? 'pvc' : 'pvc2') as VKind, label: labels[ch] });
        prevQrs = q;
        t += RR; // синусовый узел не «перезапускается» — полная компенсаторная пауза
      } else if (ch === 'A') {
        const p = prevQrs - pr + c * RR;
        events.push({ pOn: p, pKind: 'ectopic', qrsOn: p + pr, label: labels.A });
        prevQrs = p + pr;
        t = p + RR * 1.02; // перезапуск синусового узла — неполная компенсаторная пауза
      } else if (ch === 'J') {
        const q = prevQrs + c * RR;
        events.push({ qrsOn: q, pOn: q - 0.07, pKind: 'retrograde', label: labels.J });
        prevQrs = q;
        t = q - pr + RR * 1.02;
      } else {
        events.push({ pOn: t, qrsOn: t + pr });
        prevQrs = t + pr;
        t += RR;
      }
    }
    return { events };
  };
}

/** АВ-блокада I степени: постоянно удлинённый PQ. */
export function avBlock1(o: { rate: number; pr?: number }): RhythmBuilder {
  return sinus({ rate: o.rate, pr: o.pr ?? 0.3 });
}

/** АВ-блокада II степени Мобитц I (Самойлова–Венкебаха): PQ удлиняется до выпадения QRS. */
export function wenckebach(o: { rate: number; prs?: number[] }): RhythmBuilder {
  const prs = o.prs ?? [0.18, 0.28, 0.33];
  return (dur) => {
    const events: BeatEvent[] = [];
    let t = START + 0.3;
    let k = 0;
    while (t < dur + 0.5) {
      const idx = k % (prs.length + 1);
      if (idx < prs.length) events.push({ pOn: t, qrsOn: t + prs[idx] });
      else events.push({ pOn: t, label: 'выпадение QRS' });
      k++;
      t += 60 / o.rate;
    }
    return { events };
  };
}

/** АВ-блокада II степени Мобитц II: PQ постоянный, QRS выпадает (conducted:1 → 2:1, 2 → 3:2 …). */
export function mobitz2(o: { rate: number; pr?: number; conducted?: number }): RhythmBuilder {
  const pr = o.pr ?? 0.18;
  const n = o.conducted ?? 2;
  return (dur) => {
    const events: BeatEvent[] = [];
    let t = START + 0.3;
    let k = 0;
    while (t < dur + 0.5) {
      if (k % (n + 1) < n) events.push({ pOn: t, qrsOn: t + pr });
      else events.push({ pOn: t, label: 'выпадение QRS' });
      k++;
      t += 60 / o.rate;
    }
    return { events };
  };
}

/** Полная АВ-блокада: предсердия и желудочки независимы, P-P < R-R. */
export function completeBlock(o: { atrialRate?: number; ventRate?: number; escape?: 'junctional' | 'ventricular' }): RhythmBuilder {
  const ar = o.atrialRate ?? 80;
  const vr = o.ventRate ?? 38;
  const vKind: VKind = (o.escape ?? 'ventricular') === 'ventricular' ? 'escapeV' : 'normal';
  return (dur, rng) => {
    const events: BeatEvent[] = [];
    for (let t = START + rng() * 0.4; t < dur + 0.5; t += 60 / ar) events.push({ pOn: t });
    for (let t = START + 0.5 + rng() * 0.5; t < dur + 0.5; t += 60 / vr) events.push({ qrsOn: t, vKind });
    return { events };
  };
}

/** Фибрилляция предсердий: нет P, волны f, нерегулярные R-R. */
export function afib(o: { ventRate: number; spread?: number; fAmp?: number }): RhythmBuilder {
  const spread = o.spread ?? 0.35;
  return (dur, rng) => {
    const events: BeatEvent[] = [];
    const mean = 60 / o.ventRate;
    let t = START + rng() * 0.3;
    while (t < dur + 0.5) {
      events.push({ qrsOn: t });
      t += mean * (1 + spread * (rng() * 2 - 1));
    }
    return { events, atrial: { kind: 'f', rate: 420, amp: o.fAmp ?? 0.07 } };
  };
}

/** Трепетание предсердий: пилообразные волны F, проведение ratio:1 (число или последовательность). */
export function aflutter(o: { atrialRate?: number; ratio?: number | number[]; amp?: number }): RhythmBuilder {
  const ar = o.atrialRate ?? 300;
  const ratios = Array.isArray(o.ratio) ? o.ratio : [o.ratio ?? 4];
  return (dur) => {
    const events: BeatEvent[] = [];
    const T = 60 / ar;
    let k = Math.ceil(START / T);
    let j = 0;
    while (k * T < dur + 0.5) {
      events.push({ qrsOn: k * T + 0.24 });
      k += ratios[j % ratios.length];
      j++;
    }
    return { events, atrial: { kind: 'F', rate: ar, amp: o.amp ?? 0.2 } };
  };
}

/** Пароксизмальная наджелудочковая тахикардия: после нескольких синусовых — внезапный приступ. */
export function svt(o: { rate?: number; sinusBeats?: number; sinusRate?: number }): RhythmBuilder {
  const rate = o.rate ?? 180;
  const sb = o.sinusBeats ?? 0;
  const sr = o.sinusRate ?? 75;
  return (dur) => {
    const events: BeatEvent[] = [];
    let t = START + 0.3;
    for (let i = 0; i < sb; i++) {
      events.push({ pOn: t, qrsOn: t + 0.16 });
      t += 60 / sr;
    }
    let first = true;
    let q = sb ? events[events.length - 1].qrsOn! + 0.6 * (60 / sr) : t;
    while (q < dur + 0.5) {
      events.push({ qrsOn: q, pOn: q + 0.11, pKind: 'retrograde', label: first && sb ? 'начало пароксизма' : undefined });
      first = false;
      q += 60 / rate;
    }
    return { events };
  };
}

/** Желудочковая тахикардия: «желудочковые экстрасистолы подряд». */
export function vt(o: { rate?: number; sinusBeats?: number; sinusRate?: number }): RhythmBuilder {
  const rate = o.rate ?? 170;
  const sb = o.sinusBeats ?? 0;
  const sr = o.sinusRate ?? 75;
  return (dur) => {
    const events: BeatEvent[] = [];
    let t = START + 0.3;
    for (let i = 0; i < sb; i++) {
      events.push({ pOn: t, qrsOn: t + 0.16 });
      t += 60 / sr;
    }
    let q = sb ? events[events.length - 1].qrsOn! + 0.55 * (60 / sr) : t;
    let first = true;
    while (q < dur + 0.5) {
      events.push({ qrsOn: q, vKind: 'pvc', label: first && sb ? 'начало ЖТ' : undefined });
      first = false;
      q += 60 / rate;
    }
    return { events };
  };
}

/** Фибрилляция желудочков: хаотичные волны разной формы и амплитуды. */
export function vfib(o: { rate?: number; amp?: number } = {}): RhythmBuilder {
  return () => ({ events: [], ventricular: { kind: 'VF', rate: o.rate ?? 300, amp: o.amp ?? 0.55 } });
}

/** Трепетание желудочков: регулярная «синусоида» без изолинии. */
export function vflutter(o: { rate?: number; amp?: number } = {}): RhythmBuilder {
  return () => ({ events: [], ventricular: { kind: 'VFL', rate: o.rate ?? 250, amp: o.amp ?? 0.9 } });
}
