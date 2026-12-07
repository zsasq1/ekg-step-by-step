/**
 * Интерактив урока «АВ-блокады»: плёнка II отведения + лестничная диаграмма проведения
 * (Предсердия → АВ-соединение → Желудочки), синхронизированная с комплексами записи.
 * Над каждым проведённым комплексом — значение PQ, чтобы было видно удлинение при Мобитц I.
 */
import { motion, useReducedMotion } from 'motion/react';
import { useMemo, useState, type ReactNode } from 'react';
import { EcgStrip, type StripGeometry } from '../ecg/EcgStrip';
import { generate, getPreset, type TimedBeat } from '../../ecg';
import { fmtNum } from '../../ecg/measure';
import { SegmentedControl } from '../ui/SegmentedControl';
import s from './CondAVLadder.module.css';

type Mode = 'av1' | 'av2-mobitz1' | 'av2-mobitz2' | 'av3';

const MODES: Record<Mode, { label: string; title: string; rule: ReactNode; tell: ReactNode }> = {
  av1: {
    label: 'I ст.',
    title: 'АВ-блокада I степени',
    rule: 'Каждый P проводится, но с задержкой: PQ постоянно больше 0,20 с, выпадений QRS нет.',
    tell: 'Все наклонные линии в ряду «АВ» одинаково пологие — задержка одинаковая в каждом цикле.',
  },
  'av2-mobitz1': {
    label: 'Мобитц I',
    title: 'АВ-блокада II степени, тип Мобитц I',
    rule: 'PQ от цикла к циклу удлиняется, пока очередной P не будет заблокирован, — период Самойлова–Венкебаха.',
    tell: 'Линии в ряду «АВ» с каждым циклом всё положе, затем — крестик: АВ-узел «устал» и пропустил импульс.',
  },
  'av2-mobitz2': {
    label: 'Мобитц II',
    title: 'АВ-блокада II степени, тип Мобитц II',
    rule: 'PQ постоянный (нормальный или удлинённый), но QRS внезапно выпадает — без предварительного удлинения PQ.',
    tell: 'Все проведённые линии одинаковые, а блок (крестик) возникает «на ровном месте».',
  },
  av3: {
    label: 'III ст.',
    title: 'Полная АВ-блокада (III степени)',
    rule: 'Ни один P не проводится. Предсердия работают от синусового узла, желудочки — от замещающего водителя ритма; P-P < R-R.',
    tell: 'Каждый P заканчивается крестиком, а желудочки запускаются из своего центра в АВ-соединении — независимо от P.',
  },
};

const ORDER: Mode[] = ['av1', 'av2-mobitz1', 'av2-mobitz2', 'av3'];

const DURATION = 6.4;
const RANGE: [number, number] = [-3.6, 1.75];
/** Границы рядов лестницы, мВ (в координатах плёнки). */
const ROWS = { top: -0.78, a: -1.66, av: -2.62, bottom: -3.55 };

const isConducted = (b: TimedBeat) => b.pOn !== undefined && b.qrsOn !== undefined && b.qrsOn > b.pOn && b.qrsOn - b.pOn < 0.5;

/** Откуда начать окно: для Мобитц — сразу после выпадения, чтобы период был виден целиком. */
function startFor(mode: Mode): number {
  if (mode !== 'av2-mobitz1' && mode !== 'av2-mobitz2') return 0.25;
  const rec = generate(getPreset(mode), { duration: 8 });
  const dropped = rec.beats.find((b) => b.pOn !== undefined && b.qrsOn === undefined && b.pOn > 0.05);
  return dropped ? dropped.pOn! + 0.45 : 0.25;
}

