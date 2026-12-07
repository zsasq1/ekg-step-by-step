import { ArrowRight, BookOpen, CaretDown, Heartbeat, MapPin, Stethoscope } from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Ecg12Lead } from '../components/ecg/Ecg12Lead';
import { EcgStrip } from '../components/ecg/EcgStrip';
import { PageHero } from '../components/practice/PageHero';
import { Button } from '../components/ui/Button';
import { MiniQuiz, type QuizQuestion } from '../components/ui/MiniQuiz';
import { Toggle } from '../components/ui/Toggle';
import type { Preset } from '../ecg/model';
import { sinus } from '../ecg/rhythm';
import s from './CaseStudy.module.css';

/**
 * Ситуационная задача № 1 (методичка, с. 116; эталон — с. 118–121).
 * ЭКГ в методичке: отведения III и aVF — патологический Q, элевация ST, отрицательный T (острая стадия
 * задне-диафрагмального Q-инфаркта). Реципрокные изменения в I и aVL — по правилу «I ↔ III, aVL ↔ aVF» (с. 110).
 */
const CASE_PRESET: Preset = {
  id: 'case-1',
  title: 'Задача № 1: острый задне-диафрагмальный Q-инфаркт миокарда',
  group: 'ischemia',
  summary: 'Ритм синусовый, 98 в мин. В III и aVF — патологический Q, элевация ST, отрицательный T.',
  morph: { axis: 50, mi: { stage: 'acute', leads: ['III', 'aVF'], reciprocal: ['I', 'aVL'], qWave: true } },
  rhythm: sinus({ rate: 98 }),
  keyLeads: ['III', 'aVF'],
  meta: {
    rhythmSource: 'sinus',
    regular: true,
    hr: [96, 100],
    axis: 'normal',
    axisDeg: 50,
    voltage: 'normal',
    hypertrophy: [],
    blocks: [],
    arrhythmias: ['sinusTachy'],
    mi: { stage: 'acute', localization: 'задне-диафрагмальный (нижний)', leads: ['III', 'aVF'], reciprocal: ['I', 'aVL'], qWave: true },
    conclusion: 'Ритм синусовый, правильный, ЧСС 98 в мин. Острая стадия задне-диафрагмального Q-инфаркта миокарда.',
    findings: ['III, aVF: патологический Q', 'III, aVF: элевация сегмента ST', 'III, aVF: отрицательный зубец T', 'I, aVL: реципрокная депрессия ST'],
  },
};

const ECG_QUESTIONS: QuizQuestion[] = [
  {
    q: 'Тоны ритмичные, ЧСС 98 в мин, ритм синусовый. Как оценить ЧСС по методичке?',
    options: ['Норма', 'Тахикардия', 'Брадикардия'],
    correct: 1,
    explain: 'Норма по методичке — 60–90 в мин, больше 90 — тахикардия (с. 91). В эталоне: «тахикардия 98 ударов в мин».',
  },
  {
    q: 'Какие изменения видны в отведениях III и aVF?',
    options: ['Патологический зубец Q', 'Элевация сегмента ST', 'Отрицательный зубец T', 'Удлинение интервала PQ'],
    correct: [0, 1, 2],
    explain: 'Эталон: признаки некроза — патологический Q, повреждения — элевация ST, ишемии — отрицательный T. PQ не изменён.',
  },
  {
    q: 'Какая это стадия инфаркта миокарда?',
    options: ['Острейшая', 'Острая', 'Подострая', 'Рубцовая'],
    correct: 1,
    explain:
      'Появился патологический Q при приподнятом ST и формирующемся отрицательном T — острая стадия (табл. 6, с. 109). В острейшей стадии Q ещё нет: ST и T слиты в монофазную кривую.',
  },
  {
    q: 'Какая локализация инфаркта?',
    options: ['Передний (V2–V4)', 'Задне-диафрагмальный, нижний (II, III, aVF)', 'Боковой (I, aVL, V5–V6)', 'Передне-перегородочный (V1–V4)'],
    correct: 1,
    explain: 'II, III, aVF — нижняя локализация (табл. 7); в эталоне и чек-листе — задне-диафрагмальный инфаркт.',
  },
  {
    q: 'В каких отведениях можно ждать реципрокную депрессию ST?',
    options: ['I и aVL', 'V1–V2', 'Только aVR', 'II и III'],
    correct: 0,
    explain: 'Реципрокные отношения наблюдаются между I и III, между aVL и aVF (с. 110). Поражение диагностируют там, где подъём ST.',
  },
];

