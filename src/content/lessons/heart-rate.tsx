/** Урок «Шаг 2. ЧСС». Источники: методичка с. 90–91; чек-лист с. 6. */
import { useMemo } from 'react';
import { EcgStrip } from '../../components/ecg/EcgStrip';
import { Compare, Criteria, Interactive, KeyIdea, Lead, Norm, NormTable, Section, Src, Steps, Sub } from '../../components/lesson/LessonKit';
import { Callout } from '../../components/ui/Callout';
import { MiniQuiz } from '../../components/ui/MiniQuiz';
import { HeartRateLab } from '../../components/widgets/HeartRateLab';
import w from '../../components/widgets/AlgoShared.module.css';
import { generate, getPreset, sinus, type Preset } from '../../ecg';
import { fmtSec } from '../../ecg/measure';

const N = getPreset('normal');
/** Ровно 4 большие клетки R-R при 25 мм/с → 75 в мин. */
const HR75: Preset = { ...N, id: 'algo-hr-75', rhythm: sinus({ rate: 75 }), meta: { ...N.meta, hr: [74, 76], conclusion: '' } };
/** Неправильный синусовый ритм для примера с диапазоном ЧСС. */
const IRREG: Preset = { ...N, id: 'algo-hr-irr', rhythm: sinus({ rate: 70, resp: 0.25 }), meta: { ...N.meta, regular: false, hr: [55, 95], conclusion: '' } };
const IR_START = 0.4;
const IR_DUR = 6;

