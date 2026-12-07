/**
 * MIStageSlider — эволюция ЭКГ при Q-инфаркте: Норма → Острейшая → Острая → Подострая → Рубцовая.
 * Один крупный комплекс (50 мм/с) плавно «перетекает» из стадии в стадию (интерполяция сигнала),
 * при prefers-reduced-motion — мгновенная смена. Под плёнкой — «что в миокарде / ЭКГ-признаки / сроки».
 * Источники: методичка, с. 108–109 (табл. 6), чек-лист, стр. 10–11.
 */
import { CaretLeft, CaretRight, Pause, Play } from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { generate, getPreset, sinus, type LeadName, type Preset } from '../../ecg';
import { NORMS } from '../../content/norms';
import { CalibrationPulse, MM_PER_MV, PaperDefs, PaperGrid } from '../ecg/paper';
import { WAVE_META } from '../ecg/EcgStrip';
import { Src } from '../lesson/LessonKit';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Toggle } from '../ui/Toggle';
import s from './MIStageSlider.module.css';

export type MIStageKey = 'normal' | 'hyperacute' | 'acute' | 'subacute' | 'scar';
const STAGES: MIStageKey[] = ['normal', 'hyperacute', 'acute', 'subacute', 'scar'];

type ViewLead = 'V2' | 'V4' | 'III';

// ───────────────────────── Сроки — из norms.ts (единый источник) ─────────────────────────

const parseTerms = (text: string): Record<string, string> =>
  Object.fromEntries(
    text
      .split(';')
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => {
        const [k, ...v] = p.split(' — ');
        return [k.trim().toLowerCase(), v.join(' — ').trim()];
      }),
  );
const TERMS_M = parseTerms(NORMS.miStages.value);
const TERMS_C = parseTerms(NORMS.miStages.checklist);
/** Сроки стадий по методичке и по чек-листу (разобраны из NORMS.miStages). */
export const MI_STAGE_TERMS = {
  methodichka: { hyperacute: TERMS_M['острейшая'], acute: TERMS_M['острая'], subacute: TERMS_M['подострая'], scar: TERMS_M['рубцовая'] },
  checklist: { hyperacute: undefined, acute: TERMS_C['острая'], subacute: TERMS_C['подострая'], scar: TERMS_C['рубцевание'] },
} as const;

// ───────────────────────── Содержание стадий ─────────────────────────

interface StageInfo {
  label: string;
  short: string;
  /** Зоны в миокарде (схема как в чек-листе: «И–П–Н»). */
  zones: Array<'ischemia' | 'injury' | 'necrosis' | 'scar'>;
  myocardium: ReactNode;
  ecg: ReactNode[];
  termM?: ReactNode;
  termC?: ReactNode;
  /** Что видно в реципрокном отведении III. */
  reciprocal: string;
  /** Короткий текст для скринридера. */
  announce: string;
  hasQ: boolean;
}

