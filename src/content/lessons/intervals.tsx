/** Урок «Шаг 5. Зубцы и интервалы». Источники: методичка с. 88–89, 93, 95, 101–102, 104; чек-лист с. 3–4, 9. */
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Calipers } from '../../components/ecg/Calipers';
import { EcgStrip } from '../../components/ecg/EcgStrip';
import { Compare, Criteria, Interactive, KeyIdea, Lead, Norm, NormTable, Section, Src, Steps, Sub } from '../../components/lesson/LessonKit';
import { Callout } from '../../components/ui/Callout';
import { MiniQuiz } from '../../components/ui/MiniQuiz';
import { AlgoIntervalLab } from '../../components/widgets/AlgoIntervalLab';
import w from '../../components/widgets/AlgoShared.module.css';
import { generate, getPreset, sinus, type Preset } from '../../ecg';
import { fmtSec } from '../../ecg/measure';

const N = getPreset('normal');
const mk = (rate: number): Preset => ({ ...N, id: `algo-qt-${rate}`, rhythm: sinus({ rate }), meta: { ...N.meta, hr: [rate - 2, rate + 2], conclusion: '' } });
const QT60 = mk(60);
const QT110 = mk(110);

function firstBeat(p: Preset) {
  const rec = generate(p, { duration: 4 });
  const b = rec.beats.find((x) => (x.marks.pOn ?? -1) > 0.3)!.marks;
  return { start: b.pOn! - 0.1, qt: b.tOff! - b.qrsOn! };
}