export default function CaseStudyPage() {
  const [showHl, setShowHl] = useState(false);
  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <PageHero
        eyebrow="Ситуационная задача № 1 · методичка, с. 116–121"
        title="Ночная боль за грудиной."
        lead="Прочитайте условие, разберите ЭКГ по шагам, ответьте на вопросы задачи — и сверьтесь с эталоном из методички."
      />

      <section className={s.block} aria-labelledby="case-cond">
        <h2 id="case-cond" className={s.h2}>
          <Stethoscope size={26} weight="duotone" aria-hidden="true" className={s.h2Icon} /> Условие
        </h2>
        <div className={s.condition}>
          <p>
            Больной Л., 58 лет. Проснулся ночью от сжимающей боли за грудиной с иррадиацией в левую руку. Боль не купировалась после приема 3 таблеток
            нитроглицерина. Через 30 мин боль стала нестерпимой, появился холодный пот. Вызвал бригаду скорой помощи. Доставлен в стационар. От начала
            появления симптомов прошло 2 часа.
          </p>
          <p>
            <strong>Объективно:</strong> состояние тяжелое, кожные покровы бледные. В легких дыхание ослабленное везикулярное, выслушиваются влажные хрипы в
            нижних отделах. Тоны сердца глухие, ритмичные, ЧСС 98 ударов в мин. АД 80/50 мм рт. ст. Отеков нет.
          </p>
          <p>
            <strong>Анализ крови:</strong> тропонин I - положительный
          </p>
          <p>
            <strong>ЭКГ:</strong> отведения III и aVF (ниже).
          </p>
        </div>
        <dl className={s.facts}>
          {[
            ['Возраст', '58 лет'],
            ['От начала', '2 часа'],
            ['ЧСС', '98 в мин'],
            ['АД', '80/50'],
            ['Тропонин I', 'положительный'],
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={s.block} aria-labelledby="case-ecg">
        <h2 id="case-ecg" className={s.h2}>
          <Heartbeat size={26} weight="duotone" aria-hidden="true" className={s.h2Icon} /> ЭКГ
        </h2>
        <p className={s.muted}>Как в методичке — отведения III и aVF:</p>
        <div className={s.pair}>
          <EcgStrip preset={CASE_PRESET} lead="III" duration={3} hideNote labels={false} className={s.strip} ariaLabel="ЭКГ к задаче, отведение III" />
          <EcgStrip preset={CASE_PRESET} lead="aVF" duration={3} hideNote labels={false} className={s.strip} ariaLabel="ЭКГ к задаче, отведение aVF" />
        </div>
        <div className={s.panel}>
          <div className={s.panelHead}>
            <h3 className={s.h3}>Учебная реконструкция в 12 отведениях</h3>
            <Toggle checked={showHl} onChange={setShowHl} label="Показать изменения" />
          </div>
          <Ecg12Lead
            preset={CASE_PRESET}
            ariaLabel="12-канальная ЭКГ к ситуационной задаче № 1"
            highlight={
              showHl
                ? [
                    { leads: ['III', 'aVF'], tone: 'direct', label: 'Прямые признаки' },
                    { leads: ['I', 'aVL'], tone: 'reciprocal', label: 'Реципрокные изменения' },
                  ]
                : []
            }
            caption="В методичке приведены только III и aVF. Реципрокная депрессия ST в I и aVL добавлена по правилу «I ↔ III, aVL ↔ aVF» (с. 110)."
          />
        </div>
      </section>

      <div className={s.block}>
        <MiniQuiz id="case-1" title="Разбор ЭКГ по шагам" questions={ECG_QUESTIONS} />
      </div>

      <section className={s.block} aria-labelledby="case-tasks">
        <h2 id="case-tasks" className={s.h2}>
          <BookOpen size={26} weight="duotone" aria-hidden="true" className={s.h2Icon} /> Вопросы задачи
        </h2>
        <p className={s.muted}>Сначала ответьте сами — поле только для вас, ответ никуда не отправляется. Затем откройте эталон из методички.</p>
        <ol className={s.tasks}>
          <Task n={1} title="Выделите основные симптомы, сгруппируйте их в синдромы, объясните патогенез.">
            <AnswerSymptoms />
          </Task>
          <Task n={2} title="Поставьте предварительный диагноз.">
            <p>
              <strong>Ds:</strong> ИБС: Острый задне-диафрагмальный инфаркт миокарда с Q от …(дата ИМ). Killip IV. Кардиогенный шок от …(дата шока).
            </p>
          </Task>
          <Task n={3} title="Назначьте план обследования, напишите ожидаемые результаты.">
            <AnswerExam />
          </Task>
          <Task n={4} title="План лечения.">
            <AnswerTreatment />
          </Task>
        </ol>
      </section>

      <section className={s.block} aria-labelledby="case-more">
        <h2 id="case-more" className={s.h2}>
          <MapPin size={26} weight="duotone" aria-hidden="true" className={s.h2Icon} /> Повторить по теме
        </h2>
        <div className={s.links}>
          <Link to="/lesson/mi-stages" className={s.linkCard}>
            <span className={s.linkEyebrow}>Урок · модуль 6</span>
            <span className={s.linkTitle}>Стадии инфаркта миокарда</span>
            <span className={s.linkSub}>Острейшая → острая → подострая → рубцовая</span>
          </Link>
          <Link to="/lesson/mi-localization" className={s.linkCard}>
            <span className={s.linkEyebrow}>Урок · модуль 6</span>
            <span className={s.linkTitle}>Локализация ИМ</span>
            <span className={s.linkSub}>Какие отведения — какая стенка, реципрокные изменения</span>
          </Link>
        </div>
        <div className={s.cta}>
          <Button to="/trainer?group=ischemia" size="lg" iconRight={<ArrowRight />}>
            Тренажёр: ИБС и инфаркт
          </Button>
        </div>
      </section>
    </main>
  );
}

// ───────────────────────── Вопрос задачи с эталоном ─────────────────────────

function Task({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const id = useId();
  const reduce = useReducedMotion();
  return (
    <li className={s.task}>
      <div className={s.taskHead}>
        <span className={s.taskNo} aria-hidden="true">
          {n}
        </span>
        <h3 className={s.taskTitle} id={`${id}-t`}>
          {title}
        </h3>
      </div>
      <label className={s.answerLabel} htmlFor={`${id}-a`}>
        Ваш ответ
      </label>
      <textarea id={`${id}-a`} className={s.answer} rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Запишите кратко, своими словами…" />
      <button type="button" className={s.reveal} aria-expanded={open} aria-controls={`${id}-e`} onClick={() => setOpen((o) => !o)}>
        <span>{open ? 'Скрыть эталон' : 'Показать эталон'}</span>
        <CaretDown size={18} weight="bold" aria-hidden="true" className={`${s.caret} ${open ? s.caretOpen : ''}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={`${id}-e`}
            role="region"
            aria-labelledby={`${id}-t`}
            className={s.etalon}
            initial={reduce ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className={s.etalonLabel}>Эталон ответа · методичка</div>
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

function AnswerSymptoms() {
  return (
    <>
      <p>
        Основные жалобы указывают на патологию сердечно-сосудистой системы. Заболевание острое, так как сердечный анамнез короткий.
      </p>
      <p>
        <strong>Основные симптомы и их патогенез:</strong>
      </p>
      <ol>
        <li>
          Сжимающие, нестерпимые боли за грудиной с иррадиацией в левую руку, не купировались после 3 таблеток нитроглицерина. Боли возникают в результате
          резкого снижения или полного прекращения коронарного кровотока вследствие тромботической окклюзии коронарной артерии. Ишемия миокарда
          сопровождается накоплением в нем таких биологически активных веществ, как аденозин, брадикинин, гистамин и др. Эти вещества вызывают раздражение
          рецепторов миокарда и окончаний симпатического и блуждающего нервов. Импульсы передаются в гипоталамус и кору головного мозга – основные высшие
          центры, активация которых вызывает ощущение боли.
        </li>
        <li>
          Снижение АД до 80/50 мм рт. ст., тахикардия 98 ударов в мин, бледность кожных покровов, холодный пот - проявления острой тяжелой сердечной
          недостаточности, приведшей к неадекватной перфузии органов и тканей.
        </li>
        <li>
          Изменения на ЭКГ. В III и avF отведениях регистрируются признаки некроза миокарда - патологический зубец Q, повреждения - элевация сегмента ST и
          ишемии - отрицательный зубец T.
        </li>
      </ol>
      <p>
        <strong>Имеющиеся симптомы можно сгруппировать в следующие синдромы:</strong>
      </p>
      <ul className={s.syndromes}>
        <li>
          <strong>Sd острой коронарной недостаточности:</strong> сжимающие, нестерпимые боли за грудиной с иррадиацией в левую руку, не купировались после 3
          таблеток нитроглицерина.
        </li>
        <li>
          <strong>Sd поражения миокарда:</strong> Sd сердечной недостаточности — АД 80/50 мм рт. ст., ЧСС 98 в мин, бледность кожных покровов, холодный пот.
        </li>
        <li>
          <strong>Sd ЭКГ-изменений.</strong> В III и aVF отведениях регистрируются: патологический зубец Q, элевация сегмента ST, (-) зубец T. Изменения на ЭКГ
          указывают на острую стадию задне-диафрагмального Q инфаркта миокарда.
        </li>
        <li>
          <strong>Sd резорбционно-некротический:</strong> тропонин I - положительный.
        </li>
        <li>
          <strong>Sd клинико-анамнестический:</strong> проснулся ночью от сжимающей боли за грудиной с иррадиацией в левую руку. Боль не купировалась после 3
          таблеток нитроглицерина. Через 30 мин боль стала нестерпимой, появился холодный пот. Вызвал бригаду скорой помощи. Доставлен в стационар. От начала
          появления симптомов прошло 2 часа.
        </li>
      </ul>
    </>
  );
}

function AnswerExam() {
  return (
    <ol>
      <li>ОАК: лейкоцитоз, повышение СОЭ.</li>
      <li>
        Биохимический анализ крови:
        <ul>
          <li>
            Появление в крови биохимических маркеров гибели кардиомиоцитов: тропонин высокочувствительный, миоглобин, КФК, КФК–МВ, AST, АЛТ, ЛДГ, ЛДГ-1.
          </li>
          <li>
            Появление «биохимических признаков воспаления»: повышение содержания в крови фибриногена, серомукоида, гаптоглобина, сиаловых кислот, α2-глобулина,
            γ-глобулина, С-реактивного протеина.
          </li>
        </ul>
      </li>
      <li>ЭКГ – диагностика ИМ (см. выше).</li>
      <li>ЭХО-КГ: снижение локальной сократимости нижней стенки ЛЖ.</li>
    </ol>
  );
}

function AnswerTreatment() {
  return (
    <ol>
      <li>Режим I (постельный).</li>
      <li>Стол -ОВД</li>
      <li>
        Медикаментозное лечение:
        <ul>
          <li>Обезболивание – в/в морфин</li>
          <li>
            Лечение кардиогенного шока:
            <ol>
              <li>Кислород через носовой катетер.</li>
              <li>Доступ в центральную вену.</li>
              <li>Ноги поднять на 15°.</li>
              <li>Допамин в/в.</li>
              <li>Выполнить как можно быстрее первичное ЧКВ (если возможно).</li>
            </ol>
          </li>
          <li>
            Восстановление коронарного кровотока и предотвращение дальнейшего тромбообразования: тромболитическая терапия – в/в стрептокиназа, антиагреганты –
            per os, антикоагулянты – в/в гепарин.
          </li>
          <li>При нормализации АД – per os нитраты (нитросорбид), β-блокаторы (метопролол, карведилол), ингибиторы АПФ (эналаприл).</li>
          <li>Статины – аторвастатин.</li>
        </ul>
      </li>
    </ol>
  );
}
