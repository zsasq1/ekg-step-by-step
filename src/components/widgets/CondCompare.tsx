/**
 * Сравнение одного комплекса при разных состояниях в одной сетке: столбцы — состояния (пресеты), строки — отведения.
 * Используется в уроках «Блокады ножек пучка Гиса» (V1 и V6: норма / БПНПГ / БЛНПГ) и «WPW и CLC» (II: норма / WPW / CLC).
 * Все плёнки одного отведения рисуются в общем масштабе (range), чтобы амплитуды и ширину можно было сравнивать на глаз.
 */
import { motion, useReducedMotion } from 'motion/react';
import { useMemo, useState, type ReactNode } from 'react';
import { EcgStrip, type WaveKey } from '../ecg/EcgStrip';
import { generate, getPreset, type LeadName } from '../../ecg';
import { fmtSec } from '../../ecg/measure';
import { SegmentedControl } from '../ui/SegmentedControl';
import s from './CondCompare.module.css';

export interface CondCompareItem {
  preset: string;
  title: ReactNode;
  tone?: 'neutral' | 'heart' | 'accent';
  /** Что увидеть в этом столбце. */
  note?: ReactNode;
}

export interface CondCompareVariant {
  value: string;
  label: string;
  items: CondCompareItem[];
}

interface Props {
  variants: CondCompareVariant[];
  leads: LeadName[];
  /** Подпись для переключателя вариантов. */
  label?: string;
  highlight?: WaveKey[];
  /** Общий масштаб по вертикали для каждого отведения, мВ. */
  ranges?: Partial<Record<LeadName, [number, number]>>;
  /** Какие измерения показать под столбцом. */
  measures?: Array<'pq' | 'qrs'>;
  /** Сколько секунд вокруг комплекса (при 50 мм/с). */
  window?: number;
}

/** Окно вокруг одного типичного комплекса. */
function beatWindow(id: string) {
  const rec = generate(getPreset(id), { duration: 5 });
  const b = rec.beats.find((x) => x.qrsOn !== undefined && x.qrsOn > 0.6 && x.pOn !== undefined) ?? rec.beats.find((x) => x.qrsOn !== undefined && x.qrsOn > 0.6)!;
  return {
    start: (b.pOn ?? b.qrsOn! - 0.2) - 0.12,
    pq: b.pOn !== undefined ? b.qrsOn! - b.pOn : undefined,
    qrs: b.marks.qrsOff! - b.qrsOn!,
  };
}

export function CondCompare({ variants, leads, label = 'Вариант', highlight = ['QRS'], ranges = {}, measures = ['qrs'], window = 0.84 }: Props) {
  const [value, setValue] = useState(variants[0].value);
  const reduce = useReducedMotion();
  const variant = variants.find((v) => v.value === value) ?? variants[0];
  const windows = useMemo(() => Object.fromEntries(variant.items.map((it) => [it.preset, beatWindow(it.preset)])), [variant]);

  return (
    <div className={s.root}>
      {variants.length > 1 && <SegmentedControl label={label} value={value} onChange={setValue} options={variants.map((v) => ({ value: v.value, label: v.label }))} />}
      <motion.div
        key={variant.value}
        className={s.grid}
        style={{ ['--cols' as string]: variant.items.length }}
        initial={reduce ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        {variant.items.map((it) => {
          const w = windows[it.preset];
          const preset = getPreset(it.preset);
          return (
            <section key={it.preset} className={`${s.col} ${s[it.tone ?? 'neutral']}`} aria-label={typeof it.title === 'string' ? it.title : preset.title}>
              <h3 className={s.title}>{it.title}</h3>
              <div className={`${s.strips} ${leads.length > 1 ? s.two : ''}`}>
                {leads.map((lead) => (
                  <EcgStrip
                    key={lead}
                    className={s.strip}
                    preset={preset}
                    lead={lead}
                    start={w.start}
                    duration={window}
                    speed={50}
                    calibration={false}
                    highlight={highlight}
                    highlightBeat={0}
                    range={ranges[lead]}
                    labels={false}
                    hideNote
                    ariaLabel={`${preset.title}: один комплекс в отведении ${lead}, 50 мм/с.`}
                  />
                ))}
              </div>
              <p className={s.measures}>
                {measures.includes('pq') && w.pq !== undefined && (
                  <span>
                    PQ <strong className="num">{fmtSec(w.pq)}</strong>
                  </span>
                )}
                {measures.includes('qrs') && (
                  <span>
                    QRS <strong className="num">{fmtSec(w.qrs)}</strong>
                  </span>
                )}
              </p>
              {it.note && <div className={s.note}>{it.note}</div>}
            </section>
          );
        })}
      </motion.div>
      <p className={s.foot}>50 мм/с (1 мм = 0,02 с) · 10 мм/мВ · одинаковый масштаб во всех столбцах · схематичное учебное изображение</p>
    </div>
  );
}