export default function Lesson() {
  const q60 = useMemo(() => firstBeat(QT60), []);
  const q110 = useMemo(() => firstBeat(QT110), []);
  const demo = useMemo(() => firstBeat(N), []);

  return (
    <>
      <Lead>
        Шаг 5 — «микроскоп»: измеряем каждый зубец и интервал и сравниваем с нормой. Здесь важна аккуратность: разница между нормой и
        патологией — иногда одна маленькая клетка. Поможет калипер и правило: меряем от самого начала до самого конца элемента.
      </Lead>

      <Section id="where" title="Где мерить">
        <p>
          Характеристику зубцов и интервалов проводят чаще по <strong>II отведению</strong>; наличие патологического Q, положение ST,
          характеристику T и интервал R-R оценивают <strong>по всем отведениям</strong> <Src page={93} />. Чек-лист называет II отведение
          «результирующим» — именно в нём смотрят PQ при АВ-блокадах (с. 9).
        </p>
        <Callout kind="why">
          <p>
            Ось II отведения (+60°) почти совпадает и с направлением возбуждения предсердий, и с нормальной ЭОС. Поэтому во II отведении P
            положительный и хорошо виден, а QRS высокий — границы зубцов найти проще всего.
          </p>
        </Callout>
        <Sub>Как пользоваться калипером</Sub>
        <p>
          Поставьте одну ножку на начало элемента, другую — на конец. Над плёнкой — подпись с длительностью в секундах и миллиметрах. Ножки
          двигаются мышью, пальцем, стрелками на клавиатуре (0,01 с; с Shift — на большую клетку) и кнопками под плёнкой.
        </p>
        <Calipers
          preset="normal"
          lead="II"
          start={demo.start}
          duration={1.1}
          speed={50}
          speedControl
          highlight={['P', 'QRS', 'T']}
          highlightBeat={0}
          labels={false}
          caption="Попробуйте: измерьте длительность зубца P (синяя полоса) — по норме он не дольше 0,10 с."
        />
      </Section>

      <Section id="what" title="Что мерить и что это значит">
        <div className={w.scroll} role="region" aria-label="Таблица: элементы ЭКГ, нормы и клиническое значение отклонений" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Элемент</th>
                <th>Как мерить</th>
                <th>Норма</th>
                <th>Отклонение → о чём думать</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>P</td>
                <td>от начала до конца P</td>
                <td>
                  <Norm k="pDur" inline />; <Norm k="pAmp" inline />
                </td>
                <td>шире / выше → дилатация (гипертрофия) предсердий</td>
              </tr>
              <tr>
                <td>PQ</td>
                <td>от начала P до начала Q (или R)</td>
                <td>
                  <Norm k="pq" inline />
                </td>
                <td>&gt; 0,20 с → замедление АВ-проведения (АВ-блокада); &lt; 0,12 с → WPW, CLC, предсердный ритм</td>
              </tr>
              <tr>
                <td>QRS</td>
                <td>от начала Q до конца S</td>
                <td>
                  <Norm k="qrs" inline />
                </td>
                <td>0,10–0,12 с → неполная, &gt; 0,12 с → полная блокада ножки пучка Гиса</td>
              </tr>
              <tr>
                <td>Q</td>
                <td>глубина и ширина</td>
                <td>
                  <Norm k="q" inline />
                </td>
                <td>глубже 1/4 R или шире 0,03 с → патологический Q, некроз</td>
              </tr>
              <tr>
                <td>ST</td>
                <td>положение относительно изолинии</td>
                <td>
                  <Norm k="st" inline />
                </td>
                <td>подъём или депрессия → ишемия, повреждение</td>
              </tr>
              <tr>
                <td>T</td>
                <td>направление, амплитуда, форма</td>
                <td>совпадает по направлению с R (кроме aVR), асимметричный</td>
                <td>отрицательный, симметричный «коронарный» → ишемия</td>
              </tr>
              <tr>
                <td>QT</td>
                <td>от начала Q до конца T</td>
                <td>
                  <Norm k="qt" inline />
                </td>
                <td>оценивают с учётом ЧСС</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className={w.muted}>
          Нормы — методичка, с. 88–89; клиническое значение — с. 101–102, 104–105 и чек-лист, с. 4.
        </p>
        <Callout kind="important" title="Как не ошибиться">
          <ul>
            <li>Меряйте от самого начала до самого конца элемента — не от вершины до вершины.</li>
            <li>PQ включает сам зубец P: от начала P, а не от его конца (от конца P до Q — это сегмент PQ).</li>
            <li>Если Q нет, PQ меряют до начала R, а QRS — от начала R.</li>
            <li>На 50 мм/с всё вдвое шире — мерить точнее, но не забудьте, что 1 мм = 0,02 с.</li>
          </ul>
        </Callout>
      </Section>

      <Section id="practice" title="Практика: измерьте и оцените">
        <Interactive
          title="Калипер: PQ, QRS, QT"
          hint="Выберите плёнку и что измерить, поставьте ножки и нажмите «Проверить». Допуск ±0,02 с. Если не получается — «Показать эталон» поставит ножки точно на границы. После проверки — клиническая оценка."
        >
          <AlgoIntervalLab />
        </Interactive>
      </Section>

      <Section id="qt" title="QT зависит от ЧСС">
        <p>
          Интервал QT (QRST) — электрическая систола желудочков, в норме <Norm k="qt" inline /> <Src page={89} />. Чем чаще ритм, тем короче
          систола — и тем короче QT. Поэтому одно и то же значение QT при разной ЧСС оценивают по-разному.
        </p>
        <Compare
          items={[
            {
              title: 'ЧСС 60 в мин',
              tone: 'accent',
              children: (
                <EcgStrip
                  preset={QT60}
                  lead="II"
                  start={q60.start}
                  duration={1.2}
                  highlight={['QT']}
                  highlightBeat={0}
                  labels={false}
                  hideNote
                  range={[-0.6, 1.4]}
                  caption={<>QT ≈ <span className="num">{fmtSec(q60.qt)}</span></>}
                />
              ),
            },
            {
              title: 'ЧСС 110 в мин',
              tone: 'heart',
              children: (
                <EcgStrip
                  preset={QT110}
                  lead="II"
                  start={q110.start}
                  duration={1.2}
                  highlight={['QT']}
                  highlightBeat={0}
                  labels={false}
                  hideNote
                  range={[-0.6, 1.4]}
                  caption={<>QT ≈ <span className="num">{fmtSec(q110.qt)}</span></>}
                />
              ),
            },
          ]}
        />
        <Callout kind="source" title="Расхождение источников">
          <p>
            Методичка: QT до 0,40 с и «меняется от ЧСС». Чек-лист: QT &lt; 0,44 с (на схеме — 0,35–0,44 с). Помните, что граница условна и
            всегда смотрится вместе с частотой ритма.
          </p>
        </Callout>
      </Section>

      <Section id="clinical" title="Клиническая оценка — шаг 6">
        <p>
          Когда всё измерено, остаётся собрать находки в синдромы. Методичка выделяет четыре группы признаков <Src page={93} />:
        </p>
        <Steps
          items={[
            {
              title: 'Нарушения ритма и проводимости',
              children: (
                <>
                  ритм, ЧСС, PQ, ширина QRS — <Link to="/lesson/sinus-arrhythmias">нарушения ритма</Link>,{' '}
                  <Link to="/lesson/av-blocks">АВ-блокады</Link>, <Link to="/lesson/bundle-branch">блокады ножек</Link>
                </>
              ),
            },
            {
              title: 'Гипертрофия различных отделов сердца',
              children: (
                <>
                  P, амплитуда R и S в грудных отведениях, ось — <Link to="/lesson/atrial-enlargement">предсердия</Link>,{' '}
                  <Link to="/lesson/ventricular-hypertrophy">желудочки</Link>
                </>
              ),
            },
            {
              title: 'Коронарная недостаточность: ишемия, повреждение, некроз',
              children: (
                <>
                  T, ST, патологический Q — <Link to="/lesson/ischemia">ишемия</Link>, <Link to="/lesson/mi-stages">инфаркт миокарда</Link>
                </>
              ),
            },
            {
              title: 'Снижение амплитуды QRS',
              children: (
                <>
                  ПИКС, синдром поражения миокарда, перикарда — <Link to="/lesson/voltage">шаг 3</Link>
                </>
              ),
            },
          ]}
        />
        <Criteria
          title="Пример оценки по измерениям"
          items={[
            'PQ 0,28 с, постоянный, после каждого P есть QRS → АВ-блокада I степени',
            'QRS 0,14 с → полная блокада ножки пучка Гиса; какой — решают по V1–V2 и V5–V6',
            'PQ 0,10 с → укорочение: ищите Δ-волну (WPW) или признаки предсердного ритма',
          ]}
          source="методичка, с. 95, 101–102, 104"
        />
        <KeyIdea>Каждое отклонение интервала — подсказка, где искать патологию: PQ — АВ-узел, QRS — ножки пучка Гиса, ST и T — коронарный кровоток.</KeyIdea>
        <NormTable keys={['pDur', 'pAmp', 'pq', 'qrs', 'q', 'st', 'tAmp', 'qt']} title="Зубцы и интервалы" />
      </Section>

      <MiniQuiz
        id="intervals"
        questions={[
          {
            q: 'В каком отведении чаще всего измеряют зубцы и интервалы?',
            options: ['I', 'II', 'aVR', 'V6'],
            correct: 1,
            explain: 'Чаще по II отведению; Q, ST, T и R-R — по всем отведениям (методичка, с. 93).',
          },
          {
            q: 'При 25 мм/с PQ занимает 7 маленьких клеток. Оценка?',
            options: ['0,14 с — норма', '0,28 с — удлинён', '0,07 с — укорочен', '0,21 с — норма'],
            correct: 1,
            explain: '7 × 0,04 с = 0,28 с > 0,20 с — PQ удлинён (замедление АВ-проведения).',
          },
          {
            q: 'При 50 мм/с QRS занимает 4 мм. Сколько это?',
            options: ['0,04 с', '0,08 с', '0,16 с', '0,20 с'],
            correct: 1,
            explain: 'При 50 мм/с 1 мм = 0,02 с: 4 × 0,02 = 0,08 с — в норме (0,06–0,10 с).',
          },
          {
            q: 'QRS = 0,11 с. О чём думать?',
            options: ['Норма', 'Неполная блокада ножки пучка Гиса', 'Полная блокада ножки', 'АВ-блокада I степени'],
            correct: 1,
            explain: '0,10–0,12 с — неполная блокада, > 0,12 с — полная (методичка, с. 102).',
          },
          {
            q: 'Как меняется QT при учащении ритма?',
            options: ['Удлиняется', 'Укорачивается', 'Не меняется', 'Становится отрицательным'],
            correct: 1,
            explain: 'QT — электрическая систола; при частом ритме она короче, поэтому QT оценивают с учётом ЧСС.',
          },
          {
            q: 'Интервал PQ измеряют…',
            options: ['от конца P до начала Q', 'от начала P до начала Q (или R)', 'от вершины P до вершины R', 'от начала P до конца QRS'],
            correct: 1,
            explain: 'От начала P до начала Q, а если Q нет — до начала R. От конца P до Q — сегмент PQ.',
          },
        ]}
      />
    </>
  );
}
