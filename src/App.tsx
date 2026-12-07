import { Suspense, lazy, useEffect } from 'react';
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Footer } from './components/layout/Footer';
import { NavBar } from './components/layout/NavBar';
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

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
    // фокус на основное содержимое для скринридеров
    const main = document.getElementById('main');
    main?.focus({ preventScroll: true });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ThemeSync />
      <ScrollToTop />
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
    </HashRouter>
  );
}