export function CondAVLadder({ initial = 'av2-mobitz1' }: { initial?: Mode }) {
  const [mode, setMode] = useState<Mode>(initial);
  const reduce = useReducedMotion();
  const preset = getPreset(mode);
  const start = useMemo(() => startFor(mode), [mode]);
  const info = MODES[mode];

  // Последовательность PQ в окне (для текстового описания)
  const sequence = useMemo(() => {
    const rec = generate(preset, { duration: start + DURATION + 1 });
    const inWin = rec.beats.filter((b) => {
      const t = b.pOn ?? b.qrsOn!;
      return t >= start && t <= start + DURATION - 0.3;
    });
    const p = inWin.filter((b) => b.pOn !== undefined).length;
    const v = inWin.filter((b) => b.qrsOn !== undefined).length;
    const items =
      mode === 'av3'
        ? []
        : inWin
            .filter((b) => b.pOn !== undefined)
            .map((b) => (isConducted(b) ? fmtNum(b.qrsOn! - b.pOn!, 2) : 'выпадение QRS'));
    return { p, v, items };
  }, [preset, start, mode]);

  const overlay = (g: StripGeometry) => <Ladder g={g} complete={mode === 'av3'} />;

  return (
    <div className={s.root}>
      <SegmentedControl label="Степень АВ-блокады" value={mode} onChange={setMode} options={ORDER.map((m) => ({ value: m, label: MODES[m].label }))} />

      <motion.div
        key={mode}
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      >
        <EcgStrip
          preset={preset}
          lead="II"
          start={start}
          duration={DURATION}
          range={RANGE}
          labels={false}
          overlay={overlay}
          ariaLabel={`${info.title}: отведение II и лестничная диаграмма проведения. ${
            mode === 'av3' ? 'Ни один зубец P не проводится к желудочкам.' : `PQ по порядку: ${sequence.items.join(', ')}.`
          }`}
          caption={
            <ul className={s.legend} aria-label="Обозначения лестничной диаграммы">
              <li>
                <svg width="26" height="14" aria-hidden="true">
                  <line x1="4" y1="2" x2="22" y2="12" stroke="var(--accent)" strokeWidth="2" />
                </svg>
                импульс проведён через АВ-узел (чем положе линия, тем длиннее PQ)
              </li>
              <li>
                <svg width="26" height="14" aria-hidden="true">
                  <line x1="4" y1="2" x2="12" y2="7" stroke="var(--accent)" strokeWidth="2" />
                  <path d="M10 3 L18 11 M18 3 L10 11" stroke="var(--danger)" strokeWidth="2" />
                </svg>
                импульс заблокирован
              </li>
              <li>
                <svg width="26" height="14" aria-hidden="true">
                  <circle cx="8" cy="5" r="3" fill="var(--wave-qrs)" />
                  <line x1="8" y1="5" x2="8" y2="14" stroke="var(--wave-qrs)" strokeWidth="2" />
                </svg>
                замещающий водитель ритма
              </li>
            </ul>
          }
        />
      </motion.div>

      <div className={s.card} aria-live="polite">
        <h3 className={s.title}>{info.title}</h3>
        <p className={s.rule}>{info.rule}</p>
        {sequence.items.length > 0 ? (
          <p className={s.seq}>
            <span className={s.seqLabel}>PQ по порядку, с:</span>{' '}
            {sequence.items.map((it, i) => (
              <span key={i} className={`${s.chip} ${it.startsWith('вып') ? s.chipDrop : ''} num`}>
                {it}
              </span>
            ))}
          </p>
        ) : (
          <p className={s.seq}>
            <span className={s.seqLabel}>PQ:</span> не определяется — расстояние от P до QRS каждый раз разное.
          </p>
        )}
        <p className={s.count}>
          В окне: зубцов P — <strong className="num">{sequence.p}</strong>, комплексов QRS — <strong className="num">{sequence.v}</strong>.
        </p>
        <p className={s.tell}>{info.tell}</p>
      </div>
    </div>
  );
}

