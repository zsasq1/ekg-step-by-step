/**
 * Урок «Стадии инфаркта миокарда» (модуль 6).
 * Источники: методичка, с. 108–110 (классификация, табл. 6), чек-лист, стр. 10–11.
 */
import { useState } from 'react';
import { Ecg12Lead, type LeadHighlight } from '../../components/ecg/Ecg12Lead';
import { EcgStrip } from '../../components/ecg/EcgStrip';
import { Compare, Criteria, Interactive, KeyIdea, Lead, Norm, NormTable, Section, Src, Steps, Sub } from '../../components/lesson/LessonKit';
import { Callout } from '../../components/ui/Callout';
import { MiniQuiz } from '../../components/ui/MiniQuiz';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { MI_STAGE_TERMS, MIStageSlider } from '../../components/widgets/MIStageSlider';
import { MITableScroll } from '../../components/widgets/MITableScroll';

type Stage = 'hyperacute' | 'acute' | 'subacute' | 'scar';

const STAGE_12: Record<Stage, { label: string; caption: string; direct: string; recip: boolean }> = {
  hyperacute: {
    label: 'Острейшая',
    direct: 'Подъём ST (монофазная кривая)',
    caption: 'V1–V4: ST и T слиты в монофазную кривую, Q ещё нет. В III и aVF — зеркальная депрессия ST.',
    recip: true,
  },
  acute: {
    label: 'Острая',
    direct: 'Q/QS + подъём ST',
    caption: 'V1–V2 — QS, V3–V4 — Qr; ST приподнят куполом и переходит в отрицательный T. В III, aVF — депрессия ST.',
    recip: true,
  },
  subacute: {
    label: 'Подострая',
    direct: 'Q/QS + отрицательный T',
    caption: 'Q и QS остались, ST вернулся на изолинию, T глубокий отрицательный и симметричный. Реципрокная депрессия ST исчезла.',
    recip: false,
  },
  scar: {
    label: 'Рубцовая',
    direct: 'Q/QS (рубец)',
    caption: 'Патологический Q — «след» некроза на всю жизнь; ST на изолинии, T сглажен.',
    recip: false,
  },
};

/** 12 отведений по стадиям: переключатель + плёнка с подсветкой. */
function StageTwelveLead() {
  const [stage, setStage] = useState<Stage>('acute');
  const cfg = STAGE_12[stage];
  const highlight: LeadHighlight[] = [{ leads: ['V1', 'V2', 'V3', 'V4'], tone: 'direct', label: cfg.direct }];
  if (cfg.recip) highlight.push({ leads: ['III', 'aVF'], tone: 'reciprocal', label: 'Реципрокная депрессия ST' });
  return (
    <>
      <SegmentedControl
        label="Стадия инфаркта на 12-канальной ЭКГ"
        value={stage}
        onChange={setStage}
        options={(Object.keys(STAGE_12) as Stage[]).map((k) => ({ value: k, label: STAGE_12[k].label }))}
      />
      <Ecg12Lead
        preset={`mi-anterior-${stage}`}
        highlight={highlight}
        caption={cfg.caption}
      />
    </>
  );
}

