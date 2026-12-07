import { useMemo, useState, type ReactNode } from 'react';
import { buildLeadBeats, generate, getPreset } from '../../ecg';
import { Norm } from '../lesson/LessonKit';
import { EcgStrip, WAVE_META, type WaveKey } from '../ecg/EcgStrip';
import type { NormKey } from '../../content/norms';
import s from './ComplexAnatomy.module.css';

type Element = 'P' | 'PQseg' | 'PQ' | 'Q' | 'R' | 'S' | 'QRS' | 'ST' | 'T' | 'QT' | 'RR';

interface Info {
  name: string;
  reflects: ReactNode;
  measure?: ReactNode;
  norms: NormKey[];
  pathology: string;
  highlight: WaveKey[];
  marker?: 'q' | 'r' | 's';
}

const INFO: Record<Element, Info> = {
  P: {
    name: 'Зубец P',
    reflects: 'Возбуждение (деполяризацию) предсердий: восходящая часть — правое предсердие, нисходящая — левое.',
    norms: ['pDur', 'pAmp', 'pPolarity'],
    pathology: 'Гипертрофия (дилатация) предсердий, эктопические ритмы',
    highlight: ['P'],
  },
  PQseg: {
    name: 'Сегмент PQ',
    reflects: 'Задержку импульса в АВ-узле: от конца P до начала Q. Считается изолинией.',
    norms: [],
    pathology: 'Входит в интервал PQ — оценивается вместе с ним',
    highlight: ['PQseg'],
  },
  PQ: {
    name: 'Интервал PQ',
    reflects: 'Время проведения возбуждения по предсердиям и АВ-соединению до желудочков.',
    measure: 'От начала P до начала Q, а если Q нет — до начала R.',
    norms: ['pq'],
    pathology: 'АВ-блокада (удлинение), синдром WPW и CLC (укорочение)',
    highlight: ['P', 'PQ'],
  },
  Q: {
    name: 'Зубец Q',
    reflects: 'Возбуждение межжелудочковой перегородки. Первый отрицательный зубец комплекса QRS перед R.',
    norms: ['q'],
    pathology: 'Инфаркт миокарда (патологический Q)',
    highlight: ['QRS'],
    marker: 'q',
  },
  R: {
    name: 'Зубец R',
    reflects: 'Почти полное возбуждение желудочков (верхушка и основная масса миокарда). В отведениях от конечностей определяет ЭОС.',
    norms: ['r', 'transition'],
    pathology: 'Гипертрофия желудочков, инфаркт миокарда',
    highlight: ['QRS'],
    marker: 'r',
  },
  S: {
    name: 'Зубец S',
    reflects: 'Возбуждение базальных отделов — окончание возбуждения желудочков. Отрицательный зубец после R.',
    norms: ['s'],
    pathology: 'Гипертрофия желудочков, блокады ножек пучка Гиса',
    highlight: ['QRS'],
    marker: 's',
  },
  QRS: {
    name: 'Комплекс QRS',
    reflects: 'Деполяризацию желудочков.',
    measure: 'От начала Q до конца S.',
    norms: ['qrs'],
    pathology: 'Блокады ножек пучка Гиса, гипертрофия желудочков, желудочковые ритмы',
    highlight: ['QRS'],
  },
  ST: {
    name: 'Сегмент ST',
    reflects: 'Полный охват желудочков возбуждением: разность потенциалов равна нулю, поэтому ST лежит на изолинии.',
    measure: 'От конца S до начала T.',
    norms: ['st'],
    pathology: 'Инфаркт миокарда, ишемия (ИБС)',
    highlight: ['ST'],
  },
  T: {
    name: 'Зубец T',
    reflects: 'Реполяризацию (восстановление) желудочков.',
    norms: ['tAmp'],
    pathology: 'Инфаркт миокарда, ишемия (ИБС), гипертрофия с перегрузкой',
    highlight: ['T'],
  },
  QT: {
    name: 'Интервал QT (QRST)',
    reflects: 'Электрическую систолу желудочков: деполяризацию + реполяризацию.',
    measure: 'От начала Q до конца T.',
    norms: ['qt'],
    pathology: 'Зависит от ЧСС: чем чаще ритм, тем короче QT',
    highlight: ['QRS', 'T', 'QT'],
  },
  RR: {
    name: 'Интервал R-R',
    reflects: 'Длительность одного сердечного цикла. По нему считают ЧСС и оценивают регулярность.',
    measure: 'Между вершинами соседних зубцов R.',
    norms: ['rrNormal', 'rrRegular'],
    pathology: 'Тахи- и брадикардия, нерегулярный ритм (аритмии)',
    highlight: ['RR'],
  },
};

