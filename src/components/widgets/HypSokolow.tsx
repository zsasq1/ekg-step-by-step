/**
 * Интерактив урока «Желудочки: ГЛЖ и ГПЖ»: калькулятор индекса Соколова–Лайона (S V1/V2 + R V5/V6).
 * Студент «измеряет» зубцы кликом по плёнке (или вводит мм с клавиатуры), получает сумму и вывод;
 * затем может сверить свои измерения с точными значениями.
 */
import { ArrowCounterClockwise, Eye, Minus, Plus } from '@phosphor-icons/react';
import { useId, useMemo, useState } from 'react';
import { EcgStrip, type StripGeometry } from '../ecg/EcgStrip';
import { generate, getPreset, qrsAmplitudes, type LeadName } from '../../ecg';
import { fmtNum } from '../../ecg/measure';
import { Button } from '../ui/Button';
import { SegmentedControl } from '../ui/SegmentedControl';
import s from './HypSokolow.module.css';

type CaseId = 'lvh' | 'normal' | 'rvh';
const CASES: Array<{ value: CaseId; label: string }> = [
  { value: 'lvh', label: 'ЭКГ 1' },
  { value: 'normal', label: 'ЭКГ 2' },
  { value: 'rvh', label: 'ЭКГ 3' },
];
const S_RANGE: [number, number] = [-2.4, 1.4];
const R_RANGE: [number, number] = [-0.8, 3.0];
/** Индекс Соколова–Лайона: порог методички — > 35 мм; Rv5,6 > 25 мм. */
const SOKOLOW = 35;
const RV5_MAX = 25;
const TOL = 1.5;

const round05 = (v: number) => Math.round(v * 2) / 2;

export function HypSokolow() {
  const [caseId, setCaseId] = useState<CaseId>('lvh');
  const [sLead, setSLead] = useState<'V1' | 'V2'>('V1');
  const [rLead, setRLead] = useState<'V5' | 'V6'>('V5');
  const [sVal, setSVal] = useState<number | null>(null);
  const [rVal, setRVal] = useState<number | null>(null);
  const [reveal, setReveal] = useState(false);
  const preset = getPreset(caseId);
  const truth = useMemo(
    () => ({ s: round05(qrsAmplitudes(preset.morph, sLead).s * 10), r: round05(qrsAmplitudes(preset.morph, rLead).r * 10) }),
    [preset, sLead, rLead],
  );

  const reset = () => {
    setSVal(null);
    setRVal(null);
    setReveal(false);
  };
  const pickCase = (v: CaseId) => {
    setCaseId(v);
    reset();
  };

  const sum = sVal !== null && rVal !== null ? sVal + rVal : null;
  const lvh = sum !== null && sum > SOKOLOW;

  return (
    <div className={s.root}>
      <div className={s.toolbar}>
        <SegmentedControl label="Выберите ЭКГ" value={caseId} onChange={pickCase} options={CASES} />
        <div className={s.leadPick}>
          <SegmentedControl size="sm" label="Отведение для S" value={sLead} onChange={(v) => { setSLead(v); setSVal(null); setReveal(false); }} options={[{ value: 'V1', label: 'S V1' }, { value: 'V2', label: 'S V2' }]} />
          <SegmentedControl size="sm" label="Отведение для R" value={rLead} onChange={(v) => { setRLead(v); setRVal(null); setReveal(false); }} options={[{ value: 'V5', label: 'R V5' }, { value: 'V6', label: 'R V6' }]} />
        </div>
      </div>

      <div className={s.strips}>
        <MeasureStrip preset={caseId} lead={sLead} kind="S" value={sVal} onPick={setSVal} truth={reveal ? truth.s : null} />
        <MeasureStrip preset={caseId} lead={rLead} kind="R" value={rVal} onPick={setRVal} truth={reveal ? truth.r : null} />
      </div>

      <div className={s.inputs}>
        <MmInput label={`S в ${sLead}, мм`} value={sVal} onChange={setSVal} />
        <span className={s.plus} aria-hidden="true">
          +
        </span>
        <MmInput label={`R в ${rLead}, мм`} value={rVal} onChange={setRVal} />
        <span className={s.plus} aria-hidden="true">
          =
        </span>
        <div className={s.sum}>
          <span className={s.sumLabel}>Сумма</span>
          <span className={`${s.sumValue} num`}>{sum !== null ? `${fmtNum(sum)} мм` : '—'}</span>
        </div>
      </div>

      <div className={`${s.result} ${sum === null ? '' : lvh ? s.pos : s.neg}`} aria-live="polite">
        {sum === null ? (
          <p>Измерьте глубину S и высоту R: кликните по дну зубца S и по вершине R на плёнках или введите значения в миллиметрах (1 мм = 0,1 мВ).</p>
        ) : (
          <>
            <p className={s.verdict}>
              {sLead === 'V1' ? 'SV1' : 'SV2'} + {rLead === 'V5' ? 'RV5' : 'RV6'} = <span className="num">{fmtNum(sum)}</span> мм{' '}
              {lvh ? '> 35 мм — признак гипертрофии левого желудочка' : '≤ 35 мм — по индексу Соколова–Лайона ГЛЖ нет'}
            </p>
            {rVal !== null && (
              <p>
                {rLead === 'V5' ? 'RV5' : 'RV6'} = <span className="num">{fmtNum(rVal)}</span> мм{' '}
                {rVal > RV5_MAX ? '> 25 мм — ещё один критерий ГЛЖ по методичке.' : '≤ 25 мм — этот критерий не выполнен.'}
              </p>
            )}
            {reveal && (
              <p>
                Точно по плёнке: S ≈ <span className="num">{fmtNum(truth.s)}</span> мм
                {sVal !== null && Math.abs(sVal - truth.s) > TOL ? ' (ваше измерение неточно — мерьте от изолинии до дна S)' : ''}, R ≈{' '}
                <span className="num">{fmtNum(truth.r)}</span> мм
                {rVal !== null && Math.abs(rVal - truth.r) > TOL ? ' (ваше измерение неточно — мерьте от изолинии до вершины R)' : ''}. Это ЭКГ:{' '}
                <strong>{preset.title.toLowerCase()}</strong>.
              </p>
            )}
          </>
        )}
      </div>

      <div className={s.actions}>
        <Button variant="secondary" size="sm" icon={<Eye />} onClick={() => setReveal(true)} disabled={reveal}>
          Сверить с точными значениями
        </Button>
        <Button variant="ghost" size="sm" icon={<ArrowCounterClockwise />} onClick={reset}>
          Сбросить
        </Button>
      </div>
    </div>
  );
}

