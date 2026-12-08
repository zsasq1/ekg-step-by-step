/**
 * Крупный просмотр отведения — в духе медиаплеера Telegram.
 *
 * - Плёнка «вырастает» из ячейки 12-канальной ЭКГ, по которой нажали, и при закрытии возвращается туда же.
 *   Фон — чёрный, элементы управления проявляются следом.
 * - ЭКГ крупная (по высоте сцены, ≈ 2,5 с на экране — как в ячейке), листается вбок; внизу — шкала всей записи
 *   и миниатюры 12 отведений.
 * - Измерение: калипер (время + амплитуда), выделение мышью рамкой, кнопки разметки R-R/P/PQ/QRS/QT,
 *   панель формул и сравнение с нормами методички (NORMS / LIMITS).
 * - Жесты: свайп вниз — закрыть; щипок, Ctrl/⌘ + колесо, двойной клик — масштаб; ←/→ — соседнее отведение.
 * - prefers-reduced-motion: без перемещения и масштабирования, только прозрачность.
 */
import {
  CaretDown,
  CaretLeft,
  CaretRight,
  CaretUp,
  CheckCircle,
  Info,
  MagnifyingGlassMinus,
  MagnifyingGlassPlus,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { animate, motion, useMotionValue, useReducedMotion, type AnimationPlaybackControls } from 'motion/react';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { generate, type LeadName, type Preset, type TimedBeat } from '../../ecg';
import { MM_PER_MV, fmtNum, fmtSec, type PaperSpeed } from '../../ecg/measure';
import { LIMITS, NORMS } from '../../content/norms';
import { useMedia } from '../../hooks/useMedia';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Calipers } from './Calipers';
import { autoRange, tracePath } from './paper';
import s from './LeadViewer.module.css';

export const LEAD_ORDER: LeadName[] = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'];
const LIMB = new Set<LeadName>(['I', 'II', 'III', 'aVR', 'aVL', 'aVF']);
const SMALL_R = new Set<LeadName>(['V1', 'V2', 'aVR']);
const DURATION = 10;
/** Калибровочный импульс слева на плёнке, мм (как в EcgStrip). */
const X0 = 8;
/** Кривая проекта (--ease-out в tokens.css). */
const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const SPRING_OPEN = { type: 'spring', duration: 0.42, bounce: 0 } as const;
const SPRING_CLOSE = { type: 'spring', duration: 0.35, bounce: 0 } as const;
const SPRING_SETTLE = { type: 'spring', duration: 0.5, bounce: 0.2 } as const;

type Mode = 'both' | 'time' | 'amp';
type MarkKey = 'RR' | 'P' | 'PQ' | 'QRS' | 'QT';
type CloseHow = 'zoom' | 'fade' | 'swipe';
type Zoom = { fit: 'detail' | 'all' } | { ppm: number };
type Box = { left: number; top: number; width: number; height: number };

/** Откуда открыли отведение: прямоугольник ячейки на экране и какой участок записи в ней показан. */
export interface LeadOrigin {
  rect: Box;
  /** С какой секунды записи начинается ячейка. */
  start: number;
  /** Сколько секунд в ячейке. */
  seconds: number;
}

interface Props {
  preset: Preset;
  seed?: number;
  lead: LeadName;
  /** Подзаголовок (название ЭКГ). В тренажёре до конца разбора не передаётся — чтобы не подсказывать ответ. */
  subtitle?: string;
  /** Ячейка отведения на 12-канальной ЭКГ — откуда «вырастает» плёнка и куда возвращается. */
  origin?: (lead: LeadName) => LeadOrigin | null;
  onClose: () => void;
}

const r2 = (x: number) => Math.round(x * 100) / 100;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** Миллиметры с шагом 0,5 мм — так их считают по клеткам. */
const halfMm = (x: number) => Math.round(x * 2) / 2;
const mmText = (x: number) => fmtNum(halfMm(x), Number.isInteger(halfMm(x)) ? 0 : 1);
/** Точное число до сотых без лишних нулей: 18,75 · 3,8 · 20 — чтобы формулы сходились. */
const exact = (x: number) => (Math.round(x * 100) / 100).toString().replace('.', ',');

/** Экстремум сигнала на отрезке: самый большой (sign = 1), самый глубокий (−1) или по модулю (0). */
function peak(rec: ReturnType<typeof generate>, lead: LeadName, a: number, b: number, sign: 1 | -1 | 0 = 0) {
  let best = 0;
  for (let t = a; t <= b; t += 0.004) {
    const v = rec.sample(lead, t);
    if (sign === 1 ? v > best : sign === -1 ? v < best : Math.abs(v) > Math.abs(best)) best = v;
  }
  return best;
}

/** Первый комплекс начиная с `from`, у которого есть нужные метки. */
function pickBeat(beats: TimedBeat[], need: Array<keyof TimedBeat['marks']>, from: number) {
  return beats.find((b) => (b.marks.qrsOn ?? b.marks.pOn ?? 0) >= from && need.every((k) => b.marks[k] !== undefined));
}

