/**
 * Виджет «ЭКГ-плёнка»: плёнка нормы с переключателем скорости 25/50 мм/с и выбором клетки.
 * Наведите/нажмите на клетку (или стрелками с клавиатуры) — увидите её «цену» в секундах и милливольтах.
 * SpeedCompare — один и тот же комплекс при 25 и 50 мм/с в одном масштабе.
 */
import { ArrowsHorizontal, ArrowsVertical, Timer } from '@phosphor-icons/react';
import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { generate, getPreset } from '../../ecg';
import { fmtNum, fmtSec, type PaperSpeed } from '../../ecg/measure';
import { EcgStrip, type StripGeometry } from '../ecg/EcgStrip';
import { SegmentedControl } from '../ui/SegmentedControl';
import sh from './BasicsShared.module.css';
import s from './PaperExplorer.module.css';

type CellSize = 1 | 5;

/** Длина «листа» плёнки в миллиметрах (без зоны калибровки) — одинакова при обеих скоростях. */
const PAPER_MM = 80;
const START = 0.45;
/** Ширина зоны калибровки слева в EcgStrip (мм). */
const X0 = 8;

const fmt = (x: number, d = 2) => fmtNum(x, d);

export function PaperExplorer() {
  const [speed, setSpeed] = useState<PaperSpeed>(25);
  const [size, setSize] = useState<CellSize>(1);
  /** Левый верхний угол выбранной клетки (мм, кратно 1). */
  const [cell, setCell] = useState({ x: 22, y: 6 });
  const geo = useRef<StripGeometry | null>(null);
  const hintId = useId();

  const duration = PAPER_MM / speed;
  const secPerCell = size / speed;
  const mvPerCell = size / 10;

  const snap = (v: number) => Math.floor(v / size) * size;
  const cx = snap(cell.x);
  const cy = snap(cell.y);

  const setFromPointer = (clientX: number, clientY: number) => {
    const g = geo.current;
    if (!g) return;
    const p = g.toMm(clientX, clientY);
    if (p.x < 0 || p.y < 0 || p.x > g.width || p.y > g.height) return;
    setCell({ x: Math.floor(p.x), y: Math.floor(p.y) });
  };

  const onKey = (e: KeyboardEvent) => {
    const g = geo.current;
    if (!g) return;
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const maxX = Math.floor(g.width / size) * size - size;
    const maxY = Math.floor(g.height / size) * size - size;
    setCell({
      x: Math.min(maxX, Math.max(0, cx + d[0] * size)),
      y: Math.min(maxY, Math.max(0, cy + d[1] * size)),
    });
  };

  // Что охватывает клетка во времени (для подписи); X0 — зона калибровки EcgStrip (8 мм)
  const inCalib = cx + size <= X0;
  const tA = Math.max(0, (cx - X0) / speed);
  const tB = Math.max(0, (cx + size - X0) / speed);

  const bigPerSec = speed / 5;
  const live = `${size === 1 ? 'Маленькая' : 'Большая'} клетка при ${speed} мм/с: по горизонтали ${fmtSec(secPerCell)}, по вертикали ${fmt(mvPerCell, 1)} мВ.`;

  return (
    <div className={s.root}>
      <div className={s.controls}>
        <div className={s.control}>
          <span className={sh.chipGroupLabel} id={`${hintId}-sp`}>
            Скорость записи
          </span>
          <SegmentedControl
            label="Скорость записи"
            value={speed}
            onChange={setSpeed}
            options={[
              { value: 25, label: '25 мм/с' },
              { value: 50, label: '50 мм/с' },
            ]}
          />
        </div>
        <div className={s.control}>
          <span className={sh.chipGroupLabel}>Клетка</span>
          <SegmentedControl
            label="Размер клетки"
            value={size}
            onChange={setSize}
            options={[
              { value: 1, label: 'маленькая 1 мм' },
              { value: 5, label: 'большая 5 мм' },
            ]}
          />
        </div>
      </div>

      <div
        className={`${sh.stripTight} ${s.stripBox}`}
        tabIndex={0}
        role="group"
        aria-label="Плёнка ЭКГ. Выберите клетку стрелками на клавиатуре."
        aria-describedby={`${hintId}-out`}
        onKeyDown={onKey}
      >
        <EcgStrip
          preset="normal"
          lead="II"
          speed={speed}
          start={START}
          duration={duration}
          range={[-1.3, 1.5]}
          hideNote
          labels={false}
          ariaLabel={`Нормальная ЭКГ, отведение II, скорость ${speed} мм/с: на ${PAPER_MM} мм плёнки помещается ${fmtNum(duration, 1)} с записи.`}
          overlay={(g) => {
            geo.current = g;
            const xa = Math.ceil((g.x0 + 0.01) / 5) * 5;
            // На узком экране мм мельче, а подпись — в px: держим скобку так, чтобы текст не обрезался снизу
            const yb = Math.min(g.y(-0.72), g.height - g.px(24));
            // Подпись «1 секунда» центрируем по скобке, но не даём ей уйти за край плёнки
            const secLabel = `1 секунда = ${speed} мм = ${bigPerSec} больших клеток`;
            const secHalf = g.px(secLabel.length * 7.4) / 2;
            const secX = Math.min(g.width - secHalf - g.px(4), Math.max(secHalf + g.px(4), xa + speed / 2));
            const lblW = g.px(size === 1 ? 118 : 124);
            const lblH = g.px(22);
            const above = cy - lblH - g.px(6) > 0;
            const lx = Math.min(g.width - lblW / 2 - g.px(2), Math.max(lblW / 2 + g.px(2), cx + size / 2));
            const ly = above ? cy - g.px(6) - lblH : cy + size + g.px(6);
            return (
              <g>
                {/* Калибровочный импульс: 10 мм = 1 мВ */}
                <g className={s.calib}>
                  <line x1={6.9} x2={6.9} y1={g.baseline} y2={g.baseline - 10} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
                  <line x1={6.3} x2={7.5} y1={g.baseline - 10} y2={g.baseline - 10} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
                  <line x1={6.3} x2={7.5} y1={g.baseline} y2={g.baseline} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
                </g>
                <text x={4} y={g.baseline + g.px(14)} fontSize={g.px(11)} textAnchor="middle" className={s.calibText}>
                  1 мВ
                </text>

                {/* 1 секунда */}
                <g className={s.second}>
                  <line x1={xa} x2={xa + speed} y1={yb} y2={yb} strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
                  {Array.from({ length: bigPerSec + 1 }, (_, i) => (
                    <line key={i} x1={xa + i * 5} x2={xa + i * 5} y1={yb - g.px(i === 0 || i === bigPerSec ? 6 : 3.5)} y2={yb + g.px(i === 0 || i === bigPerSec ? 6 : 3.5)} strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
                  ))}
                  <text x={secX} y={yb + g.px(17)} fontSize={g.px(12)} textAnchor="middle" className={s.secondText}>
                    {secLabel}
                  </text>
                </g>

                {/* Выбранная клетка */}
                <rect x={cx} y={cy} width={size} height={size} className={s.cell} strokeWidth={2} vectorEffect="non-scaling-stroke" />
                <g className={s.tag}>
                  <rect x={lx - lblW / 2} y={ly} width={lblW} height={lblH} rx={lblH / 2} />
                  <text x={lx} y={ly + lblH / 2 + g.px(4)} fontSize={g.px(12)} textAnchor="middle">
                    {fmtSec(secPerCell)} × {fmt(mvPerCell, 1)} мВ
                  </text>
                </g>

                {/* Ловушка указателя */}
                <rect
                  x={0}
                  y={0}
                  width={g.width}
                  height={g.height}
                  fill="transparent"
                  className={s.catcher}
                  onPointerMove={(e) => e.pointerType === 'mouse' && setFromPointer(e.clientX, e.clientY)}
                  onPointerDown={(e) => setFromPointer(e.clientX, e.clientY)}
                />
              </g>
            );
          }}
        />
      </div>
      <p className={s.kbdHint}>
        Наведите курсор или нажмите на любую клетку. С клавиатуры: фокус на плёнку и стрелки <kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd>.
      </p>

      <div className={s.readout}>
        <CellZoom size={size} speed={speed} />
        <div className={s.stats}>
          <div className={s.statsHead} id={`${hintId}-out`} aria-live="polite">
            <span className="visually-hidden">{live}</span>
            <span aria-hidden="true">
              {size === 1 ? 'Маленькая клетка · 1 × 1 мм' : 'Большая клетка · 5 × 5 мм'} <span className={s.at}>при {speed} мм/с</span>
            </span>
          </div>
          <div className={s.statGrid}>
            <div className={s.stat}>
              <ArrowsHorizontal size={18} weight="bold" aria-hidden="true" className={s.statIcon} />
              <span className={s.statLabel}>по горизонтали — время</span>
              <span className={`${s.statValue} num`}>{fmtSec(secPerCell)}</span>
            </div>
            <div className={s.stat}>
              <ArrowsVertical size={18} weight="bold" aria-hidden="true" className={s.statIcon} />
              <span className={s.statLabel}>по вертикали — амплитуда</span>
              <span className={`${s.statValue} num`}>{fmt(mvPerCell, 1)} мВ</span>
            </div>
            <div className={s.stat}>
              <Timer size={18} weight="bold" aria-hidden="true" className={s.statIcon} />
              <span className={s.statLabel}>1 секунда = {bigPerSec} больших клеток</span>
              <span className={`${s.statValue} num`}>{speed} мм</span>
            </div>
          </div>
          <p className={s.where}>
            {inCalib ? (
              <>Это зона калибровочного импульса: его высота 10 мм = 1 мВ — одинакова при любой скорости.</>
            ) : (
              <>
                Выбранная клетка охватывает отрезок записи <span className="num">{fmt(tA)}–{fmt(tB)} с</span> от начала плёнки.
                {speed === 50 ? ' При 50 мм/с тот же отрезок времени занимает вдвое больше бумаги.' : ''}
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

/** «Лупа»: одна большая клетка (5 × 5 маленьких) с подписанной ценой деления. */
function CellZoom({ size, speed }: { size: CellSize; speed: PaperSpeed }) {
  const u = 22; // пикселей на 1 мм в лупе
  const ox = 46;
  const oy = 10;
  const big = 5 * u;
  const hiSmall = size === 1;
  return (
    <svg
      viewBox={`0 0 ${ox + big + 12} ${oy + big + 46}`}
      className={s.zoom}
      role="img"
      aria-label={`Увеличенная большая клетка: 5 на 5 маленьких. Маленькая клетка — ${fmtSec(1 / speed)} и 0,1 мВ, большая — ${fmtSec(5 / speed)} и 0,5 мВ.`}
    >
      <rect x={ox} y={oy} width={big} height={big} className={s.zoomBg} />
      {Array.from({ length: 4 }, (_, i) => (
        <g key={i}>
          <line x1={ox + (i + 1) * u} x2={ox + (i + 1) * u} y1={oy} y2={oy + big} className={s.zoomMinor} />
          <line x1={ox} x2={ox + big} y1={oy + (i + 1) * u} y2={oy + (i + 1) * u} className={s.zoomMinor} />
        </g>
      ))}
      {hiSmall ? <rect x={ox} y={oy + 4 * u} width={u} height={u} className={s.zoomHi} /> : <rect x={ox} y={oy} width={big} height={big} className={s.zoomHi} />}
      <rect x={ox} y={oy} width={big} height={big} className={s.zoomMajor} />
      {/* горизонталь */}
      <g className={s.dim}>
        <line x1={ox} x2={ox + (hiSmall ? u : big)} y1={oy + big + 12} y2={oy + big + 12} />
        <line x1={ox} x2={ox} y1={oy + big + 7} y2={oy + big + 17} />
        <line x1={ox + (hiSmall ? u : big)} x2={ox + (hiSmall ? u : big)} y1={oy + big + 7} y2={oy + big + 17} />
      </g>
      <text x={ox + (hiSmall ? 0 : big / 2)} y={oy + big + 34} textAnchor={hiSmall ? 'start' : 'middle'} className={s.dimText}>
        {fmtSec(size / speed)}
      </text>
      {/* вертикаль */}
      <g className={s.dim}>
        <line x1={ox - 10} x2={ox - 10} y1={oy + big} y2={oy + big - (hiSmall ? u : big)} />
        <line x1={ox - 15} x2={ox - 5} y1={oy + big} y2={oy + big} />
        <line x1={ox - 15} x2={ox - 5} y1={oy + big - (hiSmall ? u : big)} y2={oy + big - (hiSmall ? u : big)} />
      </g>
      <text x={ox - 16} y={oy + big - (hiSmall ? u / 2 : big / 2) + 4} textAnchor="end" className={s.dimText}>
        {fmtNum(size / 10, 1)}
      </text>
      <text x={ox - 16} y={oy + big - (hiSmall ? u / 2 : big / 2) + 18} textAnchor="end" className={s.dimUnit}>
        мВ
      </text>
    </svg>
  );
}

/** Один и тот же комплекс при 25 и 50 мм/с — в одинаковом масштабе (мм → пиксели). */
export function SpeedCompare() {
  const preset = getPreset('normal');
  const { start, pq, qrs } = useMemo(() => {
    const rec = generate(preset, { duration: 4 });
    const b = rec.beats.find((x) => (x.pOn ?? 0) > 0.3)!;
    return { start: b.pOn! - 0.08, pq: b.marks.qrsOn! - b.marks.pOn!, qrs: b.marks.qrsOff! - b.marks.qrsOn! };
  }, [preset]);
  const dur = 0.68;
  const w25 = X0 + dur * 25;
  const w50 = X0 + dur * 50;
  const rows: Array<{ speed: PaperSpeed; grow: number }> = [
    { speed: 25, grow: w25 },
    { speed: 50, grow: w50 },
  ];
  return (
    <div className={s.compare}>
      <div className={s.compareRows}>
      {rows.map((r) => (
        <div key={r.speed} className={s.compareRow} style={{ flexGrow: r.grow }}>
          <div className={s.compareLabel}>
            <span className="num">{r.speed} мм/с</span>
            <span className={s.compareSub}>
              PQ = {fmtNum(pq * r.speed, 0)} мм · QRS = {fmtNum(qrs * r.speed, 0)} мм
            </span>
          </div>
          <div className={sh.stripTight}>
            <EcgStrip
              preset={preset}
              lead="II"
              speed={r.speed}
              start={start}
              duration={dur}
              range={[-0.5, 1.5]}
              highlight={['QRS', 'PQ']}
              highlightBeat={0}
              hideNote
              ariaLabel={`Один комплекс PQRST при скорости ${r.speed} мм/с: интервал PQ занимает ${fmtNum(pq * r.speed, 0)} мм, QRS — ${fmtNum(qrs * r.speed, 0)} мм.`}
            />
          </div>
        </div>
      ))}
      </div>
      <p className={s.compareCaption}>
        Длительность событий не меняется: PQ = {fmtSec(pq)}, QRS = {fmtSec(qrs)}. При 50 мм/с они занимают вдвое больше бумаги, а высота зубцов
        (и калибровочный импульс 10 мм) остаётся прежней.
      </p>
    </div>
  );
}
