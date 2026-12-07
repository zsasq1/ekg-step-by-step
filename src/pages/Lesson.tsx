import { ArrowLeft, ArrowRight, CheckCircle, Circle, Clock, ListBullets, X } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { Suspense, useEffect, useMemo, useRef, useState, lazy } from 'react';
import { createPortal } from 'react-dom';
import { Link, useParams } from 'react-router-dom';
import { ProgressRing } from '../components/ui/ProgressRing';
import { COURSE, findLesson } from '../content/course';
import { useProgress } from '../store/progress';
import NotFound from './NotFound';
import s from './Lesson.module.css';

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Прокрутка к разделу урока: плавно, если пользователь не просил уменьшить движение. */
function goToSection(id: string, lessonId: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  history.replaceState(null, '', `#/lesson/${lessonId}`);
}

const lazyCache = new Map<string, ReturnType<typeof lazy>>();
function useLessonComponent(id: string, load: () => Promise<{ default: React.ComponentType }>) {
  if (!lazyCache.has(id)) lazyCache.set(id, lazy(load));
  return lazyCache.get(id)!;
}

export default function LessonPage() {
  const { id = '' } = useParams();
  const found = findLesson(id);
  const completed = useProgress((st) => st.completed);
  const markCompleted = useProgress((st) => st.markCompleted);
  const contentRef = useRef<HTMLDivElement>(null);
  const [toc, setToc] = useState<Array<{ id: string; title: string }>>([]);
  const [activeSec, setActiveSec] = useState<string>('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const tocBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setToc([]);
    setSheetOpen(false);
  }, [id]);

  // Оглавление урока: собираем <section data-toc> после загрузки тела урока
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const collect = () => {
      const secs = Array.from(el.querySelectorAll<HTMLElement>('section[data-toc]')).map((n) => ({ id: n.id, title: n.dataset.toc ?? '' }));
      setToc((prev) => (prev.length === secs.length && prev.every((p, i) => p.id === secs[i].id) ? prev : secs));
    };
    collect();
    const mo = new MutationObserver(collect);
    mo.observe(el, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [id]);

  useEffect(() => {
    if (!toc.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActiveSec(vis[0].target.id);
      },
      { rootMargin: '-20% 0px -60% 0px' },
    );
    toc.forEach((t) => {
      const n = document.getElementById(t.id);
      if (n) io.observe(n);
    });
    return () => io.disconnect();
  }, [toc]);

  const Body = useLessonComponent(id, found?.lesson.load ?? (() => Promise.resolve({ default: () => null })));
  const mod = found?.lesson.module;
  const modDone = useMemo(() => (mod ? mod.lessons.filter((l) => completed[l.id]).length / mod.lessons.length : 0), [mod, completed]);

  if (!found) return <NotFound />;
  const { lesson, prev, next } = found;
  const done = !!completed[lesson.id];
  const lessonNo = mod!.lessons.findIndex((l) => l.id === lesson.id) + 1;

  return (
    <div className={s.page}>
      <aside className={s.sidebar} aria-label="Уроки модуля">
        <div className={s.sideInner}>
          <Link to="/course" className={s.back}>
            <ArrowLeft size={14} aria-hidden="true" /> Все модули
          </Link>
          <div className={s.modHead}>
            <ProgressRing value={modDone} size={32} label={`Модуль пройден на ${Math.round(modDone * 100)}%`} />
            <div>
              <div className={s.modNum}>Модуль {mod!.n}</div>
              <div className={s.modTitle}>{mod!.title}</div>
            </div>
          </div>
          <ol className={s.lessonList}>
            {mod!.lessons.map((l) => {
              const cur = l.id === lesson.id;
              return (
                <li key={l.id}>
                  <Link to={`/lesson/${l.id}`} className={`${s.lessonLink} ${cur ? s.current : ''}`} aria-current={cur ? 'page' : undefined}>
                    {completed[l.id] ? (
                      <CheckCircle size={18} weight="fill" className={s.doneIcon} role="img" aria-hidden={false} aria-label="пройден" />
                    ) : (
                      <Circle size={18} className={s.todoIcon} aria-hidden="true" />
                    )}
                    <span>{l.title}</span>
                  </Link>
                  {cur && toc.length > 0 && (
                    <ul className={s.toc}>
                      {toc.map((t) => (
                        <li key={t.id}>
                          <a href={`#${t.id}`} className={activeSec === t.id ? s.tocActive : ''} aria-current={activeSec === t.id ? 'location' : undefined} onClick={(e) => {
                            e.preventDefault();
                            goToSection(t.id, lesson.id);
                          }}>
                            {t.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
          <nav className={s.otherMods} aria-label="Другие модули">
            {COURSE.filter((m) => m.id !== mod!.id).map((m) => (
              <Link key={m.id} to={`/lesson/${m.lessons[0].id}`}>
                {m.n}. {m.title}
              </Link>
            ))}
          </nav>
        </div>
      </aside>

      <main id="main" tabIndex={-1} className={s.main}>
        <header className={s.header}>
          <div className={s.eyebrow}>
            Модуль {mod!.n} · {mod!.title} · урок {lessonNo} из {mod!.lessons.length}
          </div>
          <h1 className={s.title}>{lesson.title}</h1>
          <p className={s.summary}>{lesson.summary}</p>
          <div className={s.meta}>
            <Clock size={16} aria-hidden="true" /> ≈ {lesson.minutes} мин
            {done && (
              <span className={s.doneBadge}>
                <CheckCircle size={16} weight="fill" aria-hidden="true" /> пройден
              </span>
            )}
          </div>
        </header>

        <div ref={contentRef} className={s.prose}>
          <Suspense fallback={<div className={s.skeleton} aria-busy="true" aria-label="Загрузка урока" />}>
            <Body />
          </Suspense>
        </div>

        <div className={s.finish}>
          <button type="button" className={`${s.doneBtn} ${done ? s.isDone : ''}`} onClick={() => markCompleted(lesson.id, !done)} aria-pressed={done}>
            {done ? <CheckCircle size={22} weight="fill" aria-hidden="true" /> : <Circle size={22} aria-hidden="true" />}
            {done ? 'Урок пройден' : 'Отметить урок пройденным'}
          </button>
        </div>

        <nav className={s.pager} aria-label="Соседние уроки">
          {prev ? (
            <Link to={`/lesson/${prev.id}`} className={s.pageCard}>
              <span className={s.pageDir}>
                <ArrowLeft size={14} aria-hidden="true" /> Назад
              </span>
              <span className={s.pageTitle}>{prev.title}</span>
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link to={`/lesson/${next.id}`} className={`${s.pageCard} ${s.pageNext}`} onClick={() => markCompleted(lesson.id)}>
              <span className={s.pageDir}>
                Далее <ArrowRight size={14} aria-hidden="true" />
              </span>
              <span className={s.pageTitle}>{next.title}</span>
            </Link>
          ) : (
            <Link to="/trainer" className={`${s.pageCard} ${s.pageNext}`} onClick={() => markCompleted(lesson.id)}>
              <span className={s.pageDir}>
                Практика <ArrowRight size={14} aria-hidden="true" />
              </span>
              <span className={s.pageTitle}>Тренажёр расшифровки</span>
            </Link>
          )}
        </nav>
      </main>

      <div className={s.mobileBar} data-lesson-bar="">
        {prev ? (
          <Link to={`/lesson/${prev.id}`} className={s.mbBtn} aria-label={`Назад: ${prev.title}`}>
            <ArrowLeft size={18} />
          </Link>
        ) : (
          <span className={s.mbSpacer} aria-hidden="true" />
        )}
        <button
          ref={tocBtnRef}
          type="button"
          className={s.mbPill}
          onClick={() => setSheetOpen(true)}
          aria-haspopup="dialog"
          aria-label={`Содержание: урок ${lessonNo} из ${mod!.lessons.length}`}
        >
          <ListBullets size={18} />
          <span className="num">
            {lessonNo}/{mod!.lessons.length}
          </span>
        </button>
        <button
          type="button"
          className={`${s.mbPill} ${s.mbDone} ${done ? s.isDone : ''}`}
          onClick={() => markCompleted(lesson.id, !done)}
          aria-pressed={done}
          aria-label={done ? `Урок ${lessonNo} из ${mod!.lessons.length} пройден` : `Отметить урок ${lessonNo} из ${mod!.lessons.length} пройденным`}
        >
          {done ? <CheckCircle size={18} weight="fill" /> : <Circle size={18} />}
          <span className={s.mbDoneText}>{done ? 'Пройден' : 'Отметить'}</span>
        </button>
        {next ? (
          <Link to={`/lesson/${next.id}`} className={s.mbBtn} aria-label={`Далее: ${next.title}`} onClick={() => markCompleted(lesson.id)}>
            <ArrowRight size={18} />
          </Link>
        ) : (
          <Link to="/trainer" className={s.mbBtn} aria-label="Далее: тренажёр расшифровки">
            <ArrowRight size={18} />
          </Link>
        )}
      </div>

      <ContentsSheet
        open={sheetOpen}
        onClose={(restoreFocus) => {
          setSheetOpen(false);
          // после снятия inert с #root — иначе фокус на кнопку не встанет
          if (restoreFocus) requestAnimationFrame(() => tocBtnRef.current?.focus());
        }}
        title={`Модуль ${mod!.n}. ${mod!.title}`}
      >
        <ol className={s.sheetLessons}>
          {mod!.lessons.map((l, i) => {
            const cur = l.id === lesson.id;
            return (
              <li key={l.id}>
                <Link to={`/lesson/${l.id}`} className={`${s.sheetLesson} ${cur ? s.current : ''}`} aria-current={cur ? 'page' : undefined} onClick={() => setSheetOpen(false)}>
                  {completed[l.id] ? (
                    <CheckCircle size={20} weight="fill" className={s.doneIcon} role="img" aria-hidden={false} aria-label="пройден" />
                  ) : (
                    <Circle size={20} className={s.todoIcon} />
                  )}
                  <span>
                    <span className={s.sheetNo}>Урок {i + 1}</span>
                    {l.title}
                  </span>
                </Link>
                {cur && toc.length > 0 && (
                  <ul className={s.sheetToc} aria-label="Разделы урока">
                    {toc.map((t) => (
                      <li key={t.id}>
                        <a
                          href={`#${t.id}`}
                          className={activeSec === t.id ? s.tocActive : ''}
                          aria-current={activeSec === t.id ? 'location' : undefined}
                          onClick={(e) => {
                            e.preventDefault();
                            setSheetOpen(false);
                            // после закрытия листа (и снятия inert) — к разделу
                            requestAnimationFrame(() => goToSection(t.id, lesson.id));
                          }}
                        >
                          {t.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
        <Link to="/course" className={s.sheetAll} onClick={() => setSheetOpen(false)}>
          <ArrowLeft size={16} /> Все модули
        </Link>
      </ContentsSheet>
    </div>
  );
}

/** Нижний лист «Содержание» для узких экранов (боковая панель скрыта ниже 1024 px). */
function ContentsSheet({ open, onClose, title, children }: { open: boolean; onClose: (restoreFocus: boolean) => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const root = document.getElementById('root');
    if (root) root.inert = true;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current(true);
    window.addEventListener('keydown', onKey);
    requestAnimationFrame(() => (ref.current?.querySelector<HTMLElement>('[aria-current="page"]') ?? ref.current?.querySelector<HTMLElement>('a, button'))?.focus());
    return () => {
      if (root) root.inert = false;
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className={s.sheetLayer}>
          <motion.div className={s.sheetBackdrop} onClick={() => onClose(true)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby="contents-title"
            className={s.sheetPanel}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%', transition: { duration: 0.2 } }}
            transition={{ type: 'spring', stiffness: 420, damping: 40 }}
          >
            <div className={s.sheetHead}>
              <h2 id="contents-title" className={s.sheetTitle}>
                {title}
              </h2>
              <button type="button" className={s.mbBtn} onClick={() => onClose(true)} aria-label="Закрыть содержание">
                <X size={18} />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
