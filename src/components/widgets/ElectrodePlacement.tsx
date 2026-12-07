/**
 * Виджет «Электроды и отведения»: схема пациента с 4 электродами конечностей и V1–V6.
 * Выбираете электрод или отведение (на схеме или в списке) → подсвечиваются место, цвет и вектор отведения,
 * а ниже — кривая этого отведения у здорового человека.
 */
import { motion, useReducedMotion } from 'motion/react';
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { ChestLead, LeadName, LimbLead } from '../../ecg';
import { EcgStrip } from '../ecg/EcgStrip';
import {
  AUGMENTED,
  CHEST,
  CHEST_INFO,
  ELECTRODES,
  ELECTRODE_ORDER,
  LIMB_INFO,
  STANDARD,
  fmtAngle,
  isLimbLead,
  type Electrode,
} from './BasicsLeadData';
import { ChestPlane, Hexaxial } from './BasicsPlanes';
import sh from './BasicsShared.module.css';
import s from './ElectrodePlacement.module.css';

type Selection = { kind: 'lead'; lead: LeadName } | { kind: 'el'; el: Electrode };

/** Координаты на схеме (viewBox 0 0 320 430). Пациент лицом к зрителю: его правая рука — слева. */
const EL_POS: Record<Electrode, { x: number; y: number; badge: [number, number] }> = {
  R: { x: 66, y: 250, badge: [-20, -14] },
  L: { x: 254, y: 250, badge: [20, -14] },
  F: { x: 190, y: 390, badge: [22, 4] },
  N: { x: 130, y: 390, badge: [-22, 4] },
};
const CHEST_POS: Record<ChestLead, { x: number; y: number }> = {
  V1: { x: 151, y: 140 },
  V2: { x: 169, y: 140 },
  V3: { x: 184, y: 149 },
  V4: { x: 199, y: 158 },
  V5: { x: 214, y: 160 },
  V6: { x: 228, y: 162 },
};
const HEART_C = { x: 176, y: 170 };
/** Обзор всей фигуры и «увеличение» грудной клетки (то же соотношение сторон 320 : 430). */
const ZOOM_FULL = '0 0 320 430';
const ZOOM_CHEST = '104 68 152 204.25';
/** Вертикальные линии грудной клетки (для V4–V6). */
const VLINE: Partial<Record<ChestLead, { x: number; label: string }>> = {
  V4: { x: 199, label: 'среднеключичная линия' },
  V5: { x: 214, label: 'передняя подмышечная линия' },
  V6: { x: 228, label: 'средняя подмышечная линия' },
};

const keyActivate = (fn: () => void) => (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fn();
  }
};

/** Отрезок между точками, укороченный с обоих концов. */
function shorten(a: { x: number; y: number }, b: { x: number; y: number }, da: number, db: number) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const L = Math.hypot(dx, dy) || 1;
  return { x1: a.x + (dx / L) * da, y1: a.y + (dy / L) * da, x2: b.x - (dx / L) * db, y2: b.y - (dy / L) * db };
}

