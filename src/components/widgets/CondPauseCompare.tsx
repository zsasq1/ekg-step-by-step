/**
 * Интерактив урока «СА- и внутрипредсердная блокада»: пауза при СА-блокаде и при АВ-блокаде II степени.
 * Над плёнкой — интервалы P-P; в паузе либо «пропавший» P (пунктир — где он должен был быть), либо настоящий P без QRS.
 */
import { motion, useReducedMotion } from 'motion/react';
import { useState, type ReactNode } from 'react';
import { EcgStrip, type StripGeometry } from '../ecg/EcgStrip';
import { getPreset } from '../../ecg';
import { fmtNum } from '../../ecg/measure';
import { SegmentedControl } from '../ui/SegmentedControl';
import s from './CondPauseCompare.module.css';

type Mode = 'sa-block' | 'av2-mobitz2';

const INFO: Record<Mode, { label: string; title: string; text: string; where: string }> = {
  'sa-block': {
    label: 'СА-блокада',
    title: 'Синоатриальная блокада',
    text: 'Импульс синусового узла не вышел к предсердиям — не возбудились ни предсердия, ни желудочки. Выпал весь цикл PQRST.',
    where: 'В паузе зубца P нет: пунктиром показано, где он должен был появиться. Пауза = 2 × P-P.',
  },
  'av2-mobitz2': {
    label: 'АВ-блокада II ст.',
    title: 'АВ-блокада II степени (Мобитц II)',
    text: 'Синусовый импульс возбудил предсердия, но не прошёл через АВ-узел — выпал только QRS (и T).',
    where: 'В паузе зубец P на месте — он отмечен как «P без QRS». Пауза тоже равна 2 × P-P, поэтому смотрим не на длину паузы, а на P.',
  },
};

const START = 1.2;
const DURATION = 6;
const RANGE: [number, number] = [-0.7, 1.85];

export function CondPauseCompare() {
  const [mode, setMode] = useState<Mode>('sa-block');
  const reduce = useReducedMotion();
  const info = INFO[mode];
  const preset = getPreset(mode);

  return (
    <div className={s.root}>
      <SegmentedControl label="Вид паузы" value={mode} onChange={setMode} options={(Object.keys(INFO) as Mode[]).map((m) => ({ value: m, label: INFO[m].label }))} />
      <motion.div key={mode} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
        <EcgStrip
          preset={preset}
          lead="II"
          start={START}
          duration={DURATION}
          range={RANGE}
          labels={false}
          overlay={(g) => <PauseOverlay g={g} />}
          ariaLabel={`${info.title}, отведение II. ${info.where}`}
        />
      </motion.div>
      <div className={s.card} aria-live="polite">
        <h3 className={s.title}>{info.title}</h3>
        <p>{info.text}</p>
        <p className={s.where}>{info.where}</p>
      </div>
    </div>
  );
}

function PauseOverlay({ g }: { g: StripGeometry }) {
  const { x, y, px } = g;
  const ps = g.rec.beats.filter((b) => b.pOn !== undefined).sort((a, b) => a.pOn! - b.pOn!);
  // Базовый P-P — минимальный интервал между соседними P
  const gaps = ps.slice(1).map((b, i) => b.pOn! - ps[i].pOn!);
  const pp = Math.min(...gaps);
  const yb = y(1.6);
  const out: ReactNode[] = [];
  ps.forEach((b, i) => {
    const next = ps[i + 1];
    if (!next) return;
    const a = b.pOn!;
    const z = next.pOn!;
    if (a < g.t0 - 0.01 || z > g.t1) return;
    const long = z - a > pp * 1.5;
    const cls = long ? s.pauseBracket : s.bracket;
    out.push(
      <g key={`pp${i}`} className={cls}>
        <line x1={x(a)} x2={x(z)} y1={yb} y2={yb} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        <line x1={x(a)} x2={x(a)} y1={yb - px(4)} y2={yb + px(4)} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        <line x1={x(z)} x2={x(z)} y1={yb - px(4)} y2={yb + px(4)} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        <text x={(x(a) + x(z)) / 2} y={yb - px(5)} fontSize={px(11)} textAnchor="middle" className={`${s.bracketText} num`}>
          {long ? `2 × P-P = ${fmtNum(z - a, 2)} с` : fmtNum(z - a, 2)}
        </text>
      </g>,
    );
    if (long) {
      // «Пропавший» P — пунктирный контур там, где он ожидался
      const t = a + pp;
      const y0 = y(0);
      out.push(
        <g key={`ghost${i}`}>
          <rect x={x(t - 0.05)} y={y(0.62)} width={x(t + 0.14) - x(t - 0.05)} height={y(-0.18) - y(0.62)} rx={px(6)} className={s.ghostBox} vectorEffect="non-scaling-stroke" />
          <path d={`M${x(t)} ${y0} C ${x(t + 0.02)} ${y(0.3)} ${x(t + 0.07)} ${y(0.3)} ${x(t + 0.09)} ${y0}`} className={s.ghost} vectorEffect="non-scaling-stroke" />
          <text x={x(t + 0.045)} y={y(0.62) - px(5)} fontSize={px(11)} textAnchor="middle" className={s.ghostText}>
            здесь ждали P
          </text>
        </g>,
      );
    }
  });
  // Заблокированные P (АВ-блокада)
  ps.filter((b) => b.qrsOn === undefined && b.pOn! >= g.t0 && b.pOn! <= g.t1 - 0.1).forEach((b, i) => {
    const xc = x(b.pOn! + 0.045);
    out.push(
      <g key={`blk${i}`}>
        <circle cx={xc} cy={y(0.07)} r={px(11)} className={s.ring} vectorEffect="non-scaling-stroke" />
        <text x={xc} y={y(0.07) - px(16)} fontSize={px(11)} textAnchor="middle" className={s.blockText}>
          P без QRS
        </text>
      </g>,
    );
  });
  return <g aria-hidden="true">{out}</g>;
}
