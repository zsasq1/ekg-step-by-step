/**
 * AlgoAxisQuiz — «обратная задача»: показываем шесть отведений от конечностей для случайного угла,
 * студент выбирает класс положения ЭОС → проверка с разбором (порядок R, знаки R − S, колесо с вектором).
 * Углы берутся не ближе 8–10° к границам классов, чтобы ответ однозначно читался по плёнке.
 */
import { ArrowRight, CheckCircle, XCircle } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AXIS_LABEL, classifyAxis, type AxisClass } from '../../ecg';
import { AlgoLimbLeads, limbData } from './AlgoLimbLeads';
import { AXIS_RANGE, AxisDial, axisReasoning, fmtDeg, rOrder } from './AxisWheel';
import a from './AlgoShared.module.css';
import s from './AlgoAxisQuiz.module.css';

/** Безопасные диапазоны углов для каждого класса. */
const POOL: Array<{ cls: AxisClass; from: number; to: number }> = [
  { cls: 'normal', from: 42, to: 60 },
  { cls: 'horizontal', from: 14, to: 22 },
  { cls: 'vertical', from: 80, to: 87 },
  { cls: 'left', from: -18, to: -8 },
  { cls: 'sharpLeft', from: -72, to: -42 },
  { cls: 'right', from: 100, to: 112 },
  { cls: 'sharpRight', from: 134, to: 168 },
];
const OPTIONS: Array<Exclude<AxisClass, 'indeterminate'>> = ['normal', 'horizontal', 'vertical', 'left', 'sharpLeft', 'right', 'sharpRight'];
/** Группы «по смыслу»: ошибка внутри группы — ошибка в степени, а не в направлении. */
const FAMILY: Record<Exclude<AxisClass, 'indeterminate'>, 'norm' | 'left' | 'right'> = {
  normal: 'norm',
  horizontal: 'norm',
  vertical: 'norm',
  left: 'left',
  sharpLeft: 'left',
  right: 'right',
  sharpRight: 'right',
};
const NEAR_MISS: Record<'norm' | 'left' | 'right', string> = {
  norm: 'Ось действительно в пределах нормы (0…+90°), но вариант положения другой.',
  left: 'Направление верное — ось отклонена влево, но степень другая (граница −30°).',
  right: 'Направление верное — ось отклонена вправо, но степень другая (граница +120°).',
};

function randomAngle(prevCls?: AxisClass) {
  const pool = POOL.filter((p) => p.cls !== prevCls);
  const p = pool[Math.floor(Math.random() * pool.length)];
  return p.from + Math.floor(Math.random() * (p.to - p.from + 1));
}

export function AlgoAxisQuiz() {
  const [angle, setAngle] = useState(() => randomAngle('normal'));
  const [picked, setPicked] = useState<AxisClass | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const cls = classifyAxis(angle);
  const d = useMemo(() => limbData(angle), [angle]);
  const steps = useMemo(() => axisReasoning(d.amps, cls), [d, cls]);
  const answered = picked !== null;
  const right = picked === cls;
  const fam = cls === 'indeterminate' ? null : FAMILY[cls];
  const nearMiss = answered && !right && fam !== null && picked !== 'indeterminate' && FAMILY[picked] === fam;
  const nextRef = useRef<HTMLButtonElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  // Фокус не теряется: после ответа — на «Следующая ЭКГ» (варианты становятся disabled), после перехода — на первый вариант.
  useEffect(() => {
    if (!moved.current) return;
    if (answered) nextRef.current?.focus({ preventScroll: true });
    else optionsRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
  }, [answered, angle]);

  const pick = (c: AxisClass) => {
    if (answered) return;
    moved.current = true;
    setPicked(c);
    setScore((sc) => ({ right: sc.right + (c === cls ? 1 : 0), total: sc.total + 1 }));
  };
  const next = () => {
    setAngle(randomAngle(cls));
    setPicked(null);
  };

  return (
    <div className={a.stack}>
      <div className={a.spread}>
        <span className={a.label}>Определите положение ЭОС по шести отведениям</span>
        <span className={`${a.muted} num`} aria-live="polite">
          {score.total ? `Верно: ${score.right} из ${score.total}` : ' '}
        </span>
      </div>

      <AlgoLimbLeads angle={angle} showNet={answered} compact />

      <div className={a.row} role="group" aria-label="Варианты ответа" ref={optionsRef}>
        {OPTIONS.map((c) => {
          const state = answered ? (c === cls ? a.chipOk : c === picked ? a.chipBad : '') : '';
          return (
            <button key={c} type="button" className={`${a.chip} ${state}`} onClick={() => pick(c)} disabled={answered} aria-pressed={picked === c}>
              {AXIS_LABEL[c][0].toUpperCase() + AXIS_LABEL[c].slice(1)}
            </button>
          );
        })}
      </div>

      <div aria-live="polite">
        {answered && (
          <div className={s.result}>
            <div className={`${a.feedback} ${right ? a.ok : a.bad}`}>
              {right ? <CheckCircle size={22} weight="fill" aria-hidden="true" /> : <XCircle size={22} weight="fill" aria-hidden="true" />}
              <div>
                <p>
                  <strong>{right ? 'Верно.' : 'Не совсем.'}</strong> α = <strong className="num">{fmtDeg(angle)}</strong> — {AXIS_LABEL[cls]} ({AXIS_RANGE[cls]}).
                  {nearMiss && fam && <> {NEAR_MISS[fam]}</>}
                </p>
                <p>
                  Визуально: <strong className="num">{rOrder(d.amps)}</strong>
                  {cls === 'sharpLeft' || cls === 'left' ? ', SIII > RIII' : cls === 'right' || cls === 'sharpRight' ? ', SI > RI' : ''}.
                </p>
                <ol className={s.steps}>
                  {steps.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ol>
              </div>
            </div>
            <AxisDial angle={angle} projections className={s.dial} />
          </div>
        )}
      </div>

      {answered && (
        <div>
          <button ref={nextRef} type="button" className={`${a.btn} ${a.primary}`} onClick={next}>
            Следующая ЭКГ <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
