/**
 * Сравнение 2–3 ритмов друг под другом на одной временной шкале.
 * Наборы переключаются SegmentedControl'ом; общий масштаб по вертикали; по желанию — разметка R-R с числами;
 * под плёнками — таблица отличий «признак × ритм».
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { generate, getPreset, isRegular, type LeadName, type Preset } from '../../ecg';
import { fmtNum } from '../../ecg/measure';
import { LIMITS } from '../../content/norms';
import { EcgStrip, type StripGeometry } from '../ecg/EcgStrip';
import { autoRange } from '../ecg/paper';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Toggle } from '../ui/Toggle';
import { RhythmTable, type RhythmTableRow } from './RhythmTable';
import s from './RhythmCompare.module.css';

export interface RhythmRow {
  /** id пресета или сам пресет. */
  preset: string | Preset;
  /** Короткое название ритма (над плёнкой и в заголовке столбца таблицы). */
  name: string;
  /** Пояснение мелким шрифтом. */
  note?: ReactNode;
  /** Отведение (если у набора нет общего переключателя отведений). */
  lead?: LeadName;
  /** Подписи событий на плёнке (по умолчанию — да). */
  labels?: boolean;
  seed?: number;
  /** Своё начало окна (с), если нужно поймать событие. */
  start?: number;
}

export interface RhythmSet {
  id: string;
  /** Подпись в переключателе. */
  label: string;
  /** Заголовок сравнения (для скринридера и над таблицей). */
  title?: string;
  rows: RhythmRow[];
  /** Таблица отличий: значения по порядку строк-плёнок. */
  features?: RhythmTableRow[];
  /** Вывод в одну строку. */
  takeaway?: ReactNode;
  /** Общий переключатель отведения для всех плёнок набора. */
  leads?: LeadName[];
}

interface Props {
  sets: RhythmSet[];
  /** Длина окна, с (одинаковая для всех плёнок). */
  duration?: number;
  start?: number;
  initial?: string;
  /** Подпись переключателя наборов. */
  label?: string;
  /** Показать разметку R-R сразу. */
  defaultShowRR?: boolean;
}

const SPEED = 25;
const X0 = 8; // зона калибровки слева в EcgStrip, мм
const RR_ROOM = 0.6; // запас снизу под разметку R-R, мВ

interface RowInfo {
  preset: Preset;
  lead: LeadName;
  start: number;
  rr: number[];
}

