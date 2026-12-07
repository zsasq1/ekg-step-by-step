import { useMemo, type ReactNode } from 'react';
import { generate, getPreset, type LeadName, type Preset } from '../../ecg';
import { EcgStrip, type WaveKey } from '../ecg/EcgStrip';
import s from './MIMiniStrips.module.css';

export interface MIMiniStrip {
  title: ReactNode;
  preset: string | Preset;
  lead: LeadName;
  note?: ReactNode;
  highlight?: WaveKey[];
}

/** Начало окна так, чтобы в него попал ровно один полный P-QRS-T. */
function beatStart(p: Preset): number {
  const rec = generate(p, { duration: 4 });
  const b = rec.beats.find((x) => (x.pOn ?? x.qrsOn ?? 0) > 0.3);
  return Math.max(0, (b?.pOn ?? b?.qrsOn ?? 0.5) - 0.1);
}

/** Один полный комплекс крупно (50 мм/с). */
export function MIBeatStrip({ it }: { it: MIMiniStrip }) {
  const preset = typeof it.preset === 'string' ? getPreset(it.preset) : it.preset;
  const start = useMemo(() => beatStart(preset), [preset]);
  return (
    <EcgStrip
      preset={preset}
      lead={it.lead}
      start={start}
      duration={0.82}
      speed={50}
      calibration={false}
      hideNote
      highlight={it.highlight ?? ['ST', 'T']}
      highlightBeat={0}
      range={[-0.9, 1.6]}
      ariaLabel={`Один комплекс, отведение ${it.lead}: ${preset.title}`}
    />
  );
}

/** Галерея коротких плёнок (один комплекс, 50 мм/с) для сравнения вариантов зубца T и сегмента ST. */
export function MIMiniStrips({ items }: { items: MIMiniStrip[] }) {
  return (
    <ul className={s.grid}>
      {items.map((it, i) => (
        <li key={i} className={s.card}>
          <div className={s.title}>{it.title}</div>
          <MIBeatStrip it={it} />
          {it.note && <div className={s.note}>{it.note}</div>}
        </li>
      ))}
    </ul>
  );
}
