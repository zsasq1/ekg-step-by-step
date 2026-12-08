import { ArrowRight, ChartLineUp, Crosshair, Gauge, Heartbeat, ListChecks, Ruler } from '@phosphor-icons/react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ecg12Lead, type LeadHighlight } from '../components/ecg/Ecg12Lead';
import { EcgStrip, type WaveKey } from '../components/ecg/EcgStrip';
import { ModuleIcon } from '../components/layout/ModuleIcon';
import { Button } from '../components/ui/Button';
import { Reveal } from '../components/ui/Reveal';
import { ALL_LESSONS, COURSE } from '../content/course';
import { PRESETS, getPreset, hasPreset } from '../ecg/presets';
import { useMedia } from '../hooks/useMedia';
import { useProgress } from '../store/progress';
import s from './Home.module.css';

/** wave — что подсветить на одном крупном отведении (узкий экран вместо 12 мелких). */
const STEPS: Array<{ title: string; text: string; hl: LeadHighlight[]; wave: WaveKey[] }> = [
  { title: 'Ритм', text: 'Кто водитель ритма и правильный ли он? Ищем P перед каждым QRS во II отведении и сравниваем интервалы R-R.', hl: [{ leads: ['II'], tone: 'focus', label: 'Смотрим' }], wave: ['P', 'RR'] },
  { title: 'ЧСС', text: '60 / R-R, или 300 / число больших клеток при 25 мм/с. Норма по методичке — 60–90 в минуту.', hl: [{ leads: ['II'], tone: 'focus', label: 'Считаем R-R' }], wave: ['RR'] },
  { title: 'Электрическая ось', text: 'Сравниваем R в I, II, III: если RII > RI > RIII — положение нормальное.', hl: [{ leads: ['I', 'II', 'III', 'aVF'], tone: 'focus', label: 'Сравниваем R' }], wave: ['QRS'] },
  { title: 'Гипертрофии', text: 'Предсердия — по зубцу P во II и V1, желудочки — по R и S в V1–V2 и V5–V6.', hl: [{ leads: ['II', 'V1', 'V2', 'V5', 'V6'], tone: 'focus', label: 'Смотрим P, R и S' }], wave: ['P', 'QRS'] },
  { title: 'Блокады', text: 'PQ во II — для АВ-блокад, ширина и форма QRS в V1 и V6 — для блокад ножек пучка Гиса.', hl: [{ leads: ['II', 'V1', 'V6'], tone: 'focus', label: 'PQ и QRS' }], wave: ['PQ', 'QRS'] },
  { title: 'Ишемия и инфаркт', text: 'Патологический Q, смещение ST и форма T — во всех отведениях, а по группе отведений — локализация.', hl: [{ leads: ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'], tone: 'focus', label: 'ST и T везде' }], wave: ['ST', 'T'] },
  { title: 'Нарушения ритма', text: 'Экстрасистолы, фибрилляция, трепетание, пароксизмы — снова длинная полоса ритма.', hl: [{ leads: ['II', 'V1'], tone: 'focus', label: 'Ритмограмма' }], wave: ['RR'] },
];

/** Широкие плитки bento: шахматный порядок 2+1 / 1+2 / 1+2 — без пустых ячеек при 6 модулях. */
const WIDE = new Set([0, 3, 5]);

/** Характерная плёнка для плитки модуля (если пресет ещё не добавлен — плитка без плёнки). */
const BENTO_PRESET: Record<string, string> = {
  basics: 'normal',
  algorithm: 'axis-left',
  arrhythmias: 'afib',
  'conduction-blocks': 'av2-mobitz1',
  hypertrophy: 'lvh',
  ischemia: 'mi-inferior-acute',
};

function BentoEcg({ moduleId, wide }: { moduleId: string; wide: boolean }) {
  const id = BENTO_PRESET[moduleId];
  if (!id || !hasPreset(id)) return null;
  const p = getPreset(id);
  return (
    <div className={s.bentoEcg} aria-hidden="true">
      <EcgStrip preset={p} lead={p.keyLeads[0]} duration={wide ? 5 : 2.6} calibration={false} hideNote highlight={[]} />
    </div>
  );
}

const TOOLS = [
  { Icon: Crosshair, title: 'Колесо ЭОС', text: 'Поворачивайте ось — шесть отведений меняются вживую.', to: '/lesson/axis' },
  { Icon: Ruler, title: 'Калипер', text: 'Измеряйте PQ, QRS и R-R прямо на плёнке, как циркулем.', to: '/lesson/intervals' },
  { Icon: Gauge, title: 'Лаборатория ЧСС', text: '25 или 50 мм/с, 300 или 600 — считайте и проверяйте себя.', to: '/lesson/heart-rate' },
  { Icon: ChartLineUp, title: 'Стадии инфаркта', text: 'Сдвигайте слайдер — комплекс превращается от острейшей стадии к рубцу.', to: '/lesson/mi-stages' },
];

export default function Home() {
  const completed = useProgress((st) => st.completed);
  const next = ALL_LESSONS.find((l) => !completed[l.id]) ?? ALL_LESSONS[0];
  const started = Object.keys(completed).length > 0;
  const reduce = useReducedMotion();

  return (
    <main id="main" tabIndex={-1} className={s.page}>
      {/* ── Hero */}
      <section className={s.hero}>
        <motion.div
          className={s.heroText}
          initial={reduce ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className={s.eyebrow}>Интерактивный курс для студентов-медиков</p>
          <h1 className={s.heroTitle}>
            ЭКГ.
            <br />
            <span className={s.gradient}>Шаг за шагом.</span>
          </h1>
          <p className={s.heroLead}>
            От миллиметровой бумаги до инфаркта миокарда. Живые плёнки, которые можно измерять, поворачивать и разбирать — по методичке и
            чек-листу.
          </p>
          <div className={s.ctas}>
            <Button to={`/lesson/${next.id}`} size="lg" iconRight={<ArrowRight />}>
              {started ? 'Продолжить обучение' : 'Начать курс'}
            </Button>
            <Button to="/trainer" size="lg" variant="ghost" iconRight={<ArrowRight />}>
              Тренажёр
            </Button>
          </div>
        </motion.div>
        <motion.div
          className={s.heroStrip}
          initial={reduce ? false : { opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.1, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          <EcgStrip preset="normal" lead="II" duration={8} animate controls={['play']} highlight={[]} range={[-0.5, 1.5]} caption="Нормальный синусовый ритм, отведение II." />
        </motion.div>
      </section>

      {/* ── Цифры */}
      <section className={s.stats} aria-label="Курс в цифрах">
        {[
          [String(COURSE.length), 'модулей'],
          [String(ALL_LESSONS.length), 'уроков'],
          [String(PRESETS.length), 'ЭКГ-примеров'],
          ['7', 'шагов расшифровки'],
        ].map(([n, l]) => (
          <div key={l} className={s.stat}>
            <div className={s.statNum}>{n}</div>
            <div className={s.statLabel}>{l}</div>
          </div>
        ))}
      </section>

      {/* ── 7 шагов (sticky) */}
      <StickySteps />

      {/* ── Модули (bento) */}
      <section className={s.section}>
        <Reveal>
          <h2 className={s.h2}>Шесть модулей. Одна логика.</h2>
          <p className={s.sub}>Каждый урок: суть → механизм → ЭКГ-признаки → живая плёнка → мини-тест.</p>
        </Reveal>
        <div className={s.bento}>
          {COURSE.map((m, i) => {
            const d = m.lessons.filter((l) => completed[l.id]).length;
            return (
              <Reveal key={m.id} delay={i * 0.05} className={WIDE.has(i) ? s.bentoWide : ''}>
                <Link to={`/lesson/${m.lessons[0].id}`} className={s.bentoCard}>
                  <ModuleIcon name={m.icon} size={32} weight="duotone" className={s.bentoIcon} />
                  <BentoEcg moduleId={m.id} wide={WIDE.has(i)} />
                  <div className={s.bentoNum}>Модуль {m.n}</div>
                  <h3 className={s.bentoTitle}>{m.title}</h3>
                  <p className={s.bentoSub}>{m.subtitle}</p>
                  <div className={s.bentoMeta}>
                    {m.lessons.length} уроков{d ? ` · пройдено ${d}` : ''} <ArrowRight size={14} aria-hidden="true" />
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* ── Интерактив */}
      <section className={`${s.section} ${s.dark}`}>
        <div className={s.darkInner}>
          <Reveal>
            <h2 className={s.h2}>Не картинки. Инструменты.</h2>
            <p className={s.sub}>Всё, что в учебнике нарисовано, здесь можно потрогать.</p>
          </Reveal>
          <div className={s.tools}>
            {TOOLS.map(({ Icon, title, text, to }, i) => (
              <Reveal key={title} delay={i * 0.06}>
                <Link to={to} className={s.tool}>
                  <Icon size={30} weight="duotone" aria-hidden="true" className={s.toolIcon} />
                  <h3>{title}</h3>
                  <p>{text}</p>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Практика */}
      <section className={s.section}>
        <div className={s.practice}>
          <Reveal className={s.practiceCard}>
            <Heartbeat size={36} weight="duotone" aria-hidden="true" className={s.practiceIcon} />
            <h2 className={s.h3}>Тренажёр расшифровки</h2>
            <p>Случайная плёнка и разбор по 7 шагам с проверкой каждого ответа.</p>
            <Button to="/trainer" iconRight={<ArrowRight />}>
              Открыть тренажёр
            </Button>
          </Reveal>
          <Reveal className={s.practiceCard} delay={0.06}>
            <ListChecks size={36} weight="duotone" aria-hidden="true" className={s.practiceIcon} />
            <h2 className={s.h3}>Тесты и задача</h2>
            <p>Вопросы методички, задания по урокам и ситуационная задача с эталоном.</p>
            <Button to="/quiz" variant="secondary" iconRight={<ArrowRight />}>
              Перейти к тестам
            </Button>
          </Reveal>
        </div>
      </section>
    </main>
  );
}

function StickySteps() {
  const [active, setActive] = useState(0);
  const narrow = useMedia('(max-width: 700px)');
  const refs = useRef<Array<HTMLDivElement | null>>([]);
  useEffect(() => {
    // На мобильном ЭКГ прилипает сверху, поэтому «линия активации» ниже середины экрана
    const narrow = window.matchMedia('(max-width: 900px)').matches;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
      },
      { rootMargin: narrow ? '-62% 0px -36% 0px' : '-45% 0px -45% 0px' },
    );
    refs.current.forEach((r) => r && io.observe(r));
    return () => io.disconnect();
  }, []);
  return (
    <section className={s.section} aria-labelledby="steps-title">
      <Reveal>
        <h2 id="steps-title" className={s.h2}>
          Семь вопросов к любой ЭКГ.
        </h2>
        <p className={s.sub}>План расшифровки из чек-листа — в том же порядке, что и в курсе.</p>
      </Reveal>
      <div className={s.sticky}>
        <div className={s.stickyEcg}>
          <div className={s.stickyInner}>
            <div className={s.stepBadge}>
              Шаг {active + 1} из 7 · {STEPS[active].title}
            </div>
            {narrow ? (
              <div className={s.stepLead}>
                <div className={s.stepLeadName}>
                  Отведение {STEPS[active].hl[0].leads[0]}
                  {STEPS[active].hl[0].leads.length > 1 && <span> · также {STEPS[active].hl[0].leads.slice(1, 6).join(', ')}{STEPS[active].hl[0].leads.length > 6 ? '…' : ''}</span>}
                </div>
                <EcgStrip preset="normal" lead={STEPS[active].hl[0].leads[0]} duration={3} highlight={STEPS[active].wave} highlightBeat={1} flush />
              </div>
            ) : (
              <Ecg12Lead preset="normal" highlight={STEPS[active].hl} hideNote layout="grid" zoomable={false} />
            )}
          </div>
        </div>
        <ol className={s.stepList}>
          {STEPS.map((st, i) => (
            <li key={st.title}>
              <div ref={(el) => (refs.current[i] = el)} data-i={i} className={`${s.step} ${i === active ? s.stepActive : ''}`}>
                <span className={s.stepNum}>{i + 1}</span>
                <h3>{st.title}</h3>
                <p>{st.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