export function RhythmCompare({ sets, duration = 5, start = 0.5, initial, label = 'Что сравнить', defaultShowRR = false }: Props) {
  const [id, setId] = useState(initial ?? sets[0].id);
  const set = sets.find((x) => x.id === id) ?? sets[0];
  const [leadSel, setLeadSel] = useState<LeadName | null>(null);
  const lead = set.leads?.length ? (leadSel && set.leads.includes(leadSel) ? leadSel : set.leads[0]) : null;
  const [showRR, setShowRR] = useState(defaultShowRR);

  // Плёнки набора, R-R в окне и общий вертикальный масштаб
  const { rows, range } = useMemo(() => {
    let lo = -0.5;
    let hi = 1;
    const rows: RowInfo[] = set.rows.map((r) => {
      const preset = typeof r.preset === 'string' ? getPreset(r.preset) : r.preset;
      const ld = lead ?? r.lead ?? preset.keyLeads[0] ?? 'II';
      const st = r.start ?? start;
      const rec = generate(preset, { duration: st + duration + 1, seed: r.seed });
      const [a, b] = autoRange(rec, ld, st, st + duration, [-0.5, 0.9]);
      lo = Math.min(lo, a);
      hi = Math.max(hi, b);
      const peaks = rec.beats
        .filter((bt) => bt.qrsOn !== undefined && bt.marks.rPeak !== undefined)
        .map((bt) => bt.marks.rPeak!)
        .filter((t) => t >= st && t <= st + duration)
        .sort((x, y) => x - y);
      const rr = peaks.slice(1).map((t, i) => t - peaks[i]);
      return { preset, lead: ld, start: st, rr };
    });
    return { rows, range: [lo, hi] as [number, number] };
  }, [set, lead, start, duration]);

  const stripRange: [number, number] = showRR ? [range[0] - RR_ROOM, range[1]] : range;

  // Общая прокрутка всех плёнок на узком экране (чтобы шкала времени не «разъезжалась»)
  const width = X0 + duration * SPEED;
  const scrollRef = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setOverflow(el.scrollWidth > el.clientWidth + 1));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ticks = Array.from({ length: Math.floor(duration) + 1 }, (_, i) => i);

  const rrOverlay = (g: StripGeometry) => {
    const peaks = g.rec.beats
      .filter((b) => b.qrsOn !== undefined && b.marks.rPeak !== undefined)
      .map((b) => b.marks.rPeak!)
      .filter((t) => t >= g.t0 && t <= g.t1)
      .sort((a, b) => a - b);
    const yy = g.y(stripRange[0]) - g.px(9);
    return (
      <g aria-hidden="true" stroke="var(--wave-rr)" fill="var(--wave-rr)">
        {peaks.slice(0, -1).map((t, i) => {
          const x1 = g.x(t);
          const x2 = g.x(peaks[i + 1]);
          return (
            <g key={i}>
              <line x1={x1} x2={x2} y1={yy} y2={yy} strokeWidth={1.4} vectorEffect="non-scaling-stroke" />
              <line x1={x1} x2={x1} y1={yy - g.px(4)} y2={yy + g.px(4)} strokeWidth={1.4} vectorEffect="non-scaling-stroke" />
              <line x1={x2} x2={x2} y1={yy - g.px(4)} y2={yy + g.px(4)} strokeWidth={1.4} vectorEffect="non-scaling-stroke" />
              <text x={(x1 + x2) / 2} y={yy - g.px(5)} fontSize={g.px(11)} fontWeight={700} textAnchor="middle" stroke="none" className="num">
                {fmtNum(peaks[i + 1] - t, 2)}
              </text>
            </g>
          );
        })}
      </g>
    );
  };

  const rrSummary = (rr: number[]) => {
    if (rr.length < 2) return rr.length ? `R-R ${fmtNum(rr[0], 2)} с` : 'комплексов QRS нет — R-R не измерить';
    const mn = Math.min(...rr);
    const mx = Math.max(...rr);
    const diff = mx - mn;
    const reg = isRegular(rr, LIMITS.rrTolerance);
    const span = diff < 0.005 ? `R-R ${fmtNum(mn, 2)} с` : `R-R ${fmtNum(mn, 2)}–${fmtNum(mx, 2)} с`;
    return `${span}, разница ${fmtNum(diff, 2)} с → ${reg ? 'ритм правильный' : 'ритм неправильный'}`;
  };

  return (
    <div className={s.root}>
      <div className={s.controls}>
        {sets.length > 1 && (
          <div className={s.seg}>
            <SegmentedControl label={label} value={set.id} onChange={(v) => setId(v)} options={sets.map((x) => ({ value: x.id, label: x.label }))} />
          </div>
        )}
        <div className={s.controlsRow}>
          {set.leads && set.leads.length > 1 && (
            <div className={s.seg}>
              <SegmentedControl
                size="sm"
                label="Отведение"
                value={lead!}
                onChange={(v) => setLeadSel(v)}
                options={set.leads.map((l) => ({ value: l, label: l }))}
              />
            </div>
          )}
          <Toggle checked={showRR} onChange={setShowRR} label="Разметка R-R" />
        </div>
      </div>

      <p className="visually-hidden" aria-live="polite">
        {`Сравнение: ${set.title ?? set.label}.${showRR ? ' ' + set.rows.map((r, i) => `${r.name}: ${rrSummary(rows[i]?.rr ?? [])}`).join('. ') : ''}`}
      </p>

      <div
        ref={scrollRef}
        className={s.scroller}
        tabIndex={overflow ? 0 : undefined}
        role={overflow ? 'region' : undefined}
        aria-label={overflow ? 'Плёнки для сравнения — прокрутите по горизонтали' : undefined}
      >
        <div className={s.track} style={{ minWidth: `${Math.round(width * 2.8)}px` }}>
          <div className={s.ruler} aria-hidden="true">
            {ticks.map((t) => (
              <span key={t} className={s.tick} style={{ left: `${((X0 + t * SPEED) / width) * 100}%` }}>
                <span className="num">{t}</span>
                {t === 0 ? ' с' : ''}
              </span>
            ))}
          </div>
          {set.rows.map((r, i) => {
            const info = rows[i];
            if (!info) return null;
            return (
              <div key={`${set.id}-${i}`} className={s.row}>
                <div className={s.rowHead}>
                  <span className={s.letter} aria-hidden="true">
                    {String.fromCharCode(1040 + i)}
                  </span>
                  <span className={s.rowName}>{r.name}</span>
                  {r.note && <span className={s.rowNote}>{r.note}</span>}
                </div>
                <EcgStrip
                  className={s.strip}
                  preset={info.preset}
                  lead={info.lead}
                  start={info.start}
                  duration={duration}
                  seed={r.seed}
                  range={stripRange}
                  labels={r.labels ?? true}
                  hideNote
                  overlay={showRR ? rrOverlay : undefined}
                  ariaLabel={`${r.name}: отведение ${info.lead}, ${duration} с, 25 мм/с.`}
                />
                {showRR && <div className={`${s.rrLine} num`}>{rrSummary(info.rr)}</div>}
              </div>
            );
          })}
        </div>
      </div>
      <div className={s.note}>Схематичное учебное изображение · 25 мм/с · 10 мм/мВ · общая шкала времени и амплитуды</div>

      {(set.features?.length || set.takeaway) && (
        <div className={s.diff}>
          {set.features && set.features.length > 0 && (
            <RhythmTable caption={set.title ?? 'Чем отличаются'} columns={set.rows.map((r) => r.name)} rows={set.features} />
          )}
          {set.takeaway && <p className={s.takeaway}>{set.takeaway}</p>}
        </div>
      )}
    </div>
  );
}
