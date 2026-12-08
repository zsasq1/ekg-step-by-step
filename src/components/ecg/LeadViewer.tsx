/**
 * Полноэкранный просмотр одного отведения с измерением.
 *
 * Открывается кликом по отведению в <Ecg12Lead>. Внутри — 10 с записи выбранного
 * отведения, калипер (время + амплитуда), выделение мышью рамкой и панель формул:
 * длительность в мм и клетках, ЧСС (60 / R-R и 300 / n или 600 / n), амплитуда в мВ
 * и сравнение с нормами методички (NORMS / LIMITS).
 */
import { CheckCircle, Info, WarningCircle, X } from '@phosphor-icons/react';
import { motion } from 'motion/react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { generate, type LeadName, type Preset, type TimedBeat } from '../../ecg';
import { MM_PER_MV, fmtNum, fmtSec, type PaperSpeed } from '../../ecg/measure';
import { LIMITS, NORMS } from '../../content/norms';
import { useMedia } from '../../hooks/useMedia';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Calipers } from './Calipers';
import s from './LeadViewer.module.css';

export const LEAD_ORDER: LeadName[] = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'];
const LIMB = new Set<LeadName>(['I', 'II', 'III', 'aVR', 'aVL', 'aVF']);
const SMALL_R = new Set<LeadName>(['V1', 'V2', 'aVR']);
const DURATION = 10;

type Mode = 'both' | 'time' | 'amp';
type MarkKey = 'RR' | 'P' | 'PQ' | 'QRS' | 'QT';

interface Props {
  preset: Preset;
  seed?: number;
  lead: LeadName;
  /** Подзаголовок (название ЭКГ). В тренажёре до конца разбора не передаётся — чтобы не подсказывать ответ. */
  subtitle?: string;
  onClose: () => void;
}

const r2 = (x: number) => Math.round(x * 100) / 100;
/** Миллиметры с шагом 0,5 мм — так их считают по клеткам. */
const halfMm = (x: number) => Math.round(x * 2) / 2;
const mmText = (x: number) => fmtNum(halfMm(x), Number.isInteger(halfMm(x)) ? 0 : 1);
/** Точное число до сотых без лишних нулей: 18,75 · 3,8 · 20 — чтобы формулы сходились. */
const exact = (x: number) => (Math.round(x * 100) / 100).toString().replace('.', ',');

/** Экстремум сигнала на отрезке: самый большой по модулю отсчёт. */
function peak(rec: ReturnType<typeof generate>, lead: LeadName, a: number, b: number, sign: 1 | -1 | 0 = 0) {
  let best = 0;
  for (let t = a; t <= b; t += 0.004) {
    const v = rec.sample(lead, t);
    if (sign === 1 ? v > best : sign === -1 ? v < best : Math.abs(v) > Math.abs(best)) best = v;
  }
  return best;
}

/** Первый комплекс после 0,4 с, у которого есть нужные метки. */
function pickBeat(beats: TimedBeat[], need: Array<keyof TimedBeat['marks']>, from = 0.4) {
  return beats.find((b) => (b.marks.qrsOn ?? b.marks.pOn ?? 0) >= from && need.every((k) => b.marks[k] !== undefined));
}

