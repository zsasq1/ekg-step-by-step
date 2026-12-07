/**
 * Схема сердца с проводящей системой (вид спереди: правые отделы — слева на схеме).
 * Все «степени возбуждения» передаются извне (0…1) — анимацией управляет ConductionAnimator.
 */
import { useId } from 'react';
import s from './BasicsHeartSvg.module.css';

export type HeartPart = 'sa' | 'atria' | 'av' | 'his' | 'branches' | 'purkinje' | 'septum' | 'walls' | 'base' | 'ventricles';

export interface HeartState {
  /** Вспышка синусового узла (0…1). */
  saPulse: number;
  /** «Подзарядка» синусового узла в диастолу (0…1). */
  saCharge: number;
  /** Возбуждение правого / левого предсердия (0…1). */
  ra: number;
  la: number;
  /** Прорисовка путей по предсердиям (0…1) и их видимость. */
  atrialPath: number;
  atrialPathOpacity: number;
  /** Свечение АВ-узла (0…1). */
  av: number;
  /** Прорисовка пучка Гиса, ножек и волокон Пуркинье (0…1) и их видимость. */
  his: number;
  branches: number;
  purkinje: number;
  ventPathOpacity: number;
  /** Деполяризация зон желудочков (0…1). */
  septum: number;
  walls: number;
  base: number;
  /** Реполяризация (0…1) — оранжевая заливка всего миокарда желудочков. */
  repol: number;
  /** Подсвеченные подписи. */
  active: HeartPart[];
}

const HX = 50; // сдвиг сердца вправо: слева — место для подписей

// ── Геометрия (локальные координаты сердца)
const RA = 'M 58 142 C 40 108 52 70 94 62 C 124 56 148 70 150 100 L 150 142 Z';
const LA = 'M 158 142 L 158 100 C 162 72 192 60 220 66 C 252 74 262 112 250 142 Z';
const VENT = 'M 50 152 L 256 152 C 260 212 232 264 192 300 C 183 308 172 308 165 300 C 112 258 52 212 50 152 Z';
const RV_CAV = 'M 68 162 L 143 162 L 156 266 C 118 244 76 208 68 162 Z';
const LV_CAV = 'M 180 162 L 240 162 C 238 208 216 250 188 278 Z';
const Z_SEPTUM = '143,152 180,152 190,298 156,298';
const Z_BASE_L = '40,152 143,152 148,192 40,192';
const Z_BASE_R = '180,152 270,152 270,192 183,192';
const Z_WALLS = '40,192 148,192 156,298 190,298 183,192 270,192 270,330 40,330';

const ATRIAL_PATHS = [
  'M 104 76 C 112 100 136 116 153 136', // к АВ-узлу
  'M 104 76 C 140 60 186 62 214 82 C 232 96 238 116 234 134', // к левому предсердию
  'M 104 76 C 84 92 70 112 72 134', // по правому предсердию
];
const HIS = 'M 153 140 L 161 170';
const RBB = 'M 161 170 C 154 200 150 230 154 260';
const LBB = 'M 161 170 C 172 200 180 232 184 270';
const PURKINJE = [
  'M 154 260 C 128 252 92 222 74 176',
  'M 184 270 C 206 254 228 222 242 172',
  'M 124 247 C 118 238 116 230 117 220',
  'M 96 226 C 94 214 96 204 101 196',
  'M 214 244 C 210 234 210 224 214 214',
  'M 232 210 C 226 202 224 194 226 186',
  'M 168 294 C 166 284 166 276 170 268',
];

/** Подписи: [текст, x, y, anchor, точка-цель (абсолютные координаты)] */
const LABELS: Array<{ part: HeartPart; lines: string[]; x: number; y: number; anchor: 'start' | 'end'; to: [number, number] }> = [
  { part: 'sa', lines: ['Синусовый', 'узел'], x: 92, y: 62, anchor: 'end', to: [HX + 98, 74] },
  { part: 'av', lines: ['АВ-узел'], x: 92, y: 140, anchor: 'end', to: [HX + 147, 138] },
  { part: 'branches', lines: ['Правая', 'ножка'], x: 92, y: 218, anchor: 'end', to: [HX + 151, 226] },
  { part: 'purkinje', lines: ['Волокна', 'Пуркинье'], x: 92, y: 282, anchor: 'end', to: [HX + 110, 240] },
  { part: 'his', lines: ['Пучок', 'Гиса'], x: 318, y: 150, anchor: 'start', to: [HX + 160, 160] },
  { part: 'branches', lines: ['Левая', 'ножка'], x: 318, y: 226, anchor: 'start', to: [HX + 180, 232] },
];

const CHAMBERS: Array<{ t: string; x: number; y: number; part: HeartPart }> = [
  { t: 'ПП', x: 100, y: 118, part: 'atria' },
  { t: 'ЛП', x: 208, y: 118, part: 'atria' },
  { t: 'ПЖ', x: 108, y: 200, part: 'ventricles' },
  { t: 'ЛЖ', x: 208, y: 200, part: 'ventricles' },
];

