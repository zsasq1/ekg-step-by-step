/**
 * Интерактив урока «Предсердия: P-pulmonale и P-mitrale»: зубец P во II и V1 крупно (50 мм/с)
 * с порогами методички — амплитуда 2,5 мм и длительность 0,10 с — и автоматическими измерениями.
 */
import { motion, useReducedMotion } from 'motion/react';
import { useMemo, useState } from 'react';
import { EcgStrip, type StripGeometry } from '../ecg/EcgStrip';
import { generate, getPreset, type LeadName, type Recording, type TimedBeat } from '../../ecg';
import { fmtNum, fmtSec } from '../../ecg/measure';
import { LIMITS } from '../../content/norms';
import { SegmentedControl } from '../ui/SegmentedControl';
import s from './HypPWave.module.css';

type Mode = 'normal' | 'p-pulmonale' | 'p-mitrale';

const INFO: Record<Mode, { label: string; form: string; verdict: string; why: string }> = {
  normal: {
    label: 'Норма',
    form: 'куполообразный, туповершинный',
    verdict: 'Зубец P в норме',
    why: 'Правое предсердие возбуждается чуть раньше левого: восходящая часть P — правое, нисходящая — левое. Две волны сливаются в один невысокий куполообразный зубец.',
  },
  'p-pulmonale': {
    label: 'P-pulmonale',
    form: 'высокий, остроконечный',
    verdict: 'Дилатация правого предсердия — P-pulmonale',
    why: 'Увеличенное правое предсердие даёт большую волну, которая заканчивается одновременно с левой. Волны складываются по высоте, а общая ширина P не меняется.',
  },
  'p-mitrale': {
    label: 'P-mitrale',
    form: 'широкий, двугорбый',
    verdict: 'Дилатация левого предсердия — P-mitrale',
    why: 'Левое предсердие возбуждается дольше и заканчивает позже — вторая вершина отходит от первой: P расширяется и раздваивается, а в V1 углубляется отрицательная (левопредсердная) фаза.',
  },
};

const ORDER: Mode[] = ['normal', 'p-pulmonale', 'p-mitrale'];
const RANGES: Record<'II' | 'V1', [number, number]> = { II: [-0.45, 1.3], V1: [-1.15, 0.55] };
const WINDOW = 0.62;

interface PMeasure {
  start: number;
  beat: TimedBeat;
  ampII: number;
  dur: number;
  v1pos: number;
  v1neg: number;
}

function measure(rec: Recording): PMeasure {
  const beat = rec.beats.find((b) => b.pOn !== undefined && b.qrsOn !== undefined && b.pOn > 0.5)!;
  const a = beat.marks.pOn!;
  const z = beat.marks.pOff!;
  let ampII = 0;
  let v1pos = 0;
  let v1neg = 0;
  for (let t = a; t <= z + 0.01; t += 0.002) {
    ampII = Math.max(ampII, rec.sample('II', t));
    const v = rec.sample('V1', t);
    v1pos = Math.max(v1pos, v);
    v1neg = Math.min(v1neg, v);
  }
  return { start: a - 0.08, beat, ampII, dur: z - a, v1pos, v1neg };
}