export function ElectrodePlacement({ initial = 'II' }: { initial?: LeadName }) {
  const [sel, setSel] = useState<Selection>({ kind: 'lead', lead: initial });
  const id = useId().replace(/:/g, '');
  const reduce = useReducedMotion();

  const lead: LeadName | null = sel.kind === 'lead' ? sel.lead : ELECTRODES[sel.el].own ?? null;
  const limb = sel.kind === 'lead' && isLimbLead(sel.lead) ? LIMB_INFO[sel.lead] : null;
  const chest = sel.kind === 'lead' && !isLimbLead(sel.lead) ? (sel.lead as ChestLead) : null;

  /** Электроды, задействованные в выбранном (+ / −). */
  const roleOf = (e: Electrode): '+' | '−' | 'sel' | null => {
    if (sel.kind === 'el') return sel.el === e ? 'sel' : null;
    if (!limb) return null;
    if (limb.plus === e) return '+';
    if (limb.minus.includes(e)) return '−';
    return null;
  };

  const selectLead = (l: LeadName) => setSel({ kind: 'lead', lead: l });
  const selectEl = (e: Electrode) => setSel({ kind: 'el', el: e });

  // ── Вектор отведения на схеме
  let vector: ReactNode = null;
  if (limb && sel.kind === 'lead') {
    const plus = EL_POS[limb.plus];
    if (limb.kind === 'standard') {
      const minus = EL_POS[limb.minus[0]];
      const seg = shorten(minus, plus, 17, 19);
      const mx = (seg.x1 + seg.x2) / 2;
      const my = (seg.y1 + seg.y2) / 2;
      const off = sel.lead === 'I' ? [0, -12] : sel.lead === 'II' ? [-12, 4] : [12, 4];
      vector = (
        <g>
          {/* Треугольник Эйнтховена */}
          <path d={`M${EL_POS.R.x} ${EL_POS.R.y} L${EL_POS.L.x} ${EL_POS.L.y} L${EL_POS.F.x} ${EL_POS.F.y} Z`} className={s.triangle} />
          <line {...seg} className={s.vector} markerEnd={`url(#${id}-arr)`} />
          <text x={mx + off[0]} y={my + off[1]} textAnchor="middle" className={s.vectorLabel}>
            {sel.lead}
          </text>
        </g>
      );
    } else {
      const seg = shorten(HEART_C, plus, 4, 19);
      vector = (
        <g>
          {limb.minus.map((m) => {
            const sg = shorten(EL_POS[m], HEART_C, 16, 4);
            return <line key={m} {...sg} className={s.combine} />;
          })}
          <circle cx={HEART_C.x} cy={HEART_C.y} r={5} className={s.central} />
          <line {...seg} className={s.vector} markerEnd={`url(#${id}-arr)`} />
        </g>
      );
    }
  }

  const chestGuides = chest && (
    <g aria-hidden="true">
      {(() => {
        const ics = CHEST_INFO[chest].ics;
        return ics === 'IV' ? (
          <g>
            <path d="M 136 141 Q 160 146 192 139" className={s.guide} />
            <text x={134} y={143.5} textAnchor="end" className={s.guideText}>
              IV м/р
            </text>
          </g>
        ) : (
          <g>
            <path d="M 176 157 Q 204 163 232 160" className={s.guide} />
            <text x={175} y={169} textAnchor="end" className={s.guideText}>
              V м/р
            </text>
          </g>
        );
      })()}
      {VLINE[chest] && (
        <g>
          <line x1={VLINE[chest]!.x} x2={VLINE[chest]!.x} y1={92} y2={212} className={s.guide} />
          <text x={VLINE[chest]!.x + 2} y={226} textAnchor="end" className={s.guideText}>
            {VLINE[chest]!.label}
          </text>
        </g>
      )}
      {chest === 'V3' && <line x1={CHEST_POS.V2.x} y1={CHEST_POS.V2.y} x2={CHEST_POS.V4.x} y2={CHEST_POS.V4.y} className={s.guide} />}
    </g>
  );

  const figure = (
    <motion.svg
      initial={false}
      animate={{ viewBox: chest ? ZOOM_CHEST : ZOOM_FULL }}
      transition={{ duration: reduce ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] }}
      className={s.body}
      role="group"
      aria-label={`Схема наложения электродов. Пациент лицом к вам: его правая рука — слева на схеме.${chest ? ' Схема увеличена: грудная клетка.' : ''}`}
    >
      <defs>
        <marker id={`${id}-arr`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" className={s.arrowHead} />
        </marker>
      </defs>
      {/* Силуэт */}
      <g className={s.silhouette} aria-hidden="true">
        <circle cx={160} cy={40} r={26} />
        <rect x={149} y={58} width={22} height={30} rx={8} />
        <path d="M 104 86 C 128 78 192 78 216 86 C 230 90 236 100 234 116 L 222 236 C 220 256 214 270 210 286 L 110 286 C 106 270 100 256 98 236 L 86 116 C 84 100 90 90 104 86 Z" />
        <path d="M 100 100 C 84 140 74 200 66 262" className={s.limb} strokeWidth={24} />
        <path d="M 220 100 C 236 140 246 200 254 262" className={s.limb} strokeWidth={24} />
        <circle cx={63} cy={280} r={12} />
        <circle cx={257} cy={280} r={12} />
        <path d="M 136 284 L 130 402" className={s.limb} strokeWidth={34} />
        <path d="M 184 284 L 190 402" className={s.limb} strokeWidth={34} />
        <ellipse cx={124} cy={416} rx={20} ry={9} />
        <ellipse cx={196} cy={416} rx={20} ry={9} />
      </g>
      {/* Грудина, ключицы, сердце */}
      <g aria-hidden="true">
        <path d="M 154 96 Q 130 86 110 92" className={s.bone} />
        <path d="M 166 96 Q 190 86 210 92" className={s.bone} />
        <rect x={154} y={94} width={12} height={92} rx={6} className={s.sternum} />
        <path
          d="M 0 -10 C -6 -22 -26 -20 -26 -4 C -26 10 -10 20 0 30 C 10 20 26 10 26 -4 C 26 -20 6 -22 0 -10 Z"
          transform={`translate(${HEART_C.x} ${HEART_C.y - 2}) rotate(-30) scale(1.15)`}
          className={s.heart}
        />
        <text x={36} y={110} className={s.sideMark}>
          П
        </text>
        <text x={284} y={110} className={s.sideMark} textAnchor="end">
          Л
        </text>
      </g>

      {chestGuides}
      {vector}

      {/* Грудные электроды */}
      {CHEST.map((l, i) => {
        const p = CHEST_POS[l];
        const on = chest === l;
        return (
          <g
            key={l}
            role="button"
            tabIndex={0}
            aria-pressed={on}
            aria-label={`Грудной электрод ${l}: ${CHEST_INFO[l].position}`}
            className={s.hit}
            onClick={() => selectLead(l)}
            onKeyDown={keyActivate(() => selectLead(l))}
          >
            <circle cx={p.x} cy={p.y} r={7.5} className={s.hitArea} />
            {on && <circle cx={p.x} cy={p.y} r={9} className={s.ringThin} />}
            <circle cx={p.x} cy={p.y} r={6} className={on ? s.chestOn : s.chestEl} />
            <text x={p.x} y={p.y + 2.6} textAnchor="middle" className={on ? s.chestNumOn : s.chestNum}>
              {i + 1}
            </text>
          </g>
        );
      })}

      {/* Электроды конечностей */}
      {ELECTRODE_ORDER.map((e) => {
        const p = EL_POS[e];
        const info = ELECTRODES[e];
        const role = roleOf(e);
        return (
          <g
            key={e}
            role="button"
            tabIndex={0}
            aria-pressed={sel.kind === 'el' && sel.el === e}
            aria-label={`${info.color} электрод — ${info.short}`}
            className={s.hit}
            onClick={() => selectEl(e)}
            onKeyDown={keyActivate(() => selectEl(e))}
          >
            <circle cx={p.x} cy={p.y} r={22} className={s.hitArea} />
            {role && <circle cx={p.x} cy={p.y} r={18} className={s.ring} />}
            <circle cx={p.x} cy={p.y} r={13} className={s.limbEl} style={{ fill: info.cssVar }} />
            <text x={p.x} y={p.y + 4.6} textAnchor="middle" className={`${s.limbLetter} ${e === 'L' || e === 'F' ? s.dark : ''}`}>
              {info.letter}
            </text>
            {(role === '+' || role === '−') && (
              <g>
                <circle cx={p.x + p.badge[0]} cy={p.y + p.badge[1]} r={8} className={role === '+' ? s.badgePlus : s.badgeMinus} />
                <text x={p.x + p.badge[0]} y={p.y + p.badge[1] + 4} textAnchor="middle" className={role === '+' ? s.badgePlusText : s.badgeMinusText}>
                  {role}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </motion.svg>
  );

  // ── Карточка с описанием
  let card: ReactNode;
  if (sel.kind === 'el') {
    const info = ELECTRODES[sel.el];
    card = (
      <>
        <div className={s.cardHead}>
          <span className={s.swatch} style={{ background: info.cssVar }} aria-hidden="true" />
          <div>
            <h3 className={sh.cardTitle}>{info.color} электрод</h3>
            <div className={sh.cardSub}>{info.place}</div>
          </div>
        </div>
        <dl className={sh.dl}>
          <div>
            <dt>Мнемоника</dt>
            <dd>
              «<strong>{info.word}</strong>» — {ELECTRODE_ORDER.map((k) => ELECTRODES[k].word).join(' ')}
            </dd>
          </div>
          <div>
            <dt>Участвует в отведениях</dt>
            <dd>
              {info.leads.length ? (
                <span className={s.inlineChips}>
                  {info.leads.map((x) => (
                    <button key={x.lead} type="button" className={sh.chip} onClick={() => selectLead(x.lead)}>
                      {x.lead} <span className={s.pole}>{x.pole === '+' ? '(+)' : '(−)'}</span>
                    </button>
                  ))}
                </span>
              ) : (
                'Ни в одном: это нейтральный электрод (заземление).'
              )}
            </dd>
          </div>
          {info.own && (
            <div>
              <dt>«Своё» усиленное отведение</dt>
              <dd>
                {info.own} — здесь этот электрод активный (положительный). Его кривая — ниже.
              </dd>
            </div>
          )}
        </dl>
      </>
    );
  } else if (limb) {
    const l = sel.lead as LimbLead;
    const plus = ELECTRODES[limb.plus];
    card = (
      <div>
        <div>
          <h3 className={sh.cardTitle}>Отведение {l}</h3>
          <div className={sh.cardSub}>{limb.kind === 'standard' ? 'Стандартное (двухполюсное)' : 'Усиленное однополюсное'}</div>
          <dl className={sh.dl}>
            <div>
              <dt>Электроды</dt>
              <dd>
                {limb.kind === 'standard' ? (
                  <>
                    (−) {ELECTRODES[limb.minus[0]].color.toLowerCase()} — {ELECTRODES[limb.minus[0]].short} → (+) {plus.color.toLowerCase()} — {plus.short}
                  </>
                ) : (
                  <>
                    (+) {plus.color.toLowerCase()} — {plus.short}; (−) объединённый электрод: {limb.minus.map((m) => ELECTRODES[m].short).join(' + ')}
                  </>
                )}
              </dd>
            </div>
            <div>
              <dt>Что регистрирует</dt>
              <dd>{limb.records}</dd>
            </div>
            <div>
              <dt>Ось отведения</dt>
              <dd className="num">{fmtAngle(limb.angle)}</dd>
            </div>
            <div>
              <dt>Отделы сердца (чек-лист)</dt>
              <dd>
                {limb.region}
                {limb.regionNote && <span className={s.note}> · пометка: {limb.regionNote}</span>}
              </dd>
            </div>
            <div>
              <dt>В норме</dt>
              <dd>{limb.normal}</dd>
            </div>
          </dl>
        </div>
      </div>
    );
  } else if (chest) {
    const c = CHEST_INFO[chest];
    card = (
      <div>
        <div>
          <h3 className={sh.cardTitle}>Отведение {chest}</h3>
          <div className={sh.cardSub}>Грудное (однополюсное)</div>
          <dl className={sh.dl}>
            <div>
              <dt>Где электрод</dt>
              <dd>{c.position}</dd>
            </div>
            <div>
              <dt>Отделы сердца (чек-лист)</dt>
              <dd>
                {c.region}
                <span className={s.note}> · пометка: {c.regionNote}</span>
              </dd>
            </div>
            <div>
              <dt>В норме</dt>
              <dd>{c.normal}</dd>
            </div>
          </dl>
        </div>
      </div>
    );
  }

  const planeLead: LimbLead | null = limb ? (sel.kind === 'lead' ? (sel.lead as LimbLead) : null) : sel.kind === 'el' ? ELECTRODES[sel.el].own ?? null : null;
  const plane = chest ? (
    <div className={s.planeBox}>
      <ChestPlane active={chest} onSelect={selectLead} />
      <div className={s.planeCaption}>Грудные отведения — горизонтальная плоскость</div>
    </div>
  ) : (
    <div className={s.planeBox}>
      <Hexaxial active={planeLead} onSelect={selectLead} showNormal={false} compact />
      <div className={s.planeCaption}>Отведения от конечностей — фронтальная плоскость</div>
    </div>
  );

  const chipsLead = (list: LeadName[]) =>
    list.map((l) => {
      const on = sel.kind === 'lead' && sel.lead === l;
      return (
        <button key={l} type="button" role="radio" aria-checked={on} className={`${sh.chip} ${on ? sh.chipOn : ''}`} onClick={() => selectLead(l)}>
          {l}
        </button>
      );
    });

  return (
    <div className={s.root}>
      <div className={s.top}>
        <div className={s.left}>
        <div className={s.figureBox}>
          {figure}
          <p className={s.figCaption}>Пациент лицом к вам: его правая рука — слева на схеме.</p>
        </div>
        {plane}
        </div>

        <div className={s.side}>
          <div className={s.groups} role="radiogroup" aria-label="Электрод или отведение">
            <div className={sh.chipGroup}>
              <span className={sh.chipGroupLabel}>Электроды конечностей</span>
              <div className={sh.chips}>
                {ELECTRODE_ORDER.map((e) => {
                  const on = sel.kind === 'el' && sel.el === e;
                  return (
                    <button key={e} type="button" role="radio" aria-checked={on} className={`${sh.chip} ${on ? sh.chipOn : ''}`} onClick={() => selectEl(e)}>
                      <span className={s.dot} style={{ background: ELECTRODES[e].cssVar }} aria-hidden="true" />
                      {ELECTRODES[e].color}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className={s.groupRow}>
              <div className={sh.chipGroup}>
                <span className={sh.chipGroupLabel}>Стандартные</span>
                <div className={sh.chips}>{chipsLead(STANDARD)}</div>
              </div>
              <div className={sh.chipGroup}>
                <span className={sh.chipGroupLabel}>Усиленные</span>
                <div className={sh.chips}>{chipsLead(AUGMENTED)}</div>
              </div>
            </div>
            <div className={sh.chipGroup}>
              <span className={sh.chipGroupLabel}>Грудные</span>
              <div className={sh.chips}>{chipsLead(CHEST)}</div>
            </div>
          </div>

          <div className={sh.card} aria-live="polite">
            {card}
          </div>
        </div>
      </div>

      <div className={sh.stripTight}>
        {lead ? (
          <EcgStrip
            preset="normal"
            lead={lead}
            duration={4}
            start={0.3}
            range={[-1.2, 1.6]}
            caption={
              <>
                Отведение <strong>{lead}</strong> у здорового человека. Масштаб у всех отведений одинаковый — сравнивайте высоту зубцов.
              </>
            }
          />
        ) : (
          <div className={s.noStrip}>Чёрный электрод не образует отведения — кривой у него нет. Выберите другой электрод или отведение.</div>
        )}
      </div>
    </div>
  );
}
