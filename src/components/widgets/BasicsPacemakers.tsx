/**
 * «Кто ведёт ритм»: центры автоматизма I, II и III порядка и как выглядит ритм из каждого.
 * Пресеты собраны прямо здесь из построителей движка (sinus / junctional / idioventricular).
 */
import { useMemo, useState, type ReactNode } from 'react';
import { idioventricular, junctional, sinus, type Preset, type PresetMeta } from '../../ecg';
import { Norm } from '../lesson/LessonKit';
import { EcgStrip } from '../ecg/EcgStrip';
import sh from './BasicsShared.module.css';
import s from './BasicsPacemakers.module.css';

type Center = 'sa' | 'av' | 'v';

const META: PresetMeta = {
  rhythmSource: 'sinus',
  regular: true,
  hr: [70, 74],
  axis: 'normal',
  voltage: 'normal',
  hypertrophy: [],
  blocks: [],
  arrhythmias: [],
  conclusion: '',
  findings: [],
};

const PRESETS: Record<Center, Preset> = {
  sa: { id: 'basics-sa', title: 'Синусовый ритм', group: 'norm', morph: { axis: 50 }, rhythm: sinus({ rate: 72 }), keyLeads: ['II'], meta: META },
  av: {
    id: 'basics-av',
    title: 'Ритм из АВ-соединения',
    group: 'rhythm',
    morph: { axis: 50 },
    rhythm: junctional({ rate: 50, pPosition: 'before' }),
    keyLeads: ['II'],
    meta: { ...META, rhythmSource: 'junctional', hr: [48, 52] },
  },
  v: {
    id: 'basics-v',
    title: 'Ритм из желудочков',
    group: 'rhythm',
    morph: { axis: 50 },
    rhythm: idioventricular({ rate: 36 }),
    keyLeads: ['II'],
    meta: { ...META, rhythmSource: 'ventricular', hr: [34, 38] },
  },
};

const INFO: Record<Center, { order: string; name: string; rate: ReactNode; ecg: ReactNode; page: number; demo: number }> = {
  sa: {
    order: 'Центр I порядка',
    name: 'Синусовый узел',
    rate: <Norm k="hr" inline />,
    ecg: 'Положительный P во II перед каждым QRS, QRS узкий.',
    page: 90,
    demo: 72,
  },
  av: {
    order: 'Центр II порядка',
    name: 'АВ-соединение',
    rate: <Norm k="junctionalRate" inline />,
    ecg: 'P отрицательный (до QRS, на нём или после него), QRS не изменён — желудочки возбуждаются по обычному пути.',
    page: 95,
    demo: 50,
  },
  v: {
    order: 'Центр III порядка',
    name: 'Желудочки',
    rate: <Norm k="ventricularRate" inline />,
    ecg: 'Зубца P нет, QRS расширены и деформированы: сначала возбуждается желудочек с водителем ритма, затем другой.',
    page: 96,
    demo: 36,
  },
};

const CENTERS: { value: Center; label: string }[] = [
  { value: 'sa', label: 'СА-узел' },
  { value: 'av', label: 'АВ-соединение' },
  { value: 'v', label: 'Желудочки' },
];

export function BasicsPacemakers() {
  const [c, setC] = useState<Center>('sa');
  const preset = useMemo(() => PRESETS[c], [c]);
  const info = INFO[c];
  return (
    <div className={s.root}>
      <div className={sh.chips} role="radiogroup" aria-label="Водитель ритма">
        {CENTERS.map((x) => (
          <button key={x.value} type="button" role="radio" aria-checked={x.value === c} className={`${sh.chip} ${x.value === c ? sh.chipOn : ''}`} onClick={() => setC(x.value)}>
            {x.label}
          </button>
        ))}
      </div>
      <div className={sh.stripTight}>
        <EcgStrip preset={preset} lead="II" duration={6} start={0.3} range={[-1.2, 1.4]} hideNote ariaLabel={`${preset.title}, отведение II, 6 секунд.`} />
      </div>
      <div className={`${sh.card} ${s.card}`} aria-live="polite">
        <div className={s.order}>{info.order}</div>
        <h3 className={sh.cardTitle}>{info.name}</h3>
        <dl className={sh.dl}>
          <div>
            <dt>Частота импульсов</dt>
            <dd>
              {info.rate} <span className={s.demo}>· на плёнке — {info.demo} в мин</span>
            </dd>
          </div>
          <div>
            <dt>Как выглядит ритм</dt>
            <dd>
              {info.ecg} <span className={s.src}>Методичка, с. {info.page}</span>
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