export function LeadViewer({ preset, seed, lead: initialLead, subtitle, origin, onClose }: Props) {
  const reduce = useReducedMotion() ?? false;
  const coarse = useMedia('(pointer: coarse)');
  const wide = useMedia('(min-width: 900px), (orientation: landscape) and (min-width: 640px)');
  const titleId = useId();
  const [lead, setLead] = useState<LeadName>(initialLead);
  const [slide, setSlide] = useState(0); // направление сдвига при смене отведения: −1 / 0 / 1
  const [mode, setMode] = useState<Mode>('both');
  const [speed, setSpeed] = useState<PaperSpeed>(25);
  const [focus, setFocus] = useState<MarkKey | null>('RR');
  const startT = useMemo(() => Math.max(0, origin?.(initialLead)?.start ?? 0), []); // eslint-disable-line react-hooks/exhaustive-deps

  // Та же запись, что рисует плёнка (EcgStrip генерирует start + duration + 1 с).
  const rec = useMemo(() => generate(preset, { duration: DURATION + 1, seed }), [preset, seed]);
  const ranges = useMemo(() => Object.fromEntries(LEAD_ORDER.map((l) => [l, autoRange(rec, l, 0, DURATION)])) as Record<LeadName, [number, number]>, [rec]);

  // ── Слои и анимации (motion values — без перерисовки React на каждый кадр)
  const layerRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const bgO = useMotionValue(0);
  const chromeO = useMotionValue(0);
  const stageO = useMotionValue(0);
  const sx = useMotionValue(0);
  const sy = useMotionValue(0);
  const sScale = useMotionValue(1);
  const running = useRef<AnimationPlaybackControls[]>([]);
  const closing = useRef(false);
  const opened = useRef(false);
  const stopAll = () => {
    running.current.forEach((a) => a.stop());
    running.current = [];
  };
  const run = (...a: AnimationPlaybackControls[]) => {
    running.current.push(...a);
    return Promise.all(a);
  };

  // ── Размер сцены и масштаб: px на 1 мм бумаги
  const [area, setArea] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const measure = () => {
      const cs = getComputedStyle(el);
      const w = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const h = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      setArea((p) => (p && Math.abs(p.w - w) < 0.5 && Math.abs(p.h - h) < 0.5 ? p : { w, h }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const widthMm = X0 + DURATION * speed;
  const [lo, hi] = ranges[lead];
  const heightMm = (hi - lo) * MM_PER_MV + 5;
  const z = useMemo(() => {
    if (!area || area.w <= 0) return null;
    const fitAll = area.w / widthMm;
    const fitHeight = Math.max(fitAll, (area.h - 24) / heightMm);
    const minVisible = area.w < 600 ? 2 : 2.5; // секунд на экране: как в ячейке 12-канальной ЭКГ
    const detail = Math.max(fitAll, Math.min(fitHeight, area.w / (minVisible * speed)));
    return { fitAll, fitHeight, detail, max: Math.max(fitHeight, detail) * 3 };
  }, [area, widthMm, heightMm, speed]);
  const [zoom, setZoom] = useState<Zoom>({ fit: 'detail' });
  const ppm = z ? ('fit' in zoom ? (zoom.fit === 'all' ? z.fitAll : z.detail) : clamp(zoom.ppm, z.fitAll, z.max)) : null;
  const atAll = ppm !== null && z !== null && ppm <= z.fitAll + 1e-6;
  const zoomed = ppm !== null && z !== null && ppm > z.fitHeight * 1.02;

  // ── Прокрутка: что сейчас на экране и какой момент записи держать при смене масштаба
  const anchor = useRef<{ t: number; x: number } | null>(null);
  const centerT = useRef<number | null>(null);
  const lastScale = useRef<{ ppm: number; speed: number } | null>(null);
  const [view, setView] = useState<[number, number]>([startT, startT + 2.5]);
  const viewNow = (): [number, number] | null => {
    const sc = scrollerRef.current;
    if (!sc || !ppm) return null;
    return [(sc.scrollLeft / ppm - X0) / speed, ((sc.scrollLeft + sc.clientWidth) / ppm - X0) / speed];
  };
  const syncView = () => {
    const v = viewNow();
    if (!v) return;
    centerT.current = (v[0] + v[1]) / 2;
    setView((p) => {
      const n: [number, number] = [clamp(v[0], 0, DURATION), clamp(v[1], 0, DURATION)];
      return Math.abs(p[0] - n[0]) < 1e-3 && Math.abs(p[1] - n[1]) < 1e-3 ? p : n;
    });
  };
  const scrollTick = useRef(0);
  const onScroll = () => {
    if (scrollTick.current) return;
    scrollTick.current = requestAnimationFrame(() => {
      scrollTick.current = 0;
      syncView();
    });
  };
  useEffect(() => () => cancelAnimationFrame(scrollTick.current), []);
  useLayoutEffect(() => {
    const sc = scrollerRef.current;
    if (!sc || ppm === null) return;
    const prev = lastScale.current;
    lastScale.current = { ppm, speed };
    let a = anchor.current;
    anchor.current = null;
    if (!a) {
      if (!prev) {
        // первое открытие — тот же участок записи, что в ячейке
        sc.scrollLeft = startT > 0 ? (X0 + startT * speed) * ppm : 0;
        syncView();
        return;
      }
      if (Math.abs(prev.ppm - ppm) < 1e-6 && prev.speed === speed) return;
      a = { t: centerT.current ?? 0, x: sc.clientWidth / 2 };
    }
    sc.scrollLeft = (X0 + a.t * speed) * ppm - a.x;
    syncView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ppm, speed]);

  /** Новый масштаб; момент записи под точкой x (px от левого края плёнки) остаётся на месте. */
  const zoomTo = (next: number | 'detail' | 'all', x?: number) => {
    const sc = scrollerRef.current;
    if (!z || !ppm || !sc) return;
    const ax = x ?? sc.clientWidth / 2;
    anchor.current = { t: ((sc.scrollLeft + ax) / ppm - X0) / speed, x: ax };
    setZoom(typeof next === 'number' ? { ppm: clamp(next, z.fitAll, z.max) } : { fit: next });
  };

  // ── Куда «возвращаться»: ячейка отведения, а в ней — тот участок, что сейчас на экране
  const originBox = (ld: LeadName): Box | null => {
    const o = origin?.(ld);
    if (!o || o.rect.width <= 0) return null;
    const v = viewNow();
    const { rect, start, seconds } = o;
    if (v && v[0] >= start - 0.6 && v[1] <= start + seconds + 0.6) {
      const k = rect.width / seconds;
      return { left: rect.left + (v[0] - start) * k, top: rect.top, width: (v[1] - v[0]) * k, height: rect.height };
    }
    return rect;
  };
  /** Сдвиг и масштаб, при которых сцена ложится на прямоугольник b. */
  const toBox = (b: Box) => {
    const el = stageRef.current;
    if (!el) return null;
    const cur = el.getBoundingClientRect();
    const k = sScale.get() || 1;
    const w = cur.width / k;
    const cx = cur.left + cur.width / 2 - sx.get();
    const cy = cur.top + cur.height / 2 - sy.get();
    if (w <= 0) return null;
    return { x: b.left + b.width / 2 - cx, y: b.top + b.height / 2 - cy, scale: b.width / w };
  };

  // ── Открытие: плёнка вырастает из ячейки, фон темнеет, элементы управления проявляются следом
  useLayoutEffect(() => {
    if (opened.current || ppm === null) return;
    opened.current = true;
    run(animate(bgO, 1, { duration: 0.25, ease: EASE_OUT }), animate(chromeO, 1, { duration: 0.2, delay: 0.08, ease: EASE_OUT }));
    const b = reduce ? null : originBox(initialLead);
    const m = b && toBox(b);
    if (m) {
      sx.jump(m.x);
      sy.jump(m.y);
      sScale.jump(m.scale);
      stageO.jump(1);
      run(animate(sx, 0, SPRING_OPEN), animate(sy, 0, SPRING_OPEN), animate(sScale, 1, SPRING_OPEN));
    } else {
      run(animate(stageO, 1, { duration: 0.2, ease: EASE_OUT }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ppm]);

  // ── Закрытие: обратно в ячейку; по свайпу — «улетает» вниз/вверх; с клавиатуры — просто гаснет
  const leadRef = useRef(lead);
  leadRef.current = lead;
  const close = async (how: CloseHow, dir = 1) => {
    if (closing.current) return;
    closing.current = true;
    stopAll();
    const fades = [animate(chromeO, 0, { duration: 0.12, ease: EASE_OUT }), animate(bgO, 0, { duration: how === 'fade' ? 0.15 : 0.22, ease: EASE_OUT })];
    const b = how === 'zoom' && !reduce ? originBox(leadRef.current) : null;
    const m = b && toBox(b);
    if (how === 'swipe' && !reduce) {
      await run(...fades, animate(sy, sy.get() + dir * window.innerHeight * 0.5, { duration: 0.22, ease: EASE_OUT }), animate(stageO, 0, { duration: 0.22, ease: EASE_OUT }));
    } else if (m) {
      await run(
        ...fades,
        animate(sx, m.x, SPRING_CLOSE),
        animate(sy, m.y, SPRING_CLOSE),
        animate(sScale, m.scale, SPRING_CLOSE),
        animate(stageO, 0, { duration: 0.1, delay: 0.24, ease: EASE_OUT }),
      );
    } else {
      await run(...fades, animate(stageO, 0, { duration: 0.15, ease: EASE_OUT }));
    }
    onClose();
  };
  const closeRef = useRef(close);
  closeRef.current = close;

  // ── Модальность: под окном всё недоступно, фокус возвращается на отведение
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const root = document.getElementById('root');
    if (root) root.inert = true;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => layerRef.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true }));
    return () => {
      stopAll();
      if (root) root.inert = false;
      document.body.style.overflow = '';
      requestAnimationFrame(() => opener?.focus?.({ preventScroll: true }));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Измерение
  /** Разметка элемента: положения ножек (с) и линий (мВ) — на комплексе, который сейчас на экране. */
  const markFor = (k: MarkKey, ld: LeadName, from = Math.max(0.4, view[0])): { t: [number, number]; mv?: [number, number] } | null => {
    const beats = rec.beats;
    if (k === 'RR') {
      const withR = beats.filter((b) => b.marks.rPeak !== undefined && b.marks.rPeak >= 0.4 && b.marks.rPeak <= DURATION - 0.1);
      let i = withR.findIndex((b) => b.marks.rPeak! >= from);
      if (i < 0 || i > withR.length - 2) i = withR.length - 2;
      if (i < 0) return null;
      const b = withR[i].marks;
      // зубец R; если его нет (QS) — самый глубокий зубец комплекса
      let amp = b.qrsOn !== undefined && b.qrsOff !== undefined ? peak(rec, ld, b.qrsOn, b.qrsOff, 1) : rec.sample(ld, b.rPeak!);
      if (amp < 0.1 && b.qrsOn !== undefined && b.qrsOff !== undefined) amp = peak(rec, ld, b.qrsOn, b.qrsOff);
      return { t: [r2(b.rPeak!), r2(withR[i + 1].marks.rPeak!)], mv: [0, r2(amp)] };
    }
    const need: Record<Exclude<MarkKey, 'RR'>, Array<keyof TimedBeat['marks']>> = { P: ['pOn', 'pOff'], PQ: ['pOn', 'qrsOn'], QRS: ['qrsOn', 'qrsOff'], QT: ['qrsOn', 'tOff'] };
    const b = pickBeat(beats, need[k], from) ?? pickBeat(beats, need[k], 0.4);
    if (!b) return null;
    const m = b.marks;
    if (k === 'P') return { t: [r2(m.pOn!), r2(m.pOff!)], mv: [0, r2(peak(rec, ld, m.pOn!, m.pOff!))] };
    if (k === 'PQ') return { t: [r2(m.pOn!), r2(m.qrsOn!)] };
    if (k === 'QRS') return { t: [r2(m.qrsOn!), r2(m.qrsOff!)], mv: [0, r2(peak(rec, ld, m.qrsOn!, m.qrsOff!, 1))] };
    return { t: [r2(m.qrsOn!), r2(m.tOff!)], mv: [0, r2(peak(rec, ld, m.tOn ?? m.qrsOff!, m.tOff!))] };
  };
  const [t, setT] = useState<[number, number]>(() => markFor('RR', initialLead, Math.max(0.4, startT))?.t ?? [startT + 0.5, startT + 1.3]);
  const [mv, setMv] = useState<[number, number]>(() => markFor('RR', initialLead, Math.max(0.4, startT))?.mv ?? [0, 1]);
  const showMark = (m: { t: [number, number]; mv?: [number, number] }) => {
    setT(m.t);
    if (m.mv) setMv(m.mv);
    // разметка за краем экрана — подвинуть плёнку
    const sc = scrollerRef.current;
    const v = viewNow();
    if (sc && ppm && v && (Math.min(...m.t) < v[0] || Math.max(...m.t) > v[1])) {
      sc.scrollTo({ left: (X0 + Math.min(...m.t) * speed) * ppm - sc.clientWidth * 0.2, behavior: reduce ? 'auto' : 'smooth' });
    }
  };
  const applyMark = (k: MarkKey) => {
    const m = markFor(k, lead);
    if (!m) return;
    showMark(m);
    setFocus(k);
  };
  const nudgeT = (i: 0 | 1, d: number) => {
    setT((cur) => {
      const n: [number, number] = [cur[0], cur[1]];
      n[i] = r2(clamp(n[i] + d, 0, DURATION));
      return n;
    });
    setFocus(null);
  };
  const nudgeMv = (i: 0 | 1, d: number) => {
    setMv((cur) => {
      const n: [number, number] = [cur[0], cur[1]];
      n[i] = r2(clamp(n[i] + d, lo - 0.5, hi + 0.5));
      return n;
    });
    setFocus(null);
  };

  // ── Смена отведения (как листание фото): сдвиг в сторону листания; с клавиатуры — без анимации
  const goLead = (next: LeadName, animated = true) => {
    if (next === lead) return;
    setSlide(animated ? (LEAD_ORDER.indexOf(next) > LEAD_ORDER.indexOf(lead) ? 1 : -1) : 0);
    setLead(next);
    if (focus) {
      const m = markFor(focus, next);
      if (m?.mv) setMv(m.mv);
    }
  };
  const idx = LEAD_ORDER.indexOf(lead);
  const step = (d: 1 | -1, animated = true) => {
    const j = idx + d;
    if (j >= 0 && j < LEAD_ORDER.length) goLead(LEAD_ORDER[j], animated);
  };
  const thumbsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = thumbsRef.current?.querySelector<HTMLElement>('[aria-current="true"]');
    const box = thumbsRef.current;
    if (!el || !box) return;
    const left = el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2;
    box.scrollTo({ left, behavior: reduce ? 'auto' : 'smooth' });
  }, [lead, reduce]);

  // ── Клавиатура: Esc — закрыть; ←/→ — отведение (вне ползунков и плёнки); + / − / 0 — масштаб
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current('fade');
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement;
      const inWidget = !!target.closest?.('[role="slider"], [role="radiogroup"], [role="region"], input, textarea, select');
      if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !inWidget) step(e.key === 'ArrowRight' ? 1 : -1, false);
      else if (e.key === '+' || e.key === '=') zoomTo((ppm ?? 1) * 1.4);
      else if (e.key === '-' || e.key === '_') zoomTo((ppm ?? 1) / 1.4);
      else if (e.key === '0') zoomTo('all');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // ── Колесо: Ctrl/⌘ (и щипок трекпада) — масштаб под курсором; обычное — листает плёнку вбок
  useEffect(() => {
    const sc = scrollerRef.current;
    if (!sc) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const r = sc.getBoundingClientRect();
        zoomTo((ppm ?? 1) * Math.exp(-e.deltaY * 0.01), e.clientX - r.left);
      } else if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && sc.scrollHeight <= sc.clientHeight + 1) {
        e.preventDefault();
        sc.scrollLeft += e.deltaY;
      }
    };
    sc.addEventListener('wheel', onWheel, { passive: false });
    return () => sc.removeEventListener('wheel', onWheel);
  });

  // ── Сенсор: свайп вниз — закрыть; два пальца — масштаб. Клик по чёрному полю — закрыть.
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const swipe = useRef<{ id: number; x: number; y: number; t: number; on: boolean } | null>(null);
  const pinch = useRef<{ d: number; ppm: number } | null>(null);
  const downOnBg = useRef(false);
  const settle = () => {
    run(animate(sy, 0, SPRING_SETTLE), animate(sScale, 1, SPRING_SETTLE), animate(bgO, 1, { duration: 0.2, ease: EASE_OUT }), animate(chromeO, 1, { duration: 0.2, ease: EASE_OUT }));
  };
  const onAreaDown = (e: RPointerEvent<HTMLDivElement>) => {
    downOnBg.current = e.target === e.currentTarget;
    if (e.pointerType !== 'touch' || closing.current) return;
    if ((e.target as Element).closest('[role="slider"], button')) return; // ручки калипера и кнопки — не жест
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.current.size === 2) {
      const [a, b] = [...touches.current.values()];
      pinch.current = { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), ppm: ppm ?? 1 };
      if (swipe.current?.on) settle();
      swipe.current = null;
    } else if (touches.current.size === 1 && !zoomed) {
      swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), on: false };
    }
  };
  const onAreaMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch' || !touches.current.has(e.pointerId)) return;
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && touches.current.size === 2) {
      const [a, b] = [...touches.current.values()];
      const r = scrollerRef.current?.getBoundingClientRect();
      zoomTo((pinch.current.ppm * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.current.d, r ? (a.x + b.x) / 2 - r.left : undefined);
      return;
    }
    const sw = swipe.current;
    if (!sw || sw.id !== e.pointerId) return;
    const dx = e.clientX - sw.x;
    const dy = e.clientY - sw.y;
    if (!sw.on) {
      if (Math.abs(dy) < 8 || Math.abs(dy) < Math.abs(dx) * 1.2) return;
      sw.on = true;
      stopAll();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* указатель уже отпущен */
      }
    }
    if (!reduce) {
      sy.set(dy);
      sScale.set(1 - Math.min(Math.abs(dy) / 2000, 0.1));
    }
    bgO.set(1 - Math.min(Math.abs(dy) / 450, 0.7));
    chromeO.set(1 - Math.min(Math.abs(dy) / 200, 1));
  };
  const onAreaUp = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch') return;
    touches.current.delete(e.pointerId);
    if (touches.current.size < 2) pinch.current = null;
    const sw = swipe.current;
    if (!sw || sw.id !== e.pointerId) return;
    swipe.current = null;
    if (!sw.on) return;
    const dy = e.clientY - sw.y;
    const v = Math.abs(dy) / Math.max(1, performance.now() - sw.t);
    if (e.type !== 'pointercancel' && (Math.abs(dy) > 110 || v > 0.5)) close('swipe', Math.sign(dy) || 1);
    else settle();
  };

  // ── Расчёты
  const showTime = mode !== 'amp';
  const showAmp = mode !== 'time';
  const dt = Math.abs(t[1] - t[0]);
  const mmT = dt * speed;
  const big = mmT / 5;
  const secPerMm = speed === 25 ? 0.04 : 0.02;
  const hrK = speed === 25 ? 300 : 600;
  const hr = dt >= 0.2 ? 60 / dt : null;
  const hrCells = big > 0 ? hrK / big : null;
  const dmv = Math.abs(mv[1] - mv[0]);
  const mmA = Math.round(dmv * MM_PER_MV * 10) / 10;
  const limb = LIMB.has(lead);

  type Row = { key: string; label: string; norm: string; checklist?: string; min?: number; max?: number; value: number; info?: boolean };
  const status = (r: Row) =>
    r.info ? 'info' : r.max !== undefined && r.value > r.max + 1e-9 ? 'above' : r.min !== undefined && r.value < r.min - 1e-9 ? 'below' : 'ok';
  const timeRows: Row[] = [
    { key: 'P', label: 'Зубец P', norm: NORMS.pDur.value, checklist: NORMS.pDur.checklist, max: LIMITS.pDurMax, value: r2(dt) },
    { key: 'PQ', label: 'Интервал PQ', norm: NORMS.pq.value, checklist: NORMS.pq.checklist, min: LIMITS.prMin, max: LIMITS.prMax, value: r2(dt) },
    { key: 'QRS', label: 'Комплекс QRS', norm: NORMS.qrs.value, min: LIMITS.qrsMin, max: LIMITS.qrsMax, value: r2(dt) },
    { key: 'QT', label: 'Интервал QT', norm: 'до 0,40 с', checklist: NORMS.qt.checklist, max: LIMITS.qtMax, value: r2(dt) },
  ];
  const ampRows: Row[] = [
    { key: 'P', label: 'Амплитуда P', norm: NORMS.pAmp.value, checklist: NORMS.pAmp.checklist, max: LIMITS.pAmpMaxMm, value: mmA },
    // В V1–V2 и aVR зубец R в норме мал (основной — S или QS): общую норму 5–15 мм к ним не применяем
    SMALL_R.has(lead)
      ? { key: 'QRS', label: 'Зубец R', norm: `в ${lead} R в норме мал — ${NORMS.r.note}`, value: mmA, info: true }
      : { key: 'QRS', label: 'Зубец R', norm: NORMS.r.value, min: 5, max: 15, value: mmA },
    { key: 'QT', label: 'Зубец T', norm: limb ? 'до 5 мм (отведения от конечностей)' : 'до 15 мм (грудные отведения)', max: limb ? 5 : 15, value: mmA },
  ];
  const STATUS_TEXT = { ok: ' — в пределах нормы', above: ' — больше нормы', below: ' — меньше нормы', info: '' } as const;
  const hrStatus = hr === null ? null : hr < LIMITS.hrMin ? 'брадикардия' : hr > LIMITS.hrMax ? 'тахикардия' : 'норма';

  const normList = (rows: Row[], kind: 'time' | 'amp') => (
    <ul className={s.norms}>
      {rows.map((r) => {
        const st = status(r);
        const on = focus !== null && (r.key === focus || (focus === 'RR' && kind === 'amp' && r.key === 'QRS'));
        return (
          <li key={r.key} className={`${s.normRow} ${on ? s.normOn : ''}`}>
            <span className={s.normName}>
              {r.label}
              <span className={s.normValue}>
                {r.info ? r.norm : `норма ${r.norm}`}
                {r.checklist && <span> · в чек-листе: {r.checklist}</span>}
              </span>
            </span>
            <span className={`${s.badge} ${st === 'ok' ? s.badgeOk : st === 'info' ? s.badgeInfo : s.badgeOut}`}>
              {st === 'ok' ? <CheckCircle weight="fill" /> : st === 'info' ? <Info weight="fill" /> : <WarningCircle weight="fill" />}
              <span className="num">{kind === 'time' ? fmtSec(r.value) : `${exact(r.value)} мм`}</span>
              {STATUS_TEXT[st]}
            </span>
          </li>
        );
      })}
    </ul>
  );

  const MARKS: Array<{ k: MarkKey; label: string }> = [
    { k: 'RR', label: 'R-R' },
    { k: 'P', label: 'P' },
    { k: 'PQ', label: 'PQ' },
    { k: 'QRS', label: 'QRS' },
    { k: 'QT', label: 'QT' },
  ];
  const visibleSec = view[1] - view[0];

  // ── Шкала всей записи (как полоса перемотки видео) и миниатюры отведений
  const timelinePath = useMemo(() => tracePath(rec, lead, 0, DURATION, 25, 0, hi * MM_PER_MV + 2), [rec, lead, hi]);
  const scrubDrag = useRef<number | null>(null);
  const scrubTo = (clientX: number, el: HTMLElement) => {
    const sc = scrollerRef.current;
    if (!sc || !ppm) return;
    const r = el.getBoundingClientRect();
    const tc = clamp(((clientX - r.left) / r.width) * DURATION, 0, DURATION);
    sc.scrollLeft = (X0 + tc * speed) * ppm - sc.clientWidth / 2;
  };
  const thumbs = useMemo(
    () =>
      LEAD_ORDER.map((l) => {
        const [a, b] = ranges[l];
        return { l, h: (b - a) * MM_PER_MV + 2, d: tracePath(rec, l, 0, 2.5, 25, 0, b * MM_PER_MV + 1) };
      }),
    [rec, ranges],
  );

  const speedControl = (
    <SegmentedControl
      size="sm"
      label="Скорость бумаги"
      value={speed}
      onChange={setSpeed}
      options={[
        { value: 25, label: '25 мм/с' },
        { value: 50, label: '50 мм/с' },
      ]}
    />
  );

  return createPortal(
    <div ref={layerRef} className={s.layer} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <motion.div className={s.backdrop} style={{ opacity: bgO }} aria-hidden="true" />

      {/* ── Верхняя панель */}
      <motion.header className={`${s.top} ${s.chrome}`} style={{ opacity: chromeO }}>
        <button type="button" className={s.iconBtn} onClick={(e) => close(e.detail === 0 ? 'fade' : 'zoom')} aria-label="Закрыть просмотр" data-autofocus>
          <X size={22} />
        </button>
        <div className={s.titles}>
          <h2 id={titleId} className={s.title}>
            Отведение {lead}
          </h2>
          <p className={s.subtitle}>
            <span className="num">
              {idx + 1} из {LEAD_ORDER.length}
            </span>
            {subtitle ? ` · ${subtitle}` : ' · 10 мм/мВ'}
          </p>
        </div>
        <div className={s.topTools}>
          {wide && speedControl}
          <div className={s.zoomGroup} role="group" aria-label="Масштаб плёнки">
            <button type="button" className={s.iconBtn} onClick={() => zoomTo((ppm ?? 1) / 1.4)} aria-label="Уменьшить" disabled={atAll}>
              <MagnifyingGlassMinus size={20} />
            </button>
            <button type="button" className={s.zoomText} onClick={() => zoomTo(atAll ? 'detail' : 'all')} aria-label={atAll ? 'Крупно' : 'Показать всю запись'}>
              {atAll ? 'Крупно' : 'Вся запись'}
            </button>
            <button type="button" className={s.iconBtn} onClick={() => zoomTo((ppm ?? 1) * 1.4)} aria-label="Увеличить" disabled={!!z && !!ppm && ppm >= z.max - 1e-6}>
              <MagnifyingGlassPlus size={20} />
            </button>
          </div>
        </div>
      </motion.header>

      <div className={s.main}>
        <div className={s.stageCol}>
          {/* ── Сцена: крупная плёнка */}
          <div
            ref={areaRef}
            className={s.area}
            style={{ touchAction: zoomed ? 'pan-x pan-y' : 'pan-x' }}
            onPointerDown={onAreaDown}
            onPointerMove={onAreaMove}
            onPointerUp={onAreaUp}
            onPointerCancel={onAreaUp}
            onClick={(e) => {
              if (e.target === e.currentTarget && downOnBg.current) close('zoom');
            }}
          >
            <motion.div ref={stageRef} className={s.stage} style={{ x: sx, y: sy, scale: sScale, opacity: stageO }}>
              <div
                ref={scrollerRef}
                className={s.scroller}
                style={{ touchAction: zoomed ? 'pan-x pan-y' : 'pan-x', maxHeight: area ? area.h : undefined }}
                onScroll={onScroll}
                onDoubleClick={(e) => {
                  if (!z || !ppm) return;
                  const r = e.currentTarget.getBoundingClientRect();
                  zoomTo(ppm < z.detail * 1.2 ? z.detail * 2 : 'detail', e.clientX - r.left);
                }}
                tabIndex={0}
                role="region"
                aria-label={`Плёнка отведения ${lead}: стрелки ←/→ листают, Ctrl + колесо — масштаб`}
              >
                {ppm !== null && (
                  <div className={s.paper} style={{ width: widthMm * ppm }}>
                    <motion.div key={lead} initial={slide ? { x: slide * 48, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.22, ease: EASE_OUT }}>
                      <Calipers
                        preset={preset}
                        seed={seed}
                        lead={lead}
                        duration={DURATION}
                        start={0}
                        speed={speed}
                        time={showTime}
                        vertical={showAmp}
                        value={t}
                        onChange={(v) => {
                          setT(v);
                          setFocus(null);
                        }}
                        valueMv={mv}
                        onChangeMv={(v) => {
                          setMv(v);
                          setFocus(null);
                        }}
                        select
                        range={ranges[lead]}
                        minPxPerMm={ppm * 0.98}
                        panel={false}
                        labels={false}
                        hideNote
                        ariaLabel={`Отведение ${lead}, ${DURATION} с, ${speed} мм/с. Калипер для измерения.`}
                      />
                    </motion.div>
                  </div>
                )}
              </div>
            </motion.div>

            {/* стрелки по краям — как листание фото (только мышь) */}
            <motion.button type="button" className={`${s.arrow} ${s.arrowL} ${s.chrome}`} style={{ opacity: chromeO }} onClick={() => step(-1)} disabled={idx === 0} aria-label="Предыдущее отведение">
              <CaretLeft size={24} weight="bold" />
            </motion.button>
            <motion.button
              type="button"
              className={`${s.arrow} ${s.arrowR} ${s.chrome}`}
              style={{ opacity: chromeO }}
              onClick={() => step(1)}
              disabled={idx === LEAD_ORDER.length - 1}
              aria-label="Следующее отведение"
            >
              <CaretRight size={24} weight="bold" />
            </motion.button>
          </div>

          {/* ── Низ: шкала записи и миниатюры отведений */}
          <motion.div className={`${s.bottom} ${s.chrome}`} style={{ opacity: chromeO }}>
            <div className={s.timelineRow}>
              <div
                className={s.timeline}
                role="slider"
                tabIndex={0}
                aria-label="Участок записи на экране"
                aria-valuemin={0}
                aria-valuemax={DURATION}
                aria-valuenow={r2(view[0])}
                aria-valuetext={`с ${fmtNum(view[0], 1)} по ${fmtNum(view[1], 1)} с из ${DURATION}`}
                onPointerDown={(e) => {
                  scrubDrag.current = e.pointerId;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  scrubTo(e.clientX, e.currentTarget);
                }}
                onPointerMove={(e) => {
                  if (scrubDrag.current === e.pointerId) scrubTo(e.clientX, e.currentTarget);
                }}
                onPointerUp={() => (scrubDrag.current = null)}
                onPointerCancel={() => (scrubDrag.current = null)}
                onKeyDown={(e) => {
                  const sc = scrollerRef.current;
                  if (!sc || !ppm) return;
                  const pageW = sc.clientWidth * 0.8;
                  const by: Record<string, number> = { ArrowRight: 0.5 * speed * ppm, ArrowLeft: -0.5 * speed * ppm, PageDown: pageW, PageUp: -pageW };
                  if (e.key === 'Home') sc.scrollLeft = 0;
                  else if (e.key === 'End') sc.scrollLeft = sc.scrollWidth;
                  else if (by[e.key] !== undefined) sc.scrollLeft += by[e.key];
                  else return;
                  e.preventDefault();
                }}
              >
                <svg viewBox={`0 0 ${DURATION * 25} ${(hi - lo) * MM_PER_MV + 4}`} preserveAspectRatio="none" aria-hidden="true">
                  <path d={timelinePath} fill="none" stroke="currentColor" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
                </svg>
                <span className={s.window} style={{ left: `${(view[0] / DURATION) * 100}%`, width: `${(visibleSec / DURATION) * 100}%` }} />
              </div>
              <span className={`${s.viewText} num`}>
                {fmtNum(visibleSec, 1)} с из {DURATION}
              </span>
            </div>
            <div ref={thumbsRef} className={s.thumbs} role="group" aria-label="Отведения">
              {thumbs.map((th) => {
                const on = th.l === lead;
                return (
                  <button key={th.l} type="button" className={`${s.thumb} ${on ? s.thumbOn : ''}`} aria-current={on} aria-label={`Отведение ${th.l}`} onClick={(e) => goLead(th.l, e.detail !== 0)}>
                    {on && <motion.span layoutId={`lv-ring-${titleId}`} className={s.thumbRing} transition={{ type: 'spring', duration: 0.3, bounce: 0 }} />}
                    <svg viewBox={`0 0 62.5 ${th.h}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
                      <path d={th.d} fill="none" stroke="var(--trace)" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
                    </svg>
                    <span className={s.thumbLabel}>{th.l}</span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </div>

        {/* ── Панель: разметка, результат с формулами, нормы */}
        <motion.aside className={`${s.panel} ${s.chrome}`} style={{ opacity: chromeO }} aria-label="Измерение и формулы">
          <div className={s.marks} role="group" aria-label="Разметить элемент автоматически">
            {MARKS.map((m) => (
              <button key={m.k} type="button" className={`${s.mark} ${focus === m.k ? s.markOn : ''}`} aria-pressed={focus === m.k} onClick={() => applyMark(m.k)}>
                {m.label}
              </button>
            ))}
          </div>

          <div className={s.results}>
            {showTime && (
              <section className={s.res} aria-label="Длительность">
                <h3 className={s.resLabel}>Длительность</h3>
                <p className={`${s.resValue} num`}>{fmtSec(dt)}</p>
                <p className={`${s.formula} num`}>
                  {exact(mmT)} мм × {fmtNum(secPerMm, 2)} с = {fmtSec(dt)}
                </p>
                <p className={`${s.resSub} num`}>
                  ≈ {mmText(mmT)} малых клеток = {exact(big)} больших
                </p>
              </section>
            )}
            {showTime && (
              <section className={`${s.res} ${focus === 'RR' ? s.resOn : ''}`} aria-label="Частота сердечных сокращений">
                <h3 className={s.resLabel}>ЧСС, если ножки на соседних R</h3>
                <p className={`${s.resValue} num`}>{hr === null ? '—' : `${Math.round(hr)} в мин`}</p>
                <p className={`${s.formula} num`}>{hr === null ? 'ЧСС = 60 / R-R' : `60 / ${fmtNum(dt, 2)} с = ${Math.round(hr)}`}</p>
                <p className={`${s.formula} num`}>{hrCells === null || hr === null ? `ЧСС = ${hrK} / n больших клеток` : `${hrK} / ${exact(big)} = ${Math.round(hrCells)}`}</p>
                <p className={s.resSub}>
                  {hrStatus ? (
                    <>
                      {hrStatus === 'норма' ? 'В пределах нормы' : hrStatus[0].toUpperCase() + hrStatus.slice(1)}: норма {NORMS.hr.value} (в чек-листе {NORMS.hr.checklist})
                    </>
                  ) : (
                    'Поставьте ножки на вершины двух соседних R'
                  )}
                </p>
              </section>
            )}
            {showAmp && (
              <section className={s.res} aria-label="Амплитуда">
                <h3 className={s.resLabel}>Амплитуда</h3>
                <p className={`${s.resValue} num`}>{exact(mmA)} мм</p>
                <p className={`${s.formula} num`}>
                  {exact(mmA)} мм ÷ 10 мм/мВ = {fmtNum(dmv, 2)} мВ
                </p>
                <p className={s.resSub}>От изолинии (PQ) до вершины зубца</p>
              </section>
            )}
          </div>

          <div className={s.settings}>
            <SegmentedControl
              size="sm"
              label="Что измерять"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'both', label: 'Время + амплитуда' },
                { value: 'time', label: 'Время' },
                { value: 'amp', label: 'Амплитуда' },
              ]}
            />
            {!wide && speedControl}
          </div>

          {showTime && (
            <section className={s.block} aria-label="Сравнение длительности с нормой">
              <h3 className={s.blockTitle}>Если вы измерили… (время)</h3>
              {normList(timeRows, 'time')}
            </section>
          )}
          {showAmp && (
            <section className={s.block} aria-label="Сравнение амплитуды с нормой">
              <h3 className={s.blockTitle}>Если вы измерили… (амплитуда, {limb ? 'конечности' : 'грудные'})</h3>
              {normList(ampRows, 'amp')}
            </section>
          )}

          <section className={s.block} aria-label="Точная настройка">
            <h3 className={s.blockTitle}>Точная настройка</h3>
            <div className={s.nudges}>
              {showTime &&
                ([0, 1] as const).map((i) => (
                  <div key={`t${i}`} className={s.nudge}>
                    <span>Ножка {i + 1}</span>
                    <button type="button" className={s.iconBtn} onClick={() => nudgeT(i, -0.01)} aria-label={`Ножку ${i + 1} влево на 0,01 с`}>
                      <CaretLeft weight="bold" />
                    </button>
                    <button type="button" className={s.iconBtn} onClick={() => nudgeT(i, 0.01)} aria-label={`Ножку ${i + 1} вправо на 0,01 с`}>
                      <CaretRight weight="bold" />
                    </button>
                  </div>
                ))}
              {showAmp &&
                ([0, 1] as const).map((i) => (
                  <div key={`a${i}`} className={s.nudge}>
                    <span>Линия {i + 1}</span>
                    <button type="button" className={s.iconBtn} onClick={() => nudgeMv(i, -0.1)} aria-label={`Линию ${i + 1} вниз на 1 мм`}>
                      <CaretDown weight="bold" />
                    </button>
                    <button type="button" className={s.iconBtn} onClick={() => nudgeMv(i, 0.1)} aria-label={`Линию ${i + 1} вверх на 1 мм`}>
                      <CaretUp weight="bold" />
                    </button>
                  </div>
                ))}
            </div>
          </section>

          <p className={s.hint}>
            <Info size={16} />
            <span>
              {coarse
                ? 'Двигайте пальцем ножки и линии калипера, плёнку листайте вбок. Два пальца — масштаб, свайп вниз — закрыть.'
                : 'Потяните мышью по бумаге — выделите участок: ширина рамки — время, высота — амплитуда. Колесо листает плёнку, Ctrl + колесо или двойной клик — масштаб, ←/→ — соседнее отведение.'}
            </span>
          </p>
          <p className={s.foot}>Нормы — по методичке Кировского ГМУ, рядом — пометки чек-листа. Схематичное учебное изображение, не для диагностики.</p>
        </motion.aside>
      </div>
    </div>,
    document.body,
  );
}
