/**
 * Компенсаторная пауза на живой плёнке: интервал сцепления, пауза и их сумма против двух синусовых R-R.
 * Переключатель — разные экстрасистолы (ЖЭ — пауза полная, НЖЭ/узловая — неполная).
 */
import { CheckCircle, MinusCircle } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { generate, getPreset, type LeadName, type Preset, type TimedBeat } from '../../ecg';
import { fmtSec } from '../../ecg/measure';
import { EcgStrip, waveText, type StripGeometry } from '../ecg/EcgStrip';
import { autoRange } from '../ecg/paper';
import { SegmentedControl } from '../ui/SegmentedControl';
import s from './RhythmPause.module.css';

export interface PauseOption {
  id: string;
  /** Подпись в переключателе. */
  label: string;
  preset: string | Preset;
  lead?: LeadName;
  /** Пояснение под плёнкой. */
  note?: ReactNode;
}

interface Props {
  options: PauseOption[];
  duration?: number;
  initial?: string;
}

/** Запас снизу под две строки скобок, мВ. */
const ROOM = 1.3;
/** Допуск «пауза полная», с. */
const TOL = 0.04;

interface Measure {
  start: number;
  r_1: number;
  r0: number;
  rEs: number;
  r2: number;
  rr: number;
  coupling: number;
  pause: number;
  sum: number;
  full: boolean;
  es: TimedBeat;
}

function measure(preset: Preset, lead: LeadName, duration: number): { m: Measure | null; range: [number, number] } {
  const rec = generate(preset, { duration: 14 });
  const qrs = rec.beats.filter((b) => b.qrsOn !== undefined && b.marks.rPeak !== undefined);
  // первая экстрасистола, перед которой два синусовых комплекса (чтобы измерить обычный R-R)
  const isEctopic = (b: TimedBeat) => !!b.label || (b.vKind && b.vKind !== 'normal') || b.pKind === 'ectopic' || b.pKind === 'retrograde';
  let m: Measure | null = null;
  for (let i = 2; i < qrs.length - 1; i++) {
    const b = qrs[i];
    if (!isEctopic(b) || isEctopic(qrs[i - 1]) || isEctopic(qrs[i - 2]) || isEctopic(qrs[i + 1])) continue;
    const r_1 = qrs[i - 2].marks.rPeak!;
    if (r_1 < 0.5) continue;
    const r0 = qrs[i - 1].marks.rPeak!;
    const rEs = b.marks.rPeak!;
    const r2 = qrs[i + 1].marks.rPeak!;
    const rr = r0 - r_1;
    const coupling = rEs - r0;
    const pause = r2 - rEs;
    const sum = coupling + pause;
    m = { start: r_1 - 0.45, r_1, r0, rEs, r2, rr, coupling, pause, sum, full: Math.abs(sum - 2 * rr) <= TOL, es: b };
    break;
  }
  const st = m?.start ?? 0.5;
  const [lo, hi] = autoRange(rec, lead, st, st + duration);
  return { m, range: [lo - ROOM, hi] };
}

