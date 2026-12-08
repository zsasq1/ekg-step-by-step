/**
 * Калипер (циркуль-измеритель) поверх ЭКГ-плёнки.
 *
 * ```tsx
 * <Calipers preset="normal" lead="II" duration={3} start={0.5} speed={25}
 *   initial={[0.7, 1.5]}              // положения ножек, с (абсолютное время записи)
 *   vertical initialMv={[0, 1]}       // + пара горизонтальных линий для амплитуды (мВ)
 *   onMeasure={(sec, mv) => …}        // mv = null, если vertical не включён
 * />
 * ```
 *
 * Возможности:
 * - две вертикальные «ножки» (время) и скобка-подпись между ними («0,16 с · 4 мм»);
 *   подпись можно тянуть — калипер сдвигается целиком (удобно «шагать» по R-R);
 * - `vertical` — две горизонтальные линии для измерения амплитуды (мм / мВ);
 * - перетаскивание мышью и пальцем (pointer events; `touch-action: none` только на ручках);
 * - клавиатура: ручки — `role="slider"`, ←/→ (↑/↓) — 0,01 с (время) или 1 мм (амплитуда),
 *   Shift или PageUp/PageDown — 5 мм (одна большая клетка), Home/End — к краю плёнки;
 * - кнопки точной настройки под плёнкой (каждая ≥ 44 px) и `aria-live`-сводка после каждого изменения.
 *
 * Контролируемый режим (необязательно): `value` + `onChange` для пары ножек (с).
 * Чтобы сбросить неконтролируемый калипер, смените `key`.
 */
import { CaretDown, CaretLeft, CaretRight, CaretUp } from '@phosphor-icons/react';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import type { LeadName, Preset } from '../../ecg';
import { MM_PER_MV, fmtNum, fmtSec, type PaperSpeed } from '../../ecg/measure';
import { EcgStrip, type StripGeometry, type WaveKey } from './EcgStrip';
import s from './Calipers.module.css';

type Handle = 'a' | 'b' | 'move' | 'ya' | 'yb' | 'sel';

export interface CalipersProps {
  /** id пресета или сам пресет (объект держите стабильным — useMemo / константа модуля). */
  preset: string | Preset;
  lead?: LeadName;
  /** Сколько секунд показать. */
  duration?: number;
  /** С какой секунды записи начать. */
  start?: number;
  /** Скорость бумаги (если `speedControl` — начальная). */
  speed?: PaperSpeed;
  /** Показать переключатель 25/50 мм/с. */
  speedControl?: boolean;
  onSpeedChange?: (s: PaperSpeed) => void;
  /** Дополнительная пара горизонтальных линий — амплитуда в мм / мВ. */
  vertical?: boolean;
  /** Показывать временные ножки (по умолчанию да). false — только амплитуда (вместе с `vertical`). */
  time?: boolean;
  /** Начальные положения ножек, с (абсолютное время записи). */
  initial?: [number, number];
  /** Начальные уровни горизонтальных линий, мВ. */
  initialMv?: [number, number];
  /** Контролируемый режим: положения ножек, с. */
  value?: [number, number];
  onChange?: (v: [number, number]) => void;
  /** Контролируемый режим: уровни горизонтальных линий, мВ. */
  valueMv?: [number, number];
  onChangeMv?: (v: [number, number]) => void;
  /** Выделение мышью/пером: потянуть по бумаге — ножки (и линии) встают по краям выделенной рамки. */
  select?: boolean;
  /** Минимальный масштаб плёнки, px на 1 мм (крупнее — с прокруткой внутри). */
  minPxPerMm?: number;
  /** Вызывается при каждом изменении: расстояние между ножками (с) и между линиями (мВ, либо null). */
  onMeasure?: (sec: number, mv: number | null) => void;
  /** Показать в сводке ЧСС = 60 / Δt (для R-R). */
  showHr?: boolean;
  /** Карточки с результатом под плёнкой (по умолчанию да; кнопки точной настройки остаются всегда). */
  readout?: boolean;
  /** Панель под плёнкой целиком (результат + кнопки точной настройки). false — только плёнка. */
  panel?: boolean;
  /** Подсветка зубцов на плёнке (как у EcgStrip). */
  highlight?: WaveKey[];
  highlightBeat?: number | 'all';
  labels?: boolean;
  calibration?: boolean;
  range?: [number, number];
  seed?: number;
  caption?: ReactNode;
  hideNote?: boolean;
  ariaLabel?: string;
  className?: string;
}