export function LeadViewer({ preset, seed, lead: initialLead, subtitle, onClose }: Props) {
  const [lead, setLead] = useState<LeadName>(initialLead);
  const [mode, setMode] = useState<Mode>('both');
  const [speed, setSpeed] = useState<PaperSpeed>(25);
  const [focus, setFocus] = useState<MarkKey | null>('RR');
  const coarse = useMedia('(pointer: coarse)');
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Та же запись, что рисует плёнка (EcgStrip генерирует start + duration + 1 с).
  const rec = useMemo(() => generate(preset, { duration: DURATION + 1, seed }), [preset, seed]);

  /** Разметка выбранного элемента: положения ножек (с) и линий (мВ). */
  const markFor = (k: MarkKey, ld: LeadName): { t: [number, number]; mv?: [number, number] } | null => {
    const beats = rec.beats;
    if (k === 'RR') {
      const rs = beats.filter((b) => b.marks.rPeak !== undefined && b.marks.rPeak >= 0.4 && b.marks.rPeak <= DURATION - 0.1);
      if (rs.length < 2) return null;
      const t: [number, number] = [r2(rs[0].marks.rPeak!), r2(rs[1].marks.rPeak!)];
      const b = rs[0].marks;
      // зубец R; если его нет (QS) — самый глубокий зубец комплекса
      let amp = b.qrsOn !== undefined && b.qrsOff !== undefined ? peak(rec, ld, b.qrsOn, b.qrsOff, 1) : rec.sample(ld, b.rPeak!);
      if (amp < 0.1 && b.qrsOn !== undefined && b.qrsOff !== undefined) amp = peak(rec, ld, b.qrsOn, b.qrsOff);
      return { t, mv: [0, r2(amp)] };
    }
    if (k === 'P') {
      const b = pickBeat(beats, ['pOn', 'pOff']);
      return b ? { t: [r2(b.marks.pOn!), r2(b.marks.pOff!)], mv: [0, r2(peak(rec, ld, b.marks.pOn!, b.marks.pOff!))] } : null;
    }
    if (k === 'PQ') {
      const b = pickBeat(beats, ['pOn', 'qrsOn']);
      return b ? { t: [r2(b.marks.pOn!), r2(b.marks.qrsOn!)] } : null;
    }
    if (k === 'QRS') {
      const b = pickBeat(beats, ['qrsOn', 'qrsOff']);
      return b ? { t: [r2(b.marks.qrsOn!), r2(b.marks.qrsOff!)], mv: [0, r2(peak(rec, ld, b.marks.qrsOn!, b.marks.qrsOff!, 1))] } : null;
    }
    const b = pickBeat(beats, ['qrsOn', 'tOff']);
    return b ? { t: [r2(b.marks.qrsOn!), r2(b.marks.tOff!)], mv: [0, r2(peak(rec, ld, b.marks.tOn ?? b.marks.qrsOff!, b.marks.tOff!))] } : null;
  };

  const [t, setT] = useState<[number, number]>(() => markFor('RR', initialLead)?.t ?? [1, 1.8]);
  const [mv, setMv] = useState<[number, number]>(() => markFor('RR', initialLead)?.mv ?? [0, 1]);

  const applyMark = (k: MarkKey) => {
    const m = markFor(k, lead);
    if (!m) return;
    setT(m.t);
    if (m.mv) setMv(m.mv);
    setFocus(k);
  };

  // Модальное окно: всё под ним недоступно, Escape закрывает, фокус возвращается на отведение.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const root = document.getElementById('root');
    if (root) root.inert = true;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    window.addEventListener('keydown', onKey);
    requestAnimationFrame(() => panelRef.current?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')?.focus());
    return () => {
      if (root) root.inert = false;
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
      requestAnimationFrame(() => opener?.focus?.({ preventScroll: true }));
    };
  }, []);

  // ── Расчёты
  const showTime = mode !== 'amp';
  const showAmp = mode !== 'time';
  const dt = Math.abs(t[1] - t[0]);
  const mmT = dt * speed;
  const small = halfMm(mmT);
  const big = mmT / 5;
  const secPerMm = speed === 25 ? 0.04 : 0.02;
  const hrK = speed === 25 ? 300 : 600;
  const hr = dt >= 0.2 ? 60 / dt : null;
  const hrCells = big > 0 ? hrK / big : null;
  const dmv = Math.abs(mv[1] - mv[0]);
  const mmA = Math.round(dmv * MM_PER_MV * 10) / 10;

  type Row = { key: string; label: string; norm: string; checklist?: string; min?: number; max?: number; value: number; info?: boolean };
  const status = (r: Row) =>
    r.info ? 'info' : r.max !== undefined && r.value > r.max + 1e-9 ? 'above' : r.min !== undefined && r.value < r.min - 1e-9 ? 'below' : 'ok';

  const timeRows: Row[] = [
    { key: 'P', label: 'Зубец P', norm: NORMS.pDur.value, checklist: NORMS.pDur.checklist, max: LIMITS.pDurMax, value: r2(dt) },
    { key: 'PQ', label: 'Интервал PQ', norm: NORMS.pq.value, checklist: NORMS.pq.checklist, min: LIMITS.prMin, max: LIMITS.prMax, value: r2(dt) },
    { key: 'QRS', label: 'Комплекс QRS', norm: NORMS.qrs.value, min: LIMITS.qrsMin, max: LIMITS.qrsMax, value: r2(dt) },
    { key: 'QT', label: 'Интервал QT', norm: 'до 0,40 с', checklist: NORMS.qt.checklist, max: LIMITS.qtMax, value: r2(dt) },
  ];
  const limb = LIMB.has(lead);
  const ampRows: Row[] = [
    { key: 'P', label: 'Амплитуда P', norm: NORMS.pAmp.value, checklist: NORMS.pAmp.checklist, max: LIMITS.pAmpMaxMm, value: mmA },
    // В V1–V2 и aVR зубец R в норме мал (основной — S или QS): общую норму 5–15 мм к ним не применяем
    SMALL_R.has(lead)
      ? { key: 'QRS', label: 'Зубец R', norm: `в ${lead} R в норме мал — ${NORMS.r.note}`, value: mmA, info: true }
      : { key: 'QRS', label: 'Зубец R', norm: NORMS.r.value, min: 5, max: 15, value: mmA },
    { key: 'QT', label: 'Зубец T', norm: limb ? 'до 5 мм (отведения от конечностей)' : 'до 15 мм (грудные отведения)', max: limb ? 5 : 15, value: mmA },
  ];
  const fmtRowValue = (r: Row, kind: 'time' | 'amp') => (kind === 'time' ? fmtSec(r.value) : `${exact(r.value)} мм`);
  const STATUS_TEXT = { ok: ' — в пределах нормы', above: ' — больше нормы', below: ' — меньше нормы', info: '' } as const;

  const hrStatus = hr === null ? null : hr < LIMITS.hrMin ? 'брадикардия' : hr > LIMITS.hrMax ? 'тахикардия' : 'норма';

  const MARKS: Array<{ k: MarkKey; label: string }> = [
    { k: 'RR', label: 'R-R' },
    { k: 'P', label: 'P' },
    { k: 'PQ', label: 'PQ' },
    { k: 'QRS', label: 'QRS' },
    { k: 'QT', label: 'QT' },
  ];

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
                норма {r.norm}
                {r.checklist && <span className={s.normCl}> · в чек-листе: {r.checklist}</span>}
              </span>
            </span>
            <span className={`${s.badge} ${st === 'ok' ? s.badgeOk : st === 'info' ? s.badgeInfo : s.badgeOut}`}>
              {st === 'ok' ? <CheckCircle weight="fill" /> : st === 'info' ? <Info weight="fill" /> : <WarningCircle weight="fill" />}
              <span className="num">{fmtRowValue(r, kind)}</span>
              {STATUS_TEXT[st]}
            </span>
          </li>
        );
      })}
    </ul>
  );

  return createPortal(
    <motion.div
      ref={panelRef}
      className={s.layer}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      initial={{ opacity: 0, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className={s.inner}>
        <header className={s.head}>
          <div className={s.titles}>
            <h2 id={titleId} className={s.title}>
              Отведение {lead}
            </h2>
            <p className={s.subtitle}>{subtitle ? `${subtitle} · ` : ''}10 с записи · 10 мм/мВ</p>
          </div>
          <button type="button" className={s.close} onClick={onClose} aria-label="Закрыть крупный просмотр">
            <X size={20} />
          </button>
        </header>

        <div className={s.toolbar}>
          <div className={s.leads}>
            <SegmentedControl size="sm" label="Отведение" value={lead} onChange={setLead} options={LEAD_ORDER.map((l) => ({ value: l, label: l }))} />
          </div>
          <div className={s.tools}>
            <SegmentedControl
              size="sm"
              label="Что измерять"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'both', label: 'Время и амплитуда' },
                { value: 'time', label: 'Время' },
                { value: 'amp', label: 'Амплитуда' },
              ]}
            />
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
          </div>
        </div>

        <p className={s.hint}>
          <Info size={18} />
          <span>
            {coarse
              ? 'Двигайте пальцем ножки калипера (время) и красные ручки линий (амплитуда); плёнка листается вбок. Кнопки под плёнкой — точная настройка. Или разметьте элемент:'
              : 'Потяните мышью по бумаге — выделите участок: ширина рамки — время, высота — амплитуда. Ножки, линии и подпись калипера можно двигать, стрелки на клавиатуре — точная настройка. Или разметьте элемент:'}
          </span>
        </p>
        <div className={s.marks} role="group" aria-label="Разметить элемент автоматически">
          {MARKS.map((m) => (
            <button key={m.k} type="button" className={`${s.mark} ${focus === m.k ? s.markOn : ''}`} aria-pressed={focus === m.k} onClick={() => applyMark(m.k)}>
              {m.label}
            </button>
          ))}
        </div>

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
          minPxPerMm={speed === 25 ? 5 : 3.6}
          readout={false}
          labels={false}
          hideNote
          ariaLabel={`Отведение ${lead}, ${DURATION} с, ${speed} мм/с. Калипер для измерения.`}
          className={s.strip}
        />

        <div className={s.cards}>
          {showTime && (
            <section className={s.card} aria-label="Длительность">
              <h3 className={s.cardTitle}>Длительность</h3>
              <p className={`${s.big} num`}>{fmtSec(dt)}</p>
              <p className={`${s.formula} num`}>
                {exact(mmT)} мм × {fmtNum(secPerMm, 2)} с = {fmtSec(dt)}
              </p>
              <p className={`${s.sub} num`}>
                ≈ {mmText(small)} малых клеток (по 1 мм) = {exact(big)} больших (по 5 мм) · при {speed} мм/с 1 мм = {fmtNum(secPerMm, 2)} с
              </p>
            </section>
          )}
          {showTime && (
            <section className={`${s.card} ${focus === 'RR' ? s.cardOn : ''}`} aria-label="Частота сердечных сокращений">
              <h3 className={s.cardTitle}>ЧСС — если ножки на соседних R</h3>
              <p className={`${s.big} num`}>{hr === null ? '—' : `${Math.round(hr)} в мин`}</p>
              <p className={`${s.formula} num`}>{hr === null ? 'ЧСС = 60 / R-R' : `60 / ${fmtNum(dt, 2)} с = ${Math.round(hr)}`}</p>
              <p className={`${s.formula} num`}>
                {hrCells === null || hr === null ? `ЧСС = ${hrK} / число больших клеток` : `${hrK} / ${exact(big)} больш. клетки = ${Math.round(hrCells)}`}
              </p>
              <p className={s.sub}>
                {hrStatus ? (
                  <>
                    {hrStatus === 'норма' ? 'В пределах нормы' : hrStatus[0].toUpperCase() + hrStatus.slice(1)}: по методичке норма {NORMS.hr.value}
                    <span className={s.normCl}> (в чек-листе {NORMS.hr.checklist})</span>
                  </>
                ) : (
                  'Поставьте ножки на вершины двух соседних R'
                )}
              </p>
            </section>
          )}
          {showAmp && (
            <section className={s.card} aria-label="Амплитуда">
              <h3 className={s.cardTitle}>Амплитуда</h3>
              <p className={`${s.big} num`}>{exact(mmA)} мм</p>
              <p className={`${s.formula} num`}>
                {exact(mmA)} мм ÷ 10 мм/мВ = {fmtNum(dmv, 2)} мВ
              </p>
              <p className={s.sub}>Амплитуду меряют от изолинии (линия PQ) до вершины зубца.</p>
            </section>
          )}
        </div>

        <div className={s.compare}>
          {showTime && (
            <section className={s.card} aria-label="Сравнение длительности с нормой">
              <h3 className={s.cardTitle}>Если вы измерили… (время)</h3>
              {normList(timeRows, 'time')}
            </section>
          )}
          {showAmp && (
            <section className={s.card} aria-label="Сравнение амплитуды с нормой">
              <h3 className={s.cardTitle}>Если вы измерили… (амплитуда, {limb ? 'отведения от конечностей' : 'грудные отведения'})</h3>
              {normList(ampRows, 'amp')}
            </section>
          )}
        </div>
        <p className={s.foot}>Нормы — по методичке Кировского ГМУ, рядом — пометки чек-листа. Схематичное учебное изображение, не для диагностики.</p>
      </div>
    </motion.div>,
    document.body,
  );
}
