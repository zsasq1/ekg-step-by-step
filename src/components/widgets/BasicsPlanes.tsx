/**
 * Две «плоскости» отведений:
 *  — Hexaxial: гексаксиальная система (фронтальная плоскость) — оси I, II, III, aVR, aVL, aVF;
 *  — ChestPlane: горизонтальный срез грудной клетки с электродами V1–V6.
 */
import { useState, type KeyboardEvent } from 'react';
import { LIMB_ANGLE, type ChestLead, type LimbLead } from '../../ecg';
import { AUGMENTED, CHEST, ELECTRODES, LIMB_INFO, STANDARD, fmtAngle, oppositeAngle } from './BasicsLeadData';
import sh from './BasicsShared.module.css';
import s from './BasicsPlanes.module.css';

const D2R = Math.PI / 180;
const LIMBS: LimbLead[] = [...STANDARD, ...AUGMENTED];

const onKeyActivate = (fn: () => void) => (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fn();
  }
};

interface HexProps {
  active?: LimbLead | null;
  onSelect?: (l: LimbLead) => void;
  /** Подсветить сектор нормальной ЭОС (0…+90°). */
  showNormal?: boolean;
  compact?: boolean;
  className?: string;
}

/** Гексаксиальная система: шесть осей отведений от конечностей через 30°. */
export function Hexaxial({ active = null, onSelect, showNormal = true, compact = false, className = '' }: HexProps) {
  const R = 100;
  const LR = 118;
  const interactive = !!onSelect;
  const label = `Гексаксиальная система отведений.${active ? ` Выделено отведение ${active}: ${fmtAngle(LIMB_ANGLE[active])}.` : ''}`;
  return (
    <svg
      viewBox="-178 -152 356 304"
      className={`${s.hex} ${compact ? s.compact : ''} ${className}`}
      role={interactive ? 'group' : 'img'}
      aria-label={label}
    >
      {showNormal && (
        <g>
          <path d={`M0 0 L${R} 0 A${R} ${R} 0 0 1 0 ${R} Z`} className={s.normalSector} />
          {!compact && (
            <text x={46} y={40} className={s.sectorText} textAnchor="middle">
              норма
            </text>
          )}
        </g>
      )}
      <circle r={R} className={s.ring} />
      {LIMBS.map((l) => {
        const a = LIMB_ANGLE[l] * D2R;
        const on = active === l;
        const px = Math.cos(a) * R;
        const py = Math.sin(a) * R;
        return (
          <line
            key={l}
            x1={-px}
            y1={-py}
            x2={px}
            y2={py}
            className={on ? s.axisOn : s.axis}
            strokeDasharray={!on && l.startsWith('aV') ? '4 4' : undefined}
          />
        );
      })}
      {/* Положительные полюса и подписи */}
      {LIMBS.map((l) => {
        const deg = LIMB_ANGLE[l];
        const a = deg * D2R;
        const on = active === l;
        const c = Math.cos(a);
        const sn = Math.sin(a);
        const tx = c * LR;
        const ty = sn * LR;
        const anchor = c > 0.3 ? 'start' : c < -0.3 ? 'end' : 'middle';
        const dy = sn < -0.3 ? -6 : sn > 0.3 ? 14 : 4;
        const content = (
          <>
            <circle cx={c * R} cy={sn * R} r={on ? 6 : 4} className={on ? s.poleOn : s.pole} />
            <text x={tx} y={ty + dy} textAnchor={anchor} className={on ? s.leadOn : s.lead}>
              {l}
            </text>
            <text x={tx} y={ty + dy + 15} textAnchor={anchor} className={s.deg}>
              {fmtAngle(deg)}
            </text>
          </>
        );
        if (!interactive) return <g key={l}>{content}</g>;
        return (
          <g
            key={l}
            role="button"
            tabIndex={0}
            aria-pressed={on}
            aria-label={`Отведение ${l}, ${fmtAngle(deg)}`}
            className={s.hit}
            onClick={() => onSelect!(l)}
            onKeyDown={onKeyActivate(() => onSelect!(l))}
          >
            <circle cx={tx + (anchor === 'start' ? 14 : anchor === 'end' ? -14 : 0)} cy={ty + dy + 2} r={24} className={s.hitArea} />
            {content}
          </g>
        );
      })}
      {/* Отрицательный конец выбранной оси */}
      {active && (
        <g>
          {(() => {
            const deg = oppositeAngle(LIMB_ANGLE[active]);
            const a = deg * D2R;
            const c = Math.cos(a);
            const sn = Math.sin(a);
            const anchor = c > 0.3 ? 'start' : c < -0.3 ? 'end' : 'middle';
            const dy = sn < -0.3 ? -6 : sn > 0.3 ? 14 : 4;
            return (
              <>
                <circle cx={c * R} cy={sn * R} r={4} className={s.poleMinus} />
                <text x={c * LR} y={sn * LR + dy} textAnchor={anchor} className={s.minusText}>
                  −{active} {fmtAngle(deg)}
                </text>
              </>
            );
          })()}
        </g>
      )}
      <circle r={4} className={s.center} />
    </svg>
  );
}

interface ChestProps {
  active?: ChestLead | null;
  onSelect?: (l: ChestLead) => void;
  className?: string;
}

/** Угол точки на контуре среза для каждого грудного электрода (−90° — грудина). */
const CHEST_THETA: Record<ChestLead, number> = { V1: -101, V2: -79, V3: -63, V4: -47, V5: -27, V6: -7 };
const CX = 160;
const CY = 120;
const RX = 132;
const RY = 88;
const HEART = { x: 178, y: 104 };

