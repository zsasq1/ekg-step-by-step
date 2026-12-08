import { Pause, Play } from '@phosphor-icons/react';
import { useReducedMotion } from 'motion/react';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { generate, getPreset, type LeadName, type Preset, type Recording, type TimedBeat } from '../../ecg';
import type { PaperSpeed } from '../../ecg/measure';
import { SegmentedControl } from '../ui/SegmentedControl';
import { CalibrationPulse, MM_PER_MV, PaperDefs, PaperGrid, autoRange, tracePath } from './paper';
import s from './EcgStrip.module.css';

/** Что подсветить на каждом комплексе. Интервалы (PQ, QT, RR) рисуются скобками снизу. */
export type WaveKey = 'P' | 'PQseg' | 'QRS' | 'ST' | 'T' | 'PQ' | 'QT' | 'RR';

/** Цвет подписи для яркого токена: var(--wave-p) → var(--wave-p-text), var(--heart) → var(--heart-text). Прочие не трогает. */
export const waveText = (c: string) =>
  c.replace(/^var\(--wave-([a-z]+)\)$/, 'var(--wave-$1-text)').replace(/^var\(--(heart|accent)\)$/, 'var(--$1-text)');

export const WAVE_META: Record<WaveKey, { label: string; color: string; text: string; kind: 'band' | 'bracket' }> = {
  P: { label: 'P', color: 'var(--wave-p)', text: 'var(--wave-p-text)', kind: 'band' },
  PQseg: { label: 'сегм. PQ', color: 'var(--wave-pq)', text: 'var(--wave-pq-text)', kind: 'band' },
  QRS: { label: 'QRS', color: 'var(--wave-qrs)', text: 'var(--wave-qrs-text)', kind: 'band' },
  ST: { label: 'ST', color: 'var(--wave-st)', text: 'var(--wave-st-text)', kind: 'band' },
  T: { label: 'T', color: 'var(--wave-t)', text: 'var(--wave-t-text)', kind: 'band' },
  PQ: { label: 'PQ', color: 'var(--wave-pq)', text: 'var(--wave-pq-text)', kind: 'bracket' },
  QT: { label: 'QT', color: 'var(--wave-qt)', text: 'var(--wave-qt-text)', kind: 'bracket' },
  RR: { label: 'R-R', color: 'var(--wave-rr)', text: 'var(--wave-rr-text)', kind: 'bracket' },
};

/** Геометрия плёнки — передаётся в overlay (калипер, разметка). */
export interface StripGeometry {
  rec: Recording;
  lead: LeadName;
  speed: PaperSpeed;
  t0: number;
  t1: number;
  /** x (мм) для времени t (с). */
  x: (t: number) => number;
  /** y (мм) для амплитуды (мВ). */
  y: (mv: number) => number;
  /** Обратное преобразование: x (мм) → t (с). */
  tAt: (xMm: number) => number;
  width: number;
  height: number;
  baseline: number;
  /** Ширина зоны калибровки слева (мм). */
  x0: number;
  /** Перевод координат указателя в мм SVG. */
  toMm: (clientX: number, clientY: number) => { x: number; y: number };
  /** Размер в CSS-пикселях → мм (для текста и маркеров, не зависящих от масштаба). */
  px: (n: number) => number;
  /** Низ участка кривой (мм): ниже — скобки интервалов и запас padBottom. */
  traceBottom: number;
}

export interface EcgStripProps {
  /** id пресета или сам пресет. */
  preset: string | Preset;
  lead?: LeadName;
  /** Сколько секунд показать. */
  duration?: number;
  /** С какой секунды записи начать. */
  start?: number;
  speed?: PaperSpeed;
  /** Показать переключатель скорости и/или кнопку воспроизведения. */
  controls?: Array<'speed' | 'play'>;
  /** Анимация «как на мониторе». */
  animate?: boolean;
  highlight?: WaveKey[];
  /** Подсвечивать все комплексы или только один (номер комплекса в окне, с 0). */
  highlightBeat?: number | 'all';
  /** Подписи событий («ЖЭ», «выпадение QRS» …). По умолчанию — да. */
  labels?: boolean;
  calibration?: boolean;
  /** Диапазон по вертикали, мВ. По умолчанию — автоматически. */
  range?: [number, number];
  seed?: number;
  caption?: ReactNode;
  /** Скрыть пометку «схематичное изображение». */
  hideNote?: boolean;
  /** Слой поверх плёнки (координаты — мм). */
  overlay?: (g: StripGeometry) => ReactNode;
  /** Подпись для скринридера. По умолчанию — название пресета и отведение. */
  ariaLabel?: string;
  /** Внешний контроль скорости. */
  onSpeedChange?: (s: PaperSpeed) => void;
  /** В overlay есть управляемые элементы (калипер и т.п.): SVG получает role="group", а не "img". */
  interactive?: boolean;
  /** Без внешних отступов (для плёнок внутри карточек и сеток). */
  flush?: boolean;
  /** Минимальный масштаб, px на 1 мм: если плёнка мельче — она прокручивается внутри себя. */
  minPxPerMm?: number;
  /** Дополнительный запас сверху и снизу плёнки, CSS px (место для пометок overlay). */
  padTop?: number;
  padBottom?: number;
  className?: string;
}

