import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { generate, getPreset, type LeadName, type Preset } from '../../ecg';
import { CalibrationPulse, MM_PER_MV, PaperDefs, PaperGrid, tracePath } from './paper';
import s from './Ecg12Lead.module.css';

export interface LeadHighlight {
  leads: LeadName[];
  /** direct — прямые признаки (сплошная рамка), reciprocal — зеркальные (пунктир), focus — «смотрим сюда». */
  tone?: 'direct' | 'reciprocal' | 'focus';
  label?: string;
}

interface Props {
  preset: string | Preset;
  seed?: number;
  /** Ритмограмма внизу (по умолчанию II). false — без неё. */
  rhythmStrip?: LeadName | false;
  highlight?: LeadHighlight[];
  caption?: ReactNode;
  hideNote?: boolean;
  /** auto — сетка 3×4 на широком экране и список 2×6 на узком. */
  layout?: 'auto' | 'grid' | 'list';
  ariaLabel?: string;
}

const COLS: LeadName[][] = [
  ['I', 'II', 'III'],
  ['aVR', 'aVL', 'aVF'],
  ['V1', 'V2', 'V3'],
  ['V4', 'V5', 'V6'],
];
const ORDER: LeadName[] = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'];
const CELL_T = 2.5;
const SPEED = 25;
const ROW_H = 32;
const BASE = 20;
const X0 = 8;

const TONE: Record<NonNullable<LeadHighlight['tone']>, { color: string; dash?: string; legend: string }> = {
  direct: { color: 'var(--heart)', legend: 'сплошная рамка' },
  reciprocal: { color: 'var(--accent)', dash: '1.6 1.1', legend: 'пунктирная рамка' },
  focus: { color: 'var(--warning)', legend: 'жёлтая рамка' },
};

/** Стандартная 12-канальная ЭКГ (3×4 + ритмограмма) с подсветкой отведений. */
export function Ecg12Lead({ preset: p, seed, rhythmStrip = 'II', highlight = [], caption, hideNote, layout = 'auto', ariaLabel }: Props) {
  const preset = typeof p === 'string' ? getPreset(p) : p;
  const rec = useMemo(() => generate(preset, { duration: 10.5, seed }), [preset, seed]);
  const id = useId().replace(/:/g, '');
  const wrapRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(1000);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const mode = layout === 'auto' ? (w < 720 ? 'list' : 'grid') : layout;

  const toneOf = (lead: LeadName) => highlight.find((h) => h.leads.includes(lead));
  const aria = ariaLabel ?? `12-канальная ЭКГ: ${preset.title}.`;

  const legend = highlight.length > 0 && (
    <ul className={s.legend}>
      {highlight.map((h, i) => {
        const t = TONE[h.tone ?? 'direct'];
        return (
          <li key={i}>
            <svg width="22" height="12" aria-hidden="true">
              <rect x="1" y="1" width="20" height="10" rx="2" fill="none" stroke={t.color} strokeWidth="2" strokeDasharray={t.dash ? '3 2' : undefined} />
            </svg>
            <span>
              {h.label ?? (h.tone === 'reciprocal' ? 'Реципрокные изменения' : 'Изменения')}: {h.leads.join(', ')}
            </span>
          </li>
        );
      })}
    </ul>
  );

  const footer = (
    <figcaption className={s.caption}>
      {caption && <div>{caption}</div>}
      {legend}
      {!hideNote && <div className={s.note}>Схематичное учебное изображение · 25 мм/с · 10 мм/мВ</div>}
    </figcaption>
  );

  if (mode === 'list') {
    const cw = X0 + CELL_T * SPEED;
    return (
      <figure className={s.figure} ref={wrapRef} aria-label={aria}>
        <div className={s.list}>
          {ORDER.map((lead) => {
            const h = toneOf(lead);
            const t = h ? TONE[h.tone ?? 'direct'] : null;
            return (
              <div key={lead} className={s.cell} style={t ? { boxShadow: `0 0 0 2px ${t.color}` } : undefined}>
                <svg viewBox={`0 0 ${cw} ${ROW_H}`} width="100%" role="img" aria-label={`Отведение ${lead}${h ? ` — ${h.label ?? 'изменения'}` : ''}`}>
                  <PaperDefs id={`${id}${lead}`} />
                  <PaperGrid id={`${id}${lead}`} width={cw} height={ROW_H} />
                  <CalibrationPulse x={1.5} baseline={BASE} />
                  <text x={1.5} y={5} className={s.lead}>
                    {lead}
                  </text>
                  <path d={tracePath(rec, lead, 2.5, 5, SPEED, X0, BASE)} fill="none" stroke="var(--trace)" strokeWidth={1.3} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
                </svg>
              </div>
            );
          })}
        </div>
        {footer}
      </figure>
    );
  }

  const width = X0 + 4 * CELL_T * SPEED;
  const rows = 3 + (rhythmStrip ? 1 : 0);
  const height = rows * ROW_H;
  return (
    <figure className={s.figure} ref={wrapRef}>
      <div className={s.paper}>
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label={aria}>
          <PaperDefs id={id} />
          <PaperGrid id={id} width={width} height={height} />
          {[0, 1, 2].map((r) => (
            <CalibrationPulse key={r} x={1.5} baseline={r * ROW_H + BASE} />
          ))}
          {COLS.map((col, c) =>
            col.map((lead, r) => {
              const xs = X0 + c * CELL_T * SPEED;
              const base = r * ROW_H + BASE;
              const h = toneOf(lead);
              const t = h ? TONE[h.tone ?? 'direct'] : null;
              return (
                <g key={lead}>
                  {t && (
                    <rect
                      x={xs + 0.6}
                      y={r * ROW_H + 0.6}
                      width={CELL_T * SPEED - 1.2}
                      height={ROW_H - 1.2}
                      rx={2}
                      fill="none"
                      stroke={t.color}
                      strokeWidth={2}
                      vectorEffect="non-scaling-stroke"
                      strokeDasharray={t.dash ? '6 4' : undefined}
                    />
                  )}
                  <path d={tracePath(rec, lead, c * CELL_T, (c + 1) * CELL_T, SPEED, xs, base)} fill="none" stroke="var(--trace)" strokeWidth={1.3} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
                  <text x={xs + 1.6} y={r * ROW_H + 5} className={s.lead}>
                    {lead}
                  </text>
                  {c > 0 && <line x1={xs} x2={xs} y1={base - 3} y2={base + 3} stroke="var(--trace)" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
                </g>
              );
            }),
          )}
          {rhythmStrip && (
            <g>
              <CalibrationPulse x={1.5} baseline={3 * ROW_H + BASE} />
              <path d={tracePath(rec, rhythmStrip, 0, 10, SPEED, X0, 3 * ROW_H + BASE)} fill="none" stroke="var(--trace)" strokeWidth={1.3} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
              <text x={X0 + 1.6} y={3 * ROW_H + 5} className={s.lead}>
                {rhythmStrip}
              </text>
            </g>
          )}
        </svg>
      </div>
      {footer}
    </figure>
  );
}

export { MM_PER_MV };
