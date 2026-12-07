/** Урок «WPW и CLC» (модуль 4). Источники: методичка, с. 88, 95, 104; чек-лист, стр. 4. */
import { Ecg12Lead } from '../../components/ecg/Ecg12Lead';
import { EcgStrip, type StripGeometry } from '../../components/ecg/EcgStrip';
import { Compare, Criteria, Interactive, KeyIdea, Lead, Norm, NormTable, Section, Src } from '../../components/lesson/LessonKit';
import { Callout } from '../../components/ui/Callout';
import { MiniQuiz } from '../../components/ui/MiniQuiz';
import { CondCompare } from '../../components/widgets/CondCompare';

/** Подпись «Δ» у пологого начала каждого QRS. */
function deltaMark(g: StripGeometry) {
  return (
    <g aria-hidden="true">
      {g.rec.beats
        .filter((b) => b.qrsOn !== undefined && b.qrsOn > g.t0 + 0.05 && b.qrsOn < g.t1 - 0.15)
        .map((b, i) => {
          const t = b.qrsOn! + 0.012;
          const v = g.rec.sample(g.lead, t);
          return (
            <text key={i} x={g.x(t) - g.px(14)} y={g.y(v) - g.px(4)} fontSize={g.px(14)} fontWeight={700} fill="var(--heart-text)">
              Δ
            </text>
          );
        })}
    </g>
  );
}

