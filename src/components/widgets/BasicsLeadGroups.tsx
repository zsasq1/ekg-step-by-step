/**
 * 12-канальная ЭКГ нормы с подсветкой групп отведений: по типу, по отделам сердца (чек-лист) и по стенкам ЛЖ (методичка).
 */
import { useState, type ReactNode } from 'react';
import type { LeadName } from '../../ecg';
import { Ecg12Lead } from '../ecg/Ecg12Lead';
import sh from './BasicsShared.module.css';
import s from './BasicsLeadGroups.module.css';

interface Group {
  id: string;
  label: string;
  leads: LeadName[];
  text: ReactNode;
}

const ROWS: Array<{ title: string; groups: Group[] }> = [
  {
    title: 'По типу',
    groups: [
      {
        id: 'std',
        label: 'Стандартные',
        leads: ['I', 'II', 'III'],
        text: 'Двухполюсные отведения от конечностей: I — правая и левая руки, II — правая рука и левая нога, III — левая рука и левая нога. Вместе образуют треугольник Эйнтховена.',
      },
      {
        id: 'aug',
        label: 'Усиленные',
        leads: ['aVR', 'aVL', 'aVF'],
        text: 'Однополюсные отведения от конечностей: активный электрод на правой руке, левой руке или левой ноге. aVL сходно с I, aVF — со II и III (чек-лист).',
      },
      {
        id: 'chest',
        label: 'Грудные',
        leads: ['V1', 'V2', 'V3', 'V4', 'V5', 'V6'],
        text: 'Однополюсные отведения с грудной клетки — «смотрят» на сердце в горизонтальной плоскости. R растёт от V1 к V4, S уменьшается; переходная зона — V3 (методичка, с. 89).',
      },
    ],
  },
  {
    title: 'Отделы сердца (чек-лист)',
    groups: [
      { id: 'right', label: 'Правые', leads: ['III', 'aVF', 'V1', 'V2'], text: 'Правые отделы сердца: III, aVF, V1, V2 — так в печатной таблице чек-листа.' },
      {
        id: 'left',
        label: 'Левые',
        leads: ['I', 'aVR', 'aVL', 'V5', 'V6'],
        text: 'Левые отделы: I, aVR, aVL, V5, V6 — так в печатной таблице чек-листа. Обратите внимание: в рукописной пометке aVR отнесён к правым отделам.',
      },
      { id: 'trans', label: 'Переходные', leads: ['II', 'V3', 'V4'], text: 'Переходные: II, V3, V4. В рукописной пометке II — «все отделы сердца», V3 — межжелудочковая перегородка, V4 — верхушка.' },
    ],
  },
  {
    title: 'Стенки ЛЖ (методичка, табл. 7)',
    groups: [
      { id: 'inf', label: 'Нижняя', leads: ['II', 'III', 'aVF'], text: 'Нижняя стенка: II, III, aVF — здесь ищут признаки нижнего инфаркта (методичка, с. 110).' },
      { id: 'lat', label: 'Боковая', leads: ['I', 'aVL', 'V5', 'V6'], text: 'Боковая стенка: I, aVL, V5–V6 (методичка, с. 110). В пометке чек-листа: I, aVL — высокие боковые отделы.' },
      { id: 'ant', label: 'Передняя и перегородка', leads: ['V1', 'V2', 'V3', 'V4'], text: 'Передняя стенка — V2–V4, передне-перегородочная область — V1–V4 (методичка, с. 109).' },
    ],
  },
];

const ALL = ROWS.flatMap((r) => r.groups);

export function BasicsLeadGroups({ initial = 'std' }: { initial?: string }) {
  const [gid, setGid] = useState(initial);
  const g = ALL.find((x) => x.id === gid) ?? ALL[0];
  return (
    <div className={s.root}>
      <div className={s.rows} role="radiogroup" aria-label="Группа отведений">
        {ROWS.map((r) => (
          <div key={r.title} className={sh.chipGroup}>
            <span className={sh.chipGroupLabel}>{r.title}</span>
            <div className={sh.chips}>
              {r.groups.map((x) => (
                <button key={x.id} type="button" role="radio" aria-checked={x.id === gid} className={`${sh.chip} ${x.id === gid ? sh.chipOn : ''}`} onClick={() => setGid(x.id)}>
                  {x.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className={s.desc} aria-live="polite">
        <strong>{g.leads.join(', ')}.</strong> {g.text}
      </p>
      <Ecg12Lead preset="normal" highlight={[{ leads: g.leads, tone: 'focus', label: g.label }]} />
    </div>
  );
}