const INFO: Record<MIStageKey, StageInfo> = {
  normal: {
    label: 'Норма',
    short: 'Норма',
    zones: [],
    myocardium: 'Кровоток достаточный: все кардиомиоциты живы, возбуждаются и восстанавливаются синхронно.',
    ecg: ['Q (если есть) не глубже 1/4 R и не шире 0,03 с', 'сегмент ST на изолинии', 'зубец T положительный, асимметричный'],
    reciprocal: 'Без изменений.',
    announce: 'Норма: ST на изолинии, T положительный, патологического Q нет.',
    hasQ: false,
  },
  hyperacute: {
    label: 'Острейшая',
    short: 'Острейшая',
    zones: ['ischemia', 'injury'],
    myocardium: 'Ишемия и повреждение, некроза ещё нет. Ток повреждения направлен к электроду над зоной инфаркта.',
    ecg: ['подъём RST: сегмент ST и зубец T слиты в одну волну — монофазная кривая', 'патологического Q ещё нет'],
    termM: (
      <>
        {TERMS_M['острейшая']} от начала; 4–5 часов от окклюзии коронарной артерии до формирования некроза
      </>
    ),
    termC: 'от момента возникновения ишемии до начала формирования некроза',
    reciprocal: 'Реципрокная депрессия ST — зеркальное отражение подъёма.',
    announce: `Острейшая стадия: ST и T слиты в монофазную кривую, Q ещё нет. Сроки: ${TERMS_M['острейшая']}.`,
    hasQ: false,
  },
  acute: {
    label: 'Острая',
    short: 'Острая',
    zones: ['ischemia', 'injury', 'necrosis'],
    myocardium: 'Ишемия, повреждение и некроз: формируется очаг некроза.',
    ecg: [
      'появляется патологический Q (или комплекс QS), R уменьшается или исчезает',
      'сегмент ST приподнят дугой, обращённой выпуклостью кверху',
      'формируется отрицательный зубец T',
    ],
    termM: <>{TERMS_M['острая']} — время окончательного формирования очага некроза</>,
    termC: TERMS_C['острая'],
    reciprocal: 'Депрессия ST и более высокий R — «зеркало» подъёма ST и патологического Q.',
    announce: `Острая стадия: патологический Q, подъём ST, формируется отрицательный T. Сроки: ${TERMS_M['острая']}; в чек-листе ${TERMS_C['острая']}.`,
    hasQ: true,
  },
  subacute: {
    label: 'Подострая',
    short: 'Подострая',
    zones: ['ischemia', 'necrosis'],
    myocardium: 'Ишемия и некроз; некротические массы замещаются грануляционной тканью, начинается формирование рубца.',
    ecg: ['QRS типа Qr или QS сохраняется', 'сегмент ST возвращается на изолинию', 'зубец T отрицательный, симметричный («равнобедренный»); его амплитуда в динамике нарастает'],
    termM: TERMS_M['подострая'],
    termC: TERMS_C['подострая'],
    reciprocal: 'ST на изолинии — реципрокная депрессия исчезает; T положительный.',
    announce: `Подострая стадия: Q сохраняется, ST на изолинии, глубокий отрицательный T. Сроки: ${TERMS_M['подострая']}; в чек-листе ${TERMS_C['подострая']}.`,
    hasQ: true,
  },
  scar: {
    label: 'Рубцовая',
    short: 'Рубцовая',
    zones: ['scar'],
    myocardium: 'На месте некроза — соединительнотканный рубец.',
    ecg: [
      'патологический Q остаётся (его амплитуда уменьшается)',
      'сегмент ST на изолинии',
      'амплитуда отрицательного T уменьшается — T сглажен или реинвертируется (в чек-листе: слабоположительный или отрицательный сглаженный)',
    ],
    termM: TERMS_M['рубцовая'],
    termC: TERMS_C['рубцевание'],
    reciprocal: 'Реципрокных изменений нет.',
    announce: `Рубцовая стадия: патологический Q остаётся, ST на изолинии, T сглажен. Сроки: ${TERMS_M['рубцовая']}; в чек-листе ${TERMS_C['рубцевание']}.`,
    hasQ: true,
  },
};

const LEAD_INFO: Record<ViewLead, { label: string; role: string; q: string }> = {
  V2: { label: 'V2 · QS', role: 'над зоной инфаркта — прямые признаки; здесь некроз даёт комплекс QS', q: 'QS' },
  V4: { label: 'V4 · Qr', role: 'над зоной инфаркта — прямые признаки; здесь некроз даёт Qr (R уменьшен)', q: 'Q' },
  III: { label: 'III · реципрокное', role: 'смотрит на противоположную стенку — реципрокные (зеркальные) изменения', q: '' },
};

// ───────────────────────── Сигналы ─────────────────────────

const SPEED = 50;
const X0 = 8;
const RATE = 72;

interface Sig {
  t0: number;
  t1: number;
  fs: number;
  data: Record<MIStageKey, Float32Array>;
  marks: { qrsOn: number; qrsOff: number; tOn: number; tOff: number };
  lo: number;
  hi: number;
}