export function HypPWave() {
  const [mode, setMode] = useState<Mode>('p-pulmonale');
  const reduce = useReducedMotion();
  const preset = getPreset(mode);
  const m = useMemo(() => measure(generate(preset, { duration: 4 })), [preset]);
  const info = INFO[mode];
  const tallP = m.ampII * 10 > LIMITS.pAmpMaxMm + 0.05;
  const wideP = m.dur > LIMITS.pDurMax + 0.001;

  const overlayII = (g: StripGeometry) => <OverlayII g={g} m={m} tall={tallP} wide={wideP} />;
  const overlayV1 = (g: StripGeometry) => <OverlayV1 g={g} m={m} />;

  return (
    <div className={s.root}>
      <SegmentedControl label="Форма зубца P" value={mode} onChange={setMode} options={ORDER.map((k) => ({ value: k, label: INFO[k].label }))} />
      <motion.div
        key={mode}
        className={s.strips}
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      >
        {(['II', 'V1'] as LeadName[]).map((lead) => (
          <EcgStrip
            key={lead}
            preset={preset}
            lead={lead}
            start={m.start}
            duration={WINDOW}
            speed={50}
            range={RANGES[lead as 'II' | 'V1']}
            highlight={['P']}
            highlightBeat={0}
            labels={false}
            hideNote
            overlay={lead === 'II' ? overlayII : overlayV1}
            ariaLabel={`Зубец P в отведении ${lead} крупно, 50 мм/с: ${info.label}.`}
          />
        ))}
      </motion.div>

      <div className={s.card} aria-live="polite">
        <dl className={s.dl}>
          <div>
            <dt>P во II: амплитуда</dt>
            <dd className={tallP ? s.bad : s.ok}>
              <span className="num">{fmtNum(m.ampII * 10)} мм</span> <span className={s.hint}>{tallP ? '> 2,5 мм — увеличена' : '≤ 2,5 мм — норма'}</span>
            </dd>
          </div>
          <div>
            <dt>P во II: длительность</dt>
            <dd className={wideP ? s.bad : s.ok}>
              <span className="num">{fmtSec(m.dur)}</span> <span className={s.hint}>{wideP ? '> 0,10 с — уширен' : '≤ 0,10 с — норма'}</span>
            </dd>
          </div>
          <div>
            <dt>Форма во II</dt>
            <dd>{info.form}</dd>
          </div>
          <div>
            <dt>P в V1 (фазы)</dt>
            <dd>
              <span className="num">
                +{fmtNum(m.v1pos * 10)} / −{fmtNum(Math.abs(m.v1neg) * 10)} мм
              </span>{' '}
              <span className={s.hint}>
                {mode === 'p-pulmonale' ? 'преобладает первая, положительная фаза' : mode === 'p-mitrale' ? 'углублена и расширена вторая, отрицательная фаза' : 'небольшие фазы'}
              </span>
            </dd>
          </div>
        </dl>
        <p className={s.verdict}>{info.verdict}</p>
        <p className={s.why}>{info.why}</p>
      </div>
    </div>
  );
}

function OverlayII({ g, m, tall, wide }: { g: StripGeometry; m: PMeasure; tall: boolean; wide: boolean }) {
  const { x, y, px } = g;
  const a = m.beat.marks.pOn!;
  const z = m.beat.marks.pOff!;
  const yt = y(LIMITS.pAmpMaxMm / 10);
  const yb = y(-0.22);
  return (
    <g aria-hidden="true">
      <line x1={g.x0} x2={g.width} y1={yt} y2={yt} className={s.threshold} vectorEffect="non-scaling-stroke" />
      <text x={g.width - px(4)} y={yt - px(4)} fontSize={px(11)} textAnchor="end" className={s.thresholdText}>
        2,5 мм
      </text>
      <g className={wide ? s.bracketBad : s.bracket}>
        <line x1={x(a)} x2={x(z)} y1={yb} y2={yb} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        <line x1={x(a)} x2={x(a)} y1={yb - px(4)} y2={yb + px(4)} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        <line x1={x(z)} x2={x(z)} y1={yb - px(4)} y2={yb + px(4)} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        <text x={(x(a) + x(z)) / 2} y={yb + px(15)} fontSize={px(11)} textAnchor="middle" className={`${s.bracketText} num`}>
          {fmtSec(z - a)}
        </text>
      </g>
      <text x={x(z) + px(4)} y={y(m.ampII) + px(4)} fontSize={px(11)} className={`${tall ? s.badText : s.valText} num`}>
        {fmtNum(m.ampII * 10)} мм
      </text>
    </g>
  );
}

function OverlayV1({ g, m }: { g: StripGeometry; m: PMeasure }) {
  const { x, y, px } = g;
  const a = m.beat.marks.pOn!;
  const z = m.beat.marks.pOff!;
  return (
    <g aria-hidden="true">
      {m.v1pos > 0.02 && (
        <text x={x(a) - px(2)} y={y(m.v1pos) - px(5)} fontSize={px(12)} textAnchor="middle" className={s.phasePos}>
          +
        </text>
      )}
      {m.v1neg < -0.02 && (
        <text x={x(z) - px(2)} y={y(m.v1neg) + px(14)} fontSize={px(13)} textAnchor="middle" className={s.phaseNeg}>
          −
        </text>
      )}
    </g>
  );
}