const MIN_PX_PER_MM = 2.4;

/** ЭКГ-плёнка: миллиметровая бумага + кривая + подсветка зубцов. */
export function EcgStrip(props: EcgStripProps) {
  const {
    lead: leadProp,
    duration = 6,
    start = 0,
    controls = [],
    animate = false,
    highlight = [],
    highlightBeat = 'all',
    labels = true,
    calibration = true,
    seed,
    caption,
    hideNote,
    overlay,
    interactive = false,
    flush = false,
    padTop = 0,
    padBottom = 0,
    className = '',
  } = props;
  const preset = typeof props.preset === 'string' ? getPreset(props.preset) : props.preset;
  const lead = leadProp ?? preset.keyLeads[0] ?? 'II';
  const [speedState, setSpeedState] = useState<PaperSpeed>(props.speed ?? 25);
  const speed = props.speed && !controls.includes('speed') ? props.speed : speedState;
  const setSpeed = (v: PaperSpeed) => {
    setSpeedState(v);
    props.onSpeedChange?.(v);
  };
  const id = useId().replace(/:/g, '');

  const rec = useMemo(() => generate(preset, { duration: start + duration + 1, seed }), [preset, start, duration, seed]);
  const t0 = start;
  const t1 = start + duration;
  const [lo, hi] = props.range ?? autoRange(rec, lead, t0, t1);
  const x0 = calibration ? 8 : 0;
  const width = x0 + duration * speed;

  // ── Адаптивная ширина: если на экране слишком мелко — прокрутка внутри плёнки
  const wrapRef = useRef<HTMLDivElement>(null);
  const [boxW, setBoxW] = useState(0);
  // Первый замер — до отрисовки: иначе первый кадр рисуется с масштабом «по умолчанию» и плёнка вздрагивает
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    setBoxW(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setBoxW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const minPx = props.minPxPerMm ?? MIN_PX_PER_MM;
  const needScroll = boxW > 0 && boxW / width < minPx;
  const pxW = needScroll ? width * minPx : undefined;
  const pxPerMm = boxW > 0 ? (needScroll ? minPx : boxW / width) : 3.8;
  /** мм на 1 CSS-пиксель */
  const u = 1 / pxPerMm;
  const px = (n: number) => n * u;

  const bracketRows = highlight.filter((k) => WAVE_META[k].kind === 'bracket').length;
  const bandKinds = highlight.filter((k) => WAVE_META[k].kind === 'band');
  const twoRows = bandKinds.length > 1;
  // Изолиния — ровно по толстой линии сетки (кратно 5 мм), как на настоящей плёнке
  const baseline = Math.ceil((px((twoRows ? 36 : 22) + padTop) + hi * MM_PER_MV) / 5 - 1e-6) * 5;
  const topPad = baseline - hi * MM_PER_MV;
  const rowH = px(22);
  const bottomPad = bracketRows * rowH;
  /** Низ участка кривой — ниже идут скобки интервалов и запас padBottom. */
  const traceBottom = (hi - lo) * MM_PER_MV + topPad;
  const height = traceBottom + bottomPad + px(padBottom);

  const x = (t: number) => x0 + (t - t0) * speed;
  const y = (mv: number) => baseline - mv * MM_PER_MV;
  const path = useMemo(() => tracePath(rec, lead, t0, t1, speed, x0, baseline), [rec, lead, t0, t1, speed, x0, baseline]);

  // ── Комплексы в окне
  const beats = rec.beats.filter((b) => {
    const t = b.qrsOn ?? b.pOn ?? -1;
    return t >= t0 - 0.05 && t <= t1;
  });
  const qrsBeats = beats.filter((b) => b.qrsOn !== undefined && b.marks.tOff! <= t1 + 0.05);
  const focusBeats: TimedBeat[] =
    highlightBeat === 'all' ? qrsBeats : qrsBeats[Math.min(highlightBeat, qrsBeats.length - 1)] ? [qrsBeats[Math.min(highlightBeat, qrsBeats.length - 1)]] : [];
  // Для зубца P в режиме 'all' берём все события с P — в т.ч. «одинокие» P без QRS (АВ-блокады)
  const pBeats: TimedBeat[] =
    highlightBeat === 'all' ? beats.filter((b) => b.marks.pOn !== undefined && b.marks.pOn >= t0 && (b.marks.pOff ?? Infinity) <= t1) : focusBeats;

  // ── Анимация развёртки
  const reduce = useReducedMotion();
  const [playing, setPlaying] = useState(animate && !reduce);
  const clipRef = useRef<SVGRectElement>(null);
  const headRef = useRef<SVGCircleElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const clip = clipRef.current;
    const head = headRef.current;
    if (!clip || !head) return;
    if (!playing || !inView) {
      clip.setAttribute('width', String(width + 2));
      head.style.opacity = '0';
      return;
    }
    let raf = 0;
    const startAt = performance.now();
    const tick = (now: number) => {
      const elapsed = ((now - startAt) / 1000) % duration;
      const xx = x0 + elapsed * speed;
      clip.setAttribute('width', String(xx));
      head.setAttribute('cx', String(xx));
      head.setAttribute('cy', String(y(rec.sample(lead, t0 + elapsed))));
      head.style.opacity = '1';
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, inView, width, duration, speed, rec, lead, t0, x0, baseline]);

  const toMm = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = pt.matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };

  const geometry: StripGeometry = {
    rec,
    lead,
    speed,
    t0,
    t1,
    x,
    y,
    tAt: (xm) => t0 + (xm - x0) / speed,
    width,
    height,
    baseline,
    x0,
    toMm,
    px,
    traceBottom,
  };

  const aria = props.ariaLabel ?? `ЭКГ: ${preset.title}. Отведение ${lead}, ${duration} с, скорость ${speed} мм/с.`;

  return (
    <figure className={`${s.figure} ${flush ? s.flush : ''} ${className}`}>
      <div
        ref={wrapRef}
        className={`${s.scroller} ${needScroll ? s.scroll : ''}`}
        tabIndex={needScroll ? 0 : undefined}
        role={needScroll ? 'region' : undefined}
        aria-label={needScroll ? 'Плёнка ЭКГ — прокрутите по горизонтали' : undefined}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          width={pxW ?? '100%'}
          className={s.svg}
          role={interactive ? 'group' : 'img'}
          aria-label={aria}
          preserveAspectRatio="xMinYMin meet"
        >
          <PaperDefs id={id} u={u} />
          <clipPath id={`${id}-clip`}>
            <rect ref={clipRef} x="0" y="0" width={width + 2} height={height} />
          </clipPath>
          <PaperGrid id={id} width={width} height={height} />

          {/* Подсветка зубцов (полосы) */}
          {bandKinds.map((k, j) =>
              (k === 'P' ? pBeats : focusBeats).map((b, i) => {
                const r = bandRange(k, b);
                if (!r) return null;
                const [a, z] = r;
                return (
                  <g key={`${k}-${i}`}>
                    <rect x={x(a)} y={0} width={Math.max(0.3, x(z) - x(a))} height={traceBottom} fill={WAVE_META[k].color} opacity={0.16} />
                    <text x={(x(a) + x(z)) / 2} y={px(15) + (twoRows && j % 2 ? px(14) : 0)} fontSize={px(12)} className={s.bandLabel} fill={WAVE_META[k].text} textAnchor="middle">
                      {WAVE_META[k].label}
                    </text>
                  </g>
                );
              }),
            )}

          {/* Скобки интервалов */}
          {highlight
            .filter((k) => WAVE_META[k].kind === 'bracket')
            .map((k, row) => {
              const yy = traceBottom + row * rowH + px(15);
              const ranges: Array<[number, number]> = [];
              if (k === 'RR') {
                const rs = qrsBeats.map((b) => b.marks.rPeak!).filter((t) => t >= t0 && t <= t1);
                const pairs = highlightBeat === 'all' ? rs.slice(0, -1).map((t, i) => [t, rs[i + 1]] as [number, number]) : rs.length > 1 ? [[rs[Math.min(Number(highlightBeat), rs.length - 2)], rs[Math.min(Number(highlightBeat), rs.length - 2) + 1]] as [number, number]] : [];
                ranges.push(...pairs);
              } else {
                for (const b of focusBeats) {
                  const r = k === 'PQ' ? (b.marks.pOn !== undefined ? [b.marks.pOn, b.marks.qrsOn!] : null) : [b.marks.qrsOn!, b.marks.tOff!];
                  if (r) ranges.push(r as [number, number]);
                }
              }
              return (
                <g key={k} stroke={WAVE_META[k].color} fill={WAVE_META[k].color}>
                  {ranges.map(([a, z], i) => (
                    <g key={i}>
                      <line x1={x(a)} x2={x(z)} y1={yy} y2={yy} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
                      <line x1={x(a)} x2={x(a)} y1={yy - px(5)} y2={yy + px(5)} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
                      <line x1={x(z)} x2={x(z)} y1={yy - px(5)} y2={yy + px(5)} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
                      <text x={(x(a) + x(z)) / 2} y={yy - px(4)} fontSize={px(11)} className={s.bracketLabel} textAnchor="middle" stroke="none" fill={WAVE_META[k].text}>
                        {WAVE_META[k].label}
                      </text>
                    </g>
                  ))}
                </g>
              );
            })}

          {/* Калибровка и название отведения */}
          {calibration && <CalibrationPulse x={1.5} baseline={baseline} />}
          <text x={px(6)} y={px(15)} fontSize={px(13)} className={s.leadLabel}>
            {lead}
          </text>

          {/* Кривая */}
          <g clipPath={`url(#${id}-clip)`}>
            <path d={path} fill="none" stroke="var(--trace)" strokeWidth={1.6} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
          </g>
          <circle ref={headRef} r={px(4)} fill="var(--trace-head)" style={{ opacity: 0 }} />

          {/* Подписи событий */}
          {labels &&
            beats
              .filter((b) => b.label)
              .map((b, i) => {
                const t = b.qrsOn ?? b.pOn!;
                if (t < t0 || t > t1) return null;
                const w = px(b.label!.length * 7.2 + 16);
                const xx = Math.min(width - w / 2 - px(2), Math.max(w / 2 + px(28), x(b.marks.rPeak ?? t)));
                return (
                  <g key={i}>
                    <rect x={xx - w / 2} y={px(3)} width={w} height={px(17)} rx={px(8.5)} className={s.pill} strokeWidth={1} vectorEffect="non-scaling-stroke" />
                    <text x={xx} y={px(15)} fontSize={px(11)} textAnchor="middle" className={s.pillText}>
                      {b.label}
                    </text>
                  </g>
                );
              })}

          {overlay?.(geometry)}
        </svg>
      </div>

      {(controls.length > 0 || caption || !hideNote) && (
        <figcaption className={s.caption}>
          <div className={s.captionText}>
            {caption && <div>{caption}</div>}
            {!hideNote && (
              <div className={s.note}>
                Схематичное учебное изображение · {speed} мм/с · 10 мм/мВ
              </div>
            )}
          </div>
          {controls.length > 0 && (
            <div className={s.controls}>
              {controls.includes('speed') && (
                <SegmentedControl
                  size="sm"
                  label="Скорость записи"
                  value={speed}
                  onChange={setSpeed}
                  options={[
                    { value: 25, label: '25 мм/с' },
                    { value: 50, label: '50 мм/с' },
                  ]}
                />
              )}
              {controls.includes('play') && (
                <button type="button" className={s.play} onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Остановить развёртку' : 'Запустить развёртку'}>
                  {playing ? <Pause weight="fill" /> : <Play weight="fill" />}
                </button>
              )}
            </div>
          )}
        </figcaption>
      )}
    </figure>
  );
}

function bandRange(k: WaveKey, b: TimedBeat): [number, number] | null {
  const m = b.marks;
  switch (k) {
    case 'P':
      return m.pOn !== undefined ? [m.pOn, m.pOff!] : null;
    case 'PQseg':
      return m.pOff !== undefined && m.qrsOn !== undefined ? [m.pOff, m.qrsOn] : null;
    case 'QRS':
      return [m.qrsOn!, m.qrsOff!];
    case 'ST':
      return [m.qrsOff!, m.tOn!];
    case 'T':
      return [m.tOn!, m.tOff!];
    default:
      return null;
  }
}
