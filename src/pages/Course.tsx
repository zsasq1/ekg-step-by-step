import { ArrowRight, CheckCircle, Circle, Clock } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { ModuleIcon } from '../components/layout/ModuleIcon';
import { Button } from '../components/ui/Button';
import { ProgressRing } from '../components/ui/ProgressRing';
import { Reveal } from '../components/ui/Reveal';
import { ALL_LESSONS, COURSE, TOTAL_MINUTES } from '../content/course';
import { useProgress } from '../store/progress';
import s from './Course.module.css';

export default function CoursePage() {
  const completed = useProgress((st) => st.completed);
  const doneCount = ALL_LESSONS.filter((l) => completed[l.id]).length;
  const nextLesson = ALL_LESSONS.find((l) => !completed[l.id]) ?? ALL_LESSONS[0];
  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <header className={s.hero}>
        <div className={s.eyebrow}>Программа курса</div>
        <h1 className={s.title}>От миллиметровки до инфаркта.</h1>
        <p className={s.lead}>
          {COURSE.length} модулей, {ALL_LESSONS.length} уроков, ≈ {Math.round(TOTAL_MINUTES / 60)} ч. Каждый урок: суть → механизм → ЭКГ-признаки →
          живая плёнка → мини-тест.
        </p>
        <div className={s.progressRow}>
          <ProgressRing value={doneCount / ALL_LESSONS.length} size={44} stroke={5} />
          <div>
            <div className={s.progressNum}>
              <span className="num">{doneCount}</span> из <span className="num">{ALL_LESSONS.length}</span> уроков
            </div>
            <div className={s.progressSub}>{doneCount ? 'Продолжайте с того места, где остановились' : 'Начните с первого урока'}</div>
          </div>
          <Button to={`/lesson/${nextLesson.id}`} iconRight={<ArrowRight />} className={s.cta}>
            {doneCount ? 'Продолжить' : 'Начать'}
          </Button>
        </div>
      </header>

      <div className={s.modules}>
        {COURSE.map((m, i) => {
          const d = m.lessons.filter((l) => completed[l.id]).length;
          return (
            <Reveal key={m.id} delay={i * 0.04}>
              <section className={s.module} aria-labelledby={`mod-${m.id}`}>
                <div className={s.modHead}>
                  <div className={s.modIcon}>
                    <ModuleIcon name={m.icon} size={26} weight="duotone" />
                  </div>
                  <div className={s.modText}>
                    <div className={s.modNum}>Модуль {m.n}</div>
                    <h2 id={`mod-${m.id}`} className={s.modTitle}>
                      {m.title}
                    </h2>
                    <p className={s.modSub}>{m.subtitle}</p>
                  </div>
                  <ProgressRing value={d / m.lessons.length} size={36} label={`Пройдено ${d} из ${m.lessons.length}`} />
                </div>
                <ol className={s.lessons}>
                  {m.lessons.map((l, j) => (
                    <li key={l.id}>
                      <Link to={`/lesson/${l.id}`} className={s.lesson}>
                        <span className={s.lessonNo}>{j + 1}</span>
                        <span className={s.lessonText}>
                          <span className={s.lessonTitle}>{l.title}</span>
                          <span className={s.lessonSum}>{l.summary}</span>
                        </span>
                        <span className={s.lessonMeta}>
                          <Clock size={14} aria-hidden="true" /> {l.minutes}
                          {completed[l.id] ? (
                            <CheckCircle size={20} weight="fill" className={s.done} role="img" aria-hidden={false} aria-label="пройден" />
                          ) : (
                            <Circle size={20} className={s.todo} aria-hidden="true" />
                          )}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </section>
            </Reveal>
          );
        })}
      </div>
    </main>
  );
}