function stagePreset(k: MIStageKey): Preset {
  const p = getPreset(k === 'normal' ? 'normal' : `mi-anterior-${k}`);
  return { ...p, rhythm: sinus({ rate: RATE }) };
}

function buildSignals(lead: ViewLead): Sig {
  const recs = STAGES.map((k) => generate(stagePreset(k), { duration: 3, seed: 7 }));
  const b = recs[0].beats.find((x) => (x.qrsOn ?? 0) > 1)!;
  const m = { qrsOn: b.marks.qrsOn!, qrsOff: b.marks.qrsOff!, tOn: b.marks.tOn!, tOff: b.marks.tOff! };
  const t0 = m.qrsOn - 0.3;
  const t1 = m.tOff + 0.3;
  const fs = recs[0].fs;
  const n = Math.round((t1 - t0) * fs);
  const data = {} as Record<MIStageKey, Float32Array>;
  let lo = -0.5;
  let hi = 0.8;
  STAGES.forEach((k, i) => {
    const tr = recs[i].trace(lead);
    const i0 = Math.round(t0 * fs);
    const arr = tr.slice(i0, i0 + n);
    data[k] = arr;
    for (const v of arr) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
  });
  return { t0, t1, fs, data, marks: m, lo: Math.floor((lo - 0.12) * 2) / 2, hi: Math.ceil((hi + 0.12) * 2) / 2 };
}

const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);

// ───────────────────────── Схема стенки ─────────────────────────

const ZONE_LABEL = { ischemia: 'ишемия', injury: 'повреждение', necrosis: 'некроз', scar: 'рубец' } as const;