function Drawn({ d, progress, opacity, className }: { d: string; progress: number; opacity: number; className: string }) {
  if (progress <= 0.001 || opacity <= 0.001) return null;
  return <path d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - progress} opacity={opacity} className={className} />;
}

export function BasicsHeartSvg({ state, ariaLabel }: { state: HeartState; ariaLabel: string }) {
  const id = useId().replace(/:/g, '');
  const on = (p: HeartPart) => state.active.includes(p);
  const dep = 0.55;
  return (
    <svg viewBox="0 0 400 320" className={s.svg} role="img" aria-label={ariaLabel}>
      <defs>
        <clipPath id={`${id}-v`}>
          <path d={VENT} transform={`translate(${HX} 0)`} />
        </clipPath>
      </defs>

      <g transform={`translate(${HX} 0)`}>
        {/* Верхняя полая вена */}
        <rect x={86} y={0} width={34} height={78} rx={12} className={s.vessel} />
        {/* Предсердия */}
        <path d={RA} className={s.chamber} />
        <path d={LA} className={s.chamber} />
        <path d={RA} className={s.excP} style={{ opacity: state.ra * dep }} />
        <path d={LA} className={s.excP} style={{ opacity: state.la * dep }} />
        <path d={RA} className={s.outline} />
        <path d={LA} className={s.outline} />

        {/* Желудочки: миокард → зоны возбуждения → полости */}
        <path d={VENT} className={s.myo} />
      </g>
      <g clipPath={`url(#${id}-v)`}>
        <g transform={`translate(${HX} 0)`}>
          <polygon points={Z_WALLS} className={s.excQ} style={{ opacity: state.walls * dep }} />
          <polygon points={Z_BASE_L} className={s.excQ} style={{ opacity: state.base * dep }} />
          <polygon points={Z_BASE_R} className={s.excQ} style={{ opacity: state.base * dep }} />
          <polygon points={Z_SEPTUM} className={s.excQ} style={{ opacity: state.septum * dep }} />
          <rect x={40} y={150} width={230} height={170} className={s.excT} style={{ opacity: state.repol * dep }} />
        </g>
      </g>
      <g transform={`translate(${HX} 0)`}>
        <path d={VENT} className={s.outline} />
        <path d={RV_CAV} className={s.cavity} />
        <path d={LV_CAV} className={s.cavity} />

        {/* Проводящая система: «рельсы» */}
        <g className={s.rail}>
          {ATRIAL_PATHS.map((d) => (
            <path key={d} d={d} />
          ))}
          <path d={HIS} />
          <path d={RBB} />
          <path d={LBB} />
          {PURKINJE.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        {/* Бегущий импульс */}
        {ATRIAL_PATHS.map((d) => (
          <Drawn key={d} d={d} progress={state.atrialPath} opacity={state.atrialPathOpacity} className={s.impulse} />
        ))}
        <Drawn d={HIS} progress={state.his} opacity={state.ventPathOpacity} className={s.impulse} />
        <Drawn d={RBB} progress={state.branches} opacity={state.ventPathOpacity} className={s.impulse} />
        <Drawn d={LBB} progress={state.branches} opacity={state.ventPathOpacity} className={s.impulse} />
        {PURKINJE.map((d) => (
          <Drawn key={d} d={d} progress={state.purkinje} opacity={state.ventPathOpacity} className={s.impulseThin} />
        ))}

        {/* Узлы */}
        <circle cx={104} cy={76} r={9 + 12 * state.saPulse} className={s.glow} style={{ opacity: 0.4 * state.saPulse + 0.18 * state.saCharge }} />
        <ellipse cx={104} cy={76} rx={9} ry={6.5} className={s.node} />
        <circle cx={153} cy={138} r={8 + 9 * state.av} className={s.glow} style={{ opacity: 0.4 * state.av }} />
        <ellipse cx={153} cy={138} rx={7.5} ry={5.5} className={s.node} />

        {CHAMBERS.map((c) => (
          <text key={c.t} x={c.x} y={c.y} textAnchor="middle" className={on(c.part) ? s.chamberOn : s.chamberText}>
            {c.t}
          </text>
        ))}
      </g>

      {/* Подписи */}
      {LABELS.map((l, i) => {
        const a = on(l.part);
        const lx = l.anchor === 'end' ? l.x + 4 : l.x - 4;
        const ly = l.y + (l.lines.length - 1) * 7 - 4;
        return (
          <g key={i} className={a ? s.labelOn : s.label}>
            <line x1={lx} y1={ly} x2={l.to[0]} y2={l.to[1]} className={s.leader} />
            <circle cx={l.to[0]} cy={l.to[1]} r={2.2} className={s.leaderDot} />
            <text x={l.x} y={l.y} textAnchor={l.anchor}>
              {l.lines.map((ln, j) => (
                <tspan key={j} x={l.x} dy={j === 0 ? 0 : 15}>
                  {ln}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
