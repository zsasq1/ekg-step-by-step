import { MagnifyingGlassPlus } from '@phosphor-icons/react';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { generate, getPreset, type LeadName, type Preset } from '../../ecg';
import { LeadViewer, type LeadOrigin } from './LeadViewer';
import { CalibrationPulse, MM_PER_MV, PaperDefs, PaperGrid, tracePath } from './paper';
import s from './Ecg12Lead.module.css';

export interface LeadHighlight {
  leads: LeadName[];
  /** direct — прямые признаки (сплошная рамка), reciprocal — зеркальные (пунктир), focus — «смотрим сюда». */
  tone?: 'direct' | 'reciprocal' | 'focus';
  label?: string;
  /** Короткие метки прямо в ячейках отведений: номер пункта разбора + текст («1 · ST ↑ 3 мм»). */
  tags?: Partial<Record<LeadName, LeadTag>>;
}
export interface LeadTag {
  n?: number;
  text: string;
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
  /** Клик по отведению открывает его на весь экран с калипером и формулами (по умолчанию да). */
  zoomable?: boolean;
  /** Показывать название ЭКГ в крупном просмотре (в тренажёре — только после разбора). */
  revealTitle?: boolean;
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
export function Ecg12Lead({ preset: p, seed, rhythmStrip = 'II', highlight = [], caption, hideNote, layout = 'auto', ariaLabel, zoomable = true, revealTitle = true }: Props) {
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

  const [zoom, setZoom] = useState<LeadName | null>(null);
  /** Ячейка, по которой нажали (у II их две: в сетке и ритмограмма) — из неё «вырастает» крупный просмотр. */
  const zoomSrc = useRef<{ lead: LeadName; key: string } | null>(null);
  const open = (lead: LeadName, key: string = lead) => {
    zoomSrc.current = { lead, key };
    setZoom(lead);
  };
  /** Прямоугольник ячейки на экране и какой участок записи в ней показан. */
  const originOf = (lead: LeadName): LeadOrigin | null => {
    const key = zoomSrc.current?.lead === lead ? zoomSrc.current.key : lead;
    const el = wrapRef.current?.querySelector<Element>(`[data-zoom-lead="${key}"]`);
    if (!el) return null;
    const r = (el.querySelector('svg') ?? el).getBoundingClientRect();
    if (key === 'rhythm') return { rect: r, start: 0, seconds: 10 };
    if (el.tagName.toLowerCase() === 'button') {
      // ячейка списка: слева калибровочный импульс (X0 мм), дальше 2,5–5 с записи
      const cw = X0 + CELL_T * SPEED;
      return { rect: { left: r.left + (r.width * X0) / cw, top: r.top, width: (r.width * CELL_T * SPEED) / cw, height: r.height }, start: CELL_T, seconds: CELL_T };
    }
    const c = COLS.findIndex((col) => col.includes(lead));
    return { rect: r, start: Math.max(0, c) * CELL_T, seconds: CELL_T };
  };
  const viewer = zoom && <LeadViewer preset={preset} seed={seed} lead={zoom} subtitle={revealTitle ? preset.title : undefined} origin={originOf} onClose={() => setZoom(null)} />;
  const zoomLabel = (lead: LeadName) => `Открыть отведение ${lead} крупно: измерение и формулы`;
  const onZoomKey = (lead: LeadName, key?: string) => (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    open(lead, key);
  };
  /** Прозрачная кнопка поверх ячейки отведения + значок лупы при наведении/фокусе. */
  const hit = (lead: LeadName, x: number, y: number, w: number, h: number, key: string = lead) =>
    zoomable && (
      <g>
        <rect
          className={s.hit}
          x={x}
          y={y}
          width={w}
          height={h}
          role="button"
          tabIndex={0}
          aria-label={zoomLabel(lead)}
          data-zoom-lead={key}
          onClick={() => open(lead, key)}
          onKeyDown={onZoomKey(lead, key)}
        />
        <g className={s.zoomIcon} aria-hidden="true">
          <circle cx={x + w - 4.2} cy={y + 4.2} r={3.2} />
          <MagnifyingGlassPlus x={x + w - 6.4} y={y + 2} width={4.4} height={4.4} />
        </g>
      </g>
    );

  const toneOf = (lead: LeadName) => highlight.find((h) => h.leads.includes(lead));

  /** мм viewBox на 1 CSS-пиксель — метки держат постоянный экранный размер (≈11 px текст). */
  const listW = X0 + CELL_T * SPEED;
  const u = mode === 'list' ? listW / Math.max(120, (w - 8) / 2) : (X0 + 4 * CELL_T * SPEED) / Math.max(300, w);
  /**
   * Метка в ячейке: сверху, если там нет кривой, иначе снизу (или где свободнее).
   * labelX — где начинается название отведения, xs — левый край участка записи, t0 — время этого края,
   * top — верх ячейки, base — изолиния, xMax — правый предел (левее значка лупы).
   */
  const tagFor = (lead: LeadName, labelX: number, xs: number, t0: number, top: number, base: number, xMax: number) => {
    let tag: LeadTag | undefined;
    let tone: NonNullable<LeadHighlight['tone']> = 'direct';
    for (const h of highlight) {
      if (h.tags?.[lead]) {
        tag = h.tags[lead];
        tone = h.tone ?? 'direct';
        break;
      }
    }
    if (!tag) return null;
    const H = 17 * u;
    const fs = 11 * u;
    const hasN = tag.n !== undefined;
    const px0 = labelX + lead.length * 2.35 + 1.6;
    const pw = Math.min(xMax - px0, (hasN ? H + 3 * u : 7 * u) + tag.text.length * fs * 0.6 + 7 * u);
    // Где проходит кривая под меткой
    let hi = -Infinity;
    let lo = Infinity;
    for (let t = t0 + (px0 - xs) / SPEED; t <= t0 + (px0 + pw - xs) / SPEED; t += 0.008) {
      const v = rec.sample(lead, t);
      if (v > hi) hi = v;
      if (v < lo) lo = v;
    }
    const yTop = top + 1.3;
    const yBot = top + ROW_H - 1.3 - H;
    const roomTop = base - hi * MM_PER_MV - (yTop + H);
    const roomBot = yBot - (base - lo * MM_PER_MV);
    const y = roomTop >= 0.6 || roomTop >= roomBot ? yTop : yBot;
    const cy = y + H / 2;
    return (
      <g className={s.tag} data-explain-n={tag.n} aria-hidden="true">
        <rect x={px0} y={y} width={pw} height={H} rx={H / 2} className={s.tagBox} stroke={TONE[tone].color} strokeWidth={1.25} vectorEffect="non-scaling-stroke" />
        {hasN && (
          <>
            <circle cx={px0 + H / 2} cy={cy} r={H / 2 - 2 * u} className={s.tagNum} />
            <text x={px0 + H / 2} y={cy + fs * 0.34} fontSize={fs * 0.95} textAnchor="middle" className={s.tagNumText}>
              {tag.n}
            </text>
          </>
        )}
        <text x={px0 + (hasN ? H + 3 * u : 7 * u)} y={cy + fs * 0.35} fontSize={fs} className={s.tagText}>
          {tag.text}
        </text>
      </g>
    );
  };
  const tagLabel = (lead: LeadName) => {
    for (const h of highlight) if (h.tags?.[lead]) return h.tags[lead]!.text;
    return undefined;
  };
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
      {zoomable && (
        <div className={s.zoomHint}>
          <MagnifyingGlassPlus size={16} />
          Нажмите на отведение — оно откроется крупно, с калипером и формулами
        </div>
      )}
      {!hideNote && <div className={s.note}>Схематичное учебное изображение · 25 мм/с · 10 мм/мВ</div>}
    </figcaption>
  );

