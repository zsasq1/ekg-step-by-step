/**
 * AlgoPacemakerSwitch — откуда идёт ритм: синусовый, предсердный, узловой, желудочковый.
 * Две плёнки (II и aVR) + карточка признаков по методичке (с. 90, 95–96). Пресеты собраны из нормы + построителей ритма.
 */
import { ArrowRight } from '@phosphor-icons/react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { atrialRhythm, getPreset, idioventricular, junctional, type Preset } from '../../ecg';
import { EcgStrip, type WaveKey } from '../ecg/EcgStrip';
import { Norm } from '../lesson/LessonKit';
import { SegmentedControl } from '../ui/SegmentedControl';
import a from './AlgoShared.module.css';
import s from './AlgoPacemakerSwitch.module.css';

type Src = 'sinus' | 'atrial' | 'junctional' | 'ventricular';
const N = getPreset('normal');
const mk = (id: string, title: string, rhythm: Preset['rhythm'], hr: [number, number], rhythmSource: Preset['meta']['rhythmSource']): Preset => ({
  ...N,
  id: `algo-src-${id}`,
  title,
  rhythm,
  meta: { ...N.meta, hr, rhythmSource, conclusion: '' },
});

const SOURCES: Record<Src, { label: string; preset: Preset; highlight: WaveKey[]; where: string; signs: ReactNode[]; rate: ReactNode }> = {
  sinus: {
    label: 'Синусовый',
    preset: N,
    highlight: ['P', 'PQ'],
    where: 'синоатриальный узел — водитель ритма в норме',
    signs: ['зубец P есть и стоит перед каждым QRS', 'P (+) во II и (−) в aVR', 'P одинаковой формы в одном отведении', 'PQ постоянный, 0,12–0,20 с'],
    rate: <Norm k="hr" inline />,
  },
  atrial: {
    label: 'Предсердный',
    preset: mk('atrial', 'Предсердный ритм', atrialRhythm({ rate: 56 }), [54, 58], 'atrial'),
    highlight: ['P', 'PQ'],
    where: 'эктопический очаг в предсердиях',
    signs: ['P (+) или (−) — отрицательный при очаге в нижних отделах предсердий', 'PQ укорочен (< 0,12 с)', 'QRS не изменён'],
    rate: <Norm k="atrialRate" inline />,
  },
  junctional: {
    label: 'Узловой',
    preset: mk('junctional', 'Узловой ритм', junctional({ rate: 50, pPosition: 'before' }), [48, 52], 'junctional'),
    highlight: ['P'],
    where: 'АВ-узел (водитель ритма II порядка)',
    signs: ['P (−) перед QRS — верхняя часть узла; P на QRS — средняя; P (−) после QRS — нижняя', 'QRS не изменён'],
    rate: <Norm k="junctionalRate" inline />,
  },
  ventricular: {
    label: 'Желудочковый',
    preset: mk('ventricular', 'Идиовентрикулярный ритм', idioventricular({ rate: 36 }), [34, 38], 'ventricular'),
    highlight: ['QRS'],
    where: 'желудочки (водитель ритма III порядка)',
    signs: ['зубца P нет', 'QRS расширены и деформированы: сначала возбуждается желудочек с очагом, затем другой'],
    rate: <Norm k="ventricularRate" inline />,
  },
};

export function AlgoPacemakerSwitch() {
  const [src, setSrc] = useState<Src>('sinus');
  const it = SOURCES[src];
  return (
    <div className={a.stack}>
      <SegmentedControl
        label="Водитель ритма"
        value={src}
        onChange={setSrc}
        options={(Object.keys(SOURCES) as Src[]).map((k) => ({ value: k, label: SOURCES[k].label }))}
      />
      <div className={s.strips}>
        {(['II', 'aVR'] as const).map((lead) => (
          <EcgStrip
            key={`${src}-${lead}`}
            preset={it.preset}
            lead={lead}
            start={0.3}
            duration={3.2}
            range={[-1.2, 1.4]}
            highlight={it.highlight}
            labels={false}
            hideNote={lead === 'II'}
            ariaLabel={`${it.label} ритм, отведение ${lead}`}
          />
        ))}
      </div>
      <div className={a.card} aria-live="polite">
        <h3 className={a.cardTitle}>{it.label} ритм</h3>
        <p className={a.muted}>Источник: {it.where}. ЧСС: {it.rate}.</p>
        <ul className={s.signs}>
          {it.signs.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
        {src !== 'sinus' && (
          <Link to="/lesson/ectopic-rhythms" className={s.more}>
            Подробнее — урок «Эктопические ритмы» <ArrowRight size={16} aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  );
}