const round = (x: number, k = 1000) => Math.round(x * k) / k;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** Миллиметры с шагом 0,5 мм (так их считают по клеткам). */
const mm = (x: number) => {
  const r = Math.round(x * 2) / 2;
  return `${fmtNum(r, Number.isInteger(r) ? 0 : 1)} мм`;
};

/** Калипер на ЭКГ-плёнке: время (с) между ножками и, по желанию, амплитуда (мм/мВ). */
export function Calipers({
  preset,
  lead = 'II',
  duration = 3,
  start = 0.5,
  speed = 25,
  speedControl = false,
  onSpeedChange,
  vertical = false,
  time = true,
  initial,
  initialMv,
  value,
  onChange,
  valueMv,
  onChangeMv,
  select = false,
  minPxPerMm,
  onMeasure,
  showHr = false,
  readout = true,
  panel = true,
  highlight = [],
  highlightBeat,
  labels,
  calibration,
  range,
  seed,
  caption,
  hideNote,
  ariaLabel,
  className = '',
}: CalipersProps) {
  const [spd, setSpd] = useState<PaperSpeed>(speed);
  const curSpeed = speedControl ? spd : speed;

  const [tState, setTState] = useState<[number, number]>(() => initial ?? [round(start + duration * 0.3), round(start + duration * 0.3 + 0.2)]);
  const [ta, tb] = value ?? tState;
  const [mvState, setMvState] = useState<[number, number]>(() => initialMv ?? [0, 1]);
  const [ya, yb] = valueMv ?? mvState;
  const [active, setActive] = useState<Handle | null>(null);
  const [live, setLive] = useState('');
  const [tick, setTick] = useState(0);

  const tMin = start;
  const tMax = start + duration;
  const gRef = useRef<StripGeometry | null>(null);
  const drag = useRef<{ h: Handle; id: number; grabT: number; orig: [number, number]; x0?: number; y0?: number; started?: boolean } | null>(null);
  const raf = useRef(0);
  const pending = useRef<(() => void) | null>(null);
  const selStart = useRef(0);
  const onMeasureRef = useRef(onMeasure);
  onMeasureRef.current = onMeasure;

  const dt = Math.abs(tb - ta);
  const dmv = Math.abs(yb - ya);

  useEffect(() => {
    onMeasureRef.current?.(dt, vertical ? dmv : null);
  }, [dt, dmv, vertical]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  // Последние значения — чтобы несколько быстрых нажатий подряд не терялись (замыкания видят старый рендер).
  const latest = useRef({ t: [ta, tb] as [number, number], mv: [ya, yb] as [number, number] });
  latest.current = { t: [ta, tb], mv: [ya, yb] };
  const setT = (v: [number, number]) => {
    latest.current.t = v;
    if (!value) setTState(v);
    onChange?.(v);
  };
  const setMv = (v: [number, number]) => {
    latest.current.mv = v;
    if (!valueMv) setMvState(v);
    onChangeMv?.(v);
  };
  const mvBounds = (): [number, number] => {
    const g = gRef.current;
    if (!g) return [-2, 3];
    return [round((g.baseline - g.height) / MM_PER_MV, 100), round(g.baseline / MM_PER_MV, 100)];
  };

  const summary = (a = ta, b = tb, y0 = ya, y1 = yb) => {
    const d = Math.abs(b - a);
    const parts: string[] = [];
    if (time) {
      parts.push(`Между ножками ${fmtSec(d)}, это ${mm(d * curSpeed)} при ${curSpeed} мм/с.`);
      if (showHr && d > 0.2) parts.push(`ЧСС = 60 / ${fmtNum(d, 2)} ≈ ${Math.round(60 / d)} в минуту.`);
    }
    if (vertical) {
      const h = Math.abs(y1 - y0);
      parts.push(`Между линиями ${mm(h * MM_PER_MV)}, ${fmtNum(h, 2)} мВ.`);
    }
    return parts.join(' ');
  };
  useEffect(() => {
    if (tick) setLive(summary());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);
  const announce = () => setTick((x) => x + 1);

  /** Сдвинуть элемент на delta (с — для времени, мВ — для амплитуды). */
  const nudge = (h: Handle, delta: number) => {
    const [ta, tb] = latest.current.t;
    const [ya, yb] = latest.current.mv;
    if (h === 'a') setT([round(clamp(ta + delta, tMin, tMax)), tb]);
    else if (h === 'b') setT([ta, round(clamp(tb + delta, tMin, tMax))]);
    else if (h === 'move') {
      const lo = Math.min(ta, tb);
      const hi = Math.max(ta, tb);
      const d = clamp(delta, tMin - lo, tMax - hi);
      setT([round(ta + d), round(tb + d)]);
    } else {
      const [lo, hi] = mvBounds();
      if (h === 'ya') setMv([round(clamp(ya + delta, lo, hi), 100), yb]);
      else setMv([ya, round(clamp(yb + delta, lo, hi), 100)]);
    }
    announce();
  };
  const toEdge = (h: Handle, end: 'min' | 'max') => {
    const [ta, tb] = latest.current.t;
    const [ya, yb] = latest.current.mv;
    if (h === 'a' || h === 'b') {
      const v = end === 'min' ? tMin : tMax;
      setT(h === 'a' ? [v, tb] : [ta, v]);
    } else if (h === 'move') {
      nudge('move', end === 'min' ? -1e3 : 1e3);
      return;
    } else {
      const [lo, hi] = mvBounds();
      const v = end === 'min' ? lo : hi;
      setMv(h === 'ya' ? [v, yb] : [ya, v]);
    }
    announce();
  };

  const onKey = (h: Handle) => (e: KeyboardEvent<SVGGElement>) => {
    const isMv = h === 'ya' || h === 'yb';
    const big = isMv ? 0.5 : 5 / curSpeed; // 5 мм — одна большая клетка
    const small = isMv ? 0.1 : 0.01;
    let delta = 0;
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        delta = e.shiftKey ? big : small;
        break;
      case 'ArrowLeft':
      case 'ArrowDown':
        delta = -(e.shiftKey ? big : small);
        break;
      case 'PageUp':
        delta = big;
        break;
      case 'PageDown':
        delta = -big;
        break;
      case 'Home':
        e.preventDefault();
        toEdge(h, 'min');
        return;
      case 'End':
        e.preventDefault();
        toEdge(h, 'max');
        return;
      default:
        return;
    }
    e.preventDefault();
    nudge(h, delta);
  };

  const schedule = (fn: () => void) => {
    pending.current = fn;
    if (!raf.current)
      raf.current = requestAnimationFrame(() => {
        raf.current = 0;
        const f = pending.current;
        pending.current = null;
        f?.();
      });
  };

  const onDown = (h: Handle) => (e: ReactPointerEvent<SVGElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // пальцем по бумаге — прокрутка плёнки, выделение только мышью и пером
    if (h === 'sel' && e.pointerType === 'touch') return;
    const g = gRef.current;
    if (!g) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* старые браузеры */
    }
    const p = g.toMm(e.clientX, e.clientY);
    drag.current = { h, id: e.pointerId, grabT: g.tAt(p.x), orig: [ta, tb] };
    setActive(h);
    if (h === 'sel') {
      // выделение начнётся, только когда указатель сдвинется на 4 px:
      // простой клик (и двойной клик для зума) не сбивает текущий замер
      const t = round(clamp(g.tAt(p.x), tMin, tMax));
      const [lo, hi] = mvBounds();
      const v = round(clamp((g.baseline - p.y) / MM_PER_MV, lo, hi), 100);
      drag.current = { h, id: e.pointerId, grabT: t, orig: [t, t], x0: e.clientX, y0: e.clientY, started: false };
      latest.current.mv = [v, v];
      setActive(null);
      selStart.current = v;
      return;
    }
    // фокус на соответствующую ручку — дальше можно продолжить стрелками
    const knob = (e.currentTarget.ownerSVGElement ?? e.currentTarget).querySelector<SVGGElement>(`[data-handle="${h}"]`);
    knob?.focus({ preventScroll: true });
  };
  const onMove = (e: ReactPointerEvent<SVGElement>) => {
    const d = drag.current;
    const g = gRef.current;
    if (!d || !g || d.id !== e.pointerId) return;
    const p = g.toMm(e.clientX, e.clientY);
    const t = round(clamp(g.tAt(p.x), tMin, tMax));
    const mv = (g.baseline - p.y) / MM_PER_MV;
    const [lo, hi] = mvBounds();
    if (d.h === 'sel') {
      if (!d.started) {
        if (Math.hypot(e.clientX - d.x0!, e.clientY - d.y0!) < 4) return;
        d.started = true;
        setActive('sel');
      }
      const v = round(clamp(mv, lo, hi), 100);
      const v0 = selStart.current;
      schedule(() => {
        if (time) setT([d.orig[0], t]);
        if (vertical) setMv([v0, v]);
      });
    } else if (d.h === 'a') schedule(() => setT([t, d.orig[1]]));
    else if (d.h === 'b') schedule(() => setT([d.orig[0], t]));
    else if (d.h === 'move') {
      const l = Math.min(...d.orig);
      const r = Math.max(...d.orig);
      const delta = clamp(g.tAt(p.x) - d.grabT, tMin - l, tMax - r);
      schedule(() => setT([round(d.orig[0] + delta), round(d.orig[1] + delta)]));
    } else {
      const v = round(clamp(mv, lo, hi), 100);
      schedule(() => {
        const [p0, p1] = latest.current.mv;
        setMv(d.h === 'ya' ? [v, p1] : [p0, v]);
      });
    }
  };
  const onUp = (e: ReactPointerEvent<SVGElement>) => {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    const wasClick = drag.current.h === 'sel' && !drag.current.started;
    drag.current = null;
    setActive(null);
    if (!wasClick) announce();
  };
  const ptr = (h: Handle) => ({
    onPointerDown: onDown(h),
    onPointerMove: onMove,
    onPointerUp: onUp,
    onPointerCancel: onUp,
  });

  const timeLabel = `${fmtSec(dt)} · ${mm(dt * curSpeed)}`;
  const ampLabel = `${mm(dmv * MM_PER_MV)} · ${fmtNum(dmv, 2)} мВ`;
  const bracketRows = highlight.filter((k) => k === 'PQ' || k === 'QT' || k === 'RR').length;

  const overlay = (g: StripGeometry) => {
    gRef.current = g;
    const u = g.px(1);
    const knobY = g.px(16);
    const yBr = g.height - bracketRows * g.px(22) - g.px(16);
    const xa = g.x(ta);
    const xb = g.x(tb);
    const xl = Math.min(xa, xb);
    const xr = Math.max(xa, xb);
    // подпись-«ручка» сдвига
    const pillW = g.px(timeLabel.length * 6.6 + 18);
    const pillH = g.px(22);
    let pillX = (xl + xr) / 2 - pillW / 2;
    if (xr - xl < pillW + g.px(10)) pillX = xr + g.px(8) + pillW > g.width ? xl - g.px(8) - pillW : xr + g.px(8);
    pillX = clamp(pillX, g.px(2), g.width - pillW - g.px(2));

    const legs: Array<{ h: 'a' | 'b'; t: number; x: number; n: number }> = [
      { h: 'a', t: ta, x: xa, n: 1 },
      { h: 'b', t: tb, x: xb, n: 2 },
    ];
    const ampX = g.x0 + g.px(20);
    const amps: Array<{ h: 'ya' | 'yb'; v: number; y: number; n: number }> = [
      { h: 'ya', v: ya, y: g.y(ya), n: 1 },
      { h: 'yb', v: yb, y: g.y(yb), n: 2 },
    ];
    const [mvLo, mvHi] = [round((g.baseline - g.height) / MM_PER_MV, 100), round(g.baseline / MM_PER_MV, 100)];

    const yTop = vertical ? Math.min(amps[0].y, amps[1].y) : 0;
    const yBot = vertical ? Math.max(amps[0].y, amps[1].y) : g.height;
    return (
      <g className={s.layer}>
        {/* ── Фон для выделения мышью */}
        {select && <rect className={s.selectBg} x={0} y={0} width={g.width} height={g.height} {...ptr('sel')} />}
        {select && (time ? xr - xl > g.px(2) : true) && (vertical ? yBot - yTop > g.px(2) : true) && (
          <rect className={s.selection} x={time ? xl : 0} y={yTop} width={time ? xr - xl : g.width} height={yBot - yTop} />
        )}
        {/* ── Амплитуда: две горизонтальные линии */}
        {vertical && (
          <g className={s.amp}>
            {amps.map((a) => (
              <g key={a.h}>
                <rect className={s.hitY} x={0} y={a.y - g.px(10)} width={g.width} height={g.px(20)} {...ptr(a.h)} />
                <line
                  className={`${s.line} ${active === a.h ? s.lineActive : ''}`}
                  x1={0}
                  x2={g.width}
                  y1={a.y}
                  y2={a.y}
                  vectorEffect="non-scaling-stroke"
                  strokeDasharray={`${6 * u} ${4 * u}`}
                />
              </g>
            ))}
            <line className={s.bracketLine} x1={ampX + g.px(26)} x2={ampX + g.px(26)} y1={amps[0].y} y2={amps[1].y} vectorEffect="non-scaling-stroke" />
            {Math.abs(amps[0].y - amps[1].y) > g.px(4) && (
              <g>
                <rect
                  className={s.ampPill}
                  x={ampX + g.px(34)}
                  y={(amps[0].y + amps[1].y) / 2 - g.px(11)}
                  width={g.px(ampLabel.length * 6.6 + 18)}
                  height={g.px(22)}
                  rx={g.px(11)}
                />
                <text className={s.pillText} x={ampX + g.px(34) + g.px(9)} y={(amps[0].y + amps[1].y) / 2 + g.px(4.2)} fontSize={g.px(12)}>
                  {ampLabel}
                </text>
              </g>
            )}
            {amps.map((a) => (
              <g
                key={a.h}
                data-handle={a.h}
                className={s.knob}
                tabIndex={0}
                role="slider"
                aria-orientation="vertical"
                aria-label={`Линия амплитуды ${a.n}`}
                aria-valuemin={Math.round(mvLo * MM_PER_MV)}
                aria-valuemax={Math.round(mvHi * MM_PER_MV)}
                aria-valuenow={Math.round(a.v * MM_PER_MV * 10) / 10}
                aria-valuetext={`${mm(a.v * MM_PER_MV)} от изолинии; между линиями ${mm(dmv * MM_PER_MV)}`}
                onKeyDown={onKey(a.h)}
                {...ptr(a.h)}
              >
                <rect className={s.knobHit} x={ampX - g.px(22)} y={a.y - g.px(22)} width={g.px(44)} height={g.px(44)} />
                <circle className={s.focusRing} cx={ampX} cy={a.y} r={g.px(15)} vectorEffect="non-scaling-stroke" />
                <circle className={`${s.dot} ${s.dotAmp}`} cx={ampX} cy={a.y} r={g.px(9)} vectorEffect="non-scaling-stroke" />
                <path
                  className={s.grip}
                  d={`M ${ampX - g.px(4)} ${a.y - g.px(2)} h ${g.px(8)} M ${ampX - g.px(4)} ${a.y + g.px(2)} h ${g.px(8)}`}
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            ))}
          </g>
        )}

        {/* ── Время: две вертикальные ножки */}
        {time && (
          <g>
            {legs.map((l) => (
              <g key={l.h}>
                <rect className={s.hitX} x={l.x - g.px(10)} y={0} width={g.px(20)} height={g.height} {...ptr(l.h)} />
                <line
                  className={`${s.line} ${s.lineTime} ${active === l.h ? s.lineActive : ''}`}
                  x1={l.x}
                  x2={l.x}
                  y1={knobY}
                  y2={g.height}
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            ))}
            {/* скобка */}
            <g className={s.bracket}>
              <line x1={xl} x2={xr} y1={yBr} y2={yBr} vectorEffect="non-scaling-stroke" />
              <line x1={xl} x2={xl} y1={yBr - g.px(6)} y2={yBr + g.px(6)} vectorEffect="non-scaling-stroke" />
              <line x1={xr} x2={xr} y1={yBr - g.px(6)} y2={yBr + g.px(6)} vectorEffect="non-scaling-stroke" />
            </g>
            <g
              data-handle="move"
              className={`${s.knob} ${s.mover}`}
              tabIndex={0}
              role="slider"
              aria-label="Калипер целиком (сдвиг обеих ножек)"
              aria-valuemin={Math.round(tMin * 1000)}
              aria-valuemax={Math.round(tMax * 1000)}
              aria-valuenow={Math.round(Math.min(ta, tb) * 1000)}
              aria-valuetext={`Левая ножка на ${fmtSec(Math.min(ta, tb))}; между ножками ${fmtSec(dt)}`}
              onKeyDown={onKey('move')}
              {...ptr('move')}
            >
              <rect className={s.knobHit} x={pillX} y={yBr - g.px(22)} width={pillW} height={g.px(44)} />
              <rect className={s.focusRingRect} x={pillX - g.px(3)} y={yBr - pillH / 2 - g.px(3)} width={pillW + g.px(6)} height={pillH + g.px(6)} rx={pillH / 2 + g.px(3)} vectorEffect="non-scaling-stroke" />
              <rect className={s.pill} x={pillX} y={yBr - pillH / 2} width={pillW} height={pillH} rx={pillH / 2} />
              <text className={s.pillText} x={pillX + pillW / 2} y={yBr + g.px(4.2)} fontSize={g.px(12)} textAnchor="middle">
                {timeLabel}
              </text>
            </g>
            {legs.map((l) => (
              <g
                key={l.h}
                data-handle={l.h}
                className={s.knob}
                tabIndex={0}
                role="slider"
                aria-orientation="horizontal"
                aria-label={`Ножка калипера ${l.n}`}
                aria-valuemin={Math.round(tMin * 1000)}
                aria-valuemax={Math.round(tMax * 1000)}
                aria-valuenow={Math.round(l.t * 1000)}
                aria-valuetext={`${fmtSec(l.t)} от начала записи; между ножками ${fmtSec(dt)}`}
                onKeyDown={onKey(l.h)}
                {...ptr(l.h)}
              >
                <rect className={s.knobHit} x={l.x - g.px(22)} y={knobY - g.px(22)} width={g.px(44)} height={g.px(44)} />
                <circle className={s.focusRing} cx={l.x} cy={knobY} r={g.px(15)} vectorEffect="non-scaling-stroke" />
                <circle className={s.dot} cx={l.x} cy={knobY} r={g.px(9)} vectorEffect="non-scaling-stroke" />
                <path
                  className={s.grip}
                  d={`M ${l.x - g.px(2)} ${knobY - g.px(4)} v ${g.px(8)} M ${l.x + g.px(2)} ${knobY - g.px(4)} v ${g.px(8)}`}
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            ))}
          </g>
        )}
      </g>
    );
  };

  const btn = (h: Handle, delta: number, label: string, icon: ReactNode) => (
    <button type="button" className={s.nudge} aria-label={label} onClick={() => nudge(h, delta)}>
      {icon}
    </button>
  );

  return (
    <div className={`${s.root} ${className}`}>
      <EcgStrip
        interactive
        preset={preset}
        lead={lead}
        duration={duration}
        start={start}
        speed={curSpeed}
        controls={speedControl ? ['speed'] : []}
        onSpeedChange={(v) => {
          setSpd(v);
          onSpeedChange?.(v);
          announce();
        }}
        highlight={highlight}
        highlightBeat={highlightBeat}
        labels={labels}
        calibration={calibration}
        range={range}
        seed={seed}
        caption={caption}
        hideNote={hideNote}
        ariaLabel={ariaLabel}
        overlay={overlay}
        minPxPerMm={minPxPerMm}
      />

      {panel && <div className={s.panel}>
        {readout && <div className={s.readout}>
          {time && (
            <div className={s.stat}>
              <span className={s.statLabel}>Между ножками</span>
              <span className={`${s.statValue} num`}>{fmtSec(dt)}</span>
              <span className={`${s.statSub} num`}>
                {mm(dt * curSpeed)} при {curSpeed} мм/с
              </span>
            </div>
          )}
          {time && showHr && (
            <div className={s.stat}>
              <span className={s.statLabel}>ЧСС = 60 / Δt</span>
              <span className={`${s.statValue} num`}>{dt > 0.2 ? `${Math.round(60 / dt)} в мин` : '—'}</span>
              <span className={s.statSub}>если ножки стоят на соседних R</span>
            </div>
          )}
          {vertical && (
            <div className={s.stat}>
              <span className={s.statLabel}>Между линиями</span>
              <span className={`${s.statValue} num`}>{mm(dmv * MM_PER_MV)}</span>
              <span className={`${s.statSub} num`}>{fmtNum(dmv, 2)} мВ (10 мм = 1 мВ)</span>
            </div>
          )}
        </div>}

        <div className={s.nudges} role="group" aria-label="Точная настройка калипера">
          {time && (
            <>
              <div className={s.nudgeGroup}>
                <span className={s.nudgeLabel}>Ножка 1</span>
                {btn('a', -0.01, 'Ножку 1 влево на 0,01 с', <CaretLeft weight="bold" />)}
                {btn('a', 0.01, 'Ножку 1 вправо на 0,01 с', <CaretRight weight="bold" />)}
              </div>
              <div className={s.nudgeGroup}>
                <span className={s.nudgeLabel}>Ножка 2</span>
                {btn('b', -0.01, 'Ножку 2 влево на 0,01 с', <CaretLeft weight="bold" />)}
                {btn('b', 0.01, 'Ножку 2 вправо на 0,01 с', <CaretRight weight="bold" />)}
              </div>
              <div className={s.nudgeGroup}>
                <span className={s.nudgeLabel}>Сдвиг</span>
                {btn('move', -5 / curSpeed, 'Сдвинуть калипер влево на большую клетку', <CaretLeft weight="bold" />)}
                {btn('move', 5 / curSpeed, 'Сдвинуть калипер вправо на большую клетку', <CaretRight weight="bold" />)}
              </div>
            </>
          )}
          {vertical && (
            <>
              <div className={s.nudgeGroup}>
                <span className={s.nudgeLabel}>Линия 1</span>
                {btn('ya', -0.1, 'Линию 1 вниз на 1 мм', <CaretDown weight="bold" />)}
                {btn('ya', 0.1, 'Линию 1 вверх на 1 мм', <CaretUp weight="bold" />)}
              </div>
              <div className={s.nudgeGroup}>
                <span className={s.nudgeLabel}>Линия 2</span>
                {btn('yb', -0.1, 'Линию 2 вниз на 1 мм', <CaretDown weight="bold" />)}
                {btn('yb', 0.1, 'Линию 2 вверх на 1 мм', <CaretUp weight="bold" />)}
              </div>
            </>
          )}
        </div>
        <p className="visually-hidden" aria-live="polite">
          {live}
        </p>
      </div>}
    </div>
  );
}
