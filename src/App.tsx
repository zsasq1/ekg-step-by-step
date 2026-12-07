import { IconContext } from '@phosphor-icons/react';
import { MotionConfig } from 'motion/react';
import { Suspense, lazy, useEffect, useLayoutEffect, useRef } from 'react';
import { HashRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { Footer } from './components/layout/Footer';
import { NavBar } from './components/layout/NavBar';
import { findLesson } from './content/course';
import { getPreset, hasPreset } from './ecg/presets';
import { useProgress } from './store/progress';
import Home from './pages/Home';

const Course = lazy(() => import('./pages/Course'));
const Lesson = lazy(() => import('./pages/Lesson'));
const Trainer = lazy(() => import('./pages/Trainer'));
const Quiz = lazy(() => import('./pages/Quiz'));
const Atlas = lazy(() => import('./pages/Atlas'));
const CheatSheet = lazy(() => import('./pages/CheatSheet'));
const CaseStudy = lazy(() => import('./pages/CaseStudy'));
const NotFound = lazy(() => import('./pages/NotFound'));

function ThemeSync() {
  const theme = useProgress((s) => s.theme);
  const trace = useProgress((s) => s.trace);
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = theme;
    try {
      if (theme === 'system') localStorage.removeItem('ecg.theme');
      else localStorage.setItem('ecg.theme', theme);
    } catch {
      /* приватный режим */
    }
  }, [theme]);
  useEffect(() => {
    if (trace === 'monitor') document.documentElement.dataset.trace = 'monitor';
    else delete document.documentElement.dataset.trace;
  }, [trace]);
  return null;
}

/** Значения Phosphor по умолчанию + aria-hidden (контекст заменяется целиком, поэтому size и прочее — явно). */
const ICON_DEFAULTS = { color: 'currentColor', size: '1em', weight: 'regular', mirrored: false, 'aria-hidden': true } as React.ComponentProps<typeof IconContext.Provider>['value'];

const SITE = 'ЭКГ. Шаг за шагом';
const PAGE_TITLES: Record<string, string> = {
  '/course': 'Курс',
  '/trainer': 'Тренажёр расшифровки',
  '/quiz': 'Тесты',
  '/atlas': 'Атлас ЭКГ',
  '/cheatsheet': 'Шпаргалка',
  '/case': 'Ситуационная задача',
};

/** Заголовок вкладки для текущего маршрута. */
function pageTitle(pathname: string): string {
  if (pathname === '/') return SITE;
  const lesson = pathname.match(/^\/lesson\/([^/]+)$/);
  if (lesson) {
    const f = findLesson(decodeURIComponent(lesson[1]));
    return f ? `${f.lesson.title} — ${SITE}` : `Страница не найдена — ${SITE}`;
  }
  const atlas = pathname.match(/^\/atlas\/([^/]+)$/);
  if (atlas) {
    const id = decodeURIComponent(atlas[1]);
    return hasPreset(id) ? `${getPreset(id).title} — Атлас ЭКГ — ${SITE}` : `Атлас ЭКГ — ${SITE}`;
  }
  const t = PAGE_TITLES[pathname];
  return t ? `${t} — ${SITE}` : `Страница не найдена — ${SITE}`;
}

/**
 * Прокрутка при переходах: «назад/вперёд» возвращает прежнюю позицию,
 * новый переход — мгновенно наверх (без плавной анимации через всю страницу).
 * После перехода фокус — на <main>, чтобы скринридер и Tab начинали с содержимого.
 */
function RouteEffects() {
  const { pathname, key } = useLocation();
  const navType = useNavigationType();
  const positions = useRef(new Map<string, number>());
  // ключ записи истории, к которой относятся события прокрутки; меняется синхронно с переходом,
  // чтобы асинхронное событие от scrollTo(0) не затёрло позицию предыдущей страницы
  const keyRef = useRef(key);

  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const save = () => positions.current.set(keyRef.current, window.scrollY);
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, []);

  useLayoutEffect(() => {
    keyRef.current = key;
    document.title = pageTitle(pathname);
    const saved = navType === 'POP' ? positions.current.get(key) : undefined;
    let timer = 0;
    if (saved === undefined) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    } else {
      // страница может догружаться (lazy-уроки) — повторяем, пока высоты не хватит
      let tries = 0;
      const restore = () => {
        window.scrollTo({ top: saved, behavior: 'instant' });
        if (Math.abs(window.scrollY - saved) > 2 && tries++ < 40) timer = window.setTimeout(restore, 50);
      };
      restore();
    }
    const main = document.getElementById('main');
    main?.focus({ preventScroll: true });
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}

export default function App() {
  return (
    <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <MotionConfig reducedMotion="user">
      {/* иконки декоративные по умолчанию; значимым задаётся aria-label и aria-hidden={false} */}
      <IconContext.Provider value={ICON_DEFAULTS}>
      <ThemeSync />
      <RouteEffects />
      <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>
        Перейти к содержимому
      </a>
      <NavBar />
      <Suspense fallback={<div style={{ minHeight: '70vh' }} aria-busy="true" />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/course" element={<Course />} />
          <Route path="/lesson/:id" element={<Lesson />} />
          <Route path="/trainer" element={<Trainer />} />
          <Route path="/quiz" element={<Quiz />} />
          <Route path="/atlas" element={<Atlas />} />
          <Route path="/atlas/:presetId" element={<Atlas />} />
          <Route path="/cheatsheet" element={<CheatSheet />} />
          <Route path="/case" element={<CaseStudy />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <Footer />
      </IconContext.Provider>
      </MotionConfig>
    </HashRouter>
  );
}