const ORDER: Element[] = ['P', 'PQseg', 'PQ', 'Q', 'R', 'S', 'QRS', 'ST', 'T', 'QT', 'RR'];

/** Интерактивная «анатомия» комплекса PQRST: выбираете элемент — он подсвечивается, справа — что отражает и норма. */
export function ComplexAnatomy({ initial = 'P' }: { initial?: Element }) {
  const [el, setEl] = useState<Element>(initial);
  const preset = getPreset('normal');
  const { start, qrsOn } = useMemo(() => {
    const rec = generate(preset, { duration: 4 });
    const b = rec.beats.find((x) => (x.pOn ?? 0) > 0.25)!;
    return { start: b.pOn! - 0.12, qrsOn: b.qrsOn! };
  }, [preset]);
  const waves = useMemo(() => buildLeadBeats(preset.morph).beats.II.qrs, [preset]);
  const info = INFO[el];

  const markerT = (() => {
    if (!info.marker) return null;
    const pick = info.marker === 'q' ? waves.find((w) => w.a < 0 && w.c < 0.03) : info.marker === 'r' ? waves.reduce((b, w) => (w.a > b.a ? w : b)) : [...waves].reverse().find((w) => w.a < 0 && w.c > 0.04);
    return pick ? { t: qrsOn + pick.c, a: pick.a } : null;
  })();

  return (
    <div className={s.root}>
      <div className={s.chips} role="radiogroup" aria-label="Элемент ЭКГ">
        {ORDER.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={el === k}
            className={`${s.chip} ${el === k ? s.on : ''}`}
            onClick={() => setEl(k)}
            style={el === k ? { ['--chip' as string]: chipColor(k) } : undefined}
          >
            {INFO[k].name.replace('Зубец ', '').replace('Интервал ', '').replace('Комплекс ', '').replace('Сегмент ', 'сегм. ')}
          </button>
        ))}
      </div>

      <EcgStrip
        preset={preset}
        lead="II"
        start={start}
        duration={1.15}
        speed={50}
        highlight={info.highlight}
        highlightBeat={0}
        calibration={false}
        hideNote
        range={[-0.5, 1.4]}
        ariaLabel={`Один комплекс в отведении II, выделен элемент: ${info.name}`}
        overlay={(g) =>
          markerT ? (
            <g>
              <circle cx={g.x(markerT.t)} cy={g.y(markerT.a * 1.02)} r={g.px(5)} fill="var(--wave-qrs)" />
              <text x={g.x(markerT.t) + g.px(9)} y={g.y(markerT.a) + (markerT.a < 0 ? g.px(16) : -g.px(4))} fontSize={g.px(16)} fontWeight={700} fill="var(--wave-qrs-text)">
                {info.marker!.toUpperCase()}
              </text>
            </g>
          ) : null
        }
      />

      <div className={s.card} aria-live="polite">
        <h3 className={s.name}>{info.name}</h3>
        <dl className={s.dl}>
          <div>
            <dt>Отражает</dt>
            <dd>{info.reflects}</dd>
          </div>
          {info.measure && (
            <div>
              <dt>Как измерять</dt>
              <dd>{info.measure}</dd>
            </div>
          )}
          <div>
            <dt>Какую патологию «показывает»</dt>
            <dd>{info.pathology}</dd>
          </div>
        </dl>
        {info.norms.length > 0 && (
          <div className={s.norms}>
            {info.norms.map((k) => (
              <Norm key={k} k={k} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function chipColor(k: Element) {
  const map: Partial<Record<Element, WaveKey>> = { P: 'P', PQseg: 'PQseg', PQ: 'PQ', Q: 'QRS', R: 'QRS', S: 'QRS', QRS: 'QRS', ST: 'ST', T: 'T', QT: 'QT', RR: 'RR' };
  return WAVE_META[map[k] ?? 'QRS'].color;
}