export function RhythmPause({ options, duration = 5, initial }: Props) {
  const [id, setId] = useState(initial ?? options[0].id);
  const opt = options.find((o) => o.id === id) ?? options[0];
  const preset = typeof opt.preset === 'string' ? getPreset(opt.preset) : opt.preset;
  const lead = opt.lead ?? 'II';
  const { m, range } = useMemo(() => measure(preset, lead, duration), [preset, lead, duration]);

  // Скобки с подписями требуют места: на узком экране плёнка прокручивается внутри, а не сжимается
  const scrollRef = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setOverflow(el.scrollWidth > el.clientWidth + 1));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const minWidth = Math.round((8 + duration * 25) * 4);

  const overlay = (g: StripGeometry) => {
    if (!m) return null;
    const bottom = g.y(range[0]);
    const yA = bottom - g.px(44);
    const yB = bottom - g.px(14);
    const expected = m.r0 + 2 * m.rr;
    const top = g.y(range[1]) + g.px(24);
    const bracket = (a: number, b: number, y: number, color: string, text: string, key: string, anchor: 'middle' | 'end' = 'middle') => {
      const x1 = g.x(a);
      const x2 = g.x(b);
      const tx = anchor === 'end' ? x2 - g.px(6) : (x1 + x2) / 2;
      return (
        <g key={key} stroke={color} fill={color}>
          <line x1={x1} x2={x2} y1={y} y2={y} strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
          <line x1={x1} x2={x1} y1={y - g.px(5)} y2={y + g.px(5)} strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
          <line x1={x2} x2={x2} y1={y - g.px(5)} y2={y + g.px(5)} strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
          <text x={tx} y={y - g.px(6)} fontSize={g.px(11.5)} fontWeight={700} textAnchor={anchor} stroke="none" fill={waveText(color)}>
            {text}
          </text>
        </g>
      );
    };
    const guide = (t: number, key: string, dashed = true, color = 'var(--text-3)') => (
      <line
        key={key}
        x1={g.x(t)}
        x2={g.x(t)}
        y1={top}
        y2={bottom - g.px(4)}
        stroke={color}
        strokeWidth={1}
        strokeDasharray={dashed ? '3 3' : undefined}
        vectorEffect="non-scaling-stroke"
      />
    );
    const gap = 2 * m.rr - m.sum;
    return (
      <g aria-hidden="true">
        {guide(m.r0, 'g0')}
        {guide(m.rEs, 'g1')}
        {guide(m.r2, 'g2')}
        {!m.full && guide(expected, 'gx', true, 'var(--accent)')}
        {!m.full && gap > 0.02 && (
          <rect x={g.x(m.r2)} y={top} width={g.x(expected) - g.x(m.r2)} height={bottom - top} fill="var(--accent)" opacity={0.1} />
        )}
        {bracket(m.r0, m.rEs, yA, 'var(--wave-rr)', `сцепление ${fmtSec(m.coupling)}`, 'bA', 'end')}
        {bracket(m.rEs, m.r2, yA, 'var(--heart)', `пауза ${fmtSec(m.pause)}`, 'bB')}
        {bracket(m.r0, expected, yB, 'var(--accent)', `2 × R-R = ${fmtSec(2 * m.rr)}`, 'bC')}
      </g>
    );
  };

  return (
    <div className={s.root}>
      {options.length > 1 && (
        <div className={s.seg}>
          <SegmentedControl label="Экстрасистола" value={opt.id} onChange={(v) => setId(v)} options={options.map((o) => ({ value: o.id, label: o.label }))} />
        </div>
      )}
      <div
        ref={scrollRef}
        className={s.scroller}
        tabIndex={overflow ? 0 : undefined}
        role={overflow ? 'region' : undefined}
        aria-label={overflow ? 'Плёнка с разметкой паузы — прокрутите по горизонтали' : undefined}
      >
        <div style={{ minWidth: `${minWidth}px` }}>
      <EcgStrip
        className={s.strip}
        preset={preset}
        lead={lead}
        start={m?.start ?? 0.5}
        duration={duration}
        range={range}
        hideNote
        overlay={overlay}
        ariaLabel={`${preset.title}, отведение ${lead}. Скобки: интервал сцепления, компенсаторная пауза и два синусовых R-R.`}
      />
        </div>
      </div>
      <div className={s.note}>Схематичное учебное изображение · 25 мм/с · 10 мм/мВ</div>
      {m && (
        <div className={`${s.card} ${m.full ? s.full : s.part}`} aria-live="polite">
          <div className={s.verdict}>
            {m.full ? <CheckCircle size={22} weight="fill" aria-hidden="true" /> : <MinusCircle size={22} weight="fill" aria-hidden="true" />}
            <strong>{m.full ? 'Пауза полная' : 'Пауза неполная'}</strong>
          </div>
          <p className={`${s.calc} num`}>
            Сцепление {fmtSec(m.coupling)} + пауза {fmtSec(m.pause)} = <strong>{fmtSec(m.sum)}</strong>
            {m.full ? ' = ' : ' < '}2 × R-R ({fmtSec(2 * m.rr)}).
          </p>
          {!m.full && (
            <p className={s.calc}>
              Следующий синусовый комплекс пришёл раньше «ожидаемого» на <span className="num">{fmtSec(2 * m.rr - m.sum)}</span>, хотя сама пауза (
              <span className="num">{fmtSec(m.pause)}</span>) чуть длиннее обычного R-R (<span className="num">{fmtSec(m.rr)}</span>).
            </p>
          )}
          {opt.note && <p className={s.calc}>{opt.note}</p>}
        </div>
      )}
    </div>
  );
}
