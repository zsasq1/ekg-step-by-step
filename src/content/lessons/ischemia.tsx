/**
 * Урок «Ишемия и стенокардия» (модуль 6).
 * Источники: методичка, с. 107–108 (ЭКГ-признаки стенокардии, рисунки суб-эндо/эпикардиальной ишемии, формы депрессии ST),
 * чек-лист, стр. 12 (ишемия: варианты T, локализация).
 */
import { Ecg12Lead } from '../../components/ecg/Ecg12Lead';
import { Compare, Criteria, KeyIdea, Lead, Norm, NormTable, Section, Src, Sub } from '../../components/lesson/LessonKit';
import { Callout } from '../../components/ui/Callout';
import { MiniQuiz } from '../../components/ui/MiniQuiz';
import { MIBeatStrip, MIMiniStrips } from '../../components/widgets/MIMiniStrips';
import { getPreset, type MorphParams, type Preset } from '../../ecg';
import { pointedT } from '../../ecg/presets/ischemia';

/** Варианты на базе нормальной ЭКГ: меняем только отведение V3/V5. */
const variant = (id: string, title: string, morph: MorphParams, base = 'normal'): Preset => {
  const b = getPreset(base);
  return { ...b, id, title, morph: { ...b.morph, ...morph } };
};

const T_VARIANTS: Preset[] = [
  variant('isch-t-neg', 'равносторонний острый отрицательный T', { leadOverrides: { V3: { t: pointedT(-0.45) } } }),
  variant('isch-t-pos', 'равносторонний острый положительный T', { leadOverrides: { V3: { t: pointedT(0.9) } } }),
  variant('isch-t-bi1', 'двухфазный T (+ −)', { ischemia: [{ leads: ['V3'], t: 0.28, tShape: 'biphasicPosNeg' }] }),
  variant('isch-t-bi2', 'двухфазный T (− +)', { ischemia: [{ leads: ['V3'], t: 0.28, tShape: 'biphasicNegPos' }] }),
  variant('isch-t-flat', 'сглаженный отрицательный T', { ischemia: [{ leads: ['V3'], t: -0.05, tShape: 'flat' }] }),
  variant('isch-st-dep', 'депрессия ST', { ischemia: [{ leads: ['V3'], st: -0.18, stShape: 'horizontal' }] }),
];

const DOWNSLOPING: Preset = (() => {
  const b = getPreset('angina-st-depression');
  return {
    ...b,
    id: 'angina-st-downsloping',
    title: 'Стенокардия: косонисходящая депрессия ST',
    morph: { ...b.morph, ischemia: [{ leads: ['V4', 'V5', 'V6'], st: -0.28, stShape: 'downsloping' }] },
  };
})();