export default function Lesson() {
  const tm = MI_STAGE_TERMS.methodichka;
  const tc = MI_STAGE_TERMS.checklist;
  return (
    <>
      <Lead>
        Инфаркт на ЭКГ — не одна картинка, а фильм. За часы, недели и месяцы меняются сегмент ST, зубец T и зубец Q. По набору признаков на
        плёнке определяют стадию инфаркта — а значит, примерный срок от начала болезни.
      </Lead>

      <Section id="classification" title="Какие бывают инфаркты">
        <p>
          Методичка делит острый инфаркт миокарда на две большие группы <Src page={108} />:
        </p>
        <Compare
          items={[
            {
              title: 'ИМ с зубцом Q (крупноочаговый)',
              tone: 'heart',
              children: <p>Некроз захватывает толщу стенки — на ЭКГ появляется патологический Q или QS. Проходит четыре стадии. Это — тема урока.</p>,
            },
            {
              title: 'ИМ без зубца Q',
              tone: 'accent',
              children: (
                <p>
                  Субэндокардиальный и интрамуральный. Q не появляется, видны только изменения ST или T. Разберём в уроке «ИМ без зубца Q».
                </p>
              ),
            },
          ]}
        />
      </Section>

      <Section id="mechanism" title="Почему меняется ЭКГ: ишемия, повреждение, некроз">
        <p>
          При инфаркте вокруг закупоренной артерии образуются три зоны. В центре — <strong>некроз</strong> (кардиомиоциты погибли), вокруг —{' '}
          <strong>повреждение</strong>, ещё дальше — <strong>ишемия</strong>. Каждая зона «рисует» свой элемент ЭКГ.
        </p>
        <MITableScroll label="Зоны инфаркта и их отражение на ЭКГ">
        <table>
          <thead>
            <tr>
              <th>Зона</th>
              <th>Что с клетками</th>
              <th>Что на ЭКГ</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Ишемия</td>
              <td>не хватает кислорода, нарушено восстановление (реполяризация)</td>
              <td>изменения зубца T</td>
            </tr>
            <tr>
              <td>Повреждение</td>
              <td>клетки ещё живы, но «текут»: появляется ток повреждения</td>
              <td>смещение сегмента ST</td>
            </tr>
            <tr>
              <td>Некроз</td>
              <td>клетки погибли и не возбуждаются</td>
              <td>патологический Q или QS, R уменьшается</td>
            </tr>
          </tbody>
        </table>
        </MITableScroll>
        <Callout kind="why">
          <p>
            <strong>Подъём ST.</strong> Из погибающих клеток выходят ионы K⁺ и накапливаются под эпикардом. Возникает «ток повреждения»,
            вектор которого направлен кнаружи — к электроду над зоной инфаркта. Этот электрод записывает подъём ST, а противоположный —
            снижение ST (чек-лист, стр. 10).
          </p>
          <p>
            <strong>Зубец Q.</strong> Мёртвая ткань не возбуждается. Электрод над некрозом как будто смотрит сквозь «окно» и видит возбуждение
            противоположной стенки, которое уходит от него, — поэтому вместо R появляется отрицательный Q или комплекс QS.
          </p>
        </Callout>
        <Callout kind="mnemonic">
          <p>
            <strong>И–П–Н</strong>: Ишемия → T, Повреждение → ST, Некроз → Q. Стадии — это то, какие из трёх зон есть сейчас: острейшая — И+П,
            острая — И+П+Н, подострая — И+Н, рубцовая — рубец.
          </p>
        </Callout>
      </Section>

      <Section id="evolution" title="Эволюция комплекса: от нормы до рубца">
        <Interactive
          title="Стадии инфаркта миокарда"
          hint="Двигайте ползунок, нажимайте на названия стадий или кнопку «Эволюция». Переключите отведение: V2 и V4 — над зоной инфаркта, III — реципрокное."
        >
          <MIStageSlider />
        </Interactive>
      </Section>

      <Section id="criteria" title="ЭКГ-признаки каждой стадии">
        <Steps
          items={[
            {
              title: 'Острейшая — подъём RST',
              children: (
                <p>
                  Сегмент ST и зубец T слиты в одну волну — монофазная кривая. Патологического Q ещё нет: некроз не сформирован.
                </p>
              ),
            },
            {
              title: 'Острая — появляется Q',
              children: (
                <p>
                  а) патологический Q (Qr) или б) комплекс QS; R уменьшается или исчезает. ST ещё приподнят, формируется отрицательный T.
                </p>
              ),
            },
            {
              title: 'Подострая — ST на изолинии',
              children: <p>Q (QS) сохраняются, ST возвращается на изолинию, T отрицательный и в динамике становится глубже.</p>,
            },
            {
              title: 'Рубцовая — остаётся Q',
              children: <p>Патологический Q остаётся (его амплитуда уменьшается), ST на изолинии, отрицательный T уменьшается или реинвертируется.</p>,
            },
          ]}
        />
        <Criteria
          title="Патологический зубец Q — признак некроза"
          source="методичка, с. 88, 108"
          items={[
            <>
              норма: <Norm k="q" inline />
            </>,
            'если хотя бы одно условие нормы нарушено — Q патологический',
            'любой Q в V1–V3 — патологический (в aVR глубокий Q и даже QS — норма)',
            'QS — R исчез полностью: некроз во всю толщу стенки под электродом',
          ]}
        />
        <Sub>Qr и QS на плёнке</Sub>
        <EcgStrip
          preset="mi-anterior-acute"
          lead="V4"
          duration={2.4}
          start={1}
          speed={50}
          highlight={['QRS', 'ST', 'T']}
          highlightBeat={0}
          caption="V4, острая стадия: глубокий широкий Q, маленький r, купол ST и формирующийся отрицательный T (вариант «а» — Qr)."
        />
        <EcgStrip
          preset="mi-anterior-subacute"
          lead="V2"
          duration={2.4}
          start={1}
          speed={50}
          highlight={['QRS', 'T']}
          highlightBeat={0}
          caption="V2, подострая стадия: комплекс QS (R нет совсем), ST на изолинии, глубокий симметричный отрицательный T (вариант «б» — QS)."
        />
      </Section>

      <Section id="twelve" title="Те же стадии на 12 отведениях">
        <p>
          Инфаркт передне-перегородочной области: прямые признаки — в V1–V4. Пока ST поднят (острейшая и острая стадии), в отведениях,
          смотрящих на противоположную стенку (III, aVF), видна зеркальная — <strong>реципрокная</strong> — депрессия ST <Src page={110} />.
        </p>
        <StageTwelveLead />
      </Section>

      <Section id="terms" title="Сроки стадий: методичка и чек-лист">
        <MITableScroll label="Сроки стадий инфаркта по методичке и чек-листу">
        <table>
          <thead>
            <tr>
              <th>Стадия</th>
              <th>Что в миокарде</th>
              <th>Методичка</th>
              <th>Чек-лист</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Острейшая</td>
              <td>ишемия + повреждение</td>
              <td className="num">{tm.hyperacute}</td>
              <td>от возникновения ишемии до начала некроза</td>
            </tr>
            <tr>
              <td>Острая</td>
              <td>ишемия + повреждение + некроз</td>
              <td className="num">{tm.acute}</td>
              <td className="num">{tc.acute}</td>
            </tr>
            <tr>
              <td>Подострая</td>
              <td>ишемия + некроз; грануляционная ткань</td>
              <td className="num">{tm.subacute}</td>
              <td className="num">{tc.subacute}</td>
            </tr>
            <tr>
              <td>Рубцовая</td>
              <td>рубец</td>
              <td className="num">{tm.scar}</td>
              <td className="num">{tc.scar}</td>
            </tr>
          </tbody>
        </table>
        </MITableScroll>
        <Callout kind="source">
          <p>
            Сроки в источниках различаются. Методичка <Src page={109} />: <Norm k="miStages" inline />. На экзамене опирайтесь на методичку;
            главное — последовательность признаков, она в обоих источниках одинаковая.
          </p>
        </Callout>
      </Section>

      <Section id="mistakes" title="Как не ошибиться">
        <Callout kind="important">
          <ul>
            <li>
              <strong>Не ждите Q.</strong> В острейшей стадии Q ещё нет — монофазная кривая (ST, слитый с T) уже означает инфаркт.
            </li>
            <li>
              <strong>Подъём ST + Q = острая стадия</strong>, а Q + отрицательный T при ST на изолинии — уже подострая.
            </li>
            <li>
              <strong>Q остаётся навсегда.</strong> Патологический Q без подъёма ST и с почти нормальным T — рубец после перенесённого
              инфаркта, а не «свежий» инфаркт.
            </li>
            <li>
              <strong>Купол, а не ложка.</strong> При инфаркте ST поднят дугой, обращённой выпуклостью кверху («кошачья спинка»). Небольшой
              подъём ST в V1–V3 бывает и в норме: <Norm k="st" inline />.
            </li>
            <li>
              <strong>Депрессия в III, aVF при подъёме в V1–V4</strong> — реципрокное отражение, а не второй инфаркт. Локализацию определяют по
              отведениям с подъёмом ST <Src page={110} />.
            </li>
          </ul>
        </Callout>
        <KeyIdea>Повреждение — ST, некроз — Q, ишемия — T. Стадия — это то, что из них видно сейчас.</KeyIdea>
        <NormTable keys={['miStages', 'q', 'st']} title="Нормы и сроки" />
      </Section>

      <MiniQuiz
        id="mi-stages"
        questions={[
          {
            q: 'В V1–V4 сегмент ST и зубец T слиты в одну выпуклую волну, патологического Q нет. Какая это стадия?',
            options: ['Острейшая', 'Острая', 'Подострая', 'Рубцовая'],
            correct: 0,
            explain: 'Монофазная кривая без Q — острейшая стадия: есть ишемия и повреждение, некроза ещё нет.',
            media: <EcgStrip preset="mi-anterior-hyperacute" lead="V3" duration={2.4} start={1} speed={50} hideNote calibration={false} />,
          },
          {
            q: 'Какая стадия на плёнке?',
            options: ['Острейшая', 'Острая', 'Подострая', 'Рубцовая'],
            correct: 2,
            explain: 'Q сохранился, ST вернулся на изолинию, T глубокий отрицательный — подострая стадия.',
            media: <EcgStrip preset="mi-anterior-subacute" lead="V4" duration={2.4} start={1} speed={50} hideNote calibration={false} />,
          },
          {
            q: 'Какие признаки характерны для острой стадии Q-инфаркта?',
            options: ['Патологический Q или QS', 'Подъём ST выпуклостью кверху', 'Формирующийся отрицательный T', 'ST строго на изолинии'],
            correct: [0, 1, 2],
            explain: 'В острой стадии есть все три зоны: некроз (Q/QS), повреждение (подъём ST) и ишемия (отрицательный T). ST на изолинии — это подострая и рубцовая.',
          },
          {
            q: 'Пациент перенёс инфаркт несколько лет назад. Что, скорее всего, останется на его ЭКГ?',
            options: ['Подъём ST', 'Патологический Q', 'Монофазная кривая', 'Реципрокная депрессия ST'],
            correct: 1,
            explain: 'В рубцовой стадии патологический Q сохраняется (чек-лист: «до конца жизни»), ST — на изолинии.',
          },
          {
            q: 'Сколько длится острая стадия по методичке?',
            options: ['Часы — сутки', '1–2 недели', '2–5 недель', '2–3 месяца'],
            correct: 1,
            explain: 'По методичке острая стадия — 1–2 недели (время окончательного формирования очага некроза). В чек-листе — до 7 суток.',
          },
          {
            q: 'Почему над зоной инфаркта поднимается ST, а в противоположных отведениях — опускается?',
            options: [
              'Ток повреждения направлен кнаружи — к электроду над зоной и от противоположного электрода',
              'Из-за гипертрофии левого желудочка',
              'Потому что электроды наложены неправильно',
              'Из-за нарушения проводимости по ножке пучка Гиса',
            ],
            correct: 0,
            explain: 'Вектор тока повреждения направлен на электрод над зоной ИМ (подъём ST) и от противоположного электрода (депрессия ST) — это реципрокные изменения.',
          },
        ]}
      />
    </>
  );
}