function MeasureStrip({
  preset,
  lead,
  kind,
  value,
  onPick,
  truth,
}: {
  preset: CaseId;
  lead: LeadName;
  kind: 'S' | 'R';
  value: number | null;
  onPick: (v: number) => void;
  truth: number | null;
}) {
  const [hover, setHover] = useState<{ x: number; mm: number } | null>(null);
  const start = useMemo(() => {
    const b = generate(getPreset(preset), { duration: 4 }).beats.find((x) => x.qrsOn !== undefined && x.qrsOn > 0.5)!;
    return b.qrsOn! - 0.45;
  }, [preset]);
  const overlay = (g: StripGeometry) => {
    const toVal = (e: { clientX: number; clientY: number }) => {
      const p = g.toMm(e.clientX, e.clientY);
      const mm = (g.baseline - p.y) * (kind === 'S' ? -1 : 1);
      return { x: p.x, mm: Math.max(0, round05(mm)) };
    };
    const lineFor = (mm: number, xx: number, cls: string, text: string, side: 'left' | 'right') => {
      const yy = kind === 'S' ? g.baseline + mm : g.baseline - mm;
      return (
        <g className={cls}>
          <line x1={g.x0} x2={g.width} y1={yy} y2={yy} strokeWidth={1.2} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
          <line x1={xx} x2={xx} y1={g.baseline} y2={yy} strokeWidth={2} vectorEffect="non-scaling-stroke" />
          <text
            x={side === 'left' ? g.x0 + g.px(4) : g.width - g.px(4)}
            y={kind === 'S' ? yy + g.px(15) : yy - g.px(6)}
            fontSize={g.px(12)}
            textAnchor={side === 'left' ? 'start' : 'end'}
            className={s.mText}
          >
            {text}
          </text>
        </g>
      );
    };
    const first = g.rec.beats.find((b) => b.qrsOn !== undefined && b.qrsOn > g.t0 + 0.1);
    const markX = first ? g.x(first.qrsOn! + 0.05) + g.px(14) : g.x(g.t0 + (g.t1 - g.t0) * 0.5);
    return (
      <g>
        <line x1={g.x0} x2={g.width} y1={g.baseline} y2={g.baseline} className={s.iso} vectorEffect="non-scaling-stroke" />
        {truth !== null && lineFor(truth, markX + g.px(8), s.truth, `точно ${fmtNum(truth)} мм`, 'right')}
        {value !== null && lineFor(value, markX, s.mine, `${kind} = ${fmtNum(value)} мм`, 'left')}
        {hover && value === null && lineFor(hover.mm, hover.x, s.hover, `${fmtNum(hover.mm)} мм`, 'left')}
        <rect
          x={g.x0}
          y={0}
          width={g.width - g.x0}
          height={g.height}
          fill="transparent"
          className={s.hit}
          aria-hidden="true"
          onPointerMove={(e) => setHover(toVal(e))}
          onPointerLeave={() => setHover(null)}
          onClick={(e) => onPick(toVal(e).mm)}
        />
      </g>
    );
  };
  return (
    <figure className={s.stripBox}>
      <figcaption className={s.stripTitle}>
        {kind === 'S' ? `Глубина S в ${lead}` : `Высота R в ${lead}`}
      </figcaption>
      <EcgStrip
        preset={preset}
        lead={lead}
        start={start}
        duration={1.5}
        range={kind === 'S' ? S_RANGE : R_RANGE}
        labels={false}
        hideNote
        overlay={overlay}
        ariaLabel={`Отведение ${lead}. Кликните по ${kind === 'S' ? 'дну зубца S' : 'вершине зубца R'}, чтобы измерить его в миллиметрах; или введите значение в поле ниже.`}
      />
    </figure>
  );
}

function MmInput({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number | null) => void }) {
  const id = useId();
  const step = (d: number) => onChange(Math.max(0, round05((value ?? 0) + d)));
  return (
    <div className={s.mm}>
      <label htmlFor={id} className={s.mmLabel}>
        {label}
      </label>
      <div className={s.mmRow}>
        <button type="button" className={s.stepBtn} onClick={() => step(-0.5)} aria-label={`${label}: уменьшить на 0,5`}>
          <Minus weight="bold" aria-hidden="true" />
        </button>
        <input
          id={id}
          className={`${s.mmInput} num`}
          type="number"
          inputMode="decimal"
          min={0}
          max={60}
          step={0.5}
          value={value ?? ''}
          placeholder="?"
          onChange={(e) => {
            const v = e.target.value.replace(',', '.');
            onChange(v === '' ? null : Math.max(0, Math.min(60, Number(v))));
          }}
        />
        <button type="button" className={s.stepBtn} onClick={() => step(0.5)} aria-label={`${label}: увеличить на 0,5`}>
          <Plus weight="bold" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