function WallZones({ zones }: { zones: StageInfo['zones'] }) {
  const id = useId().replace(/:/g, '');
  const has = (z: StageInfo['zones'][number]) => zones.includes(z);
  const aria = zones.length ? `Стенка левого желудочка: ${zones.map((z) => ZONE_LABEL[z]).join(', ')}` : 'Стенка левого желудочка без изменений';
  return (
    <figure className={s.zones}>
      <svg viewBox="0 0 240 120" role="img" aria-label={aria} className={s.zonesSvg}>
        <defs>
          <pattern id={`${id}-dots`} width="7" height="7" patternUnits="userSpaceOnUse">
            <circle cx="3.5" cy="3.5" r="1.4" fill="var(--accent)" />
          </pattern>
          <pattern id={`${id}-hatch`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="7" stroke="var(--warning)" strokeWidth="3" />
          </pattern>
          <pattern id={`${id}-scar`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--text-3)" strokeWidth="2.2" />
          </pattern>
          <clipPath id={`${id}-wall`}>
            <rect x="8" y="26" width="224" height="64" rx="10" />
          </clipPath>
        </defs>
        <text x="120" y="16" textAnchor="middle" className={s.zoneText}>
          эпикард
        </text>
        <text x="120" y="112" textAnchor="middle" className={s.zoneText}>
          эндокард
        </text>
        <rect x="8" y="26" width="224" height="64" rx="10" fill="var(--fill)" stroke="var(--separator-strong)" />
        <g clipPath={`url(#${id}-wall)`}>
          {has('ischemia') && <ellipse cx="120" cy="58" rx="104" ry="60" fill={`url(#${id}-dots)`} opacity="0.85" />}
          {has('injury') && <ellipse cx="120" cy="58" rx="70" ry="60" fill="var(--bg-elevated)" />}
          {has('injury') && <ellipse cx="120" cy="58" rx="70" ry="60" fill={`url(#${id}-hatch)`} />}
          {has('necrosis') && <ellipse cx="120" cy="58" rx="34" ry="60" fill="var(--heart)" />}
          {has('scar') && <ellipse cx="120" cy="58" rx="40" ry="60" fill={`url(#${id}-scar)`} />}
        </g>
      </svg>
      <ul className={s.legend} aria-hidden="true">
        {(['ischemia', 'injury', 'necrosis', 'scar'] as const)
          .filter(has)
          .map((z) => (
            <li key={z}>
              <span className={`${s.swatch} ${s[`sw_${z}`]}`} />
              {ZONE_LABEL[z]}
            </li>
          ))}
        {zones.length === 0 && <li>здоровый миокард</li>}
      </ul>
    </figure>
  );
}

// ───────────────────────── Виджет ─────────────────────────

export function MIStageSlider({ initial = 'normal' }: { initial?: MIStageKey }) {
  const reduce = useReducedMotion();
  const [idx, setIdx] = useState(STAGES.indexOf(initial));
  const [lead, setLead] = useState<ViewLead>('V4');
  const [ghost, setGhost] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [moving, setMoving] = useState(false);
  const stage = STAGES[idx];
  const info = INFO[stage];
  const sig = useMemo(() => buildSignals(lead), [lead]);
  const pathRef = useRef<SVGPathElement>(null);
  const shown = useRef<Float32Array | null>(null);
  const uid = useId().replace(/:/g, '');

  const width = X0 + (sig.t1 - sig.t0) * SPEED;
  // Размер текста и маркеров — в CSS-пикселях, независимо от масштаба плёнки
  const boxRef = useRef<HTMLDivElement>(null);
  const [boxW, setBoxW] = useState(0);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBoxW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const u = boxW > 0 ? width / boxW : 0.08;
  const px = (n: number) => n * u;
  const topPad = px(30);
  const height = (sig.hi - sig.lo) * MM_PER_MV + topPad;
  const baseline = topPad + sig.hi * MM_PER_MV;
  const x = (t: number) => X0 + (t - sig.t0) * SPEED;
  const y = (mv: number) => baseline - mv * MM_PER_MV;

  const toPath = (arr: Float32Array) => {
    let d = '';
    for (let i = 0; i < arr.length; i += 1) {
      const xx = X0 + (i / sig.fs) * SPEED;
      d += (i ? 'L' : 'M') + xx.toFixed(2) + ' ' + (baseline - arr[i] * MM_PER_MV).toFixed(2);
    }
    return d;
  };

  // Морфинг: интерполяция от показанного сейчас сигнала к целевому
  useEffect(() => {
    const target = sig.data[stage];
    const from = shown.current && shown.current.length === target.length ? shown.current : null;
    const el = pathRef.current;
    if (!el) return;
    if (!from || reduce) {
      shown.current = target;
      el.setAttribute('d', toPath(target));
      setMoving(false);
      return;
    }
    const buf = new Float32Array(target.length);
    const dur = 520;
    const t0 = performance.now();
    let raf = 0;
    setMoving(true);
    const tick = (now: number) => {
      const k = easeOut(Math.min(1, (now - t0) / dur));
      for (let i = 0; i < buf.length; i++) buf[i] = from[i] + (target[i] - from[i]) * k;
      shown.current = buf.slice();
      el.setAttribute('d', toPath(buf));
      if (k < 1) raf = requestAnimationFrame(tick);
      else {
        shown.current = target;
        setMoving(false);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, sig, reduce]);

  // Смена отведения — без морфинга (другая шкала)
  useEffect(() => {
    shown.current = null;
  }, [lead]);

  // Автопоказ эволюции
  useEffect(() => {
    if (!playing) return;
    if (idx >= STAGES.length - 1) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setIdx((i) => Math.min(STAGES.length - 1, i + 1)), 2200);
    return () => clearTimeout(t);
  }, [playing, idx]);

  const go = (i: number) => {
    setPlaying(false);
    setIdx(Math.max(0, Math.min(STAGES.length - 1, i)));
  };
  const togglePlay = () => {
    if (playing) return setPlaying(false);
    if (idx >= STAGES.length - 1) setIdx(0);
    setPlaying(true);
  };

  // Аннотации по целевому сигналу
  const m = sig.marks;
  const target = sig.data[stage];
  const at = (t: number) => target[Math.max(0, Math.min(target.length - 1, Math.round((t - sig.t0) * sig.fs)))];
  const stLevel = at(m.qrsOff + 0.06);
  const stMm = Math.round(stLevel * 10 * 2) / 2;
  const qT = m.qrsOn + 0.024;
  const qV = at(qT);
  const showQ = info.hasQ && lead !== 'III' && qV < -0.15;
  const bands: Array<{ k: 'ST' | 'T'; a: number; z: number; label: string }> = [
    { k: 'ST', a: m.qrsOff, z: m.tOn, label: Math.abs(stMm) >= 1 ? `ST ${stMm > 0 ? '↑' : '↓'}` : 'ST' },
    { k: 'T', a: m.tOn, z: m.tOff, label: 'T' },
  ];
  const fmtMm = (v: number) => String(Math.abs(v)).replace('.', ',');

  const aria = `Один комплекс в отведении ${lead}, стадия: ${info.label}. ${info.ecg.filter((e) => typeof e === 'string').join('; ')}.`;

  return (
    <div className={s.root}>
      {/* ── Шкала стадий */}
      <div className={s.rail}>
        <label htmlFor={`${uid}-range`} className="visually-hidden">
          Стадия инфаркта миокарда
        </label>
        <input
          id={`${uid}-range`}
          type="range"
          min={0}
          max={STAGES.length - 1}
          step={1}
          value={idx}
          onChange={(e) => go(Number(e.target.value))}
          aria-valuetext={info.label}
          className={s.range}
          style={{ ['--p' as string]: `${(idx / (STAGES.length - 1)) * 100}%` }}
        />
        <div className={s.ticks}>
          {STAGES.map((k, i) => (
            <button
              key={k}
              type="button"
              className={`${s.tick} ${i === idx ? s.tickOn : ''} ${i < idx ? s.tickPast : ''}`}
              aria-pressed={i === idx}
              aria-label={INFO[k].label === 'Норма' ? 'Норма' : `${INFO[k].label} стадия`}
              onClick={() => go(i)}
            >
              <span className={s.tickDot} aria-hidden="true" />
              <span className={s.tickLabel} aria-hidden="true">
                {INFO[k].short}
              </span>
            </button>
          ))}
        </div>
        <div className={s.current} aria-hidden="true">
          {idx === 0 ? 'Норма' : `Стадия ${idx} из 4 · ${info.label}`}
        </div>
      </div>

      {/* ── Панель управления */}
      <div className={s.toolbar}>
        <div className={s.stepper}>
          <button type="button" className={s.iconBtn} onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="Предыдущая стадия">
            <CaretLeft weight="bold" />
          </button>
          <button type="button" className={s.playBtn} onClick={togglePlay} aria-label={playing ? 'Остановить показ эволюции' : 'Показать эволюцию по стадиям'}>
            {playing ? <Pause weight="fill" /> : <Play weight="fill" />}
            <span>{playing ? 'Пауза' : 'Эволюция'}</span>
          </button>
          <button type="button" className={s.iconBtn} onClick={() => go(idx + 1)} disabled={idx === STAGES.length - 1} aria-label="Следующая стадия">
            <CaretRight weight="bold" />
          </button>
        </div>
        <SegmentedControl
          size="sm"
          label="Отведение"
          value={lead}
          onChange={setLead}
          options={(['V2', 'V4', 'III'] as ViewLead[]).map((l) => ({ value: l, label: LEAD_INFO[l].label }))}
        />
      </div>

      {/* ── Плёнка: один комплекс */}
      <figure className={s.strip}>
        <div ref={boxRef} className={s.box}>
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label={aria} className={s.svg}>
          <PaperDefs id={uid} u={0.12} />
          <PaperGrid id={uid} width={width} height={height} />
          {bands.map((b) => (
            <g key={b.k}>
              <rect x={x(b.a)} y={0} width={x(b.z) - x(b.a)} height={height} fill={WAVE_META[b.k].color} opacity={0.14} />
              <text x={(x(b.a) + x(b.z)) / 2} y={px(20)} fontSize={px(14)} textAnchor="middle" className={s.bandLabel} fill={WAVE_META[b.k].text}>
                {b.label}
              </text>
            </g>
          ))}
          <line x1={X0} x2={width} y1={baseline} y2={baseline} className={s.iso} vectorEffect="non-scaling-stroke" />
          <text x={width - px(6)} y={baseline + px(16)} fontSize={px(11)} textAnchor="end" className={s.isoLabel}>
            изолиния
          </text>
          <CalibrationPulse x={1.5} baseline={baseline} />
          <text x={1.5} y={px(20)} fontSize={px(15)} className={s.leadLabel}>
            {lead}
          </text>
          {ghost && stage !== 'normal' && (
            <path d={toPath(sig.data.normal)} fill="none" className={s.ghost} vectorEffect="non-scaling-stroke" />
          )}
          <path ref={pathRef} fill="none" stroke="var(--trace)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
          {/* Q / QS */}
          <g className={`${s.anno} ${showQ && !moving ? s.annoOn : ''}`}>
            <circle cx={x(qT)} cy={y(qV)} r={px(4.5)} fill="var(--wave-qrs)" />
            <text x={x(qT) - px(8)} y={y(qV) + px(6)} fontSize={px(16)} textAnchor="end" className={s.annoText} fill="var(--wave-qrs-text)">
              {LEAD_INFO[lead].q}
            </text>
          </g>
          {/* Смещение ST */}
          <g className={`${s.anno} ${Math.abs(stMm) >= 1 && !moving ? s.annoOn : ''}`}>
            <line x1={x(m.qrsOff + 0.06)} x2={x(m.qrsOff + 0.06)} y1={baseline} y2={y(stLevel)} stroke="var(--wave-st)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
            <text x={x(m.qrsOff + 0.06) + px(6)} y={(baseline + y(stLevel)) / 2 + px(4)} fontSize={px(12)} className={s.annoSmall} fill="var(--wave-st-text)">
              {fmtMm(stMm)} мм
            </text>
          </g>
        </svg>
        </div>
        <figcaption className={s.caption}>
          <span>
            <strong>{lead}</strong> — {LEAD_INFO[lead].role}.{' '}
            {lead === 'III' && <span className={s.recip}>{info.reciprocal}</span>}
          </span>
          <span className={s.note}>Схематичное учебное изображение · {SPEED} мм/с · 10 мм/мВ</span>
        </figcaption>
      </figure>

      <div className={s.ghostRow}>
        <Toggle checked={ghost} onChange={setGhost} label="Показать норму пунктиром" />
      </div>

      {/* ── Карточка стадии */}
      <div className="visually-hidden" aria-live="polite">
        {info.announce}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={stage}
          className={s.card}
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 1 } : { opacity: 0, y: -6 }}
          transition={{ duration: reduce ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className={s.cardHead}>
            <span className={s.stageNo}>{idx === 0 ? 'Исходно' : `Стадия ${idx}`}</span>
            <h3 className={s.stageName}>{info.label === 'Норма' ? 'Норма' : `${info.label} стадия`}</h3>
          </div>
          <div className={s.cardBody}>
            <WallZones zones={info.zones} />
            <dl className={s.dl}>
              <div>
                <dt>Что происходит в миокарде</dt>
                <dd>{info.myocardium}</dd>
              </div>
              <div>
                <dt>ЭКГ-признаки (над зоной инфаркта)</dt>
                <dd>
                  <ul className={s.signs}>
                    {info.ecg.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                </dd>
              </div>
              {info.termM && (
                <div>
                  <dt>Сроки</dt>
                  <dd>
                    <span className="num">{info.termM}</span> <Src page={109} />
                    {info.termC && <div className={s.checkNote}>в чек-листе: {info.termC}</div>}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