  if (mode === 'list') {
    const cw = listW;
    return (
      <figure className={s.figure} ref={wrapRef} aria-label={aria}>
        <div className={s.list}>
          {ORDER.map((lead) => {
            const h = toneOf(lead);
            const t = h ? TONE[h.tone ?? 'direct'] : null;
            return (
              <Cell
                key={lead}
                zoomable={zoomable}
                className={s.cell}
                style={t ? { boxShadow: `0 0 0 2px ${t.color}` } : undefined}
                label={zoomLabel(lead)}
                lead={lead}
                onOpen={() => open(lead)}
              >
                <svg viewBox={`0 0 ${cw} ${ROW_H}`} width="100%" role="img" aria-label={`Отведение ${lead}${h ? ` — ${tagLabel(lead) ?? h.label ?? 'изменения'}` : ''}`}>
                  <PaperDefs id={`${id}${lead}`} />
                  <PaperGrid id={`${id}${lead}`} width={cw} height={ROW_H} />
                  <CalibrationPulse x={1.5} baseline={BASE} />
                  <text x={1.5} y={5} className={s.lead}>
                    {lead}
                  </text>
                  <path d={tracePath(rec, lead, 2.5, 5, SPEED, X0, BASE)} fill="none" stroke="var(--trace)" strokeWidth={1.3} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
                  {tagFor(lead, 1.5, X0, CELL_T, 0, BASE, cw - (zoomable ? 8 : 1))}
                  {zoomable && (
                    <g className={s.zoomIconStatic} aria-hidden="true">
                      <circle cx={cw - 4.2} cy={4.2} r={3.2} />
                      <MagnifyingGlassPlus x={cw - 6.4} y={2} width={4.4} height={4.4} />
                    </g>
                  )}
                </svg>
              </Cell>
            );
          })}
        </div>
        {footer}
        {viewer}
      </figure>
    );
  }

  const width = X0 + 4 * CELL_T * SPEED;
  const rows = 3 + (rhythmStrip ? 1 : 0);
  const height = rows * ROW_H;
  return (
    <figure className={s.figure} ref={wrapRef}>
      <div className={s.paper}>
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" role={zoomable ? 'group' : 'img'} aria-label={aria}>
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
                  {tagFor(lead, xs + 1.6, xs, c * CELL_T, r * ROW_H, base, xs + CELL_T * SPEED - 8)}
                  {hit(lead, xs, r * ROW_H, CELL_T * SPEED, ROW_H)}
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
              {hit(rhythmStrip, X0, 3 * ROW_H, 4 * CELL_T * SPEED, ROW_H, 'rhythm')}
            </g>
          )}
        </svg>
      </div>
      {footer}
      {viewer}
    </figure>
  );
}

export { MM_PER_MV };

/** Ячейка списка: кнопка, если отведение можно открыть крупно. */
function Cell({
  zoomable,
  className,
  style,
  label,
  lead,
  onOpen,
  children,
}: {
  zoomable: boolean;
  className: string;
  style?: React.CSSProperties;
  label: string;
  lead: LeadName;
  onOpen: () => void;
  children: ReactNode;
}) {
  if (!zoomable)
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  return (
    <button type="button" className={`${className} ${s.cellBtn}`} style={style} aria-label={label} data-zoom-lead={lead} onClick={onOpen}>
      {children}
    </button>
  );
}