/** Лестничная диаграмма + подписи PQ поверх плёнки. */
function Ladder({ g, complete }: { g: StripGeometry; complete: boolean }) {
  const { x, y, px } = g;
  const beats = g.rec.beats.filter((b) => {
    const t = b.pOn ?? b.qrsOn!;
    return t >= g.t0 - 0.02 && t <= g.t1 - 0.05;
  });
  const yTop = y(ROWS.top);
  const yA = y(ROWS.a);
  const yAV = y(ROWS.av);
  const yBot = y(ROWS.bottom);
  const label = (txt: string, y0: number, y1: number) => (
    <text x={px(5)} y={(y0 + y1) / 2 + px(4)} fontSize={px(11)} className={s.rowLabel}>
      {txt}
    </text>
  );
  const sw = 2;
  const cross = (cx: number, cy: number, key: string) => {
    const r = px(5);
    return <path key={key} d={`M${cx - r} ${cy - r} L${cx + r} ${cy + r} M${cx + r} ${cy - r} L${cx - r} ${cy + r}`} stroke="var(--danger)" strokeWidth={2.4} vectorEffect="non-scaling-stroke" />;
  };

  return (
    <g aria-hidden="true">
      {/* Фон лестницы */}
      <rect x={0} y={yTop} width={g.width} height={yBot - yTop + px(2)} className={s.ladderBg} />
      <line x1={0} x2={g.width} y1={yTop} y2={yTop} className={s.rowLine} vectorEffect="non-scaling-stroke" />
      <line x1={0} x2={g.width} y1={yA} y2={yA} className={s.rowLine} vectorEffect="non-scaling-stroke" />
      <line x1={0} x2={g.width} y1={yAV} y2={yAV} className={s.rowLine} vectorEffect="non-scaling-stroke" />
      {label('П', yTop, yA)}
      {label('АВ', yA, yAV)}
      {label('Ж', yAV, yBot)}

      {beats.map((b, i) => {
        const out: ReactNode[] = [];
        if (b.pOn !== undefined) {
          const xa = x(b.pOn);
          const xa2 = x(b.pOn + 0.05);
          // Предсердия
          out.push(<line key="a" x1={xa} y1={yTop} x2={xa2} y2={yA} stroke="var(--wave-p)" strokeWidth={sw} vectorEffect="non-scaling-stroke" strokeLinecap="round" />);
          // Подпись P над зубцом
          out.push(
            <text key="pl" x={x(b.pOn + 0.045)} y={y(0.5)} fontSize={px(10)} textAnchor="middle" className={s.pLabel}>
              P
            </text>,
          );
          if (!complete && isConducted(b)) {
            const xv = x(b.qrsOn!);
            out.push(<line key="av" x1={xa2} y1={yA} x2={xv} y2={yAV} stroke="var(--accent)" strokeWidth={sw} vectorEffect="non-scaling-stroke" strokeLinecap="round" />);
            // PQ: скобка и значение
            const yb = y(1.38);
            out.push(
              <g key="pq" className={s.pq}>
                <line x1={xa} x2={xv} y1={yb} y2={yb} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
                <line x1={xa} x2={xa} y1={yb - px(4)} y2={yb + px(4)} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
                <line x1={xv} x2={xv} y1={yb - px(4)} y2={yb + px(4)} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
                <text x={(xa + xv) / 2} y={yb - px(6)} fontSize={px(11)} textAnchor="middle" className={`${s.pqText} num`}>
                  {fmtNum(b.qrsOn! - b.pOn, 2)}
                </text>
              </g>,
            );
          } else {
            // Заблокированный импульс: линия обрывается в АВ-ряду
            const xe = xa2 + (x(b.pOn + 0.2) - xa2) * 0.55;
            const ye = yA + (yAV - yA) * 0.55;
            out.push(<line key="avb" x1={xa2} y1={yA} x2={xe} y2={ye} stroke="var(--accent)" strokeWidth={sw} vectorEffect="non-scaling-stroke" strokeLinecap="round" />);
            out.push(cross(xe + px(3), ye + px(2), 'x'));
            if (!complete) {
              out.push(
                <text key="bl" x={x(b.pOn + 0.06)} y={y(1.38) - px(6)} fontSize={px(11)} textAnchor="middle" className={s.blockText}>
                  блок
                </text>,
              );
            }
          }
        }
        if (b.qrsOn !== undefined) {
          const xv = x(b.qrsOn);
          const xv2 = x(b.qrsOn + 0.04);
          if (complete || !isConducted(b)) {
            // Замещающий водитель ритма в нижней части АВ-соединения
            const yo = yA + (yAV - yA) * 0.62;
            out.push(<circle key="esc" cx={xv} cy={yo} r={px(3.5)} fill="var(--wave-qrs)" />);
            out.push(<line key="esc-l" x1={xv} y1={yo} x2={xv} y2={yAV} stroke="var(--wave-qrs)" strokeWidth={sw} vectorEffect="non-scaling-stroke" />);
          }
          out.push(<line key="v" x1={xv} y1={yAV} x2={xv2} y2={yBot} stroke="var(--wave-qrs)" strokeWidth={sw} vectorEffect="non-scaling-stroke" strokeLinecap="round" />);
        }
        return <g key={i}>{out}</g>;
      })}
    </g>
  );
}

/** Оверлей для EcgStrip: отметки «P» над каждым зубцом P (удобно при полной АВ-блокаде, где P прячутся в QRS и T). */
export function markP(g: StripGeometry) {
  return (
    <g aria-hidden="true">
      {g.rec.beats
        .filter((b) => b.pOn !== undefined && b.pOn >= g.t0 && b.pOn <= g.t1 - 0.05)
        .map((b, i) => {
          const xc = g.x(b.pOn! + 0.045);
          return (
            <g key={i}>
              <line x1={xc} x2={xc} y1={g.px(22)} y2={g.y(0.32)} stroke="var(--wave-p)" strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
              <text x={xc} y={g.px(17)} fontSize={g.px(11)} textAnchor="middle" className={s.pLabel}>
                P
              </text>
            </g>
          );
        })}
    </g>
  );
}
