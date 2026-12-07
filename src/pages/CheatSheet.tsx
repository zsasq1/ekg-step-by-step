import {
  ArrowsOutLineHorizontal,
  Compass,
  Gauge,
  Heartbeat,
  ListNumbers,
  MapPin,
  Printer,
  Prohibit,
  Sparkle,
  Table,
  Waveform,
  type Icon,
} from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { PageHero } from '../components/practice/PageHero';
import { Button } from '../components/ui/Button';
import { MI_STAGE_LABEL, MI_STAGE_ORDER, MI_STAGE_SIGNS, MI_STAGE_TIME, RECIPROCAL_PAIRS } from '../content/labels';
import { MI_LOCALIZATION, NORMS, type NormEntry, type NormKey } from '../content/norms';
import s from './CheatSheet.module.css';

const N = (k: NormKey) => NORMS[k] as NormEntry;
/** Значение нормы + пометка чек-листа (если отличается). */
function V({ k }: { k: NormKey }) {
  const n = N(k);
  return (
    <>
      <span className="num">{n.value}</span>
      {n.checklist && <span className={s.ck}> (чек-лист: {n.checklist})</span>}
    </>
  );
}

/** Нормы зубцов и интервалов. Остальные ключи NORMS выводятся в тематических карточках через <V k />. */
const WAVE_KEYS: NormKey[] = ['pDur', 'pAmp', 'pPolarity', 'pq', 'qrs', 'q', 'r', 's', 'transition', 'st', 'tAmp', 'qt', 'rrNormal', 'voltage'];