export default function Lesson() {
  return (
    <>
      <Lead>
        Бывает и обратное блокадам — ускоренное проведение. Импульс от предсердий к желудочкам идёт в обход АВ-узла по дополнительному
        пути, поэтому желудочки возбуждаются раньше обычного. Это феномен преждевременного возбуждения желудочков: синдромы WPW и CLC{' '}
        <Src page={104} />.
      </Lead>

      <Section id="mechanism" title="Обходной путь">
        <p>
          В норме АВ-узел задерживает импульс — на ЭКГ это сегмент PQ, а весь интервал PQ занимает <Norm k="pq" inline />. Дополнительные
          аномальные пути (пучки Кента, Джеймса) проводят импульс быстро и без этой задержки, поэтому главный общий признак — укорочение PQ.
        </p>
        <Compare
          items={[
            {
              title: 'WPW — пучок Кента',
              tone: 'heart',
              children: (
                <p>
                  Пучок соединяет предсердие прямо с миокардом желудочка. Небольшой участок желудочка начинает возбуждаться раньше — медленно, по
                  рабочему миокарду, без помощи проводящей системы. Это даёт пологое «смазанное» начало R — Δ-волну. Через мгновение подходит
                  обычная волна возбуждения через АВ-узел, и остальная часть QRS выглядит привычно, но весь комплекс становится шире.
                </p>
              ),
            },
            {
              title: 'CLC — пучок Джеймса',
              tone: 'accent',
              children: (
                <p>
                  Путь обходит только задержку в АВ-узле, а дальше импульс идёт по обычной проводящей системе желудочков. Поэтому укорочен только
                  PQ — желудочки возбуждаются как обычно: Δ-волны нет, QRS узкий.
                </p>
              ),
            },
          ]}
        />
        <Callout kind="why">
          <p>
            Δ-волна «съедает» часть интервала PQ: возбуждение желудочков начинается раньше, чем импульс успел бы пройти через АВ-узел. Начало
            возбуждения желудочков как бы переезжает из интервала PQ в комплекс QRS — PQ укорачивается, QRS расширяется.
          </p>
        </Callout>
      </Section>

      <Section id="wpw" title="Синдром WPW">
        <Criteria
          title="Синдром WPW"
          source="методичка, с. 104 (п. 1–2)"
          items={[
            <>
              укорочение PQ: <Norm k="wpw" inline />
            </>,
            'Δ-волна в начальной фазе зубца R — пологий, «смазанный» подъём сразу после P',
            'QRS расширен за счёт Δ-волны',
          ]}
        />
        <EcgStrip
          preset="wpw"
          lead="II"
          speed={50}
          duration={2.4}
          start={0.4}
          highlight={['P', 'PQ']}
          overlay={deltaMark}
          caption="50 мм/с. PQ укорочен (≈ 0,08–0,10 с, < 0,12 с): сразу за P, без изолинии, начинается пологая Δ-волна, затем — крутой R. QRS расширен (≈ 0,12–0,13 с) за счёт Δ-волны."
        />
        <Ecg12Lead
          preset="wpw"
          highlight={[{ leads: ['I', 'II', 'V4', 'V5', 'V6'], tone: 'focus', label: 'Δ-волна и короткий PQ' }]}
          caption="Δ-волна лучше видна в отведениях с высоким R. Там, где QRS направлен вниз (V1–V2), Δ-волна тоже отрицательная."
        />
      </Section>

      <Section id="clc" title="Синдром CLC">
        <Criteria title="Синдром CLC" items={['PQ укорочен (< 0,12 с)', 'Δ-волны нет', 'QRS не расширен и не деформирован']} />
        <Callout kind="source" title="Как это описано в методичке">
          <p>
            В методичке WPW и CLC описаны вместе, с общим признаком — укорочение PQ &lt; 0,12 с и Δ-волна <Src page={104} />. Отличие CLC (нет
            Δ-волны, QRS узкий) следует из пути импульса: пучок Джеймса обходит только АВ-узел, а желудочки возбуждаются обычным путём.
          </p>
        </Callout>
        <EcgStrip
          preset="clc"
          lead="II"
          speed={50}
          duration={2.4}
          start={0.4}
          highlight={['P', 'PQ']}
          caption="50 мм/с. PQ 0,10 с, но QRS начинается резко и остаётся узким (0,08 с) — Δ-волны нет."
        />
      </Section>

      <Section id="compare" title="Норма, WPW и CLC рядом">
        <Interactive title="Сравните начало QRS" hint="Один комплекс при 50 мм/с в одинаковом масштабе. Синяя полоса — P, розовая — QRS. Под каждым столбцом — PQ и ширина QRS.">
          <CondCompare
            leads={['II', 'V5']}
            highlight={['P', 'QRS']}
            measures={['pq', 'qrs']}
            ranges={{ II: [-0.6, 1.5], V5: [-0.6, 1.6] }}
            variants={[
              {
                value: 'all',
                label: 'Все',
                items: [
                  { preset: 'normal', title: 'Норма', note: <p>Между P и QRS — изолиния (сегмент PQ). R поднимается круто.</p> },
                  { preset: 'wpw', title: 'WPW', tone: 'heart', note: <p>Изолинии почти нет, R начинается пологой Δ-волной, QRS шире.</p> },
                  { preset: 'clc', title: 'CLC', tone: 'accent', note: <p>PQ так же короткий, но R начинается круто, QRS узкий.</p> },
                ],
              },
            ]}
          />
        </Interactive>
      </Section>

      <Section id="pitfalls" title="Как не перепутать">
        <Callout kind="important" title="WPW или CLC?">
          <p>
            Короткий PQ есть при обоих. Решают <strong>Δ-волна</strong> и <strong>ширина QRS</strong>: есть пологое начало R и QRS расширен —
            WPW; R начинается круто, QRS узкий — CLC.
          </p>
        </Callout>
        <Callout kind="important" title="WPW или блокада ножки?">
          <p>
            И там, и там QRS широкий. Но при блокаде ножки PQ нормальный, а широкий комплекс деформирован в конце (R′, расщеплённый R). При WPW
            PQ укорочен, а расширено <strong>начало</strong> QRS — Δ-волна.
          </p>
        </Callout>
        <Callout kind="important" title="Короткий PQ — не всегда предвозбуждение">
          <p>
            PQ &lt; 0,12 с бывает и при предсердном эктопическом ритме: <Norm k="atrialRate" inline />. Но там изменён сам зубец P (импульс
            рождается не в синусовом узле) <Src page={95} />. При WPW и CLC P обычный, синусовый.
          </p>
        </Callout>
        <KeyIdea>Короткий PQ + Δ-волна + широкий QRS — WPW. Короткий PQ без Δ-волны — CLC.</KeyIdea>
        <NormTable keys={['pq', 'wpw', 'qrs']} title="Нормы и пороги" />
      </Section>

      <MiniQuiz
        id="preexcitation"
        questions={[
          {
            q: 'Основной ЭКГ-признак преждевременного возбуждения желудочков по методичке:',
            options: ['PQ < 0,12 с и Δ-волна в начальной фазе R', 'PQ > 0,20 с', 'Выпадение QRS', 'Широкий расщеплённый P'],
            correct: 0,
            explain: 'Импульс идёт в обход АВ-узла по дополнительным путям — PQ укорачивается, появляется Δ-волна (с. 104).',
          },
          {
            q: 'Что видно на этой плёнке (50 мм/с)?',
            options: ['Синдром WPW', 'Синдром CLC', 'АВ-блокада I степени', 'Блокада правой ножки'],
            correct: 0,
            explain: 'PQ короткий, R начинается пологой Δ-волной, QRS расширен — WPW.',
            media: <EcgStrip preset="wpw" lead="V5" speed={50} duration={2.4} start={0.4} hideNote ariaLabel="Плёнка к вопросу: отведение V5, 50 мм/с" />,
          },
          {
            q: 'Чем CLC отличается от WPW на ЭКГ?',
            options: ['Нет Δ-волны', 'QRS не расширен', 'PQ удлинён', 'Выпадают комплексы QRS'],
            correct: [0, 1],
            explain: 'При CLC укорочен только PQ — желудочки возбуждаются обычным путём, поэтому Δ-волны нет и QRS узкий.',
          },
          {
            q: 'По какому дополнительному пути идёт импульс при WPW?',
            options: ['Пучок Кента', 'Пучок Джеймса', 'Правая ножка пучка Гиса', 'Волокна Пуркинье'],
            correct: 0,
            explain: 'WPW — пучок Кента (прямо в миокард желудочков, отсюда Δ-волна); CLC — пучок Джеймса.',
          },
        ]}
      />
    </>
  );
}