export default function Lesson() {
  return (
    <>
      <Lead>
        Ишемия — это несоответствие между потребностью миокарда в кислороде и его доставкой с коронарным кровотоком. Клетки живы, поэтому QRS
        не меняется. Страдает восстановление — и на ЭКГ меняется то, что его отражает: <strong>сегмент ST</strong> и <strong>зубец T</strong>.
      </Lead>

      <Section id="why" title="Почему ишемия видна по ST и T">
        <p>
          Зубец T отражает реполяризацию — восстановление желудочков, сегмент ST — время, когда желудочки полностью возбуждены. Обоим процессам
          нужна энергия, и при нехватке кислорода они нарушаются первыми. Возбуждение (QRS) при этом проходит как обычно: клетки не погибли.
        </p>
        <Callout kind="why">
          <p>
            В норме T направлен туда же, куда R, — положительный и асимметричный. Если ишемия расположена <strong>под эндокардом</strong>, T
            остаётся положительным, но становится высоким, симметричным и островершинным. Если ишемия <strong>под эпикардом</strong> —
            ближе к электроду, — направление восстановления меняется, и T становится отрицательным <Src page={107} />.
          </p>
        </Callout>
        <Callout kind="mnemonic">
          <p>
            <strong>«Эндо — плюс, эпи — минус».</strong> Субэндокардиальная ишемия — T(+), высокий и острый; субэпикардиальная — T(−),
            симметричный. Оба — «коронарные»: равнобедренные и островершинные.
          </p>
        </Callout>
      </Section>

      <Section id="criteria" title="ЭКГ-признаки стенокардии">
        <Criteria
          title="Признаки стенокардии (ишемии)"
          source="методичка, с. 107"
          items={[
            <>
              депрессия сегмента ST: <Norm k="anginaSt" inline /> (положительной или отрицательной)
            </>,
            'аномальные зубцы T: большая амплитуда, симметричность, островершинность',
            'полярность T зависит от места ишемии: при субэндокардиальной — положительные, при субэпикардиальной — отрицательные',
            'QRS не изменён, патологического Q нет',
          ]}
        />
      </Section>

      <Section id="t-wave" title="Зубец T: субэндокардиальная и субэпикардиальная ишемия">
        <Compare
          items={[
            {
              title: 'Субэндокардиальная ишемия',
              tone: 'heart',
              children: (
                <>
                  <MIBeatStrip it={{ title: '', preset: 'subendocardial-ischemia', lead: 'V3', highlight: ['T'] }} />
                  <p>T высокий, симметричный, островершинный, положительный.</p>
                </>
              ),
            },
            {
              title: 'Субэпикардиальная ишемия',
              tone: 'accent',
              children: (
                <>
                  <MIBeatStrip it={{ title: '', preset: 'subepicardial-ischemia', lead: 'V3', highlight: ['T'] }} />
                  <p>T отрицательный, симметричный, островершинный.</p>
                </>
              ),
            },
          ]}
        />
        <Sub>Сравните с нормой</Sub>
        <p>
          Нормальный T — туповершинный и асимметричный: подъём пологий, спуск круче. Амплитуда в норме: <Norm k="tAmp" inline />. При ишемии
          главное — не столько высота, сколько форма: T становится «равнобедренным» и острым.
        </p>
        <MIMiniStrips
          items={[
            { title: 'Норма', preset: 'normal', lead: 'V3', highlight: ['T'], note: 'асимметричный, туповершинный' },
            { title: 'Субэндокардиальная ишемия', preset: 'subendocardial-ischemia', lead: 'V3', highlight: ['T'], note: 'высокий, симметричный, острый' },
            { title: 'Субэпикардиальная ишемия', preset: 'subepicardial-ischemia', lead: 'V3', highlight: ['T'], note: 'отрицательный, симметричный' },
          ]}
        />
        <Ecg12Lead
          preset="subendocardial-ischemia"
          highlight={[{ leads: ['V2', 'V3', 'V4'], tone: 'direct', label: 'Высокие «коронарные» T' }]}
          caption="Субэндокардиальная ишемия передней стенки: высокие, симметричные, островершинные T в V2–V4. ST на изолинии, Q нет."
        />
        <Ecg12Lead
          preset="subepicardial-ischemia"
          highlight={[{ leads: ['V2', 'V3', 'V4'], tone: 'direct', label: 'Отрицательные симметричные T' }]}
          caption="Субэпикардиальная ишемия передней стенки: отрицательные симметричные островершинные T в V2–V4."
        />
        <Callout kind="source">
          <p>
            В чек-листе (стр. 12) ишемия не делится на суб-эндо- и субэпикардиальную. Перечислены варианты зубца T при ишемии: равносторонний
            острый отрицательный, равносторонний острый положительный, двухфазный (+− или −+), сглаженный отрицательный — и депрессия
            сегмента ST.
          </p>
        </Callout>
        <MIMiniStrips items={T_VARIANTS.map((p) => ({ title: p.title, preset: p, lead: 'V3' as const }))} />
      </Section>

      <Section id="st" title="Депрессия ST при стенокардии">
        <p>
          Второй признак — сегмент ST уходит ниже изолинии. Критерий методички — <Norm k="anginaSt" inline />: при повторной записи
          депрессия углубляется или уходит, поэтому ЭКГ при подозрении на стенокардию сравнивают в динамике. В методичке показаны две формы
          депрессии <Src page={108} />:
        </p>
        <Compare
          items={[
            {
              title: 'Горизонтальная депрессия ST',
              tone: 'accent',
              children: <MIBeatStrip it={{ title: '', preset: 'angina-st-depression', lead: 'V5', highlight: ['ST'] }} />,
            },
            {
              title: 'Косонисходящая депрессия ST',
              tone: 'accent',
              children: <MIBeatStrip it={{ title: '', preset: DOWNSLOPING, lead: 'V5', highlight: ['ST'] }} />,
            },
          ]}
        />
        <Ecg12Lead
          preset="angina-st-depression"
          highlight={[{ leads: ['V4', 'V5', 'V6'], tone: 'direct', label: 'Горизонтальная депрессия ST' }]}
          caption="Депрессия ST до 2 мм в V4–V6, T положительный, QRS не изменён. Нужна динамика: повторить ЭКГ."
        />
        <p>
          Локализацию ишемии определяют так же, как локализацию инфаркта, — по группе отведений, где видны изменения (чек-лист, стр. 12).
          Подробно — в уроке «Локализация ИМ».
        </p>
      </Section>

      <Section id="mistakes" title="Как не ошибиться">
        <Callout kind="important">
          <ul>
            <li>
              <strong>Смотрите на форму T, а не только на высоту.</strong> Ишемический T — симметричный и островершинный; нормальный —
              асимметричный и туповершинный.
            </li>
            <li>
              <strong>Не всякий отрицательный T — ишемия.</strong> В aVR T отрицательный в норме; в III (при горизонтальной оси) и в aVL (при
              вертикальной) отрицательный T может быть вариантом нормы <Src page={89} />.
            </li>
            <li>
              <strong>Небольшое смещение ST бывает и в норме</strong> — допустимые пределы в таблице ниже. Для стенокардии нужна депрессия больше
              1 мм и её динамика.
            </li>
            <li>
              <strong>Ишемия не даёт патологического Q.</strong> Q — признак некроза, то есть инфаркта.
            </li>
            <li>
              <strong>Одна ЭКГ не отличает субэпикардиальную ишемию от интрамурального ИМ без Q</strong> — у обоих отрицательный «коронарный»
              T. Решают клиника и динамика.
            </li>
          </ul>
        </Callout>
        <KeyIdea>Ишемия — это ST и T при нормальном QRS. Эндо — T вверх, эпи — T вниз.</KeyIdea>
        <NormTable keys={['anginaSt', 'st', 'tAmp']} title="Нормы и пороги" />
      </Section>

      <MiniQuiz
        id="ischemia"
        questions={[
          {
            q: 'В V2–V4 — высокие, симметричные, островершинные положительные T. ST на изолинии, Q нет. Что это по методичке?',
            options: ['Субэндокардиальная ишемия', 'Субэпикардиальная ишемия', 'Острейшая стадия ИМ', 'Норма'],
            correct: 0,
            explain: 'При субэндокардиальной ишемии T положительный, высокий, симметричный и островершинный.',
            media: <MIBeatStrip it={{ title: '', preset: 'subendocardial-ischemia', lead: 'V3' }} />,
          },
          {
            q: 'Какой зубец T характерен для субэпикардиальной ишемии?',
            options: ['Высокий положительный асимметричный', 'Отрицательный симметричный островершинный', 'Двугорбый', 'T не меняется'],
            correct: 1,
            explain: 'Субэпикардиальная ишемия — отрицательный, симметричный, островершинный («коронарный») T.',
          },
          {
            q: 'Какая депрессия ST — признак стенокардии по методичке?',
            options: ['Любая, даже 0,5 мм в V5–V6', 'Более 1 мм от изолинии, с динамикой в ближайшие часы', 'Только косовосходящая', 'Депрессия с патологическим Q'],
            correct: 1,
            explain: 'Депрессия ST > 1 мм с динамикой (положительной или отрицательной). Депрессия до 0,5 мм в V5–V6 допустима в норме.',
            media: <MIBeatStrip it={{ title: '', preset: 'angina-st-depression', lead: 'V5', highlight: ['ST'] }} />,
          },
          {
            q: 'Какие свойства делают зубец T «аномальным» при стенокардии?',
            options: ['Большая амплитуда', 'Симметричность', 'Островершинность', 'Асимметричная туповершинная форма'],
            correct: [0, 1, 2],
            explain: 'Методичка: большая амплитуда, симметричность, островершинность и полярность по месту ишемии. Асимметричный туповершинный T — норма.',
          },
          {
            q: 'Бывает ли при ишемии патологический зубец Q?',
            options: ['Да, всегда', 'Нет: Q — признак некроза, а при ишемии клетки живы', 'Только в aVR', 'Только при субэндокардиальной ишемии'],
            correct: 1,
            explain: 'Ишемия меняет ST и T. Патологический Q появляется при некрозе — это уже инфаркт.',
          },
        ]}
      />
    </>
  );
}