export default function Lesson() {
  const irr = useMemo(() => {
    const rec = generate(IRREG, { duration: IR_START + IR_DUR + 1 });
    const rs = rec.beats.map((b) => b.marks.rPeak).filter((t): t is number => t !== undefined && t >= IR_START && t <= IR_START + IR_DUR);
    const rr = rs.slice(1).map((t, i) => t - rs[i]);
    return { min: Math.min(...rr), max: Math.max(...rr), n: rs.length };
  }, []);
  const start75 = useMemo(() => {
    const rec = generate(HR75, { duration: 3 });
    const r = rec.beats.find((b) => (b.marks.rPeak ?? -1) > 0.4)!.marks.rPeak!;
    return r - 7 / 25; // первая R — на жирной линии
  }, []);

  return (
    <>
      <Lead>
        ЧСС на ЭКГ — это всего лишь пересчёт интервала R-R в «удары в минуту». Достаточно знать, сколько секунд в одной клетке, и одну
        формулу. А для быстрого счёта «на глаз» есть приём с большими клетками.
      </Lead>

      <Section id="paper" title="Сколько секунд в клетке">
        <p>
          Маленькая клетка — 1 мм, большая — 5 мм. Сколько это во времени, зависит от скорости протяжки бумаги <Src page={91} />:
        </p>
        <table>
          <thead>
            <tr>
              <th>Скорость</th>
              <th>1 мм (малая клетка)</th>
              <th>5 мм (большая)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>25 мм/с</td>
              <td className="num">0,04 с</td>
              <td className="num">0,20 с</td>
            </tr>
            <tr>
              <td>50 мм/с</td>
              <td className="num">0,02 с</td>
              <td className="num">0,10 с</td>
            </tr>
          </tbody>
        </table>
        <Callout kind="mnemonic">
          <p>
            Пометка в чек-листе: 1 с / 5 больших клеток = 0,2 с; 0,2 с / 5 = 0,04 с. А при 50 мм/с: 1 с / 10 = 0,1 с; 0,1 / 5 = 0,02 с.
          </p>
        </Callout>
        <Callout kind="important">
          <p>
            Прежде чем считать, найдите на плёнке скорость записи. Одна и та же ЭКГ на 50 мм/с выглядит вдвое «растянутой» — и если считать её
            как 25 мм/с, ЧСС получится вдвое меньше настоящей.
          </p>
        </Callout>
      </Section>

      <Section id="formulas" title="Формулы при правильном ритме">
        <Steps
          items={[
            {
              title: (
                <>
                  ЧСС = 60 / R-R <span className="num">(R-R в секундах)</span>
                </>
              ),
              children: (
                <>
                  Основная формула методички <Src page={91} />. R-R = число миллиметров × 0,04 с (или × 0,02 с при 50 мм/с).
                </>
              ),
            },
            {
              title: 'ЧСС = 300 / число больших клеток (25 мм/с)',
              children: 'Формула чек-листа: R-R считают в больших клетках между соседними R.',
            },
            {
              title: 'ЧСС = 600 / число больших клеток (50 мм/с)',
              children: 'Та же идея: при 50 мм/с одна большая клетка вдвое короче по времени.',
            },
            {
              title: 'ЧСС = 1500 / число малых клеток (25 мм/с)',
              children: 'Это та же формула 60 / R-R, где R-R = n × 0,04 с; при 50 мм/с — 3000 / n. Самая точная, если R не стоят на жирных линиях.',
            },
          ]}
        />
        <Callout kind="why">
          <p>
            Откуда 300? При 25 мм/с одна большая клетка — 0,2 с, а в минуте 60 / 0,2 = <strong>300</strong> больших клеток. Если R-R занимает{' '}
            <em>n</em> клеток, за минуту уложится 300 / <em>n</em> сердечных циклов. При 50 мм/с клетка — 0,1 с, и в минуте их{' '}
            <strong>600</strong>.
          </p>
        </Callout>
        <EcgStrip
          preset={HR75}
          lead="II"
          start={start75}
          duration={3.2}
          highlight={['RR']}
          caption="R-R = 20 мм = 4 большие клетки = 0,80 с. ЧСС = 60 / 0,80 = 300 / 4 = 1500 / 20 = 75 в мин."
        />
        <Sub>Быстрый счёт «на глаз»</Sub>
        <p>
          Найдите R на жирной линии и считайте следующие жирные линии: 300 — 150 — 100 — 75 — 60 — 50. Где окажется следующий R — такова и ЧСС.
          Это просто 300 / 1, 300 / 2, 300 / 3 и т. д.
        </p>
        <div className={w.scroll} role="region" aria-label="Таблица: ЧСС по числу больших клеток" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Больших клеток R-R (25 мм/с)</th>
                <th className="num">1</th>
                <th className="num">2</th>
                <th className="num">3</th>
                <th className="num">4</th>
                <th className="num">5</th>
                <th className="num">6</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>ЧСС в мин</td>
                <td className="num">300</td>
                <td className="num">150</td>
                <td className="num">100</td>
                <td className="num">75</td>
                <td className="num">60</td>
                <td className="num">50</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="lab" title="Посчитайте сами">
        <Interactive
          title="Лаборатория ЧСС"
          hint="Измерьте R-R калипером (ножки — на вершины соседних R) или посчитайте клетки, введите ЧСС и проверьте себя. Переключите скорость — и убедитесь, что ответ не меняется, меняется только формула."
        >
          <HeartRateLab />
        </Interactive>
      </Section>

      <Section id="irregular" title="Если ритм неправильный">
        <p>
          При неправильном ритме один R-R ничего не говорит. Методичка требует подсчитать ЧСС по <strong>наибольшему и наименьшему</strong> R-R и
          указать диапазон — например, «ЧСС от 70 до 100 в мин» <Src page={91} />.
        </p>
        <EcgStrip
          preset={IRREG}
          lead="II"
          start={IR_START}
          duration={IR_DUR}
          highlight={['RR']}
          caption={
            <>
              Синусовая аритмия: самый длинный R-R — <span className="num">{fmtSec(irr.max)}</span> (60 / {irr.max.toFixed(2).replace('.', ',')} ≈{' '}
              {Math.round(60 / irr.max)}), самый короткий — <span className="num">{fmtSec(irr.min)}</span> (≈ {Math.round(60 / irr.min)}). Запишем:
              «ЧСС от {Math.round(60 / irr.max)} до {Math.round(60 / irr.min)} в мин».
            </>
          }
        />
        <Callout kind="tip" title="Ещё один практический приём">
          <p>
            Можно сосчитать комплексы QRS на отрезке известной длины и пересчитать на минуту: например, число QRS за 6 с × 10. Это средняя
            частота. В методичке для неправильного ритма требуется именно диапазон по крайним R-R.
          </p>
        </Callout>
      </Section>

      <Section id="norms" title="Норма, брадикардия, тахикардия">
        <Compare
          items={[
            { title: 'Брадикардия', tone: 'accent', children: <Norm k="brady" inline /> },
            { title: 'Норма', children: <Norm k="hr" inline /> },
            { title: 'Тахикардия', tone: 'heart', children: <Norm k="tachy" inline /> },
          ]}
        />
        <Criteria
          title="Что записать после шага 2"
          items={[
            'ЧСС числом («ЧСС 72 в мин») или диапазоном при неправильном ритме',
            'если ЧСС вне нормы — вместе с ритмом это даёт название: синусовая тахикардия (> 90) или синусовая брадикардия (< 60) при сохранённом правильном синусовом ритме',
          ]}
          source="методичка, с. 91, 93"
        />
        <Callout kind="source" title="Расхождение источников">
          <p>
            Чек-лист считает нормой 60–80 уд/мин, а тахикардией — уже &gt; 80. В курсе основное значение — по методичке: 60–90 в мин.
          </p>
        </Callout>
        <KeyIdea>ЧСС = 60 / R-R. Всё остальное — та же формула, записанная в клетках.</KeyIdea>
        <NormTable keys={['hr', 'brady', 'tachy', 'speed25', 'speed50', 'rrNormal']} title="ЧСС и скорость записи" />
      </Section>

      <MiniQuiz
        id="heart-rate"
        questions={[
          {
            q: 'Скорость 25 мм/с, между соседними R — 4 большие клетки. ЧСС?',
            options: ['60', '75', '100', '150'],
            correct: 1,
            explain: '300 / 4 = 75. Проверка: R-R = 20 мм × 0,04 с = 0,80 с; 60 / 0,80 = 75.',
          },
          {
            q: 'R-R = 0,60 с. ЧСС?',
            options: ['60', '90', '100', '120'],
            correct: 2,
            explain: '60 / 0,60 = 100 в мин — тахикардия (> 90).',
          },
          {
            q: 'Скорость 50 мм/с, между R — 10 больших клеток. ЧСС?',
            options: ['30', '60', '120', '150'],
            correct: 1,
            explain: 'При 50 мм/с ЧСС = 600 / 10 = 60. По формуле 300 / 10 = 30 — типичная ошибка «не заметил скорость».',
          },
          {
            q: 'Сколько секунд в одной маленькой клетке при 50 мм/с?',
            options: ['0,02 с', '0,04 с', '0,10 с', '0,20 с'],
            correct: 0,
            explain: '1 с / 50 мм = 0,02 с. При 25 мм/с — 0,04 с.',
          },
          {
            q: 'Ритм неправильный: наибольший R-R 0,86 с, наименьший 0,60 с. Как записать ЧСС?',
            options: ['ЧСС 85 в мин', 'ЧСС от 70 до 100 в мин', 'ЧСС 100 в мин', 'ЧСС не определяется'],
            correct: 1,
            explain: '60 / 0,86 ≈ 70, 60 / 0,60 = 100. При неправильном ритме указывают диапазон (методичка, с. 91).',
          },
          {
            q: 'ЧСС 86 в мин. Как её оценить по методичке?',
            options: ['Брадикардия', 'Норма', 'Тахикардия', 'Пароксизм'],
            correct: 1,
            explain: 'По методичке норма 60–90. По чек-листу (60–80) это была бы уже тахикардия — помните о расхождении.',
          },
        ]}
      />
    </>
  );
}
