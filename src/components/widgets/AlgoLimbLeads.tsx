/**
 * Шесть отведений от конечностей для заданного угла ЭОС — по одному комплексу PQRST в каждом.
 * Общий масштаб (10 мм/мВ, одинаковый диапазон) — амплитуды можно сравнивать между отведениями.
 * Используется в AxisWheel и AlgoAxisQuiz. Расчёт дешёвый (один комплекс), мемоизирован по углу.
 */
import { memo, useId, useMemo } from 'react';
import { generate, getPreset, qrsAmplitudes, type LimbLead, type Preset, type QrsAmplitudes, type RhythmBuilder } from '../../ecg';
import { fmtNum } from '../../ecg/measure';
import { MM_PER_MV, PaperDefs, PaperGrid, tracePath } from '../ecg/paper';
import s from './AlgoLimbLeads.module.css';

export const LIMB_ORDER: LimbLead[] = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF'];
const BASE = getPreset('normal');
const ONE_BEAT: RhythmBuilder = () => ({ events: [{ pOn: 0.04, qrsOn: 0.2 }] });
const T1 = 0.68;
const W = T1 * 25;
const HI = 1.3;
const LO = -1.15;
const H = (HI - LO) * MM_PER_MV;
const BASELINE = HI * MM_PER_MV;
/** |R − S| меньше этого (мм) — показываем «≈ 0». */
export const NEAR_ZERO_MM = 0.8;

export interface LimbData {
  angle: number;
  /** Пути кривых в координатах ячейки (мм). */
  paths: Record<LimbLead, string>;
  amps: Record<LimbLead, QrsAmplitudes>;
}

/** Морфология и амплитуды шести отведений для угла (кеш на 360 значений). */
const cache = new Map<number, LimbData>();
export function limbData(angle: number): LimbData {
  const key = Math.round(angle);
  const hit = cache.get(key);
  if (hit) return hit;
  const preset: Preset = { ...BASE, id: `algo-axis-${key}`, morph: { ...BASE.morph, axis: key }, rhythm: ONE_BEAT };
  const rec = generate(preset, { duration: T1 + 0.05 });
  const paths = {} as Record<LimbLead, string>;
  const amps = {} as Record<LimbLead, QrsAmplitudes>;
  for (const l of LIMB_ORDER) {
    paths[l] = tracePath(rec, l, 0, T1, 25, 0, BASELINE);
    amps[l] = qrsAmplitudes(preset.morph, l);
  }
  const d = { angle: key, paths, amps };
  if (cache.size > 400) cache.clear();
  cache.set(key, d);
  return d;
}

/** «+9 мм», «−3,5 мм», «≈ 0». */
export function fmtNet(mvNet: number) {
  const v = mvNet * MM_PER_MV;
  if (Math.abs(v) < NEAR_ZERO_MM) return '≈ 0';
  const r = Math.round(v * 2) / 2;
  return `${r > 0 ? '+' : '−'}${fmtNum(Math.abs(r), Number.isInteger(r) ? 0 : 1)} мм`;
}

interface Props {
  angle: number;
  /** Показать под каждым отведением R − S и метки «max» / «R ≈ S». */
  showNet?: boolean;
  /** Компактная сетка (6 в ряд на широком экране). */
  compact?: boolean;
  className?: string;
}

/** Шесть мини-плёнок отведений от конечностей. */
export const AlgoLimbLeads = memo(function AlgoLimbLeads({ angle, showNet = true, compact, className = '' }: Props) {
  const d = useMemo(() => limbData(angle), [angle]);
  const id = useId().replace(/:/g, '');
  const maxLead = LIMB_ORDER.reduce((b, l) => (d.amps[l].net > d.amps[b].net ? l : b), LIMB_ORDER[0]);
  const zeroLead = LIMB_ORDER.reduce((b, l) => (Math.abs(d.amps[l].net) < Math.abs(d.amps[b].net) ? l : b), LIMB_ORDER[0]);

  return (
    <ul className={`${s.grid} ${compact ? s.compact : ''} ${className}`} aria-label="Отведения от конечностей">
      {LIMB_ORDER.map((l) => {
        const net = d.amps[l].net;
        const isMax = showNet && l === maxLead;
        const isZero = showNet && l === zeroLead;
        return (
          <li key={l} className={`${s.cell} ${isMax ? s.cellMax : ''} ${isZero ? s.cellZero : ''}`}>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              width="100%"
              className={s.svg}
              role="img"
              aria-label={`Отведение ${l}${showNet ? `: R − S ${fmtNet(net)}` : ''}`}
            >
              <PaperDefs id={`${id}${l}`} u={0.2} />
              <PaperGrid id={`${id}${l}`} width={W} height={H} />
              <path d={d.paths[l]} fill="none" stroke="var(--trace)" strokeWidth={1.6} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
              <text x={1} y={3.6} className={s.lead}>
                {l}
              </text>
            </svg>
            {showNet && (
              <div className={s.meta}>
                <span className={`${s.net} num`}>R − S {fmtNet(net)}</span>
                {isMax && <span className={s.tagMax}>max</span>}
                {isZero && !isMax && <span className={s.tagZero}>R ≈ S</span>}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
});
