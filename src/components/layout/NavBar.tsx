import { List, Moon, Sun, X } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useProgress } from '../../store/progress';
import { BrandMark } from './BrandMark';
import s from './NavBar.module.css';

const LINKS = [
  { to: '/course', label: 'Курс' },
  { to: '/trainer', label: 'Тренажёр' },
  { to: '/quiz', label: 'Тесты' },
  { to: '/atlas', label: 'Атлас' },
  { to: '/cheatsheet', label: 'Шпаргалка' },
];

/** Пока открыто меню, всё, что под ним, недоступно для Tab и скринридера. */
function setBackgroundInert(on: boolean) {
  document.querySelectorAll<HTMLElement>('main, footer, [data-lesson-bar]').forEach((el) => {
    el.inert = on;
  });
}

/** Глобальная навигация: полупрозрачная панель с размытием (как на apple.com). */
export function NavBar() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const theme = useProgress((st) => st.theme);
  const setTheme = useProgress((st) => st.setTheme);
  const btnRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      btnRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    setBackgroundInert(true);
    // фокус на первую ссылку меню
    requestAnimationFrame(() => sheetRef.current?.querySelector<HTMLElement>('a')?.focus());
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      setBackgroundInert(false);
    };
  }, [open]);

  const isDark =
    theme === 'dark' || (theme === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const toggleTheme = () => setTheme(isDark ? 'light' : 'dark');

  return (
    <header className={`${s.bar} no-print`}>
      <nav className={s.inner} aria-label="Основная навигация">
        <NavLink to="/" className={s.brand} aria-label="ЭКГ. Шаг за шагом — на главную">
          <BrandMark size={22} />
          <span className={s.brandText}>ЭКГ<span className={s.dot}>.</span></span>
        </NavLink>
        <ul className={s.links}>
          {LINKS.map((l) => (
            <li key={l.to}>
              <NavLink to={l.to} className={({ isActive }) => `${s.link} ${isActive ? s.active : ''}`}>
                {l.label}
              </NavLink>
            </li>
          ))}
        </ul>
        <div className={s.actions}>
          <button type="button" className={s.icon} onClick={toggleTheme} aria-label={isDark ? 'Светлая тема' : 'Тёмная тема'}>
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button
            ref={btnRef}
            type="button"
            className={`${s.icon} ${s.menuBtn}`}
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Закрыть меню' : 'Открыть меню'}
          >
            {open ? <X size={20} /> : <List size={20} />}
          </button>
        </div>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.div
            ref={sheetRef}
            id="mobile-menu"
            className={s.sheet}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.15 } }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            <nav aria-label="Меню">
              <ul>
                {[{ to: '/', label: 'Главная' }, ...LINKS].map((l, i) => (
                  <motion.li key={l.to} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.03 * i }}>
                    <NavLink to={l.to} end onClick={() => setOpen(false)} className={({ isActive }) => `${s.sheetLink} ${isActive ? s.active : ''}`}>
                      {l.label}
                    </NavLink>
                  </motion.li>
                ))}
              </ul>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
