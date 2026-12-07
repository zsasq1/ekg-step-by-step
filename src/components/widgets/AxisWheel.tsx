/**
 * AxisWheel — гексаксиальное колесо (система Бейли) + шесть отведений от конечностей.
 * Студент поворачивает вектор ЭОС (перетаскиванием, стрелками на ручке, слайдером или кнопками-пресетами)
 * и видит, как вживую меняются комплексы в I, II, III, aVR, aVL, aVF, алгебраические суммы R − S и класс оси.
 *
 * Экспорт: AxisDial (само колесо, можно только для показа), axisReasoning (рассуждение по знакам R − S), fmtDeg.
 */
import { useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { AXIS_LABEL, LIMB_ANGLE, axisFromLeads, classifyAxis, type AxisClass, type LimbLead, type QrsAmplitudes } from '../../ecg';
import { Toggle } from '../ui/Toggle';
import { AlgoLimbLeads, NEAR_ZERO_MM, fmtNet, limbData } from './AlgoLimbLeads';
import a from './AlgoShared.module.css';
import s from './AxisWheel.module.css';

const D2R = Math.PI / 180;

/** Угол в диапазон (−180°; 180°]. */
export const normDeg = (d: number) => {
  let x = ((((d + 180) % 360) + 360) % 360) - 180;
  if (x === -180) x = 180;
  return x;
};
/** «+50°», «−30°», «0°». */
export const fmtDeg = (d: number) => {
  const x = Math.round(normDeg(d));
  return `${x > 0 && x !== 180 ? '+' : x < 0 ? '−' : ''}${Math.abs(x)}°`;
};

/** Сектора по методичке (с. 91). */
const SECTORS: Array<{ from: number; to: number; cls: AxisClass }> = [
  { from: 0, to: 30, cls: 'horizontal' },
  { from: 30, to: 70, cls: 'normal' },
  { from: 70, to: 90, cls: 'vertical' },
  { from: 90, to: 120, cls: 'right' },
  { from: 120, to: 180, cls: 'sharpRight' },
  { from: -30, to: 0, cls: 'left' },
  { from: -90, to: -30, cls: 'sharpLeft' },
  { from: -180, to: -90, cls: 'indeterminate' },
];
export const AXIS_TONE: Record<AxisClass, 'ok' | 'warn' | 'bad' | 'neutral'> = {
  normal: 'ok',
  horizontal: 'ok',
  vertical: 'ok',
  left: 'warn',
  right: 'warn',
  sharpLeft: 'bad',
  sharpRight: 'bad',
  indeterminate: 'neutral',
};
const SECTOR_FILL: Record<AxisClass, { c: string; o: number }> = {
  normal: { c: 'var(--success)', o: 0.32 },
  horizontal: { c: 'var(--success)', o: 0.16 },
  vertical: { c: 'var(--success)', o: 0.16 },
  left: { c: 'var(--warning)', o: 0.26 },
  right: { c: 'var(--warning)', o: 0.26 },
  sharpLeft: { c: 'var(--danger)', o: 0.2 },
  sharpRight: { c: 'var(--danger)', o: 0.2 },
  indeterminate: { c: 'var(--text-3)', o: 0.14 },
};

const pt = (deg: number, r: number) => [Math.cos(deg * D2R) * r, Math.sin(deg * D2R) * r] as const;
function annulus(a0: number, a1: number, r0: number, r1: number) {
  const [x0, y0] = pt(a0, r1);
  const [x1, y1] = pt(a1, r1);
  const [x2, y2] = pt(a1, r0);
  const [x3, y3] = pt(a0, r0);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M ${x0} ${y0} A ${r1} ${r1} 0 ${large} 1 ${x1} ${y1} L ${x2} ${y2} A ${r0} ${r0} 0 ${large} 0 ${x3} ${y3} Z`;
}

interface DialProps {
  angle: number;
  /** Если задан — колесо интерактивное. */
  onChange?: (deg: number) => void;
  /** Завершение жеста (отпускание указателя) — для объявлений. */
  onCommit?: (deg: number) => void;
  /** Показать проекции вектора на оси I и aVF (графический способ). */
  projections?: boolean;
  className?: string;
}

/** Гексаксиальное колесо с вектором ЭОС. */
export function AxisDial({ angle, onChange, onCommit, projections = false, className = '' }: DialProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef<number | null>(null);
  const raf = useRef(0);
  const pending = useRef<number | null>(null);
  const interactive = !!onChange;
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const R = 100;
  const tipR = 84;
  const [tx, ty] = pt(angle, tipR);
  const [hx, hy] = pt(angle, R - 2);

  const angleAt = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return angle;
    const p = svg.createSVGPoint();
    p.x = clientX;
    p.y = clientY;
    const m = svg.getScreenCTM();
    if (!m) return angle;
    const q = p.matrixTransform(m.inverse());
    if (Math.hypot(q.x, q.y) < 6) return angle;
    return Math.round(normDeg(Math.atan2(q.y, q.x) / D2R));
  };
  const push = (deg: number) => {
    pending.current = deg;
    if (!raf.current)
      raf.current = requestAnimationFrame(() => {
        raf.current = 0;
        if (pending.current !== null) onChange?.(pending.current);
        pending.current = null;
      });
  };
  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!interactive || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const deg = angleAt(e.clientX, e.clientY);
    push(deg);
    dragging.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
    svgRef.current?.querySelector<SVGGElement>('[data-knob]')?.focus({ preventScroll: true });
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (dragging.current !== e.pointerId) return;
    push(angleAt(e.clientX, e.clientY));
  };
  const onUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (dragging.current !== e.pointerId) return;
    dragging.current = null;
    onCommit?.(pending.current ?? angle);
  };
  const onKey = (e: KeyboardEvent<SVGGElement>) => {
    let d = 0;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') d = e.shiftKey ? 15 : 5;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') d = e.shiftKey ? -15 : -5;
    else if (e.key === 'PageUp') d = 30;
    else if (e.key === 'PageDown') d = -30;
    else if (e.key === 'Home') {
      e.preventDefault();
      onChange?.(0);
      onCommit?.(0);
      return;
    } else return;
    e.preventDefault();
    const next = normDeg(Math.round(angle / 5) * 5 === angle ? angle + d : Math.round((angle + d) / 5) * 5);
    onChange?.(next);
    onCommit?.(next);
  };

  const labels = Array.from({ length: 12 }, (_, i) => -150 + i * 30);
  const posLead = (deg: number) => (Object.keys(LIMB_ANGLE) as LimbLead[]).find((l) => LIMB_ANGLE[l] === deg);

  return (
    <svg
      ref={svgRef}
      viewBox="-152 -146 304 292"
      className={`${s.dial} ${interactive ? s.dialInteractive : ''} ${className}`}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      role={interactive ? 'group' : 'img'}
      aria-label={`Гексаксиальная система отведений. Вектор ЭОС: ${fmtDeg(angle)}, ${AXIS_LABEL[classifyAxis(angle)]}.`}
    >
      <circle r={R} className={s.face} />
      {SECTORS.map((sec) => (
        <path key={sec.cls} d={annulus(sec.from, sec.to, 64, R)} fill={SECTOR_FILL[sec.cls].c} opacity={SECTOR_FILL[sec.cls].o} />
      ))}
      <circle r={64} className={s.inner} />
      {(Object.keys(LIMB_ANGLE) as LimbLead[]).map((l) => {
        const [x, y] = pt(LIMB_ANGLE[l], R);
        return (
          <g key={l}>
            <line x1={0} y1={0} x2={x} y2={y} className={s.axisPos} />
            <line x1={0} y1={0} x2={-x} y2={-y} className={s.axisNeg} />
            <circle cx={x} cy={y} r={2.4} className={s.pole} />
          </g>
        );
      })}
      {labels.map((deg) => {
        const lead = posLead(deg);
        const [x, y] = pt(deg, lead ? 121 : 116);
        const anchor = Math.cos(deg * D2R) > 0.3 ? 'start' : Math.cos(deg * D2R) < -0.3 ? 'end' : 'middle';
        const dy = Math.sin(deg * D2R) > 0.5 ? 6 : Math.sin(deg * D2R) < -0.5 ? -2 : 3;
        return (
          <text key={deg} x={x} y={y + dy} textAnchor={anchor} className={lead ? s.leadLabel : s.degLabel}>
            {lead ? (
              <>
                <tspan className={s.leadName}>{lead}</tspan>
                <tspan className={s.leadDeg}> {fmtDeg(deg)}</tspan>
              </>
            ) : (
              fmtDeg(deg)
            )}
          </text>
        );
      })}

      {projections && (
        <g className={s.proj}>
          <line x1={0} y1={0} x2={tx} y2={0} className={s.projVec} />
          <line x1={0} y1={0} x2={0} y2={ty} className={s.projVec} />
          <line x1={tx} y1={ty} x2={tx} y2={0} className={s.projDash} />
          <line x1={tx} y1={ty} x2={0} y2={ty} className={s.projDash} />
          <circle cx={tx} cy={0} r={3} className={s.projDot} />
          <circle cx={0} cy={ty} r={3} className={s.projDot} />
          <text x={tx / 2} y={ty > 0 ? -5 : 13} textAnchor="middle" className={s.projLabel}>
            I {tx >= 0 ? '+' : '−'}
          </text>
          <text x={tx > 0 ? -6 : 6} y={ty / 2 + 3} textAnchor={tx > 0 ? 'end' : 'start'} className={s.projLabel}>
            aVF {ty >= 0 ? '+' : '−'}
          </text>
        </g>
      )}

      {/* Вектор ЭОС */}
      <line x1={0} y1={0} x2={hx * 0.93} y2={hy * 0.93} className={s.vector} />
      <polygon
        points={`${hx},${hy} ${pt(angle - 5, R - 13).join(',')} ${pt(angle + 5, R - 13).join(',')}`}
        className={s.arrow}
      />
      <circle r={4} className={s.center} />
      {interactive ? (
        <g
          data-knob
          tabIndex={0}
          role="slider"
          aria-label="Вектор ЭОС, угол α"
          aria-valuemin={-179}
          aria-valuemax={180}
          aria-valuenow={Math.round(angle)}
          aria-valuetext={`${fmtDeg(angle)}, ${AXIS_LABEL[classifyAxis(angle)]}`}
          className={s.knob}
          onKeyDown={onKey}
        >
          <circle cx={tx} cy={ty} r={22} className={s.knobHit} />
          <circle cx={tx} cy={ty} r={15} className={s.knobRing} />
          <circle cx={tx} cy={ty} r={9} className={s.knobDot} />
        </g>
      ) : (
        <circle cx={tx} cy={ty} r={6} className={s.knobDot} />
      )}
    </svg>
  );
}

// ───────────────────────── Рассуждение по знакам R − S ─────────────────────────

type Amps = Record<LimbLead, QrsAmplitudes>;
const sgn = (mv: number) => (Math.abs(mv * 10) < NEAR_ZERO_MM ? 0 : mv > 0 ? 1 : -1);

/** Порядок R (точнее, R − S) в I, II, III: «RII > RI > RIII». */
export function rOrder(amps: Amps) {
  const ls: LimbLead[] = ['I', 'II', 'III'];
  const sorted = [...ls].sort((x, y) => amps[y].net - amps[x].net);
  return sorted
    .map((l, i) => {
      if (i === 0) return `R${l}`;
      const prev = sorted[i - 1];
      return `${Math.abs(amps[prev].net - amps[l].net) * 10 < 0.6 ? ' ≈ ' : ' > '}R${l}`;
    })
    .join('');
}

/**
 * Пошаговое определение сектора по знакам алгебраической суммы R − S (правило 2 методички, с. 92:
 * в отведении, перпендикулярном оси, R = S). Границы классов совпадают с перпендикулярами к отведениям:
 * 0° ⟂ aVF, +30° ⟂ III, −30° ⟂ II, +90° ⟂ I, +120° ⟂ aVR.
 */
export function axisReasoning(amps: Amps, cls: AxisClass): string[] {
  const I = amps.I.net;
  const F = amps.aVF.net;
  const out: string[] = [];
  out.push(
    sgn(I) === 0
      ? 'I: R − S ≈ 0 (R = S) → отведение I перпендикулярно оси: α около +90°.'
      : I > 0
        ? `I: R − S ${fmtNet(I)} → вектор смотрит к (+) полюсу I: α между −90° и +90°.`
        : `I: R − S ${fmtNet(I)} (S > R) → α правее +90°.`,
  );
  out.push(
    sgn(F) === 0
      ? 'aVF: R − S ≈ 0 (R = S) → aVF перпендикулярно оси: α около 0°.'
      : F > 0
        ? `aVF: R − S ${fmtNet(F)} → вектор направлен вниз: α больше 0°.`
        : `aVF: R − S ${fmtNet(F)} (S > R) → α отрицательный, ось «уходит» вверх.`,
  );
  const KEY: Record<AxisClass, [LimbLead, string] | null> = {
    horizontal: ['III', '+30°'],
    normal: ['III', '+30°'],
    vertical: ['I', '+90°'],
    left: ['II', '−30°'],
    sharpLeft: ['II', '−30°'],
    right: ['aVR', '+120°'],
    sharpRight: ['aVR', '+120°'],
    indeterminate: null,
  };
  const k = KEY[cls];
  if (k && cls !== 'vertical' && sgn(amps[k[0]].net) === 0) {
    out.push(`${k[0]}: R − S ≈ 0 → ${k[0]} перпендикулярно оси: α почти на границе ${k[1]}.`);
  } else {
    const v = (l: LimbLead) => fmtNet(amps[l].net);
    const TEXT: Record<AxisClass, string> = {
      horizontal: `III: R − S ${v('III')} (S ≥ R) → α не больше +30°.`,
      normal: `III: R − S ${v('III')} (R > S) → α больше +30°, а в I R ещё высокий — ось не дошла до +70°.`,
      vertical:
        sgn(I) === 0
          ? `II и III: R − S ${v('II')} против ${v('III')} → вектор ближе к II (+60°), чем к III (+120°): α не больше +90°.`
          : `I: R лишь немного больше S (${v('I')}), RIII почти догнал RII → α близко к +90°, но не правее.`,
      left: `II: R − S ${v('II')} (R ≥ S) → α не меньше −30°.`,
      sharpLeft: `II: R − S ${v('II')} (S > R) → α меньше −30°.`,
      right: `aVR: R − S ${v('aVR')} (S > R) → α не больше +120°.`,
      sharpRight: `aVR: R − S ${v('aVR')} (R > S) → α больше +120°.`,
      indeterminate: 'И в I, и в aVF S > R → сектор −90…−180°.',
    };
    out.push(TEXT[cls]);
  }
  out.push(`Итог: ${AXIS_LABEL[cls]} (${AXIS_RANGE[cls]}).`);
  return out;
}

/** Диапазоны классов по методичке, с. 91. */
export const AXIS_RANGE: Record<AxisClass, string> = {
  horizontal: '0…+30°',
  normal: '+30…+70°',
  vertical: '+70…+90°',
  left: '0…−30°',
  sharpLeft: 'α < −30°',
  right: '+90…+120°',
  sharpRight: 'α > +120°',
  indeterminate: '−90…−180°',
};

// ───────────────────────── Виджет ─────────────────────────

const PRESETS: Array<{ deg: number; label: string }> = [
  { deg: 50, label: 'Норма' },
  { deg: 15, label: 'Горизонтальная' },
  { deg: 80, label: 'Вертикальная' },
  { deg: -15, label: 'Влево' },
  { deg: -50, label: 'Резко влево' },
  { deg: 105, label: 'Вправо' },
  { deg: 150, label: 'Резко вправо' },
];

/** Интерактивное колесо ЭОС + шесть отведений. */
export function AxisWheel({ initial = 50 }: { initial?: number }) {
  const [angle, setAngle] = useState(initial);
  const [proj, setProj] = useState(true);
  const shown = useDeferredValue(angle);
  const d = useMemo(() => limbData(shown), [shown]);
  const cls = classifyAxis(angle);
  const shownCls = classifyAxis(shown);
  const est = axisFromLeads(d.amps.I.net, d.amps.aVF.net);
  const steps = useMemo(() => axisReasoning(d.amps, shownCls), [d, shownCls]);

  // Объявляем для скринридера только смену класса (не каждый градус).
  const [live, setLive] = useState('');
  const lastCls = useRef(cls);
  useEffect(() => {
    if (lastCls.current !== cls) {
      lastCls.current = cls;
      setLive(`${AXIS_LABEL[cls]}, ${fmtDeg(angle)}`);
    }
  }, [cls, angle]);

  const tone = AXIS_TONE[cls];
  const badge = tone === 'ok' ? a.badgeOk : tone === 'warn' ? a.badgeWarn : tone === 'bad' ? a.badgeBad : a.badgeNeutral;

  return (
    <div className={a.stack}>
      <div className={s.top}>
        <div className={s.dialCol}>
          <AxisDial angle={angle} onChange={setAngle} projections={proj} />
          <label className={s.range}>
            <span className={a.label}>Угол α</span>
            <input
              type="range"
              min={-179}
              max={180}
              step={1}
              value={angle}
              onChange={(e) => setAngle(Number(e.target.value))}
              aria-valuetext={`${fmtDeg(angle)}, ${AXIS_LABEL[cls]}`}
            />
          </label>
        </div>

        <div className={s.info}>
          <div className={s.angleRow}>
            <span className={`${s.angle} num`}>α = {fmtDeg(angle)}</span>
            <span className={badge}>{AXIS_LABEL[cls]}</span>
          </div>
          <div className={a.stats}>
            <div className={a.stat}>
              <span className={a.statLabel}>Визуально (R − S в I, II, III)</span>
              <span className={`${s.order} num`}>{rOrder(d.amps)}</span>
            </div>
            <div className={a.stat}>
              <span className={a.statLabel}>Графически: I и aVF</span>
              <span className={`${s.order} num`}>
                {fmtNet(d.amps.I.net)} · {fmtNet(d.amps.aVF.net)}
              </span>
              <span className={a.statSub}>по ним α ≈ {fmtDeg(est)}</span>
            </div>
          </div>
          <ol className={s.steps}>
            {steps.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ol>
          <Toggle checked={proj} onChange={setProj} label="Проекции на оси I и aVF" />
        </div>
      </div>

      <div className={a.row} role="group" aria-label="Готовые положения оси">
        {PRESETS.map((p) => (
          <button key={p.deg} type="button" className={`${a.chip} ${angle === p.deg ? a.chipOn : ''}`} aria-pressed={angle === p.deg} onClick={() => setAngle(p.deg)}>
            {p.label} <span className="num">{fmtDeg(p.deg)}</span>
          </button>
        ))}
      </div>

      <AlgoLimbLeads angle={shown} compact />
      <p className={a.muted}>
        Красная рамка — отведение с наибольшим R − S (ось почти совпадает с ним), синяя — с наименьшей суммой, R ≈ S (оно перпендикулярно оси).
      </p>
      <p className="visually-hidden" aria-live="polite">
        {live}
      </p>
    </div>
  );
}