export default function CheatSheetPage() {
  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <PageHero
        compact
        eyebrow="Практика"
        title="Шпаргалка."
        lead="Всё главное для расшифровки на одной странице: нормы, план, ось, ЧСС, гипертрофии, блокады, аритмии, ишемия и инфаркт. Основное значение — по методичке, пометка — по чек-листу."
        aside={
          <Button icon={<Printer />} onClick={() => window.print()} className={s.print}>
            Печать
          </Button>
        }
      />
      <p className={s.printNote}>ЭКГ. Шаг за шагом — шпаргалка. Основное значение — методичка Кировского ГМУ, гл. 4; «чек-лист» — пометки чек-листа.</p>

      <div className={s.columns}>
        <Card Icon={ListNumbers} title="План расшифровки" source="чек-лист, с. 5; методичка, с. 90">
          <ol className={s.steps}>
            <li>Источник возбуждения (синусовый узел, АВ-узел…)</li>
            <li>ЧСС</li>
            <li>ЭОС: нормальная / отклонение влево / вправо</li>
            <li>Гипертрофии: предсердий, желудочков</li>
            <li>Блокады: АВ-блокада, ножек пучка Гиса</li>
            <li>Инфаркт миокарда или ишемические изменения</li>
            <li>Нарушения ритма: экстрасистолы, фибрилляция, трепетание</li>
          </ol>
          <p className={s.small}>
            <strong>По методичке:</strong> водитель и правильность ритма → ЧСС → вольтаж → электрическая ось → зубцы и интервалы → клиническая оценка.
          </p>
        </Card>

        <Card Icon={Gauge} title="ЧСС и регулярность" source="методичка, с. 90–91; чек-лист, с. 6">
          <dl className={s.dl}>
            <dt>Формула</dt>
            <dd>
              <strong>ЧСС = 60 / R-R (с)</strong>
            </dd>
            <dt>25 мм/с</dt>
            <dd>
              <V k="speed25" />
            </dd>
            <dt>50 мм/с</dt>
            <dd>
              <V k="speed50" />
            </dd>
            <dt>Норма</dt>
            <dd>
              <V k="hr" />
            </dd>
            <dt>Правильный ритм</dt>
            <dd>
              <V k="rrRegular" />
            </dd>
            <dt>Неправильный ритм</dt>
            <dd>ЧСС по наибольшему и наименьшему R-R, указывают диапазон (напр. «от 70 до 100 в мин»)</dd>
          </dl>
        </Card>

        <Card Icon={Compass} title="Электрическая ось" source="методичка, с. 91–93; чек-лист, с. 6">
          <dl className={s.dl}>
            <dt>Норма</dt>
            <dd>
              <V k="axisNormal" />
              <div className={s.note}>{N('axisNormal').note}</div>
            </dd>
            <dt>Влево</dt>
            <dd>
              <V k="axisLeft" />
            </dd>
            <dt>Вправо</dt>
            <dd>
              <V k="axisRight" />
            </dd>
          </dl>
          <table className={s.table}>
            <caption className="visually-hidden">Визуальное определение ЭОС</caption>
            <tbody>
              <tr>
                <th scope="row">RII &gt; RI &gt; RIII</th>
                <td>нормальное положение</td>
              </tr>
              <tr>
                <th scope="row">RI &gt; RII &gt; RIII</th>
                <td>горизонтальное (0…+30°), если в aVF R &gt; S; при S &gt; R в aVF — отклонение влево (в чек-листе — SIII &gt; RIII)</td>
              </tr>
              <tr>
                <th scope="row">R aVL — max</th>
                <td>отклонение влево</td>
              </tr>
              <tr>
                <th scope="row">RIII &gt; RII &gt; RI, SI &gt; RI</th>
                <td>отклонение вправо</td>
              </tr>
            </tbody>
          </table>
          <p className={s.small}>Из высоты R вычитают S (Q). Ось отклоняется в сторону гипертрофированного желудочка и при блокадах ножек — в соответствующую сторону.</p>
        </Card>

        <Card Icon={Table} title="Зубцы и интервалы в норме" source="методичка, с. 88–91; чек-лист, с. 3–4">
          <NormRows keys={WAVE_KEYS} />
          <p className={s.small}>
            <strong>Интервал</strong> — зубец + изолиния после него; <strong>сегмент</strong> — изолиния между зубцами.
          </p>
        </Card>

        <Card Icon={ArrowsOutLineHorizontal} title="Гипертрофии" source="методичка, с. 104–107; чек-лист, с. 7">
          <dl className={s.dl}>
            <dt>ПП · P‑pulmonale</dt>
            <dd>
              <V k="raa" />; в V1 — преобладает первая (+) фаза P
            </dd>
            <dt>ЛП · P‑mitrale</dt>
            <dd>
              <V k="laa" />; в V1 — глубокая и широкая вторая (−) фаза P
            </dd>
            <dt>ГПЖ</dt>
            <dd>
              <V k="rvh" />; ось вертикально или вправо; переходная зона влево; ВВО V1 &gt; 0,03 с; при перегрузке — ST и T(−) в V1–2, III, aVF
            </dd>
            <dt>ГЛЖ</dt>
            <dd>
              <V k="lvh" />; Rv5,6 &gt; Rv4; ось влево; переходная зона вправо; ВВО V5,6 &gt; 0,05 с; при перегрузке — ST и T(−) в V5–6, I, aVL
            </dd>
          </dl>
          <p className={s.small}>Где смотреть: предсердия — зубец P во II (и V1); желудочки — R и S в V1–V2 и V5–V6.</p>
        </Card>

        <Card Icon={Prohibit} title="Блокады и предвозбуждение" source="методичка, с. 100–104; чек-лист, с. 8–9">
          <dl className={s.dl}>
            <dt>СА-блокада</dt>
            <dd>выпадение целого PQRST, пауза удлиняется в 2 раза</dd>
            <dt>Внутри­предсердная</dt>
            <dd>P &gt; 0,10 с, расщеплён</dd>
            <dt>АВ I ст.</dt>
            <dd>
              <V k="av1" />
            </dd>
            <dt>АВ II, Мобитц I</dt>
            <dd>PQ постепенно удлиняется → выпадение QRS (периоды Самойлова–Венкебаха)</dd>
            <dt>АВ II, Мобитц II</dt>
            <dd>PQ постоянный (норм. или удлинён), выпадение QRS; в чек-листе 2:1, 3:1, 4:1</dd>
            <dt>АВ III ст.</dt>
            <dd>
              <V k="av3Rate" />; P и QRS не связаны
            </dd>
            <dt>Ножки пучка Гиса</dt>
            <dd>
              <V k="bbb" />; правая — V1–V2 (rSR′, «М»), левая — V5–V6 (широкий расщеплённый R); дискордантные ST и T
            </dd>
            <dt>Внутри­желудочковая</dt>
            <dd>QRS не уширен, зазубренность R</dd>
            <dt>WPW</dt>
            <dd>
              <V k="wpw" />; обход АВ-узла по пучку Кента
            </dd>
            <dt>CLC</dt>
            <dd>PQ &lt; 0,12 с, Δ-волны нет, QRS не расширен; пучок Джеймса</dd>
          </dl>
        </Card>

        <Card Icon={Waveform} title="Нарушения ритма" source="методичка, с. 93–100; чек-лист, с. 13–14">
          <dl className={s.dl}>
            <dt>Синусовая тахи- / брадикардия</dt>
            <dd>
              <V k="tachy" /> / <V k="brady" />
            </dd>
            <dt>Синусовая аритмия</dt>
            <dd>ритм синусовый, колебания R-R &gt; 0,10 с</dd>
            <dt>Предсердный ритм</dt>
            <dd>
              <V k="atrialRate" />
            </dd>
            <dt>Узловой ритм</dt>
            <dd>
              <V k="junctionalRate" />; P(−) до, на или после QRS
            </dd>
            <dt>Желудочковый ритм</dt>
            <dd>
              <V k="ventricularRate" />; P нет, QRS широкие
            </dd>
            <dt>НЖЭ</dt>
            <dd>преждевременный PQRST, P изменён, QRS ≤ 0,10 с, неполная компенсаторная пауза</dd>
            <dt>ЖЭ</dt>
            <dd>преждевременный широкий QRS без P, ST-T дискордантны, полная компенсаторная пауза (= 2 R-R)</dd>
            <dt>Аллоритмии</dt>
            <dd>каждый 2-й — бигеминия, 3-й — тригеминия; разные очаги — политопные</dd>
            <dt>Пароксизм</dt>
            <dd>
              <V k="psvtRate" />
            </dd>
            <dt>ФП</dt>
            <dd>
              нет P, волны f, разные R-R; <V k="afRate" />
            </dd>
            <dt>ТП</dt>
            <dd>
              пилообразные F, 2:1, 3:1…; <V k="aflRate" />
            </dd>
            <dt>ФЖ / трепетание Ж</dt>
            <dd>беспорядочные волны разной формы / регулярная «синусоида» без изолинии; 200–300 в мин (чек-лист)</dd>
          </dl>
        </Card>

        <Card Icon={Heartbeat} title="Ишемия" source="методичка, с. 107–108; чек-лист, с. 12">
          <dl className={s.dl}>
            <dt>Стенокардия</dt>
            <dd>
              <V k="anginaSt" />
            </dd>
            <dt>Зубец T</dt>
            <dd>большой, симметричный, островершинный</dd>
            <dt>Суб­эндо­кардиальная</dt>
            <dd>T (+) высокий, симметричный, островершинный</dd>
            <dt>Суб­эпи­кардиальная</dt>
            <dd>T (−) симметричный, островершинный</dd>
            <dt>Стенокардия</dt>
            <dd>горизонтальная или косонисходящая депрессия ST</dd>
          </dl>
          <p className={s.small}>Чек-лист: T равносторонний острый (−/+), двухфазный, сглаженный (−); депрессия ST.</p>
        </Card>

        <Card Icon={Heartbeat} title="Стадии инфаркта (Q-ИМ)" source="методичка, табл. 6, с. 108–109; чек-лист, с. 10">
          <table className={s.table}>
            <thead>
              <tr>
                <th scope="col">Стадия</th>
                <th scope="col">ЭКГ</th>
                <th scope="col">Срок</th>
              </tr>
            </thead>
            <tbody>
              {MI_STAGE_ORDER.map((st) => (
                <tr key={st}>
                  <th scope="row">{MI_STAGE_LABEL[st]}</th>
                  <td>{MI_STAGE_SIGNS[st]}</td>
                  <td>
                    {MI_STAGE_TIME[st].m}
                    <span className={s.ck}> (чек-лист: {MI_STAGE_TIME[st].c})</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={s.small}>
            <strong>Прямые:</strong> нет R, патологический Q, подъём ST, T(−) над зоной. <strong>Реципрокные:</strong> депрессия ST, высокий R. ИМ без Q:
            субэндокардиальный — депрессия ST дугой книзу; интрамуральный — «коронарный» T(−).
          </p>
        </Card>

        <Card Icon={MapPin} title="Локализация ИМ" source="методичка, табл. 7, с. 109–110; чек-лист, с. 11">
          <div className={s.twoTables}>
            <table className={s.table}>
              <caption>Методичка</caption>
              <tbody>
                {MI_LOCALIZATION.methodichka.map((r) => (
                  <tr key={r.name}>
                    <th scope="row">{r.name}</th>
                    <td className="num">{r.leads}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table className={s.table}>
              <caption>Чек-лист</caption>
              <tbody>
                {MI_LOCALIZATION.checklist.map((r) => (
                  <tr key={r.name}>
                    <th scope="row">{r.name}</th>
                    <td className="num">{r.leads}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={s.small}>
            <strong>Реципрокные пары:</strong> {RECIPROCAL_PAIRS}. Поражение — там, где подъём ST.
          </p>
        </Card>

        <Card Icon={Sparkle} title="Мнемоники" source="чек-лист (в т. ч. рукописные пометки)">
          <ul className={s.mnemo}>
            <li>
              <strong>«Каждая женщина знает черта»</strong> — электроды: красный (правая рука) → жёлтый (левая рука) → зелёный (левая нога) → чёрный (правая
              нога).
            </li>
            <li>
              <strong>Q</strong> — МЖП, <strong>R</strong> — верхушка, <strong>S</strong> — основание сердца.
            </li>
            <li>
              <strong>Ось «по самому высокому R»:</strong> во II — норма, в I — влево, в III — вправо.
            </li>
            <li>
              <strong>Правая ножка — V1</strong> «как козьи рожки», «М»; <strong>левая — V5–V6</strong>.
            </li>
            <li>
              <strong>«И–П–Н»</strong> — ишемия → повреждение → некроз; на ЭКГ: ишемия — T, повреждение — ST, некроз — Q.
            </li>
            <li>
              <strong>V1–V3</strong> — переднеперегородочный, <strong>V4–V6</strong> — переднебоковой; <strong>III, aVF</strong> — нижняя стенка;{' '}
              <strong>I, aVL</strong> — высокие боковые отделы ЛЖ.
            </li>
          </ul>
        </Card>
      </div>
    </main>
  );
}

function Card({ Icon, title, source, children }: { Icon: Icon; title: string; source?: string; children: ReactNode }) {
  return (
    <section className={s.card} aria-label={title}>
      <header className={s.cardHead}>
        <Icon size={22} weight="duotone" aria-hidden="true" className={s.cardIcon} />
        <h2 className={s.cardTitle}>{title}</h2>
      </header>
      {children}
      {source && <p className={s.source}>{source}</p>}
    </section>
  );
}

function NormRows({ keys }: { keys: NormKey[] }) {
  return (
    <table className={`${s.table} ${s.norms}`}>
      <caption className="visually-hidden">Нормы: значение по методичке, пометка — по чек-листу</caption>
      <tbody>
        {keys.map((k) => {
          const n = N(k);
          return (
            <tr key={k}>
              <th scope="row">{n.label}</th>
              <td>
                <span className="num">{n.value}</span>
                {n.checklist && <span className={s.ck}> (чек-лист: {n.checklist})</span>}
                {n.note && <div className={s.note}>{n.note}</div>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
