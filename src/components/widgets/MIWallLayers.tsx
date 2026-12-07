/**
 * MIWallLayers — где в стенке некроз и почему от этого зависит зубец Q.
 * Методичка, с. 108, 110–111: ИМ с Q (крупноочаговый), субэндокардиальный и интрамуральный ИМ без Q.
 */
import { useId, useState, type ReactNode } from 'react';
import { SegmentedControl } from '../ui/SegmentedControl';
import { MIBeatStrip } from './MIMiniStrips';
import s from './MIWallLayers.module.css';

type Kind = 'q' | 'subendo' | 'intramural';

const INFO: Record<Kind, { tab: string; title: string; preset: string; lead: 'V3' | 'V4' | 'V5'; where: ReactNode; why: ReactNode; q: string; st: string; t: string }> = {
  q: {
    tab: 'С зубцом Q',
    title: 'ИМ с зубцом Q (крупноочаговый)',
    preset: 'mi-anterior-acute',
    lead: 'V4',
    where: 'Некроз захватывает толщу стенки под электродом.',
    why: 'Мёртвая ткань не возбуждается. Электрод смотрит сквозь «окно» некроза и видит возбуждение, которое уходит от него, — появляется патологический Q или QS.',
    q: 'патологический Q (Qr) или QS',
    st: 'в острой стадии поднят дугой выпуклостью кверху',
    t: 'формируется отрицательный',
  },
  subendo: {
    tab: 'Субэндокардиальный',
    title: 'Субэндокардиальный ИМ (без Q)',
    preset: 'mi-non-q',
    lead: 'V5',
    where: 'Тонкий слой у эндокарда левого желудочка.',
    why: 'Возбуждение очень быстро проходит субэндокардиальные отделы, поэтому патологический Q над зоной инфаркта не успевает зарегистрироваться. QRS не изменён.',
    q: 'нет, QRS не изменён',
    st: 'снижен ниже изолинии дугой, обращённой выпуклостью книзу',
    t: 'в методичке не описан — главный признак здесь ST',
  },
  intramural: {
    tab: 'Интрамуральный',
    title: 'Интрамуральный ИМ (без Q)',
    preset: 'mi-non-q-intramural',
    lead: 'V3',
    where: 'В толще стенки: не доходит ни до эндокарда, ни до эпикарда.',
    why: 'Возбуждение обходит зону инфаркта с разных сторон, поэтому патологический Q не появляется. Видна трансмуральная зона ишемии.',
    q: 'нет',
    st: 'на изолинии',
    t: 'отрицательный, симметричный, островершинный («коронарный»)',
  },
};

function Wall({ kind }: { kind: Kind }) {
  const id = useId().replace(/:/g, '');
  const label = `Срез стенки левого желудочка: ${INFO[kind].where}`;
  // Фронт возбуждения: от эндокарда (низ) к эпикарду (верх)
  const arrows = kind === 'q' ? [40, 70, 230, 260] : kind === 'intramural' ? [40, 75, 100, 200, 225, 260] : [40, 80, 120, 160, 200, 240, 270];
  return (
    <svg viewBox="0 0 310 190" className={s.wall} role="img" aria-label={label}>
      <defs>
        <marker id={`${id}-ah`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 Z" fill="var(--accent)" />
        </marker>
      </defs>
      {/* электрод */}
      <g>
        <rect x="139" y="4" width="32" height="16" rx="8" className={s.electrode} />
        <text x="185" y="16" className={s.small}>
          электрод
        </text>
      </g>
      <text x="8" y="40" className={s.small}>
        эпикард
      </text>
      <text x="8" y="182" className={s.small}>
        эндокард
      </text>
      <rect x="8" y="46" width="294" height="120" rx="12" className={s.myo} />
      {kind === 'q' && <rect x="105" y="46" width="100" height="120" className={s.necrosis} />}
      {kind === 'subendo' && <rect x="40" y="140" width="230" height="26" rx="6" className={s.necrosis} />}
      {kind === 'intramural' && <ellipse cx="155" cy="106" rx="44" ry="26" className={s.necrosis} />}
      {kind === 'intramural' && (
        <>
          <path d="M120 156 C110 120 110 92 128 66" className={s.flow} markerEnd={`url(#${id}-ah)`} />
          <path d="M190 156 C200 120 200 92 182 66" className={s.flow} markerEnd={`url(#${id}-ah)`} />
        </>
      )}
      {arrows.map((x) => (
        <line key={x} x1={x} y1={kind === 'subendo' && x > 40 && x < 270 ? 140 : 160} x2={x} y2={58} className={s.flow} markerEnd={`url(#${id}-ah)`} />
      ))}
      <text x="155" y={kind === 'subendo' ? 158 : kind === 'intramural' ? 110 : 112} textAnchor="middle" className={s.nText}>
        некроз
      </text>
    </svg>
  );
}

/** Три варианта расположения некроза и ЭКГ над ним. */
export function MIWallLayers() {
  const [kind, setKind] = useState<Kind>('subendo');
  const it = INFO[kind];
  return (
    <div className={s.root}>
      <SegmentedControl label="Где некроз" value={kind} onChange={setKind} options={(Object.keys(INFO) as Kind[]).map((k) => ({ value: k, label: INFO[k].tab }))} />
      <div className={s.body}>
        <figure className={s.fig}>
          <Wall kind={kind} />
          <figcaption className={s.legend}>
            <span>
              <span className={`${s.sw} ${s.swN}`} aria-hidden="true" /> некроз
            </span>
            <span>
              <span className={`${s.sw} ${s.swF}`} aria-hidden="true" /> путь возбуждения
            </span>
          </figcaption>
        </figure>
        <div className={s.ecg}>
          <MIBeatStrip it={{ title: it.title, preset: it.preset, lead: it.lead, highlight: ['QRS', 'ST', 'T'] }} />
          <div className={s.leadNote}>
            Отведение {it.lead} над зоной инфаркта · 50 мм/с · схема
          </div>
        </div>
      </div>
      <div className={s.card} aria-live="polite">
        <h3 className={s.title}>{it.title}</h3>
        <p className={s.where}>{it.where}</p>
        <p>{it.why}</p>
        <dl className={s.dl}>
          <div>
            <dt>Зубец Q</dt>
            <dd>{it.q}</dd>
          </div>
          <div>
            <dt>Сегмент ST</dt>
            <dd>{it.st}</dd>
          </div>
          <div>
            <dt>Зубец T</dt>
            <dd>{it.t}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