/** Горизонтальный срез грудной клетки (спереди — грудина, сзади — позвоночник) и V1–V6. */
export function ChestPlane({ active = null, onSelect, className = '' }: ChestProps) {
  const interactive = !!onSelect;
  const pt = (l: ChestLead, k = 1) => {
    const t = CHEST_THETA[l] * D2R;
    return { x: CX + Math.cos(t) * RX * k, y: CY + Math.sin(t) * RY * k };
  };
  return (
    <svg
      viewBox="-14 -26 350 270"
      className={`${s.chest} ${className}`}
      role={interactive ? 'group' : 'img'}
      aria-label={`Горизонтальный срез грудной клетки с грудными электродами V1–V6.${active ? ` Выделен ${active}.` : ''}`}
    >
      <ellipse cx={CX} cy={CY} rx={RX} ry={RY} className={s.torso} />
      {/* Грудина и позвоночник */}
      <rect x={CX - 13} y={CY - RY + 4} width={26} height={12} rx={5} className={s.bone} />
      <circle cx={CX} cy={CY + RY - 22} r={14} className={s.bone} />
      <path d={`M${CX - 6} ${CY + RY - 8} L${CX} ${CY + RY - 1} L${CX + 6} ${CY + RY - 8}`} className={s.boneLine} />
      {/* Сердце */}
      <g transform={`translate(${HEART.x} ${HEART.y}) rotate(-28)`}>
        <ellipse rx={50} ry={36} className={s.heart} />
        <ellipse cx={14} rx={24} ry={20} className={s.lv} />
      </g>
      {/* Лучи от сердца к электродам */}
      {CHEST.map((l) => {
        const p = pt(l);
        const on = active === l;
        return <line key={l} x1={HEART.x} y1={HEART.y} x2={p.x} y2={p.y} className={on ? s.rayOn : s.ray} />;
      })}
      {CHEST.map((l) => {
        const p = pt(l);
        const lp = pt(l, 1.17);
        const on = active === l;
        const body = (
          <>
            <circle cx={p.x} cy={p.y} r={on ? 10 : 8} className={on ? s.elOn : s.el} />
            <text x={lp.x} y={lp.y + 4} textAnchor={lp.x < CX - 10 ? 'end' : lp.x > CX + 10 ? 'start' : 'middle'} className={on ? s.leadOn : s.lead}>
              {l}
            </text>
          </>
        );
        if (!interactive) return <g key={l}>{body}</g>;
        return (
          <g
            key={l}
            role="button"
            tabIndex={0}
            aria-pressed={on}
            aria-label={`Электрод ${l}`}
            className={s.hit}
            onClick={() => onSelect!(l)}
            onKeyDown={onKeyActivate(() => onSelect!(l))}
          >
            <circle cx={p.x} cy={p.y} r={16} className={s.hitArea} />
            {body}
          </g>
        );
      })}
      <text x={CX} y={-10} textAnchor="middle" className={s.orient}>
        спереди · грудина
      </text>
      <text x={CX} y={CY + RY + 16} textAnchor="middle" className={s.orient}>
        сзади · позвоночник
      </text>
      <text x={CX - RX - 6} y={CY + 34} textAnchor="end" className={s.orientStrong}>
        П
      </text>
      <text x={CX + RX + 6} y={CY + 34} textAnchor="start" className={s.orientStrong}>
        Л
      </text>
    </svg>
  );
}

const SIMILAR: Partial<Record<LimbLead, string>> = {
  aVL: 'Ось aVL (−30°) близка к оси I (0°) — поэтому aVL сходно с I.',
  aVF: 'Ось aVF (+90°) лежит между II (+60°) и III (+120°) — поэтому aVF сходно со II и III.',
  I: 'Ось I — точка отсчёта: угол α электрической оси сердца измеряют от неё.',
  II: 'При нормальном положении ЭОС ось сердца ближе всего к оси II — поэтому RII самый высокий.',
  III: 'Угол +120° — граница между отклонением ЭОС вправо (> +90°) и резким отклонением вправо (> +120°) (методичка, с. 91).',
  aVR: 'Ось aVR направлена вверх-вправо, почти навстречу обычному ходу возбуждения, — поэтому в aVR зубцы в норме отрицательные.',
};

/** Интерактивная гексаксиальная система с пояснением выбранной оси. */
export function HexaxialExplorer() {
  const [lead, setLead] = useState<LimbLead>('II');
  const info = LIMB_INFO[lead];
  const plus = ELECTRODES[info.plus];
  return (
    <div className={s.explorer}>
      <Hexaxial active={lead} onSelect={setLead} />
      <div className={sh.card} aria-live="polite">
        <h3 className={sh.cardTitle}>
          {lead}: <span className="num">{fmtAngle(info.angle)}</span>
        </h3>
        <dl className={sh.dl}>
          <div>
            <dt>Положительный полюс</dt>
            <dd>
              {plus.short} ({plus.color.toLowerCase()} электрод)
            </dd>
          </div>
          <div>
            <dt>Противоположный конец оси</dt>
            <dd className="num">
              −{lead} = {fmtAngle(oppositeAngle(info.angle))}
            </dd>
          </div>
          <div>
            <dt>Запомнить</dt>
            <dd>{SIMILAR[lead]}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
